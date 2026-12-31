'use strict';

const crypto = require('node:crypto');

const OTP_CONFIG = {
  LENGTH: 6,
  EXPIRY_MS: 5 * 60 * 1000, // 5 minutes
  RESEND_COOLDOWN_MS: 30 * 1000, // 30 seconds
  MAX_VERIFY_ATTEMPTS: 5,
  RATE_WINDOW_MS: 60 * 60 * 1000, // 1 hour
  MAX_SENDS_PER_WINDOW: 6,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_RE = /^\d{6}$/;

function normalizeEmail(rawEmail) {
  if (typeof rawEmail !== 'string') return '';
  return rawEmail.trim().toLowerCase();
}

function isValidEmail(email) {
  return EMAIL_RE.test(normalizeEmail(email));
}

function isValidOtpFormat(otp) {
  return typeof otp === 'string' && OTP_RE.test(otp.trim());
}

/**
 * Generates a cryptographically secure random 6-digit numeric OTP.
 * Never uses Math.random() or predictable seeds.
 */
function generateSixDigitOtp() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/**
 * Computes a salted HMAC-SHA256 hash of the OTP bound to the user's UID.
 * Raw OTP values are never persisted to Firestore or logs.
 */
function hashOtp(otp, uid, pepper) {
  if (!pepper || typeof pepper !== 'string' || pepper.length < 16) {
    throw new Error('OTP_PEPPER secret must be configured (min 16 characters).');
  }
  return crypto
    .createHmac('sha256', pepper)
    .update(`${uid}:${String(otp).trim()}`)
    .digest('hex');
}

/**
 * Constant-time hex hash comparison preventing timing side-channel attacks.
 */
function safeCompareHash(candidateHex, storedHex) {
  if (
    typeof candidateHex !== 'string' ||
    typeof storedHex !== 'string' ||
    candidateHex.length !== storedHex.length
  ) {
    return false;
  }

  try {
    const a = Buffer.from(candidateHex, 'hex');
    const b = Buffer.from(storedHex, 'hex');
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Evaluates send/resend rate limiting within a rolling 1-hour window.
 */
function evaluateRateLimit(existingTimestamps = [], nowMs = Date.now()) {
  const cutoff = nowMs - OTP_CONFIG.RATE_WINDOW_MS;
  const recent = existingTimestamps.filter(
    (ts) => typeof ts === 'number' && ts > cutoff
  );
  const allowed = recent.length < OTP_CONFIG.MAX_SENDS_PER_WINDOW;
  const oldestRecent = recent[0] ?? nowMs;
  const retryAfterMs = allowed
    ? 0
    : Math.max(0, oldestRecent + OTP_CONFIG.RATE_WINDOW_MS - nowMs);

  return {
    allowed,
    recentTimestamps: allowed ? [...recent, nowMs] : recent,
    retryAfterMs,
    remainingInWindow: Math.max(0, OTP_CONFIG.MAX_SENDS_PER_WINDOW - recent.length),
  };
}

module.exports = {
  OTP_CONFIG,
  normalizeEmail,
  isValidEmail,
  isValidOtpFormat,
  generateSixDigitOtp,
  hashOtp,
  safeCompareHash,
  evaluateRateLimit,
};
