import { ShieldCheck } from 'lucide-react';
import { COMPANY_META, NAV_ITEMS } from '../data/navigation.js';

export function Footer({ onSelectSection }) {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-slate-200/80 bg-white/80 backdrop-blur-sm">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
              <span>{COMPANY_META.legalName}</span>
              <span className="hidden text-slate-300 sm:inline">•</span>
              <span className="hidden font-normal text-slate-500 sm:inline">
                {COMPANY_META.platformLabel}
              </span>
            </div>
            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-slate-500">
              <ShieldCheck
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-teal"
                aria-hidden="true"
              />
              <span>
                Structured for Indian company filing records (
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                  {COMPANY_META.dataSourcePath}
                </code>
                ). Displays verified source data only—no synthetic financials are generated.
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className="text-xs font-medium text-slate-600 transition-colors hover:text-indigo-700 focus:outline-none focus-visible:underline"
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <span className="text-xs text-slate-400">© {year}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
