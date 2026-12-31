import { formatDisplayDate } from './dateUtils.js';
import { formatIndianWords, formatLakhs } from './overviewFormatters.js';

/**
 * Prepares enriched, non-mutating rows for the Original Filings Explorer.
 * Preserves every single original filing record (including duplicates and
 * superseded statements) with exact analytical-usage metadata.
 */
export function buildFilingsExplorerRows({ companyData, dataQuality }) {
  if (!companyData?.annotatedFilings) return [];

  const excludedDupSet = new Set(dataQuality?.excludedDuplicateIndices ?? []);
  const dupById = new Map(
    (dataQuality?.duplicates ?? []).map((g) => [g.filingId, g])
  );
  const revByPrimary = new Map(
    (dataQuality?.revisions ?? []).map((r) => [r.primaryFilingId, r])
  );
  const revByOriginal = new Map(
    (dataQuality?.revisions ?? []).map((r) => [r.originalFilingId, r])
  );
  const normByIndex = new Map(
    (dataQuality?.normalizedFinancialFilings ?? []).map((f) => [f.originalIndex, f])
  );

  // Map insights by affected filing ID
  const warningsByFilingId = new Map();
  for (const ins of dataQuality?.insights ?? []) {
    for (const fid of ins.affectedFilings ?? []) {
      if (!warningsByFilingId.has(fid)) warningsByFilingId.set(fid, []);
      warningsByFilingId.get(fid).push(ins);
    }
  }

  return companyData.annotatedFilings.map((item) => {
    const raw = item.raw ?? {};
    const filingId = item.filingId ?? 'MISSING_ID';
    const isAccounts = item.form === 'Accounts';
    const isDuplicate = item.filingId ? dupById.has(item.filingId) : false;
    const isExcludedDuplicate = excludedDupSet.has(item.originalIndex);
    const revPrimary = item.filingId ? revByPrimary.get(item.filingId) : null;
    const revOriginal = item.filingId ? revByOriginal.get(item.filingId) : null;

    const relatedWarnings = (
      item.filingId ? warningsByFilingId.get(item.filingId) ?? [] : []
    ).filter((w) => w.id !== 'fin_mixed_units_normalized');

    let usedInFinancialCalculations = false;
    let calculationStatusLabel = 'Corporate event (non-P&L)';

    if (isAccounts) {
      if (isExcludedDuplicate) {
        usedInFinancialCalculations = false;
        calculationStatusLabel = 'Excluded (duplicate copy)';
      } else if (revOriginal) {
        usedInFinancialCalculations = false;
        calculationStatusLabel = `Excluded (superseded by ${revOriginal.primaryFilingId})`;
      } else {
        usedInFinancialCalculations = true;
        calculationStatusLabel = revPrimary
          ? 'Primary analytical record (revised)'
          : 'Primary analytical record';
      }
    }

    // Concise status badge for quick table scanning
    let qualityStatus = { label: 'Clean', tone: 'clean' };
    const hasCritical = relatedWarnings.some((w) => w.severity === 'Critical');
    const hasHigh = relatedWarnings.some((w) => w.severity === 'High');

    if (hasCritical) {
      qualityStatus = { label: 'Critical Review', tone: 'critical' };
    } else if (isExcludedDuplicate) {
      qualityStatus = { label: 'Duplicate Copy', tone: 'duplicate' };
    } else if (revPrimary) {
      qualityStatus = { label: 'Revised', tone: 'revised' };
    } else if (revOriginal) {
      qualityStatus = { label: 'Superseded', tone: 'superseded' };
    } else if (hasHigh) {
      qualityStatus = { label: 'Flagged', tone: 'high' };
    } else if (isDuplicate) {
      qualityStatus = { label: 'Duplicate (Retained)', tone: 'duplicate' };
    } else if (item.missingFields?.length > 0) {
      qualityStatus = { label: 'Non-FY Event', tone: 'info' };
    }

    // Readable key filing summary
    let keySummary = '—';
    if (isAccounts) {
      const norm = normByIndex.get(item.originalIndex);
      const revInr = norm?.normalized?.revenueInr ?? null;
      const profInr = norm?.normalized?.profitInr ?? null;
      keySummary = `Rev: ${formatIndianWords(revInr, { short: true })} • P/L: ${formatLakhs(profInr, { short: true })} (${raw.unit ?? '—'})`;
    } else if (item.form === 'Incorporation') {
      keySummary = `Capital: ${formatIndianWords(raw.capital_inr)} • Directors: ${(raw.directors ?? []).join(', ')}`;
    } else if (item.form === 'Annual return') {
      keySummary = `Shareholders reported: ${raw.shareholders ?? '—'}`;
    } else if (item.form === 'Share allotment') {
      keySummary = `${raw.shares?.toLocaleString('en-IN') ?? '—'} shares • Raised ${formatIndianWords(raw.raised_inr)}`;
    } else if (item.form === 'Loan registered' || item.form === 'Loan repaid') {
      keySummary = `${raw.lender ?? '—'} • ${formatIndianWords(raw.amount_inr)}`;
    } else if (item.form === 'Director joined' || item.form === 'Director left') {
      keySummary = `Director: ${raw.name ?? '—'}`;
    }

    return {
      key: `${filingId}-${item.originalIndex}`,
      originalIndex: item.originalIndex,
      filingId,
      form: item.form ?? 'Unknown',
      filedRaw: item.filedRaw,
      filedDisplay: formatDisplayDate(item.filedRaw, 'Invalid / missing date'),
      filedFormat: item.parsedDate?.format ?? 'missing',
      sortTime: item.parsedDate?.date?.getTime() ?? Number.POSITIVE_INFINITY,
      financialYear: item.financialYear,
      isDuplicate,
      isExcludedDuplicate,
      isRevised: Boolean(revPrimary),
      isSuperseded: Boolean(revOriginal),
      supersededBy: revOriginal?.primaryFilingId ?? null,
      usedInFinancialCalculations,
      calculationStatusLabel,
      qualityStatus,
      relatedWarnings,
      keySummary,
      raw,
    };
  });
}
