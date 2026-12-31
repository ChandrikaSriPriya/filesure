import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  evaluatePasswordRules,
  mapFirebaseAuthError,
  mapFunctionsError,
  validateSignUpForm,
} from '../utils/authValidation.js';

function PasswordCheckItem({ met, label }) {
  return (
    <li
      className={`flex items-center gap-1.5 text-[11px] font-medium ${
        met ? 'text-emerald-700' : 'text-slate-500'
      }`}
    >
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
          met
            ? 'border-emerald-300 bg-emerald-100 text-emerald-700'
            : 'border-slate-200 bg-slate-50 text-transparent'
        }`}
      >
        <Check className="h-2.5 w-2.5" aria-hidden="true" />
      </span>
      <span>{label}</span>
    </li>
  );
}

export function SignUp() {
  const { user, authLoading, signUp, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [authError, setAuthError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!authLoading && user && !isSubmitting) {
    return <Navigate to="/overview" replace />;
  }

  const { checks } = evaluatePasswordRules(password);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    setAuthError(null);
    const { valid, errors } = validateSignUpForm({
      fullName,
      email,
      password,
      confirmPassword,
    });
    setFieldErrors(errors);
    if (!valid) return;

    setIsSubmitting(true);
    try {
      const result = await signUp({ fullName, email, password });
      navigate('/verify-otp', {
        replace: true,
        state: {
          email: result.email,
          expiresAt: result.expiresAt,
          resendAvailableAt: result.resendAvailableAt,
          initialNotice: result.otpSent
            ? 'Your account has been created. Enter the 6-digit code sent to your email to verify.'
            : null,
          initialError: result.otpError
            ? mapFunctionsError(result.otpError)
            : null,
        },
      });
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Register first, then sign in to access CompanyStory."
      isFirebaseConfigured={isFirebaseConfigured}
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/signin"
            className="font-semibold text-indigo-700 hover:text-navy-900 hover:underline"
          >
            Sign In
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {authError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-red-900"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-red"
              aria-hidden="true"
            />
            <span>{authError}</span>
          </div>
        )}

        {/* Full name */}
        <div className="space-y-1.5">
          <label
            htmlFor="signup-name"
            className="block text-xs font-semibold text-slate-700"
          >
            Full name
          </label>
          <div className="relative">
            <User
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fieldErrors.fullName) {
                  setFieldErrors((prev) => ({ ...prev, fullName: null }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.fullName)}
              placeholder="Your full name"
              className={`w-full rounded-xl border bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
                fieldErrors.fullName
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
          </div>
          {fieldErrors.fullName && (
            <p className="text-xs font-medium text-brand-red">{fieldErrors.fullName}</p>
          )}
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <label
            htmlFor="signup-email"
            className="block text-xs font-semibold text-slate-700"
          >
            Email address
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: null }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              placeholder="name@company.com"
              className={`w-full rounded-xl border bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
                fieldErrors.email
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
          </div>
          {fieldErrors.email && (
            <p className="text-xs font-medium text-brand-red">{fieldErrors.email}</p>
          )}
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <label
            htmlFor="signup-password"
            className="block text-xs font-semibold text-slate-700"
          >
            Password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: null }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              placeholder="Create a strong password"
              className={`w-full rounded-xl border bg-slate-50/70 py-2.5 pl-10 pr-11 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
                fieldErrors.password
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <ul className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5">
            <PasswordCheckItem met={checks.minLength} label="8+ characters" />
            <PasswordCheckItem met={checks.uppercase} label="Uppercase letter" />
            <PasswordCheckItem met={checks.lowercase} label="Lowercase letter" />
            <PasswordCheckItem met={checks.number} label="At least one number" />
          </ul>

          {fieldErrors.password && (
            <p className="text-xs font-medium text-brand-red">{fieldErrors.password}</p>
          )}
        </div>

        {/* Confirm password */}
        <div className="space-y-1.5">
          <label
            htmlFor="signup-confirm-password"
            className="block text-xs font-semibold text-slate-700"
          >
            Confirm password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="signup-confirm-password"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: null }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              placeholder="Re-enter your password"
              className={`w-full rounded-xl border bg-slate-50/70 py-2.5 pl-10 pr-11 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
                fieldErrors.confirmPassword
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
            >
              {showConfirm ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <p className="text-xs font-medium text-brand-red">
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-65 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Creating account…</span>
            </>
          ) : (
            <span>Create Account</span>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
