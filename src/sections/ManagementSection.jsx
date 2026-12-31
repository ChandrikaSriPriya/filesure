import { useMemo } from 'react';
import {
  Coins,
  Landmark,
  RefreshCw,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews.jsx';
import { KpiCard } from '../components/overview/KpiCard.jsx';
import {
  DirectorCards,
  FundraisingCard,
  LoanRecordsPanel,
  ManagementTimeline,
  ShareholderSection,
} from '../components/management/index.js';
import { COMPANY_META, getNavItemById } from '../data/navigation.js';
import { buildCorporateChangesData } from '../utils/corporateChanges.js';
import { formatIndianWords } from '../utils/overviewFormatters.js';

export function ManagementSection({
  companyData,
  dataQuality,
  isLoading,
  error,
  isEmpty,
  onRetry,
}) {
  const section = getNavItemById('management');

  const corporate = useMemo(
    () => buildCorporateChangesData({ companyData, dataQuality }),
    [companyData, dataQuality]
  );

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        icon={section.icon}
        eyebrow={`${COMPANY_META.shortName} • Governance & Capital`}
        title="Management & Corporate Changes"
        description="Director records, management timeline, reported shareholder counts, equity fundraising, and loan charge filings derived strictly from original records."
        accent={section.accent}
        badge={
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${section.accent.badge}`}
          >
            Historical Records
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
        <LoadingState message="Loading management and corporate records…" />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : isEmpty || !corporate ? (
        <EmptyState
          icon={section.icon}
          accent={section.accent}
          title="No corporate change records available"
          description={`Add verified filings to ${COMPANY_META.dataSourcePath} to explore management, ownership, and capital changes.`}
        />
      ) : (
        <>
          {/* 1. Corporate Activity Summary KPI Cards */}
          <section aria-labelledby="corp-summary-heading" className="space-y-4">
            <div>
              <h2
                id="corp-summary-heading"
                className="text-base font-bold text-navy-900"
              >
                Corporate Activity Summary
              </h2>
              <p className="text-xs text-slate-500">
                Counts and totals calculated directly from original corporate event filings
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <KpiCard
                label="Initial Directors Recorded"
                value={corporate.summary.initialDirectorsCount}
                explanation={`Named in Incorporation filing (${companyData.companyInfo.incorporationFilingId ?? '—'}).`}
                icon={Users}
                accent="navy"
              />
              <KpiCard
                label="Director Departures"
                value={corporate.summary.directorDepartureEventsCount}
                explanation="Departure events recorded in supplied filings."
                icon={UserMinus}
                accent="orange"
              />
              <KpiCard
                label="Director Appointments"
                value={corporate.summary.directorAppointmentEventsCount}
                explanation={`Post-incorporation appointments (${corporate.summary.uniqueDirectorsRecordedCount} unique names recorded overall).`}
                icon={UserPlus}
                accent="indigo"
              />
              <KpiCard
                label="Latest Shareholder Count"
                value={corporate.summary.latestShareholderCount ?? '—'}
                explanation={
                  corporate.summary.latestShareholderFy
                    ? `From FY ${corporate.summary.latestShareholderFy} annual return.`
                    : 'No annual return available.'
                }
                icon={Users}
                accent="teal"
              />
              <KpiCard
                label="Capital Raised (Allotment)"
                value={formatIndianWords(corporate.summary.totalCapitalRaisedInr)}
                explanation={`Across ${corporate.summary.shareAllotmentsCount} share allotment filing${corporate.summary.shareAllotmentsCount === 1 ? '' : 's'}.`}
                icon={Coins}
                accent="emerald"
              />
              <KpiCard
                label="Loan-Related Records"
                value={corporate.summary.loanRecordsCount}
                explanation={
                  corporate.loanChronologyWarnings.length > 0
                    ? `${corporate.loanChronologyWarnings.length} chronology inconsistency flagged for review.`
                    : 'Registration and repayment records on file.'
                }
                icon={Landmark}
                accent="red"
              />
            </div>
          </section>

          {/* 2. Director Profile Cards */}
          <DirectorCards directors={corporate.directors} />

          {/* 3. Management Timeline */}
          <ManagementTimeline events={corporate.managementTimeline} />

          {/* 4. Shareholder Information & Growth Chart */}
          <ShareholderSection
            records={corporate.shareholderRecords}
            comparison={corporate.shareholderComparison}
          />

          {/* 5 & 6. Fundraising + Loan Records */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <FundraisingCard allotments={corporate.shareAllotments} />
            </div>
            <div className="lg:col-span-7">
              <LoanRecordsPanel
                loansRegistered={corporate.loansRegistered}
                loansRepaid={corporate.loansRepaid}
                chronologyWarnings={corporate.loanChronologyWarnings}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
