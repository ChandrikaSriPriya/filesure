'use strict';

const { initFirebaseAdmin } = require('../config/firebaseAdmin');
const {
  OTP_CONFIG,
  normalizeEmail,
  isValidEmail,
  isValidOtpFormat,
  generateSixDigitOtp,
  hashOtp,
  safeCompareHash,
  evaluateRateLimit,
} = require('../utils/otpHelpers');
const { sendOtpEmail } = require('./emailService');

const OTP_COLLECTION = 'emailOtps';
const RATE_LIMIT_COLLECTION = 'otpRateLimits';

function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Generates a cryptographically secure 6-digit OTP, stores ONLY its salted
 * HMAC-SHA256 hash in Firestore, enforces 30s cooldown + 6/hr rate limiting,
 * and emails it via SMTP.
 */
async function issueAndSendOtp(rawEmail, deps = {}) {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    throw httpError(400, 'Please provide a valid email address.');
  }

  const now = typeof deps.now === 'number' ? deps.now : Date.now();
  const { auth, db } = deps.adminClient || initFirebaseAdmin();
  const mailer = deps.mailer || sendOtpEmail;
  const pepper = deps.pepper ?? process.env.OTP_PEPPER ?? '';

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      throw httpError(404, 'No account found with this email. Please sign up first.');
    }
    throw httpError(500, 'Unable to look up user account.');
  }

  if (userRecord.emailVerified) {
    return {
      success: true,
      alreadyVerified: true,
      message: 'This email address is already verified. Please sign in.',
    };
  }

  if (!pepper || pepper.length < 16) {
    throw httpError(
      500,
      'OTP_PEPPER is not configured in server/.env (minimum 16 characters).'
    );
  }

  const otp = deps.otpGenerator ? deps.otpGenerator() : generateSixDigitOtp();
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
        throw httpError(
          429,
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
      throw httpError(
        429,
        `Too many verification emails requested. Please try again in about ${waitMin} minute${waitMin === 1 ? '' : 's'}.`
      );
    }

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
    await mailer({
      to: email,
      otp,
      recipientName: userRecord.displayName || '',
      expiryMinutes: OTP_CONFIG.EXPIRY_MS / 60000,
    });
  } catch (mailErr) {
    await otpRef.delete().catch(() => {});
    if (mailErr.statusCode) throw mailErr;
    throw httpError(
      502,
      'Unable to send verification email right now. Check your Gmail SMTP credentials and try again.'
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
 * Verifies a 6-digit OTP against Firestore's hashed record inside a transaction,
 * enforces expiry + max attempts, prevents reuse, and sets Firebase Auth
 * `emailVerified: true` via Firebase Admin SDK.
 */
async function verifyOtpCode(rawEmail, rawOtp, deps = {}) {
  const email = normalizeEmail(rawEmail);
  const otp = typeof rawOtp === 'string' ? rawOtp.trim() : '';

  if (!isValidEmail(email)) {
    throw httpError(400, 'Please provide a valid email address.');
  }
  if (!isValidOtpFormat(otp)) {
    throw httpError(400, 'Please enter a valid 6-digit numeric code.');
  }

  const now = typeof deps.now === 'number' ? deps.now : Date.now();
  const { admin, auth, db } = deps.adminClient || initFirebaseAdmin();
  const pepper = deps.pepper ?? process.env.OTP_PEPPER ?? '';

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      throw httpError(404, 'No account found with this email address.');
    }
    throw httpError(500, 'Unable to look up user account.');
  }

  if (userRecord.emailVerified) {
    return {
      success: true,
      alreadyVerified: true,
      verified: true,
      message: 'Your email address is already verified. Please sign in to continue.',
    };
  }

  if (!pepper || pepper.length < 16) {
    throw httpError(500, 'OTP_PEPPER is not configured in server/.env.');
  }

  const candidateHash = hashOtp(otp, userRecord.uid, pepper);
  const otpRef = db.collection(OTP_COLLECTION).doc(userRecord.uid);

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(otpRef);

    if (!snap.exists) {
      return {
        ok: false,
        status: 404,
        message: 'No active verification code found. Please request a new OTP.',
      };
    }

    const record = snap.data();

    if (record.used) {
      tx.delete(otpRef);
      return {
        ok: false,
        status: 400,
        message: 'This verification code has already been used. Please request a new one.',
      };
    }

    if (typeof record.expiresAt !== 'number' || now > record.expiresAt) {
      tx.delete(otpRef);
      return {
        ok: false,
        status: 410,
        message: 'This verification code has expired. Please request a new OTP.',
      };
    }

    const attempts = Number(record.attempts || 0);
    const maxAttempts = Number(record.maxAttempts || OTP_CONFIG.MAX_VERIFY_ATTEMPTS);

    if (attempts >= maxAttempts) {
      tx.delete(otpRef);
      return {
        ok: false,
        status: 429,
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
          status: 429,
          message:
            'Too many incorrect attempts. This code has been invalidated—please request a new OTP.',
        };
      }

      tx.update(otpRef, { attempts: nextAttempts });
      return {
        ok: false,
        status: 400,
        message: `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      };
    }

    tx.delete(otpRef);
    return { ok: true };
  });

  if (!result.ok) {
    throw httpError(result.status, result.message);
  }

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
}

module.exports = {
  issueAndSendOtp,
  verifyOtpCode,
};
