/**
 * Pure Profit & Loss and Profit Margin analysis utilities.
 *
 * Rules:
 * - Preserves full INR precision internally.
 * - Guards against division by zero when computing margins.
 * - Clearly distinguishes reported losses from missing financial years.
 */

/**
 * Formula: Profit Margin (%) = (Profit / Revenue) * 100
 * Returns null if revenue is missing, non-finite, or zero (never returns Infinity/NaN).
 */
export function calculateProfitMargin(profitInr, revenueInr) {
  if (
    typeof profitInr !== 'number' ||
    typeof revenueInr !== 'number' ||
    !Number.isFinite(profitInr) ||
    !Number.isFinite(revenueInr) ||
    revenueInr === 0
  ) {
    return null;
  }

  return (profitInr / revenueInr) * 100;
}

/**
 * Analyzes reported profit and loss across primary analytical financial records.
 */
export function analyzeProfitAndLoss(
  analyticalFinancials = [],
  missingFinancialYears = []
) {
  const withValidProfit = analyticalFinancials.filter(
    (rec) =>
      typeof rec.normalized?.profitInr === 'number' &&
      Number.isFinite(rec.normalized.profitInr)
  );

  const annualBreakdown = analyticalFinancials.map((rec) => {
    const profitInr = rec.normalized?.profitInr ?? null;
    let status = 'missing';
    if (typeof profitInr === 'number' && Number.isFinite(profitInr)) {
      if (profitInr > 0) status = 'profit';
      else if (profitInr < 0) status = 'loss';
      else status = 'breakeven';
    }

    return {
      financialYear: rec.financialYear,
      filingId: rec.filingId,
      profitInr,
      originalProfit: rec.originalProfit,
      originalUnit: rec.originalUnit,
      isRevised: rec.isRevised,
      status,
    };
  });

  const profitableYears = annualBreakdown.filter((r) => r.status === 'profit');
  const lossMakingYears = annualBreakdown.filter((r) => r.status === 'loss');
  const breakevenYears = annualBreakdown.filter((r) => r.status === 'breakeven');

  const totalProfitInr =
    withValidProfit.length > 0
      ? withValidProfit.reduce((sum, r) => sum + r.normalized.profitInr, 0)
      : null;

  const averageProfitInr =
    totalProfitInr !== null && withValidProfit.length > 0
      ? totalProfitInr / withValidProfit.length
      : null;

  const sortedByProfit = [...withValidProfit].sort(
    (a, b) => b.normalized.profitInr - a.normalized.profitInr
  );

  const highest = sortedByProfit[0] ?? null;
  const lowest = sortedByProfit[sortedByProfit.length - 1] ?? null;

  return {
    annualBreakdown,
    totalProfitInr,
    averageProfitInr,
    reportedYearsCount: withValidProfit.length,
    missingYearsCount: missingFinancialYears.length,
    missingFinancialYears: [...missingFinancialYears],
    profitableYearsCount: profitableYears.length,
    lossMakingYearsCount: lossMakingYears.length,
    breakevenYearsCount: breakevenYears.length,
    profitableYears: profitableYears.map((y) => y.financialYear),
    lossMakingYears: lossMakingYears.map((y) => y.financialYear),
    highestProfitYear: highest
      ? {
          financialYear: highest.financialYear,
          filingId: highest.filingId,
          profitInr: highest.normalized.profitInr,
          originalProfit: highest.originalProfit,
          originalUnit: highest.originalUnit,
        }
      : null,
    lowestProfitYear: lowest
      ? {
          financialYear: lowest.financialYear,
          filingId: lowest.filingId,
          profitInr: lowest.normalized.profitInr,
          originalProfit: lowest.originalProfit,
          originalUnit: lowest.originalUnit,
          isLoss: lowest.normalized.profitInr < 0,
        }
      : null,
  };
}

/**
 * Computes annual, average, highest, lowest, and trend metrics for profit margin.
 */
export function analyzeProfitMargins(analyticalFinancials = []) {
  const annualMargins = analyticalFinancials.map((rec) => {
    const revenueInr = rec.normalized?.revenueInr ?? null;
    const profitInr = rec.normalized?.profitInr ?? null;
    const marginPct = calculateProfitMargin(profitInr, revenueInr);

    return {
      financialYear: rec.financialYear,
      filingId: rec.filingId,
      revenueInr,
      profitInr,
      marginPct,
      isPositive: typeof marginPct === 'number' ? marginPct > 0 : null,
      status:
        marginPct === null
          ? 'unavailable'
          : marginPct > 0
            ? 'positive'
            : marginPct < 0
              ? 'negative'
              : 'breakeven',
    };
  });

  const validMargins = annualMargins.filter(
    (row) => typeof row.marginPct === 'number' && Number.isFinite(row.marginPct)
  );

  const averageMarginPct =
    validMargins.length > 0
      ? validMargins.reduce((sum, row) => sum + row.marginPct, 0) /
        validMargins.length
      : null;

  const totalRevenueValid = validMargins.reduce((sum, r) => sum + r.revenueInr, 0);
  const totalProfitValid = validMargins.reduce((sum, r) => sum + r.profitInr, 0);
  const weightedMarginPct = calculateProfitMargin(
    totalProfitValid,
    totalRevenueValid
  );

  const sortedByMargin = [...validMargins].sort(
    (a, b) => b.marginPct - a.marginPct
  );
  const highest = sortedByMargin[0] ?? null;
  const lowest = sortedByMargin[sortedByMargin.length - 1] ?? null;

  // Deterministic profitability trend comparing latest vs earliest margin and recent stability
  let trend = {
    direction: 'insufficient_data',
    label: 'Insufficient data',
    rationale: 'At least two valid margin years are required to determine a trend.',
  };

  if (validMargins.length >= 2) {
    const first = validMargins[0];
    const last = validMargins[validMargins.length - 1];
    const recentSlice = validMargins.slice(-3);
    const recentAllPositive = recentSlice.every((r) => r.marginPct > 0);
    const spreadPctPoints = last.marginPct - first.marginPct;

    if (last.marginPct > first.marginPct && recentAllPositive) {
      trend = {
        direction: 'improving',
        label: 'Improving and consistently positive recently',
        spreadPercentagePoints: spreadPctPoints,
        rationale: `Margin improved from ${first.marginPct.toFixed(2)}% (${first.financialYear}) to ${last.marginPct.toFixed(2)}% (${last.financialYear}), with all ${recentSlice.length} most recent reported years positive.`,
      };
    } else if (last.marginPct > first.marginPct) {
      trend = {
        direction: 'recovering',
        label: 'Recovering',
        spreadPercentagePoints: spreadPctPoints,
        rationale: `Margin moved from ${first.marginPct.toFixed(2)}% (${first.financialYear}) to ${last.marginPct.toFixed(2)}% (${last.financialYear}).`,
      };
    } else {
      trend = {
        direction: 'contracting',
        label: 'Contracting',
        spreadPercentagePoints: spreadPctPoints,
        rationale: `Margin shifted from ${first.marginPct.toFixed(2)}% (${first.financialYear}) to ${last.marginPct.toFixed(2)}% (${last.financialYear}).`,
      };
    }
  }

  return {
    annualMargins,
    averageMarginPct,
    weightedMarginPct,
    highestMarginYear: highest
      ? {
          financialYear: highest.financialYear,
          filingId: highest.filingId,
          marginPct: highest.marginPct,
          profitInr: highest.profitInr,
          revenueInr: highest.revenueInr,
        }
      : null,
    lowestMarginYear: lowest
      ? {
          financialYear: lowest.financialYear,
          filingId: lowest.filingId,
          marginPct: lowest.marginPct,
          profitInr: lowest.profitInr,
          revenueInr: lowest.revenueInr,
        }
      : null,
    trend,
  };
}
