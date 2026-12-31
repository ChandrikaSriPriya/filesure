import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../config/firebase.js';
import {
  requestResendOtp,
  requestSendOtp,
  requestVerifyOtp,
} from '../config/otpApi.js';
import {
  OTP_VERIFIED_SUCCESS_MESSAGE,
  PENDING_OTP_STORAGE_KEY,
} from '../utils/authValidation.js';

const AuthContext = createContext(null);

function createConfigError() {
  const err = new Error('Firebase configuration is missing.');
  err.code = 'auth/configuration-missing';
  return err;
}

function savePendingOtpSession(data) {
  try {
    sessionStorage.setItem(PENDING_OTP_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readPendingOtpSession() {
  try {
    const raw = sessionStorage.getItem(PENDING_OTP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.email === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPendingOtpSession() {
  try {
    sessionStorage.removeItem(PENDING_OTP_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  // Prevents brief dashboard/redirect flash while signUp creates user, sends OTP, and signs out
  const isRegisteringRef = useRef(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (isRegisteringRef.current) return;
      setUser(firebaseUser);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const sendOtp = useCallback(async (email) => {
    const cleanEmail = email.trim().toLowerCase();
    const data = await requestSendOtp(cleanEmail);

    if (!data.alreadyVerified && data.expiresAt) {
      savePendingOtpSession({
        email: cleanEmail,
        expiresAt: data.expiresAt,
        resendAvailableAt: data.resendAvailableAt ?? Date.now() + 30_000,
      });
    }

    return data;
  }, []);

  const resendOtp = useCallback(async (email) => {
    const cleanEmail = email.trim().toLowerCase();
    const data = await requestResendOtp(cleanEmail);

    if (!data.alreadyVerified && data.expiresAt) {
      savePendingOtpSession({
        email: cleanEmail,
        expiresAt: data.expiresAt,
        resendAvailableAt: data.resendAvailableAt ?? Date.now() + 30_000,
      });
    }

    return data;
  }, []);

  const verifyOtp = useCallback(async ({ email, otp }) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = String(otp || '').trim();
    const data = await requestVerifyOtp(cleanEmail, cleanOtp);
    clearPendingOtpSession();

    return {
      ...data,
      verified: true,
      message: data?.message || OTP_VERIFIED_SUCCESS_MESSAGE,
    };
  }, []);

  const signUp = useCallback(
    async ({ fullName, email, password }) => {
      if (!isFirebaseConfigured || !auth) throw createConfigError();

      const cleanName = fullName.trim();
      const cleanEmail = email.trim().toLowerCase();

      isRegisteringRef.current = true;
      try {
        // 1. Create Firebase Authentication account (unverified until OTP succeeds)
        const credential = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );

        // 2. Save user's display name on Auth profile
        await updateProfile(credential.user, { displayName: cleanName });

        // 3. Optionally store non-sensitive user profile metadata in Firestore
        if (db) {
          try {
            await setDoc(
              doc(db, 'users', credential.user.uid),
              {
                uid: credential.user.uid,
                fullName: cleanName,
                email: cleanEmail,
                emailVerified: false,
                createdAt: serverTimestamp(),
              },
              { merge: true }
            );
          } catch (firestoreErr) {
            if (import.meta.env.DEV) {
              console.warn(
                'Optional Firestore profile creation skipped:',
                firestoreErr?.message
              );
            }
          }
        }

        // 4. Ask backend Cloud Function to generate & email the 6-digit OTP
        let otpResult = null;
        let otpError = null;
        try {
          otpResult = await sendOtp(cleanEmail);
        } catch (err) {
          otpError = err;
          savePendingOtpSession({
            email: cleanEmail,
            expiresAt: null,
            resendAvailableAt: Date.now(),
          });
        }

        // 5. Immediately sign out so unverified accounts cannot access protected routes
        await firebaseSignOut(auth);
        setUser(null);

        return {
          success: true,
          email: cleanEmail,
          otpSent: Boolean(otpResult?.success),
          expiresAt: otpResult?.expiresAt ?? null,
          resendAvailableAt: otpResult?.resendAvailableAt ?? Date.now(),
          otpError,
        };
      } catch (error) {
        if (auth.currentUser) {
          await firebaseSignOut(auth).catch(() => {});
        }
        setUser(null);
        throw error;
      } finally {
        isRegisteringRef.current = false;
      }
    },
    [sendOtp]
  );

  const signIn = useCallback(async ({ email, password, rememberMe = true }) => {
    if (!isFirebaseConfigured || !auth) throw createConfigError();

    const cleanEmail = email.trim().toLowerCase();
    await setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence
    );

    const credential = await signInWithEmailAndPassword(
      auth,
      cleanEmail,
      password
    );

    // Always reload to fetch the latest Admin-SDK-updated emailVerified status
    await reload(credential.user);

    if (!credential.user.emailVerified) {
      await firebaseSignOut(auth);
      setUser(null);
      const err = new Error(
        'Please verify your email address with the 6-digit OTP before signing in.'
      );
      err.code = 'auth/email-not-verified';
      err.email = cleanEmail;
      throw err;
    }

    setUser(auth.currentUser ?? credential.user);
    return auth.currentUser ?? credential.user;
  }, []);

  const signOut = useCallback(async () => {
    if (!isFirebaseConfigured || !auth) {
      setUser(null);
      return;
    }
    await firebaseSignOut(auth);
    setUser(null);
  }, []);

  const resetPassword = useCallback(async (email) => {
    if (!isFirebaseConfigured || !auth) throw createConfigError();
    const cleanEmail = email.trim().toLowerCase();
    await sendPasswordResetEmail(auth, cleanEmail);
    return {
      success: true,
      message:
        'Password reset email sent. Please check your inbox (and spam folder) for instructions.',
    };
  }, []);

  const getCurrentUser = useCallback(() => auth?.currentUser ?? null, []);

  const value = useMemo(
    () => ({
      user,
      authLoading,
      isAuthenticated: Boolean(user && user.emailVerified),
      isFirebaseConfigured,
      signUp,
      signIn,
      signOut,
      resetPassword,
      getCurrentUser,
      sendOtp,
      verifyOtp,
      resendOtp,
    }),
    [
      user,
      authLoading,
      signUp,
      signIn,
      signOut,
      resetPassword,
      getCurrentUser,
      sendOtp,
      verifyOtp,
      resendOtp,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
