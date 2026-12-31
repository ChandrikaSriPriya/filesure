import { Building2, History, UserMinus, UserPlus } from 'lucide-react';
import { OriginalFilingToggle } from './OriginalFilingToggle.jsx';

const TYPE_STYLES = {
  incorporation: {
    dot: 'bg-navy-900 ring-indigo-100',
    icon: Building2,
    badge: 'bg-slate-100 text-navy-900 border-slate-300',
    iconBg: 'bg-navy-900 text-white',
    label: 'Incorporation',
  },
  departure: {
    dot: 'bg-brand-orange ring-orange-100',
    icon: UserMinus,
    badge: 'bg-orange-50 text-orange-800 border-orange-200',
    iconBg: 'bg-orange-50 text-orange-700 border border-orange-200',
    label: 'Director Left',
  },
  appointment: {
    dot: 'bg-indigo-600 ring-indigo-100',
    icon: UserPlus,
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    iconBg: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
    label: 'Director Joined',
  },
};

export function ManagementTimeline({ events = [] }) {
  return (
    <section
      aria-labelledby="mgmt-timeline-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-purple-200/80 bg-purple-50 text-purple-700">
          <History className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 id="mgmt-timeline-heading" className="text-base font-bold text-navy-900">
            Management Timeline
          </h2>
          <p className="text-xs text-slate-500">
            Chronological sequence of incorporation and board-level filings
          </p>
        </div>
      </div>

      <div className="relative mt-5 space-y-5 pl-9">
        <div
          className="pointer-events-none absolute bottom-3 left-[13px] top-3 w-[2px] bg-gradient-to-b from-navy-900 via-orange-400 to-indigo-600"
          aria-hidden="true"
        />

        {events.map((ev) => {
          const style = TYPE_STYLES[ev.type] ?? TYPE_STYLES.incorporation;
          const Icon = style.icon;
          return (
            <div key={ev.key} className="relative">
              <span
                className={`absolute -left-[29px] top-5 h-3.5 w-3.5 rounded-full ring-4 ${style.dot}`}
                aria-hidden="true"
              />
              <article className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 transition-colors hover:bg-white hover:border-slate-300">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.iconBg}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.badge}`}
                        >
                          {style.label}
                        </span>
                        <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                          {ev.filingId}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-navy-900">
                        {ev.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-600">
                        {ev.description}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 self-start">
                    {ev.filedDisplay}
                  </span>
                </div>

                <div className="mt-3">
                  <OriginalFilingToggle
                    label={`Original ${ev.form} Record (${ev.filingId})`}
                    payload={ev.raw}
                  />
                </div>
              </article>
            </div>
          );
        })}
      </div>
    </section>
  );
}
