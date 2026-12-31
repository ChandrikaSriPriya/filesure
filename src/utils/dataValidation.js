import { resolveUnitMultiplier } from './unitNormalization.js';
import {
  FINANCIAL_FORM_TYPES,
  FORM_EXPECTED_FIELDS,
} from '../data/companyData.js';

/**
 * Rule-based structural and field validation for Indian MCA-style filing records.
 *
 * Checks:
 * - Missing filing IDs
 * - Invalid or missing dates (plus non-ISO format notices)
 * - Missing or non-numeric financial values
 * - Unsupported or missing financial units
 * - Invalid financial year formats (distinguishing intentional null FY on events)
 * - Incomplete filing records
 */

const FINANCIAL_YEAR_RE = /^(\d{4})-(\d{2})$/;

const PERIODIC_FORMS = new Set(['Accounts', 'Annual return']);

export function validateFinancialYearFormat(fy) {
  if (fy === null || fy === undefined) {
    return { valid: true, isNull: true, reason: null, startYear: null, endYear: null };
  }

  if (typeof fy !== 'string' || !fy.trim()) {
    return {
      valid: false,
      isNull: false,
      reason: 'empty_financial_year',
      startYear: null,
      endYear: null,
    };
  }

  const trimmed = fy.trim();
  const match = FINANCIAL_YEAR_RE.exec(trimmed);
  if (!match) {
    return {
      valid: false,
      isNull: false,
      reason: 'malformed_financial_year',
      startYear: null,
      endYear: null,
    };
  }

  const startYear = Number(match[1]);
  const endTwoDigit = Number(match[2]);
  const expectedEndTwoDigit = (startYear + 1) % 100;

  if (endTwoDigit !== expectedEndTwoDigit) {
    return {
      valid: false,
      isNull: false,
      reason: 'non_consecutive_financial_year',
      startYear,
      endYear: null,
    };
  }

  return {
    valid: true,
    isNull: false,
    reason: null,
    startYear,
    endYear: startYear + 1,
  };
}

function isBlankValue(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string' && value.trim() === '') return true;
  if (Array.isArray(value) && value.length === 0) return true;
  return false;
}

/**
 * Validates every annotated filing record without mutating the source dataset.
 * Returns detailed check buckets and standardized insight objects.
 */
export function validateFilingsDataset(annotatedFilings = []) {
  const missingFilingIds = [];
  const invalidDates = [];
  const nonIsoDates = [];
  const missingFinancialValues = [];
  const unsupportedUnits = [];
  const invalidFinancialYears = [];
  const incompleteRecords = [];
  const insights = [];

  for (const item of annotatedFilings) {
    const raw = item.raw ?? {};
    const filingLabel = item.filingId ?? `row_${item.originalIndex + 1}`;
    const isFinancial = FINANCIAL_FORM_TYPES.has(item.form);
    const isPeriodic = PERIODIC_FORMS.has(item.form);

    // 1. Missing filing ID
    if (!item.filingId) {
      missingFilingIds.push({
        originalIndex: item.originalIndex,
        form: item.form,
        filedRaw: item.filedRaw,
      });
      insights.push({
        id: `val_missing_id_row_${item.originalIndex + 1}`,
        category: 'Missing Data',
        severity: 'High',
        title: `Missing filing ID at record #${item.originalIndex + 1}`,
        description: `Record #${item.originalIndex + 1} (${item.form ?? 'unknown form'}) does not contain a filing ID.`,
        affectedFilings: [filingLabel],
        actionTaken:
          'Assigned a temporary internal row index so the record remains traceable without altering source data.',
        recommendation:
          'Verify the original MCA filing acknowledgment number and add the missing ID to the source dataset.',
        requiresHumanReview: true,
      });
    }

    // 2. Invalid or missing dates
    if (!item.parsedDate?.valid) {
      invalidDates.push({
        originalIndex: item.originalIndex,
        filingId: filingLabel,
        form: item.form,
        filedRaw: item.filedRaw,
        format: item.parsedDate?.format ?? 'missing',
      });
      insights.push({
        id: `val_invalid_date_${filingLabel}_${item.originalIndex}`,
        category: 'Chronology',
        severity: 'High',
        title: `Invalid or missing filing date on ${filingLabel}`,
        description: `Filing ${filingLabel} (${item.form ?? 'unknown form'}) has an unparseable or missing date value: ${JSON.stringify(item.filedRaw)}.`,
        affectedFilings: [filingLabel],
        actionTaken:
          'Preserved the raw date value and excluded this filing from date-order comparisons.',
        recommendation:
          'Confirm the actual filing date from the original ROC filing receipt.',
        requiresHumanReview: true,
      });
    } else if (item.parsedDate.format !== 'YYYY-MM-DD') {
      nonIsoDates.push({
        originalIndex: item.originalIndex,
        filingId: filingLabel,
        form: item.form,
        filedRaw: item.filedRaw,
        detectedFormat: item.parsedDate.format,
        parsedIso: item.parsedDate.iso,
      });
    }

    // 3. Financial year validation
    const fyCheck = validateFinancialYearFormat(item.financialYear);
    if (!fyCheck.valid) {
      invalidFinancialYears.push({
        originalIndex: item.originalIndex,
        filingId: filingLabel,
        form: item.form,
        financialYear: item.financialYear,
        reason: fyCheck.reason,
      });
      insights.push({
        id: `val_invalid_fy_${filingLabel}_${item.originalIndex}`,
        category: 'Missing Data',
        severity: 'High',
        title: `Invalid financial year on ${filingLabel}`,
        description: `Filing ${filingLabel} (${item.form}) specifies an invalid financial_year value: ${JSON.stringify(item.financialYear)} (${fyCheck.reason}).`,
        affectedFilings: [filingLabel],
        actionTaken:
          'Preserved the original value and excluded this record from FY-grouped series until verified.',
        recommendation:
          'Verify the intended Indian financial year format (YYYY-YY, e.g., 2021-22).',
        requiresHumanReview: true,
      });
    } else if (isPeriodic && fyCheck.isNull) {
      incompleteRecords.push({
        originalIndex: item.originalIndex,
        filingId: filingLabel,
        form: item.form,
        missingFields: ['financial_year'],
        reason: 'Periodic filing requires a financial_year',
      });
      insights.push({
        id: `val_null_fy_periodic_${filingLabel}_${item.originalIndex}`,
        category: 'Missing Data',
        severity: 'High',
        title: `Missing financial year on periodic filing ${filingLabel}`,
        description: `${item.form} filing ${filingLabel} has financial_year set to null, even though periodic filings should identify their reporting year.`,
        affectedFilings: [filingLabel],
        actionTaken:
          'Kept financial_year as null and did not infer a year automatically.',
        recommendation:
          'Confirm the reporting period covered by this filing from the original document.',
        requiresHumanReview: true,
      });
    }

    // 4. Financial-specific checks (values & units)
    if (isFinancial) {
      const missingMetrics = [];
      if (typeof raw.revenue !== 'number' || !Number.isFinite(raw.revenue)) {
        missingMetrics.push('revenue');
      }
      if (typeof raw.profit !== 'number' || !Number.isFinite(raw.profit)) {
        missingMetrics.push('profit');
      }

      if (missingMetrics.length > 0) {
        missingFinancialValues.push({
          originalIndex: item.originalIndex,
          filingId: filingLabel,
          financialYear: item.financialYear,
          missingMetrics,
        });
        insights.push({
          id: `val_missing_metrics_${filingLabel}_${item.originalIndex}`,
          category: 'Missing Data',
          severity: 'High',
          title: `Missing financial figure(s) in ${filingLabel}`,
          description: `Accounts filing ${filingLabel} (FY ${item.financialYear ?? 'unknown'}) is missing valid numeric value(s) for: ${missingMetrics.join(', ')}.`,
          affectedFilings: [filingLabel],
          actionTaken:
            'Left missing metric(s) as null and never defaulted them to zero.',
          recommendation:
            'Check the original audited P&L statement and populate the missing figure(s).',
          requiresHumanReview: true,
        });
      }

      const unitCheck = resolveUnitMultiplier(raw.unit);
      if (!unitCheck.supported) {
        unsupportedUnits.push({
          originalIndex: item.originalIndex,
          filingId: filingLabel,
          financialYear: item.financialYear,
          rawUnit: raw.unit ?? null,
          reason: unitCheck.reason,
        });
        insights.push({
          id: `val_unsupported_unit_${filingLabel}_${item.originalIndex}`,
          category: 'Financial',
          severity: 'Critical',
          title: `Unsupported or missing reporting unit in ${filingLabel}`,
          description: `Accounts filing ${filingLabel} (FY ${item.financialYear ?? 'unknown'}) specifies unit ${JSON.stringify(raw.unit)} (${unitCheck.reason}).`,
          affectedFilings: [filingLabel],
          actionTaken:
            'Preserved original figures untouched and skipped INR conversion to avoid guessing scale.',
          recommendation:
            'Confirm whether the filing reports in rupees, lakhs, or crores and update the unit metadata.',
          requiresHumanReview: true,
        });
      }
    }

    // 5. Incomplete record check (excluding intentional null FY on non-periodic corporate events)
    const expectedFields = FORM_EXPECTED_FIELDS[item.form] ?? ['id', 'form', 'filed'];
    const requiredMissing = expectedFields.filter((field) => {
      if (field === 'financial_year' && !isPeriodic) return false;
      return isBlankValue(raw[field]);
    });

    if (requiredMissing.length > 0 && !isFinancial) {
      incompleteRecords.push({
        originalIndex: item.originalIndex,
        filingId: filingLabel,
        form: item.form,
        missingFields: requiredMissing,
      });
      insights.push({
        id: `val_incomplete_record_${filingLabel}_${item.originalIndex}`,
        category: 'Missing Data',
        severity: 'Medium',
        title: `Incomplete filing record ${filingLabel}`,
        description: `${item.form ?? 'Unknown'} filing ${filingLabel} is missing expected field(s): ${requiredMissing.join(', ')}.`,
        affectedFilings: [filingLabel],
        actionTaken:
          'Retained the original record intact without fabricating placeholder values.',
        recommendation:
          'Review the source MCA document to populate the missing attribute(s).',
        requiresHumanReview: true,
      });
    }
  }

  // Informational note summarizing any non-ISO date formats recognized
  if (nonIsoDates.length > 0) {
    const affectedIds = Array.from(new Set(nonIsoDates.map((d) => d.filingId)));
    const detail = nonIsoDates
      .map((d) => `${d.filingId} ("${d.filedRaw}" detected as ${d.detectedFormat}, parsed to ${d.parsedIso})`)
      .join('; ');

    insights.push({
      id: 'val_non_iso_date_format',
      category: 'Chronology',
      severity: 'Low',
      title: 'Non-ISO filing date format detected',
      description: `${nonIsoDates.length} filing record(s) use a non-ISO date format while other records use YYYY-MM-DD: ${detail}.`,
      affectedFilings: affectedIds,
      actionTaken:
        'Parsed the date into an ISO comparison copy (YYYY-MM-DD) while keeping the original raw date string unchanged.',
      recommendation:
        'Confirm day/month ordering matches the original filing receipt (DD/MM/YYYY Indian convention).',
      requiresHumanReview: false,
    });
  }

  const isClean =
    missingFilingIds.length === 0 &&
    invalidDates.length === 0 &&
    missingFinancialValues.length === 0 &&
    unsupportedUnits.length === 0 &&
    invalidFinancialYears.length === 0 &&
    incompleteRecords.length === 0;

  return {
    isClean,
    missingFilingIds,
    invalidDates,
    nonIsoDates,
    missingFinancialValues,
    unsupportedUnits,
    invalidFinancialYears,
    incompleteRecords,
    insights,
  };
}
