'use strict';

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { getFirebaseAdminStatus } = require('./config/firebaseAdmin');
const otpRoutes = require('./routes/otpRoutes');

const app = express();
const PORT = Number(process.env.PORT || 5000);

// Trust single proxy hop (required on Render for accurate req.ip)
app.set('trust proxy', 1);

// Allowed CORS origins (comma-separated in FRONTEND_ORIGIN)
const allowedOrigins = (
  process.env.FRONTEND_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173'
)
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      const normalized = origin ? origin.replace(/\/+$/, '') : '';
      if (!origin || allowedOrigins.includes(normalized)) {
        callback(null, true);
      } else {
        const err = new Error('Origin is not allowed by CORS policy.');
        err.statusCode = 403;
        callback(err);
      }
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  })
);

app.use(express.json({ limit: '16kb' }));

// Lightweight IP-based rate limiter for OTP endpoints (defense-in-depth alongside Firestore limits)
const IP_WINDOW_MS = 15 * 60 * 1000;
const IP_MAX_REQUESTS = 30;
const ipHits = new Map();

function otpIpRateLimiter(req, res, next) {
  const now = Date.now();
  const key = req.ip || 'unknown';
  const hits = (ipHits.get(key) || []).filter((ts) => ts > now - IP_WINDOW_MS);

  if (hits.length >= IP_MAX_REQUESTS) {
    res.status(429).json({
      error: 'Too many requests from this network. Please try again later.',
    });
    return;
  }

  hits.push(now);
  ipHits.set(key, hits);

  // Periodic cleanup to keep memory bounded
  if (ipHits.size > 500) {
    for (const [ip, list] of ipHits.entries()) {
      const active = list.filter((ts) => ts > now - IP_WINDOW_MS);
      if (active.length === 0) ipHits.delete(ip);
      else ipHits.set(ip, active);
    }
  }

  next();
}

function buildHealthPayload() {
  const firebase = getFirebaseAdminStatus();
  return {
    ok: true,
    service: 'companystory-otp-backend',
    firebaseAdminReady: firebase.ready,
    smtpConfigured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
    otpPepperConfigured:
      typeof process.env.OTP_PEPPER === 'string' &&
      process.env.OTP_PEPPER.length >= 16,
    ...(firebase.ready ? {} : { firebaseWarning: firebase.error }),
  };
}

// Health check endpoints (never leak private paths or credentials)
app.get('/', (_req, res) => {
  res.status(200).json(buildHealthPayload());
});

app.get('/health', (_req, res) => {
  res.status(200).json(buildHealthPayload());
});

app.get('/api/health', (_req, res) => {
  res.status(200).json(buildHealthPayload());
});

// OTP verification routes protected by IP limiter + Firestore transaction limits
app.use('/api/otp', otpIpRateLimiter, otpRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

// Global error handler (never leaks stack traces or secrets)
app.use((err, _req, res, _next) => {
  const status = Number(err?.statusCode) || 500;
  const message =
    status >= 500 && !err?.statusCode
      ? 'Internal server error.'
      : err?.message || 'Request failed.';
  res.status(status).json({ error: message });
});

if (require.main === module) {
  app.listen(PORT, () => {
    const fb = getFirebaseAdminStatus();
    console.log(`CompanyStory OTP backend running on http://localhost:${PORT}`);
    console.log(
      `Firebase Admin: ${fb.ready ? `READY (${fb.source})` : 'NOT CONFIGURED'} | SMTP: ${
        process.env.SMTP_USER && process.env.SMTP_PASS ? 'READY' : 'NOT CONFIGURED'
      } | OTP_PEPPER: ${
        process.env.OTP_PEPPER && process.env.OTP_PEPPER.length >= 16
          ? 'READY'
          : 'NOT CONFIGURED'
      }`
    );
  });
}

module.exports = app;
