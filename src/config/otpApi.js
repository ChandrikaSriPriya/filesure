/**
 * Clean HTTP client for the standalone Node.js OTP verification backend.
 * Uses VITE_OTP_API_URL (defaults to http://localhost:5000 for local dev).
 * When deploying to Render + Vercel, simply update VITE_OTP_API_URL in Vercel.
 */

const OTP_API_BASE = (
  import.meta.env.VITE_OTP_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '');

async function postJson(endpoint, body) {
  let response;
  try {
    response = await fetch(`${OTP_API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    const err = new Error(
      `Unable to reach OTP verification server at ${OTP_API_BASE}. Make sure the Node.js backend is running.`
    );
    err.code = 'functions/unavailable';
    throw err;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const err = new Error(
      data?.error || data?.message || `OTP request failed (HTTP ${response.status}).`
    );
    if (response.status === 410) err.code = 'functions/deadline-exceeded';
    else if (response.status === 429) err.code = 'functions/resource-exhausted';
    else if (response.status === 404) err.code = 'functions/not-found';
    else if (response.status >= 500) err.code = 'functions/unavailable';
    else err.code = 'functions/invalid-argument';
    throw err;
  }

  return data || {};
}

export function requestSendOtp(email) {
  return postJson('/api/otp/send', { email });
}

export function requestResendOtp(email) {
  return postJson('/api/otp/resend', { email });
}

export function requestVerifyOtp(email, otp) {
  return postJson('/api/otp/verify', { email, otp });
}
