export function ChartCard({
  icon: Icon,
  title,
  subtitle,
  badge,
  accent = 'indigo',
  controls,
  legend,
  footer,
  children,
}) {
  const accentStyles = {
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    teal: 'bg-teal-50 text-teal-700 border-teal-200/80',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    purple: 'bg-purple-50 text-purple-700 border-purple-200/80',
    orange: 'bg-orange-50 text-orange-700 border-orange-200/80',
  };

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          {Icon && (
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${accentStyles[accent] ?? accentStyles.indigo}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-navy-900">{title}</h3>
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs leading-relaxed text-slate-500">{subtitle}</p>
            )}
          </div>
        </div>

        {controls && <div className="flex shrink-0 items-center gap-2">{controls}</div>}
      </div>

      {legend && <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">{legend}</div>}

      <div className="mt-4 w-full min-w-0">{children}</div>

      {footer && (
        <div className="mt-4 border-t border-slate-100 pt-3 text-[11px] leading-relaxed text-slate-500">
          {footer}
        </div>
      )}
    </section>
  );
}

export function LegendPill({ color, label, variant = 'dot' }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
      {variant === 'line' ? (
        <span
          className="h-0.5 w-3.5 rounded-full"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
      ) : variant === 'box' ? (
        <span
          className="h-2.5 w-2.5 rounded-[3px] border border-dashed"
          style={{ backgroundColor: `${color}22`, borderColor: color }}
          aria-hidden="true"
        />
      ) : (
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
      )}
      <span>{label}</span>
    </span>
  );
}

export function MissingDataTooltip({ label }) {
  return (
    <div className="rounded-xl border border-amber-200 bg-white/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur-sm">
      <div className="font-bold text-navy-900">{label}</div>
      <div className="mt-1 inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200/80">
        No Accounts Filing (Missing Data)
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500">
        Not treated as zero revenue or a reported loss.
      </p>
    </div>
  );
}
