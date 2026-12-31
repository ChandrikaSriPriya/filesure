import { Navigate, useLocation } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Protects private CompanyStory routes using Firebase auth state.
 * Waits for `onAuthStateChanged` before redirecting, blocks unauthenticated
 * users (redirecting to /signin), AND blocks unverified accounts (redirecting
 * to /verify-otp).
 */
export function ProtectedRoute({ children }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="app-canvas flex min-h-screen flex-col items-center justify-center p-6"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-indigo-600 text-white shadow-md">
          <Layers className="h-6 w-6 animate-pulse" aria-hidden="true" />
        </div>
        <p className="mt-4 text-sm font-semibold text-navy-900">
          Verifying your session…
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Loading Tarangini Packaging CompanyStory
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/signin" state={{ from: location }} replace />;
  }

  if (!user.emailVerified) {
    return (
      <Navigate
        to="/verify-otp"
        state={{ email: user.email, fromSignIn: true }}
        replace
      />
    );
  }

  return children;
}
