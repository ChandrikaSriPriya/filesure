import { formatCompactINR, formatPercent } from './financialMetrics.js';

/**
 * Deterministic, rule-based financial anomaly detection engine.
 *
 * Operates exclusively on deduplicated, normalized, revised-selected analytical
 * financial records so duplicate or superseded filings never skew metrics.
 *
 * RULES:
 * - Never automatically alters suspicious financial values.
 * - Never labels anomalies as fraud.
 * - Explicitly distinguishes missing financial years from reported losses.
 * - Flags possible reporting-unit label discrepancies objectively for human review.
 */

export const ANOMALY_THRESHOLDS = {
  revenueDropCriticalPct: -80,
  revenueDropHighPct: -40,
  revenueDropMediumPct: -20,
  revenueSurgeCriticalPct: 1000,
  revenueSurgeHighPct: 200,
  revenueSurgeMediumPct: 100,
  profitSwingCriticalPct: 500,
  profitDropCriticalPct: -80,
  profitSurgeHighPct: 200,
  profitDropHighPct: -50,
};

function parseFyStartYear(fy) {
  if (typeof fy !== 'string') return null;
  const match = /^(\d{4})/.exec(fy.trim());
  return match ? Number(match[1]) : null;
}

function pctChange(current, previous) {
  if (
    typeof current !== 'number' ||
    typeof previous !== 'number' ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous) ||
    previous === 0
  ) {
    return null;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

function detectPossibleUnitScaleMismatch(current, previous) {
  if (
    !current?.normalized?.canonicalUnit ||
    !previous?.normalized?.canonicalUnit ||
    typeof current.normalized.revenueInr !== 'number' ||
    typeof previous.normalized.revenueInr !== 'number' ||
    previous.normalized.revenueInr <= 0
  ) {
    return null;
  }

  // Flag when current filing says "lakhs" while previous year says "crores"
  // and multiplying current by 100 (lakhs -> crores scale) places revenue within
  // a realistic 0.5x to 2.5x band of the prior year.
  if (
    current.normalized.canonicalUnit === 'lakhs' &&
    previous.normalized.canonicalUnit === 'crores'
  ) {
    const hypotheticalInr = current.normalized.revenueInr * 100;
    const ratio = hypotheticalInr / previous.normalized.revenueInr;
    if (ratio >= 0.5 && ratio <= 2.5) {
      return {
        reportedUnit: current.originalUnit,
        priorYearUnit: previous.originalUnit,
        hypotheticalUnit: 'crores',
        hypotheticalRevenueInr: hypotheticalInr,
        hypotheticalYoYPct: pctChange(
          hypotheticalInr,
          previous.normalized.revenueInr
        ),
      };
    }
  }

  return null;
}

/**
 * Analyzes year-over-year movements across primary analytical financials.
 * Returns { yoySeries, anomalies, insights }.
 */
export function detectFinancialAnomalies(analyticalFinancials = []) {
  const ordered = [...analyticalFinancials].sort((a, b) => {
    const startA = parseFyStartYear(a.financialYear) ?? Number.POSITIVE_INFINITY;
    const startB = parseFyStartYear(b.financialYear) ?? Number.POSITIVE_INFINITY;
    return startA - startB;
  });

  const yoySeries = [];
  const anomalies = [];
  const insights = [];

  for (let i = 0; i < ordered.length; i += 1) {
    const current = ordered[i];
    const previous = i > 0 ? ordered[i - 1] : null;

    const currentStart = parseFyStartYear(current.financialYear);
    const previousStart = previous ? parseFyStartYear(previous.financialYear) : null;
    const yearGap =
      currentStart !== null && previousStart !== null
        ? currentStart - previousStart
        : null;
    const isConsecutiveYear = yearGap === 1;

    const revCurr = current.normalized?.revenueInr ?? null;
    const revPrev = previous?.normalized?.revenueInr ?? null;
    const profCurr = current.normalized?.profitInr ?? null;
    const profPrev = previous?.normalized?.profitInr ?? null;

    const revenueChangeInr =
      typeof revCurr === 'number' && typeof revPrev === 'number'
        ? revCurr - revPrev
        : null;
    const revenueChangePct = pctChange(revCurr, revPrev);

    const profitChangeInr =
      typeof profCurr === 'number' && typeof profPrev === 'number'
        ? profCurr - profPrev
        : null;
    const profitChangePct = pctChange(profCurr, profPrev);

    const unitMismatchHint = previous
      ? detectPossibleUnitScaleMismatch(current, previous)
      : null;

    yoySeries.push({
      financialYear: current.financialYear,
      filingId: current.filingId,
      previousFinancialYear: previous?.financialYear ?? null,
      previousFilingId: previous?.filingId ?? null,
      yearGap,
      isConsecutiveYear,
      revenueInr: revCurr,
      profitInr: profCurr,
      originalUnit: current.originalUnit,
      revenueChangeInr,
      revenueChangePct,
      profitChangeInr,
      profitChangePct,
      unitMismatchHint,
    });

    if (!previous) continue;

    const spanLabel = isConsecutiveYear
      ? `from FY ${previous.financialYear} to FY ${current.financialYear}`
      : `between FY ${previous.financialYear} and FY ${current.financialYear} (${yearGap}-year span; intervening year filing missing)`;

    // 1. Revenue anomalies
    if (revenueChangePct !== null) {
      if (revenueChangePct <= ANOMALY_THRESHOLDS.revenueDropCriticalPct) {
        const extraHint = unitMismatchHint
          ? ` Notably, FY ${previous.financialYear} (${previous.filingId}) was reported in "${unitMismatchHint.priorYearUnit}" while FY ${current.financialYear} (${current.filingId}) is tagged "${unitMismatchHint.reportedUnit}". If the figure had been intended in ${unitMismatchHint.hypotheticalUnit}, revenue would equal ${formatCompactINR(unitMismatchHint.hypotheticalRevenueInr)} (${formatPercent(unitMismatchHint.hypotheticalYoYPct)} YoY).`
          : '';

        const anomaly = {
          id: `anom_rev_drop_${current.financialYear}`,
          type: 'revenue_sharp_decline',
          severity: 'Critical',
          financialYear: current.financialYear,
          previousFinancialYear: previous.financialYear,
          filingId: current.filingId,
          metric: 'revenue',
          previousValueInr: revPrev,
          currentValueInr: revCurr,
          changeInr: revenueChangeInr,
          changePct: revenueChangePct,
          possibleUnitDiscrepancy: Boolean(unitMismatchHint),
          unitMismatchHint,
        };
        anomalies.push(anomaly);

        insights.push({
          id: anomaly.id,
          category: 'Financial',
          severity: 'Critical',
          title: `Sharp revenue decline in FY ${current.financialYear} (${formatPercent(revenueChangePct)})`,
          description: `Normalized revenue dropped from ${formatCompactINR(revPrev)} (${previous.filingId}) to ${formatCompactINR(revCurr)} (${current.filingId}) ${spanLabel}.${extraHint}`,
          affectedFilings: [previous.filingId, current.filingId].filter(Boolean),
          actionTaken:
            'Preserved the exact reported figure and unit without automatic modification. Flagged for priority human verification.',
          recommendation: unitMismatchHint
            ? `Verify the reporting unit printed on the original FY ${current.financialYear} audited financial statement PDF (${current.filingId}) to confirm whether the unit should be lakhs or crores.`
            : `Review operational disclosures and auditor notes for FY ${current.financialYear} (${current.filingId}) to explain the revenue contraction.`,
          requiresHumanReview: true,
        });
      } else if (revenueChangePct <= ANOMALY_THRESHOLDS.revenueDropHighPct) {
        const anomaly = {
          id: `anom_rev_drop_${current.financialYear}`,
          type: 'revenue_decline',
          severity: 'High',
          financialYear: current.financialYear,
          previousFinancialYear: previous.financialYear,
          filingId: current.filingId,
          metric: 'revenue',
          previousValueInr: revPrev,
          currentValueInr: revCurr,
          changeInr: revenueChangeInr,
          changePct: revenueChangePct,
        };
        anomalies.push(anomaly);

        insights.push({
          id: anomaly.id,
          category: 'Financial',
          severity: 'High',
          title: `Significant revenue decline in FY ${current.financialYear} (${formatPercent(revenueChangePct)})`,
          description: `Normalized revenue declined from ${formatCompactINR(revPrev)} to ${formatCompactINR(revCurr)} ${spanLabel}.`,
          affectedFilings: [previous.filingId, current.filingId].filter(Boolean),
          actionTaken:
            'Recorded YoY change as reported without altering source values.',
          recommendation:
            'Check management commentary and industry conditions for this period.',
          requiresHumanReview: true,
        });
      } else if (revenueChangePct >= ANOMALY_THRESHOLDS.revenueSurgeCriticalPct) {
        const prevUnitHint =
          previous.normalized?.canonicalUnit === 'lakhs' &&
          ordered[i - 2]?.normalized?.canonicalUnit === 'crores';

        const anomaly = {
          id: `anom_rev_surge_${current.financialYear}`,
          type: 'revenue_extreme_surge',
          severity: 'Critical',
          financialYear: current.financialYear,
          previousFinancialYear: previous.financialYear,
          filingId: current.filingId,
          metric: 'revenue',
          previousValueInr: revPrev,
          currentValueInr: revCurr,
          changeInr: revenueChangeInr,
          changePct: revenueChangePct,
        };
        anomalies.push(anomaly);

        insights.push({
          id: anomaly.id,
          category: 'Financial',
          severity: 'Critical',
          title: `Extreme revenue surge in FY ${current.financialYear} (${formatPercent(revenueChangePct)})`,
          description: `Normalized revenue rose from ${formatCompactINR(revPrev)} (${previous.filingId}) to ${formatCompactINR(revCurr)} (${current.filingId}) ${spanLabel}.${prevUnitHint ? ` Note: this jump may be amplified if FY ${previous.financialYear} (${previous.filingId}) was affected by a reporting-unit discrepancy.` : ''}`,
          affectedFilings: [previous.filingId, current.filingId].filter(Boolean),
          actionTaken:
            'Retained both reported figures verbatim and flagged the variance for review.',
          recommendation: prevUnitHint
            ? `Verify the prior-year FY ${previous.financialYear} (${previous.filingId}) unit first before interpreting FY ${current.financialYear} growth.`
            : `Confirm whether the increase reflects genuine business expansion, acquisitions, or a reporting-unit inconsistency.`,
          requiresHumanReview: true,
        });
      } else if (revenueChangePct >= ANOMALY_THRESHOLDS.revenueSurgeHighPct) {
        const isPostIncorporation = i === 1;
        const anomaly = {
          id: `anom_rev_surge_${current.financialYear}`,
          type: 'revenue_rapid_growth',
          severity: isPostIncorporation ? 'Low' : 'Medium',
          financialYear: current.financialYear,
          previousFinancialYear: previous.financialYear,
          filingId: current.filingId,
          metric: 'revenue',
          previousValueInr: revPrev,
          currentValueInr: revCurr,
          changeInr: revenueChangeInr,
          changePct: revenueChangePct,
        };
        anomalies.push(anomaly);

        insights.push({
          id: anomaly.id,
          category: 'Financial',
          severity: anomaly.severity,
          title: `Rapid revenue increase in FY ${current.financialYear} (${formatPercent(revenueChangePct)})`,
          description: `Normalized revenue grew from ${formatCompactINR(revPrev)} (${previous.filingId}) to ${formatCompactINR(revCurr)} (${current.filingId}) ${spanLabel}.${isPostIncorporation ? ' Early-stage companies commonly show large percentage jumps comparing their first full operating year against a partial incorporation year.' : ''}`,
          affectedFilings: [previous.filingId, current.filingId].filter(Boolean),
          actionTaken:
            'Preserved reported figures and tagged the movement for analytical context.',
          recommendation: isPostIncorporation
            ? 'Note the incorporation date when comparing FY 2016-17 against FY 2017-18.'
            : 'Verify key operational drivers behind the expansion.',
          requiresHumanReview: !isPostIncorporation,
        });
      } else if (revenueChangePct >= ANOMALY_THRESHOLDS.revenueSurgeMediumPct) {
        const anomaly = {
          id: `anom_rev_surge_${current.financialYear}`,
          type: 'revenue_high_growth',
          severity: 'Low',
          financialYear: current.financialYear,
          previousFinancialYear: previous.financialYear,
          filingId: current.filingId,
          metric: 'revenue',
          previousValueInr: revPrev,
          currentValueInr: revCurr,
          changeInr: revenueChangeInr,
          changePct: revenueChangePct,
        };
        anomalies.push(anomaly);

        insights.push({
          id: anomaly.id,
          category: 'Financial',
          severity: 'Low',
          title: `Strong revenue growth in FY ${current.financialYear} (${formatPercent(revenueChangePct)})`,
          description: `Normalized revenue increased from ${formatCompactINR(revPrev)} (${previous.filingId}) to ${formatCompactINR(revCurr)} (${current.filingId}) ${spanLabel}.`,
          affectedFilings: [previous.filingId, current.filingId].filter(Boolean),
          actionTaken:
            'Preserved figures and documented the multi-year comparison span.',
          recommendation: isConsecutiveYear
            ? 'Review revenue drivers in the annual filing if needed.'
            : `Remember that FY ${current.financialYear} is compared across a ${yearGap}-year span because intervening filing(s) are missing.`,
          requiresHumanReview: false,
        });
      }
    }

    // 2. Profit movements (sign reversals and extreme swings)
    if (typeof profCurr === 'number' && typeof profPrev === 'number') {
      const swungToLoss = profPrev > 0 && profCurr < 0;
      const swungToProfit = profPrev < 0 && profCurr > 0;

      if (swungToLoss) {
        const anomaly = {
          id: `anom_profit_to_loss_${current.financialYear}`,
          type: 'profit_to_loss_swing',
          severity: 'High',
          financialYear: current.financialYear,
          previousFinancialYear: previous.financialYear,
          filingId: current.filingId,
          metric: 'profit',
          previousValueInr: profPrev,
          currentValueInr: profCurr,
          changeInr: profitChangeInr,
          changePct: profitChangePct,
        };
        anomalies.push(anomaly);

        insights.push({
          id: anomaly.id,
          category: 'Financial',
          severity: 'High',
          title: `Profit-to-loss reversal in FY ${current.financialYear}`,
          description: `Reported result swung from a profit of ${formatCompactINR(profPrev)} (${previous.filingId}) to a loss of ${formatCompactINR(profCurr)} (${current.filingId}) ${spanLabel} (${formatPercent(profitChangePct)}).`,
          affectedFilings: [previous.filingId, current.filingId].filter(Boolean),
          actionTaken:
            'Recorded the reported loss explicitly as a negative INR figure (distinct from missing data).',
          recommendation:
            'Check expense spikes, interest costs, or exceptional items in the FY 2019-20 accounts filing.',
          requiresHumanReview: true,
        });
      } else if (swungToProfit) {
        const anomaly = {
          id: `anom_loss_to_profit_${current.financialYear}`,
          type: 'loss_to_profit_swing',
          severity: 'Low',
          financialYear: current.financialYear,
          previousFinancialYear: previous.financialYear,
          filingId: current.filingId,
          metric: 'profit',
          previousValueInr: profPrev,
          currentValueInr: profCurr,
          changeInr: profitChangeInr,
          changePct: profitChangePct,
        };
        anomalies.push(anomaly);

        insights.push({
          id: anomaly.id,
          category: 'Financial',
          severity: 'Low',
          title: `Loss-to-profit turnaround in FY ${current.financialYear}`,
          description: `Reported result moved from a loss of ${formatCompactINR(profPrev)} (${previous.filingId}) to a profit of ${formatCompactINR(profCurr)} (${current.filingId}) ${spanLabel}.`,
          affectedFilings: [previous.filingId, current.filingId].filter(Boolean),
          actionTaken:
            'Preserved original profit/loss figures and flagged the sign reversal for narrative context.',
          recommendation: isConsecutiveYear
            ? 'Confirm whether operating margins improved sustainably.'
            : `Note the ${yearGap}-year comparison gap due to missing intervening financial filings.`,
          requiresHumanReview: false,
        });
      } else if (
        profitChangePct !== null &&
        profitChangePct <= ANOMALY_THRESHOLDS.profitDropCriticalPct
      ) {
        const anomaly = {
          id: `anom_profit_drop_${current.financialYear}`,
          type: 'profit_sharp_decline',
          severity: 'High',
          financialYear: current.financialYear,
          previousFinancialYear: previous.financialYear,
          filingId: current.filingId,
          metric: 'profit',
          previousValueInr: profPrev,
          currentValueInr: profCurr,
          changeInr: profitChangeInr,
          changePct: profitChangePct,
        };
        anomalies.push(anomaly);

        insights.push({
          id: anomaly.id,
          category: 'Financial',
          severity: 'High',
          title: `Sharp profit decline in FY ${current.financialYear} (${formatPercent(profitChangePct)})`,
          description: `Normalized profit dropped from ${formatCompactINR(profPrev)} (${previous.filingId}) to ${formatCompactINR(profCurr)} (${current.filingId}) ${spanLabel}.`,
          affectedFilings: [previous.filingId, current.filingId].filter(Boolean),
          actionTaken:
            'Retained reported figures untouched and linked with revenue anomaly checks.',
          recommendation:
            'Verify whether the decline mirrors the revenue drop or stems from a reporting-unit discrepancy.',
          requiresHumanReview: true,
        });
      } else if (
        profitChangePct !== null &&
        profitChangePct >= ANOMALY_THRESHOLDS.profitSwingCriticalPct
      ) {
        const anomaly = {
          id: `anom_profit_surge_${current.financialYear}`,
          type: 'profit_extreme_surge',
          severity: 'High',
          financialYear: current.financialYear,
          previousFinancialYear: previous.financialYear,
          filingId: current.filingId,
          metric: 'profit',
          previousValueInr: profPrev,
          currentValueInr: profCurr,
          changeInr: profitChangeInr,
          changePct: profitChangePct,
        };
        anomalies.push(anomaly);

        insights.push({
          id: anomaly.id,
          category: 'Financial',
          severity: 'High',
          title: `Extreme profit surge in FY ${current.financialYear} (${formatPercent(profitChangePct)})`,
          description: `Normalized profit increased from ${formatCompactINR(profPrev)} (${previous.filingId}) to ${formatCompactINR(profCurr)} (${current.filingId}) ${spanLabel}.`,
          affectedFilings: [previous.filingId, current.filingId].filter(Boolean),
          actionTaken:
            'Retained reported figures untouched and flagged the variance for review.',
          recommendation:
            'Cross-check against the prior year reporting unit and original audited P&L.',
          requiresHumanReview: true,
        });
      }
    }
  }

  return {
    yoySeries,
    anomalies,
    insights,
  };
}
