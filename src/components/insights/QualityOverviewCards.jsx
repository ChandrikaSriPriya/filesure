import {
  AlertOctagon,
  AlertTriangle,
  Copy,
  FileWarning,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { KpiCard } from '../overview/KpiCard.jsx';

export function QualityOverviewCards({ summary }) {
  if (!summary) return null;
  const { severityCounts } = summary;

  return (
    <section aria-labelledby="dq-kpi-heading" className="space-y-4">
      <div>
        <h2 id="dq-kpi-heading" className="text-base font-bold text-navy-900">
          Data Quality &amp; Risk Summary
        </h2>
        <p className="text-xs text-slate-500">
          Rule-based diagnostic scan across all {summary.totalOriginalFilings} original filing records
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label="Total Detected Items"
          value={summary.totalInsightsCount}
          explanation={`${severityCounts.Critical ?? 0} critical, ${severityCounts.High ?? 0} high, ${severityCounts.Medium ?? 0} medium, ${severityCounts.Low ?? 0} low.`}
          icon={ShieldAlert}
          accent="indigo"
        />
        <KpiCard
          label="Critical Priority"
          value={severityCounts.Critical ?? 0}
          explanation="Extreme financial variances requiring priority unit/source verification."
          icon={AlertOctagon}
          accent="red"
        />
        <KpiCard
          label="High Priority"
          value={severityCounts.High ?? 0}
          explanation="Missing FY gap, loan chronology conflict, and sharp profit swings."
          icon={AlertTriangle}
          accent="orange"
        />
        <KpiCard
          label="Human Review Required"
          value={summary.humanReviewRequiredCount}
          explanation="Records flagged for manual confirmation against original MCA PDFs."
          icon={ShieldCheck}
          accent="purple"
        />
        <KpiCard
          label="Duplicate Filing Groups"
          value={summary.duplicateGroupsCount}
          explanation="Exact duplicate IDs preserved in archive and counted once in totals."
          icon={Copy}
          accent="teal"
        />
        <KpiCard
          label="Missing Financial Years"
          value={summary.missingFinancialYearsCount}
          explanation="Explicitly kept as null gaps—never defaulted to zero or a loss."
          icon={FileWarning}
          accent="navy"
        />
      </div>
    </section>
  );
}
