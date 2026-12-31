const ACCENT_MAP = {
  indigo: {
    stripe: 'bg-indigo-600',
    iconBg: 'bg-indigo-50 border-indigo-200/80 text-indigo-700',
    value: 'text-navy-900',
    ring: 'hover:border-indigo-200',
  },
  teal: {
    stripe: 'bg-brand-teal',
    iconBg: 'bg-teal-50 border-teal-200/80 text-teal-700',
    value: 'text-teal-900',
    ring: 'hover:border-teal-200',
  },
  emerald: {
    stripe: 'bg-brand-green',
    iconBg: 'bg-emerald-50 border-emerald-200/80 text-emerald-700',
    value: 'text-emerald-900',
    ring: 'hover:border-emerald-200',
  },
  navy: {
    stripe: 'bg-navy-800',
    iconBg: 'bg-slate-100 border-slate-200 text-navy-900',
    value: 'text-navy-900',
    ring: 'hover:border-slate-300',
  },
  purple: {
    stripe: 'bg-brand-purple',
    iconBg: 'bg-purple-50 border-purple-200/80 text-purple-700',
    value: 'text-purple-900',
    ring: 'hover:border-purple-200',
  },
  orange: {
    stripe: 'bg-brand-orange',
    iconBg: 'bg-orange-50 border-orange-200/80 text-orange-700',
    value: 'text-orange-900',
    ring: 'hover:border-orange-200',
  },
  red: {
    stripe: 'bg-brand-red',
    iconBg: 'bg-red-50 border-red-200/80 text-brand-red',
    value: 'text-red-900',
    ring: 'hover:border-red-200',
  },
};

export function KpiCard({
  label,
  value,
  explanation,
  icon: Icon,
  accent = 'indigo',
  badge,
}) {
  const styles = ACCENT_MAP[accent] ?? ACCENT_MAP.indigo;

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${styles.ring}`}
    >
      <span
        className={`absolute inset-x-0 top-0 h-[3px] ${styles.stripe}`}
        aria-hidden="true"
      />

      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          {badge}
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-transform duration-150 group-hover:scale-105 ${styles.iconBg}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>

      <div
        className={`mt-3 font-display text-2xl font-extrabold tracking-tight tabular-nums sm:text-[28px] ${styles.value}`}
      >
        {value}
      </div>

      {explanation && (
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          {explanation}
        </p>
      )}
    </article>
  );
}
