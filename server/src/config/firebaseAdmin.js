'use strict';

const fs = require('node:fs');
const path = require('node:path');
const admin = require('firebase-admin');

let cachedAuth = null;
let cachedDb = null;

function loadServiceAccount() {
  // 1. Single-line JSON env var (Render / cloud deployment)
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      return {
        source: 'env_json',
        credential: JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON),
      };
    } catch {
      const err = new Error(
        'FIREBASE_SERVICE_ACCOUNT_JSON is set but contains invalid JSON.'
      );
      err.code = 'FIREBASE_ADMIN_INVALID_CONFIG';
      throw err;
    }
  }

  // 2. Individual env vars (easy copy/paste for Render / CI)
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    return {
      source: 'env_fields',
      credential: {
        projectId: process.env.FIREBASE_PROJECT_ID.trim(),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL.trim(),
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      },
    };
  }

  // 3. Local JSON file path (default: server/serviceAccountKey.json)
  const configuredPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './serviceAccountKey.json';
  const resolvedPath = path.isAbsolute(configuredPath)
    ? configuredPath
    : path.resolve(__dirname, '../..', configuredPath);

  if (!fs.existsSync(resolvedPath)) {
    const err = new Error(
      'Firebase Admin credentials are not configured yet. Provide server/serviceAccountKey.json locally or set FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY).'
    );
    err.code = 'FIREBASE_ADMIN_KEY_MISSING';
    throw err;
  }

  try {
    return {
      source: 'file',
      credential: JSON.parse(fs.readFileSync(resolvedPath, 'utf8')),
    };
  } catch {
    const err = new Error('Unable to parse Firebase Admin service account JSON file.');
    err.code = 'FIREBASE_ADMIN_INVALID_CONFIG';
    throw err;
  }
}

function initFirebaseAdmin() {
  if (admin.apps.length > 0 && cachedAuth && cachedDb) {
    return { admin, auth: cachedAuth, db: cachedDb };
  }

  const { credential } = loadServiceAccount();
  admin.initializeApp({
    credential: admin.credential.cert(credential),
  });

  cachedAuth = admin.auth();
  cachedDb = admin.firestore();
  return { admin, auth: cachedAuth, db: cachedDb };
}

function getFirebaseAdminStatus() {
  try {
    const loaded = loadServiceAccount();
    initFirebaseAdmin();
    return { ready: true, source: loaded.source, error: null };
  } catch (err) {
    return {
      ready: false,
      source: null,
      error:
        err?.code === 'FIREBASE_ADMIN_KEY_MISSING'
          ? 'Firebase Admin credentials missing.'
          : 'Firebase Admin credentials invalid.',
    };
  }
}

module.exports = {
  initFirebaseAdmin,
  getFirebaseAdminStatus,
};
