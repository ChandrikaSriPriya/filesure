import {
  LayoutDashboard,
  TrendingUp,
  History,
  Users,
  Sparkles,
  FileText,
} from 'lucide-react';

/**
 * Single source of truth for primary company profile metadata.
 * Only verified identity information is set here; financial figures
 * are always loaded dynamically from /company-data.json.
 */
export const COMPANY_META = {
  legalName: 'Tarangini Packaging Private Limited',
  shortName: 'Tarangini Packaging',
  platformLabel: 'Company Intelligence Platform',
  dataSourcePath: '/company-data.json',
};

/**
 * Primary navigation registry defining labels, icons, accent styles,
 * and concise purpose statements for each workspace view.
 */
export const NAV_ITEMS = [
  {
    id: 'overview',
    label: 'Overview',
    shortLabel: 'Overview',
    icon: LayoutDashboard,
    eyebrow: 'Executive Summary',
    description:
      'High-level company profile, verified statutory identity, headline indicators, and narrative snapshot.',
    accent: {
      text: 'text-indigo-700',
      bg: 'bg-indigo-50',
      border: 'border-indigo-200/80',
      ring: 'ring-indigo-500/20',
      dot: 'bg-indigo-600',
      bar: 'from-navy-900 via-indigo-700 to-indigo-500',
      badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    plannedModules: [
      'Statutory identity & CIN summary card',
      'Headline financial & compliance snapshot',
      'Executive company narrative',
    ],
  },
  {
    id: 'financials',
    label: 'Financials',
    shortLabel: 'Financials',
    icon: TrendingUp,
    eyebrow: 'Performance & Ratios',
    description:
      'Multi-year revenue, profitability, balance sheet structure, cash flow trends, and key financial ratios.',
    accent: {
      text: 'text-teal-700',
      bg: 'bg-teal-50',
      border: 'border-teal-200/80',
      ring: 'ring-teal-500/20',
      dot: 'bg-teal-600',
      bar: 'from-teal-700 to-emerald-500',
      badge: 'bg-teal-50 text-teal-700 border-teal-200',
    },
    plannedModules: [
      'Interactive P&L and margin charts (Recharts)',
      'Assets, liabilities & net worth breakdown',
      'Key liquidity, leverage & return ratios',
    ],
  },
  {
    id: 'timeline',
    label: 'Timeline',
    shortLabel: 'Timeline',
    icon: History,
    eyebrow: 'Corporate Chronology',
    description:
      'Chronological milestones, leadership changes, capital events, charges, and statutory filings over time.',
    accent: {
      text: 'text-purple-700',
      bg: 'bg-purple-50',
      border: 'border-purple-200/80',
      ring: 'ring-purple-500/20',
      dot: 'bg-purple-600',
      bar: 'from-indigo-700 to-purple-500',
      badge: 'bg-purple-50 text-purple-700 border-purple-200',
    },
    plannedModules: [
      'Interactive chronological event feed',
      'Governance & directorship milestones',
      'Capital structure & charge event markers',
    ],
  },
  {
    id: 'management',
    label: 'Management',
    shortLabel: 'Management',
    icon: Users,
    eyebrow: 'Governance & Capital',
    description:
      'Directors, leadership transitions, reported shareholder counts, share allotments, and loan charge filings.',
    accent: {
      text: 'text-sky-700',
      bg: 'bg-sky-50',
      border: 'border-sky-200/80',
      ring: 'ring-sky-500/20',
      dot: 'bg-sky-600',
      bar: 'from-navy-900 to-sky-500',
      badge: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    plannedModules: [
      'Director profiles & appointment/exit history',
      'Shareholder count progression from annual returns',
      'Share allotment & loan chronology records',
    ],
  },
  {
    id: 'insights',
    label: 'Insights',
    shortLabel: 'Insights',
    icon: Sparkles,
    eyebrow: 'Analytical Signals',
    description:
      'Plain-language takeaways, growth signals, risk flags, and governance observations tailored for CAs, lawyers, and investors.',
    accent: {
      text: 'text-orange-700',
      bg: 'bg-orange-50',
      border: 'border-orange-200/80',
      ring: 'ring-orange-500/20',
      dot: 'bg-orange-500',
      bar: 'from-orange-600 to-amber-500',
      badge: 'bg-orange-50 text-orange-700 border-orange-200',
    },
    plannedModules: [
      'Strengths, watch-items & risk flags',
      'Role-based views (CA, Legal, Investor)',
      'Plain-English financial storytelling cards',
    ],
  },
  {
    id: 'filings',
    label: 'Filings',
    shortLabel: 'Filings',
    icon: FileText,
    eyebrow: 'Source Records',
    description:
      'Searchable repository of raw MCA/ROC filing records, annual returns, financial statements, and audit references.',
    accent: {
      text: 'text-emerald-700',
      bg: 'bg-emerald-50',
      border: 'border-emerald-200/80',
      ring: 'ring-emerald-500/20',
      dot: 'bg-emerald-600',
      bar: 'from-navy-800 to-emerald-600',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    plannedModules: [
      'Filterable MCA / ROC filing register',
      'Document type & fiscal year categorization',
      'Source record inspection drawer',
    ],
  },
];

export const DEFAULT_SECTION_ID = 'overview';

export function getNavItemById(id) {
  return NAV_ITEMS.find((item) => item.id === id) || NAV_ITEMS[0];
}
