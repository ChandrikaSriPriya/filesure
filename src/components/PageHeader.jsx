export function PageHeader({
  icon: Icon,
  eyebrow,
  title,
  description,
  accent,
  badge,
  actions,
}) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[var(--shadow-card)] sm:p-7">
      {/* Subtle accent stripe */}
      <div
        className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent?.bar ?? 'from-navy-900 to-indigo-600'}`}
        aria-hidden="true"
      />

      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          {Icon && (
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${accent?.bg ?? 'bg-indigo-50'} ${accent?.border ?? 'border-indigo-200/80'} ${accent?.text ?? 'text-indigo-700'}`}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {eyebrow && (
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {eyebrow}
                </span>
              )}
              {badge}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-[28px]">
              {title}
            </h1>
            {description && (
              <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                {description}
              </p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex shrink-0 items-center gap-2 sm:pt-1">{actions}</div>
        )}
      </div>
    </section>
  );
}
