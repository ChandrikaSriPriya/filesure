/**
 * dataProcessor.js
 * Reusable data processing, normalization, and validation engine for Company Story.
 *
 * Design guarantees:
 * - Never mutates the original input JSON or records.
 * - Preserves original filing IDs, dates, units, and raw values for auditability.
 * - Never invents missing financial figures (missing FYs remain null / unavailable).
 * - Never silently discards invalid, suspicious, or duplicate records.
 * - Distinguishes confirmed `data_issue` items from `financial_observation` items.
 */

/* ==========================================================================
   Constants & Formatters
   ========================================================================== */
export const UNIT_MULTIPLIERS = Object.freeze({
  rupee: 1,
  rupees: 1,
  inr: 1,
  rs: 1,
  lakh: 100_000,
  lakhs: 100_000,
  lac: 100_000,
  lacs: 100_000,
  crore: 10_000_000,
  crores: 10_000_000,
  cr: 10_000_000,
});

export const ANOMALY_THRESHOLDS = Object.freeze({
  significantRevenueDeclinePct: -20, // <= -20%
  unusualRevenueGrowthPct: 100, // >= +100%
  suspectedUnitShiftMinRatio: 50, // sudden ~100x swing between adjacent periods
});

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const LONG_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const REVISED_NOTE_PATTERN = /\b(revised|restated|restatement|amended|correction)\b/i;

/* ==========================================================================
   Pure Formatting & Utility Helpers
   ========================================================================== */
export function formatCurrency(amount, currency = "INR") {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return null;
  if (currency === "INR") return INR_FORMATTER.format(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(isoDate, style = "long") {
  const normalized = normalizeDate(isoDate);
  if (!normalized.valid) return null;
  const parsed = new Date(`${normalized.normalized}T00:00:00Z`);
  return style === "short"
    ? SHORT_DATE_FORMATTER.format(parsed)
    : LONG_DATE_FORMATTER.format(parsed);
}

export function computeCompanyAge(isoDate) {
  const normalized = normalizeDate(isoDate);
  if (!normalized.valid) return null;
  const start = new Date(`${normalized.normalized}T00:00:00`);
  const now = new Date();
  let years = now.getFullYear() - start.getFullYear();
  const beforeAnniversary =
    now.getMonth() < start.getMonth() ||
    (now.getMonth() === start.getMonth() && now.getDate() < start.getDate());
  if (beforeAnniversary) years -= 1;
  if (years < 0) return null;
  if (years === 0) return "Incorporated this year";
  return years === 1 ? "1 year operating history" : `${years} years since incorporation`;
}

export function buildMonogram(name) {
  if (!name || typeof name !== "string") return "CS";
  const skipWords = new Set(["private", "limited", "pvt", "ltd", "llp", "the", "and", "of"]);
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => !skipWords.has(w.toLowerCase()));
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function roundToTwo(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function deepClone(value) {
  if (value === null || typeof value !== "object") return value;
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function daysBetweenIso(startIso, endIso) {
  const start = Date.parse(`${startIso}T00:00:00Z`);
  const end = Date.parse(`${endIso}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return Math.round((end - start) / 86_400_000);
}

/* ==========================================================================
   1. Date Normalization (YYYY-MM-DD and DD/MM/YYYY)
   ========================================================================== */
function isRealCalendarDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1800 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function pad2(num) {
  return String(num).padStart(2, "0");
}

/**
 * Normalizes YYYY-MM-DD or DD/MM/YYYY date strings into ISO YYYY-MM-DD.
 * Invalid or missing values are reported cleanly and never thrown.
 */
export function normalizeDate(rawDate) {
  if (rawDate === null || rawDate === undefined || rawDate === "") {
    return {
      valid: false,
      normalized: null,
      original: rawDate ?? null,
      formatDetected: null,
      wasConverted: false,
      issue: "missing_date",
    };
  }

  if (typeof rawDate !== "string") {
    return {
      valid: false,
      normalized: null,
      original: rawDate,
      formatDetected: null,
      wasConverted: false,
      issue: "non_string_date",
    };
  }

  const trimmed = rawDate.trim();

  // YYYY-MM-DD (also accepts ISO timestamp prefix)
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isRealCalendarDate(year, month, day)) {
      return {
        valid: false,
        normalized: null,
        original: rawDate,
        formatDetected: "YYYY-MM-DD",
        wasConverted: false,
        issue: "invalid_calendar_date",
      };
    }
    const normalized = `${year}-${pad2(month)}-${pad2(day)}`;
    return {
      valid: true,
      normalized,
      original: rawDate,
      formatDetected: "YYYY-MM-DD",
      wasConverted: trimmed !== normalized,
      issue: null,
    };
  }

  // DD/MM/YYYY
  const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (!isRealCalendarDate(year, month, day)) {
      return {
        valid: false,
        normalized: null,
        original: rawDate,
        formatDetected: "DD/MM/YYYY",
        wasConverted: false,
        issue: "invalid_calendar_date",
      };
    }
    return {
      valid: true,
      normalized: `${year}-${pad2(month)}-${pad2(day)}`,
      original: rawDate,
      formatDetected: "DD/MM/YYYY",
      wasConverted: true,
      issue: null,
    };
  }

  return {
    valid: false,
    normalized: null,
    original: rawDate,
    formatDetected: "unknown",
    wasConverted: false,
    issue: "unsupported_date_format",
  };
}

/* ==========================================================================
   2. Financial Unit Normalization (Rupees, Lakhs, Crores -> INR)
   ========================================================================== */
export function normalizeAmountToInr(value, unit = "rupees") {
  if (value === null || value === undefined || value === "") {
    return {
      valid: false,
      valueInr: null,
      originalValue: value ?? null,
      originalUnit: unit ?? null,
      normalizedUnit: "INR",
      multiplier: null,
      wasConverted: false,
      issue: "missing_amount",
    };
  }

  const numericValue = typeof value === "number" ? value : Number(String(value).replaceAll(",", "").trim());
  if (!Number.isFinite(numericValue)) {
    return {
      valid: false,
      valueInr: null,
      originalValue: value,
      originalUnit: unit ?? null,
      normalizedUnit: "INR",
      multiplier: null,
      wasConverted: false,
      issue: "invalid_amount",
    };
  }

  const unitKey = String(unit ?? "rupees").trim().toLowerCase();
  const multiplier = UNIT_MULTIPLIERS[unitKey];
  if (!multiplier) {
    return {
      valid: false,
      valueInr: null,
      originalValue: numericValue,
      originalUnit: unit,
      normalizedUnit: "INR",
      multiplier: null,
      wasConverted: false,
      issue: `unsupported_unit:${unit}`,
    };
  }

  const valueInr = roundToTwo(numericValue * multiplier);
  return {
    valid: true,
    valueInr,
    originalValue: numericValue,
    originalUnit: unitKey,
    normalizedUnit: "INR",
    multiplier,
    wasConverted: multiplier !== 1,
    issue: null,
  };
}

/* ==========================================================================
   3. Financial Year Helpers & Missing Year Detection
   ========================================================================== */
export function parseFiscalYear(fy) {
  if (typeof fy !== "string") return null;
  const match = /^(\d{4})-(\d{2})$/.exec(fy.trim());
  if (!match) return null;
  const startYear = Number(match[1]);
  const endShort = Number(match[2]);
  if ((startYear + 1) % 100 !== endShort) return null;
  return startYear;
}

export function formatFiscalYear(startYear) {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/**
 * Finds missing financial years strictly between earliest and latest reported FYs.
 */
export function findMissingFiscalYears(fiscalYears) {
  const startYears = [
    ...new Set(fiscalYears.map(parseFiscalYear).filter((year) => year !== null)),
  ].sort((a, b) => a - b);

  if (startYears.length < 2) return [];

  const minYear = startYears[0];
  const maxYear = startYears[startYears.length - 1];
  const present = new Set(startYears);
  const missing = [];

  for (let year = minYear; year <= maxYear; year += 1) {
    if (!present.has(year)) {
      missing.push(formatFiscalYear(year));
    }
  }
  return missing;
}

/* ==========================================================================
   4. Record Normalization
   ========================================================================== */
export function isRevisedFiling(rawRecord) {
  if (!rawRecord || typeof rawRecord !== "object") return false;
  if (rawRecord.revised === true || rawRecord.is_revised === true) return true;
  if (typeof rawRecord.note === "string" && REVISED_NOTE_PATTERN.test(rawRecord.note)) {
    return true;
  }
  if (typeof rawRecord.form === "string" && REVISED_NOTE_PATTERN.test(rawRecord.form)) {
    return true;
  }
  return false;
}

function normalizeSingleFiling(raw, originalIndex, normalizationActions) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      originalIndex,
      id: null,
      form: null,
      formKey: "",
      filedDate: null,
      dateInfo: {
        valid: false,
        normalized: null,
        original: raw,
        formatDetected: null,
        wasConverted: false,
        issue: "malformed_record",
      },
      financialYear: null,
      financialYearValid: false,
      unit: null,
      revenueInr: null,
      profitInr: null,
      capitalInr: null,
      raisedInr: null,
      loanAmountInr: null,
      lender: null,
      directors: [],
      directorName: null,
      shareholders: null,
      shares: null,
      note: null,
      isRevised: false,
      validationIssues: ["malformed_record"],
      isValid: false,
      original: deepClone(raw),
    };
  }

  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : null;
  const form = typeof raw.form === "string" && raw.form.trim() ? raw.form.trim() : null;
  const formKey = (form || "").toLowerCase();
  const validationIssues = [];

  if (!id) validationIssues.push("missing_filing_id");
  if (!form) validationIssues.push("missing_form_type");

  // Date normalization
  const dateInfo = normalizeDate(raw.filed);
  if (!dateInfo.valid) {
    validationIssues.push(`date:${dateInfo.issue}`);
  } else if (dateInfo.wasConverted) {
    normalizationActions.push({
      type: "date_normalized",
      filingId: id,
      field: "filed",
      from: dateInfo.original,
      to: dateInfo.normalized,
      detail: `Converted ${dateInfo.formatDetected} date "${dateInfo.original}" to ISO "${dateInfo.normalized}".`,
    });
  }

  // Financial year check
  const financialYear =
    typeof raw.financial_year === "string" && raw.financial_year.trim()
      ? raw.financial_year.trim()
      : null;
  const financialYearValid = financialYear === null ? true : parseFiscalYear(financialYear) !== null;
  if (financialYear && !financialYearValid) {
    validationIssues.push("invalid_financial_year");
  }

  // Financial unit normalization (for Accounts or records providing revenue/profit)
  let revenueInr = null;
  let profitInr = null;
  const rawUnit = raw.unit ?? null;
  const isAccounts = formKey === "accounts";

  if (isAccounts || raw.revenue !== undefined) {
    const revNorm = normalizeAmountToInr(raw.revenue, rawUnit ?? "rupees");
    if (revNorm.valid) {
      revenueInr = revNorm.valueInr;
      if (revNorm.wasConverted) {
        normalizationActions.push({
          type: "unit_normalized",
          filingId: id,
          field: "revenue",
          from: `${revNorm.originalValue} ${revNorm.originalUnit}`,
          to: revenueInr,
          detail: `Converted revenue ${revNorm.originalValue} ${revNorm.originalUnit} to ${formatCurrency(revenueInr)}.`,
        });
      }
    } else if (isAccounts || raw.revenue !== undefined) {
      validationIssues.push(`revenue:${revNorm.issue}`);
    }
  }

  if (isAccounts || raw.profit !== undefined) {
    const profNorm = normalizeAmountToInr(raw.profit, rawUnit ?? "rupees");
    if (profNorm.valid) {
      profitInr = profNorm.valueInr;
      if (profNorm.wasConverted) {
        normalizationActions.push({
          type: "unit_normalized",
          filingId: id,
          field: "profit",
          from: `${profNorm.originalValue} ${profNorm.originalUnit}`,
          to: profitInr,
          detail: `Converted profit ${profNorm.originalValue} ${profNorm.originalUnit} to ${formatCurrency(profitInr)}.`,
        });
      }
    } else if (isAccounts || raw.profit !== undefined) {
      validationIssues.push(`profit:${profNorm.issue}`);
    }
  }

  // Capital / share allotment / loan INR fields
  const capitalInr =
    raw.capital_inr !== undefined ? normalizeAmountToInr(raw.capital_inr, "rupees").valueInr : null;
  const raisedInr =
    raw.raised_inr !== undefined ? normalizeAmountToInr(raw.raised_inr, "rupees").valueInr : null;
  const loanAmountInr =
    raw.amount_inr !== undefined ? normalizeAmountToInr(raw.amount_inr, "rupees").valueInr : null;

  const directors = Array.isArray(raw.directors)
    ? raw.directors.filter((d) => typeof d === "string" && d.trim())
    : [];
  const directorName = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : null;
  const lender = typeof raw.lender === "string" && raw.lender.trim() ? raw.lender.trim() : null;
  const note = typeof raw.note === "string" && raw.note.trim() ? raw.note.trim() : null;
  const revised = isRevisedFiling(raw);

  return {
    originalIndex,
    id,
    form,
    formKey,
    filedDate: dateInfo.normalized,
    dateInfo,
    financialYear,
    financialYearValid,
    unit: rawUnit ? String(rawUnit).trim().toLowerCase() : null,
    revenueInr,
    profitInr,
    capitalInr,
    raisedInr,
    loanAmountInr,
    lender,
    directors,
    directorName,
    shareholders: typeof raw.shareholders === "number" ? raw.shareholders : null,
    shares: typeof raw.shares === "number" ? raw.shares : null,
    note,
    isRevised: revised,
    validationIssues,
    isValid: validationIssues.length === 0,
    original: deepClone(raw),
  };
}

/* ==========================================================================
   5. Duplicate Detection
   ========================================================================== */
function buildCanonicalFingerprint(record) {
  return JSON.stringify({
    formKey: record.formKey,
    filedDate: record.filedDate,
    financialYear: record.financialYear,
    revenueInr: record.revenueInr,
    profitInr: record.profitInr,
    capitalInr: record.capitalInr,
    raisedInr: record.raisedInr,
    loanAmountInr: record.loanAmountInr,
    lender: record.lender ? record.lender.toLowerCase() : null,
    directors: record.directors.slice().sort(),
    directorName: record.directorName,
    shareholders: record.shareholders,
    shares: record.shares,
    note: record.note,
  });
}

export function detectDuplicates(normalizedRecords) {
  const seenById = new Map();
  const seenByFingerprint = new Map();
  const uniqueRecords = [];
  const excludedDuplicates = [];

  for (const record of normalizedRecords) {
    const fingerprint = buildCanonicalFingerprint(record);
    const idMatch = record.id ? seenById.get(record.id) : undefined;
    const fpMatch = seenByFingerprint.get(fingerprint);

    if (idMatch && fpMatch) {
      excludedDuplicates.push({
        filingId: record.id,
        duplicateType: "exact_duplicate_and_id",
        originalIndex: record.originalIndex,
        keptOriginalIndex: idMatch.originalIndex,
        keptFilingId: idMatch.id,
        reason: `Exact duplicate of filing ${idMatch.id} (index ${idMatch.originalIndex}): same ID and identical normalized values.`,
        rawDate: record.dateInfo.original,
        keptRawDate: idMatch.dateInfo.original,
        normalizedDate: record.filedDate,
        financialYear: record.financialYear,
        record: deepClone(record.original),
      });
      continue;
    }

    if (idMatch) {
      excludedDuplicates.push({
        filingId: record.id,
        duplicateType: "duplicate_id",
        originalIndex: record.originalIndex,
        keptOriginalIndex: idMatch.originalIndex,
        keptFilingId: idMatch.id,
        reason: `Duplicate filing ID ${record.id} (first seen at index ${idMatch.originalIndex}) with differing field values.`,
        rawDate: record.dateInfo.original,
        keptRawDate: idMatch.dateInfo.original,
        normalizedDate: record.filedDate,
        financialYear: record.financialYear,
        record: deepClone(record.original),
      });
      continue;
    }

    if (fpMatch) {
      excludedDuplicates.push({
        filingId: record.id,
        duplicateType: "exact_duplicate_content",
        originalIndex: record.originalIndex,
        keptOriginalIndex: fpMatch.originalIndex,
        keptFilingId: fpMatch.id,
        reason: `Exact duplicate content matching filing ${fpMatch.id} (index ${fpMatch.originalIndex}) under a different filing ID.`,
        rawDate: record.dateInfo.original,
        keptRawDate: fpMatch.dateInfo.original,
        normalizedDate: record.filedDate,
        financialYear: record.financialYear,
        record: deepClone(record.original),
      });
      continue;
    }

    if (record.id) seenById.set(record.id, record);
    seenByFingerprint.set(fingerprint, record);
    uniqueRecords.push(record);
  }

  return { uniqueRecords, excludedDuplicates };
}

/* ==========================================================================
   6. Revised Filing Handling & Yearly Financials
   ========================================================================== */
export function resolveFinancialFilings(uniqueRecords) {
  const accountsByYear = new Map();
  const shareholderByYear = new Map();

  for (const record of uniqueRecords) {
    if (record.formKey === "annual return" && record.financialYear && record.shareholders !== null) {
      shareholderByYear.set(record.financialYear, record.shareholders);
    }

    if (record.formKey === "accounts" && record.financialYear && record.financialYearValid) {
      const list = accountsByYear.get(record.financialYear) || [];
      list.push(record);
      accountsByYear.set(record.financialYear, list);
    }
  }

  const reportedYears = [...accountsByYear.keys()].sort(
    (a, b) => (parseFiscalYear(a) ?? 0) - (parseFiscalYear(b) ?? 0)
  );
  const missingFinancialYears = findMissingFiscalYears(reportedYears);
  const originalAndRevisedRecords = [];
  const selectedByYear = new Map();

  for (const fy of reportedYears) {
    const candidates = accountsByYear.get(fy).slice();
    const revisedCandidates = candidates.filter((c) => c.isRevised);
    const originalCandidates = candidates.filter((c) => !c.isRevised);

    let selected;
    if (revisedCandidates.length > 0) {
      selected = revisedCandidates
        .slice()
        .sort((a, b) => (b.filedDate || "").localeCompare(a.filedDate || ""))[0];
    } else {
      selected = candidates
        .slice()
        .sort((a, b) => (b.filedDate || "").localeCompare(a.filedDate || ""))[0];
    }

    selectedByYear.set(fy, selected);

    if (candidates.length > 1 || revisedCandidates.length > 0) {
      const original = originalCandidates[0] || candidates.find((c) => c.id !== selected.id) || null;
      const revenueDeltaInr =
        original && original.revenueInr !== null && selected.revenueInr !== null
          ? roundToTwo(selected.revenueInr - original.revenueInr)
          : null;
      const profitDeltaInr =
        original && original.profitInr !== null && selected.profitInr !== null
          ? roundToTwo(selected.profitInr - original.profitInr)
          : null;

      originalAndRevisedRecords.push({
        financialYear: fy,
        hasRevision: revisedCandidates.length > 0,
        selectedFilingId: selected.id,
        selected: {
          id: selected.id,
          filedDate: selected.filedDate,
          isRevised: selected.isRevised,
          note: selected.note,
          unit: selected.unit,
          revenueInr: selected.revenueInr,
          profitInr: selected.profitInr,
          original: deepClone(selected.original),
        },
        original: original
          ? {
              id: original.id,
              filedDate: original.filedDate,
              unit: original.unit,
              revenueInr: original.revenueInr,
              profitInr: original.profitInr,
              original: deepClone(original.original),
            }
          : null,
        superseded: candidates
          .filter((c) => c.originalIndex !== selected.originalIndex)
          .map((c) => ({
            id: c.id,
            filedDate: c.filedDate,
            isRevised: c.isRevised,
            unit: c.unit,
            revenueInr: c.revenueInr,
            profitInr: c.profitInr,
            original: deepClone(c.original),
          })),
        deltas:
          original && revenueDeltaInr !== null
            ? {
                revenueDeltaInr,
                revenueDeltaPct:
                  original.revenueInr !== 0
                    ? roundToTwo((revenueDeltaInr / Math.abs(original.revenueInr)) * 100)
                    : null,
                profitDeltaInr,
                profitDeltaPct:
                  original.profitInr !== 0
                    ? roundToTwo((profitDeltaInr / Math.abs(original.profitInr)) * 100)
                    : null,
              }
            : null,
      });
    }
  }

  // Build complete chronological FY span including missing years marked unavailable
  const yearlyFinancialRecords = [];
  if (reportedYears.length > 0) {
    const startYear = parseFiscalYear(reportedYears[0]);
    const endYear = parseFiscalYear(reportedYears[reportedYears.length - 1]);

    let previousAvailable = null;
    let gapSincePrevious = false;

    for (let yr = startYear; yr <= endYear; yr += 1) {
      const fy = formatFiscalYear(yr);
      const selected = selectedByYear.get(fy);

      if (!selected) {
        yearlyFinancialRecords.push({
          fiscalYear: fy,
          available: false,
          status: "missing",
          filingId: null,
          filedDate: null,
          isRevised: false,
          sourceUnit: null,
          revenueInr: null,
          profitInr: null,
          netMarginPct: null,
          revenueGrowthPct: null,
          comparedToFiscalYear: null,
          comparedAcrossMissingGap: false,
          shareholders: shareholderByYear.get(fy) ?? null,
          note: "Missing financial year filing — revenue and profit marked unavailable (not zero).",
        });
        gapSincePrevious = true;
        continue;
      }

      const revenueGrowthPct =
        previousAvailable &&
        previousAvailable.revenueInr !== null &&
        previousAvailable.revenueInr > 0 &&
        selected.revenueInr !== null
          ? roundToTwo(((selected.revenueInr - previousAvailable.revenueInr) / previousAvailable.revenueInr) * 100)
          : null;

      const netMarginPct =
        selected.revenueInr !== null && selected.revenueInr > 0 && selected.profitInr !== null
          ? roundToTwo((selected.profitInr / selected.revenueInr) * 100)
          : null;

      const entry = {
        fiscalYear: fy,
        available: true,
        status: selected.isRevised ? "revised" : "reported",
        filingId: selected.id,
        filedDate: selected.filedDate,
        isRevised: selected.isRevised,
        sourceUnit: selected.unit,
        revenueInr: selected.revenueInr,
        profitInr: selected.profitInr,
        netMarginPct,
        revenueGrowthPct,
        comparedToFiscalYear: previousAvailable ? previousAvailable.fiscalYear : null,
        comparedAcrossMissingGap: Boolean(previousAvailable && gapSincePrevious),
        shareholders: shareholderByYear.get(fy) ?? null,
        note: selected.note,
      };

      yearlyFinancialRecords.push(entry);
      previousAvailable = entry;
      gapSincePrevious = false;
    }
  }

  return {
    reportedYears,
    missingFinancialYears,
    yearlyFinancialRecords,
    originalAndRevisedRecords,
  };
}

/* ==========================================================================
   7. Loan Validation
   ========================================================================== */
export function validateLoans(uniqueRecords) {
  const registrations = uniqueRecords.filter((r) => r.formKey === "loan registered");
  const repayments = uniqueRecords.filter((r) => r.formKey === "loan repaid");
  const pairs = [];
  const inconsistencies = [];
  const matchedRegistrationIds = new Set();

  for (const repayment of repayments) {
    const lenderKey = (repayment.lender || "").toLowerCase();
    const match = registrations.find(
      (reg) =>
        (reg.lender || "").toLowerCase() === lenderKey &&
        (repayment.loanAmountInr === null ||
          reg.loanAmountInr === null ||
          reg.loanAmountInr === repayment.loanAmountInr)
    );

    if (!match) {
      pairs.push({
        lender: repayment.lender,
        amountInr: repayment.loanAmountInr,
        registrationFilingId: null,
        registrationDate: null,
        repaymentFilingId: repayment.id,
        repaymentDate: repayment.filedDate,
        chronologyValid: false,
        issue: "repayment_without_registration",
        daysDifference: null,
      });
      inconsistencies.push({
        type: "loan_repayment_without_registration",
        repaymentFilingId: repayment.id,
        repaymentDate: repayment.filedDate,
        lender: repayment.lender,
        amountInr: repayment.loanAmountInr,
        reason: `Loan repayment ${repayment.id} (${repayment.filedDate}) has no matching loan registration record.`,
      });
      continue;
    }

    matchedRegistrationIds.add(match.id);
    const diffDays =
      match.filedDate && repayment.filedDate
        ? daysBetweenIso(match.filedDate, repayment.filedDate)
        : null;
    const isBeforeRegistration = diffDays !== null && diffDays < 0;

    pairs.push({
      lender: repayment.lender || match.lender,
      amountInr: repayment.loanAmountInr ?? match.loanAmountInr,
      registrationFilingId: match.id,
      registrationDate: match.filedDate,
      repaymentFilingId: repayment.id,
      repaymentDate: repayment.filedDate,
      chronologyValid: !isBeforeRegistration,
      issue: isBeforeRegistration ? "repayment_before_registration" : null,
      daysDifference: diffDays,
    });

    if (isBeforeRegistration) {
      inconsistencies.push({
        type: "loan_repayment_before_registration",
        registrationFilingId: match.id,
        registrationDate: match.filedDate,
        repaymentFilingId: repayment.id,
        repaymentDate: repayment.filedDate,
        lender: repayment.lender || match.lender,
        amountInr: repayment.loanAmountInr ?? match.loanAmountInr,
        daysBeforeRegistration: Math.abs(diffDays),
        reason: `Loan repayment ${repayment.id} (${repayment.filedDate}) appears ${Math.abs(diffDays)} days before registration ${match.id} (${match.filedDate}).`,
      });
    }
  }

  return {
    registrationsCount: registrations.length,
    repaymentsCount: repayments.length,
    pairs,
    inconsistencies,
    unrepaidRegistrations: registrations
      .filter((r) => !matchedRegistrationIds.has(r.id))
      .map((r) => ({ id: r.id, filedDate: r.filedDate, lender: r.lender, amountInr: r.loanAmountInr })),
  };
}

/* ==========================================================================
   8. Director Changes History
   ========================================================================== */
export function extractDirectorChanges(uniqueRecords) {
  const events = [];

  for (const record of uniqueRecords) {
    if (record.formKey === "incorporation" && record.directors.length > 0) {
      for (const name of record.directors) {
        events.push({
          filingId: record.id,
          date: record.filedDate,
          action: "appointed_at_incorporation",
          directorName: name,
          sourceForm: record.form,
        });
      }
    } else if (record.formKey === "director joined" && record.directorName) {
      events.push({
        filingId: record.id,
        date: record.filedDate,
        action: "joined",
        directorName: record.directorName,
        sourceForm: record.form,
      });
    } else if (record.formKey === "director left" && record.directorName) {
      events.push({
        filingId: record.id,
        date: record.filedDate,
        action: "left",
        directorName: record.directorName,
        sourceForm: record.form,
      });
    }
  }

  // Chronological order (departures before same-day appointments for clean transition tracking)
  const actionOrder = { appointed_at_incorporation: 0, left: 1, joined: 2 };
  events.sort((a, b) => {
    const dateCompare = (a.date || "9999-99-99").localeCompare(b.date || "9999-99-99");
    if (dateCompare !== 0) return dateCompare;
    return (actionOrder[a.action] ?? 9) - (actionOrder[b.action] ?? 9);
  });

  const activeSet = new Set();
  for (const evt of events) {
    if (evt.action === "appointed_at_incorporation" || evt.action === "joined") {
      activeSet.add(evt.directorName);
    } else if (evt.action === "left") {
      activeSet.delete(evt.directorName);
    }
  }

  return {
    history: events,
    currentDirectors: [...activeSet],
  };
}

/* ==========================================================================
   9. Anomaly & Observation Detection
   ========================================================================== */
function detectAnomalies({
  normalizedFilings,
  excludedDuplicates,
  missingFinancialYears,
  yearlyFinancialRecords,
  originalAndRevisedRecords,
  loanValidation,
}) {
  const anomalies = [];

  // Confirmed Data Issues: invalid/missing fields
  for (const filing of normalizedFilings) {
    if (!filing.isValid) {
      anomalies.push({
        id: `data-invalid-${filing.originalIndex}`,
        type: "invalid_record",
        classification: "data_issue",
        severity: "danger",
        filingId: filing.id,
        financialYear: filing.financialYear,
        title: `Invalid or incomplete record (${filing.id || `index ${filing.originalIndex}`})`,
        description: `Validation issues detected: ${filing.validationIssues.join(", ")}. Record preserved for audit.`,
        issues: filing.validationIssues,
      });
    }
  }

  // Confirmed Data Issues: duplicate records
  for (const dup of excludedDuplicates) {
    anomalies.push({
      id: `data-duplicate-${dup.originalIndex}`,
      type: "duplicate_filing",
      classification: "data_issue",
      severity: "warning",
      filingId: dup.filingId,
      financialYear: dup.financialYear,
      title: `Duplicate filing excluded (${dup.filingId || "unknown"})`,
      description: dup.reason,
      duplicateType: dup.duplicateType,
    });
  }

  // Confirmed Data Issues: missing financial years
  for (const missingFy of missingFinancialYears) {
    anomalies.push({
      id: `data-missing-fy-${missingFy}`,
      type: "missing_financial_year",
      classification: "data_issue",
      severity: "warning",
      filingId: null,
      financialYear: missingFy,
      title: `Missing financial year (${missingFy})`,
      description: `No accounts filing found for FY ${missingFy}. Marked unavailable rather than assumed zero.`,
    });
  }

  // Confirmed Data Issues: loan chronology
  for (const loanIssue of loanValidation.inconsistencies) {
    anomalies.push({
      id: `data-loan-${loanIssue.repaymentFilingId}`,
      type: loanIssue.type,
      classification: "data_issue",
      severity: "danger",
      filingId: loanIssue.repaymentFilingId,
      relatedFilingId: loanIssue.registrationFilingId || null,
      financialYear: null,
      title:
        loanIssue.type === "loan_repayment_before_registration"
          ? `Loan repayment before registration (${loanIssue.repaymentFilingId})`
          : `Unmatched loan repayment (${loanIssue.repaymentFilingId})`,
      description: loanIssue.reason,
      daysDifference: loanIssue.daysBeforeRegistration ?? null,
    });
  }

  // Financial Observations: revised statements
  for (const rev of originalAndRevisedRecords.filter((item) => item.hasRevision)) {
    const revDelta = rev.deltas?.revenueDeltaInr;
    const profDelta = rev.deltas?.profitDeltaInr;
    anomalies.push({
      id: `obs-revised-${rev.financialYear}`,
      type: "revised_statement",
      classification: "financial_observation",
      severity: "info",
      filingId: rev.selectedFilingId,
      relatedFilingId: rev.original?.id || null,
      financialYear: rev.financialYear,
      title: `Revised accounts selected for FY ${rev.financialYear}`,
      description: rev.original
        ? `Filing ${rev.selectedFilingId} supersedes ${rev.original.id} (Revenue Δ ${formatCurrency(revDelta)}, Profit Δ ${formatCurrency(profDelta)}). Original preserved for comparison.`
        : `Revised filing ${rev.selectedFilingId} selected for FY ${rev.financialYear}.`,
    });
  }

  // Financial Observations: negative profit, significant decline, unusual growth, suspected unit shift
  let prevAvailable = null;
  for (const row of yearlyFinancialRecords) {
    if (!row.available) continue;

    if (row.profitInr !== null && row.profitInr < 0) {
      anomalies.push({
        id: `obs-loss-${row.fiscalYear}`,
        type: "negative_profit",
        classification: "financial_observation",
        severity: "danger",
        filingId: row.filingId,
        financialYear: row.fiscalYear,
        valueInr: row.profitInr,
        title: `Net loss reported in FY ${row.fiscalYear}`,
        description: `Filing ${row.filingId} reported negative profit of ${formatCurrency(row.profitInr)} on revenue of ${formatCurrency(row.revenueInr)}.`,
      });
    }

    if (row.revenueGrowthPct !== null) {
      const gapNote = row.comparedAcrossMissingGap
        ? ` (note: compared across missing intermediate FY against FY ${row.comparedToFiscalYear})`
        : ` vs FY ${row.comparedToFiscalYear}`;

      // Check for potential unit label mismatch (~100x jump/drop between adjacent filings)
      const ratio =
        prevAvailable && prevAvailable.revenueInr > 0 && row.revenueInr > 0
          ? Math.max(prevAvailable.revenueInr / row.revenueInr, row.revenueInr / prevAvailable.revenueInr)
          : 0;
      const unitMismatchHint =
        ratio >= ANOMALY_THRESHOLDS.suspectedUnitShiftMinRatio
          ? ` Possible source unit-labeling error (e.g. "lakhs" vs "crores") — verify raw filing ${row.filingId}.`
          : "";

      if (row.revenueGrowthPct <= ANOMALY_THRESHOLDS.significantRevenueDeclinePct) {
        anomalies.push({
          id: `obs-rev-decline-${row.fiscalYear}`,
          type: "significant_revenue_decline",
          classification: "financial_observation",
          severity: "danger",
          filingId: row.filingId,
          financialYear: row.fiscalYear,
          changePct: row.revenueGrowthPct,
          possibleUnitError: ratio >= ANOMALY_THRESHOLDS.suspectedUnitShiftMinRatio,
          title: `Significant revenue decline in FY ${row.fiscalYear} (${row.revenueGrowthPct}%)`,
          description: `Revenue moved from ${formatCurrency(prevAvailable?.revenueInr)} to ${formatCurrency(row.revenueInr)}${gapNote}.${unitMismatchHint}`,
        });
      } else if (row.revenueGrowthPct >= ANOMALY_THRESHOLDS.unusualRevenueGrowthPct) {
        anomalies.push({
          id: `obs-rev-growth-${row.fiscalYear}`,
          type: "unusual_revenue_growth",
          classification: "financial_observation",
          severity: "warning",
          filingId: row.filingId,
          financialYear: row.fiscalYear,
          changePct: row.revenueGrowthPct,
          possibleUnitError: ratio >= ANOMALY_THRESHOLDS.suspectedUnitShiftMinRatio,
          title: `Unusual revenue growth in FY ${row.fiscalYear} (+${row.revenueGrowthPct}%)`,
          description: `Revenue moved from ${formatCurrency(prevAvailable?.revenueInr)} to ${formatCurrency(row.revenueInr)}${gapNote}.${unitMismatchHint}`,
        });
      }
    }

    prevAvailable = row;
  }

  // Financial Observations: unusual filing date sequence in raw array order
  let lastValidFiling = null;
  for (const filing of normalizedFilings) {
    if (!filing.filedDate) continue;
    if (lastValidFiling && filing.filedDate < lastValidFiling.filedDate) {
      const daysBehind = daysBetweenIso(filing.filedDate, lastValidFiling.filedDate);
      anomalies.push({
        id: `obs-sequence-${filing.originalIndex}`,
        type: "unusual_filing_sequence",
        classification: "financial_observation",
        severity: "warning",
        filingId: filing.id,
        relatedFilingId: lastValidFiling.id,
        financialYear: filing.financialYear,
        title: `Out-of-sequence filing date (${filing.id || `index ${filing.originalIndex}`})`,
        description: `Filing ${filing.id} (${filing.filedDate}) appears after ${lastValidFiling.id} (${lastValidFiling.filedDate}) in raw filing order (${daysBehind} days earlier).`,
      });
    }
    lastValidFiling = filing;
  }

  return anomalies;
}

/* ==========================================================================
   10. Timeline Event Builder
   ========================================================================== */
function buildTimelineEvents(uniqueRecords, directorChanges, originalAndRevisedRecords) {
  const supersededIds = new Set(
    originalAndRevisedRecords.flatMap((entry) => entry.superseded.map((s) => s.id))
  );

  const events = uniqueRecords
    .filter((record) => record.filedDate)
    .map((record) => {
      let category = "filing";
      let title = record.form || "Filing";
      let description = "";
      let impact = "neutral";

      switch (record.formKey) {
        case "incorporation":
          category = "incorporation";
          title = "Company Incorporated";
          description = `Incorporated with initial capital of ${formatCurrency(record.capitalInr) || "N/A"}${
            record.directors.length ? ` and founding directors: ${record.directors.join(", ")}.` : "."
          }`;
          impact = "positive";
          break;
        case "share allotment":
          category = "capital";
          title = "Share Allotment";
          description = `Allotted ${record.shares?.toLocaleString("en-IN") ?? "N/A"} shares raising ${formatCurrency(record.raisedInr) || "N/A"}.`;
          impact = "positive";
          break;
        case "loan registered":
          category = "capital";
          title = `Loan Registered — ${record.lender || "Lender"}`;
          description = `Facility registered for ${formatCurrency(record.loanAmountInr) || "N/A"}.`;
          break;
        case "loan repaid":
          category = "capital";
          title = `Loan Repaid — ${record.lender || "Lender"}`;
          description = `Repayment recorded for ${formatCurrency(record.loanAmountInr) || "N/A"}.`;
          impact = "warning";
          break;
        case "director joined":
          category = "governance";
          title = `Director Appointed — ${record.directorName || "Unnamed"}`;
          description = `Director joined the board (filing ${record.id}).`;
          break;
        case "director left":
          category = "governance";
          title = `Director Resigned — ${record.directorName || "Unnamed"}`;
          description = `Director departed from the board (filing ${record.id}).`;
          impact = "warning";
          break;
        case "accounts":
          category = "filing";
          title = `Accounts Filed — FY ${record.financialYear || "N/A"}${record.isRevised ? " (Revised)" : ""}`;
          description = `Revenue: ${formatCurrency(record.revenueInr) || "N/A"} · Profit: ${formatCurrency(record.profitInr) || "N/A"}${
            supersededIds.has(record.id) ? " (superseded by revised filing)." : "."
          }`;
          impact = record.profitInr !== null && record.profitInr < 0 ? "danger" : "neutral";
          break;
        case "annual return":
          category = "filing";
          title = `Annual Return — FY ${record.financialYear || "N/A"}`;
          description =
            record.shareholders !== null
              ? `${record.shareholders} shareholder(s) reported.`
              : `Annual return filing recorded.`;
          break;
        default:
          description = record.note || `Filing ${record.id || ""} recorded.`;
      }

      return {
        id: `evt-${record.id || record.originalIndex}`,
        filingId: record.id,
        date: record.filedDate,
        category,
        title,
        description,
        source: `Filing ${record.id || "N/A"} (${record.form || "Record"})`,
        impact,
      };
    });

  return events.sort((a, b) => b.date.localeCompare(a.date));
}

/* ==========================================================================
   Main Engine Entry Point
   ========================================================================== */
export function processCompanyDataset(rawInput) {
  const safeInput = rawInput && typeof rawInput === "object" && !Array.isArray(rawInput) ? rawInput : {};
  const rawFilings = Array.isArray(safeInput.filings) ? safeInput.filings : [];
  const normalizationActions = [];

  // Normalize all raw filings while preserving originals
  const normalizedFilings = rawFilings.map((item, idx) =>
    normalizeSingleFiling(item, idx, normalizationActions)
  );

  // Deduplicate without silently deleting
  const { uniqueRecords, excludedDuplicates } = detectDuplicates(normalizedFilings);

  // Extract company baseline metadata from either flat filings or structured legacy object
  const companyName =
    typeof safeInput.company === "string"
      ? safeInput.company
      : safeInput.company?.legalName || "Unnamed Company";
  const incorporationRecord = uniqueRecords.find((r) => r.formKey === "incorporation") || null;

  const incorporationDate =
    incorporationRecord?.filedDate ||
    (typeof safeInput.company === "object" ? normalizeDate(safeInput.company?.incorporationDate).normalized : null);
  const initialCapitalInr =
    incorporationRecord?.capitalInr ??
    (typeof safeInput.company === "object" ? safeInput.company?.initialCapital?.amount ?? null : null);

  // Resolve financial years & revisions
  const {
    reportedYears,
    missingFinancialYears,
    yearlyFinancialRecords,
    originalAndRevisedRecords,
  } = resolveFinancialFilings(uniqueRecords);

  // Loan validation & director transitions
  const loanValidation = validateLoans(uniqueRecords);
  const directorChanges = extractDirectorChanges(uniqueRecords);

  // Anomaly & observation detection
  const anomalies = detectAnomalies({
    normalizedFilings,
    excludedDuplicates,
    missingFinancialYears,
    yearlyFinancialRecords,
    originalAndRevisedRecords,
    loanValidation,
  });

  // Timeline events
  const timelineEvents = buildTimelineEvents(
    uniqueRecords,
    directorChanges,
    originalAndRevisedRecords
  );

  // Quality report counts
  const invalidRecords = normalizedFilings.filter((r) => !r.isValid);
  const validRecords = normalizedFilings.filter((r) => r.isValid);
  const revisedRecords = uniqueRecords.filter((r) => r.isRevised);
  const dataIssues = anomalies.filter((a) => a.classification === "data_issue");
  const financialObservations = anomalies.filter((a) => a.classification === "financial_observation");

  const dataQualitySummary = {
    totalRecordsReceived: normalizedFilings.length,
    validRecords: validRecords.length,
    activeUniqueRecords: uniqueRecords.length,
    duplicateRecords: excludedDuplicates.length,
    invalidRecords: invalidRecords.length,
    revisedRecords: revisedRecords.length,
    missingFinancialYears,
    reportedFinancialYears: reportedYears,
    totalAnomalies: anomalies.length,
    confirmedDataIssuesCount: dataIssues.length,
    financialObservationsCount: financialObservations.length,
    normalizationActionsCount: normalizationActions.length,
    normalizationActions,
  };

  // Determine latest filing date for UI metadata
  const sortedDates = uniqueRecords
    .map((r) => r.filedDate)
    .filter(Boolean)
    .sort();
  const latestFilingDate = sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : null;

  // Determine latest available financial period
  const availableYears = yearlyFinancialRecords.filter((y) => y.available);
  const latestYear = availableYears.length > 0 ? availableYears[availableYears.length - 1] : null;

  const companyInfo = {
    legalName: companyName,
    entityType: companyName.toLowerCase().includes("private limited")
      ? "Private Limited"
      : safeInput.company?.entityType || "Company",
    incorporationDate,
    initialCapitalInr,
    currency: "INR",
    foundingDirectors: incorporationRecord?.directors || [],
    currentDirectors: directorChanges.currentDirectors,
    note: typeof safeInput.note === "string" ? safeInput.note : null,
  };

  // Build Data Quality table audit checks for existing UI
  const auditChecks = [
    {
      section: "Core Identity",
      field: "Legal Name & Incorporation",
      populated: Boolean(companyInfo.legalName && incorporationDate),
      detail: incorporationDate ? formatDate(incorporationDate) : "Not provided",
    },
    {
      section: "Core Identity",
      field: "Initial Capital",
      populated: initialCapitalInr !== null,
      detail: formatCurrency(initialCapitalInr) || "Not provided",
    },
    {
      section: "Ingestion Integrity",
      field: "Total / Valid / Invalid Records",
      populated: normalizedFilings.length > 0 && invalidRecords.length === 0,
      detail: `${normalizedFilings.length} received · ${validRecords.length} valid · ${invalidRecords.length} invalid`,
    },
    {
      section: "Ingestion Integrity",
      field: "Duplicate Records Excluded",
      populated: excludedDuplicates.length === 0,
      detail:
        excludedDuplicates.length > 0
          ? `${excludedDuplicates.length} excluded (${excludedDuplicates.map((d) => d.filingId).join(", ")})`
          : "None detected",
    },
    {
      section: "Financials",
      field: "Reported Financial Years",
      populated: reportedYears.length > 0 && missingFinancialYears.length === 0,
      detail:
        missingFinancialYears.length > 0
          ? `${reportedYears.length} reported · Missing: ${missingFinancialYears.join(", ")}`
          : `${reportedYears.length} reported`,
    },
    {
      section: "Financials",
      field: "Revised Financial Statements",
      populated: true,
      detail:
        revisedRecords.length > 0
          ? `${revisedRecords.length} revised (${revisedRecords.map((r) => r.id).join(", ")})`
          : "None",
    },
    {
      section: "Validation",
      field: "Loan Chronology Check",
      populated: loanValidation.inconsistencies.length === 0,
      detail:
        loanValidation.inconsistencies.length > 0
          ? `${loanValidation.inconsistencies.length} inconsistency flagged`
          : "Consistent",
    },
    {
      section: "Governance",
      field: "Director Change History",
      populated: directorChanges.history.length > 0,
      detail: `${directorChanges.history.length} event(s) · ${directorChanges.currentDirectors.length} current`,
    },
  ];

  const completedChecks = auditChecks.filter((c) => c.populated).length;
  const completenessPercent = Math.round((completedChecks / auditChecks.length) * 100);

  // Positive signals for existing Risk & Insights UI
  const positiveInsights = availableYears
    .filter((y) => y.profitInr !== null && y.profitInr > 0)
    .map((y) => ({
      title: `Profitable year in FY ${y.fiscalYear}`,
      description: `Net profit of ${formatCurrency(y.profitInr)} on revenue of ${formatCurrency(y.revenueInr)} (${y.netMarginPct}% margin).`,
      severity: "positive",
    }));

  return {
    // --- Requested Data Processing Engine Output ---
    companyInfo,
    normalizedFilings,
    yearlyFinancialRecords,
    originalAndRevisedRecords,
    timelineEvents,
    directorChanges,
    loanValidation,
    anomalies,
    dataQualitySummary,
    excludedDuplicates,

    // --- View Model Compatibility for Existing UI ---
    meta: {
      schemaVersion: "1.1.0",
      dataSourceName: "Local Filing Dataset (JSON)",
      dataSourceReference: "data/filings.json",
      dataSourceStatus: normalizedFilings.length > 0 ? "processed" : "empty",
      provider: safeInput.note || null,
      lastUpdatedFormatted: formatDate(latestFilingDate) || "Not updated yet",
      lastUpdatedRaw: latestFilingDate,
      notes: safeInput.note || null,
    },
    company: {
      legalName: companyInfo.legalName,
      entityType: companyInfo.entityType,
      monogram: buildMonogram(companyInfo.legalName),
      incorporationDateFormatted: formatDate(incorporationDate) || "—",
      incorporationDateShort: formatDate(incorporationDate, "short") || "—",
      companyAge: computeCompanyAge(incorporationDate),
      initialCapitalFormatted: formatCurrency(initialCapitalInr) || "—",
      initialCapitalLabel: "Initial Capital",
      currency: "INR",
      overview: companyInfo.note || null,
      cin: null,
      roc: null,
      companyStatus: null,
      registeredOffice: null,
    },
    financials: {
      currency: "INR",
      unit: "INR",
      fiscalYears: yearlyFinancialRecords.map((y) => y.fiscalYear),
      income: yearlyFinancialRecords.map((y) => ({
        fiscalYear: y.fiscalYear,
        revenue: y.revenueInr,
        ebitda: null,
        netProfit: y.profitInr,
        available: y.available,
        status: y.status,
      })),
      balanceSheet: [],
      cashFlow: [],
      ratios: yearlyFinancialRecords
        .filter((y) => y.available && y.netMarginPct !== null)
        .map((y) => ({
          fiscalYear: y.fiscalYear,
          netMarginPct: y.netMarginPct,
        })),
      latestRevenue: latestYear ? formatCurrency(latestYear.revenueInr) : null,
      latestNetProfit: latestYear ? formatCurrency(latestYear.profitInr) : null,
      latestPeriod: latestYear ? latestYear.fiscalYear : null,
    },
    timeline: timelineEvents,
    insights: {
      positive: positiveInsights,
      warnings: anomalies.filter((a) => a.severity === "warning" || a.severity === "info"),
      risks: anomalies.filter((a) => a.severity === "danger"),
      totalFlags: anomalies.length,
    },
    filings: uniqueRecords,
    dataQuality: {
      auditChecks,
      completedChecks,
      totalChecks: auditChecks.length,
      completenessPercent,
    },
  };
}

export function filterTimelineEvents(events, category = "all") {
  if (!Array.isArray(events)) return [];
  if (category === "all") return events;
  return events.filter((event) => (event.category || "").toLowerCase() === category);
}

/**
 * Formats INR values in concise Indian scale (e.g. ₹11.25 Cr, ₹96.4 L, -₹3.1 L).
 */
export function formatCompactInr(amount, { maxDecimals = 2 } = {}) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return null;
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);

  if (abs >= 10_000_000) {
    const val = Number((abs / 10_000_000).toFixed(maxDecimals));
    return `${sign}₹${val} Cr`;
  }
  if (abs >= 100_000) {
    const val = Number((abs / 100_000).toFixed(maxDecimals));
    return `${sign}₹${val} L`;
  }
  if (abs >= 1_000) {
    const val = Number((abs / 1_000).toFixed(1));
    return `${sign}₹${val} K`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

/**
 * Computes consecutive-year growth, profitability stats, KPI summaries,
 * and dynamically generated narrative insights strictly from the processed model.
 * Never calculates growth across missing financial years as consecutive YoY.
 */
export function computeFinancialAnalytics(model) {
  const yearly = Array.isArray(model?.yearlyFinancialRecords)
    ? model.yearlyFinancialRecords
    : [];
  const revisions = Array.isArray(model?.originalAndRevisedRecords)
    ? model.originalAndRevisedRecords
    : [];
  const normalizedById = new Map(
    (model?.normalizedFilings || [])
      .filter((r) => r.id)
      .map((r) => [r.id, r])
  );

  // Build lookup of consecutive YoY comparisons ONLY
  const consecutiveGrowthByYear = new Map();
  for (let i = 0; i < yearly.length; i += 1) {
    const curr = yearly[i];
    const prev = i > 0 ? yearly[i - 1] : null;
    const isConsecutive =
      curr.available &&
      prev &&
      prev.available &&
      prev.revenueInr !== null &&
      prev.revenueInr > 0 &&
      curr.revenueInr !== null;

    if (isConsecutive) {
      const revenueDeltaInr = roundToTwo(curr.revenueInr - prev.revenueInr);
      const revenueGrowthPct = roundToTwo((revenueDeltaInr / prev.revenueInr) * 100);
      const profitDeltaInr =
        prev.profitInr !== null && curr.profitInr !== null
          ? roundToTwo(curr.profitInr - prev.profitInr)
          : null;
      const profitChangePct =
        prev.profitInr !== null && prev.profitInr !== 0 && curr.profitInr !== null
          ? roundToTwo((profitDeltaInr / Math.abs(prev.profitInr)) * 100)
          : null;
      const marginDeltaPp =
        prev.netMarginPct !== null && curr.netMarginPct !== null
          ? roundToTwo(curr.netMarginPct - prev.netMarginPct)
          : null;
      const ratio =
        curr.revenueInr > 0 && prev.revenueInr > 0
          ? Math.max(curr.revenueInr / prev.revenueInr, prev.revenueInr / curr.revenueInr)
          : 0;

      consecutiveGrowthByYear.set(curr.fiscalYear, {
        fiscalYear: curr.fiscalYear,
        comparedToFiscalYear: prev.fiscalYear,
        revenueDeltaInr,
        revenueGrowthPct,
        profitDeltaInr,
        profitChangePct,
        marginDeltaPp,
        possibleUnitError: ratio >= ANOMALY_THRESHOLDS.suspectedUnitShiftMinRatio,
        blockedByMissingYear: false,
      });
    } else if (curr.available && prev && !prev.available) {
      consecutiveGrowthByYear.set(curr.fiscalYear, {
        fiscalYear: curr.fiscalYear,
        comparedToFiscalYear: null,
        revenueDeltaInr: null,
        revenueGrowthPct: null,
        profitDeltaInr: null,
        profitChangePct: null,
        marginDeltaPp: null,
        possibleUnitError: false,
        blockedByMissingYear: true,
        missingPriorYear: prev.fiscalYear,
      });
    } else {
      consecutiveGrowthByYear.set(curr.fiscalYear, {
        fiscalYear: curr.fiscalYear,
        comparedToFiscalYear: null,
        revenueDeltaInr: null,
        revenueGrowthPct: null,
        profitDeltaInr: null,
        profitChangePct: null,
        marginDeltaPp: null,
        possibleUnitError: false,
        blockedByMissingYear: false,
      });
    }
  }

  // Enrich each fiscal year row with consecutive YoY metrics & original filing metadata
  const enrichedYears = yearly.map((row) => {
    const yoy = consecutiveGrowthByYear.get(row.fiscalYear);
    const filingMeta = row.filingId ? normalizedById.get(row.filingId) : null;
    const revisionDetail = revisions.find((r) => r.financialYear === row.fiscalYear) || null;
    return {
      ...row,
      consecutiveYoY: yoy,
      originalRevenue: filingMeta?.original?.revenue ?? null,
      originalProfit: filingMeta?.original?.profit ?? null,
      originalUnit: filingMeta?.unit ?? row.sourceUnit,
      revisionDetail,
    };
  });

  const available = enrichedYears.filter((r) => r.available);
  const missing = enrichedYears.filter((r) => !r.available);
  const latest = available.length > 0 ? available[available.length - 1] : null;
  const earliest = available.length > 0 ? available[0] : null;

  // Revenue growth stats (strictly consecutive pairs only)
  const consecutivePairs = enrichedYears
    .map((r) => r.consecutiveYoY)
    .filter((g) => g && g.revenueGrowthPct !== null);

  const positiveGrowthPairs = consecutivePairs.filter((g) => g.revenueGrowthPct > 0);
  const negativeGrowthPairs = consecutivePairs.filter((g) => g.revenueGrowthPct < 0);

  const largestIncrease =
    positiveGrowthPairs.length > 0
      ? positiveGrowthPairs.slice().sort((a, b) => b.revenueDeltaInr - a.revenueDeltaInr)[0]
      : null;

  const largestDecrease =
    negativeGrowthPairs.length > 0
      ? negativeGrowthPairs.slice().sort((a, b) => a.revenueDeltaInr - b.revenueDeltaInr)[0]
      : null;

  const overallTrend =
    earliest && latest && earliest.revenueInr !== null && latest.revenueInr !== null
      ? {
          fromYear: earliest.fiscalYear,
          toYear: latest.fiscalYear,
          fromRevenueInr: earliest.revenueInr,
          toRevenueInr: latest.revenueInr,
          totalDeltaInr: roundToTwo(latest.revenueInr - earliest.revenueInr),
          totalChangePct:
            earliest.revenueInr > 0
              ? roundToTwo(((latest.revenueInr - earliest.revenueInr) / earliest.revenueInr) * 100)
              : null,
          multiple:
            earliest.revenueInr > 0
              ? roundToTwo(latest.revenueInr / earliest.revenueInr)
              : null,
          hasMissingIntermediateYears: missing.length > 0,
          direction:
            latest.revenueInr > earliest.revenueInr
              ? "upward"
              : latest.revenueInr < earliest.revenueInr
              ? "downward"
              : "flat",
        }
      : null;

  // Profitability analysis
  const profitableYears = available.filter((r) => r.profitInr !== null && r.profitInr > 0);
  const lossYears = available.filter((r) => r.profitInr !== null && r.profitInr < 0);
  const breakEvenYears = available.filter((r) => r.profitInr === 0);

  const sortedByProfit = available
    .filter((r) => r.profitInr !== null)
    .slice()
    .sort((a, b) => b.profitInr - a.profitInr);

  const highestProfit = sortedByProfit.length > 0 ? sortedByProfit[0] : null;
  const lowestProfit = sortedByProfit.length > 0 ? sortedByProfit[sortedByProfit.length - 1] : null;

  // Dynamic Key Financial Insights
  const keyInsights = [];

  // 1. Initial loss -> profitability transition
  for (let i = 1; i < available.length; i += 1) {
    const prev = available[i - 1];
    const curr = available[i];
    if (prev.profitInr !== null && prev.profitInr < 0 && curr.profitInr !== null && curr.profitInr > 0) {
      if (i === 1) {
        keyInsights.push({
          id: `insight-turnaround-${curr.fiscalYear}`,
          tone: "positive",
          badge: "Turnaround",
          title: `Moved from initial loss to profitability in FY ${curr.fiscalYear}`,
          description: `After a loss of ${formatCurrency(prev.profitInr)} in FY ${prev.fiscalYear}, net profit turned positive to ${formatCurrency(curr.profitInr)} (${curr.netMarginPct}% margin) in FY ${curr.fiscalYear}.`,
          fiscalYear: curr.fiscalYear,
        });
      }
    }
  }

  // 2. Significant revenue decline (with honest unit-mismatch flag)
  if (largestDecrease) {
    const unitNote = largestDecrease.possibleUnitError
      ? ` Because the underlying filing switches scale (~100x change), verify whether the reported unit should be reviewed by an auditor.`
      : "";
    keyInsights.push({
      id: `insight-decline-${largestDecrease.fiscalYear}`,
      tone: "danger",
      badge: "Decline",
      title: `Significant revenue decline in FY ${largestDecrease.fiscalYear} (${largestDecrease.revenueGrowthPct}%)`,
      description: `Revenue fell by ${formatCurrency(Math.abs(largestDecrease.revenueDeltaInr))} compared with FY ${largestDecrease.comparedToFiscalYear}.${unitNote}`,
      fiscalYear: largestDecrease.fiscalYear,
    });
  }

  // 3. Substantial rebound / peak year
  if (largestIncrease && latest && largestIncrease.fiscalYear === latest.fiscalYear) {
    const unitNote = largestIncrease.possibleUnitError
      ? ` Verify FY ${latest.consecutiveYoY.comparedToFiscalYear} unit labeling to confirm true organic recovery rate.`
      : "";
    keyInsights.push({
      id: `insight-recovery-${latest.fiscalYear}`,
      tone: "positive",
      badge: "Recovery",
      title: `FY ${latest.fiscalYear} posted peak revenue of ${formatCompactInr(latest.revenueInr, { maxDecimals: 3 })}`,
      description: `Reported revenue reached ${formatCurrency(latest.revenueInr)} with net profit of ${formatCurrency(latest.profitInr)} (${latest.netMarginPct}% margin) — a +${largestIncrease.revenueGrowthPct.toLocaleString("en-IN")}% swing from FY ${largestIncrease.comparedToFiscalYear}.${unitNote}`,
      fiscalYear: latest.fiscalYear,
    });
  } else if (highestProfit) {
    keyInsights.push({
      id: `insight-peak-profit-${highestProfit.fiscalYear}`,
      tone: "positive",
      badge: "Peak Profit",
      title: `Highest reported profit in FY ${highestProfit.fiscalYear}`,
      description: `Net profit peaked at ${formatCurrency(highestProfit.profitInr)} (${highestProfit.netMarginPct}% margin).`,
      fiscalYear: highestProfit.fiscalYear,
    });
  }

  // 4. Revised filings comparison
  for (const rev of revisions.filter((r) => r.hasRevision)) {
    const revDelta = rev.deltas?.revenueDeltaInr;
    const profDelta = rev.deltas?.profitDeltaInr;
    keyInsights.push({
      id: `insight-revised-${rev.financialYear}`,
      tone: "info",
      badge: "Revised Filing",
      title: `Revised FY ${rev.financialYear} filing (${rev.selectedFilingId}) changed reported figures`,
      description: rev.original
        ? `Compared with original filing ${rev.original.id}, revenue moved from ${formatCurrency(rev.original.revenueInr)} to ${formatCurrency(rev.selected.revenueInr)} (${revDelta >= 0 ? "+" : ""}${formatCurrency(revDelta)}) and profit moved from ${formatCurrency(rev.original.profitInr)} to ${formatCurrency(rev.selected.profitInr)} (${profDelta >= 0 ? "+" : ""}${formatCurrency(profDelta)}).`
        : `Revised filing ${rev.selectedFilingId} is used as the primary record for FY ${rev.financialYear}.`,
      fiscalYear: rev.financialYear,
    });
  }

  // 5. Additional loss years beyond initial year
  if (lossYears.length > 0 && lowestProfit && (!earliest || lowestProfit.fiscalYear !== earliest.fiscalYear)) {
    keyInsights.push({
      id: `insight-lowest-profit-${lowestProfit.fiscalYear}`,
      tone: "warning",
      badge: "Net Loss",
      title: `Lowest reported profit occurred in FY ${lowestProfit.fiscalYear}`,
      description: `The company recorded a loss of ${formatCurrency(lowestProfit.profitInr)} on revenue of ${formatCurrency(lowestProfit.revenueInr)} (${lowestProfit.netMarginPct}% margin).`,
      fiscalYear: lowestProfit.fiscalYear,
    });
  }

  // 6. Missing fiscal year warning
  if (missing.length > 0) {
    keyInsights.push({
      id: "insight-missing-years",
      tone: "warning",
      badge: "Data Gap",
      title: `Missing filing period: ${missing.map((m) => `FY ${m.fiscalYear}`).join(", ")}`,
      description: `No accounts filing is present for this year. It is rendered as a chart gap and excluded from consecutive YoY growth calculations.`,
      fiscalYear: missing[0].fiscalYear,
    });
  }

  return {
    enrichedYears,
    availableYears: available,
    missingYears: missing,
    latestYear: latest,
    earliestYear: earliest,
    revenueGrowth: {
      consecutivePairs,
      largestIncrease,
      largestDecrease,
      overallTrend,
    },
    profitability: {
      profitableYears,
      lossYears,
      breakEvenYears,
      highestProfit,
      lowestProfit,
    },
    keyInsights,
  };
}

/* ==========================================================================
   11. Timeline & Filing Explorer View Builder (Zero Hardcoded Events)
   ========================================================================== */
function classifyFilingCategory(formKey) {
  if (formKey === "incorporation") return "registration";
  if (formKey === "share allotment") return "funding";
  if (formKey === "loan registered" || formKey === "loan repaid") return "loan";
  if (formKey === "director joined" || formKey === "director left") return "director";
  return "financial";
}

function getCategoryLabel(category) {
  switch (category) {
    case "registration":
      return "Registration";
    case "funding":
      return "Funding";
    case "loan":
      return "Loan";
    case "director":
      return "Director";
    default:
      return "Financial Filing";
  }
}

/**
 * Builds chronological timeline events, director histories, funding/loan activity,
 * revised filing comparisons, and filing explorer rows strictly from processed data.
 */
export function buildStoryExplorerData(model, analytics = null) {
  const uniqueRecords = Array.isArray(model?.filings) ? model.filings : [];
  const excludedDuplicates = Array.isArray(model?.excludedDuplicates)
    ? model.excludedDuplicates
    : [];
  const revisedGroups = Array.isArray(model?.originalAndRevisedRecords)
    ? model.originalAndRevisedRecords
    : [];
  const loanValidation = model?.loanValidation || { pairs: [], inconsistencies: [] };
  const directorChanges = model?.directorChanges || { history: [], currentDirectors: [] };
  const anomalies = Array.isArray(model?.anomalies) ? model.anomalies : [];

  const enrichedYearMap = new Map(
    (analytics?.enrichedYears || []).map((y) => [y.fiscalYear, y])
  );

  // Lookup duplicates grouped by kept filing ID for audit inspection
  const duplicatesByKeptId = new Map();
  for (const dup of excludedDuplicates) {
    if (!dup.keptFilingId) continue;
    const list = duplicatesByKeptId.get(dup.keptFilingId) || [];
    list.push(dup);
    duplicatesByKeptId.set(dup.keptFilingId, list);
  }

  // Lookup superseded & revised records
  const revisionByYear = new Map(revisedGroups.map((g) => [g.financialYear, g]));
  const supersededIds = new Set(
    revisedGroups.flatMap((g) => g.superseded.map((s) => s.id))
  );

  // Track shareholder progression across annual returns chronologically
  const annualReturnsSorted = uniqueRecords
    .filter((r) => r.formKey === "annual return" && r.shareholders !== null)
    .slice()
    .sort((a, b) => (a.filedDate || "").localeCompare(b.filedDate || ""));
  const prevShareholderCountById = new Map();
  for (let i = 0; i < annualReturnsSorted.length; i += 1) {
    if (i > 0) {
      prevShareholderCountById.set(
        annualReturnsSorted[i].id,
        annualReturnsSorted[i - 1].shareholders
      );
    }
  }

  // Lookup anomalies by filing ID
  const anomaliesByFilingId = new Map();
  for (const anom of anomalies) {
    if (!anom.filingId) continue;
    const list = anomaliesByFilingId.get(anom.filingId) || [];
    list.push(anom);
    anomaliesByFilingId.set(anom.filingId, list);
  }

  // Track first Accounts filing chronologically
  const firstAccountsFiling = uniqueRecords
    .filter((r) => r.formKey === "accounts" && r.filedDate)
    .slice()
    .sort((a, b) => a.filedDate.localeCompare(b.filedDate))[0];

  // Build chronological timeline (ascending by actual normalized filing date)
  const sortedChronological = uniqueRecords.slice().sort((a, b) => {
    const dateCmp = (a.filedDate || "9999-99-99").localeCompare(b.filedDate || "9999-99-99");
    if (dateCmp !== 0) return dateCmp;
    return (a.id || "").localeCompare(b.id || "");
  });

  const timeline = sortedChronological.map((record) => {
    const category = classifyFilingCategory(record.formKey);
    const filingYear = record.filedDate ? record.filedDate.slice(0, 4) : "Undated";
    const yearMetrics = record.financialYear ? enrichedYearMap.get(record.financialYear) : null;
    const filingAnomalies = anomaliesByFilingId.get(record.id) || [];
    const linkedDuplicates = duplicatesByKeptId.get(record.id) || [];
    const isSuperseded = supersededIds.has(record.id);
    const revGroup = record.financialYear ? revisionByYear.get(record.financialYear) : null;

    let title = record.form || "Filing";
    let summary = "";
    const detailItems = [];
    let highlightTone = "confirmed";
    let badgeText = getCategoryLabel(category);

    const dataWarnings = filingAnomalies
      .filter((a) => a.classification === "data_issue")
      .map((a) => ({ title: a.title, description: a.description, severity: a.severity }));

    const observations = filingAnomalies
      .filter((a) => a.classification === "financial_observation" && a.type !== "unusual_filing_sequence")
      .map((a) => ({ title: a.title, description: a.description, severity: a.severity }));

    switch (record.formKey) {
      case "incorporation":
        title = "Company incorporated";
        summary = `Initial capital of ${formatCurrency(record.capitalInr) || "N/A"}${
          record.directors.length
            ? `. Initial directors: ${record.directors.join(" and ")}.`
            : "."
        }`;
        detailItems.push(
          { label: "Initial Capital", value: formatCurrency(record.capitalInr) || "—" },
          { label: "Initial Directors", value: record.directors.join(", ") || "—" }
        );
        highlightTone = "positive";
        break;

      case "share allotment":
        title = `Share allotment of ${record.shares?.toLocaleString("en-IN") ?? "—"} shares`;
        summary = `${formatCompactInr(record.raisedInr)} raised via equity allotment (not counted as revenue or profit).`;
        detailItems.push(
          { label: "Shares Allotted", value: record.shares?.toLocaleString("en-IN") ?? "—" },
          { label: "Amount Raised", value: formatCurrency(record.raisedInr) || "—" },
          { label: "Classification", value: "Equity Funding (non-revenue)" }
        );
        highlightTone = "positive";
        break;

      case "loan registered":
        title = `Loan registration of ${formatCompactInr(record.loanAmountInr)} recorded`;
        summary = `Facility registered with ${record.lender || "lender"} for ${formatCurrency(record.loanAmountInr) || "N/A"}.`;
        detailItems.push(
          { label: "Lender", value: record.lender || "—" },
          { label: "Facility Amount", value: formatCurrency(record.loanAmountInr) || "—" }
        );
        break;

      case "loan repaid": {
        const loanIssue = loanValidation.inconsistencies.find(
          (item) => item.repaymentFilingId === record.id
        );
        title = `Loan repayment recorded (${formatCompactInr(record.loanAmountInr)})`;
        summary = loanIssue
          ? `Repayment to ${record.lender || "lender"} dated ${formatDate(record.filedDate)}, which appears ${loanIssue.daysBeforeRegistration} days before registration ${loanIssue.registrationFilingId} (${formatDate(loanIssue.registrationDate)}).`
          : `Repayment recorded for ${record.lender || "lender"} (${formatCurrency(record.loanAmountInr) || "N/A"}).`;
        detailItems.push(
          { label: "Lender", value: record.lender || "—" },
          { label: "Amount", value: formatCurrency(record.loanAmountInr) || "—" }
        );
        if (loanIssue) {
          detailItems.push({
            label: "Chronology Status",
            value: `Flagged (${loanIssue.daysBeforeRegistration} days before ${loanIssue.registrationFilingId})`,
          });
          highlightTone = "warning";
        }
        break;
      }

      case "director left":
        title = `${record.directorName || "Director"} left as director`;
        summary = `Departure recorded via filing ${record.id}.`;
        detailItems.push(
          { label: "Director", value: record.directorName || "—" },
          { label: "Action", value: "Departed" }
        );
        break;

      case "director joined":
        title = `${record.directorName || "Director"} joined as director`;
        summary = `Appointment recorded via filing ${record.id}.`;
        detailItems.push(
          { label: "Director", value: record.directorName || "—" },
          { label: "Action", value: "Appointed" }
        );
        highlightTone = "positive";
        break;

      case "annual return": {
        const prevCount = prevShareholderCountById.get(record.id);
        const increased =
          prevCount !== undefined && record.shareholders !== null && record.shareholders > prevCount;
        title = increased
          ? `Annual return filed — shareholders increased to ${record.shareholders}`
          : `Annual return filed (FY ${record.financialYear || "N/A"})`;
        summary = increased
          ? `Shareholder count rose from ${prevCount} to ${record.shareholders} for FY ${record.financialYear}.`
          : `Annual return for FY ${record.financialYear || "N/A"} reporting ${record.shareholders ?? "—"} shareholder(s).`;
        detailItems.push(
          { label: "Financial Year", value: record.financialYear ? `FY ${record.financialYear}` : "—" },
          { label: "Shareholders", value: record.shareholders !== null ? String(record.shareholders) : "—" }
        );
        if (increased) {
          detailItems.push({ label: "Change", value: `${prevCount} → ${record.shareholders}` });
        }
        break;
      }

      case "accounts": {
        const isFirst = firstAccountsFiling && firstAccountsFiling.id === record.id;
        const isLoss = record.profitInr !== null && record.profitInr < 0;
        const revGrowth = yearMetrics?.consecutiveYoY?.revenueGrowthPct;

        if (record.isRevised) {
          title = `Revised FY ${record.financialYear} accounts filed`;
          const delta = revGroup?.deltas;
          summary = delta
            ? `Supersedes ${revGroup.original?.id}: revenue changed by ${delta.revenueDeltaInr >= 0 ? "+" : ""}${formatCompactInr(delta.revenueDeltaInr)}, profit changed by ${delta.profitDeltaInr >= 0 ? "+" : ""}${formatCompactInr(delta.profitDeltaInr)}.`
            : `Revised accounts for FY ${record.financialYear} (selected for primary financial charts).`;
          highlightTone = "info";
        } else if (isSuperseded) {
          title = `Original FY ${record.financialYear} accounts filed`;
          summary = `Revenue ${formatCompactInr(record.revenueInr)}, profit ${formatCompactInr(record.profitInr)}. Later superseded by revised filing ${revGroup?.selectedFilingId}.`;
          highlightTone = "muted";
        } else if (isFirst) {
          title = `First financial accounts filed (FY ${record.financialYear})`;
          summary = `Revenue ${formatCompactInr(record.revenueInr)}, ${isLoss ? "net loss" : "net profit"} ${formatCompactInr(record.profitInr)}.`;
          highlightTone = isLoss ? "loss" : "confirmed";
        } else if (isLoss) {
          title = `FY ${record.financialYear} accounts filed — net loss reported`;
          summary = `Revenue ${formatCompactInr(record.revenueInr)}, net loss ${formatCompactInr(record.profitInr)}.`;
          highlightTone = "loss";
        } else if (revGrowth !== null && revGrowth <= ANOMALY_THRESHOLDS.significantRevenueDeclinePct) {
          title = `FY ${record.financialYear} accounts filed — significant revenue decline`;
          summary = `Revenue reported as ${formatCompactInr(record.revenueInr)} (${revGrowth}% vs prior FY), profit ${formatCompactInr(record.profitInr)}.`;
          highlightTone = "warning";
        } else if (
          revGrowth !== null &&
          revGrowth >= ANOMALY_THRESHOLDS.unusualRevenueGrowthPct &&
          yearMetrics?.consecutiveYoY?.possibleUnitError
        ) {
          title = `FY ${record.financialYear} accounts filed — substantial revenue recovery`;
          summary = `Revenue reached ${formatCompactInr(record.revenueInr, { maxDecimals: 3 })} (+${revGrowth.toLocaleString("en-IN")}% vs prior FY), profit ${formatCompactInr(record.profitInr)}.`;
          highlightTone = "positive";
        } else {
          title = `FY ${record.financialYear} financial accounts filed`;
          summary = `Revenue ${formatCompactInr(record.revenueInr, { maxDecimals: 3 })}, profit ${formatCompactInr(record.profitInr)}.`;
        }

        detailItems.push(
          { label: "Financial Year", value: record.financialYear ? `FY ${record.financialYear}` : "—" },
          { label: "Revenue (INR)", value: formatCurrency(record.revenueInr) || "—" },
          { label: isLoss ? "Net Loss (INR)" : "Net Profit (INR)", value: formatCurrency(record.profitInr) || "—" },
          { label: "Source Unit", value: record.unit || "rupees" },
          {
            label: "Statement Status",
            value: record.isRevised
              ? "Revised (Active)"
              : isSuperseded
              ? `Original (Superseded by ${revGroup?.selectedFilingId})`
              : "Reported",
          }
        );
        break;
      }

      default:
        summary = record.note || `Filing ${record.id} recorded.`;
    }

    if (linkedDuplicates.length > 0) {
      detailItems.push({
        label: "Duplicate Check",
        value: `${linkedDuplicates.length} exact duplicate excluded from calculations`,
      });
    }

    return {
      id: `tl-${record.id || record.originalIndex}`,
      filingId: record.id,
      date: record.filedDate,
      rawDate: record.dateInfo?.original ?? record.filedDate,
      dateWasConverted: Boolean(record.dateInfo?.wasConverted),
      year: filingYear,
      form: record.form,
      financialYear: record.financialYear,
      category,
      categoryLabel: badgeText,
      title,
      summary,
      detailItems,
      highlightTone,
      hasDataWarning: dataWarnings.length > 0,
      hasObservation: observations.length > 0,
      dataWarnings,
      observations,
      isRevised: record.isRevised,
      isSuperseded,
      excludedDuplicates: linkedDuplicates,
      originalJson: record.original,
    };
  });

  // Director profiles (do not assume ongoing office without latest records)
  const directorMap = new Map();
  for (const evt of directorChanges.history) {
    const existing = directorMap.get(evt.directorName) || {
      name: evt.directorName,
      isInitial: false,
      joinedDate: null,
      joinedFilingId: null,
      leftDate: null,
      leftFilingId: null,
      events: [],
    };
    if (evt.action === "appointed_at_incorporation") {
      existing.isInitial = true;
      existing.joinedDate = evt.date;
      existing.joinedFilingId = evt.filingId;
    } else if (evt.action === "joined") {
      existing.joinedDate = evt.date;
      existing.joinedFilingId = evt.filingId;
    } else if (evt.action === "left") {
      existing.leftDate = evt.date;
      existing.leftFilingId = evt.filingId;
    }
    existing.events.push(evt);
    directorMap.set(evt.directorName, existing);
  }

  const directorProfiles = [...directorMap.values()].map((dir) => {
    let statusSummary = "Role updated";
    let statusKey = "active_per_records";
    if (dir.isInitial && dir.leftDate) {
      statusSummary = "Joined at incorporation, later departed";
      statusKey = "departed";
    } else if (dir.isInitial) {
      statusSummary = "Initial director";
    } else if (dir.joinedDate && dir.leftDate) {
      statusSummary = "Joined and later departed";
      statusKey = "departed";
    } else if (dir.joinedDate) {
      const dt = new Date(`${dir.joinedDate}T00:00:00Z`);
      const monthYear = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(dt);
      statusSummary = `Joined in ${monthYear}`;
    }

    return {
      ...dir,
      statusKey,
      statusSummary,
      knownActive: !dir.leftDate,
    };
  });

  // Funding and loan activity summary (share allotment strictly non-revenue)
  const incorporation = uniqueRecords.find((r) => r.formKey === "incorporation") || null;
  const shareAllotments = uniqueRecords.filter((r) => r.formKey === "share allotment");
  const loanRegistrations = uniqueRecords.filter((r) => r.formKey === "loan registered");
  const loanRepayments = uniqueRecords.filter((r) => r.formKey === "loan repaid");

  const fundingAndLoans = {
    initialCapital: incorporation
      ? {
          filingId: incorporation.id,
          date: incorporation.filedDate,
          amountInr: incorporation.capitalInr,
          formatted: formatCurrency(incorporation.capitalInr),
          compact: formatCompactInr(incorporation.capitalInr),
        }
      : null,
    shareAllotments: shareAllotments.map((s) => ({
      filingId: s.id,
      date: s.filedDate,
      shares: s.shares,
      amountInr: s.raisedInr,
      formatted: formatCurrency(s.raisedInr),
      compact: formatCompactInr(s.raisedInr),
    })),
    loansRegistered: loanRegistrations.map((l) => ({
      filingId: l.id,
      date: l.filedDate,
      lender: l.lender,
      amountInr: l.loanAmountInr,
      formatted: formatCurrency(l.loanAmountInr),
      compact: formatCompactInr(l.loanAmountInr),
    })),
    loansRepaid: loanRepayments.map((l) => ({
      filingId: l.id,
      date: l.filedDate,
      lender: l.lender,
      amountInr: l.loanAmountInr,
      formatted: formatCurrency(l.loanAmountInr),
      compact: formatCompactInr(l.loanAmountInr),
    })),
    inconsistencies: loanValidation.inconsistencies || [],
  };

  // Filing Explorer rows (unique cleaned dataset; duplicate originals remain attached for audit)
  const filingExplorerRows = uniqueRecords.map((record) => {
    const category = classifyFilingCategory(record.formKey);
    const linkedDuplicates = duplicatesByKeptId.get(record.id) || [];
    const filingAnomalies = anomaliesByFilingId.get(record.id) || [];
    const hasDataIssue = filingAnomalies.some((a) => a.classification === "data_issue");
    const isSuperseded = supersededIds.has(record.id);

    let statusLabel = "Verified";
    let statusTone = "positive";
    if (record.isRevised) {
      statusLabel = "Revised (Active)";
      statusTone = "info";
    } else if (isSuperseded) {
      statusLabel = "Original (Superseded)";
      statusTone = "neutral";
    } else if (hasDataIssue) {
      statusLabel = "Data Warning";
      statusTone = "warning";
    } else if (!record.isValid) {
      statusLabel = "Invalid";
      statusTone = "danger";
    }

    return {
      id: record.id || "—",
      form: record.form || "—",
      filedDate: record.filedDate,
      rawDate: record.dateInfo?.original ?? null,
      dateWasConverted: Boolean(record.dateInfo?.wasConverted),
      financialYear: record.financialYear,
      category,
      categoryLabel: getCategoryLabel(category),
      statusLabel,
      statusTone,
      isRevised: record.isRevised,
      isSuperseded,
      hasDataIssue,
      excludedDuplicatesCount: linkedDuplicates.length,
      excludedDuplicates: linkedDuplicates,
      originalJson: record.original,
      normalizedSummary: {
        revenueInr: record.revenueInr,
        profitInr: record.profitInr,
        capitalInr: record.capitalInr,
        raisedInr: record.raisedInr,
        loanAmountInr: record.loanAmountInr,
        sourceUnit: record.unit,
      },
    };
  });

  const explorerFiscalYears = [
    ...new Set(filingExplorerRows.map((r) => r.financialYear).filter(Boolean)),
  ].sort((a, b) => (parseFiscalYear(a) ?? 0) - (parseFiscalYear(b) ?? 0));

  return {
    timeline,
    timelineYears: [...new Set(timeline.map((e) => e.year))].sort(),
    directorProfiles,
    knownCurrentDirectors: directorChanges.currentDirectors || [],
    fundingAndLoans,
    revisedComparisons: revisedGroups.filter((g) => g.hasRevision),
    filingExplorerRows,
    explorerFiscalYears,
    excludedDuplicatesCount: excludedDuplicates.length,
  };
}

/* ==========================================================================
   12. Risk & Business Insights + Data Quality Report Builder
   ========================================================================== */
function formatReferenceLabel(fy, filingId) {
  const parts = [];
  if (fy) parts.push(`FY ${fy}`);
  if (filingId) parts.push(filingId);
  return parts.join(" · ") || "Dataset";
}

function getSeverityLabel(severity) {
  if (severity === "high") return "High";
  if (severity === "medium") return "Medium";
  return "Informational";
}

/**
 * Generates structured, reusable Risk & Business Insights findings and a
 * detailed Data Quality Report strictly from processed filing data.
 * Never hardcodes percentages, never labels anomalies as fraud, and never
 * invents missing financial information.
 */
export function buildRiskAndQualityReport(model, analytics, story = null) {
  const findings = [];
  const available = analytics?.availableYears || [];
  const missing = analytics?.missingYears || [];
  const revisions = model?.originalAndRevisedRecords || [];
  const loanInconsistencies = model?.loanValidation?.inconsistencies || [];
  const directorHistory = model?.directorChanges?.history || [];
  const uniqueFilings = model?.filings || [];
  const excludedDuplicates = model?.excludedDuplicates || [];
  const dq = model?.dataQualitySummary || {};
  const normActions = dq.normalizationActions || [];

  // --- A. FINANCIAL PERFORMANCE ---
  // 1. Initial financial loss -> move to profitability
  if (available.length >= 2) {
    const first = available[0];
    const second = available[1];
    if (first.profitInr !== null && first.profitInr < 0 && second.profitInr !== null && second.profitInr > 0) {
      findings.push({
        id: `finding-initial-loss-${first.fiscalYear}`,
        severity: "informational",
        severityLabel: "Informational",
        category: "financial",
        categoryLabel: "Financial",
        title: `Initial loss in FY ${first.fiscalYear} followed by profitability`,
        whatHappened: `FY ${first.fiscalYear} reported a net loss of ${formatCurrency(first.profitInr)} (${formatCompactInr(first.profitInr)}) on revenue of ${formatCurrency(first.revenueInr)}. In FY ${second.fiscalYear}, the company moved into profitability with a net profit of ${formatCurrency(second.profitInr)} (${formatCompactInr(second.profitInr)}).`,
        whyItMatters: "Early-stage losses followed by a positive profit turn can reflect initial setup costs and operating ramp-up rather than ongoing weakness.",
        howHandled: "Retained both normalized INR results in chronological order and plotted the loss below the zero baseline for visibility.",
        reference: `FY ${first.fiscalYear} – ${second.fiscalYear} · ${first.filingId}, ${second.filingId}`,
      });
    }
  }

  // 2. Subsequent loss after a profitable year
  for (let i = 2; i < available.length; i += 1) {
    const prev = available[i - 1];
    const curr = available[i];
    if (curr.profitInr !== null && curr.profitInr < 0) {
      const swingInr = prev.profitInr !== null ? roundToTwo(curr.profitInr - prev.profitInr) : null;
      const priorText =
        prev.profitInr !== null && prev.profitInr > 0
          ? `, reversing from a profit of ${formatCurrency(prev.profitInr)} (${formatCompactInr(prev.profitInr)}) in FY ${prev.fiscalYear} (a net swing of ${formatCurrency(swingInr)})`
          : "";
      findings.push({
        id: `finding-subsequent-loss-${curr.fiscalYear}`,
        severity: "high",
        severityLabel: "High",
        category: "financial",
        categoryLabel: "Financial",
        title: `Net loss reported in FY ${curr.fiscalYear}`,
        whatHappened: `FY ${curr.fiscalYear} reported a net loss of ${formatCurrency(curr.profitInr)} (${formatCompactInr(curr.profitInr)}) on revenue of ${formatCurrency(curr.revenueInr)}${priorText}.`,
        whyItMatters: "A return to a sizable loss after profitable operations warrants reviewing cost pressures, working capital, or exceptional items in the full audited accounts.",
        howHandled: "Flagged as a high-priority financial observation and highlighted below the zero line in profit and margin charts without implying insolvency.",
        reference: formatReferenceLabel(curr.fiscalYear, curr.filingId),
      });
    }
  }

  // 3. Significant revenue decline (consecutive YoY)
  for (const row of analytics?.enrichedYears || []) {
    const yoy = row.consecutiveYoY;
    if (!yoy || yoy.revenueGrowthPct === null) continue;

    if (yoy.revenueGrowthPct <= ANOMALY_THRESHOLDS.significantRevenueDeclinePct) {
      const prevRow = (analytics?.enrichedYears || []).find(
        (r) => r.fiscalYear === yoy.comparedToFiscalYear
      );
      const unitHint = yoy.possibleUnitError
        ? ` The underlying filing (${row.filingId}) reports unit "${row.originalUnit}" while FY ${yoy.comparedToFiscalYear} reports "${prevRow?.originalUnit || "a larger scale"}", so a unit-labeling mismatch should be checked before interpreting this as an operating drop.`
        : "";
      findings.push({
        id: `finding-rev-decline-${row.fiscalYear}`,
        severity: "high",
        severityLabel: "High",
        category: "financial",
        categoryLabel: "Financial",
        title: `Unusually large revenue decline in FY ${row.fiscalYear} (${yoy.revenueGrowthPct}%)`,
        whatHappened: `Normalized revenue moved from ${formatCurrency(prevRow?.revenueInr)} (${formatCompactInr(prevRow?.revenueInr, { maxDecimals: 3 })}) in FY ${yoy.comparedToFiscalYear} to ${formatCurrency(row.revenueInr)} (${formatCompactInr(row.revenueInr, { maxDecimals: 3 })}) in FY ${row.fiscalYear} — a change of ${yoy.revenueGrowthPct}% (${formatCurrency(yoy.revenueDeltaInr)}).${unitHint}`,
        whyItMatters: "A movement of this magnitude significantly distorts multi-year comparisons. It is a statistical observation requiring source verification, not proof of fraud or financial distress.",
        howHandled: "Kept the original reported unit unchanged, converted faithfully to INR, and surfaced an audit verification note instead of auto-correcting the filing.",
        reference: `FY ${yoy.comparedToFiscalYear} → ${row.fiscalYear} · ${prevRow?.filingId || "—"}, ${row.filingId}`,
      });
    }
  }

  // 4. Substantial revenue recovery / sharp growth after a decline
  for (let i = 1; i < available.length; i += 1) {
    const curr = available[i];
    const yoy = curr.consecutiveYoY;
    const prev = available[i - 1];
    if (
      yoy &&
      yoy.revenueGrowthPct !== null &&
      yoy.revenueGrowthPct >= ANOMALY_THRESHOLDS.unusualRevenueGrowthPct &&
      prev.consecutiveYoY?.revenueGrowthPct !== null &&
      prev.consecutiveYoY.revenueGrowthPct <= ANOMALY_THRESHOLDS.significantRevenueDeclinePct
    ) {
      const unitHint = yoy.possibleUnitError
        ? ` Because FY ${prev.fiscalYear} may reflect a different unit scale, confirm the raw filing before citing this percentage as organic growth.`
        : "";
      findings.push({
        id: `finding-rev-recovery-${curr.fiscalYear}`,
        severity: "informational",
        severityLabel: "Informational",
        category: "financial",
        categoryLabel: "Financial",
        title: `Revenue recovery in FY ${curr.fiscalYear} (+${yoy.revenueGrowthPct.toLocaleString("en-IN")}%)`,
        whatHappened: `Reported revenue in FY ${curr.fiscalYear} reached ${formatCurrency(curr.revenueInr)} (${formatCompactInr(curr.revenueInr, { maxDecimals: 3 })}), up by ${formatCurrency(yoy.revenueDeltaInr)} (+${yoy.revenueGrowthPct.toLocaleString("en-IN")}%) from ${formatCurrency(prev.revenueInr)} (${formatCompactInr(prev.revenueInr, { maxDecimals: 3 })}) in FY ${prev.fiscalYear}.${unitHint}`,
        whyItMatters: "Demonstrates peak reported top-line scale and profitability for the latest year while reinforcing the need to confirm FY " + prev.fiscalYear + " comparability.",
        howHandled: "Calculated dynamically from normalized INR totals and displayed with a scale-check advisory badge in KPI and chart views.",
        reference: `FY ${prev.fiscalYear} → ${curr.fiscalYear} · ${prev.filingId}, ${curr.filingId}`,
      });
    }
  }

  // --- B. FINANCIAL FILING OBSERVATIONS ---
  // 5. Revised financial accounts
  for (const rev of revisions.filter((r) => r.hasRevision)) {
    const revDelta = rev.deltas?.revenueDeltaInr ?? 0;
    const profDelta = rev.deltas?.profitDeltaInr ?? 0;
    const orig = rev.original;
    const sel = rev.selected;
    findings.push({
      id: `finding-revised-${rev.financialYear}`,
      severity: "medium",
      severityLabel: "Medium",
      category: "filing",
      categoryLabel: "Filing Issues",
      title: `Revised financial accounts filed for FY ${rev.financialYear}`,
      whatHappened: `FY ${rev.financialYear} has both an original filing (${orig?.id || "—"}: revenue ${formatCompactInr(orig?.revenueInr)}, profit ${formatCompactInr(orig?.profitInr)}) and a revised filing (${sel.id}: revenue ${formatCompactInr(sel.revenueInr)}, profit ${formatCompactInr(sel.profitInr)}). Revenue changed by ${revDelta >= 0 ? "+" : ""}${formatCompactInr(revDelta)} and profit changed by ${profDelta >= 0 ? "+" : ""}${formatCompactInr(profDelta)}.`,
      whyItMatters: "Using superseded figures or summing both statements together would misstate historical performance and growth calculations.",
      howHandled: `Selected revised filing ${sel.id} as the authoritative dataset for charts and KPIs while preserving original filing ${orig?.id || "—"} for side-by-side audit comparison.`,
      reference: `FY ${rev.financialYear} · ${orig?.id || "—"} & ${sel.id}`,
    });
  }

  // 6. Missing financial years
  for (const fy of missing) {
    findings.push({
      id: `finding-missing-fy-${fy.fiscalYear}`,
      severity: "medium",
      severityLabel: "Medium",
      category: "filing",
      categoryLabel: "Filing Issues",
      title: `Missing financial accounts for FY ${fy.fiscalYear}`,
      whatHappened: `No accounts filing is present for FY ${fy.fiscalYear} between the earliest and latest reported financial years in the dataset.`,
      whyItMatters: "Missing records create a blind spot in continuity. They do not imply that the company had zero revenue, zero profit, or stopped operating.",
      howHandled: "Marked FY " + fy.fiscalYear + " as unavailable (null), left an explicit gap on charts, and excluded the adjacent jump from consecutive YoY growth calculations.",
      reference: `FY ${fy.fiscalYear}`,
    });
  }

  // --- C. LOAN CHRONOLOGY WARNING ---
  for (const loanIssue of loanInconsistencies) {
    const regDateFormatted = formatDate(loanIssue.registrationDate) || loanIssue.registrationDate;
    const repDateFormatted = formatDate(loanIssue.repaymentDate) || loanIssue.repaymentDate;
    findings.push({
      id: `finding-loan-chrono-${loanIssue.repaymentFilingId}`,
      severity: "high",
      severityLabel: "High",
      category: "filing",
      categoryLabel: "Filing Issues",
      title: "Loan repayment appears before loan registration",
      whatHappened: `Repayment filing ${loanIssue.repaymentFilingId} (${repDateFormatted}) for ${loanIssue.lender || "lender"} (${formatCurrency(loanIssue.amountInr)}) appears ${loanIssue.daysBeforeRegistration} days earlier than registration filing ${loanIssue.registrationFilingId} (${regDateFormatted}).`,
      whyItMatters: "This is a chronological inconsistency requiring document verification. It should not be interpreted as evidence that the company literally repaid a loan before borrowing it — filing delays or date entry errors are also possible.",
      howHandled: "Preserved original filing dates and order untouched and flagged both records for manual verification.",
      reference: `${loanIssue.registrationFilingId} & ${loanIssue.repaymentFilingId}`,
    });
  }

  // --- D. COMPANY STRUCTURE ---
  // 8. Director changes (grouped by date)
  const dirChangesNonIncorp = directorHistory.filter((e) => e.action === "left" || e.action === "joined");
  if (dirChangesNonIncorp.length > 0) {
    const byDate = new Map();
    for (const evt of dirChangesNonIncorp) {
      const list = byDate.get(evt.date) || [];
      list.push(evt);
      byDate.set(evt.date, list);
    }

    for (const [date, events] of byDate.entries()) {
      const leftNames = events.filter((e) => e.action === "left").map((e) => e.directorName);
      const joinedNames = events.filter((e) => e.action === "joined").map((e) => e.directorName);
      const filingIds = [...new Set(events.map((e) => e.filingId))].join(", ");
      const dt = new Date(`${date}T00:00:00Z`);
      const monthYear = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(dt);
      const summaryParts = [];
      if (leftNames.length) summaryParts.push(`${leftNames.join(", ")} departed`);
      if (joinedNames.length) summaryParts.push(`${joinedNames.join(", ")} joined`);

      findings.push({
        id: `finding-director-change-${date}`,
        severity: "informational",
        severityLabel: "Informational",
        category: "structure",
        categoryLabel: "Company Structure",
        title: `Board composition changed in ${monthYear}`,
        whatHappened: `On ${formatDate(date)}, ${summaryParts.join(" and ")}.`,
        whyItMatters: "Tracking director transitions helps stakeholders understand governance continuity and signatory changes over time.",
        howHandled: "Built a chronological director change ledger preserving exact director names without assuming indefinite ongoing tenure.",
        reference: filingIds,
      });
    }
  }

  // 9. Shareholder count change across available annual returns
  const returnsSorted = uniqueFilings
    .filter((r) => r.formKey === "annual return" && r.shareholders !== null)
    .slice()
    .sort((a, b) => (a.filedDate || "").localeCompare(b.filedDate || ""));
  if (returnsSorted.length >= 2) {
    const earliestReturn = returnsSorted[0];
    const latestReturn = returnsSorted[returnsSorted.length - 1];
    if (latestReturn.shareholders !== earliestReturn.shareholders) {
      findings.push({
        id: `finding-shareholders-${latestReturn.id}`,
        severity: "informational",
        severityLabel: "Informational",
        category: "structure",
        categoryLabel: "Company Structure",
        title: `Shareholder count changed from ${earliestReturn.shareholders} to ${latestReturn.shareholders}`,
        whatHappened: `Available annual returns show ${earliestReturn.shareholders} shareholder(s) in FY ${earliestReturn.financialYear} (${earliestReturn.id}) and ${latestReturn.shareholders} shareholder(s) in FY ${latestReturn.financialYear} (${latestReturn.id}).`,
        whyItMatters: "This reflects a change in the total count of shareholders, not the exact shareholding percentages, voting rights, or ownership distribution.",
        howHandled: "Reported strictly as a count comparison from annual return records without inferring stake sizes.",
        reference: `FY ${earliestReturn.financialYear} – ${latestReturn.financialYear} · ${earliestReturn.id}, ${latestReturn.id}`,
      });
    }
  }

  // --- DATA QUALITY ISSUES TABLE (Dynamically derived) ---
  const dateNormalizations = normActions.filter((a) => a.type === "date_normalized");
  const currencyNormalizations = normActions.filter((a) => a.type === "unit_normalized");
  const qualityIssuesTable = [];

  if (excludedDuplicates.length > 0) {
    qualityIssuesTable.push({
      issue: "Duplicate",
      affectedRecord: [...new Set(excludedDuplicates.map((d) => d.filingId))].join(", "),
      detection: "Identical duplicate filing detected via ID and normalized content fingerprint",
      handling: "Count once in cleaned results; excluded payload preserved for audit",
      tone: "warning",
    });
  }

  if (dateNormalizations.length > 0) {
    qualityIssuesTable.push({
      issue: "Date format",
      affectedRecord: [...new Set(dateNormalizations.map((a) => a.filingId))].join(", "),
      detection: "Different date representations detected (e.g. DD/MM/YYYY vs YYYY-MM-DD)",
      handling: "Normalize valid dates to ISO YYYY-MM-DD while preserving raw strings",
      tone: "info",
    });
  }

  const distinctUnits = [
    ...new Set(
      uniqueFilings
        .filter((r) => r.formKey === "accounts" && r.unit)
        .map((r) => r.unit)
    ),
  ];
  if (distinctUnits.length > 1) {
    qualityIssuesTable.push({
      issue: "Mixed currency units",
      affectedRecord: "Accounts filings",
      detection: `Multiple units reported: ${distinctUnits.join(", ")}`,
      handling: "Convert all financial values to normalized INR",
      tone: "info",
    });
  }

  for (const rev of revisions.filter((r) => r.hasRevision)) {
    qualityIssuesTable.push({
      issue: "Revised accounts",
      affectedRecord: `${rev.original?.id || "—"} and ${rev.selectedFilingId}`,
      detection: `Revised filing identified for FY ${rev.financialYear}`,
      handling: "Use revised values in main dashboard; preserve original for comparison",
      tone: "info",
    });
  }

  for (const fy of missing) {
    qualityIssuesTable.push({
      issue: "Missing accounts",
      affectedRecord: `FY ${fy.fiscalYear}`,
      detection: "No accounts filing available between earliest and latest reported years",
      handling: "Mark unavailable (never zero); exclude from consecutive YoY growth",
      tone: "warning",
    });
  }

  for (const loanIssue of loanInconsistencies) {
    qualityIssuesTable.push({
      issue: "Loan chronology",
      affectedRecord: `${loanIssue.registrationFilingId} and ${loanIssue.repaymentFilingId}`,
      detection: `Filing dates conflict (${loanIssue.daysBeforeRegistration} days out of sequence)`,
      handling: "Flag for verification without altering or rearranging dates",
      tone: "danger",
    });
  }

  const severityCounts = {
    high: findings.filter((f) => f.severity === "high").length,
    medium: findings.filter((f) => f.severity === "medium").length,
    informational: findings.filter((f) => f.severity === "informational").length,
  };

  const categoryCounts = {
    financial: findings.filter((f) => f.category === "financial").length,
    filing: findings.filter((f) => f.category === "filing").length,
    structure: findings.filter((f) => f.category === "structure").length,
  };

  return {
    findings,
    severityCounts,
    categoryCounts,
    qualityMetrics: {
      totalInputRecords: dq.totalRecordsReceived ?? 0,
      validRecords: dq.validRecords ?? 0,
      duplicateRecords: dq.duplicateRecords ?? 0,
      invalidRecords: dq.invalidRecords ?? 0,
      revisedRecords: dq.revisedRecords ?? 0,
      missingFinancialYearsCount: missing.length,
      missingFinancialYears: missing.map((m) => m.fiscalYear),
      dateNormalizationActions: dateNormalizations.length,
      currencyNormalizationActions: currencyNormalizations.length,
      flaggedAnomalies: dq.totalAnomalies ?? 0,
    },
    qualityIssuesTable,
    transparencyPrinciples: [
      {
        title: "Original records are preserved",
        detail: "The raw data/filings.json input is never mutated. Every original filing ID, raw date string, reported unit, and JSON payload remains accessible inside the Filing Explorer audit view.",
      },
      {
        title: "Exact duplicate records are excluded from cleaned calculations",
        detail: "When filings share the same ID or normalized content (such as differing date representations for the same record), only one copy enters calculations while excluded copies remain recorded.",
      },
      {
        title: "Financial figures are converted into INR",
        detail: "Rupees (×1), lakhs (×100,000), and crores (×10,000,000) are normalized into exact INR before performing comparisons, growth percentages, or chart plotting.",
      },
      {
        title: "Revised financial filings take precedence",
        detail: "When both original and explicitly revised accounts exist for the same financial year, revised figures drive primary charts and KPIs. Original and revised figures are never summed.",
      },
      {
        title: "Missing financial years are never treated as zero",
        detail: "Absent fiscal years are represented as null/unavailable gaps on charts and excluded from consecutive year-over-year growth comparisons.",
      },
      {
        title: "Suspicious records are flagged rather than silently corrected",
        detail: "Date conflicts (such as loan repayment appearing before registration) and unusual scale swings are surfaced explicitly for human verification instead of being auto-edited.",
      },
      {
        title: "Unusual financial movements are observations, not proof of wrongdoing",
        detail: "Statistical flags highlight areas worth reviewing with primary source documents and professional advice — never conclusions of fraud or distress.",
      },
    ],
  };
}
