import { normalizeFinancialFilings } from './unitNormalization.js';
import {
  validateFilingsDataset,
  validateFinancialYearFormat,
} from './dataValidation.js';
import { detectFinancialAnomalies } from './anomalyDetection.js';
import { formatCompactINR, formatPercent } from './financialMetrics.js';
import { formatDisplayDate } from './dateUtils.js';

/**
 * Deterministic Data Cleaning, Validation, and Anomaly Detection orchestrator.
 *
 * Guarantees:
 * - Original source filings are NEVER mutated or discarded.
 * - Duplicate filings (e.g., S1081) are preserved in full while counted once in analysis.
 * - Revised statements (e.g., S1171 over S1166 for FY 2021-22) are selected as primary
 *   while preserving originals and exact deltas.
 * - Missing financial years (e.g., FY 2020-21) remain explicit null gaps, NEVER zero.
 * - Chronological anomalies (e.g., loan repayment S1190 before registration S1102)
 *   are flagged for human review without assuming which record is wrong.
 * - Every insight conforms to the structured schema with transparent provenance.
 */

const SEVERITY_RANK = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

function buildCanonicalRecordSignature(annotated) {
  const raw = annotated.raw ?? {};
  return JSON.stringify({
    form: annotated.form ?? null,
    financial_year: annotated.financialYear ?? null,
    filed_iso: annotated.parsedDate?.iso ?? annotated.filedRaw ?? null,
    unit: raw.unit ?? null,
    revenue: raw.revenue ?? null,
    profit: raw.profit ?? null,
    shares: raw.shares ?? null,
    raised_inr: raw.raised_inr ?? null,
    lender: raw.lender ?? null,
    amount_inr: raw.amount_inr ?? null,
    name: raw.name ?? null,
    directors: Array.isArray(raw.directors) ? [...raw.directors].sort() : null,
    capital_inr: raw.capital_inr ?? null,
    shareholders: raw.shareholders ?? null,
    note: raw.note ?? null,
  });
}

function chooseRetainedDuplicate(records) {
  // Deterministic priority:
  // 1. Standard ISO date format (YYYY-MM-DD)
  // 2. Valid parsed date
  // 3. Fewest missing fields
  // 4. Latest original index
  return [...records].sort((a, b) => {
    const aIso = a.parsedDate?.format === 'YYYY-MM-DD' ? 1 : 0;
    const bIso = b.parsedDate?.format === 'YYYY-MM-DD' ? 1 : 0;
    if (aIso !== bIso) return bIso - aIso;

    const aValid = a.parsedDate?.valid ? 1 : 0;
    const bValid = b.parsedDate?.valid ? 1 : 0;
    if (aValid !== bValid) return bValid - aValid;

    const aMissing = a.missingFields?.length ?? 0;
    const bMissing = b.missingFields?.length ?? 0;
    if (aMissing !== bMissing) return aMissing - bMissing;

    return b.originalIndex - a.originalIndex;
  })[0];
}

function detectDuplicates(annotatedFilings) {
  const byId = new Map();
  for (const item of annotatedFilings) {
    if (!item.filingId) continue;
    if (!byId.has(item.filingId)) byId.set(item.filingId, []);
    byId.get(item.filingId).push(item);
  }

  const duplicateGroups = [];
  const excludedOriginalIndices = new Set();
  const insights = [];

  for (const [filingId, group] of byId.entries()) {
    if (group.length <= 1) continue;

    const signatures = group.map(buildCanonicalRecordSignature);
    const isExactDuplicate = signatures.every((sig) => sig === signatures[0]);
    const retained = chooseRetainedDuplicate(group);
    const excluded = group.filter(
      (item) => item.originalIndex !== retained.originalIndex
    );

    for (const ex of excluded) {
      excludedOriginalIndices.add(ex.originalIndex);
    }

    const reason =
      retained.parsedDate?.format === 'YYYY-MM-DD' &&
      excluded.some((ex) => ex.parsedDate?.format !== 'YYYY-MM-DD')
        ? `Retained record #${retained.originalIndex + 1} because it uses standard ISO date format (YYYY-MM-DD: "${retained.filedRaw}"), while excluded record #${excluded.map((e) => e.originalIndex + 1).join(', ')} uses ${excluded.map((e) => `"${e.filedRaw}" (${e.parsedDate?.format})`).join(', ')}.`
        : `Retained record #${retained.originalIndex + 1} (latest / most complete record) for analysis.`;

    duplicateGroups.push({
      filingId,
      count: group.length,
      isExactDuplicate,
      retainedOriginalIndex: retained.originalIndex,
      excludedOriginalIndices: excluded.map((e) => e.originalIndex),
      reason,
      records: group,
    });

    insights.push({
      id: `dup_filing_${filingId}`,
      category: 'Duplicate',
      severity: isExactDuplicate ? 'Medium' : 'High',
      title: isExactDuplicate
        ? `Exact duplicate filing detected: ${filingId}`
        : `Conflicting duplicate filing ID detected: ${filingId}`,
      description: isExactDuplicate
        ? `Filing ID ${filingId} (${retained.form}${retained.financialYear ? `, FY ${retained.financialYear}` : ''}) appears ${group.length} times with identical business information across differing raw date formats (${group.map((g) => `"${g.filedRaw}"`).join(' and ')}).`
        : `Filing ID ${filingId} appears ${group.length} times with differing record contents.`,
      affectedFilings: [filingId],
      actionTaken: `Preserved all ${group.length} original records in the archive and excluded duplicate copy(ies) from financial calculations so ${filingId} is counted only once. ${reason}`,
      recommendation: isExactDuplicate
        ? 'Confirm whether the duplicate entry came from re-importing the same ROC filing under different date formats.'
        : 'Manually compare both records against the official MCA portal to determine which filing is authoritative.',
      requiresHumanReview: true,
    });
  }

  return {
    duplicateGroups,
    excludedOriginalIndices,
    insights,
  };
}

function detectRevisions(deduplicatedNormalizedFinancials) {
  const byFy = new Map();
  for (const filing of deduplicatedNormalizedFinancials) {
    const fyCheck = validateFinancialYearFormat(filing.financialYear);
    if (!fyCheck.valid || fyCheck.isNull) continue;
    if (!byFy.has(filing.financialYear)) byFy.set(filing.financialYear, []);
    byFy.get(filing.financialYear).push(filing);
  }

  const revisionGroups = [];
  const primaryFinancials = [];
  const supersededFilings = [];
  const insights = [];

  const sortedYears = Array.from(byFy.keys()).sort((a, b) => {
    const sa = validateFinancialYearFormat(a).startYear ?? 0;
    const sb = validateFinancialYearFormat(b).startYear ?? 0;
    return sa - sb;
  });

  for (const fy of sortedYears) {
    const group = byFy.get(fy);
    if (group.length === 1) {
      primaryFinancials.push({
        ...group[0],
        isPrimaryForYear: true,
        supersededFilingIds: [],
      });
      continue;
    }

    // Prefer explicitly revised filing, then latest valid filing date, then latest originalIndex
    const ranked = [...group].sort((a, b) => {
      const aRev = a.isRevised ? 1 : 0;
      const bRev = b.isRevised ? 1 : 0;
      if (aRev !== bRev) return bRev - aRev;

      const aTime = a.filingDateParsed?.date?.getTime() ?? 0;
      const bTime = b.filingDateParsed?.date?.getTime() ?? 0;
      if (aTime !== bTime) return bTime - aTime;

      return b.originalIndex - a.originalIndex;
    });

    const primary = ranked[0];
    const superseded = ranked.slice(1);
    const original = superseded[0];

    const revDiffInr =
      typeof primary.normalized.revenueInr === 'number' &&
      typeof original.normalized.revenueInr === 'number'
        ? primary.normalized.revenueInr - original.normalized.revenueInr
        : null;
    const profDiffInr =
      typeof primary.normalized.profitInr === 'number' &&
      typeof original.normalized.profitInr === 'number'
        ? primary.normalized.profitInr - original.normalized.profitInr
        : null;
    const revDiffPct =
      revDiffInr !== null && original.normalized.revenueInr !== 0
        ? (revDiffInr / Math.abs(original.normalized.revenueInr)) * 100
        : null;
    const profDiffPct =
      profDiffInr !== null && original.normalized.profitInr !== 0
        ? (profDiffInr / Math.abs(original.normalized.profitInr)) * 100
        : null;

    const primaryWithMeta = {
      ...primary,
      isPrimaryForYear: true,
      supersededFilingIds: superseded.map((s) => s.filingId),
      revisionDelta: {
        originalFilingId: original.filingId,
        revenueDiffInr: revDiffInr,
        revenueDiffPct: revDiffPct,
        profitDiffInr: profDiffInr,
        profitDiffPct: profDiffPct,
      },
    };
    primaryFinancials.push(primaryWithMeta);

    for (const s of superseded) {
      supersededFilings.push({
        ...s,
        isPrimaryForYear: false,
        supersededByFilingId: primary.filingId,
      });
    }

    revisionGroups.push({
      financialYear: fy,
      primaryFilingId: primary.filingId,
      originalFilingId: original.filingId,
      primary,
      superseded,
      differences: {
        revenueDiffInr: revDiffInr,
        revenueDiffPct: revDiffPct,
        profitDiffInr: profDiffInr,
        profitDiffPct: profDiffPct,
        sameUnitOriginalDiff:
          primary.normalized.canonicalUnit &&
          primary.normalized.canonicalUnit === original.normalized.canonicalUnit &&
          typeof primary.originalRevenue === 'number' &&
          typeof original.originalRevenue === 'number' &&
          typeof primary.originalProfit === 'number' &&
          typeof original.originalProfit === 'number'
            ? {
                unit: primary.normalized.canonicalUnit,
                revenueDiff:
                  Math.round((primary.originalRevenue - original.originalRevenue) * 100) / 100,
                profitDiff:
                  Math.round((primary.originalProfit - original.originalProfit) * 100) / 100,
              }
            : null,
      },
    });

    const revDir = revDiffInr !== null && revDiffInr >= 0 ? '+' : '';
    const profDir = profDiffInr !== null && profDiffInr >= 0 ? '+' : '';

    insights.push({
      id: `rev_statement_${fy}`,
      category: 'Financial',
      severity: 'Medium',
      title: `Revised financial statement filed for FY ${fy}`,
      description: `FY ${fy} has both original filing ${original.filingId} (Revenue: ${formatCompactINR(original.normalized.revenueInr)}, Profit: ${formatCompactINR(original.normalized.profitInr)}) and revised filing ${primary.filingId} (Revenue: ${formatCompactINR(primary.normalized.revenueInr)}, Profit: ${formatCompactINR(primary.normalized.profitInr)}). Revision delta — Revenue: ${revDir}${formatCompactINR(revDiffInr)} (${revDir}${formatPercent(revDiffPct)}), Profit: ${profDir}${formatCompactINR(profDiffInr)} (${profDir}${formatPercent(profDiffPct)}).`,
      affectedFilings: [original.filingId, primary.filingId].filter(Boolean),
      actionTaken: `Selected revised filing ${primary.filingId} as the primary analytical record for FY ${fy} while preserving original filing ${original.filingId} in full.`,
      recommendation:
        'Review the auditor notes accompanying the revised filing to understand the reason for the restatement.',
      requiresHumanReview: true,
    });
  }

  return {
    revisionGroups,
    primaryFinancials,
    supersededFilings,
    insights,
  };
}

function detectMissingFinancialYears(primaryFinancials) {
  const validStartYears = primaryFinancials
    .map((f) => validateFinancialYearFormat(f.financialYear).startYear)
    .filter((y) => typeof y === 'number')
    .sort((a, b) => a - b);

  if (validStartYears.length === 0) {
    return {
      missingFinancialYears: [],
      financialSeriesWithGaps: [],
      insights: [],
    };
  }

  const byStartYear = new Map();
  for (const record of primaryFinancials) {
    const startYear = validateFinancialYearFormat(record.financialYear).startYear;
    if (typeof startYear === 'number') {
      byStartYear.set(startYear, record);
    }
  }

  const minYear = validStartYears[0];
  const maxYear = validStartYears[validStartYears.length - 1];
  const missingFinancialYears = [];
  const financialSeriesWithGaps = [];

  for (let year = minYear; year <= maxYear; year += 1) {
    const fyLabel = `${year}-${String((year + 1) % 100).padStart(2, '0')}`;
    const existing = byStartYear.get(year);

    if (existing) {
      financialSeriesWithGaps.push({
        financialYear: fyLabel,
        isMissing: false,
        status: existing.normalized.isReportedLoss ? 'reported_loss' : 'reported',
        record: existing,
      });
    } else {
      missingFinancialYears.push(fyLabel);
      financialSeriesWithGaps.push({
        financialYear: fyLabel,
        isMissing: true,
        status: 'missing_filing',
        record: null,
        revenueInr: null,
        profitInr: null,
      });
    }
  }

  const insights = missingFinancialYears.map((fy) => ({
    id: `missing_fy_${fy}`,
    category: 'Missing Data',
    severity: 'High',
    title: `Missing accounts filing for FY ${fy}`,
    description: `No Accounts filing was found for FY ${fy}, creating a gap between available financial statements (FY ${minYear}-${String((minYear + 1) % 100).padStart(2, '0')} through FY ${maxYear}-${String((maxYear + 1) % 100).padStart(2, '0')}).`,
    affectedFilings: [],
    actionTaken:
      'Inserted an explicit missing-data gap (null values) rather than treating the year as zero revenue or a financial loss.',
    recommendation:
      'Check MCA / ROC records to confirm whether the FY accounts filing is delayed, exempted, or omitted from the dataset.',
    requiresHumanReview: true,
  }));

  return {
    missingFinancialYears,
    financialSeriesWithGaps,
    insights,
  };
}

function detectChronologyIssues(annotatedFilings, companyInfo) {
  const issues = [];
  const insights = [];

  const incDate = companyInfo?.incorporationDateParsed?.valid
    ? companyInfo.incorporationDateParsed.date
    : null;

  // 1. Check for events dated prior to incorporation
  if (incDate) {
    for (const item of annotatedFilings) {
      if (item.form === 'Incorporation' || !item.parsedDate?.valid) continue;
      if (item.parsedDate.date.getTime() < incDate.getTime()) {
        issues.push({
          type: 'event_before_incorporation',
          filingId: item.filingId,
          form: item.form,
          filedRaw: item.filedRaw,
          incorporationDateRaw: companyInfo.incorporationDateRaw,
        });
        insights.push({
          id: `chron_pre_inc_${item.filingId}`,
          category: 'Chronology',
          severity: 'High',
          title: `Filing dated before incorporation: ${item.filingId}`,
          description: `${item.form} filing ${item.filingId} is dated ${formatDisplayDate(item.filedRaw)}, which precedes the incorporation date of ${formatDisplayDate(companyInfo.incorporationDateRaw)}.`,
          affectedFilings: [companyInfo.incorporationFilingId, item.filingId].filter(Boolean),
          actionTaken:
            'Preserved both dates verbatim and flagged the sequence for review.',
          recommendation:
            'Verify whether the filing date contains a typographical year error.',
          requiresHumanReview: true,
        });
      }
    }
  }

  // 2. Loan repaid before loan registered (matched by lender + amount)
  const loanRegistrations = annotatedFilings.filter(
    (item) => item.form === 'Loan registered' && item.parsedDate?.valid
  );
  const loanRepayments = annotatedFilings.filter(
    (item) => item.form === 'Loan repaid' && item.parsedDate?.valid
  );

  for (const repayment of loanRepayments) {
    const lender = String(repayment.raw?.lender ?? '').trim().toLowerCase();
    const amount = repayment.raw?.amount_inr ?? null;

    const matchingRegistration = loanRegistrations.find((reg) => {
      const regLender = String(reg.raw?.lender ?? '').trim().toLowerCase();
      const regAmount = reg.raw?.amount_inr ?? null;
      return regLender === lender && regAmount === amount;
    });

    if (
      matchingRegistration &&
      repayment.parsedDate.date.getTime() <
        matchingRegistration.parsedDate.date.getTime()
    ) {
      const diffDays = Math.round(
        (matchingRegistration.parsedDate.date.getTime() -
          repayment.parsedDate.date.getTime()) /
          (1000 * 60 * 60 * 24)
      );

      issues.push({
        type: 'loan_repaid_before_registered',
        repaymentFilingId: repayment.filingId,
        registrationFilingId: matchingRegistration.filingId,
        lender: repayment.raw?.lender ?? null,
        amountInr: amount,
        repaymentDateRaw: repayment.filedRaw,
        registrationDateRaw: matchingRegistration.filedRaw,
        daysBeforeRegistration: diffDays,
      });

      insights.push({
        id: `chron_loan_seq_${repayment.filingId}_${matchingRegistration.filingId}`,
        category: 'Chronology',
        severity: 'High',
        title: `Loan repayment dated before registration (${repayment.raw?.lender ?? 'Unknown lender'})`,
        description: `Loan repaid filing ${repayment.filingId} (${formatDisplayDate(repayment.filedRaw)}, ${formatCompactINR(amount)} to ${repayment.raw?.lender ?? 'unknown lender'}) appears ${diffDays} days before loan registered filing ${matchingRegistration.filingId} (${formatDisplayDate(matchingRegistration.filedRaw)}).`,
        affectedFilings: [repayment.filingId, matchingRegistration.filingId].filter(Boolean),
        actionTaken:
          'Preserved both original records without modifying dates or assuming either record is wrong. Flagged the chronological conflict for human verification.',
        recommendation:
          'Verify the actual loan sanction/registration date and charge satisfaction date (CHG-1 / CHG-4) against original bank documents.',
        requiresHumanReview: true,
      });
    }
  }

  return {
    issues,
    insights,
  };
}

/**
 * Runs the complete deterministic cleaning, validation, and anomaly detection
 * pipeline over the extracted company data without mutating source records.
 */
export function runDataQualityEngine(companyData) {
  if (!companyData || !Array.isArray(companyData.annotatedFilings)) {
    return null;
  }

  const { annotatedFilings, financialFilings, companyInfo } = companyData;

  // Step 1: Rule-based validation
  const validation = validateFilingsDataset(annotatedFilings);

  // Step 2: Duplicate detection (retains all originals; flags exclusions)
  const duplicates = detectDuplicates(annotatedFilings);

  // Step 3: Financial unit normalization (non-destructive; keeps originals separate)
  const normalizedFinancialFilings = normalizeFinancialFilings(financialFilings);
  const deduplicatedFinancialFilings = normalizedFinancialFilings.filter(
    (filing) => !duplicates.excludedOriginalIndices.has(filing.originalIndex)
  );

  // Mixed reporting units summary insight
  const uniqueUnits = Array.from(
    new Set(
      deduplicatedFinancialFilings
        .map((f) => f.normalized.canonicalUnit)
        .filter(Boolean)
    )
  );
  const unitNormalizationInsights =
    uniqueUnits.length > 1
      ? [
          {
            id: 'fin_mixed_units_normalized',
            category: 'Financial',
            severity: 'Low',
            title: 'Mixed reporting units normalized to INR',
            description: `Accounts filings use multiple reporting units (${uniqueUnits.join(', ')}). All supported values were converted into INR using deterministic multipliers (rupees ×1, lakhs ×100,000, crores ×10,000,000).`,
            affectedFilings: deduplicatedFinancialFilings
              .map((f) => f.filingId)
              .filter(Boolean),
            actionTaken:
              'Stored normalized INR figures separately while keeping every original value and reporting unit unchanged.',
            recommendation:
              'Always double-check reported unit labels in the source filings when reviewing sudden multi-order-of-magnitude changes.',
            requiresHumanReview: false,
          },
        ]
      : [];

  // Step 4: Revised financial statement resolution
  const revisions = detectRevisions(deduplicatedFinancialFilings);

  // Step 5: Missing financial year detection (never treated as zero)
  const missingYears = detectMissingFinancialYears(revisions.primaryFinancials);

  // Step 6: Chronological event sequence validation
  const chronology = detectChronologyIssues(annotatedFilings, companyInfo);

  // Step 7: Financial anomaly detection on clean primary analytical financials
  const anomalyReport = detectFinancialAnomalies(revisions.primaryFinancials);

  // Step 8: Aggregate & sort all structured insights by severity
  const allInsights = [
    ...validation.insights,
    ...duplicates.insights,
    ...unitNormalizationInsights,
    ...revisions.insights,
    ...missingYears.insights,
    ...chronology.insights,
    ...anomalyReport.insights,
  ].sort(
    (a, b) =>
      (SEVERITY_RANK[a.severity] ?? 99) - (SEVERITY_RANK[b.severity] ?? 99)
  );

  const severityCounts = {
    Critical: allInsights.filter((i) => i.severity === 'Critical').length,
    High: allInsights.filter((i) => i.severity === 'High').length,
    Medium: allInsights.filter((i) => i.severity === 'Medium').length,
    Low: allInsights.filter((i) => i.severity === 'Low').length,
  };

  return {
    // Clean analytical records (deduplicated, normalized, revised selected)
    analyticalFinancials: revisions.primaryFinancials,
    financialSeriesWithGaps: missingYears.financialSeriesWithGaps,
    supersededFinancials: revisions.supersededFilings,
    normalizedFinancialFilings,
    // Processing diagnostics
    duplicates: duplicates.duplicateGroups,
    excludedDuplicateIndices: Array.from(duplicates.excludedOriginalIndices),
    revisions: revisions.revisionGroups,
    missingFinancialYears: missingYears.missingFinancialYears,
    chronologyIssues: chronology.issues,
    validation,
    yoySeries: anomalyReport.yoySeries,
    anomalies: anomalyReport.anomalies,
    // Unified structured insights
    insights: allInsights,
    summary: {
      totalOriginalFilings: annotatedFilings.length,
      deduplicatedFinancialFilingsCount: deduplicatedFinancialFilings.length,
      analyticalFinancialYearsCount: revisions.primaryFinancials.length,
      duplicateGroupsCount: duplicates.duplicateGroups.length,
      revisionsCount: revisions.revisionGroups.length,
      missingFinancialYearsCount: missingYears.missingFinancialYears.length,
      chronologyIssuesCount: chronology.issues.length,
      anomaliesCount: anomalyReport.anomalies.length,
      totalInsightsCount: allInsights.length,
      humanReviewRequiredCount: allInsights.filter((i) => i.requiresHumanReview)
        .length,
      severityCounts,
      mixedUnitsDetected: uniqueUnits,
    },
  };
}
