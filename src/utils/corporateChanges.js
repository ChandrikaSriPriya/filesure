import { formatDisplayDate } from './dateUtils.js';
import { formatIndianWords } from './overviewFormatters.js';

/**
 * Pure corporate governance, ownership, fundraising, and borrowing aggregator.
 * Derived strictly from untouched original filings without inventing names,
 * ownership percentages, or assuming unverified current directorship status.
 */
export function buildCorporateChangesData({ companyData, dataQuality }) {
  if (!companyData) return null;

  const { companyInfo, corporateEvents, annotatedFilings } = companyData;

  const incorporationFiling =
    annotatedFilings.find((f) => f.form === 'Incorporation') ?? null;

  // 1. Director Profiles (strictly historical record-based statuses)
  const directorMap = new Map();

  for (const name of companyInfo.initialDirectors ?? []) {
    directorMap.set(name, {
      name,
      roleOrigin: 'Initial Director',
      appointedDateRaw: companyInfo.incorporationDateRaw,
      appointedDateDisplay: formatDisplayDate(companyInfo.incorporationDateRaw),
      appointedFilingId: companyInfo.incorporationFilingId,
      departedDateRaw: null,
      departedDateDisplay: null,
      departedFilingId: null,
      statusKey: 'no_exit_recorded',
      statusLabel: 'No exit filing on record',
      statusDetail:
        'Listed at incorporation. No subsequent resignation or cessation filing appears in the supplied records; current status is not independently verified.',
      relatedFilings: incorporationFiling ? [incorporationFiling.raw] : [],
      filingIds: [companyInfo.incorporationFilingId].filter(Boolean),
    });
  }

  const sortedDepartures = [...(corporateEvents.directorsLeft ?? [])].sort(
    (a, b) =>
      (a.filingDateParsed?.date?.getTime() ?? 0) -
      (b.filingDateParsed?.date?.getTime() ?? 0)
  );
  for (const dep of sortedDepartures) {
    const name = dep.directorName ?? 'Unnamed Director';
    if (!directorMap.has(name)) {
      directorMap.set(name, {
        name,
        roleOrigin: 'Director (exit recorded)',
        appointedDateRaw: null,
        appointedDateDisplay: 'Not in dataset',
        appointedFilingId: null,
        departedDateRaw: null,
        departedDateDisplay: null,
        departedFilingId: null,
        statusKey: 'exited',
        statusLabel: 'Departure recorded',
        statusDetail: '',
        relatedFilings: [],
        filingIds: [],
      });
    }
    const profile = directorMap.get(name);
    profile.departedDateRaw = dep.filingDateRaw;
    profile.departedDateDisplay = formatDisplayDate(dep.filingDateRaw);
    profile.departedFilingId = dep.filingId;
    profile.statusKey = 'exited';
    profile.statusLabel = 'Departure recorded';
    profile.statusDetail = `Departure filed on ${formatDisplayDate(dep.filingDateRaw)} (${dep.filingId}).`;
    profile.relatedFilings.push(dep.raw);
    if (dep.filingId) profile.filingIds.push(dep.filingId);
  }

  const sortedAppointments = [...(corporateEvents.directorsJoined ?? [])].sort(
    (a, b) =>
      (a.filingDateParsed?.date?.getTime() ?? 0) -
      (b.filingDateParsed?.date?.getTime() ?? 0)
  );
  for (const app of sortedAppointments) {
    const name = app.directorName ?? 'Unnamed Director';
    if (!directorMap.has(name)) {
      directorMap.set(name, {
        name,
        roleOrigin: 'Subsequent Appointment',
        appointedDateRaw: app.filingDateRaw,
        appointedDateDisplay: formatDisplayDate(app.filingDateRaw),
        appointedFilingId: app.filingId,
        departedDateRaw: null,
        departedDateDisplay: null,
        departedFilingId: null,
        statusKey: 'no_exit_recorded',
        statusLabel: 'No exit filing on record',
        statusDetail: `Appointment filed on ${formatDisplayDate(app.filingDateRaw)} (${app.filingId}). No subsequent exit filing appears in the supplied records; current status is not independently verified.`,
        relatedFilings: [app.raw],
        filingIds: [app.filingId].filter(Boolean),
      });
    } else {
      const profile = directorMap.get(name);
      profile.relatedFilings.push(app.raw);
      if (app.filingId) profile.filingIds.push(app.filingId);
    }
  }

  const directors = Array.from(directorMap.values());

  // 2. Management Timeline (incorporation + departures + appointments)
  const managementTimeline = [];
  if (incorporationFiling) {
    managementTimeline.push({
      key: `mgmt-${incorporationFiling.filingId}`,
      filingId: incorporationFiling.filingId,
      form: incorporationFiling.form,
      filedRaw: incorporationFiling.filedRaw,
      filedDisplay: formatDisplayDate(incorporationFiling.filedRaw),
      sortTime: incorporationFiling.parsedDate?.date?.getTime() ?? 0,
      type: 'incorporation',
      title: 'Company incorporated with initial directors',
      description: `Established with ${(companyInfo.initialDirectors ?? []).join(' and ')} as founding directors and initial capital of ${formatIndianWords(companyInfo.initialCapitalInr)}.`,
      raw: incorporationFiling.raw,
    });
  }
  for (const dep of sortedDepartures) {
    managementTimeline.push({
      key: `mgmt-${dep.filingId}-${dep.originalIndex}`,
      filingId: dep.filingId,
      form: dep.form,
      filedRaw: dep.filingDateRaw,
      filedDisplay: formatDisplayDate(dep.filingDateRaw),
      sortTime: dep.filingDateParsed?.date?.getTime() ?? 0,
      type: 'departure',
      title: `${dep.directorName} left the company`,
      description: `Director departure filing recorded on ${formatDisplayDate(dep.filingDateRaw)}.`,
      raw: dep.raw,
    });
  }
  for (const app of sortedAppointments) {
    managementTimeline.push({
      key: `mgmt-${app.filingId}-${app.originalIndex}`,
      filingId: app.filingId,
      form: app.form,
      filedRaw: app.filingDateRaw,
      filedDisplay: formatDisplayDate(app.filingDateRaw),
      sortTime: app.filingDateParsed?.date?.getTime() ?? 0,
      type: 'appointment',
      title: `${app.directorName} joined the company`,
      description: `Director appointment filing recorded on ${formatDisplayDate(app.filingDateRaw)}.`,
      raw: app.raw,
    });
  }
  managementTimeline.sort((a, b) => a.sortTime - b.sortTime);

  // 3. Shareholder Records (only from supplied Annual returns)
  const shareholderRecords = [...(corporateEvents.annualReturns ?? [])]
    .sort((a, b) => {
      const sa = Number(/^(\d{4})/.exec(a.financialYear ?? '')?.[1] ?? 0);
      const sb = Number(/^(\d{4})/.exec(b.financialYear ?? '')?.[1] ?? 0);
      return sa - sb;
    })
    .map((rec) => ({
      filingId: rec.filingId,
      form: rec.form,
      financialYear: rec.financialYear,
      filedRaw: rec.filingDateRaw,
      filedDisplay: formatDisplayDate(rec.filingDateRaw),
      shareholders: rec.shareholderCount,
      raw: rec.raw,
    }));

  const earliestSh = shareholderRecords[0] ?? null;
  const latestSh = shareholderRecords[shareholderRecords.length - 1] ?? null;
  const shareholderComparison =
    earliestSh &&
    latestSh &&
    typeof earliestSh.shareholders === 'number' &&
    typeof latestSh.shareholders === 'number'
      ? {
          earliestFy: earliestSh.financialYear,
          earliestCount: earliestSh.shareholders,
          latestFy: latestSh.financialYear,
          latestCount: latestSh.shareholders,
          diff: latestSh.shareholders - earliestSh.shareholders,
          pctChange:
            earliestSh.shareholders > 0
              ? ((latestSh.shareholders - earliestSh.shareholders) /
                  earliestSh.shareholders) *
                100
              : null,
        }
      : null;

  // 4. Fundraising / Share Allotments
  const shareAllotments = (corporateEvents.shareAllotments ?? []).map((rec) => ({
    filingId: rec.filingId,
    form: rec.form,
    filedRaw: rec.filingDateRaw,
    filedDisplay: formatDisplayDate(rec.filingDateRaw),
    shares: rec.shares,
    capitalRaisedInr: rec.capitalRaisedInr,
    raw: rec.raw,
  }));

  const totalCapitalRaisedInr = shareAllotments.reduce(
    (sum, item) =>
      sum + (typeof item.capitalRaisedInr === 'number' ? item.capitalRaisedInr : 0),
    0
  );

  // 5. Loan Records + Chronology Warning
  const loansRegistered = (corporateEvents.loansRegistered ?? []).map((rec) => ({
    filingId: rec.filingId,
    form: rec.form,
    filedRaw: rec.filingDateRaw,
    filedDisplay: formatDisplayDate(rec.filingDateRaw),
    lender: rec.lender,
    amountInr: rec.amountInr,
    raw: rec.raw,
  }));

  const loansRepaid = (corporateEvents.loansRepaid ?? []).map((rec) => ({
    filingId: rec.filingId,
    form: rec.form,
    filedRaw: rec.filingDateRaw,
    filedDisplay: formatDisplayDate(rec.filingDateRaw),
    lender: rec.lender,
    amountInr: rec.amountInr,
    raw: rec.raw,
  }));

  const loanChronologyWarnings = (dataQuality?.chronologyIssues ?? []).filter(
    (issue) => issue.type === 'loan_repaid_before_registered'
  );

  // 6. Derived KPI summary
  const summary = {
    initialDirectorsCount: companyInfo.initialDirectors?.length ?? 0,
    directorDepartureEventsCount: sortedDepartures.length,
    directorAppointmentEventsCount: sortedAppointments.length,
    uniqueDirectorsRecordedCount: directors.length,
    latestShareholderCount: latestSh?.shareholders ?? null,
    latestShareholderFy: latestSh?.financialYear ?? null,
    totalCapitalRaisedInr,
    shareAllotmentsCount: shareAllotments.length,
    loanRecordsCount: loansRegistered.length + loansRepaid.length,
  };

  return {
    directors,
    managementTimeline,
    shareholderRecords,
    shareholderComparison,
    shareAllotments,
    loansRegistered,
    loansRepaid,
    loanChronologyWarnings,
    summary,
  };
}
