import { Info, UserCheck, UserMinus, Users } from 'lucide-react';
import { OriginalFilingToggle } from './OriginalFilingToggle.jsx';

export function DirectorCards({ directors = [] }) {
  return (
    <section
      aria-labelledby="directors-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200/80 bg-indigo-50 text-indigo-700">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="directors-heading" className="text-base font-bold text-navy-900">
              Director Information
            </h2>
            <p className="text-xs text-slate-500">
              Directors appearing across available incorporation and change filings
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-slate-400 tabular-nums">
          {directors.length} recorded individuals
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {directors.map((dir) => {
          const isExited = dir.statusKey === 'exited';
          return (
            <article
              key={dir.name}
              className={`flex flex-col rounded-2xl border p-5 transition-all duration-150 hover:shadow-md ${
                isExited
                  ? 'border-orange-200/80 bg-orange-50/35'
                  : 'border-slate-200/80 bg-slate-50/60 hover:bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold text-white shadow-sm ${
                    isExited
                      ? 'bg-gradient-to-br from-orange-600 to-amber-500'
                      : 'bg-gradient-to-br from-navy-900 to-indigo-600'
                  }`}
                >
                  {dir.name
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                    isExited
                      ? 'border-orange-200 bg-orange-100/80 text-orange-800'
                      : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                  }`}
                >
                  {isExited ? (
                    <UserMinus className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <UserCheck className="h-3 w-3" aria-hidden="true" />
                  )}
                  {dir.statusLabel}
                </span>
              </div>

              <h3 className="mt-4 font-display text-base font-bold text-navy-900">
                {dir.name}
              </h3>
              <p className="text-xs font-medium text-slate-500">{dir.roleOrigin}</p>

              <dl className="mt-4 flex-1 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2 border border-slate-200/70">
                  <dt className="text-slate-500">Appointed</dt>
                  <dd className="font-semibold text-navy-900 text-right">
                    {dir.appointedDateDisplay}
                    {dir.appointedFilingId && (
                      <span className="ml-1.5 font-mono text-[10px] text-slate-500">
                        ({dir.appointedFilingId})
                      </span>
                    )}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2 border border-slate-200/70">
                  <dt className="text-slate-500">Departure</dt>
                  <dd className="font-semibold text-navy-900 text-right">
                    {dir.departedDateDisplay ? (
                      <>
                        <span className="text-orange-800">
                          {dir.departedDateDisplay}
                        </span>
                        {dir.departedFilingId && (
                          <span className="ml-1.5 font-mono text-[10px] text-slate-500">
                            ({dir.departedFilingId})
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="font-normal text-slate-400">
                        None on record
                      </span>
                    )}
                  </dd>
                </div>
              </dl>

              <p className="mt-3 text-[11px] leading-relaxed text-slate-600">
                {dir.statusDetail}
              </p>

              <div className="mt-3">
                <OriginalFilingToggle
                  label={`View Filing${dir.filingIds.length > 1 ? 's' : ''} (${dir.filingIds.join(', ')})`}
                  payload={
                    dir.relatedFilings.length === 1
                      ? dir.relatedFilings[0]
                      : dir.relatedFilings
                  }
                />
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-indigo-200/70 bg-indigo-50/50 px-4 py-3 text-xs leading-relaxed text-indigo-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
        <span>
          <strong>Important record distinction:</strong> Historical appointments are shown strictly from the supplied filings. No record independently confirms current directorship for Meera Joshi or Farah Khan—verify live MCA Master Data before relying on current board composition.
        </span>
      </div>
    </section>
  );
}
