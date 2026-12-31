import { useState } from 'react';
import { ChevronDown, ChevronUp, FileJson } from 'lucide-react';

export function OriginalFilingToggle({
  label = 'Inspect Original Filing',
  payload,
}) {
  const [open, setOpen] = useState(false);
  if (!payload) return null;

  return (
    <div className="border-t border-slate-100 pt-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:text-navy-900 focus:outline-none focus-visible:underline"
      >
        <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{label}</span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="mt-2.5 overflow-hidden rounded-xl border border-slate-200 bg-navy-950 p-3">
          <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-200">
            {JSON.stringify(payload, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
