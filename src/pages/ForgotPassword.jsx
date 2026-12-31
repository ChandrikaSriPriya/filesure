import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
} from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { mapFirebaseAuthError, validateEmail } from '../utils/authValidation.js';

export function ForgotPassword() {
  const { resetPassword, isFirebaseConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const [authError, setAuthError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    setAuthError(null);
    setSuccessMessage(null);

    const err = validateEmail(email);
    setFieldError(err);
    if (err) return;

    setIsSubmitting(true);
    try {
      const result = await resetPassword(email);
      setSuccessMessage(result.message);
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your registered email and we'll send you a reset link."
      isFirebaseConfigured={isFirebaseConfigured}
      footer={
        <Link
          to="/signin"
          className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 hover:text-navy-900 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Sign In</span>
        </Link>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {successMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs leading-relaxed text-emerald-900"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-green"
              aria-hidden="true"
            />
            <span>{successMessage}</span>
          </div>
        )}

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

        <div className="space-y-1.5">
          <label
            htmlFor="reset-email"
            className="block text-xs font-semibold text-slate-700"
          >
            Registered email address
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              aria-invalid={Boolean(fieldError)}
              placeholder="name@company.com"
              className={`w-full rounded-xl border bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
                fieldError
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
          </div>
          {fieldError && (
            <p className="text-xs font-medium text-brand-red">{fieldError}</p>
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
              <span>Sending reset email…</span>
            </>
          ) : (
            <span>Reset Password</span>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
