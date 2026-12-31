import { parseFilingDate } from '../utils/dateUtils.js';

/**
 * Data extraction and organization layer for Tarangini Packaging Private Limited.
 *
 * STRICT DATA RULES:
 * - Preserves every original record untouched (including duplicates such as S1081).
 * - Does NOT perform financial unit normalization (rupees / lakhs / crores kept verbatim).
 * - Does NOT calculate revenue growth or profit margins.
 * - Does NOT assume missing or null values are zero.
 * - Explicitly supports null financial years and all filing types.
 */

export const FINANCIAL_FORM_TYPES = new Set(['Accounts']);

export const FORM_EXPECTED_FIELDS = {
  Incorporation: ['id', 'form', 'filed', 'financial_year', 'directors', 'capital_inr'],
  Accounts: ['id', 'form', 'filed', 'financial_year', 'unit', 'revenue', 'profit'],
  'Annual return': ['id', 'form', 'filed', 'financial_year', 'shareholders'],
  'Share allotment': ['id', 'form', 'filed', 'financial_year', 'shares', 'raised_inr'],
  'Loan registered': ['id', 'form', 'filed', 'financial_year', 'lender', 'amount_inr'],
  'Loan repaid': ['id', 'form', 'filed', 'financial_year', 'lender', 'amount_inr'],
  'Director left': ['id', 'form', 'filed', 'financial_year', 'name'],
  'Director joined': ['id', 'form', 'filed', 'financial_year', 'name'],
};

const BASE_EXPECTED_FIELDS = ['id', 'form', 'filed', 'financial_year'];

function isMissingValue(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string' && value.trim() === '') return true;
  if (Array.isArray(value) && value.length === 0) return true;
  return false;
}

function getMissingFieldsForRecord(record) {
  if (!record || typeof record !== 'object') return ['<invalid_record>'];

  const expected =
    FORM_EXPECTED_FIELDS[record.form] ?? BASE_EXPECTED_FIELDS;
  const missing = new Set();

  for (const field of expected) {
    if (isMissingValue(record[field])) {
      missing.add(field);
    }
  }

  // Also flag any present key whose value is explicitly null, undefined, or empty string
  for (const [key, value] of Object.entries(record)) {
    if (isMissingValue(value)) {
      missing.add(key);
    }
  }

  return Array.from(missing);
}

function parseFinancialYearStart(fy) {
  if (typeof fy !== 'string') return Number.POSITIVE_INFINITY;
  const match = /^(\d{4})/.exec(fy.trim());
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

function isRevisedRecord(record) {
  if (!record) return false;
  if (typeof record.revised === 'boolean') return record.revised;
  if (typeof record.note === 'string') {
    return /revised/i.test(record.note);
  }
  return false;
}

function getRecordFilingId(record) {
  if (!record || typeof record.id !== 'string' || !record.id.trim()) {
    return null;
  }
  return record.id.trim();
}

/**
 * Extracts and organizes the raw dataset into structured views while keeping
 * original records fully preserved and immutable.
 */
export function extractCompanyData(rawDataset) {
  const safeDataset =
    rawDataset && typeof rawDataset === 'object' ? rawDataset : {};

  // Support either { company, filings } MCA-style dataset or empty shell
  const originalFilings = Array.isArray(safeDataset.filings)
    ? safeDataset.filings
    : [];

  const companyName =
    typeof safeDataset.company === 'string'
      ? safeDataset.company
      : safeDataset.company?.legalName ?? null;

  const sourceNote =
    typeof safeDataset.note === 'string' ? safeDataset.note : null;

  // Enrich shallow copies with non-destructive metadata (_originalIndex, parsed date, missing fields)
  const annotatedFilings = originalFilings.map((record, originalIndex) => {
    const parsedDate = parseFilingDate(record?.filed);
    const missingFields = getMissingFieldsForRecord(record);
    return {
      originalIndex,
      filingId: getRecordFilingId(record),
      form: record?.form ?? null,
      filedRaw: record?.filed ?? null,
      parsedDate,
      financialYear:
        record && 'financial_year' in record ? record.financial_year : null,
      isRevised: isRevisedRecord(record),
      missingFields,
      hasMissingFields: missingFields.length > 0,
      raw: record,
    };
  });

  // Duplicate ID detection (records are NOT removed)
  const idCounts = new Map();
  for (const item of annotatedFilings) {
    if (!item.filingId) continue;
    idCounts.set(item.filingId, (idCounts.get(item.filingId) ?? 0) + 1);
  }

  const duplicateIds = Array.from(idCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([id, count]) => ({ id, count }));

  // A. Company Information (from Incorporation filing)
  const incorporationFiling =
    annotatedFilings.find((item) => item.form === 'Incorporation') ?? null;

  const companyInfo = {
    name: companyName,
    sourceNote,
    incorporationFilingId: incorporationFiling?.filingId ?? null,
    incorporationDateRaw: incorporationFiling?.filedRaw ?? null,
    incorporationDateParsed: incorporationFiling?.parsedDate ?? null,
    initialCapitalInr:
      incorporationFiling?.raw &&
      'capital_inr' in incorporationFiling.raw
        ? incorporationFiling.raw.capital_inr
        : null,
    initialDirectors: Array.isArray(incorporationFiling?.raw?.directors)
      ? [...incorporationFiling.raw.directors]
      : [],
  };

  // B. Financial Information (all Accounts filings preserved, no normalization)
  const financialFilings = annotatedFilings
    .filter((item) => FINANCIAL_FORM_TYPES.has(item.form))
    .map((item) => ({
      originalIndex: item.originalIndex,
      filingId: item.filingId,
      form: item.form,
      financialYear: item.financialYear,
      revenue:
        item.raw && 'revenue' in item.raw ? item.raw.revenue : null,
      profitOrLoss:
        item.raw && 'profit' in item.raw ? item.raw.profit : null,
      originalUnit:
        item.raw && 'unit' in item.raw ? item.raw.unit : null,
      filingDateRaw: item.filedRaw,
      filingDateParsed: item.parsedDate,
      isRevised: item.isRevised,
      note: item.raw?.note ?? null,
      isDuplicateId: item.filingId
        ? (idCounts.get(item.filingId) ?? 0) > 1
        : false,
      missingFields: item.missingFields,
      raw: item.raw,
    }));

  // C. Corporate Events (all non-Accounts filings, preserving raw records & null FYs)
  const corporateEventFilings = annotatedFilings.filter(
    (item) => !FINANCIAL_FORM_TYPES.has(item.form)
  );

  const mapEvent = (item) => ({
    originalIndex: item.originalIndex,
    filingId: item.filingId,
    form: item.form,
    filingDateRaw: item.filedRaw,
    filingDateParsed: item.parsedDate,
    financialYear: item.financialYear,
    missingFields: item.missingFields,
    raw: item.raw,
  });

  const corporateEvents = {
    all: corporateEventFilings.map(mapEvent),
    incorporation: corporateEventFilings
      .filter((item) => item.form === 'Incorporation')
      .map(mapEvent),
    directorsJoined: corporateEventFilings
      .filter((item) => item.form === 'Director joined')
      .map((item) => ({
        ...mapEvent(item),
        directorName: item.raw?.name ?? null,
      })),
    directorsLeft: corporateEventFilings
      .filter((item) => item.form === 'Director left')
      .map((item) => ({
        ...mapEvent(item),
        directorName: item.raw?.name ?? null,
      })),
    shareAllotments: corporateEventFilings
      .filter((item) => item.form === 'Share allotment')
      .map((item) => ({
        ...mapEvent(item),
        shares: item.raw && 'shares' in item.raw ? item.raw.shares : null,
        capitalRaisedInr:
          item.raw && 'raised_inr' in item.raw ? item.raw.raised_inr : null,
      })),
    loansRegistered: corporateEventFilings
      .filter((item) => item.form === 'Loan registered')
      .map((item) => ({
        ...mapEvent(item),
        lender: item.raw?.lender ?? null,
        amountInr:
          item.raw && 'amount_inr' in item.raw ? item.raw.amount_inr : null,
      })),
    loansRepaid: corporateEventFilings
      .filter((item) => item.form === 'Loan repaid')
      .map((item) => ({
        ...mapEvent(item),
        lender: item.raw?.lender ?? null,
        amountInr:
          item.raw && 'amount_inr' in item.raw ? item.raw.amount_inr : null,
      })),
    annualReturns: corporateEventFilings
      .filter((item) => item.form === 'Annual return')
      .map((item) => ({
        ...mapEvent(item),
        shareholderCount:
          item.raw && 'shareholders' in item.raw ? item.raw.shareholders : null,
      })),
    other: corporateEventFilings
      .filter(
        (item) =>
          ![
            'Incorporation',
            'Director joined',
            'Director left',
            'Share allotment',
            'Loan registered',
            'Loan repaid',
            'Annual return',
          ].includes(item.form)
      )
      .map(mapEvent),
  };

  // Inspection statistics computed directly from the preserved original filings
  const uniqueYearsSet = new Set();
  let nullFinancialYearCount = 0;
  const formBreakdownMap = new Map();
  const dateFormatBreakdownMap = new Map();
  const unitBreakdownMap = new Map();

  for (const item of annotatedFilings) {
    if (item.financialYear === null || item.financialYear === undefined) {
      nullFinancialYearCount += 1;
    } else if (typeof item.financialYear === 'string' && item.financialYear.trim()) {
      uniqueYearsSet.add(item.financialYear.trim());
    }

    const formKey = item.form || 'Unknown';
    formBreakdownMap.set(formKey, (formBreakdownMap.get(formKey) ?? 0) + 1);

    const fmtKey = item.parsedDate.format;
    dateFormatBreakdownMap.set(
      fmtKey,
      (dateFormatBreakdownMap.get(fmtKey) ?? 0) + 1
    );

    if (FINANCIAL_FORM_TYPES.has(item.form)) {
      const unitKey = item.raw?.unit ?? 'unspecified';
      unitBreakdownMap.set(unitKey, (unitBreakdownMap.get(unitKey) ?? 0) + 1);
    }
  }

  const availableFinancialYears = Array.from(uniqueYearsSet).sort(
    (a, b) => parseFinancialYearStart(a) - parseFinancialYearStart(b)
  );

  const filingIds = annotatedFilings.map((item) => ({
    originalIndex: item.originalIndex,
    id: item.filingId ?? 'MISSING_ID',
    form: item.form ?? 'Unknown',
    filedRaw: item.filedRaw,
    dateFormat: item.parsedDate.format,
    dateValid: item.parsedDate.valid,
    financialYear: item.financialYear,
    isRevised: item.isRevised,
    isDuplicate: item.filingId
      ? (idCounts.get(item.filingId) ?? 0) > 1
      : false,
    missingFields: item.missingFields,
  }));

  const recordsWithMissingFields = annotatedFilings
    .filter((item) => item.hasMissingFields)
    .map((item) => ({
      originalIndex: item.originalIndex,
      id: item.filingId ?? 'MISSING_ID',
      form: item.form ?? 'Unknown',
      filedRaw: item.filedRaw,
      missingFields: item.missingFields,
    }));

  const revisedFilings = financialFilings.filter((item) => item.isRevised);
  const invalidDateFilings = annotatedFilings.filter(
    (item) => !item.parsedDate.valid
  );

  const inspection = {
    totalFilings: originalFilings.length,
    financialFilingsCount: financialFilings.length,
    corporateEventFilingsCount: corporateEventFilings.length,
    availableFinancialYears,
    nullFinancialYearCount,
    filingIds,
    uniqueFilingIdsCount: idCounts.size,
    duplicateIds,
    revisedFilingsCount: revisedFilings.length,
    revisedFilingIds: revisedFilings.map((item) => item.filingId),
    recordsWithMissingFieldsCount: recordsWithMissingFields.length,
    recordsWithMissingFields,
    formBreakdown: Array.from(formBreakdownMap.entries()).map(
      ([form, count]) => ({ form, count })
    ),
    dateFormatBreakdown: Array.from(dateFormatBreakdownMap.entries()).map(
      ([format, count]) => ({ format, count })
    ),
    invalidDatesCount: invalidDateFilings.length,
    originalUnits: Array.from(unitBreakdownMap.entries()).map(
      ([unit, count]) => ({ unit, count })
    ),
  };

  const isEmpty = originalFilings.length === 0;

  return {
    companyInfo,
    financialFilings,
    corporateEvents,
    originalFilings,
    annotatedFilings,
    inspection,
    counts: {
      overview: originalFilings.length,
      financials: financialFilings.length,
      timeline: originalFilings.length,
      insights: 0,
      filings: originalFilings.length,
    },
    isEmpty,
  };
}
