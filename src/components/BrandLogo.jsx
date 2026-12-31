import { Layers } from 'lucide-react';
import { COMPANY_META } from '../data/navigation.js';

export function BrandLogo({ onClick, compact = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 rounded-xl p-1 -ml-1 transition-colors"
      aria-label={`${COMPANY_META.legalName} — go to Overview`}
    >
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 via-navy-800 to-indigo-600 text-white shadow-sm ring-1 ring-inset ring-white/15 transition-transform duration-150 group-hover:scale-[1.02]">
        <Layers className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
        <span
          className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand-teal"
          aria-hidden="true"
        />
      </div>

      <div className="min-w-0 leading-tight">
        <div className="truncate font-display text-[15px] font-bold tracking-tight text-navy-900 sm:text-base">
          {COMPANY_META.shortName}
        </div>
        {!compact && (
          <div className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
            Private Limited
          </div>
        )}
      </div>
    </button>
  );
}
