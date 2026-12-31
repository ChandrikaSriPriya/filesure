/**
 * Pure presentation helpers for the Company Overview Dashboard.
 * Every value is derived dynamically from extracted company data, data quality
 * results, and financial analysis—no hardcoded financial numbers.
 */

function trimTrailingZeros(numStr) {
  return numStr.replace(/\.?0+$/, '');
}

/**
 * Formats an INR amount cleanly in Indian scale words (crore / lakh) with up
 * to 3 decimal places and no ugly trailing zeros:
 *   112460000 -> "₹11.246 crore"
 *   63800000  -> "₹6.38 crore"
 *   10230000  -> "₹102.3 lakh"
 *   4500000   -> "₹45 lakh"
 *   100000    -> "₹1 lakh"
 */
export function formatIndianWords(valueInr, { short = false, fallback = '—' } = {}) {
  if (typeof valueInr !== 'number' || !Number.isFinite(valueInr)) {
    return fallback;
  }

  const abs = Math.abs(valueInr);
  const sign = valueInr < 0 ? '-' : '';

  if (abs >= 1e7) {
    const num = trimTrailingZeros((abs / 1e7).toFixed(3));
    return `${sign}₹${num} ${short ? 'Cr' : 'crore'}`;
  }
  if (abs >= 1e5) {
    const num = trimTrailingZeros((abs / 1e5).toFixed(2));
    return `${sign}₹${num} ${short ? 'L' : 'lakh'}`;
  }
  if (abs >= 1e3) {
    const num = trimTrailingZeros((abs / 1e3).toFixed(1));
    return `${sign}₹${num} K`;
  }
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

/**
 * Formats a value using lakhs explicitly (e.g., for profit display when preferred).
 */
export function formatLakhs(valueInr, { short = false, fallback = '—' } = {}) {
  if (typeof valueInr !== 'number' || !Number.isFinite(valueInr)) {
    return fallback;
  }
  const sign = valueInr < 0 ? '-' : '';
  const absLakhs = Math.abs(valueInr) / 1e5;
  const num = trimTrailingZeros(absLakhs.toFixed(2));
  return `${sign}₹${num} ${short ? 'L' : 'lakh'}`;
}

const MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const FULL_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatLongDate(parsedDate, rawFallback = '—') {
  if (!parsedDate?.valid || !parsedDate.date) return rawFallback;
  return FULL_DATE_FORMATTER.format(parsedDate.date);
}

export function formatMonthYear(parsedDate, rawFallback = '—') {
  if (!parsedDate?.valid || !parsedDate.date) return rawFallback;
  return MONTH_YEAR_FORMATTER.format(parsedDate.date);
}

/**
 * Builds chronological company highlight milestones dynamically from real records.
 */
export function buildCompanyHighlights({
  companyData,
  dataQuality,
  financialAnalysis,
}) {
  if (!companyData || !financialAnalysis) return [];

  const highlights = [];
  const { companyInfo, corporateEvents } = companyData;
  const { annualRecords } = financialAnalysis;

  // 1. Incorporation date
  if (companyInfo.incorporationDateParsed?.valid) {
    highlights.push({
      id: 'hl_incorporated',
      dateLabel: formatMonthYear(companyInfo.incorporationDateParsed),
      title: 'Company established',
      detail: `Incorporated on ${formatLongDate(companyInfo.incorporationDateParsed)}${companyInfo.incorporationFilingId ? ` (${companyInfo.incorporationFilingId})` : ''}.`,
      accent: 'indigo',
      iconKey: 'building',
      filingIds: [companyInfo.incorporationFilingId].filter(Boolean),
    });
  }

  // 2. Initial capital
  if (typeof companyInfo.initialCapitalInr === 'number') {
    highlights.push({
      id: 'hl_initial_capital',
      dateLabel: companyInfo.incorporationDateParsed?.valid
        ? String(companyInfo.incorporationDateParsed.date.getUTCFullYear())
        : 'Inception',
      title: `Initial capital of ${formatIndianWords(companyInfo.initialCapitalInr)}`,
      detail: `Registered with ${companyInfo.initialDirectors.length} founding director${companyInfo.initialDirectors.length === 1 ? '' : 's'}: ${companyInfo.initialDirectors.join(' and ') || '—'}.`,
      accent: 'navy',
      iconKey: 'wallet',
      filingIds: [companyInfo.incorporationFilingId].filter(Boolean),
    });
  }

  // 3. Share allotments / capital raised
  for (const allotment of corporateEvents.shareAllotments) {
    const yearLabel = allotment.filingDateParsed?.valid
      ? formatMonthYear(allotment.filingDateParsed)
      : 'Capital event';
    highlights.push({
      id: `hl_allotment_${allotment.filingId}`,
      dateLabel: yearLabel,
      title: `${formatIndianWords(allotment.capitalRaisedInr)} raised via share allotment`,
      detail: `${typeof allotment.shares === 'number' ? allotment.shares.toLocaleString('en-IN') : '—'} shares allotted (${allotment.filingId}).`,
      accent: 'teal',
      iconKey: 'coins',
      filingIds: [allotment.filingId].filter(Boolean),
    });
  }

  // 4. Director changes (grouped by date)
  const dirChangesByMonth = new Map();
  for (const left of corporateEvents.directorsLeft) {
    const key = left.filingDateParsed?.valid
      ? formatMonthYear(left.filingDateParsed)
      : 'Unknown';
    if (!dirChangesByMonth.has(key)) {
      dirChangesByMonth.set(key, { left: [], joined: [], filingIds: [] });
    }
    const bucket = dirChangesByMonth.get(key);
    bucket.left.push(left.directorName);
    bucket.filingIds.push(left.filingId);
  }
  for (const joined of corporateEvents.directorsJoined) {
    const key = joined.filingDateParsed?.valid
      ? formatMonthYear(joined.filingDateParsed)
      : 'Unknown';
    if (!dirChangesByMonth.has(key)) {
      dirChangesByMonth.set(key, { left: [], joined: [], filingIds: [] });
    }
    const bucket = dirChangesByMonth.get(key);
    bucket.joined.push(joined.directorName);
    bucket.filingIds.push(joined.filingId);
  }

  for (const [monthLabel, changes] of dirChangesByMonth.entries()) {
    const parts = [];
    if (changes.left.length > 0) parts.push(`${changes.left.join(', ')} departed`);
    if (changes.joined.length > 0) parts.push(`${changes.joined.join(', ')} joined`);

    highlights.push({
      id: `hl_directors_${monthLabel}`,
      dateLabel: monthLabel,
      title: 'Director changes recorded',
      detail: `${parts.join('; ')} (${changes.filingIds.filter(Boolean).join(', ')}).`,
      accent: 'purple',
      iconKey: 'users',
      filingIds: changes.filingIds.filter(Boolean),
    });
  }

  // 5. Revised financial statements
  for (const rev of dataQuality?.revisions ?? []) {
    highlights.push({
      id: `hl_revised_${rev.financialYear}`,
      dateLabel: `FY ${rev.financialYear}`,
      title: `Revised financial statements in FY ${rev.financialYear}`,
      detail: `Filing ${rev.primaryFilingId} updated original ${rev.originalFilingId} (${rev.differences.revenueDiffInr >= 0 ? '+' : ''}${formatLakhs(rev.differences.revenueDiffInr)} revenue, ${rev.differences.profitDiffInr >= 0 ? '+' : ''}${formatLakhs(rev.differences.profitDiffInr)} profit).`,
      accent: 'orange',
      iconKey: 'fileEdit',
      filingIds: [rev.originalFilingId, rev.primaryFilingId].filter(Boolean),
    });
  }

  // 6. Prior multi-crore milestone (if distinct from latest year)
  const latest = annualRecords[annualRecords.length - 1] ?? null;
  const croreMilestone = [...annualRecords]
    .reverse()
    .find(
      (rec) =>
        rec.financialYear !== latest?.financialYear &&
        typeof rec.revenueInr === 'number' &&
        rec.revenueInr >= 5e7
    );

  if (croreMilestone) {
    highlights.push({
      id: `hl_milestone_${croreMilestone.financialYear}`,
      dateLabel: `FY ${croreMilestone.financialYear}`,
      title: `Revenue reached ${formatIndianWords(croreMilestone.revenueInr)} in FY ${croreMilestone.financialYear}`,
      detail: `Reported profit of ${formatLakhs(croreMilestone.profitInr)} (${croreMilestone.filingId}).`,
      accent: 'emerald',
      iconKey: 'trendingUp',
      filingIds: [croreMilestone.filingId].filter(Boolean),
    });
  }

  // 7. Latest reported revenue milestone
  if (latest) {
    highlights.push({
      id: `hl_latest_${latest.financialYear}`,
      dateLabel: `FY ${latest.financialYear}`,
      title: `Latest reported revenue reached ${formatIndianWords(latest.revenueInr)}`,
      detail: `Highest recorded revenue with ${formatLakhs(latest.profitInr)} profit and ${latest.profitMarginPct !== null ? `${latest.profitMarginPct.toFixed(2)}%` : '—'} margin (${latest.filingId}).`,
      accent: 'indigo',
      iconKey: 'award',
      filingIds: [latest.filingId].filter(Boolean),
    });
  }

  return highlights;
}

/**
 * Generates a concise, factual, record-backed business performance narrative.
 * Never invents business reasons or operational explanations.
 */
export function buildPerformanceNarrative({ companyData, financialAnalysis, dataQuality }) {
  if (!companyData || !financialAnalysis) return [];

  const { companyInfo } = companyData;
  const { annualRecords, revenueMetrics, profitLossMetrics } = financialAnalysis;
  const earliest = annualRecords[0] ?? null;
  const latest = annualRecords[annualRecords.length - 1] ?? null;
  const lossYears = annualRecords.filter((r) => r.status === 'reported_loss');

  const firstRecovery = annualRecords.find(
    (rec, idx) =>
      idx > 0 &&
      annualRecords[idx - 1].status === 'reported_loss' &&
      rec.status === 'reported_profit'
  );
  const laterRecovery = annualRecords.find(
    (rec, idx) =>
      idx > 1 &&
      annualRecords[idx - 1].status === 'reported_loss' &&
      rec.status === 'reported_profit' &&
      rec.financialYear !== firstRecovery?.financialYear
  );

  const paragraphs = [];

  if (companyInfo.name && earliest) {
    paragraphs.push({
      id: 'origins',
      label: 'Starting point',
      tone: 'indigo',
      text: `${companyInfo.name} was incorporated on ${formatLongDate(companyInfo.incorporationDateParsed)} with initial capital of ${formatIndianWords(companyInfo.initialCapitalInr)}. Its earliest accounts filing covers FY ${earliest.financialYear}, reporting ${formatIndianWords(earliest.revenueInr)} in revenue and a ${earliest.profitInr < 0 ? `loss of ${formatIndianWords(Math.abs(earliest.profitInr))}` : `profit of ${formatIndianWords(earliest.profitInr)}`} (${earliest.filingId}).`,
    });
  }

  if (revenueMetrics.totalRevenueInr !== null && latest) {
    const missingNote =
      profitLossMetrics.missingFinancialYears.length > 0
        ? ` No accounts filing exists for ${profitLossMetrics.missingFinancialYears.map((fy) => `FY ${fy}`).join(', ')}, which is left unpopulated rather than treated as zero.`
        : '';
    paragraphs.push({
      id: 'evolution',
      label: 'Revenue trajectory',
      tone: 'teal',
      text: `Across ${revenueMetrics.reportedYearsCount} reported financial years through FY ${latest.financialYear}, cumulative reported revenue totals ${formatIndianWords(revenueMetrics.totalRevenueInr, { short: true })} (averaging ${formatIndianWords(revenueMetrics.averageAnnualRevenueInr, { short: true })} per reported year).${missingNote}`,
    });
  }

  if (lossYears.length > 0) {
    const lossSummary = lossYears
      .map((r) => `FY ${r.financialYear} (${formatLakhs(r.profitInr)})`)
      .join(' and ');
    const recoveryParts = [];
    if (firstRecovery) recoveryParts.push(`FY ${firstRecovery.financialYear}`);
    if (laterRecovery) recoveryParts.push(`FY ${laterRecovery.financialYear}`);

    paragraphs.push({
      id: 'losses_recovery',
      label: 'Losses & recovery',
      tone: 'purple',
      text: `Reported losses occurred in ${lossSummary}. The company returned to reported profitability in ${recoveryParts.join(' and ')}, recording ${profitLossMetrics.profitableYearsCount} profitable year${profitLossMetrics.profitableYearsCount === 1 ? '' : 's'} overall.`,
    });
  }

  if (latest) {
    const revAnomaly = dataQuality?.anomalies?.find(
      (a) => a.type === 'revenue_sharp_decline' && a.severity === 'Critical'
    );
    const cautionNote = revAnomaly
      ? ` Reviewers should also verify the FY ${revAnomaly.financialYear} filing (${revAnomaly.filingId}), where normalized revenue dropped ${Math.abs(revAnomaly.changePct).toFixed(1)}% and a reporting-unit discrepancy is flagged.`
      : '';
    paragraphs.push({
      id: 'latest',
      label: 'Latest reported position',
      tone: 'emerald',
      text: `In the latest available filing (FY ${latest.financialYear}, ${latest.filingId}), reported revenue stood at ${formatIndianWords(latest.revenueInr)} with profit of ${formatLakhs(latest.profitInr)} and a ${latest.profitMarginPct !== null ? `${latest.profitMarginPct.toFixed(2)}%` : '—'} profit margin.${cautionNote}`,
    });
  }

  return paragraphs;
}
