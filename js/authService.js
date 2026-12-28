/**
 * authService.js
 * Modular Firebase Authentication service wrapping real Firebase SDK calls.
 * Never simulates authentication and never stores plain-text passwords in browser storage.
 */

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithPopup,
  signOut,
  updateProfile,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  reload,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";

import { auth, googleProvider, firebaseReady } from "./firebase.js";

function assertConfigured() {
  if (!firebaseReady || !auth) {
    const err = new Error("Firebase is not configured yet.");
    err.code = "app/firebase-not-configured";
    throw err;
  }
}

/**
 * Signs in with Email + Password using real Firebase persistence.
 * Remember me = true  -> browserLocalPersistence (persists across browser restarts)
 * Remember me = false -> browserSessionPersistence (clears when tab/window closes)
 */
export async function loginWithEmail(email, password, rememberMe = true) {
  assertConfigured();
  await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  await reload(credential.user);
  return credential.user;
}

/**
 * Registers a new user, sets their display name, and triggers a real verification email.
 */
export async function signupWithEmail(fullName, email, password) {
  assertConfigured();
  await setPersistence(auth, browserLocalPersistence);
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = fullName.trim();
  if (cleanName) {
    await updateProfile(credential.user, { displayName: cleanName });
  }
  await sendEmailVerification(credential.user, {
    url: `${window.location.origin}/auth.html?verified=1`,
  });
  return credential.user;
}

/**
 * Resends a real Firebase verification email to the signed-in user.
 */
export async function resendVerificationEmail() {
  assertConfigured();
  if (!auth.currentUser) {
    const err = new Error("No active user session found. Please sign in again.");
    err.code = "auth/user-token-expired";
    throw err;
  }
  await sendEmailVerification(auth.currentUser, {
    url: `${window.location.origin}/auth.html?verified=1`,
  });
}

/**
 * Reloads the current user from Firebase servers to check real emailVerified status.
 */
export async function refreshVerificationStatus() {
  assertConfigured();
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  // Refresh ID token claims after verification so protected calls reflect latest status
  if (auth.currentUser.emailVerified) {
    await auth.currentUser.getIdToken(true);
  }
  return auth.currentUser;
}

/**
 * Sends a real Firebase password reset email.
 */
export async function resetPassword(email) {
  assertConfigured();
  await sendPasswordResetEmail(auth, email.trim(), {
    url: `${window.location.origin}/auth.html`,
  });
}

/**
 * Signs in using Google OAuth via Firebase popup flow.
 */
export async function signInWithGoogle() {
  assertConfigured();
  await setPersistence(auth, browserLocalPersistence);
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

/**
 * Updates the signed-in user's display name in Firebase Auth.
 */
export async function updateDisplayName(newName) {
  assertConfigured();
  if (!auth.currentUser) {
    const err = new Error("Please sign in again to update your profile.");
    err.code = "auth/user-token-expired";
    throw err;
  }
  await updateProfile(auth.currentUser, { displayName: newName.trim() });
  await reload(auth.currentUser);
  return auth.currentUser;
}

/**
 * Signs out the current Firebase session cleanly.
 */
export async function logoutUser() {
  if (!firebaseReady || !auth) return;
  await signOut(auth);
}

/**
 * Subscribes to Firebase auth state changes.
 * Returns an unsubscribe function (no-op if Firebase is not configured).
 */
export function observeAuthState(callback) {
  if (!firebaseReady || !auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback, () => callback(null));
}

/**
 * Determines whether a user satisfies authenticated access rules:
 * Google-authenticated accounts are verified automatically; email/password requires emailVerified.
 */
export function isUserVerified(user) {
  if (!user) return false;
  if (user.emailVerified) return true;
  return user.providerData?.some((p) => p.providerId === "google.com") ?? false;
}
