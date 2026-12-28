/**
 * app.js
 * Premium UI controller for Company Story.
 * Preserves 100% of dataProcessor.js calculations while adding:
 * - Dynamic hero narrative & clickable history ribbon
 * - Asymmetric featured KPI cards with SVG sparklines
 * - Overview & Financial chart series visibility toggles
 * - Slide-over Inspector Drawer Modal for Timeline & Filing Explorer (with Copy JSON)
 * - Radial Data Quality scorecard & severity distribution bars
 */

import {
  processCompanyDataset,
  computeFinancialAnalytics,
  buildStoryExplorerData,
  buildRiskAndQualityReport,
  filterTimelineEvents,
  formatDate,
  formatCurrency,
  formatCompactInr,
} from "./dataProcessor.js";
import {
  mountDashboardCharts,
  mountOverviewChart,
  mountFinancialStudioCharts,
} from "./charts.js";

const VALID_SECTIONS = [
  "overview",
  "financial-performance",
  "company-timeline",
  "risk-insights",
  "data-quality",
  "filing-explorer",
];

const state = {
  model: null,
  analytics: null,
  story: null,
  report: null,
  activeSection: "overview",
  activeTimelineFilter: "all",
  selectedFinancialYear: "all",
  fpView: "all",
  fpChartTypes: {
    fpRevenueTrendChart: "line",
    fpProfitLossChart: "bar",
    fpMarginChart: "line",
    fpRecoveryChart: "bar",
  },
  overviewSeries: "both",
  explorerSearch: "",
  explorerCategory: "all",
  explorerYear: "all",
  explorerSort: "asc",
  activeFindingFilter: "all",
  lastFocusedBeforeDrawer: null,
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function formatSignedPct(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return null;
  return `${val > 0 ? "+" : ""}${val.toLocaleString("en-IN")}%`;
}

function showLoadNotice(title, message) {
  const banner = document.getElementById("loadNoticeBanner");
  if (!banner) return;
  setText("loadNoticeTitle", title);
  setText("loadNoticeMessage", message);
  banner.hidden = false;
}

function renderDeltaPill(value, label, { warning = false } = {}) {
  if (value === null || value === undefined) {
    return `<span class="kpi-delta kpi-delta--neutral">${escapeHtml(label)}</span>`;
  }
  const arrow = value > 0 ? "▲" : value < 0 ? "▼" : "•";
  const tone = warning
    ? "kpi-delta--warning"
    : value > 0
    ? "kpi-delta--positive"
    : value < 0
    ? "kpi-delta--negative"
    : "kpi-delta--neutral";
  return `<span class="kpi-delta ${tone}">${arrow} ${escapeHtml(label)}</span>`;
}

/**
 * Generates a crisp inline SVG sparkline that honestly breaks at null gaps.
 */
function buildSparklineSvg(values, { stroke = "#057a55", width = 84, height = 28 } = {}) {
  const valid = values.filter((v) => typeof v === "number" && Number.isFinite(v));
  if (valid.length < 2) return "";

  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const range = max - min || 1;
  const pad = 3;
  const stepX = (width - pad * 2) / Math.max(values.length - 1, 1);

  const segments = [];
  let current = [];
  values.forEach((v, i) => {
    if (typeof v === "number" && Number.isFinite(v)) {
      const x = pad + i * stepX;
      const y = height - pad - ((v - min) / range) * (height - pad * 2);
      current.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    } else if (current.length > 0) {
      segments.push(current);
      current = [];
    }
  });
  if (current.length > 0) segments.push(current);

  const lastIdx = values.length - 1;
  const lastVal = values[lastIdx];
  const dot =
    typeof lastVal === "number" && Number.isFinite(lastVal)
      ? `<circle cx="${(pad + lastIdx * stepX).toFixed(1)}" cy="${(
          height - pad - ((lastVal - min) / range) * (height - pad * 2)
        ).toFixed(1)}" r="2.6" fill="${stroke}" />`
      : "";

  return `<svg class="sparkline" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false">
    ${segments
      .map((pts) =>
        pts.length > 1
          ? `<polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts.join(" ")}" />`
          : ""
      )
      .join("")}
    ${dot}
  </svg>`;
}

/* ==========================================================================
   Slide-Over Inspector Drawer Modal
   ========================================================================== */
function openInspector({ eyebrow, title, html }) {
  const backdrop = document.getElementById("inspectorBackdrop");
  const drawer = document.getElementById("inspectorDrawer");
  const closeBtn = document.getElementById("inspectorCloseBtn");
  if (!backdrop || !drawer) return;

  state.lastFocusedBeforeDrawer = document.activeElement;
  setText("inspectorEyebrow", eyebrow);
  setText("inspectorTitle", title);
  const body = document.getElementById("inspectorBody");
  if (body) body.innerHTML = html;

  backdrop.hidden = false;
  drawer.hidden = false;
  document.body.classList.add("drawer-open");
  if (closeBtn) closeBtn.focus();
}

function closeInspector() {
  const backdrop = document.getElementById("inspectorBackdrop");
  const drawer = document.getElementById("inspectorDrawer");
  if (!backdrop || !drawer || drawer.hidden) return;
  backdrop.hidden = true;
  drawer.hidden = true;
  document.body.classList.remove("drawer-open");
  if (state.lastFocusedBeforeDrawer?.focus) {
    state.lastFocusedBeforeDrawer.focus();
  }
}

function openTimelineInspector(evt) {
  const warnings = [
    ...evt.dataWarnings.map((w) => ({ label: "Data-quality warning", ...w })),
    ...evt.observations.map((o) => ({ label: "Financial observation", ...o })),
  ];
  const rawJsonString = JSON.stringify(evt.originalJson, null, 2);

  openInspector({
    eyebrow: `${evt.categoryLabel} · ${evt.filingId || "Record"}`,
    title: evt.title,
    html: `
      <p style="margin:0;font-size:0.88rem;color:var(--text-secondary);line-height:1.55;">${escapeHtml(evt.summary)}</p>
      <div class="inspector-kv-grid">
        <div>
          <div class="fy-detail-metric__label">Filing ID</div>
          <div class="fy-detail-metric__value mono">${escapeHtml(evt.filingId || "—")}</div>
        </div>
        <div>
          <div class="fy-detail-metric__label">Form Type</div>
          <div class="fy-detail-metric__value">${escapeHtml(evt.form || "—")}</div>
        </div>
        <div>
          <div class="fy-detail-metric__label">Filing Date</div>
          <div class="fy-detail-metric__value">${escapeHtml(formatDate(evt.date) || evt.date)}</div>
          ${evt.dateWasConverted ? `<div class="fy-detail-metric__sub">Raw: ${escapeHtml(evt.rawDate)}</div>` : ""}
        </div>
        ${evt.detailItems
          .map(
            (d) => `
          <div>
            <div class="fy-detail-metric__label">${escapeHtml(d.label)}</div>
            <div class="fy-detail-metric__value">${escapeHtml(d.value)}</div>
          </div>`
          )
          .join("")}
      </div>
      ${warnings
        .map(
          (w) => `
        <div class="inspector-warning">
          <strong>${escapeHtml(w.label)}: ${escapeHtml(w.title)}</strong>
          ${escapeHtml(w.description)}
        </div>`
        )
        .join("")}
      <details class="json-details">
        <summary class="json-details__summary">
          <span>Technical source record (JSON)</span>
          <span class="text-muted" style="font-weight:500;">Expand for audit</span>
        </summary>
        <div class="json-details__body">
          <div class="json-header">
            <span class="fy-detail-metric__label">Original JSON Record</span>
            <button type="button" class="copy-btn" data-copy-json="${escapeHtml(rawJsonString)}">Copy JSON</button>
          </div>
          <pre class="json-viewer">${escapeHtml(rawJsonString)}</pre>
        </div>
      </details>`,
  });
}

function openFilingInspector(row) {
  const rawJsonString = JSON.stringify(row.originalJson, null, 2);
  const dupBlock =
    row.excludedDuplicates.length > 0
      ? `<div class="inspector-warning">
          <strong>Exact duplicate excluded (${row.excludedDuplicates.length})</strong>
          ${escapeHtml(row.excludedDuplicates.map((d) => d.reason).join(" "))}
          <pre class="json-viewer">${escapeHtml(JSON.stringify(row.excludedDuplicates.map((d) => d.record), null, 2))}</pre>
        </div>`
      : "";

  openInspector({
    eyebrow: `${row.categoryLabel} · Filing Explorer`,
    title: `${row.id} — ${row.form}`,
    html: `
      <div class="inspector-kv-grid">
        <div>
          <div class="fy-detail-metric__label">Filing Date</div>
          <div class="fy-detail-metric__value">${escapeHtml(formatDate(row.filedDate) || "—")}</div>
          ${row.dateWasConverted ? `<div class="fy-detail-metric__sub">Raw: ${escapeHtml(row.rawDate)}</div>` : ""}
        </div>
        <div>
          <div class="fy-detail-metric__label">Financial Year</div>
          <div class="fy-detail-metric__value">${row.financialYear ? `FY ${escapeHtml(row.financialYear)}` : "Event filing"}</div>
        </div>
        <div>
          <div class="fy-detail-metric__label">Audit Status</div>
          <div class="fy-detail-metric__value">${escapeHtml(row.statusLabel)}</div>
        </div>
        <div>
          <div class="fy-detail-metric__label">Source Unit</div>
          <div class="fy-detail-metric__value">${escapeHtml(row.normalizedSummary.sourceUnit || "INR / N/A")}</div>
        </div>
        ${row.normalizedSummary.revenueInr !== null ? `<div><div class="fy-detail-metric__label">Normalized Revenue</div><div class="fy-detail-metric__value tabular-nums">${escapeHtml(formatCurrency(row.normalizedSummary.revenueInr))}</div></div>` : ""}
        ${row.normalizedSummary.profitInr !== null ? `<div><div class="fy-detail-metric__label">Normalized Profit / Loss</div><div class="fy-detail-metric__value tabular-nums ${row.normalizedSummary.profitInr < 0 ? "text-negative" : "text-positive"}">${escapeHtml(formatCurrency(row.normalizedSummary.profitInr))}</div></div>` : ""}
      </div>
      ${dupBlock}
      <details class="json-details">
        <summary class="json-details__summary">
          <span>Technical source record (JSON)</span>
          <span class="text-muted" style="font-weight:500;">Expand for audit</span>
        </summary>
        <div class="json-details__body">
          <div class="json-header">
            <span class="fy-detail-metric__label">Original JSON Payload</span>
            <button type="button" class="copy-btn" data-copy-json="${escapeHtml(rawJsonString)}">Copy JSON</button>
          </div>
          <pre class="json-viewer">${escapeHtml(rawJsonString)}</pre>
        </div>
      </details>`,
  });
}

/* ==========================================================================
   Navigation & Delegated Event Handlers
   ========================================================================== */
function setActiveSection(sectionId, { updateHash = true } = {}) {
  const target = VALID_SECTIONS.includes(sectionId) ? sectionId : "overview";
  state.activeSection = target;

  document.querySelectorAll(".subnav__tab").forEach((tab) => {
    const isMatch = tab.dataset.sectionTarget === target;
    tab.classList.toggle("is-active", isMatch);
    tab.setAttribute("aria-selected", String(isMatch));
    tab.setAttribute("tabindex", isMatch ? "0" : "-1");
    if (isMatch) tab.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
  });

  document.querySelectorAll(".mobile-nav-link").forEach((link) => {
    link.classList.toggle("is-active", link.dataset.sectionTarget === target);
  });

  document.querySelectorAll(".view-panel").forEach((panel) => {
    const isMatch = panel.dataset.sectionPanel === target;
    panel.classList.toggle("is-active", isMatch);
    panel.hidden = !isMatch;
  });

  setMobileDrawerOpen(false);
  if (window.scrollY > 220) window.scrollTo({ top: 0, behavior: "smooth" });
  if (updateHash && window.location.hash !== `#${target}`) {
    window.history.replaceState(null, "", `#${target}`);
  }
}

function setMobileDrawerOpen(open) {
  const toggle = document.getElementById("mobileNavToggle");
  const drawer = document.getElementById("mobileNavDrawer");
  if (!toggle || !drawer) return;
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
  drawer.hidden = !open;
}

function handleYearSelection(year) {
  state.selectedFinancialYear = year || "all";
  const select = document.getElementById("financialYearSelect");
  if (select && select.value !== state.selectedFinancialYear) {
    select.value = state.selectedFinancialYear;
  }
  const resetBtn = document.getElementById("resetYearFilterBtn");
  if (resetBtn) resetBtn.hidden = state.selectedFinancialYear === "all";

  if (!state.analytics) return;
  renderKpiStrip("financialKpiGrid", state.analytics, state.selectedFinancialYear);
  renderSelectedYearDetail(state.analytics);
  renderFinancialTable(state.analytics);
  mountFinancialStudioCharts(state.analytics, {
    selectedYear: state.selectedFinancialYear,
    chartTypes: state.fpChartTypes,
    onSelectYear: handleYearSelection,
  });
}

function applyFinancialViewFilter(view) {
  state.fpView = view || "all";
  document.querySelectorAll("#fpViewTabs [data-fp-view]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.fpView === state.fpView);
  });
  document.querySelectorAll("#fpChartGrid .fp-chart-card").forEach((card) => {
    const groups = (card.dataset.fpGroups || "all").split(/\s+/);
    card.hidden = !groups.includes(state.fpView);
  });
}

function renderFinancialStudioMeta(analytics) {
  // Doughnut center & counts
  const profitCount = analytics.profitability.profitableYears.length;
  const lossCount = analytics.profitability.lossYears.length;
  const missingCount = analytics.missingYears.length;
  const totalReported = analytics.availableYears.length;

  setText("fpDistBadge", `${profitCount} of ${totalReported} profitable`);
  const center = document.getElementById("fpDoughnutCenter");
  if (center) {
    center.innerHTML = `<span class="fp-doughnut-center__val">${profitCount}/${totalReported}</span><span class="fp-doughnut-center__lbl">Profitable</span>`;
  }
  const counts = document.getElementById("fpDistCounts");
  if (counts) {
    counts.innerHTML = `
      <div class="fp-dist-item">
        <div><span class="fp-dist-item__label">Profitable</span><span class="fp-dist-item__sub">${analytics.profitability.profitableYears.map((y) => `FY ${y.fiscalYear}`).slice(-2).join(", ") || "None"}…</span></div>
        <span class="fp-dist-item__val text-positive">${profitCount}</span>
      </div>
      <div class="fp-dist-item">
        <div><span class="fp-dist-item__label">Loss-Making</span><span class="fp-dist-item__sub">${analytics.profitability.lossYears.map((y) => `FY ${y.fiscalYear}`).join(", ") || "None"}</span></div>
        <span class="fp-dist-item__val text-negative">${lossCount}</span>
      </div>
      <div class="fp-dist-item">
        <div><span class="fp-dist-item__label">Missing FY</span><span class="fp-dist-item__sub">${analytics.missingYears.map((y) => `FY ${y.fiscalYear}`).join(", ") || "None"}</span></div>
        <span class="fp-dist-item__val text-muted">${missingCount}</span>
      </div>`;
  }

  // Original vs Revised dynamic legend & delta badge
  const rev = analytics.enrichedYears.find((y) => y.revisionDetail?.hasRevision)?.revisionDetail;
  if (rev) {
    setText("fpRevisedSubtitle", `FY ${rev.financialYear} comparing original ${rev.original?.id} and revised ${rev.selectedFilingId} accounts.`);
    setText("fpRevisedBadge", `Rev ${rev.deltas.revenueDeltaInr >= 0 ? "+" : ""}${formatCompactInr(rev.deltas.revenueDeltaInr)} · Profit ${formatCompactInr(rev.deltas.profitDeltaInr)}`);
    const leg = document.getElementById("fpRevisedLegend");
    if (leg) {
      leg.innerHTML = `
        <span class="fp-pill"><i class="fp-swatch" style="background:#64748b;"></i>Original (${escapeHtml(rev.original?.id)})</span>
        <span class="fp-pill"><i class="fp-swatch" style="background:#7c3aed;"></i>Revised (${escapeHtml(rev.selectedFilingId)})</span>`;
    }
  }

  // Recovery subtitle
  const rec = analytics.availableYears.slice(-3);
  if (rec.length >= 2) {
    setText(
      "fpRecoverySubtitle",
      `${rec.map((y) => `FY ${y.fiscalYear}`).join(" → ")} drop-and-recovery revenue spotlight.`
    );
  }
}

function bindNavigation() {
  document.addEventListener("click", (event) => {
    // Copy JSON button inside Inspector Drawer
    const copyBtn = event.target.closest("[data-copy-json]");
    if (copyBtn) {
      navigator.clipboard?.writeText(copyBtn.dataset.copyJson).then(() => {
        const prev = copyBtn.textContent;
        copyBtn.textContent = "Copied";
        setTimeout(() => { copyBtn.textContent = prev; }, 1400);
      });
      return;
    }

    const trigger = event.target.closest("[data-section-target]");
    if (trigger) {
      event.preventDefault();
      setActiveSection(trigger.dataset.sectionTarget);
    }
  });

  // Keyboard navigation on subnav tabs & Escape to close drawer
  const tabList = document.querySelector(".subnav__list");
  tabList?.addEventListener("keydown", (event) => {
    const tabs = Array.from(tabList.querySelectorAll(".subnav__tab"));
    const idx = tabs.indexOf(document.activeElement);
    if (idx === -1) return;
    let next = null;
    if (event.key === "ArrowRight") next = (idx + 1) % tabs.length;
    if (event.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    if (next !== null) {
      event.preventDefault();
      tabs[next].focus();
      setActiveSection(tabs[next].dataset.sectionTarget);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeInspector();
  });

  document.getElementById("inspectorCloseBtn")?.addEventListener("click", closeInspector);
  document.getElementById("inspectorBackdrop")?.addEventListener("click", closeInspector);

  document.getElementById("mobileNavToggle")?.addEventListener("click", () => {
    const open = document.getElementById("mobileNavToggle").getAttribute("aria-expanded") === "true";
    setMobileDrawerOpen(!open);
  });

  // History ribbon quick jumps
  document.getElementById("heroHistoryRibbon")?.addEventListener("click", (event) => {
    const step = event.target.closest("[data-ribbon-filing]");
    if (!step || !state.story) return;
    const evt = state.story.timeline.find((e) => e.filingId === step.dataset.ribbonFiling);
    if (evt) openTimelineInspector(evt);
  });

  // Overview series toggles
  document.getElementById("overviewSeriesToggles")?.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-overview-series]");
    if (!btn || !state.model) return;
    state.overviewSeries = btn.dataset.overviewSeries;
    event.currentTarget.querySelectorAll(".series-toggle").forEach((b) => b.classList.toggle("is-active", b === btn));
    mountOverviewChart(state.model, { series: state.overviewSeries });
  });

  // Financial Performance view filter (All / Revenue / Profit / Margin)
  document.getElementById("fpViewTabs")?.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-fp-view]");
    if (!btn) return;
    applyFinancialViewFilter(btn.dataset.fpView);
  });

  // Per-chart type toggles (Line / Bar)
  document.getElementById("fpChartGrid")?.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-fp-type]");
    if (!btn || !state.analytics) return;
    const [chartId, nextType] = btn.dataset.fpType.split(":");
    if (!chartId || !nextType) return;
    state.fpChartTypes[chartId] = nextType;
    btn.parentElement?.querySelectorAll(".series-toggle").forEach((b) => b.classList.toggle("is-active", b === btn));
    mountFinancialStudioCharts(state.analytics, {
      selectedYear: state.selectedFinancialYear,
      chartTypes: state.fpChartTypes,
      onSelectYear: handleYearSelection,
    });
  });

  // Unit-advisory quick inspect button on Overview
  document.getElementById("overviewUnitAdvisory")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-inspect-filing]");
    if (!btn || !state.story) return;
    const row = state.story.filingExplorerRows.find((r) => r.id === btn.dataset.inspectFiling);
    if (row) openFilingInspector(row);
  });

  // Financial year controls
  document.getElementById("financialYearSelect")?.addEventListener("change", (e) => handleYearSelection(e.target.value));
  document.getElementById("resetYearFilterBtn")?.addEventListener("click", () => handleYearSelection("all"));
  document.getElementById("clearYearSelectionBtn")?.addEventListener("click", () => handleYearSelection("all"));

  // Delegated table & timeline clicks
  document.getElementById("financialTableContainer")?.addEventListener("click", (e) => {
    const tr = e.target.closest("[data-fy-row]");
    if (!tr) return;
    handleYearSelection(state.selectedFinancialYear === tr.dataset.fyRow ? "all" : tr.dataset.fyRow);
  });

  document.getElementById("timelineFilters")?.addEventListener("click", (e) => {
    const pill = e.target.closest("[data-filter]");
    if (!pill || !state.story) return;
    state.activeTimelineFilter = pill.dataset.filter;
    e.currentTarget.querySelectorAll(".filter-pill").forEach((b) => b.classList.toggle("is-active", b === pill));
    renderTimeline(state.story);
  });

  document.getElementById("timelineContainer")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tl-open]");
    if (!btn || !state.story) return;
    const evt = state.story.timeline.find((x) => x.id === btn.dataset.tlOpen);
    if (evt) openTimelineInspector(evt);
  });

  document.getElementById("findingsFilterBar")?.addEventListener("click", (e) => {
    const pill = e.target.closest("[data-finding-filter]");
    if (!pill || !state.report) return;
    state.activeFindingFilter = pill.dataset.findingFilter;
    e.currentTarget.querySelectorAll(".filter-pill").forEach((b) => b.classList.toggle("is-active", b === pill));
    renderFindingsGrid(state.report);
  });

  // Filing Explorer controls
  document.getElementById("explorerSearchInput")?.addEventListener("input", (e) => {
    state.explorerSearch = e.target.value.trim().toLowerCase();
    if (state.story) renderFilingExplorer(state.story);
  });
  document.getElementById("explorerCategorySelect")?.addEventListener("change", (e) => {
    state.explorerCategory = e.target.value;
    if (state.story) renderFilingExplorer(state.story);
  });
  document.getElementById("explorerYearSelect")?.addEventListener("change", (e) => {
    state.explorerYear = e.target.value;
    if (state.story) renderFilingExplorer(state.story);
  });
  document.getElementById("explorerSortBtn")?.addEventListener("click", (e) => {
    state.explorerSort = state.explorerSort === "asc" ? "desc" : "asc";
    e.currentTarget.textContent = state.explorerSort === "asc" ? "Date: Oldest first ↑" : "Date: Newest first ↓";
    if (state.story) renderFilingExplorer(state.story);
  });
  document.getElementById("filingExplorerContainer")?.addEventListener("click", (e) => {
    const target = e.target.closest("[data-explorer-open]");
    if (!target || !state.story) return;
    const row = state.story.filingExplorerRows.find((r) => r.id === target.dataset.explorerOpen);
    if (row) openFilingInspector(row);
  });

  window.addEventListener("hashchange", () => {
    const hash = window.location.hash.replace("#", "");
    if (VALID_SECTIONS.includes(hash)) setActiveSection(hash, { updateHash: false });
  });
}

/* ==========================================================================
   Hero & Shared Summary Narrative Generators
   ========================================================================== */
function generateHeroNarrative(model, analytics) {
  const name = model.company.legalName;
  const incYear = model.companyInfo.incorporationDate?.slice(0, 4);
  const avail = analytics.availableYears;
  if (!avail.length) {
    return `Corporate filing dossier prepared for ${name}. Add verified accounts filings to data/filings.json to generate performance history and insights.`;
  }

  const latest = analytics.latestYear;
  const first = avail[0];
  const hadEarlyLoss = first.profitInr !== null && first.profitInr < 0;
  const turnedProfit = avail.length > 1 && avail[1].profitInr > 0;
  const hasLaterLoss = avail.slice(2).some((y) => y.profitInr < 0);
  const peakRev = formatCompactInr(latest.revenueInr, { maxDecimals: 3 });

  const parts = [];
  if (incYear) parts.push(`Founded in ${incYear}`);
  if (hadEarlyLoss && turnedProfit) parts.push(`moved from an initial FY ${first.fiscalYear} loss to early profitability`);
  if (hasLaterLoss) parts.push(`navigated subsequent financial fluctuations`);
  if (latest) parts.push(`and reported FY ${latest.fiscalYear} revenue of ${peakRev} (${latest.netMarginPct}% net margin)`);

  return `${parts.join(", ")}. Generated dynamically from ${model.filings.length} cleaned unique filings across ${avail.length} reported financial years.`;
}

function renderHeroAndChrome(model, analytics, story) {
  document.title = `Company Story — ${model.company.legalName}`;
  setText("topbarCompanyName", model.company.legalName);
  setText("dataSourceValue", `${model.filings.length} filings · JSON`);
  setText("mobileDataSourceValue", model.meta.dataSourceName);
  setText("lastUpdatedValue", model.meta.lastUpdatedFormatted);
  setText("mobileLastUpdatedValue", model.meta.lastUpdatedFormatted);
  setText("footerSchemaInfo", `Data format v${model.meta.schemaVersion}`);

  const dot = document.getElementById("dataSourceDot");
  if (dot) {
    dot.classList.remove("is-ready", "is-warning", "is-error");
    dot.classList.add(model.filings.length > 0 ? "is-ready" : "is-warning");
  }

  setText("companyMonogram", model.company.monogram);
  setText("companyNameHeading", model.company.legalName);
  setText("companyEntityBadge", model.company.entityType);
  setText("companyOverviewText", generateHeroNarrative(model, analytics));

  setText("factIncorporatedDate", model.company.incorporationDateFormatted);
  setText("factCompanyAge", model.company.companyAge || "");
  setText("factInitialCapital", model.company.initialCapitalFormatted);
  setText("heroFilingsCount", String(model.filings.length));
  setText(
    "heroFilingsMeta",
    model.dataQualitySummary.duplicateRecords > 0
      ? `${model.dataQualitySummary.duplicateRecords} duplicate removed`
      : "Cleaned records"
  );
  setText("heroYearsCount", `${analytics.availableYears.length} FYs`);
  setText(
    "heroYearsMeta",
    analytics.missingYears.length > 0
      ? `${analytics.missingYears.length} missing (${analytics.missingYears[0].fiscalYear})`
      : "Complete sequence"
  );

  // Build interactive Company History Ribbon from actual milestone records
  const ribbon = document.getElementById("heroHistoryRibbon");
  if (ribbon) {
    const milestoneCandidates = [];
    const pick = (fn, label, tone) => {
      const hit = story.timeline.find(fn);
      if (hit) milestoneCandidates.push({ filingId: hit.filingId, year: hit.year, label, tone });
    };
    pick((e) => e.category === "registration", "Incorporated", "accent");
    pick((e) => e.category === "funding", null, "positive");
    const fundingEvt = story.timeline.find((e) => e.category === "funding");
    if (fundingEvt) {
      const idx = milestoneCandidates.findIndex((m) => m.filingId === fundingEvt.filingId);
      if (idx !== -1) {
        milestoneCandidates[idx].label = `${formatCompactInr(fundingEvt.originalJson?.raised_inr)} Equity`;
      }
    }
    pick((e) => e.category === "director" && e.title.toLowerCase().includes("joined"), "Board Updated", "accent");
    pick((e) => e.isRevised, "Revised FY22", "warning");
    const last = story.timeline[story.timeline.length - 1];
    if (last && analytics.latestYear) {
      milestoneCandidates.push({
        filingId: last.filingId,
        year: last.year,
        label: `${formatCompactInr(analytics.latestYear.revenueInr, { maxDecimals: 2 })} Rev`,
        tone: "positive",
      });
    }

    ribbon.innerHTML = milestoneCandidates
      .map(
        (m) => `
        <button type="button" class="history-step history-step--${m.tone}" data-ribbon-filing="${escapeHtml(m.filingId)}">
          <span class="history-step__year">${escapeHtml(m.year)} <span class="history-step__arrow" aria-hidden="true">→</span></span>
          <span class="history-step__label">${escapeHtml(m.label)}</span>
        </button>`
      )
      .join("");
  }
}

/* ==========================================================================
   Asymmetric Featured KPI Strip (Shared by Overview & Financial Performance)
   ========================================================================== */
function renderKpiStrip(containerId, analytics, selectedYear = "all") {
  const container = document.getElementById(containerId);
  if (!container) return;

  const target =
    selectedYear === "all"
      ? analytics.latestYear
      : analytics.enrichedYears.find((y) => y.fiscalYear === selectedYear);

  const revSpark = buildSparklineSvg(
    analytics.enrichedYears.map((y) => (y.available ? y.revenueInr : null)),
    { stroke: "#6ee7b7" }
  );
  const profSpark = buildSparklineSvg(
    analytics.enrichedYears.map((y) => (y.available ? y.profitInr : null)),
    { stroke: "#059669" }
  );
  const marginSpark = buildSparklineSvg(
    analytics.enrichedYears.map((y) => (y.available ? y.netMarginPct : null)),
    { stroke: "#7c3aed" }
  );

  const iconRevenue = '<span class="kpi-icon kpi-icon--revenue" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></span>';
  const iconMargin = '<span class="kpi-icon kpi-icon--margin" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg></span>';

  if (!target || !target.available) {
    const label = target ? `FY ${target.fiscalYear}` : "No data";
    container.innerHTML = `
      <article class="card kpi-hero kpi-hero--featured">
        <div class="kpi-hero__top"><span class="kpi-hero__label">Revenue</span><span class="kpi-hero__tag">${escapeHtml(label)}</span></div>
        <p class="kpi-hero__value">Unavailable</p>
        <p class="kpi-hero__sub">Missing filing — never treated as ₹0</p>
      </article>
      <article class="card kpi-hero"><div class="kpi-hero__top"><span class="kpi-hero__label">Net Profit</span></div><p class="kpi-hero__value is-placeholder">Unavailable</p><p class="kpi-hero__sub">No accounts filing</p></article>
      <article class="card kpi-hero"><div class="kpi-hero__top"><span class="kpi-hero__label">Profit Margin</span></div><p class="kpi-hero__value is-placeholder">—</p><p class="kpi-hero__sub">Requires reported data</p></article>
      <article class="card kpi-hero"><div class="kpi-hero__top"><span class="kpi-hero__label">Revenue Growth</span></div><p class="kpi-hero__value is-placeholder">—</p><p class="kpi-hero__sub">No consecutive comparison</p></article>`;
    return;
  }

  const yoy = target.consecutiveYoY;
  const isLatest = selectedYear === "all" || target.fiscalYear === analytics.latestYear?.fiscalYear;
  const isLoss = target.profitInr !== null && target.profitInr < 0;

  const revDelta =
    yoy?.revenueGrowthPct !== null
      ? renderDeltaPill(yoy.revenueGrowthPct, `${formatSignedPct(yoy.revenueGrowthPct)}`, { warning: yoy.possibleUnitError })
      : yoy?.blockedByMissingYear
      ? renderDeltaPill(null, "Prior FY missing")
      : renderDeltaPill(null, "Baseline");

  const profDelta =
    yoy?.profitChangePct !== null
      ? renderDeltaPill(yoy.profitChangePct, `${formatSignedPct(yoy.profitChangePct)}`, { warning: yoy.possibleUnitError && yoy.profitChangePct > 100 })
      : renderDeltaPill(isLoss ? -1 : 1, isLoss ? "Loss" : "Profit");

  const marginDelta =
    yoy?.marginDeltaPp !== null
      ? renderDeltaPill(yoy.marginDeltaPp, `${yoy.marginDeltaPp > 0 ? "+" : ""}${yoy.marginDeltaPp} pts`)
      : renderDeltaPill(isLoss ? -1 : 1, isLoss ? "Negative" : "Positive");

  const growthText =
    yoy?.revenueGrowthPct !== null
      ? formatSignedPct(yoy.revenueGrowthPct)
      : yoy?.blockedByMissingYear
      ? "N/A"
      : "—";

  const growthValueClass =
    yoy?.possibleUnitError
      ? "text-warning"
      : yoy?.revenueGrowthPct > 0
      ? "text-positive"
      : yoy?.revenueGrowthPct < 0
      ? "text-negative"
      : "is-placeholder";

  const growthSubText =
    yoy?.possibleUnitError
      ? `Unit check: FY ${escapeHtml(yoy.comparedToFiscalYear)} is in different scale`
      : yoy?.revenueGrowthPct !== null
      ? `vs FY ${escapeHtml(yoy.comparedToFiscalYear)}`
      : yoy?.blockedByMissingYear
      ? `Prior FY ${escapeHtml(yoy.missingPriorYear)} missing`
      : "First reported year";

  const iconProfit = `<span class="kpi-icon ${isLoss ? "kpi-icon--loss" : "kpi-icon--profit"}" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${isLoss ? '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>' : '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>'}</svg></span>`;
  const isHealthyGrowth = !yoy?.possibleUnitError && yoy?.revenueGrowthPct > 0;
  const iconGrowth = `<span class="kpi-icon ${isHealthyGrowth ? "kpi-icon--growth-ok" : "kpi-icon--growth"}" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 14l4-4 4 4 6-6"/></svg></span>`;

  container.innerHTML = `
    <article class="card kpi-hero kpi-hero--featured kpi-hero--revenue">
      <div class="kpi-hero__top">
        <span class="kpi-hero__label-wrap">${iconRevenue}<span class="kpi-hero__label">${isLatest ? "Latest Revenue" : "Revenue"}</span></span>
        <span class="kpi-hero__tag">FY ${escapeHtml(target.fiscalYear)}${target.isRevised ? " · Revised" : ""}</span>
      </div>
      <p class="kpi-hero__value">${escapeHtml(formatCompactInr(target.revenueInr, { maxDecimals: 3 }) || "—")}</p>
      <p class="kpi-hero__sub tabular-nums">${escapeHtml(formatCurrency(target.revenueInr) || "—")}</p>
      <div class="kpi-hero__footer">
        ${revDelta}
        ${revSpark}
      </div>
    </article>

    <article class="card kpi-hero kpi-hero--profit${isLoss ? " is-loss" : ""}">
      <div class="kpi-hero__top">
        <span class="kpi-hero__label-wrap">${iconProfit}<span class="kpi-hero__label">${isLatest ? "Latest Net Profit" : "Net Profit"}</span></span>
        <span class="kpi-hero__tag">${isLoss ? "Loss" : "Profit"}</span>
      </div>
      <p class="kpi-hero__value ${isLoss ? "text-negative" : "text-positive"}">${escapeHtml(formatCompactInr(target.profitInr, { maxDecimals: 2 }) || "—")}</p>
      <p class="kpi-hero__sub tabular-nums">${escapeHtml(formatCurrency(target.profitInr) || "—")}</p>
      <div class="kpi-hero__footer">
        ${profDelta}
        ${profSpark}
      </div>
    </article>

    <article class="card kpi-hero kpi-hero--margin">
      <div class="kpi-hero__top">
        <span class="kpi-hero__label-wrap">${iconMargin}<span class="kpi-hero__label">Profit Margin</span></span>
        <span class="kpi-hero__tag">FY ${escapeHtml(target.fiscalYear)}</span>
      </div>
      <p class="kpi-hero__value ${isLoss ? "text-negative" : ""}">${target.netMarginPct !== null ? `${target.netMarginPct}%` : "—"}</p>
      <p class="kpi-hero__sub">Net profit ÷ revenue</p>
      <div class="kpi-hero__footer">
        ${marginDelta}
        ${marginSpark}
      </div>
    </article>

    <article class="card kpi-hero kpi-hero--growth${isHealthyGrowth ? " is-healthy-growth" : ""}">
      <div class="kpi-hero__top">
        <span class="kpi-hero__label-wrap">${iconGrowth}<span class="kpi-hero__label">Revenue Growth</span></span>
        <span class="kpi-hero__tag">YoY</span>
      </div>
      <p class="kpi-hero__value ${growthValueClass}">${escapeHtml(growthText)}</p>
      <p class="kpi-hero__sub">${growthSubText}</p>
      <div class="kpi-hero__footer">
        ${
          yoy?.possibleUnitError
            ? renderDeltaPill(null, "⚠ Verify unit scale", { warning: true })
            : renderDeltaPill(yoy?.revenueGrowthPct ?? null, yoy?.revenueGrowthPct !== null ? "Consecutive FY" : "Not comparable")
        }
      </div>
    </article>`;

  if (containerId === "financialKpiGrid") {
    setText(
      "financialPeriodLabel",
      selectedYear === "all"
        ? `Showing latest available period (FY ${target.fiscalYear})`
        : `Showing selected period: FY ${target.fiscalYear}${target.isRevised ? " (Revised)" : ""}`
    );
  }
}

/* ==========================================================================
   Overview Renderers
   ========================================================================== */
function renderFactList(containerId, rows) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = rows
    .map(
      (r) => `
      <div class="fact-list__row">
        <dt class="fact-list__key">${escapeHtml(r.label)}</dt>
        <dd class="fact-list__val${r.missing ? " is-missing" : ""}${r.mono ? " mono" : ""}">${escapeHtml(r.value)}</dd>
      </div>`
    )
    .join("");
}

function renderOverview(model, analytics, report) {
  renderKpiStrip("overviewKpiGrid", analytics, "all");

  // Update Hero CTA with exact high-priority count
  const reviewBtn = document.getElementById("heroReviewIssuesBtn");
  if (reviewBtn) {
    reviewBtn.textContent =
      report.severityCounts.high > 0
        ? `Review ${report.severityCounts.high} priority items`
        : "View insights";
  }

  // Plain-English advisory when a ~100x unit shift distorts YoY headline %
  const advEl = document.getElementById("overviewUnitAdvisory");
  if (advEl) {
    const unitShiftRow = analytics.enrichedYears.find(
      (y) => y.consecutiveYoY?.possibleUnitError && y.consecutiveYoY?.revenueGrowthPct < 0
    );
    if (unitShiftRow) {
      advEl.hidden = false;
      advEl.innerHTML = `
        <span><strong>Heads up:</strong> FY ${escapeHtml(unitShiftRow.fiscalYear)} revenue (<code>${escapeHtml(unitShiftRow.filingId)}</code>) is listed in <strong>${escapeHtml(unitShiftRow.originalUnit)}</strong> (${escapeHtml(formatCompactInr(unitShiftRow.revenueInr))}) between multi-crore years. Headline growth % may reflect a unit label difference rather than real sales change.</span>
        <button type="button" class="unit-advisory__btn" data-inspect-filing="${escapeHtml(unitShiftRow.filingId)}">Inspect ${escapeHtml(unitShiftRow.filingId)}</button>`;
    } else {
      advEl.hidden = true;
    }
  }

  const statusChip = document.getElementById("overviewDatasetStatus");
  if (statusChip) {
    statusChip.textContent =
      analytics.availableYears.length > 0
        ? `${analytics.availableYears.length} FYs reported · ${analytics.missingYears.length} missing`
        : "No financial periods loaded";
    statusChip.classList.toggle("status-chip--positive", analytics.availableYears.length > 0);
  }

  setText(
    "overviewTrendBadge",
    analytics.availableYears.length > 0
      ? `FY ${analytics.earliestYear.fiscalYear} – FY ${analytics.latestYear.fiscalYear} · INR`
      : "No series"
  );

  // Signal Pulse (aligned 1-to-1 with Risk & Insights)
  const totalFindings = Math.max(report.findings.length, 1);
  const sigEl = document.getElementById("overviewSignalSummary");
  if (sigEl) {
    sigEl.innerHTML = `
      <div class="signal-bar-list">
        <div class="signal-bar-row">
          <div class="signal-bar-row__top"><span class="signal-bar-row__label">High Priority</span><span class="signal-bar-row__count text-negative">${report.severityCounts.high}</span></div>
          <div class="signal-bar-track"><div class="signal-bar-fill signal-bar-fill--high" style="width:${(report.severityCounts.high / totalFindings) * 100}%"></div></div>
        </div>
        <div class="signal-bar-row">
          <div class="signal-bar-row__top"><span class="signal-bar-row__label">Medium Priority</span><span class="signal-bar-row__count text-warning">${report.severityCounts.medium}</span></div>
          <div class="signal-bar-track"><div class="signal-bar-fill signal-bar-fill--medium" style="width:${(report.severityCounts.medium / totalFindings) * 100}%"></div></div>
        </div>
        <div class="signal-bar-row">
          <div class="signal-bar-row__top"><span class="signal-bar-row__label">Informational</span><span class="signal-bar-row__count">${report.severityCounts.informational}</span></div>
          <div class="signal-bar-track"><div class="signal-bar-fill signal-bar-fill--info" style="width:${(report.severityCounts.informational / totalFindings) * 100}%"></div></div>
        </div>
      </div>`;
  }

  // Data Trust mini card (honest wording — never imply zero issues when gaps/conflicts exist)
  const trustEl = document.getElementById("overviewDataTrust");
  if (trustEl) {
    const qm = report.qualityMetrics;
    const issuesToCheck = model.dataQualitySummary.confirmedDataIssuesCount;
    const validPct = qm.totalInputRecords > 0 ? Math.round((qm.validRecords / qm.totalInputRecords) * 100) : 0;
    trustEl.innerHTML = `
      <div class="trust-row">
        <span class="trust-score">${qm.validRecords}/${qm.totalInputRecords} readable</span>
        <span class="badge ${issuesToCheck > 0 ? "badge--warning" : "badge--positive"}">
          ${issuesToCheck > 0 ? `${issuesToCheck} issues to check` : "All clear"}
        </span>
      </div>
      <p class="trust-meta">${qm.duplicateRecords} duplicate removed · ${qm.missingFinancialYearsCount} missing year · ${qm.currencyNormalizationActions} unit conversions</p>
      <div class="progress"><div class="progress__bar" style="width:${validPct}%"></div></div>`;
  }

  // Recent Milestones Preview
  const prevEl = document.getElementById("overviewTimelinePreview");
  if (prevEl) {
    const recent = model.timeline.slice(0, 4);
    prevEl.innerHTML =
      recent.length === 0
        ? `<div class="empty-state empty-state--inline empty-state--compact"><h4 class="empty-state__title">No events recorded</h4></div>`
        : `<div class="preview-timeline">${recent
            .map(
              (evt) => `
              <div class="preview-timeline__item">
                <span class="preview-timeline__date">${escapeHtml(formatDate(evt.date, "short") || evt.date)}</span>
                <div>
                  <div class="preview-timeline__title">${escapeHtml(evt.title)}</div>
                  <div class="preview-timeline__desc">${escapeHtml(evt.description)}</div>
                </div>
              </div>`
            )
            .join("")}</div>`;
  }

  renderFactList("overviewFactSheet", [
    { label: "Legal Name", value: model.company.legalName },
    { label: "Entity Type", value: model.company.entityType },
    { label: "Incorporated", value: model.company.incorporationDateFormatted },
    { label: "Initial Capital", value: model.company.initialCapitalFormatted },
    { label: "Known Directors", value: model.companyInfo.currentDirectors.join(", ") || "Not in dataset", missing: !model.companyInfo.currentDirectors.length },
    { label: "CIN", value: model.company.cin || "Not in dataset", missing: !model.company.cin },
    { label: "ROC", value: model.company.roc || "Not in dataset", missing: !model.company.roc },
  ]);
}

/* ==========================================================================
   Financial Performance Renderers
   ========================================================================== */
function populateFinancialYearFilter(analytics) {
  const select = document.getElementById("financialYearSelect");
  if (!select) return;
  select.innerHTML = [
    '<option value="all">All Years</option>',
    ...analytics.enrichedYears.slice().reverse().map((row) => {
      const tag = !row.available ? " (Missing)" : row.isRevised ? " (Revised)" : "";
      return `<option value="${escapeHtml(row.fiscalYear)}">FY ${escapeHtml(row.fiscalYear)}${tag}</option>`;
    }),
  ].join("");
  select.value = state.selectedFinancialYear;
}

function renderChartInsightPanel(analytics) {
  const latest = analytics.latestYear;
  const dec = analytics.revenueGrowth.largestDecrease;
  const revGroup = analytics.enrichedYears.find((y) => y.isRevised);
  const missing = analytics.missingYears;

  if (!latest) {
    setText("chartInsightTitle", "No financial records loaded");
    setText("chartInsightBody", "Add accounts filings to data/filings.json to generate financial takeaways.");
    return;
  }

  const yoy = latest.consecutiveYoY;
  setText(
    "chartInsightTitle",
    `FY ${latest.fiscalYear} reached ${formatCompactInr(latest.revenueInr, { maxDecimals: 3 })} revenue`
  );
  setText(
    "chartInsightBody",
    yoy?.revenueGrowthPct !== null && dec && dec.fiscalYear === yoy.comparedToFiscalYear
      ? `Revenue rose substantially in FY ${latest.fiscalYear} (${formatSignedPct(yoy.revenueGrowthPct)}) following a sharp decline in FY ${dec.fiscalYear} (${formatSignedPct(dec.revenueGrowthPct)}).`
      : `Latest net profit was ${formatCurrency(latest.profitInr)} at a ${latest.netMarginPct}% net margin.`
  );

  const bullets = [];
  if (yoy?.possibleUnitError) {
    bullets.push({ tone: "warning", text: `FY ${yoy.comparedToFiscalYear} filing is reported in a different unit scale (~100× shift) — verify the raw filing before citing organic growth.` });
  }
  if (revGroup) {
    bullets.push({ tone: "positive", text: `FY ${revGroup.fiscalYear} uses revised filing ${revGroup.filingId} (${formatCompactInr(revGroup.revenueInr, { maxDecimals: 2 })} revenue).` });
  }
  if (missing.length > 0) {
    bullets.push({ tone: "warning", text: `Missing ${missing.map((m) => `FY ${m.fiscalYear}`).join(", ")} is plotted as an empty gap — never zero.` });
  }
  bullets.push({ tone: "positive", text: `${analytics.profitability.profitableYears.length} of ${analytics.availableYears.length} reported years were profitable.` });

  document.getElementById("chartInsightBullets").innerHTML = bullets
    .map(
      (b) => `<div class="narrative-bullet"><span class="narrative-bullet__dot narrative-bullet__dot--${b.tone}"></span><span>${escapeHtml(b.text)}</span></div>`
    )
    .join("");
}

function renderSelectedYearDetail(analytics) {
  const card = document.getElementById("selectedYearDetailCard");
  const body = document.getElementById("selectedYearDetailBody");
  if (!card || !body || state.selectedFinancialYear === "all") {
    if (card) card.hidden = true;
    return;
  }

  const row = analytics.enrichedYears.find((y) => y.fiscalYear === state.selectedFinancialYear);
  if (!row) { card.hidden = true; return; }

  card.hidden = false;
  setText("selectedYearTitle", `FY ${row.fiscalYear}`);
  const badge = document.getElementById("selectedYearBadge");
  if (badge) {
    badge.className = `badge ${!row.available ? "badge--warning" : row.isRevised ? "badge--info" : "badge--positive"}`;
    badge.textContent = !row.available ? "Missing Filing" : row.isRevised ? "Revised Accounts" : "Reported";
  }

  if (!row.available) {
    setText("selectedYearSubtitle", "No accounts filing exists for this period.");
    body.innerHTML = `<div class="empty-state empty-state--inline empty-state--compact"><h4 class="empty-state__title">FY ${escapeHtml(row.fiscalYear)} unavailable</h4><p class="empty-state__desc">Missing filings are shown as gaps and never assumed zero.</p></div>`;
    return;
  }

  setText("selectedYearSubtitle", `Filing ${row.filingId} · Filed ${formatDate(row.filedDate) || row.filedDate}`);
  let revHtml = "";
  if (row.revisionDetail?.hasRevision && row.revisionDetail.original) {
    const rev = row.revisionDetail;
    revHtml = `
      <div class="revision-compare">
        <h4 class="revision-compare__title">Original vs. Revised (${escapeHtml(rev.original.id)} → ${escapeHtml(rev.selectedFilingId)})</h4>
        <div class="revision-compare__grid">
          <div><div class="fy-detail-metric__label">Original (${escapeHtml(rev.original.id)})</div><div class="fy-detail-metric__value tabular-nums">${escapeHtml(formatCurrency(rev.original.revenueInr))}</div><div class="fy-detail-metric__sub">Profit: ${escapeHtml(formatCurrency(rev.original.profitInr))}</div></div>
          <div><div class="fy-detail-metric__label">Revised (${escapeHtml(rev.selectedFilingId)})</div><div class="fy-detail-metric__value tabular-nums">${escapeHtml(formatCurrency(rev.selected.revenueInr))}</div><div class="fy-detail-metric__sub">Profit: ${escapeHtml(formatCurrency(rev.selected.profitInr))}</div></div>
          <div><div class="fy-detail-metric__label">Difference</div><div class="fy-detail-metric__value tabular-nums">${rev.deltas.revenueDeltaInr >= 0 ? "+" : ""}${escapeHtml(formatCurrency(rev.deltas.revenueDeltaInr))}</div><div class="fy-detail-metric__sub">Profit: ${rev.deltas.profitDeltaInr >= 0 ? "+" : ""}${escapeHtml(formatCurrency(rev.deltas.profitDeltaInr))}</div></div>
        </div>
      </div>`;
  }

  body.innerHTML = `
    <div class="fy-detail-grid">
      <div><div class="fy-detail-metric__label">Filing ID</div><div class="fy-detail-metric__value mono">${escapeHtml(row.filingId)}</div><div class="fy-detail-metric__sub">${escapeHtml(formatDate(row.filedDate) || "—")}</div></div>
      <div><div class="fy-detail-metric__label">Revenue</div><div class="fy-detail-metric__value tabular-nums">${escapeHtml(formatCurrency(row.revenueInr))}</div><div class="fy-detail-metric__sub">Raw: ${escapeHtml(row.originalRevenue)} ${escapeHtml(row.originalUnit)}</div></div>
      <div><div class="fy-detail-metric__label">${row.profitInr < 0 ? "Net Loss" : "Net Profit"}</div><div class="fy-detail-metric__value tabular-nums ${row.profitInr < 0 ? "text-negative" : "text-positive"}">${escapeHtml(formatCurrency(row.profitInr))}</div><div class="fy-detail-metric__sub">Raw: ${escapeHtml(row.originalProfit)} ${escapeHtml(row.originalUnit)}</div></div>
      <div><div class="fy-detail-metric__label">Basis</div><div class="fy-detail-metric__value">${row.isRevised ? "Revised" : "Original"}</div><div class="fy-detail-metric__sub">${row.shareholders !== null ? `Shareholders: ${row.shareholders}` : "No return count"}</div></div>
    </div>
    ${revHtml}`;
}

function renderRevenueGrowthAnalysis(analytics) {
  const { largestIncrease, largestDecrease, overallTrend } = analytics.revenueGrowth;
  document.getElementById("revenueGrowthStats").innerHTML = `
    <div class="stat-tile stat-tile--positive">
      <div class="stat-tile__label">Largest Increase</div>
      <div class="stat-tile__value">${largestIncrease ? `+${formatCompactInr(largestIncrease.revenueDeltaInr, { maxDecimals: 3 })}` : "—"}</div>
      <div class="stat-tile__meta">${largestIncrease ? `FY ${largestIncrease.fiscalYear} (${formatSignedPct(largestIncrease.revenueGrowthPct)})${largestIncrease.possibleUnitError ? " · ⚠ check prior unit" : ""}` : "None"}</div>
    </div>
    <div class="stat-tile stat-tile--negative">
      <div class="stat-tile__label">Largest Decrease</div>
      <div class="stat-tile__value">${largestDecrease ? formatCompactInr(largestDecrease.revenueDeltaInr, { maxDecimals: 3 }) : "—"}</div>
      <div class="stat-tile__meta">${largestDecrease ? `FY ${largestDecrease.fiscalYear} (${formatSignedPct(largestDecrease.revenueGrowthPct)})${largestDecrease.possibleUnitError ? " · ⚠ check filing unit" : ""}` : "None"}</div>
    </div>
    <div class="stat-tile">
      <div class="stat-tile__label">Overall Trend</div>
      <div class="stat-tile__value">${overallTrend ? `${overallTrend.multiple}× ${overallTrend.direction}` : "—"}</div>
      <div class="stat-tile__meta">${overallTrend ? `FY ${overallTrend.fromYear} → FY ${overallTrend.toYear}` : "Insufficient data"}</div>
    </div>`;
}

function renderProfitabilityAnalysis(analytics) {
  const { profitableYears, lossYears, highestProfit, lowestProfit } = analytics.profitability;
  document.getElementById("profitabilitySummary").innerHTML = `
    <div class="profit-row profit-row--positive"><div><div class="profit-row__label">Profitable Years</div><div class="profit-row__years">${profitableYears.map((y) => `FY ${y.fiscalYear}`).join(", ") || "None"}</div></div><div class="profit-row__value text-positive">${profitableYears.length} / ${analytics.availableYears.length}</div></div>
    <div class="profit-row profit-row--negative"><div><div class="profit-row__label">Loss-Making Years</div><div class="profit-row__years">${lossYears.map((y) => `FY ${y.fiscalYear}`).join(", ") || "None"}</div></div><div class="profit-row__value ${lossYears.length ? "text-negative" : ""}">${lossYears.length} / ${analytics.availableYears.length}</div></div>
    <div class="profit-row profit-row--positive"><div><div class="profit-row__label">Highest Profit</div><div class="profit-row__years">${highestProfit ? `FY ${highestProfit.fiscalYear} · ${highestProfit.netMarginPct}% margin` : "—"}</div></div><div class="profit-row__value text-positive">${highestProfit ? formatCompactInr(highestProfit.profitInr) : "—"}</div></div>
    <div class="profit-row profit-row--negative"><div><div class="profit-row__label">Lowest Profit</div><div class="profit-row__years">${lowestProfit ? `FY ${lowestProfit.fiscalYear} · ${lowestProfit.netMarginPct}% margin` : "—"}</div></div><div class="profit-row__value ${lowestProfit?.profitInr < 0 ? "text-negative" : ""}">${lowestProfit ? formatCompactInr(lowestProfit.profitInr) : "—"}</div></div>`;
}

function renderFinancialKeyInsights(analytics) {
  setText("financialInsightsCount", String(analytics.keyInsights.length));
  document.getElementById("financialKeyInsightsGrid").innerHTML = analytics.keyInsights
    .map(
      (item) => `
      <article class="insight-card insight-card--${escapeHtml(item.tone)}">
        <div class="insight-card__head">
          <span class="badge ${item.tone === "positive" ? "badge--positive" : item.tone === "danger" ? "badge--danger" : item.tone === "info" ? "badge--info" : "badge--warning"}">${escapeHtml(item.badge)}</span>
          <span class="mono text-muted" style="font-size:0.72rem;">FY ${escapeHtml(item.fiscalYear)}</span>
        </div>
        <h4 class="insight-card__title">${escapeHtml(item.title)}</h4>
        <p class="insight-card__desc">${escapeHtml(item.description)}</p>
      </article>`
    )
    .join("");
}

function renderFinancialTable(analytics) {
  const container = document.getElementById("financialTableContainer");
  if (!container) return;
  const years = analytics.enrichedYears;
  if (!years.length) {
    container.innerHTML = `<div class="empty-state empty-state--inline"><h4 class="empty-state__title">No financial ledger rows</h4></div>`;
    return;
  }

  container.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Fiscal Year</th><th>Status</th>
          <th class="align-right">Revenue (INR)</th>
          <th class="align-right">Profit / Loss (INR)</th>
          <th class="align-right">Margin</th>
          <th class="align-right">YoY Growth</th>
          <th>Filing ID</th>
        </tr>
      </thead>
      <tbody>
        ${years
          .map((row) => {
            const yoy = row.consecutiveYoY;
            const growth = !row.available
              ? "—"
              : yoy?.revenueGrowthPct !== null
              ? `<span class="${yoy.revenueGrowthPct >= 0 ? "text-positive" : "text-negative"}">${escapeHtml(formatSignedPct(yoy.revenueGrowthPct))}</span>${yoy.possibleUnitError ? " ⚠" : ""}`
              : yoy?.blockedByMissingYear
              ? `<span class="text-muted">N/A (gap)</span>`
              : `<span class="text-muted">Baseline</span>`;
            const badge = !row.available
              ? `<span class="badge badge--warning">Missing</span>`
              : row.isRevised
              ? `<span class="badge badge--info">Revised</span>`
              : `<span class="badge badge--positive">Reported</span>`;

            return `<tr class="is-clickable${state.selectedFinancialYear === row.fiscalYear ? " is-selected" : ""}${!row.available ? " is-missing-row" : ""}" data-fy-row="${escapeHtml(row.fiscalYear)}">
              <td><strong>FY ${escapeHtml(row.fiscalYear)}</strong></td>
              <td>${badge}</td>
              <td class="align-right tabular-nums">${row.available ? escapeHtml(formatCurrency(row.revenueInr)) : "Unavailable"}</td>
              <td class="align-right tabular-nums ${row.profitInr < 0 ? "text-negative" : row.profitInr > 0 ? "text-positive" : ""}">${row.available ? escapeHtml(formatCurrency(row.profitInr)) : "Unavailable"}</td>
              <td class="align-right tabular-nums">${row.netMarginPct !== null ? `${row.netMarginPct}%` : "—"}</td>
              <td class="align-right tabular-nums">${growth}</td>
              <td class="mono">${row.filingId ? escapeHtml(row.filingId) : "—"}</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>`;
}

/* ==========================================================================
   Timeline, Governance, Funding & Loans
   ========================================================================== */
function getCategoryIconSvg(category) {
  switch (category) {
    case "registration": return '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/></svg>';
    case "funding": return '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>';
    case "loan": return '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>';
    case "director": return '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>';
    default: return '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
  }
}

function renderTimeline(story) {
  const container = document.getElementById("timelineContainer");
  const filtered = filterTimelineEvents(story.timeline, state.activeTimelineFilter);
  setText(
    "timelineCountLabel",
    state.activeTimelineFilter === "all"
      ? `${filtered.length} unique events ordered by filing date (${story.excludedDuplicatesCount} duplicate excluded)`
      : `${filtered.length} events matching "${state.activeTimelineFilter}"`
  );

  if (!filtered.length) {
    container.innerHTML = `<div class="empty-state empty-state--inline empty-state--compact"><h4 class="empty-state__title">No events match this filter</h4></div>`;
    return;
  }

  const grouped = new Map();
  for (const evt of filtered) {
    const list = grouped.get(evt.year) || [];
    list.push(evt);
    grouped.set(evt.year, list);
  }

  container.innerHTML = [...grouped.entries()]
    .map(
      ([year, events]) => `
      <div class="timeline-year-group">
        <div class="timeline-year-label">${escapeHtml(year)}</div>
        <div class="timeline-year-events">
          ${events
            .map((evt) => {
              const tone = evt.hasDataWarning
                ? "tl-card--warning"
                : evt.highlightTone === "loss"
                ? "tl-card--loss"
                : evt.highlightTone === "info"
                ? "tl-card--info"
                : evt.highlightTone === "positive"
                ? "tl-card--positive"
                : evt.isSuperseded
                ? "tl-card--superseded"
                : "";
              const badge = evt.hasDataWarning
                ? `<span class="badge badge--warning">Data Warning</span>`
                : evt.isRevised
                ? `<span class="badge badge--info">Revised</span>`
                : evt.isSuperseded
                ? `<span class="badge badge--neutral">Superseded</span>`
                : `<span class="badge badge--positive">Confirmed</span>`;
              return `
                <article class="tl-card ${tone}">
                  <span class="tl-card__node" aria-hidden="true"></span>
                  <button type="button" class="tl-card__trigger" data-tl-open="${escapeHtml(evt.id)}">
                    <div class="tl-card__top">
                      <div class="tl-card__badges">
                        <span class="tl-cat-badge tl-cat-badge--${escapeHtml(evt.category)}">${getCategoryIconSvg(evt.category)} ${escapeHtml(evt.categoryLabel)}</span>
                        ${badge}
                        ${evt.financialYear ? `<span class="badge badge--neutral">FY ${escapeHtml(evt.financialYear)}</span>` : ""}
                      </div>
                      <span class="tl-card__date">${escapeHtml(formatDate(evt.date, "short") || evt.date)} · ${escapeHtml(evt.filingId)}</span>
                    </div>
                    <div class="tl-card__title-row">
                      <h4 class="tl-card__title">${escapeHtml(evt.title)}</h4>
                      <span class="tl-card__inspect-hint">Inspect →</span>
                    </div>
                    <p class="tl-card__summary">${escapeHtml(evt.summary)}</p>
                  </button>
                </article>`;
            })
            .join("")}
        </div>
      </div>`
    )
    .join("");
}

function renderRevisedComparisons(story) {
  const section = document.getElementById("revisedComparisonSection");
  if (!story.revisedComparisons.length) { section.hidden = true; return; }
  section.hidden = false;
  setText("revisedComparisonBadge", `${story.revisedComparisons.length} revised filing(s)`);

  document.getElementById("revisedComparisonContainer").innerHTML = story.revisedComparisons
    .map((rev) => {
      const o = rev.original, s = rev.selected, d = rev.deltas;
      return `
        <div class="compare-grid">
          <div class="compare-col">
            <div class="compare-col__head"><span class="compare-col__title">Original <span class="mono">${escapeHtml(o?.id)}</span></span><span class="badge badge--neutral">Original</span></div>
            <div class="compare-metric"><div class="compare-metric__label">Revenue (FY ${escapeHtml(rev.financialYear)})</div><div class="compare-metric__val">${escapeHtml(formatCurrency(o?.revenueInr))}</div></div>
            <div class="compare-metric"><div class="compare-metric__label">Profit</div><div class="compare-metric__val">${escapeHtml(formatCurrency(o?.profitInr))}</div></div>
          </div>
          <div class="compare-col compare-col--revised">
            <div class="compare-col__head"><span class="compare-col__title">Revised <span class="mono">${escapeHtml(s.id)}</span></span><span class="badge badge--info">Active</span></div>
            <div class="compare-metric"><div class="compare-metric__label">Revenue (FY ${escapeHtml(rev.financialYear)})</div><div class="compare-metric__val">${escapeHtml(formatCurrency(s.revenueInr))}</div></div>
            <div class="compare-metric"><div class="compare-metric__label">Profit</div><div class="compare-metric__val">${escapeHtml(formatCurrency(s.profitInr))}</div></div>
          </div>
          <div class="compare-col">
            <div class="compare-col__head"><span class="compare-col__title">Net Difference</span><span class="badge badge--warning">Audit Delta</span></div>
            <div class="compare-metric"><div class="compare-metric__label">Revenue ${d.revenueDeltaInr >= 0 ? "increased" : "decreased"}</div><div class="compare-metric__val ${d.revenueDeltaInr >= 0 ? "text-positive" : "text-negative"}">${d.revenueDeltaInr >= 0 ? "+" : ""}${escapeHtml(formatCurrency(d.revenueDeltaInr))}</div></div>
            <div class="compare-metric"><div class="compare-metric__label">Profit ${d.profitDeltaInr >= 0 ? "increased" : "decreased"}</div><div class="compare-metric__val ${d.profitDeltaInr >= 0 ? "text-positive" : "text-negative"}">${d.profitDeltaInr >= 0 ? "+" : ""}${escapeHtml(formatCurrency(d.profitDeltaInr))}</div></div>
          </div>
        </div>`;
    })
    .join("");
}

function renderDirectorHistory(story) {
  setText("knownDirectorsCountBadge", `${story.knownCurrentDirectors.length} known`);
  const avatarTones = ["blue", "teal", "purple"];
  document.getElementById("directorHistoryContainer").innerHTML = `
    <div class="director-list">
      ${story.directorProfiles
        .map((dir, i) => {
          const initials = dir.name
            .split(/\s+/)
            .slice(0, 2)
            .map((p) => p[0] || "")
            .join("")
            .toUpperCase();
          const avClass = dir.knownActive
            ? `director-avatar--${avatarTones[i % avatarTones.length]}`
            : "director-avatar--slate";
          return `
        <div class="director-card">
          <div class="director-card__lead">
            <span class="director-avatar ${avClass}" aria-hidden="true">${escapeHtml(initials)}</span>
            <div>
              <div class="director-card__name">${escapeHtml(dir.name)}</div>
              <div class="director-card__summary">${escapeHtml(dir.statusSummary)}</div>
              <div class="director-card__meta">Appointed ${escapeHtml(formatDate(dir.joinedDate, "short") || "—")} (${escapeHtml(dir.joinedFilingId || "—")})${dir.leftDate ? ` · Departed ${escapeHtml(formatDate(dir.leftDate, "short"))} (${escapeHtml(dir.leftFilingId)})` : ""}</div>
            </div>
          </div>
          <span class="badge ${dir.knownActive ? "badge--positive" : "badge--neutral"}">${dir.knownActive ? "No exit filed" : "Departed"}</span>
        </div>`;
        })
        .join("")}
    </div>
    <p class="director-caveat"><strong>Known directors per filings:</strong> ${escapeHtml(story.knownCurrentDirectors.join(", ") || "None")}. Ongoing tenure is not assumed without up-to-date registry extracts.</p>`;
}

function renderFundingAndLoans(story) {
  const { initialCapital, shareAllotments, loansRegistered, loansRepaid, inconsistencies } = story.fundingAndLoans;
  const allot = shareAllotments[0], reg = loansRegistered[0], rep = loansRepaid[0];
  document.getElementById("fundingLoanContainer").innerHTML = `
    <div class="activity-grid">
      <div class="activity-tile"><div class="activity-tile__label">Initial Capital</div><div class="activity-tile__value">${escapeHtml(initialCapital?.compact || "—")}</div><div class="activity-tile__meta">${escapeHtml(initialCapital?.formatted || "—")} · ${escapeHtml(initialCapital?.filingId || "—")}</div></div>
      <div class="activity-tile"><div class="activity-tile__label">Share Allotment</div><div class="activity-tile__value">${escapeHtml(allot?.compact || "—")}</div><div class="activity-tile__meta">${allot ? `${allot.shares.toLocaleString("en-IN")} shares · Equity` : "None"}</div></div>
      <div class="activity-tile"><div class="activity-tile__label">Loan Registered</div><div class="activity-tile__value">${escapeHtml(reg?.compact || "—")}</div><div class="activity-tile__meta">${reg ? `${escapeHtml(reg.lender)} · ${escapeHtml(formatDate(reg.date, "short"))}` : "None"}</div></div>
      <div class="activity-tile"><div class="activity-tile__label">Loan Repaid</div><div class="activity-tile__value">${escapeHtml(rep?.compact || "—")}</div><div class="activity-tile__meta">${rep ? `${escapeHtml(rep.lender)} · ${escapeHtml(formatDate(rep.date, "short"))}` : "None"}</div></div>
    </div>
    ${inconsistencies.map((i) => `<div class="activity-alert"><strong>Chronological inconsistency:</strong> ${escapeHtml(i.reason)}</div>`).join("")}
    <p class="activity-note">Share allotments are equity funding (never revenue/profit). Loan duration is not assumed without supporting statements.</p>`;
}

/* ==========================================================================
   Risk & Insights + Data Quality Scorecard + Filing Explorer
   ========================================================================== */
function renderFindingsGrid(report) {
  const grid = document.getElementById("findingsGrid");
  const filter = state.activeFindingFilter;
  const filtered = report.findings.filter((item) => {
    if (filter === "all") return true;
    if (filter.startsWith("cat:")) return item.category === filter.slice(4);
    if (filter.startsWith("sev:")) return item.severity === filter.slice(4);
    return true;
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state empty-state--inline empty-state--compact"><h4 class="empty-state__title">No findings match this filter</h4></div>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (item) => `
      <article class="finding-card finding-card--${escapeHtml(item.severity)}">
        <div class="finding-card__top">
          <div class="finding-card__badges">
            <span class="badge ${item.severity === "high" ? "badge--danger" : item.severity === "medium" ? "badge--warning" : "badge--info"}">${escapeHtml(item.severityLabel)}</span>
            <span class="badge badge--neutral">${escapeHtml(item.categoryLabel)}</span>
          </div>
          <span class="finding-card__ref">${escapeHtml(item.reference)}</span>
        </div>
        <h3 class="finding-card__title">${escapeHtml(item.title)}</h3>
        <div class="finding-card__rows">
          <div class="finding-card__row"><span class="finding-card__label">What happened?</span><p class="finding-card__text">${escapeHtml(item.whatHappened)}</p></div>
          <div class="finding-card__row"><span class="finding-card__label">Why it matters?</span><p class="finding-card__text">${escapeHtml(item.whyItMatters)}</p></div>
          <div class="finding-card__row"><span class="finding-card__label">How handled?</span><p class="finding-card__text">${escapeHtml(item.howHandled)}</p></div>
        </div>
      </article>`
    )
    .join("");
}

function renderRiskAndInsights(report) {
  const total = Math.max(report.findings.length, 1);
  const { high, medium, informational } = report.severityCounts;
  document.getElementById("riskSummaryStrip").innerHTML = `
    <div class="severity-overview__top">
      <div class="sev-block"><span class="sev-block__label">High Priority</span><span class="sev-block__value text-negative">${high}</span><span class="sev-block__sub">Require source verification</span></div>
      <div class="sev-block"><span class="sev-block__label">Medium Priority</span><span class="sev-block__value text-warning">${medium}</span><span class="sev-block__sub">Revisions &amp; missing periods</span></div>
      <div class="sev-block"><span class="sev-block__label">Informational</span><span class="sev-block__value">${informational}</span><span class="sev-block__sub">Growth &amp; structure context</span></div>
    </div>
    <div class="sev-bar" aria-label="Finding severity distribution">
      <div class="sev-bar__seg--high" style="width:${(high / total) * 100}%"></div>
      <div class="sev-bar__seg--medium" style="width:${(medium / total) * 100}%"></div>
      <div class="sev-bar__seg--info" style="width:${(informational / total) * 100}%"></div>
    </div>`;

  const bar = document.getElementById("findingsFilterBar");
  const labels = {
    all: `All (${report.findings.length})`,
    "cat:financial": `Financial (${report.categoryCounts.financial})`,
    "cat:filing": `Filing Issues (${report.categoryCounts.filing})`,
    "cat:structure": `Company Structure (${report.categoryCounts.structure})`,
    "sev:high": `High (${high})`,
    "sev:medium": `Medium (${medium})`,
    "sev:informational": `Informational (${informational})`,
  };
  bar?.querySelectorAll("[data-finding-filter]").forEach((btn) => {
    if (labels[btn.dataset.findingFilter]) btn.textContent = labels[btn.dataset.findingFilter];
  });
  renderFindingsGrid(report);
}

function renderDataQuality(model, report) {
  const qm = report.qualityMetrics;
  const issuesCount = model.dataQualitySummary.confirmedDataIssuesCount;
  const pct = qm.totalInputRecords > 0 ? Math.round((qm.validRecords / qm.totalInputRecords) * 100) : 0;
  const r = 38;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (pct / 100) * circ;

  const cleanUnique = Math.max(qm.validRecords - qm.duplicateRecords - qm.revisedRecords, 0);
  const sumBar = Math.max(qm.totalInputRecords + qm.missingFinancialYearsCount, 1);

  document.getElementById("dqScorecard").innerHTML = `
    <div class="dq-ring" aria-label="${qm.validRecords} of ${qm.totalInputRecords} records readable">
      <svg viewBox="0 0 92 92">
        <circle cx="46" cy="46" r="${r}" fill="none" stroke="#eceae4" stroke-width="8" />
        <circle cx="46" cy="46" r="${r}" fill="none" stroke="${issuesCount > 0 ? "#b4690e" : "#057a55"}" stroke-width="8" stroke-linecap="round"
          stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" />
      </svg>
      <div class="dq-ring__label"><span class="dq-ring__pct">${qm.validRecords}/${qm.totalInputRecords}</span><span class="dq-ring__sub">Readable</span></div>
    </div>
    <div>
      <h3 class="dq-scorecard__title">All ${qm.totalInputRecords} records could be read — ${issuesCount} data issue(s) need your check</h3>
      <p class="dq-scorecard__desc">File format is valid, while ${qm.duplicateRecords} duplicate was removed, ${qm.missingFinancialYearsCount} missing year was left blank, and ${issuesCount} data issue(s) were flagged so you aren't misled by a perfect score.</p>
      <div class="dq-stacked-bar">
        <div style="width:${(cleanUnique / sumBar) * 100}%;background:#057a55;" title="Clean unique records"></div>
        <div style="width:${(qm.revisedRecords / sumBar) * 100}%;background:#1d4ed8;" title="Revised filings"></div>
        <div style="width:${(qm.duplicateRecords / sumBar) * 100}%;background:#b4690e;" title="Duplicate excluded"></div>
        <div style="width:${(qm.missingFinancialYearsCount / sumBar) * 100}%;background:#be3636;" title="Missing financial year"></div>
      </div>
      <div class="dq-stacked-legend">
        <span><span class="legend-dot legend-dot--green"></span> Clean Unique (${cleanUnique})</span>
        <span><span class="legend-dot legend-dot--navy"></span> Revised (${qm.revisedRecords})</span>
        <span><span class="legend-dot legend-dot--amber"></span> Duplicate Excluded (${qm.duplicateRecords})</span>
        <span><span class="legend-dot legend-dot--red"></span> Missing FY (${qm.missingFinancialYearsCount})</span>
      </div>
    </div>`;

  document.getElementById("dataQualityKpiGrid").innerHTML = `
    <div class="dq-metric"><span class="dq-metric__label">Records Received</span><span class="dq-metric__value">${qm.totalInputRecords}</span><span class="dq-metric__meta">Raw JSON input</span></div>
    <div class="dq-metric dq-metric--positive"><span class="dq-metric__label">Valid Records</span><span class="dq-metric__value">${qm.validRecords}</span><span class="dq-metric__meta">Passed schema checks</span></div>
    <div class="dq-metric ${qm.duplicateRecords ? "dq-metric--warning" : ""}"><span class="dq-metric__label">Duplicate Records</span><span class="dq-metric__value">${qm.duplicateRecords}</span><span class="dq-metric__meta">Excluded from metrics</span></div>
    <div class="dq-metric"><span class="dq-metric__label">Revised Filings</span><span class="dq-metric__value">${qm.revisedRecords}</span><span class="dq-metric__meta">Preferred over originals</span></div>
    <div class="dq-metric ${qm.missingFinancialYearsCount ? "dq-metric--warning" : ""}"><span class="dq-metric__label">Missing FYs</span><span class="dq-metric__value">${qm.missingFinancialYearsCount}</span><span class="dq-metric__meta">${escapeHtml(qm.missingFinancialYears.join(", ") || "None")}</span></div>
    <div class="dq-metric ${qm.flaggedAnomalies ? "dq-metric--warning" : ""}"><span class="dq-metric__label">Flagged Anomalies</span><span class="dq-metric__value">${qm.flaggedAnomalies}</span><span class="dq-metric__meta">Issues &amp; observations</span></div>`;

  setText("dqIssuesCountBadge", `${report.qualityIssuesTable.length} issue type(s)`);
  document.getElementById("dataQualityIssuesTable").innerHTML = `
    <table class="data-table">
      <thead><tr><th>Issue</th><th>Affected Record</th><th>Detection</th><th>Handling</th></tr></thead>
      <tbody>
        ${report.qualityIssuesTable
          .map(
            (r) => `<tr>
            <td><span class="badge ${r.tone === "danger" ? "badge--danger" : r.tone === "warning" ? "badge--warning" : "badge--info"}">${escapeHtml(r.issue)}</span></td>
            <td class="mono"><strong>${escapeHtml(r.affectedRecord)}</strong></td>
            <td>${escapeHtml(r.detection)}</td>
            <td>${escapeHtml(r.handling)}</td>
          </tr>`
          )
          .join("")}
      </tbody>
    </table>`;

  document.getElementById("dataQualityAuditTable").innerHTML = `
    <table class="data-table">
      <thead><tr><th>Section</th><th>Check</th><th>Status</th><th>Observed</th></tr></thead>
      <tbody>
        ${model.dataQuality.auditChecks
          .map(
            (c) => `<tr>
            <td class="text-muted">${escapeHtml(c.section)}</td>
            <td><strong>${escapeHtml(c.field)}</strong></td>
            <td><span class="badge ${c.populated ? "badge--positive" : "badge--warning"}">${c.populated ? "Clean" : "Attention"}</span></td>
            <td>${escapeHtml(c.detail)}</td>
          </tr>`
          )
          .join("")}
      </tbody>
    </table>`;

  renderFactList("dataQualityMetaList", [
    { label: "Data Source", value: model.meta.dataSourceName },
    { label: "Dataset Path", value: model.meta.dataSourceReference, mono: true },
    { label: "Schema Version", value: `v${model.meta.schemaVersion}`, mono: true },
    { label: "Date Conversions", value: `${qm.dateNormalizationActions}` },
    { label: "Currency Conversions", value: `${qm.currencyNormalizationActions}` },
    { label: "Latest Filing", value: model.meta.lastUpdatedFormatted },
  ]);

  document.getElementById("dataTransparencyContent").innerHTML = report.transparencyPrinciples
    .map(
      (item) => `<div class="transparency-item"><h4 class="transparency-item__title">${escapeHtml(item.title)}</h4><p class="transparency-item__desc">${escapeHtml(item.detail)}</p></div>`
    )
    .join("");
}

function populateExplorerYearSelect(story) {
  const select = document.getElementById("explorerYearSelect");
  if (!select) return;
  select.innerHTML = [
    '<option value="all">All financial years</option>',
    '<option value="none">Event filings (no FY)</option>',
    ...story.explorerFiscalYears.map((fy) => `<option value="${escapeHtml(fy)}">FY ${escapeHtml(fy)}</option>`),
  ].join("");
}

function renderFilingExplorer(story) {
  const container = document.getElementById("filingExplorerContainer");
  const filtered = story.filingExplorerRows
    .filter((row) => {
      if (state.explorerCategory !== "all" && row.category !== state.explorerCategory) return false;
      if (state.explorerYear === "none" && row.financialYear !== null) return false;
      if (state.explorerYear !== "all" && state.explorerYear !== "none" && row.financialYear !== state.explorerYear) return false;
      if (state.explorerSearch && !`${row.id} ${row.form} ${row.financialYear || ""}`.toLowerCase().includes(state.explorerSearch)) return false;
      return true;
    })
    .sort((a, b) => {
      const cmp = (a.filedDate || "").localeCompare(b.filedDate || "");
      return state.explorerSort === "asc" ? cmp : -cmp;
    });

    const dupId = story.filingExplorerRows.find((r) => r.excludedDuplicatesCount > 0)?.id;
    setText(
      "explorerCountSubtitle",
      dupId
        ? `Showing ${filtered.length} of ${story.filingExplorerRows.length} unique filings (${story.excludedDuplicatesCount} duplicate excluded — inspect ${dupId} for audit copy)`
        : `Showing ${filtered.length} of ${story.filingExplorerRows.length} unique filings`
    );

  if (!filtered.length) {
    container.innerHTML = `<div class="empty-state empty-state--inline empty-state--compact"><h4 class="empty-state__title">No filings match your search</h4><p class="empty-state__desc">Clear filters to browse all records.</p></div>`;
    return;
  }

  container.innerHTML = `
    <table class="data-table">
      <thead><tr><th>Filing ID</th><th>Form Type</th><th>Filing Date</th><th>Financial Year</th><th>Status</th><th class="align-right">Inspect</th></tr></thead>
      <tbody>
        ${filtered
          .map((row) => {
            const cls =
              row.statusTone === "positive" ? "badge--positive" : row.statusTone === "info" ? "badge--info" : row.statusTone === "warning" ? "badge--warning" : "badge--neutral";
            return `<tr class="is-clickable" data-explorer-open="${escapeHtml(row.id)}">
              <td class="mono"><strong>${escapeHtml(row.id)}</strong></td>
              <td>${escapeHtml(row.form)} ${row.excludedDuplicatesCount ? `<span class="badge badge--neutral">1 dup excluded</span>` : ""}</td>
              <td class="tabular-nums">${escapeHtml(formatDate(row.filedDate, "short") || "—")}</td>
              <td>${row.financialYear ? `FY ${escapeHtml(row.financialYear)}` : `<span class="text-muted">—</span>`}</td>
              <td><span class="badge ${cls}">${escapeHtml(row.statusLabel)}</span></td>
              <td class="align-right"><button type="button" class="explorer-expand-btn" data-explorer-open="${escapeHtml(row.id)}">Inspect</button></td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>`;
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */
async function init() {
  bindNavigation();
  const loadingBanner = document.getElementById("loadingBanner");
  const mainEl = document.getElementById("main-content");

  const initialHash = window.location.hash.replace("#", "");
  if (VALID_SECTIONS.includes(initialHash)) setActiveSection(initialHash, { updateHash: false });

  try {
    const response = await fetch("./data/filings.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(response.status === 404 ? "FILE_NOT_FOUND: data/filings.json not found." : `HTTP ${response.status} loading data/filings.json`);
    }

    let rawData;
    try {
      rawData = await response.json();
    } catch {
      throw new Error("INVALID_JSON: data/filings.json contains invalid JSON syntax.");
    }

    if (!rawData || typeof rawData !== "object" || Array.isArray(rawData)) {
      throw new Error("INVALID_SCHEMA: data/filings.json must be a JSON object.");
    }

    const model = processCompanyDataset(rawData);
    const analytics = computeFinancialAnalytics(model);
    const story = buildStoryExplorerData(model, analytics);
    const report = buildRiskAndQualityReport(model, analytics, story);
    Object.assign(state, { model, analytics, story, report });

    renderHeroAndChrome(model, analytics, story);
    renderOverview(model, analytics, report);
    populateFinancialYearFilter(analytics);
    renderKpiStrip("financialKpiGrid", analytics, state.selectedFinancialYear);
    renderSelectedYearDetail(analytics);
    renderFinancialStudioMeta(analytics);
    renderFinancialTable(analytics);
    renderTimeline(story);
    renderRevisedComparisons(story);
    renderDirectorHistory(story);
    renderFundingAndLoans(story);
    populateExplorerYearSelect(story);
    renderFilingExplorer(story);
    renderRiskAndInsights(report);
    renderDataQuality(model, report);

    mountDashboardCharts(model, analytics, {
      selectedYear: state.selectedFinancialYear,
      chartTypes: state.fpChartTypes,
      overviewSeries: state.overviewSeries,
      onSelectYear: handleYearSelection,
    });
  } catch (error) {
    console.error("Company Story failed to load:", error);
    document.getElementById("dataSourceDot")?.classList.add("is-error");
    setText("dataSourceValue", "Unavailable");
    setText("companyNameHeading", "Dataset Not Connected");
    setText("companyOverviewText", "Serve this folder over a local HTTP server and confirm data/filings.json is valid JSON.");
    showLoadNotice(
      "Could not load data/filings.json.",
      window.location.protocol === "file:"
        ? "Browsers block fetch() on file:// URLs. Run: python -m http.server 8080 and open http://localhost:8080."
        : error.message
    );
  } finally {
    if (loadingBanner) loadingBanner.hidden = true;
    mainEl?.setAttribute("aria-busy", "false");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  init();
  initDashboardAuthIndicator();
});

/**
 * Non-blocking auth indicator for the public dashboard topbar.
 * Dashboard remains 100% accessible even if Firebase is unconfigured or offline.
 */
async function initDashboardAuthIndicator() {
  const topBtn = document.getElementById("topbarAuthBtn");
  const topLabel = document.getElementById("topbarAuthLabel");
  const topAvatar = document.getElementById("topbarAuthAvatar");
  const mobileLink = document.getElementById("mobileAuthLink");
  if (!topBtn || !topLabel) return;

  try {
    const { observeAuthState, isUserVerified } = await import("./authService.js");
    observeAuthState((user) => {
      if (!user) {
        topBtn.href = "auth.html";
        topBtn.classList.remove("is-signed-in");
        topLabel.textContent = "Sign in";
        if (topAvatar) topAvatar.hidden = true;
        if (mobileLink) {
          mobileLink.href = "auth.html";
          mobileLink.textContent = "Sign in / Create account";
        }
        return;
      }

      const verified = isUserVerified(user);
      const name = user.displayName || user.email?.split("@")[0] || "Profile";
      const initials = name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0] || "")
        .join("")
        .toUpperCase();

      topBtn.href = verified ? "profile.html" : "auth.html?view=verify";
      topBtn.classList.add("is-signed-in");
      topLabel.textContent = verified ? name : "Verify email";
      if (topAvatar) {
        topAvatar.hidden = false;
        if (user.photoURL) {
          topAvatar.innerHTML = `<img src="${escapeHtml(user.photoURL)}" alt="" referrerpolicy="no-referrer" />`;
        } else {
          topAvatar.textContent = initials || "U";
        }
      }
      if (mobileLink) {
        mobileLink.href = topBtn.href;
        mobileLink.textContent = verified ? `Profile (${name})` : "Verify email";
      }
    });
  } catch (err) {
    // Public dashboard stays fully functional even if Firebase CDN is unreachable
    console.warn("Auth indicator skipped:", err?.message || err);
  }
}
