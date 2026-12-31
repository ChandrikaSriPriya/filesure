import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { NAV_ITEMS } from '../data/navigation.js';
import { BrandLogo } from './BrandLogo.jsx';
import { UserMenu } from './UserMenu.jsx';

const STATUS_STYLES = {
  loading: {
    label: 'Loading',
    dot: 'bg-indigo-500 animate-pulse',
    pill: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  },
  empty: {
    label: 'Awaiting data',
    dot: 'bg-amber-500',
    pill: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  ready: {
    label: 'Records ready',
    dot: 'bg-emerald-500',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
  error: {
    label: 'Data error',
    dot: 'bg-red-500',
    pill: 'bg-red-50 text-red-700 border-red-200/80',
  },
};

function StatusBadge({ statusKey }) {
  const style = STATUS_STYLES[statusKey] || STATUS_STYLES.empty;
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap ${style.pill}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${style.dot}`}
        aria-hidden="true"
      />
      {style.label}
    </span>
  );
}

export function Navbar({
  activeSection,
  onSelectSection,
  onLogout,
  dataStatus = 'empty',
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile menu when resizing up to desktop
  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const handleChange = (event) => {
      if (event.matches) setMobileMenuOpen(false);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  function handleNavigate(sectionId) {
    onSelectSection(sectionId);
    setMobileMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md shadow-[var(--shadow-nav)]">
      {/* Subtle signature top accent line */}
      <div
        className="h-[3px] w-full bg-gradient-to-r from-navy-900 via-indigo-600 to-brand-teal"
        aria-hidden="true"
      />

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-[70px] lg:px-8">
        <BrandLogo onClick={() => handleNavigate('overview')} />

        {/* Desktop navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 rounded-2xl border border-slate-200/80 bg-slate-100/75 p-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-medium whitespace-nowrap transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
                  isActive
                    ? 'bg-navy-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-navy-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${isActive ? 'text-indigo-200' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right utility area */}
        <div className="flex items-center gap-2">
          <div className="hidden md:block">
            <StatusBadge statusKey={dataStatus} />
          </div>

          <UserMenu onLogout={onLogout} />

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-navy-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 lg:hidden"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Tablet & mobile navigation drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-primary-nav"
          className="border-t border-slate-200/80 bg-white px-4 pb-4 pt-3 shadow-lg lg:hidden sm:px-6"
        >
          <div className="mb-3 flex items-center justify-between px-1 sm:hidden">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Dataset status
            </span>
            <StatusBadge statusKey={dataStatus} />
          </div>

          <nav aria-label="Mobile navigation" className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
                    isActive
                      ? 'bg-navy-900 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      isActive ? 'bg-white/15 text-white' : `${item.accent.bg} ${item.accent.text}`
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate">{item.label}</div>
                    <div
                      className={`truncate text-xs font-normal ${
                        isActive ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {item.eyebrow}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
