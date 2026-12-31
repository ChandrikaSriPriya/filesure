/**
 * Pure authentication form validation and Firebase error mapping utilities.
 * Keeps validation rules completely decoupled from React UI components.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const REGISTRATION_SUCCESS_MESSAGE =
  'Your account has been created successfully. Please sign in to continue.';

export const OTP_VERIFIED_SUCCESS_MESSAGE =
  'Your email has been verified successfully. Please sign in to continue.';

export const PENDING_OTP_STORAGE_KEY = 'companystory_pending_otp';

export function validateEmail(email) {
  if (typeof email !== 'string' || !email.trim()) {
    return 'Email address is required.';
  }
  if (!EMAIL_RE.test(email.trim())) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function evaluatePasswordRules(password = '') {
  const value = typeof password === 'string' ? password : '';
  const checks = {
    minLength: value.length >= 8,
    uppercase: /[A-Z]/.test(value),
    lowercase: /[a-z]/.test(value),
    number: /\d/.test(value),
  };

  const valid =
    checks.minLength &&
    checks.uppercase &&
    checks.lowercase &&
    checks.number;

  return { valid, checks };
}

export function validateSignInForm({ email = '', password = '' }) {
  const errors = {};

  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;

  if (typeof password !== 'string' || !password) {
    errors.password = 'Password is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateSignUpForm({
  fullName = '',
  email = '',
  password = '',
  confirmPassword = '',
}) {
  const errors = {};

  if (typeof fullName !== 'string' || fullName.trim().length < 2) {
    errors.fullName = 'Full name is required (at least 2 characters).';
  }

  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;

  const { valid: strongPassword, checks } = evaluatePasswordRules(password);
  if (!password) {
    errors.password = 'Password is required.';
  } else if (!strongPassword) {
    const missing = [];
    if (!checks.minLength) missing.push('at least 8 characters');
    if (!checks.uppercase) missing.push('one uppercase letter');
    if (!checks.lowercase) missing.push('one lowercase letter');
    if (!checks.number) missing.push('one number');
    errors.password = `Password must contain ${missing.join(', ')}.`;
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Maps Firebase Authentication error codes to clear, user-friendly messages.
 */
export function mapFirebaseAuthError(error) {
  const code = error?.code ?? '';

  switch (code) {
    case 'auth/user-not-found':
      return 'No account found with this email. Please create an account first.';
    case 'auth/wrong-password':
      return 'Incorrect password. Please try again.';
    case 'auth/invalid-credential':
      return 'Invalid email or password. If you do not have an account yet, please create one first.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password does not meet security requirements. Use at least 8 characters with uppercase, lowercase, and a number.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact your administrator.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in the Firebase Console yet.';
    case 'auth/email-not-verified':
      return 'Please verify your email address with the 6-digit OTP before signing in.';
    case 'auth/configuration-missing':
      return 'Firebase is not configured yet. Add your VITE_FIREBASE_* values to a .env file and restart the dev server.';
    default:
      return error?.message
        ? `Authentication error: ${error.message}`
        : 'Unable to complete the request. Please try again.';
  }
}

/**
 * Formats errors returned by Firebase HTTPS Callable Cloud Functions.
 */
export function mapFunctionsError(error) {
  if (!error) return 'Unable to complete verification. Please try again.';

  const rawCode = String(error.code || '').replace(/^functions\//, '');
  const message = typeof error.message === 'string' ? error.message.trim() : '';

  if (message && !/^INTERNAL$/i.test(message)) {
    return message;
  }

  switch (rawCode) {
    case 'deadline-exceeded':
      return 'This verification code has expired. Please request a new OTP.';
    case 'resource-exhausted':
      return 'Too many attempts. Please wait a moment before requesting another OTP.';
    case 'not-found':
      return 'No active verification code found. Please request a new OTP.';
    case 'unavailable':
      return 'Verification service is temporarily unavailable. Please try again shortly.';
    case 'failed-precondition':
      return 'Backend OTP service is not configured yet. Check Cloud Functions secrets.';
    default:
      return 'Unable to complete verification. Please try again.';
  }
}
