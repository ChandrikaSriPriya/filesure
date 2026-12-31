import { downloadOriginalDataset } from '../data/companyDataService.js';

/**
 * Pure export builders for untouched original JSON and processed financial
 * intelligence JSON downloads. Clearly separates source records from derived
 * analytical outputs.
 */

export function buildProcessedExportPayload({
  companyData,
  dataQuality,
  financialAnalysis,
}) {
  if (!companyData || !dataQuality || !financialAnalysis) return null;

  return {
    exportMeta: {
      datasetType: 'processed_financial_intelligence',
      exportedAt: new Date().toISOString(),
      sourceCompany: companyData.companyInfo?.name ?? null,
      sourceNote: companyData.companyInfo?.sourceNote ?? null,
      distinctionNote:
        'This file contains normalized, deduplicated, and analyzed financial outputs derived from public/company-data.json. Original source records remain untouched in the separate Original Filings JSON export.',
      originalFilingsCount: companyData.originalFilings.length,
      deduplicatedFinancialFilingsCount:
        dataQuality.summary.deduplicatedFinancialFilingsCount,
      primaryFinancialYearsCount:
        dataQuality.summary.analyticalFinancialYearsCount,
    },
    companyInfo: {
      name: companyData.companyInfo.name,
      incorporationFilingId: companyData.companyInfo.incorporationFilingId,
      incorporationDateRaw: companyData.companyInfo.incorporationDateRaw,
      incorporationDateIso:
        companyData.companyInfo.incorporationDateParsed?.iso ?? null,
      initialCapitalInr: companyData.companyInfo.initialCapitalInr,
      initialDirectors: companyData.companyInfo.initialDirectors,
    },
    normalizedFinancialRecords: financialAnalysis.annualRecords,
    annualSeriesWithGaps: financialAnalysis.annualSeriesWithGaps,
    financialMetrics: {
      revenueMetrics: financialAnalysis.revenueMetrics,
      profitLossMetrics: financialAnalysis.profitLossMetrics,
      profitMargins: financialAnalysis.profitMargins,
      growth: financialAnalysis.growth,
      healthIndicators: financialAnalysis.healthIndicators,
    },
    businessInsights: financialAnalysis.businessInsights,
    dataQuality: {
      summary: dataQuality.summary,
      missingFinancialYears: dataQuality.missingFinancialYears,
      chronologyIssues: dataQuality.chronologyIssues,
      duplicates: dataQuality.duplicates.map((g) => ({
        filingId: g.filingId,
        count: g.count,
        isExactDuplicate: g.isExactDuplicate,
        retainedOriginalIndex: g.retainedOriginalIndex,
        excludedOriginalIndices: g.excludedOriginalIndices,
        reason: g.reason,
      })),
      revisions: dataQuality.revisions.map((r) => ({
        financialYear: r.financialYear,
        originalFilingId: r.originalFilingId,
        primaryFilingId: r.primaryFilingId,
        differences: r.differences,
      })),
      insights: dataQuality.insights,
    },
    processingExplanations: [
      'Original source records are preserved untouched without mutation or silent deletion.',
      'Duplicate filing IDs (e.g., S1081) are retained in the archive and counted only once in financial calculations (ISO date format retained).',
      'Reporting units are normalized into INR separately (rupees ×1, lakhs ×100,000, crores ×10,000,000) while preserving original values and units.',
      'Revised financial statements (e.g., S1171 for FY 2021-22) serve as primary analytical records while original statements remain preserved with deltas.',
      'Missing financial years (e.g., FY 2020-21) remain explicit null gaps and are never treated as zero revenue or reported losses.',
      'Chronological conflicts (e.g., loan repayment S1190 dated before registration S1102) and extreme variances (e.g., FY 2023-24) are flagged for human verification, never silently modified or labeled fraud.',
    ],
  };
}

export function downloadOriginalFilingsJson(rawJsonText, rawDataset) {
  downloadOriginalDataset(
    rawJsonText ?? rawDataset,
    'tarangini-original-filings.json'
  );
}

export function downloadProcessedFinancialJson(payload) {
  if (!payload) return;
  downloadOriginalDataset(payload, 'tarangini-processed-financial-data.json');
}
