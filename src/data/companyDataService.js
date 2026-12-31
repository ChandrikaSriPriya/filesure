import { COMPANY_META } from './navigation.js';

/**
 * Fetches the untouched original MCA-style filing JSON file from /public.
 * Handles HTTP failures, network errors, empty payloads, and invalid JSON gracefully.
 *
 * Does NOT filter, deduplicate, normalize, or mutate any record.
 */
export async function fetchCompanyDataset({
  sourceUrl = COMPANY_META.dataSourcePath,
  signal,
} = {}) {
  let response;

  try {
    response = await fetch(sourceUrl, {
      signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new Error(
      `Network error while fetching ${sourceUrl}: ${err?.message || 'request failed'}.`
    );
  }

  if (!response.ok) {
    throw new Error(
      `Unable to load filing dataset from ${sourceUrl} (HTTP ${response.status} ${response.statusText || ''}).`.trim()
    );
  }

  let rawText;
  try {
    rawText = await response.text();
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new Error(`Failed to read response body from ${sourceUrl}.`);
  }

  if (!rawText || !rawText.trim()) {
    return null;
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      `Invalid JSON detected in ${sourceUrl}. Please verify the file syntax.`
    );
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(
      `Expected ${sourceUrl} to contain a top-level JSON object.`
    );
  }

  if ('filings' in parsed && !Array.isArray(parsed.filings)) {
    throw new Error(
      `Expected "filings" in ${sourceUrl} to be an array of filing records.`
    );
  }

  return {
    rawDataset: parsed,
    rawJsonText: rawText,
    sourceUrl,
  };
}

/**
 * Triggers a browser download of the untouched original JSON dataset.
 */
export function downloadOriginalDataset(
  rawDatasetOrText,
  filename = 'tarangini-company-data-original.json'
) {
  const jsonText =
    typeof rawDatasetOrText === 'string'
      ? rawDatasetOrText
      : JSON.stringify(rawDatasetOrText, null, 2);

  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Release object URL after browser initiates download
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
