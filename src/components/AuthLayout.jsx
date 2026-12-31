import { AlertTriangle, BarChart3, Layers, ShieldCheck, Sparkles } from 'lucide-react';
import { missingFirebaseEnvKeys } from '../config/firebase.js';

export function AuthLayout({
  title,
  subtitle,
  isFirebaseConfigured = true,
  children,
  footer,
}) {
  return (
    <div className="app-canvas flex min-h-screen flex-col lg:flex-row">
      {/* Left Brand Showcase Panel (Desktop) */}
      <aside className="relative hidden w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-indigo-800 p-10 text-white lg:flex lg:w-[46%] xl:w-[44%] xl:p-12">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-teal/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-indigo-400/20 blur-3xl"
          aria-hidden="true"
        />

        {/* Brand Header */}
        <div className="relative flex items-center gap-3">
          <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-inset ring-white/20 backdrop-blur-sm">
            <Layers className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
            <span
              className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-navy-900 bg-brand-teal"
              aria-hidden="true"
            />
          </div>
          <div className="leading-tight">
            <div className="font-display text-lg font-extrabold tracking-tight text-white">
              CompanyStory
            </div>
            <div className="text-xs font-medium text-indigo-200">
              Tarangini Packaging Private Limited
            </div>
          </div>
        </div>

        {/* Center Visual / Narrative */}
        <div className="relative my-10 space-y-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-300/30 bg-teal-400/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-teal-200">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Financial Intelligence Platform
            </span>
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-white xl:text-[34px]">
              Turn raw Indian company filings into a clear, auditable story.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-indigo-100/85">
              Secure workspace for CAs, lawyers, investors, and business owners to inspect normalized financials, corporate milestones, and data-quality diagnostics.
            </p>
          </div>

          {/* Abstract financial intelligence graphic card */}
          <div className="max-w-sm rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur-sm">
            <div className="flex items-center justify-between text-xs text-indigo-200">
              <span className="font-semibold text-white">Filing Intelligence Snapshot</span>
              <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                Protected
              </span>
            </div>
            <div className="mt-4 flex items-end gap-2" aria-hidden="true">
              {[28, 44, 62, 54, 78, 92].map((height, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-t-md bg-gradient-to-t from-brand-teal/60 to-indigo-300/90"
                  style={{ height: `${height}px` }}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-indigo-200">
              <span>Normalized INR Analytics</span>
              <span>Rule-Based Audits</span>
            </div>
          </div>
        </div>

        {/* Bottom Feature Points */}
        <ul className="relative space-y-2.5 text-xs text-indigo-100/90">
          <li className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
            <span>Authenticated access powered by Firebase Auth</span>
          </li>
          <li className="flex items-center gap-2.5">
            <BarChart3 className="h-4 w-4 shrink-0 text-indigo-300" aria-hidden="true" />
            <span>Complete source filing audit trail with zero fake modifications</span>
          </li>
        </ul>
      </aside>

      {/* Right Form Panel */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6 lg:px-12">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile brand header */}
          <div className="flex flex-col items-center text-center lg:hidden">
            <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 to-indigo-600 text-white shadow-sm">
              <Layers className="h-5 w-5" aria-hidden="true" />
              <span
                className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand-teal"
                aria-hidden="true"
              />
            </div>
            <div className="mt-2 font-display text-lg font-extrabold text-navy-900">
              CompanyStory
            </div>
            <div className="text-xs text-slate-500">
              Tarangini Packaging Private Limited
            </div>
          </div>

          {!isFirebaseConfigured && (
            <div
              role="alert"
              className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 shadow-xs"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-bold">Firebase configuration required</p>
                  <p>
                    Copy <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px]">.env.example</code> to{' '}
                    <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px]">.env</code> and set:{' '}
                    <span className="font-mono text-[10px]">
                      {missingFirebaseEnvKeys.join(', ')}
                    </span>
                    .
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-navy-900">
                {title}
              </h2>
              {subtitle && (
                <p className="text-sm text-slate-500">{subtitle}</p>
              )}
            </div>

            <div className="mt-6">{children}</div>
          </div>

          {footer && (
            <div className="text-center text-sm text-slate-600">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}
