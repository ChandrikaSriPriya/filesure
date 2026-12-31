import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  mapFirebaseAuthError,
  validateSignInForm,
} from '../utils/authValidation.js';

export function SignIn() {
  const { user, authLoading, signIn, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const registrationMessage = location.state?.registrationSuccess ?? null;
  const prefilledEmail = location.state?.email ?? '';
  const redirectTarget = location.state?.from?.pathname
    ? `${location.state.from.pathname}${location.state.from.search ?? ''}${location.state.from.hash ?? ''}`
    : '/overview';

  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [authError, setAuthError] = useState(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated, navigate straight to the intended dashboard page
  if (!authLoading && user) {
    return <Navigate to={redirectTarget} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    setAuthError(null);
    setUnverifiedEmail(null);
    const { valid, errors } = validateSignInForm({ email, password });
    setFieldErrors(errors);
    if (!valid) return;

    setIsSubmitting(true);
    try {
      await signIn({ email, password, rememberMe });
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
      if (error?.code === 'auth/email-not-verified') {
        setUnverifiedEmail(error.email || email.trim().toLowerCase());
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to access Tarangini Packaging CompanyStory."
      isFirebaseConfigured={isFirebaseConfigured}
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link
            to="/signup"
            className="font-semibold text-indigo-700 hover:text-navy-900 hover:underline"
          >
            Create an Account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {registrationMessage && !authError && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs leading-relaxed text-emerald-900"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-green"
              aria-hidden="true"
            />
            <span>{registrationMessage}</span>
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-red-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-red"
                aria-hidden="true"
              />
              <span>{authError}</span>
            </div>
            {unverifiedEmail && (
              <Link
                to="/verify-otp"
                state={{ email: unverifiedEmail, fromSignIn: true }}
                className="inline-flex items-center rounded-lg bg-navy-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700"
              >
                Enter 6-digit OTP to verify
              </Link>
            )}
          </div>
        )}

        {/* Email field */}
        <div className="space-y-1.5">
          <label
            htmlFor="signin-email"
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
              id="signin-email"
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
              aria-describedby={fieldErrors.email ? 'signin-email-err' : undefined}
              placeholder="name@company.com"
              className={`w-full rounded-xl border bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
                fieldErrors.email
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
          </div>
          {fieldErrors.email && (
            <p id="signin-email-err" className="text-xs font-medium text-brand-red">
              {fieldErrors.email}
            </p>
          )}
        </div>

        {/* Password field */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="signin-password"
              className="block text-xs font-semibold text-slate-700"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-indigo-700 hover:text-navy-900 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="signin-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: null }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'signin-password-err' : undefined}
              placeholder="Enter your password"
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
          {fieldErrors.password && (
            <p id="signin-password-err" className="text-xs font-medium text-brand-red">
              {fieldErrors.password}
            </p>
          )}
        </div>

        {/* Remember me */}
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Remember me on this device</span>
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-65 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Signing in…</span>
            </>
          ) : (
            <span>Sign In</span>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
