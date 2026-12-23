'use strict';

const REPORT_SECTIONS = [
  ['assessment', 'Assessment Performance', 'Assessment Risk Profile', 'Finding volume and severity by assessment'],
  ['asset', 'Asset Risk Ranking', 'Asset Risk Ranking', 'Linked hosts ranked by severity-weighted findings'],
  ['remediation', 'Remediation Efficiency', 'Remediation Effectiveness', 'Recorded finding outcomes by status'],
  ['risk', 'Risk Trend Analysis', 'Risk Trend Analysis', 'Cumulative findings by severity and first recorded date'],
  ['team', 'Team Performance', 'Security Operations Performance', 'Finding workload by owner team and recorded outcome'],
  ['aging', 'Vulnerability Lifecycle', 'Open Finding Aging', 'Age of unresolved findings as of the current story date']
];
const REPORT_SEVERITIES = [...SEVS, 'Info'];
const REPORT_AGE_BANDS = [
  ['0–7 days', 0, 8], ['8–30 days', 8, 31], ['31–60 days', 31, 61],
  ['61–90 days', 61, 91], ['91+ days', 91, Infinity]
];
const REPORT_DEFAULT_FILTERS = { range: '90', from: '', to: '', severity: {}, status: {}, type: {}, assessment: {} };
const analyticsState = () => S.analytics ??= {
  draft: false, expanded: false, name: 'Untitled Report', hidden: {}, filters: structuredClone(REPORT_DEFAULT_FILTERS),
  reports: [], search: '', reportId: null, snapshotIndex: null
};
const analyticsReport = id => analyticsState().reports.find(report => report.id === id && report.role === S.role);
const analyticsHasSections = state => REPORT_SECTIONS.some(([id]) => !state.hidden[id]);

function reportScope(findings, filters, now) {
  let start = now - Number(filters.range) * DASH_DAY;
  let end = now;
  let error = '';
  if (filters.range === 'ytd') start = Date.UTC(new Date(now).getUTCFullYear(), 0, 1);
  if (filters.range === 'custom') {
    start = dashDate(filters.from);
    end = dashDate(filters.to);
    if (!Number.isFinite(start) || !Number.isFinite(end)) error = 'Choose both dates to preview this range.';
    else if (start > end) error = 'Choose an end date on or after the start date.';
  }
  const selected = key => Object.keys(filters[key]).filter(value => filters[key][value]);
  const matches = (values, value) => !values.length || values.includes(value);
  const severity = selected('severity'), status = selected('status'), type = selected('type'), assessment = selected('assessment');
  return { error, findings: error ? [] : findings.filter(finding => {
    const updated = dashDate(finding.updated);
    return updated >= start && updated <= end &&
      matches(severity, finding.sev) && matches(status, finding.status) &&
      matches(type, finding.type) && matches(assessment, finding.assessment);
  }) };
}

function reportAssetRanking(findings) {
  const weights = [8, 4, 2, 1, 0];
  const ranked = [];
  for (const zone of ZONES) {
    const hosts = Array.from({ length: zoneHosts(zone) }, () => [0, 0, 0, 0, 0]);
    for (const finding of findings) {
      if (!finding.scanner) continue;
      const index = REPORT_SEVERITIES.indexOf(finding.sev);
      if (index < 0) continue;
      for (const cohort of finding.c[zone.id]) {
        if (cohort.k === 'removed' || cohort.k === 'manual') continue;
        for (let host = cohort.s; host < Math.min(hosts.length, cohort.s + cohort.n); host++) hosts[host][index]++;
      }
    }
    hosts.forEach((counts, index) => {
      const total = counts.reduce((sum, count) => sum + count, 0);
      if (!total) return;
      const risk = counts.reduce((sum, count, severity) => sum + count * weights[severity], 0);
      ranked.push({ name: hostName(zone, index), total, risk, parts: REPORT_SEVERITIES.map((label, i) => [label, counts[i]]) });
    });
  }
  return ranked.sort((a, b) => b.risk - a.risk || b.total - a.total || a.name.localeCompare(b.name)).slice(0, 10);
}

function reportSeries(id, findings, ages) {
  const severityRow = (label, group) => [label, group.length, dashSeverity(group)];
  switch (id) {
    case 'assessment':
      return [...Map.groupBy(findings, finding => finding.assessment)].sort((a, b) => b[1].length - a[1].length)
        .map(([, group]) => severityRow(group[0].name, group));
    case 'remediation':
      return dashGroups(findings, finding => finding.status);
    case 'risk': {
      const dated = findings.filter(finding => Number.isFinite(dashDate(finding.date)));
      const dates = [...new Set(dated.map(finding => finding.date))].sort((a, b) => dashDate(a) - dashDate(b));
      return dates.map(date => severityRow(date, dated.filter(finding => dashDate(finding.date) <= dashDate(date))));
    }
    case 'team':
      return [...Map.groupBy(findings, finding => finding.team)].sort((a, b) => b[1].length - a[1].length)
        .map(([team, group]) => [TEAMS[team] ?? 'Unassigned', group.length,
          ['Open', 'Fixed', 'Other'].map(status => [status, group.filter(finding =>
            status === 'Other' ? !['Open', 'Fixed'].includes(finding.status) : finding.status === status).length])]);
    case 'aging':
      return REPORT_AGE_BANDS.map(([label, min, max]) => severityRow(label,
        ages.filter(row => row.days >= min && row.days < max).map(row => row.finding)));
  }
}

const analyticsPlaceholder = () => '<div class="dash-skeleton" aria-hidden="true"><i></i><i></i><i></i></div><p class="mut">No data available</p>';

function reportSummary(findings, open, ages) {
  const indicators = [
    ['Total findings', findings.length],
    ['Critical & High', findings.filter(finding => ['Critical', 'High'].includes(finding.sev)).length],
    ['Open backlog', open.length],
    ['Closure rate', null],
    ['Past-due findings', null],
    ['Aged Crit/High (90d+)', open.length && !ages.length ? null :
      ages.filter(({ finding, days }) => days > 90 && ['Critical', 'High'].includes(finding.sev)).length]
  ];
  return `<section class="card analytics-section"><h2>Executive Security Summary</h2>
    <div class="analytics-kpis">${indicators.map(([label, value]) => `<div class="card analytics-kpi">
      <h3>${label}</h3>${value == null
        ? '<div class="dash-skeleton dash-skeleton-number" aria-hidden="true"><i></i></div><span class="mut">No data available</span>'
        : `<strong>${fmt(value)}</strong>`}</div>`).join('')}</div></section>`;
}

function reportAssetChart(findings) {
  const ranking = reportAssetRanking(findings);
  if (!ranking.length) return analyticsPlaceholder();
  return `<p class="mut">Risk weights: Critical ×8, High ×4, Medium ×2, Low ×1</p>
    <ol class="analytics-ranking">${ranking.map(({ name, total, risk, parts }) => `<li>
      <div class="dash-chart-label"><strong>${esc(name)}</strong><span>${fmt(risk)} risk · ${fmt(total)} findings</span></div>
      <div class="dash-track" aria-hidden="true">${parts.map(([label, count]) => `<i style="--dash-size:${100 * count / total}%;--dash-color:var(--c-${SEV[label]})"></i>`).join('')}</div>
      <span class="mut">${parts.filter(([, count]) => count).map(([label, count]) => `${label} ${fmt(count)}`).join(' · ')}</span>
    </li>`).join('')}</ol>`;
}

function reportPreview(state, scope, now) {
  if (scope.error) return `<section class="card dash-empty" role="status">${scope.error}</section>`;
  const { findings } = scope;
  const open = findings.filter(finding => finding.open);
  const ages = open.map(finding => ({ finding, days: Math.max(0, (now - dashDate(finding.date)) / DASH_DAY) }))
    .filter(row => Number.isFinite(row.days));
  if (!findings.length) return `${reportSummary(findings, open, ages)}<p class="card dash-empty mut" role="status">No matching findings</p>`;
  const sections = REPORT_SECTIONS.filter(([id]) => !state.hidden[id]);
  return `${reportSummary(findings, open, ages)}
    ${sections.length ? sections.map(([id, , title, description]) => {
      const series = id === 'asset' ? [] : reportSeries(id, findings, ages);
      const chart = id === 'asset' ? reportAssetChart(findings) :
        id === 'aging' && !open.length ? '<p class="mut">No open findings</p>' :
        !series.length || series.every(([, count]) => count === 0) ? analyticsPlaceholder() :
        dashboardChart(series, ['risk', 'assessment', 'aging'].includes(id) ? 'stacked-bar' : id === 'team' ? 'list' : 'bar');
      return `<section class="card analytics-section"><h2>${title}</h2><p class="mut">${description}</p>${chart}</section>`;
    }).join('') : '<p class="card dash-empty mut">Select a report section in Filters to add it to the preview.</p>'}`;
}

function analyticsFilters(state, rows, findings) {
  const { expanded, filters } = state;
  const selected = REPORT_SECTIONS.filter(([id]) => !state.hidden[id]).length;
  const checks = (key, options) => options.map(([value, label]) => `<label class="analytics-check">
    <input type="checkbox" id="analytics-${key}-${esc(value)}" data-bind="analytics.filters.${key}.${esc(value)}" data-rerender ${filters[key][value] ? 'checked' : ''}>
    <span>${esc(label)}</span></label>`).join('');
  const pairs = values => [...new Set(values)].map(value => [value, value]);
  const assessmentRows = rows.filter(row => !Object.values(filters.type).some(Boolean) || filters.type[row.type]);
  return `<div class="dash-filter-drawer${expanded ? ' is-open' : ''}">
    <button type="button" class="dash-filter-handle" id="analytics-filter-handle" data-act="analyticsToggleFilters"
      aria-expanded="${expanded}" aria-controls="analytics-filter-panel" aria-label="${expanded ? 'Collapse filters' : 'Expand filters'}" title="Filters">${ic('chevron-right')}</button>
    <aside class="dash-filters" id="analytics-filter-panel" aria-label="Report filters" ${expanded ? '' : 'inert'}>
      <div class="dash-filter-heading row"><h2 class="grow">Filters</h2>
        <button class="btn ghost sm" data-act="analyticsReset">Reset findings filters</button></div>
      <div class="dash-filter-fields">
        <fieldset><legend>Report sections · ${selected}/${REPORT_SECTIONS.length} selected</legend>
          ${REPORT_SECTIONS.map(([id, label]) => `<label class="analytics-check"><input type="checkbox"
            id="analytics-section-${id}" data-act="analyticsSection" data-v="${id}" ${state.hidden[id] ? '' : 'checked'}><span>${label}</span></label>`).join('')}
          ${['Compliance Posture', 'Tool Effectiveness'].map(label => `<label class="analytics-check mut">
            <input type="checkbox" disabled><span>${label} · Coming soon</span></label>`).join('')}
        </fieldset>
        <label class="dash-filter">Finding update period
          <select class="in" id="analytics-range" data-bind="analytics.filters.range" data-rerender>
            ${[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['ytd', 'Year to date'], ['custom', 'Custom range']].map(([value, label]) =>
              `<option value="${value}" ${filters.range === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
        ${filters.range === 'custom' ? `<div class="dash-date-range">
          ${[['from', 'From'], ['to', 'To']].map(([key, label]) => `<label class="dash-filter">${label}
            <input type="date" class="in" id="analytics-date-${key}" data-bind="analytics.filters.${key}" data-rerender value="${esc(filters[key])}">
          </label>`).join('')}</div>` : ''}
        <fieldset><legend>Vulnerability severity</legend>${checks('severity', pairs(REPORT_SEVERITIES))}</fieldset>
        <fieldset><legend>Remediation status</legend>${checks('status', pairs(findings.map(finding => finding.status)))}</fieldset>
        <fieldset><legend>Assessment type</legend>${checks('type', pairs(rows.map(row => row.type)))}</fieldset>
        <fieldset><legend>Assessments</legend>${checks('assessment', assessmentRows.map(row => [row.id, row.name]))}</fieldset>
      </div>
    </aside>
  </div>`;
}

function analyticsLibrary(state) {
  const reports = state.reports.filter(report => report.role === S.role);
  const query = state.search.trim().toLowerCase();
  const visible = reports.filter(report => report.name.toLowerCase().includes(query)).sort((a, b) => b.updated - a.updated);
  return `<div class="narrow analytics stack">
    <div class="ph"><h1>Analytics</h1></div>
    <section class="card analytics-section" aria-labelledby="analytics-reports">
      <div class="row"><h2 class="grow" id="analytics-reports">Reports</h2>
        <button class="btn" id="analytics-create" data-act="analyticsCreate">${ic('plus')} Create Report</button></div>
      <input type="search" class="in" id="analytics-search" data-bind="analytics.search" data-live value="${esc(state.search)}"
        placeholder="Search reports…" aria-label="Search reports">
      ${visible.length ? visible.map(report => `<article class="card analytics-report-row">
        <button class="btn ghost analytics-report-open" data-act="analyticsOpen" data-v="${report.id}">
          <strong>${esc(report.name)}</strong>
          <span class="mut">${REPORT_SECTIONS.filter(([id]) => !report.hidden[id]).map(([, label]) => label).join(' · ')}</span>
          <span class="mut">Updated ${esc(report.snapshots[0].date)}</span>
        </button>
        <button class="btn outline sm" id="analytics-history-${report.id}" data-act="analyticsHistory" data-v="${report.id}">${ic('history')} History</button>
      </article>`).join('') : `<div class="dash-empty"><p class="mut">${reports.length ? 'No matching reports' : 'No reports yet'}</p></div>`}
    </section>
  </div>`;
}

function analyticsSnapshotView(report, snapshot, index) {
  return `<div class="narrow dash analytics stack">
    <div class="ph"><h1>Analytics</h1><button class="btn outline" data-act="analyticsLibrary">${ic('arrow-left')} Reports</button></div>
    <section class="card analytics-section" aria-label="Snapshot">
      <div class="row">
        <div class="analytics-snapshot-heading">
          <h2>${esc(snapshot.name)}</h2>
          <p class="mut">Snapshot ${report.snapshots.length - index} · ${esc(snapshot.date)} · ${fmt(snapshot.count)} findings</p>
        </div>
        <div class="row">
          <button class="btn outline sm" id="analytics-history-${report.id}" data-act="analyticsHistory" data-v="${report.id}">${ic('history')} History</button>
          <button class="btn sm" data-act="analyticsEdit" data-v="${report.id}">Edit report</button>
        </div>
      </div>
    </section>
    ${snapshot.preview}
  </div>`;
}

function mAnalyticsHistory() {
  const report = analyticsReport(analyticsState().historyId);
  if (!report) return '';
  return `<div class="ov" data-act="analyticsCloseHistory" data-self><section class="modal" role="dialog" aria-modal="true" aria-labelledby="analytics-history-title">
    <div class="modal-h"><div class="grow"><h2 id="analytics-history-title">Snapshot history</h2><p class="mut">${esc(report.name)}</p></div>
      <button class="btn ghost icon" id="analytics-history-close" data-act="analyticsCloseHistory" aria-label="Close">${ic('x')}</button></div>
    <div class="modal-b stack">${report.snapshots.map((snapshot, index) => `<div class="card analytics-report-row">
      <div class="grow"><strong>Snapshot ${report.snapshots.length - index}</strong>
        <p class="mut">${esc(snapshot.date)} · ${fmt(snapshot.count)} findings</p></div>
      <button class="btn outline sm" data-act="analyticsOpen" data-v="${report.id}" data-index="${index}">View<span class="analytics-visually-hidden"> snapshot ${report.snapshots.length - index}</span></button>
    </div>`).join('')}</div>
  </section></div>`;
}

function analyticsCurrentScope(state, records = dashboardRecords()) {
  const now = dashDate(STG[S.stage].date);
  return { now, scope: reportScope(records.findings, state.filters, now) };
}

function vAnalytics() {
  const state = analyticsState();
  const report = analyticsReport(state.reportId);
  if (!state.draft) {
    const snapshot = report?.snapshots[state.snapshotIndex];
    return snapshot ? analyticsSnapshotView(report, snapshot, state.snapshotIndex) : analyticsLibrary(state);
  }
  if (state.reportId && !report) return analyticsLibrary(state);
  const { rows, findings } = dashboardRecords();
  for (const id of Object.keys(state.filters.assessment)) {
    const assessment = rows.find(row => row.id === id);
    if (!assessment || (Object.values(state.filters.type).some(Boolean) && !state.filters.type[assessment.type])) delete state.filters.assessment[id];
  }
  const { now, scope } = analyticsCurrentScope(state, { findings });
  const canSave = Boolean(state.name.trim() && analyticsHasSections(state) && !scope.error);
  return `<div class="narrow dash analytics stack">
    <div class="ph"><h1>Analytics</h1><button class="btn outline" data-act="analyticsLibrary">${ic('arrow-left')} Reports</button></div>
    ${analyticsFilters(state, rows, findings)}
    <section class="card analytics-section analytics-preview-header" aria-labelledby="analytics-preview-title">
      <div class="analytics-preview-heading">
        <h2 id="analytics-preview-title">Preview</h2>
        <span class="mut">${scope.error ? 'Invalid date range' : `${fmt(scope.findings.length)} findings`} · ${STG[S.stage].date}</span>
      </div>
      <div class="analytics-preview-controls">
        <label class="dash-filter">Report name <input class="in" id="analytics-name" data-bind="analytics.name" data-live value="${esc(state.name)}" placeholder="e.g. Q3 risk posture"></label>
        <button class="btn sm" data-act="analyticsSave" ${canSave ? '' : 'disabled'}>${report ? 'Update' : 'Save'}</button>
      </div>
    </section>
    ${reportPreview(state, scope, now)}
  </div>`;
}

const analyticsActions = {
  analyticsCreate() {
    const state = analyticsState();
    Object.assign(state, { draft: true, expanded: false, name: 'Untitled Report', filters: structuredClone(REPORT_DEFAULT_FILTERS),
      hidden: {}, reportId: null, snapshotIndex: null });
    S.focus = { id: 'analytics-name' };
  },
  analyticsLibrary() {
    Object.assign(analyticsState(), { draft: false, reportId: null, snapshotIndex: null });
    S.focus = { id: 'analytics-create' };
  },
  analyticsOpen({ v, index = '0' }) {
    const report = analyticsReport(v);
    if (!report?.snapshots[index]) return;
    Object.assign(analyticsState(), { draft: false, reportId: v, snapshotIndex: Number(index) });
    S.modal = null;
    S.focus = { id: 'analytics-history-' + v };
  },
  analyticsEdit({ v }) {
    const report = analyticsReport(v);
    if (!report) return;
    Object.assign(analyticsState(), { draft: true, expanded: false, reportId: v, name: report.name,
      filters: structuredClone(report.filters), hidden: { ...report.hidden } });
    S.focus = { id: 'analytics-name' };
  },
  analyticsSave() {
    const state = analyticsState();
    const name = state.name.trim();
    const { now, scope } = analyticsCurrentScope(state);
    const existing = analyticsReport(state.reportId);
    if (!state.draft || !name || !analyticsHasSections(state) || scope.error || (state.reportId && !existing)) return;
    const snapshot = { name, date: STG[S.stage].date, count: scope.findings.length,
      preview: reportPreview(state, scope, now) };
    const report = existing ?? { id: String(state.reports.length + 1), role: S.role, snapshots: [] };
    Object.assign(report, { name, filters: structuredClone(state.filters), hidden: { ...state.hidden }, updated: Date.now() });
    report.snapshots.unshift(snapshot);
    if (!existing) state.reports.push(report);
    analyticsActions.analyticsOpen({ v: report.id });
    toast(existing ? 'Report updated and snapshot saved.' : 'Report saved and snapshot created.');
  },
  analyticsHistory({ v }) {
    if (!analyticsReport(v)) return;
    analyticsState().historyId = v;
    S.modal = 'analyticsHistory';
    S.focus = { id: 'analytics-history-close' };
  },
  analyticsCloseHistory() {
    S.modal = null;
    S.focus = { id: 'analytics-history-' + analyticsState().historyId };
  },
  analyticsToggleFilters() {
    return togglePrototypeFilterDrawer(analyticsState(), 'analytics-filter');
  },
  analyticsReset() {
    analyticsState().filters = structuredClone(REPORT_DEFAULT_FILTERS);
    S.focus = { id: 'analytics-filter-handle', preventScroll: true };
  },
  analyticsSection({ v }) {
    const state = analyticsState();
    state.hidden[v] = !state.hidden[v];
    S.focus = { id: 'analytics-section-' + v, preventScroll: true };
  }
};
