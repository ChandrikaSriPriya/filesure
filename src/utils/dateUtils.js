/**
 * Date parsing and formatting utilities supporting multiple filing date formats
 * commonly found in Indian MCA / ROC records.
 *
 * Supported formats:
 * - ISO:           YYYY-MM-DD   (e.g., "2019-10-29")
 * - Indian slash:  DD/MM/YYYY   (e.g., "29/10/2019")
 * - Indian dash:   DD-MM-YYYY   (e.g., "29-10-2019")
 * - Indian dot:    DD.MM.YYYY   (e.g., "29.10.2019")
 *
 * Always preserves the original raw date string without mutating source records.
 */

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_SLASH_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const DMY_DASH_RE = /^(\d{2})-(\d{2})-(\d{4})$/;
const DMY_DOT_RE = /^(\d{2})\.(\d{2})\.(\d{4})$/;

const DISPLAY_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function buildValidatedDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(utcDate.getTime()) ||
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  const iso = [
    String(year).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-');

  return { date: utcDate, iso };
}

/**
 * Detects the format label of a raw filing date string.
 */
export function detectDateFormat(rawValue) {
  if (typeof rawValue !== 'string') return 'missing';
  const trimmed = rawValue.trim();
  if (!trimmed) return 'missing';

  if (ISO_DATE_RE.test(trimmed)) return 'YYYY-MM-DD';
  if (DMY_SLASH_RE.test(trimmed)) return 'DD/MM/YYYY';
  if (DMY_DASH_RE.test(trimmed)) return 'DD-MM-YYYY';
  if (DMY_DOT_RE.test(trimmed)) return 'DD.MM.YYYY';
  return 'unknown';
}

/**
 * Parses a raw filing date string into structured metadata.
 * Returns { valid, raw, format, iso, date } without throwing.
 */
export function parseFilingDate(rawValue) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    return {
      valid: false,
      raw: rawValue ?? null,
      format: 'missing',
      iso: null,
      date: null,
    };
  }

  const trimmed = rawValue.trim();
  let match;
  let parsed = null;
  let format = 'unknown';

  if ((match = ISO_DATE_RE.exec(trimmed))) {
    format = 'YYYY-MM-DD';
    parsed = buildValidatedDate(
      Number(match[1]),
      Number(match[2]),
      Number(match[3])
    );
  } else if ((match = DMY_SLASH_RE.exec(trimmed))) {
    format = 'DD/MM/YYYY';
    parsed = buildValidatedDate(
      Number(match[3]),
      Number(match[2]),
      Number(match[1])
    );
  } else if ((match = DMY_DASH_RE.exec(trimmed))) {
    format = 'DD-MM-YYYY';
    parsed = buildValidatedDate(
      Number(match[3]),
      Number(match[2]),
      Number(match[1])
    );
  } else if ((match = DMY_DOT_RE.exec(trimmed))) {
    format = 'DD.MM.YYYY';
    parsed = buildValidatedDate(
      Number(match[3]),
      Number(match[2]),
      Number(match[1])
    );
  } else {
    // Fallback check for other unambiguous JS-parseable strings (e.g., full ISO timestamp)
    const fallback = new Date(trimmed);
    if (!Number.isNaN(fallback.getTime())) {
      format = 'other';
      const iso = fallback.toISOString().slice(0, 10);
      parsed = { date: fallback, iso };
    }
  }

  return {
    valid: Boolean(parsed),
    raw: rawValue,
    format,
    iso: parsed?.iso ?? null,
    date: parsed?.date ?? null,
  };
}

/**
 * Formats a raw filing date string into a readable display string (e.g. "29 Oct 2019").
 * Falls back to the raw string if unrecognized, or the fallback string if missing.
 */
export function formatDisplayDate(rawValue, fallback = '—') {
  const parsed = parseFilingDate(rawValue);
  if (!parsed.valid) {
    return typeof rawValue === 'string' && rawValue.trim() ? rawValue : fallback;
  }
  return DISPLAY_DATE_FORMATTER.format(parsed.date);
}

/**
 * Compares two raw filing date strings chronologically (ascending).
 * Invalid or missing dates sort to the end.
 */
export function compareDateStrings(a, b) {
  const parsedA = parseFilingDate(a);
  const parsedB = parseFilingDate(b);

  if (!parsedA.valid && !parsedB.valid) return 0;
  if (!parsedA.valid) return 1;
  if (!parsedB.valid) return -1;

  return parsedA.date.getTime() - parsedB.date.getTime();
}
