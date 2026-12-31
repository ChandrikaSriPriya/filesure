/**
 * Pure data parsing and validation helpers for raw Indian company filing JSON.
 * Keeps data normalization strictly separated from React UI components.
 */

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Safely checks whether a parsed company dataset contains any real filing
 * records or populated statutory details beyond the empty schema shell.
 */
export function hasCompanyRecords(dataset) {
  if (!isPlainObject(dataset)) return false;

  const financialsCount = Array.isArray(dataset.financials)
    ? dataset.financials.length
    : 0;
  const timelineCount = Array.isArray(dataset.timeline)
    ? dataset.timeline.length
    : 0;
  const insightsCount = Array.isArray(dataset.insights)
    ? dataset.insights.length
    : 0;
  const filingsCount = Array.isArray(dataset.filings)
    ? dataset.filings.length
    : 0;

  const hasRecords =
    financialsCount > 0 ||
    timelineCount > 0 ||
    insightsCount > 0 ||
    filingsCount > 0;

  const company = isPlainObject(dataset.company) ? dataset.company : {};
  const hasMetadata = Boolean(
    company.cin ||
      company.companyStatus ||
      company.incorporationDate ||
      company.registeredOffice
  );

  return hasRecords || hasMetadata;
}

/**
 * Normalizes raw JSON into a predictable shape for downstream sections.
 * Never fabricates or backfills missing financial numbers.
 */
export function normalizeCompanyData(raw) {
  if (!isPlainObject(raw)) {
    throw new Error('Company data file must contain a valid JSON object.');
  }

  const company = isPlainObject(raw.company) ? raw.company : {};
  const financials = Array.isArray(raw.financials) ? raw.financials : [];
  const timeline = Array.isArray(raw.timeline) ? raw.timeline : [];
  const insights = Array.isArray(raw.insights) ? raw.insights : [];
  const filings = Array.isArray(raw.filings) ? raw.filings : [];

  const normalized = {
    schemaVersion: raw.schemaVersion ?? '1.0',
    status: raw.status ?? null,
    company: {
      legalName: company.legalName || 'Tarangini Packaging Private Limited',
      cin: company.cin ?? null,
      companyStatus: company.companyStatus ?? null,
      incorporationDate: company.incorporationDate ?? null,
      registeredOffice: company.registeredOffice ?? null,
    },
    financials,
    timeline,
    insights,
    filings,
  };

  return {
    ...normalized,
    counts: {
      financials: financials.length,
      timeline: timeline.length,
      insights: insights.length,
      filings: filings.length,
    },
    isEmpty: !hasCompanyRecords(normalized),
  };
}
