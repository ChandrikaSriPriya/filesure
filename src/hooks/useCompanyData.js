import { useCallback, useEffect, useMemo, useState } from 'react';
import { COMPANY_META } from '../data/navigation.js';
import {
  downloadOriginalDataset,
  fetchCompanyDataset,
} from '../data/companyDataService.js';
import { extractCompanyData } from '../data/companyData.js';
import { runDataQualityEngine } from '../utils/dataCleaning.js';
import { buildFinancialAnalysis } from '../utils/financialAnalysis.js';

/**
 * Reusable React hook that loads the original MCA-style JSON dataset via Fetch,
 * preserves the untouched raw payload for inspection/download, and exposes
 * organized company information, financial filings, corporate events, and
 * inspection diagnostics.
 */
export function useCompanyData(sourceUrl = COMPANY_META.dataSourcePath) {
  const [payload, setPayload] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const retry = useCallback(() => {
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function load() {
      setIsLoading(true);
      setError(null);

      try {
        const result = await fetchCompanyDataset({
          sourceUrl,
          signal: controller.signal,
        });

        if (isActive) {
          setPayload(result);
          setIsLoading(false);
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        if (isActive) {
          setPayload(null);
          setError(
            err instanceof Error
              ? err.message
              : 'An unexpected error occurred while loading company filing data.'
          );
          setIsLoading(false);
        }
      }
    }

    load();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [sourceUrl, reloadKey]);

  const rawDataset = payload?.rawDataset ?? null;
  const rawJsonText = payload?.rawJsonText ?? null;

  const companyData = useMemo(() => {
    if (!rawDataset) return null;
    return extractCompanyData(rawDataset);
  }, [rawDataset]);

  const dataQuality = useMemo(() => {
    if (!companyData || companyData.isEmpty) return null;
    return runDataQualityEngine(companyData);
  }, [companyData]);

  const financialAnalysis = useMemo(() => {
    if (!dataQuality) return null;
    return buildFinancialAnalysis(dataQuality);
  }, [dataQuality]);

  const downloadOriginal = useCallback(() => {
    if (!rawJsonText && !rawDataset) return;
    downloadOriginalDataset(rawJsonText ?? rawDataset);
  }, [rawJsonText, rawDataset]);

  const isEmpty = !isLoading && !error && (!companyData || companyData.isEmpty);

  return {
    rawDataset,
    rawJsonText,
    downloadOriginal,
    companyData,
    data: companyData,
    inspection: companyData?.inspection ?? null,
    dataQuality,
    financialAnalysis,
    isLoading,
    error,
    isEmpty,
    retry,
  };
}
