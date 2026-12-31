import { formatCompactINR, formatPercent } from './financialMetrics.js';

/**
 * Deterministic generator for plain-language business insights backed directly
 * by calculated metrics and source filing records.
 *
 * Never invents numbers, never speculates beyond verified filing records,
 * and never accuses any filing of fraud.
 */
export function generateBusinessInsights({
  annualRecords = [],
  revenueMetrics,
  profitLossMetrics,
  profitMargins,
  dataQuality,
}) {
  const insights = [];

  // 1. Highest revenue year
  if (revenueMetrics?.highestRevenueYear) {
    const top = revenueMetrics.highestRevenueYear;
    insights.push({
      id: `biz_highest_revenue_${top.financialYear}`,
      category: 'Revenue',
      tone: 'positive',
      title: `Highest revenue reported in FY ${top.financialYear}`,
      statement: `The company reported its highest revenue in FY ${top.financialYear} at ${formatCompactINR(top.revenueInr)} (${top.filingId}).`,
      affectedFilings: [top.filingId].filter(Boolean),
      financialYears: [top.financialYear],
    });
  }

  // 2. Lowest revenue year (with objective context when anomaly exists)
  if (revenueMetrics?.lowestRevenueYear) {
    const low = revenueMetrics.lowestRevenueYear;
    const revAnomaly = dataQuality?.anomalies?.find(
      (a) =>
        a.financialYear === low.financialYear &&
        a.metric === 'revenue' &&
        a.possibleUnitDiscrepancy
    );
    insights.push({
      id: `biz_lowest_revenue_${low.financialYear}`,
      category: 'Revenue',
      tone: revAnomaly ? 'warning' : 'neutral',
      title: `Lowest reported revenue in FY ${low.financialYear}`,
      statement: revAnomaly
        ? `The lowest normalized revenue appears in FY ${low.financialYear} at ${formatCompactINR(low.revenueInr)} (${low.filingId}), flagged for possible reporting-unit discrepancy.`
        : `The lowest normalized revenue was recorded in FY ${low.financialYear} at ${formatCompactINR(low.revenueInr)} (${low.filingId}).`,
      affectedFilings: [low.filingId].filter(Boolean),
      financialYears: [low.financialYear],
    });
  }

  // 3. Initial and subsequent loss-making years + turnarounds
  for (let i = 0; i < annualRecords.length; i += 1) {
    const current = annualRecords[i];
    const previous = i > 0 ? annualRecords[i - 1] : null;

    if (
      typeof current.profitInr === 'number' &&
      current.profitInr < 0
    ) {
      insights.push({
        id: `biz_reported_loss_${current.financialYear}`,
        category: 'Profitability',
        tone: 'caution',
        title: `Reported loss in FY ${current.financialYear}`,
        statement: `FY ${current.financialYear} recorded a reported loss of ${formatCompactINR(current.profitInr)} (${current.filingId}), distinct from missing filing periods.`,
        affectedFilings: [current.filingId].filter(Boolean),
        financialYears: [current.financialYear],
      });
    }

    if (
      previous &&
      typeof previous.profitInr === 'number' &&
      typeof current.profitInr === 'number' &&
      previous.profitInr < 0 &&
      current.profitInr > 0
    ) {
      const spanNote = current.isConsecutive
        ? ''
        : ` (compared across a ${current.yearGap}-year span because ${current.skippedFinancialYears.join(', ')} is missing)`;
      insights.push({
        id: `biz_turnaround_${current.financialYear}`,
        category: 'Profitability',
        tone: 'positive',
        title: `Moved from loss to profit in FY ${current.financialYear}`,
        statement: `The company moved from a loss of ${formatCompactINR(previous.profitInr)} in FY ${previous.financialYear} to a profit of ${formatCompactINR(current.profitInr)} in FY ${current.financialYear}${spanNote}.`,
        affectedFilings: [previous.filingId, current.filingId].filter(Boolean),
        financialYears: [previous.financialYear, current.financialYear],
      });
    }
  }

  // 4. Highest profit margin year
  if (profitMargins?.highestMarginYear) {
    const best = profitMargins.highestMarginYear;
    insights.push({
      id: `biz_highest_margin_${best.financialYear}`,
      category: 'Margins',
      tone: 'positive',
      title: `Peak profit margin in FY ${best.financialYear} (${formatPercent(best.marginPct, '—', 2)})`,
      statement: `FY ${best.financialYear} achieved the highest reported profit margin at ${formatPercent(best.marginPct, '—', 2)} (${formatCompactINR(best.profitInr)} profit on ${formatCompactINR(best.revenueInr)} revenue, ${best.filingId}).`,
      affectedFilings: [best.filingId].filter(Boolean),
      financialYears: [best.financialYear],
    });
  }

  // 5. Revised financial statements
  for (const rev of dataQuality?.revisions ?? []) {
    insights.push({
      id: `biz_revised_${rev.financialYear}`,
      category: 'Data Quality',
      tone: 'info',
      title: `FY ${rev.financialYear} accounts were revised`,
      statement: `Revised filing ${rev.primaryFilingId} replaced original filing ${rev.originalFilingId} for FY ${rev.financialYear}, adjusting revenue by ${rev.differences.revenueDiffInr >= 0 ? '+' : ''}${formatCompactINR(rev.differences.revenueDiffInr)} and profit by ${rev.differences.profitDiffInr >= 0 ? '+' : ''}${formatCompactINR(rev.differences.profitDiffInr)}.`,
      affectedFilings: [rev.originalFilingId, rev.primaryFilingId].filter(Boolean),
      financialYears: [rev.financialYear],
    });
  }

  // 6. Missing financial years
  for (const missingFy of profitLossMetrics?.missingFinancialYears ?? []) {
    insights.push({
      id: `biz_missing_fy_${missingFy}`,
      category: 'Data Quality',
      tone: 'warning',
      title: `FY ${missingFy} accounts filing is missing`,
      statement: `No accounts filing exists for FY ${missingFy}. It is excluded from averages and treated as unavailable data rather than zero revenue or a loss.`,
      affectedFilings: [],
      financialYears: [missingFy],
    });
  }

  // 7. Extreme revenue declines / surges (critical anomalies)
  for (const anomaly of dataQuality?.anomalies ?? []) {
    if (anomaly.metric !== 'revenue' || anomaly.severity !== 'Critical') continue;

    if (anomaly.type === 'revenue_sharp_decline') {
      insights.push({
        id: `biz_anomaly_drop_${anomaly.financialYear}`,
        category: 'Anomaly',
        tone: 'warning',
        title: `Unusually large revenue decline in FY ${anomaly.financialYear}`,
        statement: `FY ${anomaly.financialYear} recorded a ${formatPercent(anomaly.changePct, '—', 1)} revenue drop (${formatCompactINR(anomaly.previousValueInr)} → ${formatCompactINR(anomaly.currentValueInr)}).${anomaly.possibleUnitDiscrepancy ? ' Verify the original reporting unit label (lakhs vs crores) before drawing business conclusions.' : ''}`,
        affectedFilings: [anomaly.filingId].filter(Boolean),
        financialYears: [anomaly.previousFinancialYear, anomaly.financialYear],
      });
    } else if (anomaly.type === 'revenue_extreme_surge') {
      insights.push({
        id: `biz_anomaly_surge_${anomaly.financialYear}`,
        category: 'Anomaly',
        tone: 'warning',
        title: `Substantial revenue increase in FY ${anomaly.financialYear}`,
        statement: `FY ${anomaly.financialYear} reported a ${formatPercent(anomaly.changePct, '—', 1)} revenue increase (${formatCompactINR(anomaly.previousValueInr)} → ${formatCompactINR(anomaly.currentValueInr)}, ${anomaly.filingId}), making it the largest reported single-year jump.`,
        affectedFilings: [anomaly.filingId].filter(Boolean),
        financialYears: [anomaly.previousFinancialYear, anomaly.financialYear],
      });
    }
  }

  // 8. Duplicate exclusion transparency
  for (const dup of dataQuality?.duplicates ?? []) {
    insights.push({
      id: `biz_duplicate_note_${dup.filingId}`,
      category: 'Data Quality',
      tone: 'info',
      title: `Duplicate filing ${dup.filingId} counted once`,
      statement: `Filing ID ${dup.filingId} appeared ${dup.count} times in the raw dataset; only one standardized copy was included in financial totals and averages.`,
      affectedFilings: [dup.filingId],
      financialYears: [],
    });
  }

  return insights;
}
