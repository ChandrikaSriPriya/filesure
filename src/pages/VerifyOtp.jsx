import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout.jsx';
import {
  clearPendingOtpSession,
  readPendingOtpSession,
  useAuth,
} from '../context/AuthContext.jsx';
import {
  mapFunctionsError,
  OTP_VERIFIED_SUCCESS_MESSAGE,
} from '../utils/authValidation.js';

const OTP_LENGTH = 6;

function formatTimer(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function VerifyOtp() {
  const { user, authLoading, verifyOtp, resendOtp, isFirebaseConfigured } =
    useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Restore verification target & timers seamlessly across page refreshes
  const initialSession = useMemo(() => {
    const stateEmail = location.state?.email;
    const stored = readPendingOtpSession();

    if (stateEmail) {
      return {
        email: stateEmail,
        expiresAt:
          location.state?.expiresAt ??
          (stored?.email === stateEmail ? stored.expiresAt : null),
        resendAvailableAt:
          location.state?.resendAvailableAt ??
          (stored?.email === stateEmail ? stored.resendAvailableAt : Date.now()),
        initialNotice: location.state?.initialNotice ?? null,
        initialError: location.state?.initialError ?? null,
      };
    }

    return stored
      ? {
          email: stored.email,
          expiresAt: stored.expiresAt ?? null,
          resendAvailableAt: stored.resendAvailableAt ?? Date.now(),
          initialNotice: null,
          initialError: null,
        }
      : null;
  }, [location.state]);

  const [email] = useState(initialSession?.email ?? '');
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(''));
  const [expiresAt, setExpiresAt] = useState(initialSession?.expiresAt ?? null);
  const [resendAvailableAt, setResendAvailableAt] = useState(
    initialSession?.resendAvailableAt ?? 0
  );
  const [nowMs, setNowMs] = useState(Date.now());
  const [statusMessage, setStatusMessage] = useState(
    initialSession?.initialNotice ??
      (initialSession?.expiresAt
        ? 'A 6-digit verification code has been sent to your email address.'
        : null)
  );
  const [errorMessage, setErrorMessage] = useState(
    initialSession?.initialError ?? null
  );
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  const inputRefs = useRef([]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  if (!authLoading && user?.emailVerified) {
    return <Navigate to="/overview" replace />;
  }

  if (!email) {
    return (
      <AuthLayout
        title="Verify your email"
        subtitle="Start by creating an account or signing in to receive a 6-digit verification code."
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
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm text-slate-600">
            No pending email verification session was found. Please sign up or sign in to continue.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              to="/signup"
              className="inline-flex flex-1 items-center justify-center rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Create Account
            </Link>
            <Link
              to="/signin"
              className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-slate-50"
            >
              Sign In
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  const secondsUntilExpiry =
    typeof expiresAt === 'number'
      ? Math.max(0, Math.ceil((expiresAt - nowMs) / 1000))
      : null;
  const isExpired = secondsUntilExpiry === 0 && typeof expiresAt === 'number';

  const resendCooldownSeconds =
    typeof resendAvailableAt === 'number'
      ? Math.max(0, Math.ceil((resendAvailableAt - nowMs) / 1000))
      : 0;
  const canResend = resendCooldownSeconds === 0 && !isResending && !isVerified;

  const otpValue = digits.join('');
  const isComplete = otpValue.length === OTP_LENGTH;

  function handleChange(index, rawValue) {
    if (isVerified) return;
    const numeric = rawValue.replace(/\D/g, '');
    if (!numeric) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Handle multi-digit typing / mobile OTP autofill gracefully
    const chars = numeric.slice(0, OTP_LENGTH - index).split('');
    const next = [...digits];
    chars.forEach((ch, offset) => {
      next[index + offset] = ch;
    });
    setDigits(next);
    if (errorMessage) setErrorMessage(null);

    const nextFocus = Math.min(OTP_LENGTH - 1, index + chars.length);
    inputRefs.current[nextFocus]?.focus();
  }

  function handleKeyDown(index, event) {
    if (event.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
      event.preventDefault();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
      event.preventDefault();
    } else if (event.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
      event.preventDefault();
    }
  }

  function handlePaste(event) {
    event.preventDefault();
    const pasted = event.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, OTP_LENGTH);
    if (!pasted) return;

    const next = Array(OTP_LENGTH).fill('');
    pasted.split('').forEach((ch, i) => {
      next[i] = ch;
    });
    setDigits(next);
    if (errorMessage) setErrorMessage(null);

    const focusIdx = Math.min(OTP_LENGTH - 1, pasted.length - 1);
    inputRefs.current[focusIdx]?.focus();
  }

  async function handleVerify(event) {
    event.preventDefault();
    if (isVerifying || isVerified) return;

    setErrorMessage(null);
    if (!isComplete) {
      setErrorMessage('Please enter all 6 digits of your verification code.');
      return;
    }
    if (isExpired) {
      setErrorMessage(
        'This verification code has expired. Please click Resend OTP for a new code.'
      );
      return;
    }

    setIsVerifying(true);
    try {
      const result = await verifyOtp({ email, otp: otpValue });
      setIsVerified(true);
      setStatusMessage(result.message || OTP_VERIFIED_SUCCESS_MESSAGE);
      setTimeout(() => {
        navigate('/signin', {
          replace: true,
          state: {
            registrationSuccess: result.message || OTP_VERIFIED_SUCCESS_MESSAGE,
            email,
          },
        });
      }, 900);
    } catch (error) {
      setErrorMessage(mapFunctionsError(error));
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleResend() {
    if (!canResend) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setIsResending(true);

    try {
      const data = await resendOtp(email);
      if (data.alreadyVerified) {
        clearPendingOtpSession();
        navigate('/signin', {
          replace: true,
          state: {
            registrationSuccess:
              'Your email address is already verified. Please sign in to continue.',
            email,
          },
        });
        return;
      }

      setDigits(Array(OTP_LENGTH).fill(''));
      setExpiresAt(data.expiresAt ?? Date.now() + 5 * 60 * 1000);
      setResendAvailableAt(data.resendAvailableAt ?? Date.now() + 30 * 1000);
      setNowMs(Date.now());
      setStatusMessage('A fresh 6-digit verification code has been sent to your email.');
      inputRefs.current[0]?.focus();
    } catch (error) {
      setErrorMessage(mapFunctionsError(error));
    } finally {
      setIsResending(false);
    }
  }

  function handleChangeEmail() {
    clearPendingOtpSession();
    navigate('/signup', { replace: true });
  }

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Enter the 6-digit code sent to your email address."
      isFirebaseConfigured={isFirebaseConfigured}
      footer={
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-center sm:gap-5">
          <button
            type="button"
            onClick={handleChangeEmail}
            className="font-semibold text-slate-600 hover:text-navy-900 hover:underline"
          >
            Change email
          </button>
          <span className="hidden text-slate-300 sm:inline">•</span>
          <Link
            to="/signin"
            className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-navy-900 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Target email chip */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/60 px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <MailCheck className="h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
            <span className="truncate font-semibold text-navy-900">{email}</span>
          </div>

          {secondsUntilExpiry !== null && !isVerified && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                isExpired
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : secondsUntilExpiry <= 60
                    ? 'border-orange-200 bg-orange-50 text-orange-800'
                    : 'border-indigo-200 bg-white text-indigo-700'
              }`}
            >
              <Clock className="h-3 w-3" aria-hidden="true" />
              {isExpired ? 'Expired' : formatTimer(secondsUntilExpiry)}
            </span>
          )}
        </div>

        {statusMessage && !errorMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs leading-relaxed text-emerald-900"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-green"
              aria-hidden="true"
            />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-red-900"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-red"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-5">
          {/* Six individual OTP input boxes */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold text-slate-700">
              6-digit verification code
            </legend>
            <div
              className="grid grid-cols-6 gap-2 sm:gap-2.5"
              onPaste={handlePaste}
            >
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  pattern="\d*"
                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                  maxLength={1}
                  value={digit}
                  disabled={isVerifying || isVerified}
                  aria-label={`Digit ${idx + 1} of 6`}
                  onChange={(e) => handleChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className={`h-12 w-full rounded-xl border text-center font-display text-xl font-extrabold tabular-nums transition-all focus:outline-none focus:ring-2 sm:h-14 sm:text-2xl ${
                    isVerified
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : errorMessage
                        ? 'border-red-300 bg-red-50/40 text-navy-900 focus:border-red-400 focus:ring-red-500/20'
                        : digit
                          ? 'border-indigo-400 bg-indigo-50/40 text-navy-900 focus:border-indigo-500 focus:ring-indigo-500/20'
                          : 'border-slate-200 bg-slate-50/70 text-navy-900 focus:border-indigo-500 focus:bg-white focus:ring-indigo-500/20'
                  }`}
                />
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Tip: You can paste all 6 digits directly into any box.
            </p>
          </fieldset>

          <button
            type="submit"
            disabled={isVerifying || isVerified || !isComplete || isExpired}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
          >
            {isVerifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Verifying code…</span>
              </>
            ) : isVerified ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Verified! Redirecting…</span>
              </>
            ) : (
              <span>Verify OTP</span>
            )}
          </button>
        </form>

        {/* Resend OTP section */}
        <div className="flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs sm:flex-row">
          <span className="text-slate-500">Didn&apos;t receive the code?</span>
          <button
            type="button"
            onClick={handleResend}
            disabled={!canResend}
            className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 transition-colors hover:text-navy-900 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isResending ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isResending ? (
              <span>Sending…</span>
            ) : resendCooldownSeconds > 0 ? (
              <span className="tabular-nums">
                Resend OTP in {resendCooldownSeconds}s
              </span>
            ) : (
              <span>Resend OTP</span>
            )}
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
