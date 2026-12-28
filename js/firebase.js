/**
 * firebase.js
 * Centralized Firebase Authentication configuration (Firebase Web SDK v11 modular).
 *
 * SECURITY NOTES:
 * - Only put PUBLIC Firebase Web App config keys here (never a service-account JSON
 *   or private Admin SDK key).
 * - Runtime/environment injection is supported via `window.__COMPANY_STORY_FIREBASE_CONFIG__`
 *   so deployments (Vercel, Netlify, CI build steps) can supply config without committing it.
 * - Replace the placeholder strings below with your Firebase Console Web App values
 *   to enable live Email/Password, Email Verification, Password Reset, and Google Sign-In.
 */

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";

const DEFAULT_CONFIG = Object.freeze({
  apiKey: "REPLACE_WITH_FIREBASE_API_KEY",
  authDomain: "REPLACE_WITH_PROJECT_ID.firebaseapp.com",
  projectId: "REPLACE_WITH_PROJECT_ID",
  storageBucket: "REPLACE_WITH_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "REPLACE_WITH_MESSAGING_SENDER_ID",
  appId: "REPLACE_WITH_FIREBASE_APP_ID",
});

/**
 * Resolves Firebase configuration from window injection (preferred for deploys)
 * or falls back to DEFAULT_CONFIG.
 */
export function resolveFirebaseConfig() {
  const injected =
    typeof window !== "undefined" && window.__COMPANY_STORY_FIREBASE_CONFIG__
      ? window.__COMPANY_STORY_FIREBASE_CONFIG__
      : null;

  return injected && typeof injected === "object"
    ? { ...DEFAULT_CONFIG, ...injected }
    : DEFAULT_CONFIG;
}

/**
 * Returns true only when real Firebase Web App credentials have been provided.
 */
export function isFirebaseConfigured(config = resolveFirebaseConfig()) {
  const required = ["apiKey", "authDomain", "projectId", "appId"];
  return required.every((key) => {
    const val = config?.[key];
    return typeof val === "string" && val.trim().length > 0 && !val.includes("REPLACE_WITH_");
  });
}

let app = null;
let auth = null;
let googleProvider = null;
let initError = null;

const activeConfig = resolveFirebaseConfig();
export const firebaseReady = isFirebaseConfigured(activeConfig);

if (firebaseReady) {
  try {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(activeConfig);
    auth = getAuth(app);
    auth.useDeviceLanguage();

    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: "select_account" });
  } catch (error) {
    initError = error;
    console.error("Firebase initialization failed:", error);
  }
}

export { app, auth, googleProvider, initError };

/**
 * Maps Firebase Auth error codes to clear, user-friendly messages.
 */
export function getAuthErrorMessage(error) {
  const code = error?.code || "";
  switch (code) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/missing-email":
      return "Please enter your email address.";
    case "auth/user-disabled":
      return "This account has been disabled. Please contact support.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect email or password. Please check your credentials and try again.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in or resetting your password.";
    case "auth/weak-password":
      return "Password is too weak. Use at least 8 characters with uppercase, lowercase, a number, and a symbol.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment before trying again.";
    case "auth/network-request-failed":
      return "Network error. Check your internet connection and try again.";
    case "auth/popup-closed-by-user":
      return "Google sign-in was cancelled before finishing.";
    case "auth/cancelled-popup-request":
      return "Another sign-in popup is already open. Please finish or close it.";
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in popup. Please allow popups for this site and try again.";
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email using a different sign-in method. Sign in with your original method first.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized in Firebase Console. Add localhost / 127.0.0.1 under Authentication → Settings → Authorized domains.";
    case "auth/user-token-expired":
    case "auth/invalid-user-token":
      return "Your session has expired. Please sign in again.";
    case "auth/requires-recent-login":
      return "For security, please sign in again before updating this account detail.";
    case "auth/operation-not-allowed":
      return "This sign-in method is not enabled in your Firebase Console yet.";
    case "app/firebase-not-configured":
      return "Firebase is not configured yet. Add your Web App keys in js/firebase.js (see README.md).";
    default:
      return error?.message || "Authentication failed. Please try again.";
  }
}

/**
 * Evaluates password strength rules for signup UX feedback.
 */
export function evaluatePasswordStrength(password = "") {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const label =
    score <= 1 ? "Weak" : score <= 3 ? "Fair" : score === 4 ? "Strong" : "Very strong";
  const level =
    score <= 1 ? "weak" : score <= 3 ? "fair" : score === 4 ? "strong" : "very-strong";
  const acceptable = checks.length && score >= 3;
  return { checks, score, label, level, acceptable };
}
