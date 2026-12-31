# Tarangini Packaging Private Limited — CompanyStory Intelligence Platform

A responsive, zero-backend Company Intelligence and Financial Storytelling platform built to transform raw Indian MCA-style filing records (`public/company-data.json`) into clear, auditable insights for CAs, lawyers, investors, and business owners.

> **Sample Data Notice:** The bundled dataset (`public/company-data.json`) is explicitly marked as fictional sample data (`"note": "This company and every figure are made up."`). All **19** original records are preserved verbatim without mutation or synthetic additions.

---

## Main Features

1. **Company Overview Dashboard** — Identity hero, sample-data badge, 6 dynamically derived KPI cards, 7 milestone highlights, factual performance narrative, prioritized alerts preview, and quick navigation.
2. **Financial Performance & Visualizations** — Interactive **Recharts** visualizations with `₹ Lakhs` / `₹ Crores` unit switching, FY inspector strip, revenue growth line (breaking cleanly across missing FY `2020-21`), profit/loss bars, dual-axis revenue vs profit combo chart, profit margin area chart, YoY growth bars with Focus (`±500%`) / Linear toggle, 8-card KPI summary, and filterable observations.
3. **Interactive Company Timeline** — Chronological vertical timeline (`2016`–`2025`) sorted by actual filing date (kept distinct from financial year), foundation milestone, 6-beat company story summary, category/year/FY filters, inline warning/revision badges, and expandable raw JSON drawers.
4. **Management & Corporate Changes** — Historical director profile cards (clearly distinguishing recorded appointments from unverified current status), management timeline, annual-return shareholder count chart, share allotment fundraising card (`S1077`), and loan charge cards (`S1102`, `S1190`) with prominent chronology conflict warning.
5. **Data Quality & Risk Intelligence** — Severity/category summary cards and charts, resolution cards for duplicates/revisions/chronology, full searchable & filterable register of all 16 rule-based insights, and rule-based financial indicators with explicit balance-sheet/cash-flow caveat.
6. **Original Filings Explorer & Dual JSON Exports** — Search by filing ID/type/person/lender, filter by category & financial year (including `null`), sort by date or ID, paginate (`10 / 20 / 50`), inspect full original JSON & linked warnings in a side drawer, copy JSON, and export either:
   - `tarangini-original-filings.json` (untouched source dataset)
   - `tarangini-processed-financial-data.json` (normalized financials, analytics, and data-quality insights)

---

## Technology Stack

- **React 19** + **Vite 7** (JavaScript)
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Recharts 3** for interactive charts
- **Lucide React** for icons
- Zero authentication, zero backend, static-hosting ready

---

## Project Architecture

```text
tarangini-intelligence/
├── public/
│   └── company-data.json          # Untouched original MCA-style filing dataset (19 records)
├── src/
│   ├── components/
│   │   ├── overview/              # Hero, KpiCard, Highlights, Summary, Alerts, QuickNav
│   │   ├── financials/            # ChartCard + 5 Recharts visualizations + Summary + Observations
│   │   ├── timeline/              # Foundation, Story Summary, Filters, Event Card
│   │   ├── management/            # Directors, Mgmt Timeline, Shareholders, Fundraising, Loans
│   │   ├── insights/              # Quality KPIs, Charts, Resolutions, Register, Indicators
│   │   ├── filings/               # ExportPanel, FilingsTable, FilingDetailModal
│   │   ├── ErrorBoundary.jsx      # Runtime crash recovery boundary
│   │   ├── Layout.jsx, Navbar.jsx, Footer.jsx, BrandLogo.jsx, PageHeader.jsx, StateViews.jsx
│   ├── sections/                  # Overview, Financials, Timeline, Management, Insights, Filings
│   ├── data/                      # navigation.js, companyDataService.js, companyData.js
│   ├── hooks/                     # useCompanyData.js
│   ├── utils/                     # dateUtils, unitNormalization, dataValidation, dataCleaning,
│   │                              # anomalyDetection, growthCalculations, profitabilityAnalysis,
│   │                              # businessInsights, financialAnalysis, chartData,
│   │                              # timelineBuilder, corporateChanges, filingsExplorer, exportData
│   ├── App.jsx                    # Thin shell orchestrating hash/history navigation & data hook
│   ├── index.css                  # Tailwind v4 design tokens & subtle ambient canvas
│   └── main.jsx                   # React mount wrapped in ErrorBoundary
├── vercel.json                    # SPA rewrites & JSON cache headers
├── vite.config.js                 # Vite + React + Tailwind + manual vendor chunking
└── package.json
```

---

## Data Processing & Quality Rules

- **Non-destructive:** Original `public/company-data.json` is never mutated. Every derived output keeps original values and units separately.
- **Duplicates preserved & counted once:** `S1081` appears twice (`29/10/2019` and `2019-10-29`). Both copies remain visible in the explorer and timeline; the ISO-dated copy is retained for financial totals.
- **Unit normalization:** `rupees` (`×1`), `lakhs` (`×100,000`), and `crores` (`×10,000,000`) are converted to INR separately. Missing or unsupported units are flagged without guessing.
- **Revised statements:** FY `2021-22` revised filing `S1171` (`₹412.9 L` / `₹29.8 L`) is used as the primary analytical record while original `S1166` (`₹402.9 L` / `₹31.5 L`) is preserved with exact deltas.
- **Missing years ≠ zero:** FY `2020-21` has no `Accounts` filing and is rendered as an explicit `null` gap—charts break cleanly across it, averages exclude it, and FY `2021-22` is labeled as a non-consecutive 2-year span.
- **Objective anomaly flagging:** FY `2023-24` (`S1239`, `8.91 lakhs`) and FY `2024-25` (`S1266`, `1124.6 lakhs`) variances and the `S1190`/`S1102` loan chronology conflict (`204` days) are flagged for human review—never silently altered or labeled fraud.

---

## Local Development

```bash
npm install
npm run dev
```

Other scripts:
- `npm run build` — Create production build inside `dist/`
- `npm run preview` — Preview the production build locally

---

## Deploying to Vercel

1. Push the project folder (`tarangini-intelligence`) to a GitHub, GitLab, or Bitbucket repository.
2. Import the repository in **Vercel** (`Add New… → Project`).
3. Confirm settings (auto-detected):
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Click **Deploy**. `vercel.json` handles SPA rewrites and serves `/company-data.json` with `application/json`.
