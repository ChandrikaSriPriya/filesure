import { formatDisplayDate } from './dateUtils.js';
import { formatIndianWords, formatLakhs, formatLongDate } from './overviewFormatters.js';

/**
 * Transforms untouched original filings + data-quality/analysis outputs into
 * chronologically ordered storytelling timeline events.
 *
 * RULES:
 * - Preserves EVERY original filing (including duplicate S1081 & S1190 loan anomaly).
 * - Sorts strictly by parsed filing date (keeping filing date distinct from FY).
 * - Never mutates raw records or invents fictional events/reasons.
 */

export const TIMELINE_FILTER_OPTIONS = [
  { id: 'all', label: 'All events' },
  { id: 'financial', label: 'Financial events' },
  { id: 'management', label: 'Management changes' },
  { id: 'fundraising', label: 'Fundraising' },
  { id: 'loans', label: 'Loans' },
  { id: 'corporate', label: 'Corporate filings' },
];

export const CATEGORY_META = {
  formation: {
    label: 'Company Formation',
    filterGroup: 'corporate',
    color: 'navy',
    dotClass: 'bg-navy-900 ring-indigo-200',
    badgeClass: 'bg-slate-100 text-navy-900 border-slate-300',
    borderClass: 'border-l-navy-900',
    iconBgClass: 'bg-navy-900 text-white',
  },
  financial: {
    label: 'Financial Performance',
    filterGroup: 'financial',
    color: 'teal',
    dotClass: 'bg-brand-teal ring-teal-100',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    borderClass: 'border-l-brand-teal',
    iconBgClass: 'bg-teal-50 text-teal-700 border border-teal-200',
  },
  revised: {
    label: 'Revised Filing',
    filterGroup: 'financial',
    color: 'purple',
    dotClass: 'bg-brand-purple ring-purple-100',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
    borderClass: 'border-l-brand-purple',
    iconBgClass: 'bg-purple-50 text-purple-700 border border-purple-200',
  },
  management: {
    label: 'Management Change',
    filterGroup: 'management',
    color: 'indigo',
    dotClass: 'bg-indigo-600 ring-indigo-100',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    borderClass: 'border-l-indigo-600',
    iconBgClass: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  },
  fundraising: {
    label: 'Fundraising',
    filterGroup: 'fundraising',
    color: 'emerald',
    dotClass: 'bg-brand-green ring-emerald-100',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    borderClass: 'border-l-brand-green',
    iconBgClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  },
  loans: {
    label: 'Loans & Charges',
    filterGroup: 'loans',
    color: 'orange',
    dotClass: 'bg-brand-orange ring-orange-100',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    borderClass: 'border-l-brand-orange',
    iconBgClass: 'bg-orange-50 text-orange-700 border border-orange-200',
  },
  shareholders: {
    label: 'Annual Return & Shareholders',
    filterGroup: 'corporate',
    color: 'sky',
    dotClass: 'bg-sky-600 ring-sky-100',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    borderClass: 'border-l-sky-600',
    iconBgClass: 'bg-sky-50 text-sky-700 border border-sky-200',
  },
  missing: {
    label: 'Missing Filing Gap',
    filterGroup: 'financial',
    color: 'amber',
    dotClass: 'bg-amber-500 ring-amber-100',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    borderClass: 'border-l-amber-500',
    iconBgClass: 'bg-amber-50 text-amber-700 border border-amber-200',
  },
};

function getCalendarYearFromParsedDate(parsedDate) {
  if (!parsedDate?.valid || !parsedDate.date) return null;
  return String(parsedDate.date.getUTCFullYear());
}

/**
 * Builds the complete chronologically ordered timeline event list from the
 * preserved original filings without discarding duplicates or anomalies.
 */
export function buildTimelineEvents({ companyData, dataQuality, financialAnalysis }) {
  if (!companyData?.annotatedFilings) return [];

  const excludedDupIndices = new Set(dataQuality?.excludedDuplicateIndices ?? []);
  const dupGroupsById = new Map(
    (dataQuality?.duplicates ?? []).map((g) => [g.filingId, g])
  );
  const revisionByPrimaryId = new Map(
    (dataQuality?.revisions ?? []).map((r) => [r.primaryFilingId, r])
  );
  const revisionByOriginalId = new Map(
    (dataQuality?.revisions ?? []).map((r) => [r.originalFilingId, r])
  );
  const normByIndex = new Map(
    (dataQuality?.normalizedFinancialFilings ?? []).map((f) => [f.originalIndex, f])
  );
  const highestRevFy = financialAnalysis?.revenueMetrics?.highestRevenueYear?.financialYear;
  const highestProfitFy = financialAnalysis?.profitLossMetrics?.highestProfitYear?.financialYear;

  const chronologyByFilingId = new Map();
  for (const issue of dataQuality?.chronologyIssues ?? []) {
    if (issue.type === 'loan_repaid_before_registered') {
      chronologyByFilingId.set(issue.repaymentFilingId, {
        severity: 'High',
        label: `Chronology alert (${issue.daysBeforeRegistration}d before registration)`,
        detail: `Dated ${formatDisplayDate(issue.repaymentDateRaw)}, which is ${issue.daysBeforeRegistration} days before loan registration ${issue.registrationFilingId} (${formatDisplayDate(issue.registrationDateRaw)}). Flagged for human verification.`,
      });
      chronologyByFilingId.set(issue.registrationFilingId, {
        severity: 'High',
        label: 'Linked chronology conflict',
        detail: `Corresponding repayment ${issue.repaymentFilingId} is dated ${formatDisplayDate(issue.repaymentDateRaw)} — ${issue.daysBeforeRegistration} days earlier. Flagged for human verification.`,
      });
    }
  }

  const criticalAnomalyByFy = new Map();
  for (const anom of dataQuality?.anomalies ?? []) {
    if (anom.severity === 'Critical' && anom.metric === 'revenue') {
      criticalAnomalyByFy.set(anom.financialYear, anom);
    }
  }

  // Track previous shareholder count for context on Annual returns
  const sortedAnnualReturns = [...(companyData.corporateEvents?.annualReturns ?? [])].sort(
    (a, b) =>
      (a.filingDateParsed?.date?.getTime() ?? 0) -
      (b.filingDateParsed?.date?.getTime() ?? 0)
  );
  const prevShareholdersById = new Map();
  for (let i = 0; i < sortedAnnualReturns.length; i += 1) {
    prevShareholdersById.set(
      sortedAnnualReturns[i].filingId,
      i > 0 ? sortedAnnualReturns[i - 1].shareholderCount : null
    );
  }

  const events = companyData.annotatedFilings.map((item) => {
    const raw = item.raw ?? {};
    const calendarYear = getCalendarYearFromParsedDate(item.parsedDate);
    const warnings = [];
    const metrics = [];
    let category = 'corporate';
    let title = item.form || 'Filing';
    let summary = 'Original company filing record.';
    let revisionInfo = null;
    let isMajorMilestone = false;

    const dupGroup = item.filingId ? dupGroupsById.get(item.filingId) : null;
    const isExcludedDup = excludedDupIndices.has(item.originalIndex);

    if (dupGroup) {
      warnings.push({
        type: 'duplicate',
        severity: 'Medium',
        label: isExcludedDup ? 'Duplicate copy (excluded from totals)' : 'Duplicate ID (retained for analysis)',
        detail: isExcludedDup
          ? `Exact duplicate of ${item.filingId} with non-ISO date "${item.filedRaw}". Preserved here for transparency; excluded from financial totals to prevent double-counting.`
          : `Filing ${item.filingId} appears ${dupGroup.count} times; this ISO-dated copy (${item.filedRaw}) is retained as the analytical record.`,
      });
    }

    if (item.parsedDate?.valid && item.parsedDate.format !== 'YYYY-MM-DD') {
      warnings.push({
        type: 'date_format',
        severity: 'Low',
        label: `Date format: ${item.parsedDate.format}`,
        detail: `Raw filing date "${item.filedRaw}" parsed as ${formatDisplayDate(item.filedRaw)} (${item.parsedDate.iso}).`,
      });
    }

    if (item.filingId && chronologyByFilingId.has(item.filingId)) {
      const ch = chronologyByFilingId.get(item.filingId);
      warnings.push({
        type: 'chronology',
        severity: ch.severity,
        label: ch.label,
        detail: ch.detail,
      });
    }

    switch (item.form) {
      case 'Incorporation': {
        category = 'formation';
        isMajorMilestone = true;
        title = 'Company incorporated';
        const directors = Array.isArray(raw.directors) ? raw.directors.join(' and ') : '—';
        summary = `${companyData.companyInfo.name} was established with initial capital of ${formatIndianWords(raw.capital_inr)} and founding directors ${directors}.`;
        if (typeof raw.capital_inr === 'number') {
          metrics.push({ label: 'Initial capital', value: formatIndianWords(raw.capital_inr) });
        }
        if (Array.isArray(raw.directors)) {
          metrics.push({ label: 'Founding directors', value: String(raw.directors.length) });
        }
        break;
      }

      case 'Accounts': {
        const norm = normByIndex.get(item.originalIndex);
        const revInr = norm?.normalized?.revenueInr ?? null;
        const profInr = norm?.normalized?.profitInr ?? null;
        const isLoss = typeof profInr === 'number' && profInr < 0;
        const revGroup = item.filingId ? revisionByPrimaryId.get(item.filingId) : null;
        const supersededGroup = item.filingId ? revisionByOriginalId.get(item.filingId) : null;

        category = revGroup ? 'revised' : 'financial';

        if (revGroup) {
          isMajorMilestone = true;
          title = `Revised accounts filed for FY ${item.financialYear}`;
          summary = `Restated financial filing replacing original ${revGroup.originalFilingId} for FY ${item.financialYear}.`;
          revisionInfo = {
            originalFilingId: revGroup.originalFilingId,
            primaryFilingId: revGroup.primaryFilingId,
            originalRevenueInr: revGroup.superseded[0]?.normalized?.revenueInr ?? null,
            originalProfitInr: revGroup.superseded[0]?.normalized?.profitInr ?? null,
            revisedRevenueInr: revInr,
            revisedProfitInr: profInr,
            revenueDiffInr: revGroup.differences.revenueDiffInr,
            profitDiffInr: revGroup.differences.profitDiffInr,
          };
          warnings.push({
            type: 'revised',
            severity: 'Medium',
            label: `Revised (replaces ${revGroup.originalFilingId})`,
            detail: `Used as the primary analytical record for FY ${item.financialYear}. Original filing ${revGroup.originalFilingId} remains preserved.`,
          });
        } else if (supersededGroup) {
          title = `Original accounts filed for FY ${item.financialYear}`;
          summary = `Initial FY ${item.financialYear} financial statement, later superseded by revised filing ${supersededGroup.primaryFilingId}.`;
          warnings.push({
            type: 'superseded',
            severity: 'Low',
            label: `Superseded by ${supersededGroup.primaryFilingId}`,
            detail: `Preserved for audit trail; revised filing ${supersededGroup.primaryFilingId} is used in financial calculations.`,
          });
        } else if (item.financialYear === highestRevFy && item.financialYear === highestProfitFy) {
          isMajorMilestone = true;
          title = `FY ${item.financialYear} results — Peak revenue & profit`;
          summary = `Highest reported revenue (${formatIndianWords(revInr)}) and highest profit (${formatLakhs(profInr)}) in the dataset.`;
        } else if (isLoss) {
          title = `FY ${item.financialYear} financial results (Reported loss)`;
          summary = `Reported ${formatIndianWords(revInr)} in revenue with a net loss of ${formatLakhs(Math.abs(profInr))}.`;
        } else {
          title = `Financial statements filed for FY ${item.financialYear}`;
          summary = `Reported revenue of ${formatIndianWords(revInr)} and net profit of ${formatLakhs(profInr)}.`;
        }

        if (revInr !== null) {
          metrics.push({ label: 'Revenue', value: formatIndianWords(revInr, { short: true }) });
        }
        if (profInr !== null) {
          metrics.push({
            label: isLoss ? 'Reported loss' : 'Net profit',
            value: formatLakhs(profInr, { short: true }),
            tone: isLoss ? 'loss' : 'profit',
          });
        }
        if (raw.unit) {
          metrics.push({ label: 'Original unit', value: raw.unit });
        }

        const anom = criticalAnomalyByFy.get(item.financialYear);
        if (anom && !isExcludedDup && !supersededGroup) {
          warnings.push({
            type: 'anomaly',
            severity: 'Critical',
            label:
              anom.type === 'revenue_sharp_decline'
                ? `Unusual drop (${anom.changePct.toFixed(1)}%)`
                : `Extreme jump (+${Math.round(anom.changePct).toLocaleString('en-IN')}%)`,
            detail: anom.possibleUnitDiscrepancy
              ? `Normalized revenue dropped sharply vs FY ${anom.previousFinancialYear} (${anom.unitMismatchHint?.priorYearUnit} vs ${anom.unitMismatchHint?.reportedUnit}). Verify original statement PDF.`
              : `Large YoY revenue variance compared to FY ${anom.previousFinancialYear}; verify prior-year unit label.`,
          });
        }
        break;
      }

      case 'Annual return': {
        category = 'shareholders';
        const prevCount = prevShareholdersById.get(item.filingId);
        const increased =
          typeof prevCount === 'number' &&
          typeof raw.shareholders === 'number' &&
          raw.shareholders > prevCount;

        if (increased) {
          isMajorMilestone = true;
          title = `Shareholder count increased to ${raw.shareholders}`;
          summary = `Annual return for FY ${item.financialYear} shows shareholder count expanded from ${prevCount} to ${raw.shareholders}.`;
        } else {
          title = `Annual return filed for FY ${item.financialYear}`;
          summary = `Annual statutory return reporting ${raw.shareholders ?? '—'} shareholders.`;
        }
        if (typeof raw.shareholders === 'number') {
          metrics.push({ label: 'Shareholders', value: String(raw.shareholders) });
        }
        break;
      }

      case 'Share allotment': {
        category = 'fundraising';
        isMajorMilestone = true;
        title = `Share allotment — ${formatIndianWords(raw.raised_inr)} raised`;
        summary = `Allotted ${typeof raw.shares === 'number' ? raw.shares.toLocaleString('en-IN') : '—'} shares, raising ${formatIndianWords(raw.raised_inr)} in capital.`;
        if (typeof raw.raised_inr === 'number') {
          metrics.push({ label: 'Capital raised', value: formatIndianWords(raw.raised_inr) });
        }
        if (typeof raw.shares === 'number') {
          metrics.push({ label: 'Shares allotted', value: raw.shares.toLocaleString('en-IN') });
        }
        break;
      }

      case 'Loan registered': {
        category = 'loans';
        isMajorMilestone = true;
        title = `Loan registered — ${raw.lender ?? 'Lender'}`;
        summary = `Registered borrowing of ${formatIndianWords(raw.amount_inr)} with ${raw.lender ?? 'unspecified lender'}.`;
        if (typeof raw.amount_inr === 'number') {
          metrics.push({ label: 'Loan amount', value: formatIndianWords(raw.amount_inr) });
        }
        if (raw.lender) metrics.push({ label: 'Lender', value: raw.lender });
        break;
      }

      case 'Loan repaid': {
        category = 'loans';
        title = `Loan repaid — ${raw.lender ?? 'Lender'}`;
        summary = `Recorded repayment of ${formatIndianWords(raw.amount_inr)} to ${raw.lender ?? 'unspecified lender'}.`;
        if (typeof raw.amount_inr === 'number') {
          metrics.push({ label: 'Amount repaid', value: formatIndianWords(raw.amount_inr) });
        }
        if (raw.lender) metrics.push({ label: 'Lender', value: raw.lender });
        break;
      }

      case 'Director left': {
        category = 'management';
        isMajorMilestone = true;
        title = `Director exited — ${raw.name ?? 'Director'}`;
        summary = `${raw.name ?? 'Director'} ceased to serve as a director on ${formatDisplayDate(item.filedRaw)}.`;
        if (raw.name) metrics.push({ label: 'Director', value: raw.name });
        break;
      }

      case 'Director joined': {
        category = 'management';
        isMajorMilestone = true;
        title = `Director appointed — ${raw.name ?? 'Director'}`;
        summary = `${raw.name ?? 'Director'} joined the board on ${formatDisplayDate(item.filedRaw)}.`;
        if (raw.name) metrics.push({ label: 'Director', value: raw.name });
        break;
      }

      default: {
        category = 'corporate';
        title = item.form || 'Corporate filing';
        summary = 'Additional filing preserved from original dataset.';
      }
    }

    const catMeta = CATEGORY_META[category] ?? CATEGORY_META.corporate;

    return {
      key: `${item.filingId ?? 'row'}-${item.originalIndex}`,
      originalIndex: item.originalIndex,
      filingId: item.filingId ?? 'MISSING_ID',
      form: item.form,
      category,
      filterGroup: catMeta?.filterGroup ?? 'corporate',
      isMissingGapMarker: false,
      isMajorMilestone,
      calendarYear: calendarYear ?? 'Unknown',
      filedRaw: item.filedRaw,
      filedDisplay: formatDisplayDate(item.filedRaw, 'Date missing'),
      filedIso: item.parsedDate?.iso ?? null,
      sortTimestamp: item.parsedDate?.date?.getTime() ?? Number.POSITIVE_INFINITY,
      financialYear: item.financialYear,
      title,
      summary,
      metrics,
      revisionInfo,
      warnings,
      hasWarning: warnings.length > 0,
      raw,
    };
  });

  // Add explicit informational marker for missing FY 2020-21 (does NOT alter filing count)
  for (const missingFy of dataQuality?.missingFinancialYears ?? []) {
    const startYear = Number(/^(\d{4})/.exec(missingFy)?.[1]);
    const expectedFilingCalYear = Number.isFinite(startYear)
      ? String(startYear + 1)
      : 'Unknown';

    events.push({
      key: `missing-fy-gap-${missingFy}`,
      originalIndex: -1,
      filingId: null,
      form: 'Missing Filing',
      category: 'missing',
      filterGroup: 'financial',
      isMissingGapMarker: true,
      isMajorMilestone: false,
      calendarYear: expectedFilingCalYear,
      filedRaw: null,
      filedDisplay: `No filing received`,
      filedIso: `${expectedFilingCalYear}-03-31`,
      sortTimestamp: new Date(Date.UTC(Number(expectedFilingCalYear), 2, 31)).getTime(),
      financialYear: missingFy,
      title: `Missing accounts filing for FY ${missingFy}`,
      summary: `No Accounts filing was found for FY ${missingFy}. Preserved as an explicit missing-data gap—never treated as zero revenue or a financial loss.`,
      metrics: [],
      revisionInfo: null,
      warnings: [
        {
          type: 'missing',
          severity: 'High',
          label: 'Missing financial year',
          detail: `No ROC Accounts filing for FY ${missingFy} is present in the source dataset.`,
        },
      ],
      hasWarning: true,
      raw: null,
    });
  }

  // Sort strictly by parsed filing date ascending; tie-break by originalIndex
  return events.sort((a, b) => {
    if (a.sortTimestamp !== b.sortTimestamp) {
      return a.sortTimestamp - b.sortTimestamp;
    }
    return a.originalIndex - b.originalIndex;
  });
}

/**
 * Generates the concise 6-beat Company Story summary from verified records.
 */
export function buildStoryBeats({ companyData, dataQuality, financialAnalysis }) {
  if (!companyData || !financialAnalysis) return [];
  const { companyInfo, corporateEvents } = companyData;
  const { annualRecords, profitLossMetrics } = financialAnalysis;

  const firstAccounts = annualRecords[0] ?? null;
  const latestAccounts = annualRecords[annualRecords.length - 1] ?? null;
  const allotment = corporateEvents.shareAllotments?.[0] ?? null;
  const exited = corporateEvents.directorsLeft?.[0] ?? null;
  const joined = corporateEvents.directorsJoined?.[0] ?? null;
  const loanAnomaly = dataQuality?.chronologyIssues?.find(
    (c) => c.type === 'loan_repaid_before_registered'
  );
  const revAnomaly = dataQuality?.anomalies?.find(
    (a) => a.type === 'revenue_sharp_decline' && a.severity === 'Critical'
  );

  return [
    {
      label: 'How it started',
      tone: 'navy',
      text: `${companyInfo.name} was incorporated on ${formatLongDate(companyInfo.incorporationDateParsed)} with ${formatIndianWords(companyInfo.initialCapitalInr)} initial capital and founding directors ${companyInfo.initialDirectors.join(' and ')}.`,
    },
    {
      label: 'Early performance',
      tone: 'teal',
      text: firstAccounts
        ? `Its first accounts (FY ${firstAccounts.financialYear}) reported ${formatIndianWords(firstAccounts.revenueInr)} revenue and a ${firstAccounts.profitInr < 0 ? `${formatLakhs(Math.abs(firstAccounts.profitInr))} loss` : `${formatLakhs(firstAccounts.profitInr)} profit`}, moving into profit in FY 2017-18.`
        : 'No early accounts available.',
    },
    {
      label: 'Fundraising',
      tone: 'emerald',
      text: allotment
        ? `In ${formatDisplayDate(allotment.filingDateRaw)}, the company raised ${formatIndianWords(allotment.capitalRaisedInr)} through allotment of ${allotment.shares?.toLocaleString('en-IN')} shares (${allotment.filingId}).`
        : 'No share allotment records present.',
    },
    {
      label: 'Management changes',
      tone: 'indigo',
      text:
        exited && joined
          ? `On ${formatDisplayDate(exited.filingDateRaw)}, ${exited.directorName} exited the board and ${joined.directorName} joined (${exited.filingId}, ${joined.filingId}).`
          : 'No director change filings present.',
    },
    {
      label: 'Challenges & flags',
      tone: 'orange',
      text: `Reported losses occurred in FY ${profitLossMetrics.lossMakingYears.join(' and ')}. Data review flags missing FY ${profitLossMetrics.missingFinancialYears.join(', ')}${revAnomaly ? `, an unusual FY ${revAnomaly.financialYear} drop` : ''}${loanAnomaly ? `, and loan repayment ${loanAnomaly.repaymentFilingId} dated before registration ${loanAnomaly.registrationFilingId}` : ''}.`,
    },
    {
      label: 'Latest reported growth',
      tone: 'purple',
      text: latestAccounts
        ? `In FY ${latestAccounts.financialYear} (${latestAccounts.filingId}), reported revenue reached ${formatIndianWords(latestAccounts.revenueInr)} with ${formatLakhs(latestAccounts.profitInr)} profit (${latestAccounts.profitMarginPct?.toFixed(2)}% margin).`
        : 'No latest accounts available.',
    },
  ];
}
