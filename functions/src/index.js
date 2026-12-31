'use strict';

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const {
  OTP_CONFIG,
  normalizeEmail,
  isValidEmail,
  isValidOtpFormat,
  generateSixDigitOtp,
  hashOtp,
  safeCompareHash,
  evaluateRateLimit,
} = require('./otpHelpers');
const { sendOtpEmail } = require('./emailService');

admin.initializeApp();
const db = admin.firestore();
const auth = admin.auth();

// Backend-only secrets stored in Google Cloud Secret Manager (production)
// or functions/.env (local emulator). Never exposed to frontend code.
const SMTP_USER = defineSecret('SMTP_USER');
const SMTP_PASS = defineSecret('SMTP_PASS');
const OTP_PEPPER = defineSecret('OTP_PEPPER');

const OTP_COLLECTION = 'emailOtps';
const RATE_LIMIT_COLLECTION = 'otpRateLimits';

const CALLABLE_OPTIONS = {
  region: 'us-central1',
  secrets: [SMTP_USER, SMTP_PASS, OTP_PEPPER],
  cors: true,
};

function getSecretValue(secretParam, envKey) {
  try {
    const val = secretParam.value();
    if (val) return val;
  } catch {
    // Fallback to process.env during local emulator runs
  }
  return process.env[envKey] || '';
}

/**
 * Shared server-side OTP issuance logic used by both sendEmailOtp and resendEmailOtp.
 * Enforces cooldowns, hourly rate limits, CSPRNG generation, HMAC-SHA256 hashing,
 * and sends the email without ever returning or logging the plain OTP.
 */
async function issueAndSendOtp(rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    throw new HttpsError('invalid-argument', 'Please provide a valid email address.');
  }

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      throw new HttpsError(
        'not-found',
        'No account found with this email. Please sign up first.'
      );
    }
    throw new HttpsError('internal', 'Unable to look up user account.');
  }

  if (userRecord.emailVerified) {
    return {
      success: true,
      alreadyVerified: true,
      message: 'This email address is already verified. Please sign in.',
    };
  }

  const pepper = getSecretValue(OTP_PEPPER, 'OTP_PEPPER');
  const smtpUser = getSecretValue(SMTP_USER, 'SMTP_USER');
  const smtpPass = getSecretValue(SMTP_PASS, 'SMTP_PASS');

  if (!pepper || pepper.length < 16) {
    throw new HttpsError(
      'failed-precondition',
      'Server OTP secret is not configured.'
    );
  }

  const now = Date.now();
  const otp = generateSixDigitOtp();
  const otpHash = hashOtp(otp, userRecord.uid, pepper);
  const expiresAt = now + OTP_CONFIG.EXPIRY_MS;
  const resendAvailableAt = now + OTP_CONFIG.RESEND_COOLDOWN_MS;

  const otpRef = db.collection(OTP_COLLECTION).doc(userRecord.uid);
  const rateRef = db.collection(RATE_LIMIT_COLLECTION).doc(userRecord.uid);

  await db.runTransaction(async (tx) => {
    const [otpSnap, rateSnap] = await Promise.all([tx.get(otpRef), tx.get(rateRef)]);

    if (otpSnap.exists) {
      const existing = otpSnap.data();
      if (
        typeof existing?.resendAvailableAt === 'number' &&
        now < existing.resendAvailableAt
      ) {
        const waitSec = Math.ceil((existing.resendAvailableAt - now) / 1000);
        throw new HttpsError(
          'resource-exhausted',
          `Please wait ${waitSec} second${waitSec === 1 ? '' : 's'} before requesting another code.`
        );
      }
    }

    const existingTimestamps = rateSnap.exists
      ? rateSnap.data()?.sendTimestamps || []
      : [];
    const rateCheck = evaluateRateLimit(existingTimestamps, now);
    if (!rateCheck.allowed) {
      const waitMin = Math.max(1, Math.ceil(rateCheck.retryAfterMs / 60000));
      throw new HttpsError(
        'resource-exhausted',
        `Too many verification emails requested. Please try again in about ${waitMin} minute${waitMin === 1 ? '' : 's'}.`
      );
    }

    // Store ONLY the salted HMAC hash of the OTP—never plaintext.
    tx.set(otpRef, {
      uid: userRecord.uid,
      email,
      otpHash,
      attempts: 0,
      maxAttempts: OTP_CONFIG.MAX_VERIFY_ATTEMPTS,
      used: false,
      createdAt: now,
      expiresAt,
      resendAvailableAt,
    });

    tx.set(rateRef, {
      uid: userRecord.uid,
      sendTimestamps: rateCheck.recentTimestamps,
      updatedAt: now,
    });
  });

  try {
    await sendOtpEmail({
      to: email,
      otp,
      recipientName: userRecord.displayName || '',
      expiryMinutes: OTP_CONFIG.EXPIRY_MS / 60000,
      smtpConfig: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
  } catch (mailErr) {
    // Clean up stored OTP if email delivery fails so the user can retry immediately
    await otpRef.delete().catch(() => {});
    if (mailErr?.code === 'SMTP_NOT_CONFIGURED') {
      throw new HttpsError(
        'failed-precondition',
        'Backend email service is not configured yet (missing SMTP_USER / SMTP_PASS).'
      );
    }
    throw new HttpsError(
      'unavailable',
      'Unable to send verification email right now. Please try again shortly.'
    );
  }

  return {
    success: true,
    alreadyVerified: false,
    expiresAt,
    resendAvailableAt,
    expirySeconds: OTP_CONFIG.EXPIRY_MS / 1000,
    resendCooldownSeconds: OTP_CONFIG.RESEND_COOLDOWN_MS / 1000,
    message: 'A 6-digit verification code has been sent to your email address.',
  };
}

/**
 * 1. Generate and send initial 6-digit OTP after signup.
 */
exports.sendEmailOtp = onCall(CALLABLE_OPTIONS, async (request) => {
  return issueAndSendOtp(request.data?.email);
});

/**
 * 2. Resend a fresh 6-digit OTP (invalidating any prior hash).
 */
exports.resendEmailOtp = onCall(CALLABLE_OPTIONS, async (request) => {
  return issueAndSendOtp(request.data?.email);
});

/**
 * 3. Verify submitted 6-digit OTP, enforce expiry & attempt limits, prevent
 *    reuse, and update Firebase Auth `emailVerified: true` via Admin SDK.
 */
exports.verifyEmailOtp = onCall(CALLABLE_OPTIONS, async (request) => {
  const email = normalizeEmail(request.data?.email);
  const otp = typeof request.data?.otp === 'string' ? request.data.otp.trim() : '';

  if (!isValidEmail(email)) {
    throw new HttpsError('invalid-argument', 'Please provide a valid email address.');
  }
  if (!isValidOtpFormat(otp)) {
    throw new HttpsError('invalid-argument', 'Please enter a valid 6-digit numeric code.');
  }

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      throw new HttpsError(
        'not-found',
        'No account found with this email address.'
      );
    }
    throw new HttpsError('internal', 'Unable to look up user account.');
  }

  if (userRecord.emailVerified) {
    return {
      success: true,
      alreadyVerified: true,
      verified: true,
      message: 'Your email address is already verified. Please sign in to continue.',
    };
  }

  const pepper = getSecretValue(OTP_PEPPER, 'OTP_PEPPER');
  if (!pepper || pepper.length < 16) {
    throw new HttpsError(
      'failed-precondition',
      'Server OTP secret is not configured.'
    );
  }

  const candidateHash = hashOtp(otp, userRecord.uid, pepper);
  const otpRef = db.collection(OTP_COLLECTION).doc(userRecord.uid);
  const now = Date.now();

  const verificationResult = await db.runTransaction(async (tx) => {
    const snap = await tx.get(otpRef);

    if (!snap.exists) {
      return {
        ok: false,
        code: 'not-found',
        message: 'No active verification code found. Please request a new OTP.',
      };
    }

    const record = snap.data();

    if (record.used) {
      tx.delete(otpRef);
      return {
        ok: false,
        code: 'failed-precondition',
        message: 'This verification code has already been used. Please request a new one.',
      };
    }

    if (typeof record.expiresAt !== 'number' || now > record.expiresAt) {
      tx.delete(otpRef);
      return {
        ok: false,
        code: 'deadline-exceeded',
        message: 'This verification code has expired. Please request a new OTP.',
      };
    }

    const attempts = Number(record.attempts || 0);
    const maxAttempts = Number(record.maxAttempts || OTP_CONFIG.MAX_VERIFY_ATTEMPTS);

    if (attempts >= maxAttempts) {
      tx.delete(otpRef);
      return {
        ok: false,
        code: 'resource-exhausted',
        message: 'Maximum verification attempts reached. Please request a new OTP.',
      };
    }

    if (!safeCompareHash(candidateHash, record.otpHash)) {
      const nextAttempts = attempts + 1;
      const remaining = Math.max(0, maxAttempts - nextAttempts);

      if (remaining === 0) {
        tx.delete(otpRef);
        return {
          ok: false,
          code: 'resource-exhausted',
          message: 'Too many incorrect attempts. This code has been invalidated—please request a new OTP.',
        };
      }

      tx.update(otpRef, { attempts: nextAttempts });
      return {
        ok: false,
        code: 'invalid-argument',
        message: `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      };
    }

    // Success: delete OTP document immediately to prevent reuse
    tx.delete(otpRef);
    return { ok: true };
  });

  if (!verificationResult.ok) {
    throw new HttpsError(verificationResult.code, verificationResult.message);
  }

  // Mark email verified exclusively on the backend via Firebase Admin SDK
  await auth.updateUser(userRecord.uid, { emailVerified: true });

  await db
    .collection('users')
    .doc(userRecord.uid)
    .set(
      {
        uid: userRecord.uid,
        email,
        emailVerified: true,
        verifiedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  return {
    success: true,
    verified: true,
    message: 'Your email has been verified successfully. Please sign in to continue.',
  };
});
