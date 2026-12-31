import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews.jsx';
import {
  ExportPanel,
  FilingDetailModal,
  FilingsTable,
} from '../components/filings/index.js';
import { COMPANY_META, getNavItemById } from '../data/navigation.js';
import { buildFilingsExplorerRows } from '../utils/filingsExplorer.js';
import {
  buildProcessedExportPayload,
  downloadOriginalFilingsJson,
  downloadProcessedFinancialJson,
} from '../utils/exportData.js';

export function FilingsSection({
  companyData,
  dataQuality,
  financialAnalysis,
  rawDataset,
  rawJsonText,
  isLoading,
  error,
  isEmpty,
  onRetry,
}) {
  const section = getNavItemById('filings');

  const [searchQuery, setSearchQuery] = useState('');
  const [formFilter, setFormFilter] = useState('All');
  const [fyFilter, setFyFilter] = useState('All');
  const [sortBy, setSortBy] = useState('date_desc');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedFiling, setSelectedFiling] = useState(null);

  const allRows = useMemo(
    () => buildFilingsExplorerRows({ companyData, dataQuality }),
    [companyData, dataQuality]
  );

  const formTypes = useMemo(
    () => ['All', ...Array.from(new Set(allRows.map((r) => r.form))).sort()],
    [allRows]
  );

  const financialYears = useMemo(() => {
    const set = new Set();
    let hasNull = false;
    for (const r of allRows) {
      if (r.financialYear) set.add(r.financialYear);
      else hasNull = true;
    }
    const list = ['All', ...Array.from(set).sort()];
    if (hasNull) list.push('null');
    return list;
  }, [allRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matches = allRows.filter((row) => {
      if (formFilter !== 'All' && row.form !== formFilter) return false;
      if (fyFilter !== 'All') {
        if (fyFilter === 'null') {
          if (row.financialYear !== null && row.financialYear !== undefined) return false;
        } else if (row.financialYear !== fyFilter) {
          return false;
        }
      }
      if (q) {
        const hay = [
          row.filingId,
          row.form,
          row.financialYear ?? '',
          row.filedRaw ?? '',
          row.keySummary,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...matches];
    sorted.sort((a, b) => {
      if (sortBy === 'date_asc') {
        return a.sortTime !== b.sortTime
          ? a.sortTime - b.sortTime
          : a.originalIndex - b.originalIndex;
      }
      if (sortBy === 'date_desc') {
        return a.sortTime !== b.sortTime
          ? b.sortTime - a.sortTime
          : b.originalIndex - a.originalIndex;
      }
      if (sortBy === 'id_asc') {
        return a.filingId.localeCompare(b.filingId) || a.originalIndex - b.originalIndex;
      }
      return b.filingId.localeCompare(a.filingId) || b.originalIndex - a.originalIndex;
    });

    return sorted;
  }, [allRows, searchQuery, formFilter, fyFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, safePage, pageSize]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || formFilter !== 'All' || fyFilter !== 'All';

  function resetFilters() {
    setSearchQuery('');
    setFormFilter('All');
    setFyFilter('All');
    setPage(1);
  }

  function handleDownloadOriginal() {
    downloadOriginalFilingsJson(rawJsonText, rawDataset);
  }

  function handleDownloadProcessed() {
    const payload = buildProcessedExportPayload({
      companyData,
      dataQuality,
      financialAnalysis,
    });
    downloadProcessedFinancialJson(payload);
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        icon={section.icon}
        eyebrow={`${COMPANY_META.shortName} • Source Records & Exports`}
        title="Original Filings Explorer"
        description="Search, filter, sort, and inspect every untouched original filing record—including duplicates, revised statements, and chronology-flagged filings."
        accent={section.accent}
        badge={
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${section.accent.badge}`}
          >
            {allRows.length} preserved records
          </span>
        }
        actions={
          <button
            type="button"
            onClick={onRetry}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:text-navy-900 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        }
      />

      {isLoading ? (
        <LoadingState message="Loading original filing records…" />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : isEmpty || !companyData ? (
        <EmptyState
          icon={section.icon}
          accent={section.accent}
          title="No filing records available"
          description={`Verify that ${COMPANY_META.dataSourcePath} contains valid filing records.`}
        />
      ) : (
        <>
          {/* 1. Dual JSON Download & Data Export Panel */}
          <ExportPanel
            originalCount={allRows.length}
            processedYearsCount={financialAnalysis?.annualRecords?.length ?? 0}
            onDownloadOriginal={handleDownloadOriginal}
            onDownloadProcessed={handleDownloadProcessed}
          />

          {/* 2. Search, Filters & Sort Controls */}
          <section
            aria-label="Filing search and filter controls"
            className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[var(--shadow-card)] sm:p-5"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search filing ID, type, director, lender…"
                  aria-label="Search filings by ID or type"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-navy-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <select
                aria-label="Filter by filing category"
                value={formFilter}
                onChange={(e) => {
                  setFormFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 md:col-span-2"
              >
                {formTypes.map((type) => (
                  <option key={type} value={type}>
                    {type === 'All' ? 'All types' : type}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by financial year"
                value={fyFilter}
                onChange={(e) => {
                  setFyFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 md:col-span-2"
              >
                {financialYears.map((fy) => (
                  <option key={fy} value={fy}>
                    {fy === 'All'
                      ? 'All FYs'
                      : fy === 'null'
                        ? 'No FY (null)'
                        : `FY ${fy}`}
                  </option>
                ))}
              </select>

              <div className="relative md:col-span-3">
                <ArrowUpDown
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <select
                  aria-label="Sort filings"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs font-semibold text-navy-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="date_desc">Sort: Filing Date (Newest)</option>
                  <option value="date_asc">Sort: Filing Date (Oldest)</option>
                  <option value="id_asc">Sort: Filing ID (A–Z)</option>
                  <option value="id_desc">Sort: Filing ID (Z–A)</option>
                </select>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Showing <strong className="tabular-nums text-navy-900">{filteredRows.length}</strong> of{' '}
                <strong className="tabular-nums text-navy-900">{allRows.length}</strong> original records — click any row to view raw JSON &amp; warnings.
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset filters</span>
                </button>
              )}
            </div>
          </section>

          {/* 3. Filings Table / Mobile Cards */}
          {filteredRows.length === 0 ? (
            <EmptyState
              icon={section.icon}
              accent={section.accent}
              title="No filings match your search or filters"
              description="Try clearing the search query or selecting a different filing type or financial year."
              action={
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-800"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Reset filters</span>
                </button>
              }
            />
          ) : (
            <>
              <FilingsTable
                rows={paginatedRows}
                onSelectFiling={setSelectedFiling}
              />

              {/* 4. Pagination Bar */}
              <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs shadow-[var(--shadow-card)] sm:flex-row">
                <div className="flex items-center gap-2 text-slate-600">
                  <span>Rows per page:</span>
                  <select
                    aria-label="Rows per page"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-navy-900"
                  >
                    {[10, 20, 50].map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="tabular-nums text-slate-600">
                    Page <strong>{safePage}</strong> of <strong>{totalPages}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          )}

          {/* 5. Filing Detail Drawer */}
          <FilingDetailModal
            filing={selectedFiling}
            onClose={() => setSelectedFiling(null)}
          />
        </>
      )}
    </div>
  );
}
