import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

function getInitials(name, email) {
  if (typeof name === 'string' && name.trim()) {
    const parts = name.trim().split(/\s+/);
    return parts
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase();
  }
  if (typeof email === 'string' && email.trim()) {
    return email.trim()[0].toUpperCase();
  }
  return 'U';
}

export function UserMenu({ onLogout }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const displayName = user.displayName || 'CompanyStory User';
  const email = user.email || '';
  const initials = getInitials(user.displayName, email);

  async function handleLogoutClick() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      setOpen(false);
      await onLogout?.();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open user profile menu"
        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 text-left shadow-xs transition-colors hover:border-indigo-200 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-navy-900 to-indigo-600 text-[11px] font-bold text-white">
          {initials}
        </span>
        <span className="hidden max-w-[110px] truncate text-xs font-semibold text-navy-900 xl:inline">
          {displayName}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl z-50"
        >
          <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 to-indigo-600 text-xs font-bold text-white">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-navy-900">
                  {displayName}
                </p>
                <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
                  <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{email}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="p-1.5">
            <div className="flex items-center gap-2 rounded-xl px-3 py-2 text-[11px] text-slate-500">
              <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Authenticated session</span>
            </div>

            <button
              type="button"
              role="menuitem"
              onClick={handleLogoutClick}
              disabled={loggingOut}
              className="mt-0.5 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{loggingOut ? 'Signing out…' : 'Logout'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
