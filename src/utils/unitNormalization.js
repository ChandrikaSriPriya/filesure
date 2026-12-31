/**
 * Deterministic Indian financial unit normalization utilities.
 *
 * Conversion factors to INR:
 * - rupees: × 1
 * - lakhs:  × 100,000
 * - crores: × 10,000,000
 *
 * Always preserves original values and units separately from normalized INR
 * outputs. Never assumes missing values are zero or guesses unsupported units.
 */

export const UNIT_MULTIPLIERS = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
};

const UNIT_ALIASES = new Map([
  ['rupee', 'rupees'],
  ['rupees', 'rupees'],
  ['inr', 'rupees'],
  ['rs', 'rupees'],
  ['rs.', 'rupees'],
  ['lakh', 'lakhs'],
  ['lakhs', 'lakhs'],
  ['lac', 'lakhs'],
  ['lacs', 'lakhs'],
  ['crore', 'crores'],
  ['crores', 'crores'],
  ['cr', 'crores'],
  ['cr.', 'crores'],
]);

function roundToTwoDecimals(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Resolves a raw unit string to a canonical unit and INR multiplier.
 */
export function resolveUnitMultiplier(rawUnit) {
  if (typeof rawUnit !== 'string' || !rawUnit.trim()) {
    return {
      supported: false,
      reason: 'missing_unit',
      rawUnit: rawUnit ?? null,
      canonicalUnit: null,
      multiplier: null,
    };
  }

  const key = rawUnit.trim().toLowerCase();
  const canonicalUnit = UNIT_ALIASES.get(key) ?? null;

  if (!canonicalUnit) {
    return {
      supported: false,
      reason: 'unsupported_unit',
      rawUnit,
      canonicalUnit: null,
      multiplier: null,
    };
  }

  return {
    supported: true,
    reason: null,
    rawUnit,
    canonicalUnit,
    multiplier: UNIT_MULTIPLIERS[canonicalUnit],
  };
}

/**
 * Safely converts a single reported numeric value into INR without modifying
 * the original value. Missing or non-numeric values return null (never 0).
 */
export function normalizeAmountToINR(value, rawUnit) {
  if (value === null || value === undefined || value === '') {
    return {
      ok: false,
      reason: 'missing_value',
      originalValue: value ?? null,
      originalUnit: rawUnit ?? null,
      canonicalUnit: null,
      multiplier: null,
      inr: null,
    };
  }

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return {
      ok: false,
      reason: 'invalid_number',
      originalValue: value,
      originalUnit: rawUnit ?? null,
      canonicalUnit: null,
      multiplier: null,
      inr: null,
    };
  }

  const unitInfo = resolveUnitMultiplier(rawUnit);
  if (!unitInfo.supported) {
    return {
      ok: false,
      reason: unitInfo.reason,
      originalValue: value,
      originalUnit: rawUnit ?? null,
      canonicalUnit: null,
      multiplier: null,
      inr: null,
    };
  }

  return {
    ok: true,
    reason: null,
    originalValue: value,
    originalUnit: rawUnit,
    canonicalUnit: unitInfo.canonicalUnit,
    multiplier: unitInfo.multiplier,
    inr: roundToTwoDecimals(value * unitInfo.multiplier),
  };
}

/**
 * Returns a new financial filing record with original values preserved intact
 * alongside a separate `normalized` INR object.
 */
export function normalizeFinancialRecord(filing) {
  const unitInfo = resolveUnitMultiplier(filing?.originalUnit);
  const revenueResult = normalizeAmountToINR(
    filing?.revenue,
    filing?.originalUnit
  );
  const profitResult = normalizeAmountToINR(
    filing?.profitOrLoss,
    filing?.originalUnit
  );

  return {
    ...filing,
    // Explicitly preserved originals
    originalRevenue: filing?.revenue ?? null,
    originalProfit: filing?.profitOrLoss ?? null,
    originalUnit: filing?.originalUnit ?? null,
    // Normalized representation kept strictly separate
    normalized: {
      unitSupported: unitInfo.supported,
      unitReason: unitInfo.reason,
      canonicalUnit: unitInfo.canonicalUnit,
      multiplier: unitInfo.multiplier,
      revenueInr: revenueResult.inr,
      profitInr: profitResult.inr,
      revenueStatus: revenueResult.ok ? 'normalized' : revenueResult.reason,
      profitStatus: profitResult.ok ? 'normalized' : profitResult.reason,
      isReportedLoss:
        typeof profitResult.inr === 'number' ? profitResult.inr < 0 : null,
    },
  };
}

/**
 * Normalizes an entire list of financial filings non-destructively.
 */
export function normalizeFinancialFilings(financialFilings = []) {
  return financialFilings.map(normalizeFinancialRecord);
}
