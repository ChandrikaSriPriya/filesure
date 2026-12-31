/**
 * Pure financial formatting and safe calculation utilities.
 * Designed for Indian Rupee (INR) reporting (Lakhs / Crores).
 * All functions return null or fallback strings when input data is missing—
 * no placeholder numbers are ever fabricated.
 */

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function formatINR(value, fallback = '—') {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return INR_FORMATTER.format(value);
}

/**
 * Formats an absolute INR amount into readable Indian scale (Cr / L / K).
 */
export function formatCompactINR(value, fallback = '—') {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';

  if (abs >= 1e7) {
    return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  }
  if (abs >= 1e5) {
    return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  }
  if (abs >= 1e3) {
    return `${sign}₹${(abs / 1e3).toFixed(1)} K`;
  }
  return formatINR(value, fallback);
}

/**
 * Computes safe percentage change between two numeric values.
 */
export function calculateGrowthRate(current, previous) {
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

/**
 * Computes safe ratio (e.g., debt-to-equity, current ratio).
 */
export function calculateRatio(numerator, denominator) {
  if (
    typeof numerator !== 'number' ||
    typeof denominator !== 'number' ||
    !Number.isFinite(numerator) ||
    !Number.isFinite(denominator) ||
    denominator === 0
  ) {
    return null;
  }
  return numerator / denominator;
}

export function formatPercent(value, fallback = '—', decimals = 1) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return `${value.toFixed(decimals)}%`;
}
