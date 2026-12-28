/**
 * charts.js
 * Modular Chart.js wrapper aligned with the warm-alabaster & midnight-navy palette.
 * Features:
 * - Smooth, restrained animations
 * - Revenue / Profit visibility toggles
 * - Latest financial year accent highlighting
 * - Explicit zero baseline, red/green profit-loss coloring & null gaps for missing FYs
 * - Full try/catch render error boundary
 */

import { formatCurrency, formatCompactInr } from "./dataProcessor.js";

const PALETTE = {
  navy: "#0b172a",
  navyLatest: "#0b172a",
  navySoft: "rgba(11, 23, 42, 0.78)",
  navyMuted: "rgba(11, 23, 42, 0.18)",
  navyFill: "rgba(11, 23, 42, 0.06)",
  emerald: "#057a55",
  emeraldMuted: "rgba(5, 122, 85, 0.22)",
  coral: "#be3636",
  coralMuted: "rgba(190, 54, 54, 0.22)",
  accent: "#1d4ed8",
  slate: "#5a6578",
  zeroLine: "#94a3b8",
  grid: "#eceae4",
  tooltipBg: "#0b172a",
};

const activeCharts = new Map();

export function initChartDefaults() {
  if (typeof window.Chart === "undefined") return false;
  const { defaults } = window.Chart;
  defaults.font.family = '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  defaults.font.size = 11.5;
  defaults.color = PALETTE.slate;
  defaults.responsive = true;
  defaults.maintainAspectRatio = false;
  defaults.animation = { duration: 420, easing: "easeOutQuart" };
  defaults.plugins.tooltip.backgroundColor = PALETTE.tooltipBg;
  defaults.plugins.tooltip.titleColor = "#ffffff";
  defaults.plugins.tooltip.bodyColor = "#e2e8f0";
  defaults.plugins.tooltip.padding = 12;
  defaults.plugins.tooltip.cornerRadius = 7;
  defaults.plugins.tooltip.boxPadding = 4;
  defaults.plugins.legend.display = false;
  return true;
}

export function destroyChart(canvasId) {
  const existing = activeCharts.get(canvasId);
  if (existing) {
    existing.destroy();
    activeCharts.delete(canvasId);
  }
}

function showEmpty(emptyStateId, title = null, desc = null) {
  const el = document.getElementById(emptyStateId);
  if (!el) return;
  el.hidden = false;
  if (title) {
    const t = el.querySelector(".empty-state__title");
    if (t) t.textContent = title;
  }
  if (desc) {
    const d = el.querySelector(".empty-state__desc");
    if (d) d.textContent = desc;
  }
}

export function renderChart(canvasId, emptyStateId, config, hasData) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  destroyChart(canvasId);

  if (!hasData) {
    canvas.hidden = true;
    showEmpty(emptyStateId);
    return null;
  }

  if (typeof window.Chart === "undefined") {
    canvas.hidden = true;
    showEmpty(
      emptyStateId,
      "Chart library unavailable",
      "Chart.js could not be loaded (check network connectivity). All normalized figures remain available in KPI cards and tables."
    );
    return null;
  }

  try {
    canvas.hidden = false;
    const emptyEl = document.getElementById(emptyStateId);
    if (emptyEl) emptyEl.hidden = true;
    const instance = new window.Chart(canvas.getContext("2d"), config);
    activeCharts.set(canvasId, instance);
    return instance;
  } catch (error) {
    console.error(`Chart render failed for #${canvasId}:`, error);
    canvas.hidden = true;
    showEmpty(
      emptyStateId,
      "Unable to render chart",
      `Rendering error (${error.message}). Normalized data remains accessible in tables.`
    );
    return null;
  }
}

function currencyScaleY() {
  return {
    grid: {
      color: (ctx) => (ctx.tick?.value === 0 ? PALETTE.zeroLine : PALETTE.grid),
      lineWidth: (ctx) => (ctx.tick?.value === 0 ? 1.4 : 1),
    },
    border: { display: false },
    ticks: { callback: (value) => formatCompactInr(Number(value)) || value },
  };
}

function percentScaleY() {
  return {
    grid: {
      color: (ctx) => (ctx.tick?.value === 0 ? PALETTE.zeroLine : PALETTE.grid),
      lineWidth: (ctx) => (ctx.tick?.value === 0 ? 1.4 : 1),
    },
    border: { display: false },
    ticks: { callback: (value) => `${Number(value).toLocaleString("en-IN")}%` },
  };
}

function formatTooltipInr(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "Unavailable (missing filing)";
  }
  return `${formatCurrency(value)} (${formatCompactInr(value, { maxDecimals: 3 })})`;
}

/**
 * Main Financial Performance chart supporting Annual vs YoY Growth,
 * Revenue/Profit series visibility toggle, selected-year dimming,
 * and subtle emphasis on the latest available financial year.
 */
export function mountMainFinancialChart(
  analytics,
  { mode = "annual", selectedYear = "all", series = "both", onSelectYear = null } = {}
) {
  initChartDefaults();
  const years = analytics?.enrichedYears || [];
  const hasData = years.some((y) => y.available);
  const latestFy = analytics?.latestYear?.fiscalYear || null;
  const isFiltered = selectedYear !== "all";
  const labels = years.map((y) => `FY ${y.fiscalYear}`);

  const clickHandler = (_event, elements) => {
    if (!onSelectYear || !elements.length) return;
    const targetYear = years[elements[0].index]?.fiscalYear;
    if (targetYear) onSelectYear(selectedYear === targetYear ? "all" : targetYear);
  };

  if (mode === "growth") {
    const data = years.map((y) => y.consecutiveYoY?.revenueGrowthPct ?? null);
    const colors = years.map((y) => {
      const val = y.consecutiveYoY?.revenueGrowthPct;
      const dimmed = isFiltered && y.fiscalYear !== selectedYear;
      if (val === null) return "transparent";
      if (val < 0) return dimmed ? PALETTE.coralMuted : PALETTE.coral;
      return dimmed ? PALETTE.emeraldMuted : PALETTE.emerald;
    });

    renderChart(
      "financialRevenueProfitChart",
      "financialRevenueProfitEmpty",
      {
        type: "bar",
        data: {
          labels,
          datasets: [{ label: "YoY Revenue Growth (%)", data, backgroundColor: colors, borderRadius: 4, maxBarThickness: 40 }],
        },
        options: {
          onClick: clickHandler,
          onHover: (e, els) => { e.native.target.style.cursor = els.length ? "pointer" : "default"; },
          interaction: { mode: "index", intersect: false },
          plugins: {
            tooltip: {
              callbacks: {
                title: (items) => `FY ${years[items[0].dataIndex].fiscalYear}`,
                label: (ctx) => {
                  const row = years[ctx.dataIndex];
                  const yoy = row.consecutiveYoY;
                  if (!row.available) return "Missing FY — no filing";
                  if (yoy?.blockedByMissingYear) return `Skipped: prior FY ${yoy.missingPriorYear} missing`;
                  if (yoy?.revenueGrowthPct === null) return "Baseline year";
                  return `Growth vs FY ${yoy.comparedToFiscalYear}: ${yoy.revenueGrowthPct > 0 ? "+" : ""}${yoy.revenueGrowthPct.toLocaleString("en-IN")}%`;
                },
                afterLabel: (ctx) => {
                  const yoy = years[ctx.dataIndex].consecutiveYoY;
                  if (!yoy || yoy.revenueDeltaInr === null) return null;
                  const lines = [`Delta: ${yoy.revenueDeltaInr >= 0 ? "+" : ""}${formatCurrency(yoy.revenueDeltaInr)}`];
                  if (yoy.possibleUnitError) lines.push("⚠ Possible unit mismatch (lakhs vs crores)");
                  return lines;
                },
              },
            },
          },
          scales: { x: { grid: { display: false }, border: { display: false } }, y: percentScaleY() },
        },
      },
      hasData
    );
    return;
  }

  const datasets = [];

  if (series === "both" || series === "revenue") {
    datasets.push({
      label: "Revenue (INR)",
      data: years.map((y) => (y.available ? y.revenueInr : null)),
      backgroundColor: years.map((y) => {
        if (isFiltered && y.fiscalYear !== selectedYear) return PALETTE.navyMuted;
        return y.fiscalYear === latestFy ? PALETTE.navyLatest : PALETTE.navySoft;
      }),
      borderRadius: 4,
      maxBarThickness: series === "revenue" ? 44 : 30,
    });
  }

  if (series === "both" || series === "profit") {
    datasets.push({
      label: "Net Profit / Loss (INR)",
      data: years.map((y) => (y.available ? y.profitInr : null)),
      backgroundColor: years.map((y) => {
        const dimmed = isFiltered && y.fiscalYear !== selectedYear;
        if (!y.available || y.profitInr === null) return "transparent";
        if (y.profitInr < 0) return dimmed ? PALETTE.coralMuted : PALETTE.coral;
        return dimmed ? PALETTE.emeraldMuted : PALETTE.emerald;
      }),
      borderRadius: 4,
      maxBarThickness: series === "profit" ? 44 : 30,
    });
  }

  renderChart(
    "financialRevenueProfitChart",
    "financialRevenueProfitEmpty",
    {
      type: "bar",
      data: { labels, datasets },
      options: {
        onClick: clickHandler,
        onHover: (e, els) => { e.native.target.style.cursor = els.length ? "pointer" : "default"; },
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              title: (items) => {
                const row = years[items[0].dataIndex];
                if (!row.available) return `FY ${row.fiscalYear} · Missing Filing`;
                return `FY ${row.fiscalYear} · ${row.filingId}${row.isRevised ? " (Revised)" : ""}${row.fiscalYear === latestFy ? " · Latest" : ""}`;
              },
              label: (ctx) => {
                const row = years[ctx.dataIndex];
                if (!row.available) return ctx.datasetIndex === 0 ? "No filing available (not zero)" : null;
                const isRev = ctx.dataset.label.startsWith("Revenue");
                const lbl = isRev ? "Revenue" : row.profitInr < 0 ? "Net Loss" : "Net Profit";
                return `${lbl}: ${formatTooltipInr(ctx.parsed.y)}`;
              },
              afterBody: (items) => {
                const row = years[items[0].dataIndex];
                if (!row.available) return [];
                const lines = [];
                if (row.netMarginPct !== null) lines.push(`Net Margin: ${row.netMarginPct}%`);
                if (row.sourceUnit) lines.push(`Source unit: ${row.sourceUnit}`);
                if (row.consecutiveYoY?.possibleUnitError) lines.push("⚠ ~100× scale shift vs prior FY — verify unit");
                return lines;
              },
            },
          },
        },
        scales: { x: { grid: { display: false }, border: { display: false } }, y: currencyScaleY() },
      },
    },
    hasData
  );
}

export function mountOverviewChart(model, { series = "both" } = {}) {
  initChartDefaults();
  const income = model.financials.income || [];
  const datasets = [];

  if (series === "both" || series === "revenue") {
    datasets.push({
      label: "Revenue",
      data: income.map((r) => r.revenue),
      borderColor: "#2563eb",
      backgroundColor: "rgba(37, 99, 235, 0.12)",
      fill: series === "both" || series === "revenue",
      tension: 0.24,
      cubicInterpolationMode: "monotone",
      borderWidth: 2.6,
      pointRadius: 4,
      pointHoverRadius: 6.5,
      pointBackgroundColor: "#2563eb",
      pointBorderColor: "#ffffff",
      pointBorderWidth: 1.5,
      spanGaps: false,
    });
  }

  if (series === "both" || series === "profit") {
    datasets.push({
      label: "Net Profit / Loss",
      data: income.map((r) => r.netProfit),
      borderColor: "#059669",
      backgroundColor: "rgba(5, 150, 105, 0.1)",
      fill: series === "profit",
      tension: 0.24,
      cubicInterpolationMode: "monotone",
      borderWidth: 2.5,
      pointRadius: 4,
      pointHoverRadius: 6.5,
      pointBackgroundColor: income.map((r) =>
        r.netProfit !== null && r.netProfit < 0 ? "#e11d48" : "#059669"
      ),
      pointBorderColor: "#ffffff",
      pointBorderWidth: 1.5,
      spanGaps: false,
    });
  }

  renderChart(
    "overviewTrendChart",
    "overviewTrendEmpty",
    {
      type: "line",
      data: { labels: income.map((r) => `FY ${r.fiscalYear}`), datasets },
      options: {
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: true, position: "bottom", align: "start" },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatTooltipInr(ctx.parsed.y)}`,
            },
          },
        },
        scales: { x: { grid: { display: false }, border: { display: false } }, y: currencyScaleY() },
      },
    },
    income.length > 0
  );
}

export function mountRevenueGrowthChart(analytics, { selectedYear = "all" } = {}) {
  initChartDefaults();
  const years = analytics?.enrichedYears || [];
  const hasGrowth = years.some((y) => y.consecutiveYoY?.revenueGrowthPct !== null);
  const isFiltered = selectedYear !== "all";

  renderChart(
    "financialGrowthChart",
    "financialGrowthEmpty",
    {
      type: "bar",
      data: {
        labels: years.map((y) => `FY ${y.fiscalYear}`),
        datasets: [
          {
            label: "Consecutive YoY Growth (%)",
            data: years.map((y) => y.consecutiveYoY?.revenueGrowthPct ?? null),
            backgroundColor: years.map((y) => {
              const val = y.consecutiveYoY?.revenueGrowthPct;
              const dimmed = isFiltered && y.fiscalYear !== selectedYear;
              if (val === null) return "transparent";
              if (val < 0) return dimmed ? PALETTE.coralMuted : PALETTE.coral;
              return dimmed ? PALETTE.emeraldMuted : PALETTE.emerald;
            }),
            borderRadius: 4,
            maxBarThickness: 34,
          },
        ],
      },
      options: {
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const row = years[ctx.dataIndex];
                const yoy = row.consecutiveYoY;
                if (!row.available) return "Missing FY — no data";
                if (yoy?.blockedByMissingYear) return `Skipped: FY ${yoy.missingPriorYear} missing`;
                if (yoy?.revenueGrowthPct === null) return "Baseline year";
                return `${yoy.revenueGrowthPct > 0 ? "+" : ""}${yoy.revenueGrowthPct.toLocaleString("en-IN")}% (${yoy.revenueDeltaInr >= 0 ? "+" : ""}${formatCompactInr(yoy.revenueDeltaInr)})`;
              },
            },
          },
        },
        scales: { x: { grid: { display: false }, border: { display: false } }, y: percentScaleY() },
      },
    },
    hasGrowth
  );
}

export function mountMarginChart(analytics, { selectedYear = "all" } = {}) {
  initChartDefaults();
  const years = analytics?.enrichedYears || [];
  const hasMargins = years.some((y) => y.available && y.netMarginPct !== null);
  const isFiltered = selectedYear !== "all";

  renderChart(
    "financialMarginsChart",
    "financialMarginsEmpty",
    {
      type: "bar",
      data: {
        labels: years.map((y) => `FY ${y.fiscalYear}`),
        datasets: [
          {
            label: "Net Profit Margin (%)",
            data: years.map((y) => (y.available ? y.netMarginPct : null)),
            backgroundColor: years.map((y) => {
              const dimmed = isFiltered && y.fiscalYear !== selectedYear;
              if (!y.available || y.netMarginPct === null) return "transparent";
              if (y.netMarginPct < 0) return dimmed ? PALETTE.coralMuted : PALETTE.coral;
              return dimmed ? PALETTE.emeraldMuted : PALETTE.emerald;
            }),
            borderRadius: 4,
            maxBarThickness: 32,
          },
        ],
      },
      options: {
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const row = years[ctx.dataIndex];
                if (!row.available) return "Missing FY — margin unavailable";
                return `Net Margin: ${row.netMarginPct}% (Profit: ${formatCompactInr(row.profitInr)})`;
              },
            },
          },
        },
        scales: { x: { grid: { display: false }, border: { display: false } }, y: percentScaleY() },
      },
    },
    hasMargins
  );
}

/**
 * Mounts all 8 colourful, interactive Financial Performance charts.
 * Every single value comes strictly from the processed analytics object.
 */
export function mountFinancialStudioCharts(
  analytics,
  { selectedYear = "all", chartTypes = {}, onSelectYear = null } = {}
) {
  initChartDefaults();
  const years = analytics?.enrichedYears || [];
  const available = years.filter((y) => y.available);
  const hasData = available.length > 0;
  const labels = years.map((y) => `FY ${y.fiscalYear}`);
  const isFiltered = selectedYear !== "all";
  const latestFy = analytics?.latestYear?.fiscalYear || null;

  const makeClickHandler = (yearList) => (_event, elements) => {
    if (!onSelectYear || !elements.length) return;
    const target = yearList[elements[0].index]?.fiscalYear;
    if (target) onSelectYear(selectedYear === target ? "all" : target);
  };

  const makeHover = (e, els) => {
    if (e?.native?.target) e.native.target.style.cursor = els.length ? "pointer" : "default";
  };

  const barScale = (idx, fy, activeColor, mutedColor) =>
    isFiltered && fy !== selectedYear ? mutedColor : activeColor;

  // ------------------------------------------------------------------
  // 1. REVENUE TREND (Line / Area or Bar)
  // ------------------------------------------------------------------
  const revType = chartTypes.fpRevenueTrendChart || "line";
  const revPointColors = years.map((y) => {
    if (!y.available) return "transparent";
    const g = y.consecutiveYoY?.revenueGrowthPct;
    if (g !== null && g < 0) return "#dc2626";
    if (g !== null && g > 0) return "#059669";
    return "#4338ca";
  });

  renderChart(
    "fpRevenueTrendChart",
    "fpRevenueTrendEmpty",
    {
      type: revType,
      data: {
        labels,
        datasets: [
          revType === "line"
            ? {
                label: "Revenue (INR)",
                data: years.map((y) => (y.available ? y.revenueInr : null)),
                borderColor: "#4338ca",
                backgroundColor: "rgba(67, 56, 202, 0.12)",
                fill: true,
                tension: 0.25,
                cubicInterpolationMode: "monotone",
                borderWidth: 2.6,
                spanGaps: false,
                pointRadius: years.map((y) =>
                  y.fiscalYear === selectedYear || y.fiscalYear === latestFy ? 6 : 4.5
                ),
                pointHoverRadius: 7.5,
                pointBackgroundColor: revPointColors,
                pointBorderColor: "#ffffff",
                pointBorderWidth: 1.5,
              }
            : {
                label: "Revenue (INR)",
                data: years.map((y) => (y.available ? y.revenueInr : null)),
                backgroundColor: years.map((y, i) =>
                  barScale(i, y.fiscalYear, revPointColors[i], "rgba(67, 56, 202, 0.2)")
                ),
                borderRadius: 6,
                maxBarThickness: 38,
              },
        ],
      },
      options: {
        onClick: makeClickHandler(years),
        onHover: makeHover,
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              title: (items) => {
                const r = years[items[0].dataIndex];
                return `FY ${r.fiscalYear}${r.isRevised ? " · Revised" : ""}${r.fiscalYear === latestFy ? " · Latest" : ""}`;
              },
              label: (ctx) => `Revenue: ${formatTooltipInr(ctx.parsed.y)}`,
              afterLabel: (ctx) => {
                const yoy = years[ctx.dataIndex].consecutiveYoY;
                if (yoy?.revenueGrowthPct !== null && yoy) {
                  return `Change vs FY ${yoy.comparedToFiscalYear}: ${yoy.revenueGrowthPct > 0 ? "+" : ""}${yoy.revenueGrowthPct.toLocaleString("en-IN")}%${yoy.possibleUnitError ? " ⚠ Check unit" : ""}`;
                }
                return yoy?.blockedByMissingYear ? `Prior FY ${yoy.missingPriorYear} missing` : null;
              },
            },
          },
        },
        scales: { x: { grid: { display: false }, border: { display: false } }, y: currencyScaleY() },
      },
    },
    hasData
  );

  // ------------------------------------------------------------------
  // 2. PROFIT & LOSS ANALYSIS (Green Profit / Red Loss, clear zero line)
  // ------------------------------------------------------------------
  const plType = chartTypes.fpProfitLossChart || "bar";
  const plColors = years.map((y, i) => {
    if (!y.available || y.profitInr === null) return "transparent";
    return y.profitInr < 0
      ? barScale(i, y.fiscalYear, "#ef4444", "rgba(239, 68, 68, 0.22)")
      : barScale(i, y.fiscalYear, "#10b981", "rgba(16, 185, 129, 0.22)");
  });

  renderChart(
    "fpProfitLossChart",
    "fpProfitLossEmpty",
    {
      type: plType,
      data: {
        labels,
        datasets: [
          plType === "bar"
            ? {
                label: "Profit / Loss (INR)",
                data: years.map((y) => (y.available ? y.profitInr : null)),
                backgroundColor: plColors,
                borderRadius: 5,
                maxBarThickness: 38,
              }
            : {
                label: "Profit / Loss (INR)",
                data: years.map((y) => (y.available ? y.profitInr : null)),
                borderColor: "#059669",
                backgroundColor: "rgba(16, 185, 129, 0.1)",
                fill: true,
                tension: 0.28,
                borderWidth: 2.5,
                spanGaps: false,
                pointRadius: 5,
                pointBackgroundColor: years.map((y) =>
                  y.profitInr !== null && y.profitInr < 0 ? "#ef4444" : "#10b981"
                ),
                pointBorderColor: "#ffffff",
                pointBorderWidth: 1.5,
              },
        ],
      },
      options: {
        onClick: makeClickHandler(years),
        onHover: makeHover,
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              title: (items) => {
                const r = years[items[0].dataIndex];
                return `FY ${r.fiscalYear}${r.isRevised ? " · Revised" : ""}`;
              },
              label: (ctx) => {
                const r = years[ctx.dataIndex];
                if (!r.available) return "Missing FY — no filing";
                return `${r.profitInr < 0 ? "Net Loss" : "Net Profit"}: ${formatTooltipInr(ctx.parsed.y)}`;
              },
              afterLabel: (ctx) => {
                const r = years[ctx.dataIndex];
                return r.available && r.netMarginPct !== null ? `Net Margin: ${r.netMarginPct}%` : null;
              },
            },
          },
        },
        scales: {
          x: { grid: { display: false }, border: { display: false } },
          y: {
            grid: {
              color: (c) => (c.tick?.value === 0 ? "#475569" : "#e8f0ec"),
              lineWidth: (c) => (c.tick?.value === 0 ? 1.8 : 1),
            },
            border: { display: false },
            ticks: { callback: (v) => formatCompactInr(Number(v)) || v },
          },
        },
      },
    },
    hasData
  );

  // ------------------------------------------------------------------
  // 3. REVENUE VS PROFIT (Dual-Axis Combined Bar + Line)
  // ------------------------------------------------------------------
  renderChart(
    "fpComboChart",
    "fpComboEmpty",
    {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            type: "bar",
            label: "Revenue",
            yAxisID: "yRev",
            data: years.map((y) => (y.available ? y.revenueInr : null)),
            backgroundColor: years.map((y, i) =>
              barScale(i, y.fiscalYear, "#2563eb", "rgba(37, 99, 235, 0.2)")
            ),
            borderRadius: 5,
            maxBarThickness: 32,
            order: 2,
          },
          {
            type: "line",
            label: "Profit / Loss",
            yAxisID: "yProf",
            data: years.map((y) => (y.available ? y.profitInr : null)),
            borderColor: "#d97706",
            backgroundColor: "#d97706",
            borderWidth: 2.6,
            tension: 0.28,
            spanGaps: false,
            pointRadius: 5,
            pointHoverRadius: 7,
            pointBackgroundColor: years.map((y) =>
              y.profitInr !== null && y.profitInr < 0 ? "#ef4444" : "#d97706"
            ),
            pointBorderColor: "#ffffff",
            pointBorderWidth: 1.5,
            order: 1,
          },
        ],
      },
      options: {
        onClick: makeClickHandler(years),
        onHover: makeHover,
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              title: (items) => `FY ${years[items[0].dataIndex].fiscalYear}`,
              label: (ctx) =>
                `${ctx.dataset.label}: ${formatTooltipInr(ctx.parsed.y)}`,
            },
          },
        },
        scales: {
          x: { grid: { display: false }, border: { display: false } },
          yRev: {
            position: "left",
            grid: { color: "#e8effa" },
            border: { display: false },
            title: { display: true, text: "Revenue", color: "#2563eb", font: { size: 10.5, weight: "600" } },
            ticks: { color: "#2563eb", callback: (v) => formatCompactInr(Number(v)) || v },
          },
          yProf: {
            position: "right",
            grid: { display: false },
            border: { display: false },
            title: { display: true, text: "Profit / Loss", color: "#b45309", font: { size: 10.5, weight: "600" } },
            ticks: { color: "#b45309", callback: (v) => formatCompactInr(Number(v)) || v },
          },
        },
      },
    },
    hasData
  );

  // ------------------------------------------------------------------
  // 4. PROFIT MARGIN (%) (Teal Line or Bar, red negative points)
  // ------------------------------------------------------------------
  const marginType = chartTypes.fpMarginChart || "line";
  const marginPointColors = years.map((y) => {
    if (!y.available || y.netMarginPct === null) return "transparent";
    return y.netMarginPct < 0 ? "#ef4444" : "#0d9488";
  });

  renderChart(
    "fpMarginChart",
    "fpMarginEmpty",
    {
      type: marginType,
      data: {
        labels,
        datasets: [
          marginType === "line"
            ? {
                label: "Net Profit Margin (%)",
                data: years.map((y) => (y.available ? y.netMarginPct : null)),
                borderColor: "#0d9488",
                backgroundColor: "rgba(13, 148, 136, 0.12)",
                fill: true,
                tension: 0.3,
                borderWidth: 2.5,
                spanGaps: false,
                pointRadius: 5,
                pointHoverRadius: 7,
                pointBackgroundColor: marginPointColors,
                pointBorderColor: "#ffffff",
                pointBorderWidth: 1.5,
              }
            : {
                label: "Net Profit Margin (%)",
                data: years.map((y) => (y.available ? y.netMarginPct : null)),
                backgroundColor: years.map((y, i) =>
                  barScale(i, y.fiscalYear, marginPointColors[i], "rgba(13, 148, 136, 0.22)")
                ),
                borderRadius: 5,
                maxBarThickness: 36,
              },
        ],
      },
      options: {
        onClick: makeClickHandler(years),
        onHover: makeHover,
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const r = years[ctx.dataIndex];
                if (!r.available) return "Missing FY — margin unavailable";
                return `Net Margin: ${r.netMarginPct}% (${formatCompactInr(r.profitInr)} on ${formatCompactInr(r.revenueInr)})`;
              },
            },
          },
        },
        scales: { x: { grid: { display: false }, border: { display: false } }, y: percentScaleY() },
      },
    },
    hasData
  );

  // ------------------------------------------------------------------
  // 5. YEAR-ON-YEAR REVENUE GROWTH (Consecutive only — never across gap!)
  // ------------------------------------------------------------------
  const hasGrowth = years.some((y) => y.consecutiveYoY?.revenueGrowthPct !== null);
  renderChart(
    "fpGrowthChart",
    "fpGrowthEmpty",
    {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "YoY Revenue Growth (%)",
            data: years.map((y) => y.consecutiveYoY?.revenueGrowthPct ?? null),
            backgroundColor: years.map((y, i) => {
              const g = y.consecutiveYoY?.revenueGrowthPct;
              if (g === null || g === undefined) return "transparent";
              return g < 0
                ? barScale(i, y.fiscalYear, "#ef4444", "rgba(239, 68, 68, 0.22)")
                : barScale(i, y.fiscalYear, "#10b981", "rgba(16, 185, 129, 0.22)");
            }),
            borderColor: years.map((y) =>
              y.consecutiveYoY?.possibleUnitError ? "#b45309" : "transparent"
            ),
            borderWidth: years.map((y) => (y.consecutiveYoY?.possibleUnitError ? 2 : 0)),
            borderRadius: 5,
            maxBarThickness: 38,
          },
        ],
      },
      options: {
        onClick: makeClickHandler(years),
        onHover: makeHover,
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const r = years[ctx.dataIndex];
                const yoy = r.consecutiveYoY;
                if (!r.available) return "Missing FY — no data";
                if (yoy?.blockedByMissingYear) return `Skipped: prior FY ${yoy.missingPriorYear} missing`;
                if (yoy?.revenueGrowthPct === null) return "Baseline year (no prior FY)";
                return `YoY Growth: ${yoy.revenueGrowthPct > 0 ? "+" : ""}${yoy.revenueGrowthPct.toLocaleString("en-IN")}%`;
              },
              afterLabel: (ctx) => {
                const yoy = years[ctx.dataIndex].consecutiveYoY;
                if (!yoy || yoy.revenueDeltaInr === null) return null;
                const notes = [`Delta: ${yoy.revenueDeltaInr >= 0 ? "+" : ""}${formatCurrency(yoy.revenueDeltaInr)}`];
                if (yoy.possibleUnitError) notes.push("⚠ ~100× scale shift — verify source unit");
                return notes;
              },
            },
          },
        },
        scales: { x: { grid: { display: false }, border: { display: false } }, y: percentScaleY() },
      },
    },
    hasGrowth
  );

  // ------------------------------------------------------------------
  // 6. FINANCIAL PERFORMANCE DISTRIBUTION (Doughnut)
  // ------------------------------------------------------------------
  const profitCount = analytics?.profitability?.profitableYears?.length ?? 0;
  const lossCount = analytics?.profitability?.lossYears?.length ?? 0;
  const missingCount = analytics?.missingYears?.length ?? 0;

  renderChart(
    "fpDistributionChart",
    "fpDistributionEmpty",
    {
      type: "doughnut",
      data: {
        labels: ["Profitable Years", "Loss-Making Years", "Missing Years"],
        datasets: [
          {
            data: [profitCount, lossCount, missingCount],
            backgroundColor: ["#10b981", "#ef4444", "#cbd5e1"],
            hoverBackgroundColor: ["#059669", "#dc2626", "#94a3b8"],
            borderColor: "#ffffff",
            borderWidth: 3,
          },
        ],
      },
      options: {
        cutout: "66%",
        plugins: {
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.label}: ${ctx.parsed} year(s)`,
            },
          },
        },
      },
    },
    profitCount + lossCount > 0
  );

  // ------------------------------------------------------------------
  // 7. ORIGINAL VS REVISED ACCOUNTS (Grouped Bar)
  // ------------------------------------------------------------------
  const revRecord = analytics?.enrichedYears?.find((y) => y.revisionDetail?.hasRevision)?.revisionDetail || null;
  renderChart(
    "fpRevisedChart",
    "fpRevisedEmpty",
    {
      type: "bar",
      data: {
        labels: ["Revenue (INR)", "Net Profit (INR)"],
        datasets: revRecord
          ? [
              {
                label: `Original (${revRecord.original?.id || "Orig"})`,
                data: [revRecord.original?.revenueInr ?? null, revRecord.original?.profitInr ?? null],
                backgroundColor: "#64748b",
                borderRadius: 6,
                maxBarThickness: 54,
              },
              {
                label: `Revised (${revRecord.selectedFilingId})`,
                data: [revRecord.selected?.revenueInr ?? null, revRecord.selected?.profitInr ?? null],
                backgroundColor: "#7c3aed",
                borderRadius: 6,
                maxBarThickness: 54,
              },
            ]
          : [],
      },
      options: {
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatTooltipInr(ctx.parsed.y)}`,
            },
          },
        },
        scales: { x: { grid: { display: false }, border: { display: false } }, y: currencyScaleY() },
      },
    },
    Boolean(revRecord)
  );

  // ------------------------------------------------------------------
  // 8. REVENUE RECOVERY SPOTLIGHT (Latest 3 Reported FYs)
  // ------------------------------------------------------------------
  const recoveryYears = available.slice(-3);
  const recType = chartTypes.fpRecoveryChart || "bar";
  const recColors = recoveryYears.map((y, idx) => {
    if (idx === 0) return "#2563eb"; // Prior Peak (Blue)
    if (y.consecutiveYoY?.revenueGrowthPct < 0) return "#ef4444"; // Drop Year (Coral Red)
    return "#059669"; // Recovery Peak (Emerald Green)
  });

  renderChart(
    "fpRecoveryChart",
    "fpRecoveryEmpty",
    {
      type: recType,
      data: {
        labels: recoveryYears.map((y) => `FY ${y.fiscalYear}`),
        datasets: [
          recType === "bar"
            ? {
                label: "Revenue (INR)",
                data: recoveryYears.map((y) => y.revenueInr),
                backgroundColor: recColors,
                borderRadius: 7,
                maxBarThickness: 64,
              }
            : {
                label: "Revenue (INR)",
                data: recoveryYears.map((y) => y.revenueInr),
                borderColor: "#0284c7",
                backgroundColor: "rgba(2, 132, 199, 0.12)",
                fill: true,
                tension: 0.25,
                cubicInterpolationMode: "monotone",
                borderWidth: 3,
                pointRadius: 7,
                pointBackgroundColor: recColors,
                pointBorderColor: "#ffffff",
                pointBorderWidth: 2,
              },
        ],
      },
      options: {
        onClick: makeClickHandler(recoveryYears),
        onHover: makeHover,
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              title: (items) => `FY ${recoveryYears[items[0].dataIndex].fiscalYear} · ${recoveryYears[items[0].dataIndex].filingId}`,
              label: (ctx) => `Revenue: ${formatTooltipInr(ctx.parsed.y)}`,
              afterLabel: (ctx) => {
                const r = recoveryYears[ctx.dataIndex];
                const yoy = r.consecutiveYoY;
                const lines = [`Profit: ${formatCompactInr(r.profitInr)} (${r.netMarginPct}% margin)`];
                if (yoy?.revenueGrowthPct !== null) {
                  lines.push(`YoY: ${yoy.revenueGrowthPct > 0 ? "+" : ""}${yoy.revenueGrowthPct.toLocaleString("en-IN")}%`);
                }
                if (yoy?.possibleUnitError) lines.push("⚠ Verify source unit scale");
                return lines;
              },
            },
          },
        },
        scales: { x: { grid: { display: false }, border: { display: false } }, y: currencyScaleY() },
      },
    },
    recoveryYears.length >= 2
  );
}

export function mountDashboardCharts(model, analytics = null, options = {}) {
  mountOverviewChart(model, { series: options.overviewSeries || "both" });
  if (analytics) {
    mountFinancialStudioCharts(analytics, options);
  }
}

export function destroyAllCharts() {
  for (const id of activeCharts.keys()) destroyChart(id);
}
