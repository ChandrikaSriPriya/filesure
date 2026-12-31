import { useMemo, useState } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { PageHeader } from '../components/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews.jsx';
import {
  CompanyStorySummary,
  FoundationMilestone,
  TimelineEventCard,
  TimelineFilters,
} from '../components/timeline/index.js';
import { COMPANY_META, getNavItemById } from '../data/navigation.js';
import {
  buildStoryBeats,
  buildTimelineEvents,
  CATEGORY_META,
} from '../utils/timelineBuilder.js';

export function TimelineSection({
  companyData,
  dataQuality,
  financialAnalysis,
  isLoading,
  error,
  isEmpty,
  onRetry,
}) {
  const section = getNavItemById('timeline');
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedCalendarYear, setSelectedCalendarYear] = useState('all');
  const [selectedFy, setSelectedFy] = useState('all');

  const allEvents = useMemo(
    () => buildTimelineEvents({ companyData, dataQuality, financialAnalysis }),
    [companyData, dataQuality, financialAnalysis]
  );

  const storyBeats = useMemo(
    () => buildStoryBeats({ companyData, dataQuality, financialAnalysis }),
    [companyData, dataQuality, financialAnalysis]
  );

  const countsByFilter = useMemo(() => {
    const counts = {
      all: allEvents.length,
      financial: 0,
      management: 0,
      fundraising: 0,
      loans: 0,
      corporate: 0,
    };
    for (const ev of allEvents) {
      if (ev.filterGroup in counts) counts[ev.filterGroup] += 1;
    }
    return counts;
  }, [allEvents]);

  const calendarYears = useMemo(
    () => Array.from(new Set(allEvents.map((e) => e.calendarYear))).sort(),
    [allEvents]
  );

  const financialYears = useMemo(() => {
    const set = new Set();
    let hasNull = false;
    for (const ev of allEvents) {
      if (ev.financialYear) set.add(ev.financialYear);
      else hasNull = true;
    }
    const sorted = Array.from(set).sort();
    if (hasNull) sorted.push('null');
    return sorted;
  }, [allEvents]);

  const filteredEvents = useMemo(() => {
    return allEvents.filter((ev) => {
      if (activeFilter !== 'all' && ev.filterGroup !== activeFilter) {
        return false;
      }
      if (
        selectedCalendarYear !== 'all' &&
        ev.calendarYear !== selectedCalendarYear
      ) {
        return false;
      }
      if (selectedFy !== 'all') {
        if (selectedFy === 'null') {
          if (ev.financialYear !== null && ev.financialYear !== undefined) return false;
        } else if (ev.financialYear !== selectedFy) {
          return false;
        }
      }
      return true;
    });
  }, [allEvents, activeFilter, selectedCalendarYear, selectedFy]);

  // Group filtered events by calendar filing year while preserving chronological order
  const groupedByYear = useMemo(() => {
    const groups = [];
    const byYear = new Map();
    for (const ev of filteredEvents) {
      if (!byYear.has(ev.calendarYear)) {
        const entry = { year: ev.calendarYear, events: [] };
        byYear.set(ev.calendarYear, entry);
        groups.push(entry);
      }
      byYear.get(ev.calendarYear).events.push(ev);
    }
    return groups;
  }, [filteredEvents]);

  function resetFilters() {
    setActiveFilter('all');
    setSelectedCalendarYear('all');
    setSelectedFy('all');
  }

  let runningIndex = 0;

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        icon={section.icon}
        eyebrow={`${COMPANY_META.shortName} • Corporate Chronology`}
        title="Company Story & Milestones Timeline"
        description="Chronological record of filings, leadership transitions, capital raises, loans, revisions, and anomalies sorted strictly by actual filing date."
        accent={section.accent}
        badge={
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${section.accent.badge}`}
          >
            {companyData?.originalFilings?.length ?? 0} original filings
          </span>
        }
        actions={
          <button
            type="button"
            onClick={onRetry}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:text-navy-900 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        }
      />

      {isLoading ? (
        <LoadingState message="Building corporate timeline…" />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : isEmpty || !companyData ? (
        <EmptyState
          icon={section.icon}
          accent={section.accent}
          title="No filing records available for timeline"
          description={`Add verified filings to ${COMPANY_META.dataSourcePath} to display the chronological company story.`}
        />
      ) : (
        <>
          {/* 1. Prominent Company Foundation Milestone */}
          <FoundationMilestone companyInfo={companyData.companyInfo} />

          {/* 2. Short factual Company Story Summary */}
          <CompanyStorySummary beats={storyBeats} />

          {/* 3. Interactive Filters */}
          <TimelineFilters
            activeFilter={activeFilter}
            onSelectFilter={setActiveFilter}
            selectedCalendarYear={selectedCalendarYear}
            onSelectCalendarYear={setSelectedCalendarYear}
            selectedFy={selectedFy}
            onSelectFy={setSelectedFy}
            calendarYears={calendarYears}
            financialYears={financialYears}
            countsByFilter={countsByFilter}
            onReset={resetFilters}
          />

          {/* 4. Chronological Vertical Timeline */}
          {filteredEvents.length === 0 ? (
            <EmptyState
              icon={section.icon}
              accent={section.accent}
              title="No timeline events match these filters"
              description="Try adjusting the event category, calendar filing year, or financial year filter."
              action={
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-navy-800"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Reset filters</span>
                </button>
              }
            />
          ) : (
            <div className="relative space-y-10 pb-4">
              {/* Vertical spine: left-aligned on mobile/tablet, centered on desktop */}
              <div
                className="pointer-events-none absolute bottom-0 left-[15px] top-2 w-[2px] bg-gradient-to-b from-navy-900 via-indigo-400 to-brand-teal lg:left-1/2 lg:-translate-x-1/2"
                aria-hidden="true"
              />

              {groupedByYear.map((group) => (
                <section
                  key={group.year}
                  aria-label={`Events filed in ${group.year}`}
                  className="space-y-6"
                >
                  {/* Year badge on spine */}
                  <div className="relative flex items-center lg:justify-center">
                    <span className="z-10 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-navy-900 px-4 py-1.5 font-display text-sm font-bold tabular-nums text-white shadow-md">
                      <span>{group.year}</span>
                      <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-100">
                        {group.events.length}
                      </span>
                    </span>
                  </div>

                  {/* Year's events */}
                  <div className="space-y-5 lg:space-y-6">
                    {group.events.map((event) => {
                      const isLeft = runningIndex % 2 === 0;
                      runningIndex += 1;
                      const meta =
                        CATEGORY_META[event.category] ?? CATEGORY_META.corporate;

                      return (
                        <div
                          key={event.key}
                          className="relative pl-10 lg:grid lg:grid-cols-2 lg:gap-10 lg:pl-0"
                        >
                          {/* Connector dot on spine */}
                          <span
                            className={`absolute left-[9px] top-6 z-10 h-3.5 w-3.5 rounded-full ring-4 ${meta.dotClass} lg:left-1/2 lg:-translate-x-1/2`}
                            aria-hidden="true"
                          />

                          {/* Desktop alternating placement; single column on mobile */}
                          <div
                            className={
                              isLeft
                                ? 'lg:col-start-1 lg:pr-2'
                                : 'lg:col-start-2 lg:pl-2'
                            }
                          >
                            <TimelineEventCard
                              event={event}
                              side={isLeft ? 'left' : 'right'}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
