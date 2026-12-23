'use strict';

const DASH_WIDGETS = [
  ["overdue-findings-rate","Overdue Findings Rate","Percentage of open findings past due date","Findings","number"],
  ["mean-open-finding-age","Mean Open Finding Age","Average age of unresolved findings","Findings","number"],
  ["open-severity-distribution","Open Findings Severity Distribution","Open findings breakdown by severity tier","Findings","donut"],
  ["discovery-trend","New Finding Discovery Trend","New findings over time, stacked by severity","Findings","stacked-bar"],
  ["closure-trend","Remediation Closure Trend","Closed findings over time by severity. Closure date approximated by last update.","Findings","stacked-bar"],
  ["assets-with-open-findings","Assets with Open Findings","Assets with at least one open finding","Assets","number"],
  ["critical-high-assets","Critical/High Criticality Assets","Assets rated High or Critical","Assets","number"],
  ["assets-with-overdue-findings","Assets with Overdue Findings","Assets linked to overdue open findings","Assets","number"],
  ["top-assets-by-risk","Top Assets by Risk Score","Highest-risk assets by average CVSS of open findings","Assets","list"],
  ["open-findings-by-asset-environment","Open Findings by Asset Environment","Open findings grouped by host environment","Assets","bar"],
  ["overdue-assessments","Overdue Assessments","Assessments past end date and not completed","Assessments","number"],
  ["open-risk-exposure","Open Risk Exposure","Unresolved risks across the assessment program","Assessments","number"],
  ["active-assessments","Active Assessments","Assessments In Progress, Active, or Planned","Assessments","number"],
  ["assessment-status-distribution","Assessment Status Distribution","Assessments by lifecycle status","Assessments","donut"],
  ["upcoming-assessment-schedule","Upcoming Assessment Schedule","Active and planned assessments with dates and partners","Assessments","list"],
  ["total-findings","Total Findings","Findings matching the active Findings filters","Findings","number"],
  ["risk-accepted-findings","Risk-Accepted Findings","Findings formally accepted as residual risk","Findings","number"],
  ["unassigned-findings","Unassigned Findings","Findings with no designated owner","Findings","number"],
  ["average-cvss","Average CVSS Score","Mean Common Vulnerability Scoring System score","Findings","number"],
  ["findings-due-30d","Findings Due Within 30 Days","Open findings due within the next 30 days","Findings","number"],
  ["pending-remediation-approvals","Pending Remediation Approvals","Submissions awaiting security review","Findings","number"],
  ["severity-distribution-all","Finding Severity Distribution","All findings by severity regardless of remediation status","Findings","donut"],
  ["remediation-status-distribution","Remediation Status Distribution","Findings breakdown by remediation workflow state","Findings","bar"],
  ["finding-age-distribution","Open Finding Age Distribution","Age of open findings since discovery","Findings","bar"],
  ["findings-by-assessment","Findings by Assessment","Finding volume and severity mix per assessment","Findings","list"],
  ["open-findings-by-assessment-type","Open Findings by Assessment Type","Open finding volume and severity by assessment program type","Findings","stacked-bar"],
  ["findings-by-assignee","Findings by Assignee","Finding ownership workload breakdown","Findings","list"],
  ["findings-by-source","Findings by Source","Breakdown by finding origin or scanner source","Findings","bar"],
  ["cvss-distribution","CVSS Score Distribution","Findings grouped by CVSS severity bands","Findings","bar"],
  ["total-assets-in-scope","Total Assets in Scope","Assets matching the active Assets filters","Assets","number"],
  ["total-assets-org","Total Assets","Organization-wide asset inventory","Assets","number"],
  ["asset-finding-coverage-rate","Asset Finding Coverage Rate","Percentage of assets with associated findings","Assets","number"],
  ["asset-criticality-distribution","Asset Criticality Distribution","Asset count by criticality tier","Assets","donut"],
  ["asset-type-distribution","Asset Type Distribution","Assets by technology type","Assets","donut"],
  ["asset-environment-distribution","Asset Environment Distribution","Assets by environment","Assets","donut"],
  ["asset-location-distribution","Asset Location Distribution","Assets by geographic or site location","Assets","bar"],
  ["total-assessments","Total Assessments","Assessments matching the active Assessments filters","Assessments","number"],
  ["completed-assessments","Completed Assessments","Finished assessment cycles","Assessments","number"],
  ["average-findings-per-assessment","Average Findings per Assessment","Mean finding volume across assessments","Assessments","number"],
  ["assessment-type-distribution","Assessment Type Distribution","Count of assessments by program type","Assessments","donut"],
  ["assessments-by-partner","Assessments by Partner","Assessment volume by vendor or partner","Assessments","horizontal-bar"],
  ["finding-severity-by-assessment","Finding Severity by Assessment","Per-assessment severity breakdown","Assessments","list"]
];

const DASH_CATEGORIES = ['Findings', 'Assets', 'Assessments'];
const DASH_DAY = 86400000;
const DASH_COLORS = ['red', 'orange', 'amber', 'green', 'slate', 'blue', 'purple'];
const dashState = () => S.dashboard ??= { category: 'Findings', expanded: false, filters: {}, hidden: [], order: {} };
const dashDate = date => Date.parse(date + ' UTC');
const dashMean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const dashFormat = value => value.toLocaleString('en-US', { maximumFractionDigits: 1 });
const dashActive = row => ['Planned', 'Active', 'In Progress'].includes(row.status);
const dashGroups = (rows, key) => Array.from(Map.groupBy(rows, key), ([label, group]) => [label, group.length]);
const dashSeverity = rows => [...SEVS, 'Info'].map(label => [label, rows.filter(row => row.sev === label).length]);

function dashboardRecords() {
  const rows = [
    ...ENG.map(e => ({ ...e, dates: e.start + ' — continuous' })),
    ...gbRows(),
    ...S.created
  ];
  const first = new Map(), fixed = new Map(), updated = new Map();
  for (const sync of [...S.syncs].reverse()) {
    for (const change of sync.changes) {
      if (!first.has(change.fid)) first.set(change.fid, sync.date);
      updated.set(change.fid, sync.date);
      if (change.to === 'fixed') fixed.set(change.fid, sync.date);
    }
  }
  const findings = [
    ...ENG.flatMap(e => vf(e).map(f => {
      const statuses = SK.filter(key => fsum(f, [key]) > 0);
      const open = statuses.some(key => OPENISH.includes(key));
      const closed = statuses.length === 1 && statuses[0] === 'fixed';
      return { ...f, assessment: e.id, name: e.name, type: e.type, source: 'Tenable.sc',
        open, status: open ? 'Open' : closed ? 'Fixed' : statuses.length === 1 ? ST[statuses[0]].label : 'Mixed',
        date: first.get(f.id), updated: updated.get(f.id), closed: closed ? fixed.get(f.id) : null, scanner: true };
    })),
    ...GB.flatMap(g => vf(g).map(f => ({ ...f, assessment: g.id, name: g.name, type: 'Greybox',
      source: 'Test case checklist', open: f.status === 'Open', date: f.on, updated: f.on })))
  ];
  return { rows, findings };
}

function dashboardData(state) {
  const { rows, findings } = dashboardRecords();
  const now = dashDate(STG[S.stage].date);
  const filters = state.filters.Findings ?? {};
  const dimensions = findings.filter(f => ['sev', 'status', 'type', 'assessment'].every(key => !filters[key] || f[key] === filters[key]));
  const dateMatch = date => {
    if (!filters.range) return true;
    const start = filters.range === 'custom' ? dashDate(filters.from) :
      filters.range === 'ytd' ? Date.UTC(new Date(now).getUTCFullYear(), 0, 1) : now - Number(filters.range) * DASH_DAY;
    const end = filters.range === 'custom' ? dashDate(filters.to) : now;
    if (filters.range === 'custom' && (!Number.isFinite(start) || !Number.isFinite(end) || start > end)) return true;
    return dashDate(date) >= start && dashDate(date) <= end;
  };
  const matching = dimensions.filter(f => dateMatch(f.date));
  const open = matching.filter(f => f.open);
  const ages = open.map(f => Math.max(0, (now - dashDate(f.date)) / DASH_DAY)).filter(Number.isFinite);
  const scores = matching.map(f => f.cvss).filter(Number.isFinite);
  const bands = (values, labels, upper) => labels.map((label, index) => [label,
    values.filter(value => value < upper[index] && (index === 0 || value >= upper[index - 1])).length]);
  const stacks = (items, key, sortGroups = false) => {
    const groups = [...Map.groupBy(items, key)];
    groups.sort(([a, ar], [b, br]) => sortGroups ? br.length - ar.length || a.localeCompare(b) : dashDate(a) - dashDate(b));
    return groups.map(([label, group]) => [label, group.length, dashSeverity(group)]);
  };
  const af = state.filters.Assessments ?? {};
  const assessments = rows.filter(row => ['type', 'status'].every(key => !af[key] || row[key] === af[key]));
  const assessmentIds = new Set(assessments.map(row => row.id));
  const assessedFindings = findings.filter(f => assessmentIds.has(f.assessment));
  const active = assessments.filter(dashActive);
  const zones = ZONES.filter(z => !state.filters.Assets?.zone || state.filters.Assets.zone === z.id);
  const hosts = zones.reduce((total, zone) => total + zoneHosts(zone), 0);
  let coveredHosts = 0, openHosts = 0;
  const risky = [];
  for (const zone of zones) {
    const count = zoneHosts(zone);
    const associated = new Uint16Array(count);
    const unresolved = new Uint16Array(count);
    const risk = new Float64Array(count);
    for (const f of findings.filter(f => f.scanner)) {
      for (const cohort of f.c[zone.id]) {
        if (cohort.k === 'removed' || cohort.k === 'manual') continue;
        for (let i = cohort.s; i < Math.min(count, cohort.s + cohort.n); i++) {
          associated[i]++;
          if (OPENISH.includes(cohort.k)) {
            unresolved[i]++;
            risk[i] += f.cvss ?? 0;
          }
        }
      }
    }
    for (let i = 0; i < count; i++) {
      if (associated[i]) coveredHosts++;
      if (!unresolved[i]) continue;
      openHosts++;
      const score = risk[i] / unresolved[i];
      if (risky.length === 5 && score <= risky[4][1]) continue;
      risky.push([hostName(zone, i), score]);
      risky.sort((a, b) => b[1] - a[1]);
      if (risky.length > 5) risky.pop();
    }
  }
  const metrics = {
    'open-critical-high': open.filter(f => ['Critical', 'High'].includes(f.sev)).length,
    'open-findings': open.length,
    'total-findings': matching.length,
    'average-cvss': dashMean(scores),
    'mean-open-finding-age': ages.length ? dashFormat(dashMean(ages)) + 'd' : null,
    'open-severity-distribution': dashSeverity(open),
    'severity-distribution-all': dashSeverity(matching),
    'remediation-status-distribution': dashGroups(matching, f => f.status),
    'discovery-trend': stacks(dimensions.filter(f => f.date && dateMatch(f.date)), f => f.date),
    'closure-trend': stacks(dimensions.filter(f => f.closed && dateMatch(f.closed)), f => f.closed),
    'finding-age-distribution': bands(ages, ['0–7 days', '8–30 days', '31–60 days', '61–90 days', '91+ days'], [8, 31, 61, 91, Infinity]),
    'findings-by-assessment': stacks(matching, f => f.name, true),
    'open-findings-by-assessment-type': stacks(open, f => f.type, true),
    'findings-by-source': dashGroups(matching, f => f.source),
    'cvss-distribution': scores.length ? bands(scores, ['0–3.9', '4–6.9', '7–8.9', '9–10'], [4, 7, 9, Infinity]) : null,
    'total-assets-in-scope': hosts,
    'assets-with-open-findings': openHosts,
    'asset-finding-coverage-rate': hosts ? dashFormat(100 * coveredHosts / hosts) + '%' : null,
    'asset-location-distribution': zones.map(z => [z.name, zoneHosts(z)]),
    'top-assets-by-risk': risky,
    'total-assessments': assessments.length,
    'active-assessments': active.length,
    'completed-assessments': assessments.filter(row => row.status === 'Completed').length,
    'overdue-assessments': assessments.filter(row => {
      const end = row.dates.split(/ — | to /)[1];
      return row.status !== 'Completed' && dashDate(end) < now;
    }).length,
    'open-risk-exposure': findings.filter(f => f.open).length,
    'average-findings-per-assessment': assessments.length ? assessedFindings.length / assessments.length : null,
    'assessment-status-distribution': dashGroups(assessments, row => row.status),
    'assessment-type-distribution': dashGroups(assessments, row => row.type),
    'finding-severity-by-assessment': stacks(assessedFindings, f => f.name, true),
    'upcoming-assessment-schedule': [...active].sort((a, b) => dashDate(a.dates.split(/ — | to /)[0]) - dashDate(b.dates.split(/ — | to /)[0])).map(row => [row.name, row.dates])
  };
  return { rows, findings, metrics, counts: { Findings: [matching.length, findings.length],
    Assets: [hosts, scopeHosts()], Assessments: [assessments.length, rows.length] } };
}

function dashboardFilters(state, data) {
  const { category, expanded } = state;
  const selected = state.filters[category] ?? {};
  const opt = (value, name, current) => `<option value="${esc(value)}" ${current === value ? 'selected' : ''}>${esc(name)}</option>`;
  const select = (key, label, options) => `<label class="dash-filter">${label}
    <select class="in" id="dash-filter-${key}" data-bind="dashboard.filters.${category}.${key}" data-rerender ${options.length ? '' : 'disabled'}>
      ${opt('', options.length ? 'All' : 'Data unavailable', selected[key] ?? '')}
      ${options.map(([value, name]) => opt(value, name, selected[key])).join('')}
    </select></label>`;
  const options = values => [...new Set(values)].map(value => [value, value]);
  const types = options(data.rows.map(row => row.type));
  const customDates = selected.range === 'custom' ? `<div class="dash-date-range">
    ${[['from', 'From'], ['to', 'To']].map(([key, label]) => `<label class="dash-filter">${label}
      <input type="date" class="in" id="dash-filter-${key}" data-bind="dashboard.filters.Findings.${key}"
        data-rerender value="${esc(selected[key])}"></label>`).join('')}
    ${selected.from && selected.to && selected.from > selected.to
      ? '<p class="mut" role="alert">Choose an end date on or after the start date.</p>'
      : !selected.from || !selected.to ? '<p class="mut">Choose both dates to apply the range.</p>' : ''}
  </div>` : '';
  const controls = {
    Findings: () => select('range', 'Date range', [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['ytd', 'Year to date'], ['custom', 'Custom range']]) +
      customDates +
      select('sev', 'Severity', options([...SEVS, 'Info'])) +
      select('status', 'Remediation', options(data.findings.map(f => f.status))) +
      select('type', 'Assessment type', types) +
      select('assessment', 'Assessment', data.rows.map(row => [row.id, row.name])),
    Assets: () => select('zone', 'Site', ZONES.map(z => [z.id, z.name])) +
      select('criticality', 'Criticality', []) + select('environment', 'Environment', []) + select('type', 'Type', []),
    Assessments: () => select('type', 'Type', types) +
      select('status', 'Status', options(Object.keys(STATUS_TONE))) + select('partner', 'Partner', [])
  };
  const [count, total] = data.counts[category];
  return `<div class="dash-filter-drawer${expanded ? ' is-open' : ''}">
    <button type="button" class="dash-filter-handle" id="dash-filter-handle" data-act="dashToggleFilters"
      aria-expanded="${expanded}" aria-controls="dash-filter-panel" aria-label="${expanded ? 'Collapse filters' : 'Expand filters'}"
      title="Filters">${ic('chevron-right')}</button>
    <aside class="dash-filters" id="dash-filter-panel" aria-labelledby="dash-filter-title" ${expanded ? '' : 'inert'}>
      <div class="dash-filter-heading row">
        <h2 class="grow" id="dash-filter-title">Filters</h2>
        <button class="btn ghost sm" data-act="dashReset" ${Object.values(selected).some(Boolean) ? '' : 'disabled'}>Reset</button>
      </div>
      <div class="dash-filter-fields">
        <h3>${category}</h3>
        <p class="mut" aria-live="polite">${fmt(count)} of ${fmt(total)} ${category === 'Assets' ? 'in-scope hosts' : category.toLowerCase()}</p>
        ${controls[category]()}
      </div>
    </aside>
  </div>`;
}

function dashboardChart(value, viz) {
  if (viz === 'list' && typeof value[0][1] === 'string') {
    return `<ul class="dash-chart-list">${value.map(([label, dates]) => `<li><strong>${esc(label)}</strong><span class="mut">${esc(dates)}</span></li>`).join('')}</ul>`;
  }
  const marker = (label, index) => SEV[label] || DASH_COLORS[index % DASH_COLORS.length];
  const legend = pairs => `<ul class="dash-legend">${pairs.map(([label, count], index) => `
    <li><i style="--dash-color:var(--c-${marker(label, index)})"></i>${esc(label)} <strong>${dashFormat(count)}</strong></li>`).join('')}</ul>`;
  if (viz === 'donut') {
    const total = value.reduce((sum, [, count]) => sum + count, 0);
    let start = 0;
    const stops = value.map(([label, count], index) => {
      const end = start + count / total * 100;
      const stop = `var(--c-${marker(label, index)}) ${start}% ${end}%`;
      start = end;
      return stop;
    });
    return `<div class="dash-donut" style="background:conic-gradient(${stops.join(',')})" aria-hidden="true"><div><strong>${fmt(total)}</strong><span>Total</span></div></div>${legend(value)}`;
  }
  const max = Math.max(1, ...value.map(([, count]) => count));
  const bars = (parts, index) => parts.map(([label, count]) => `<i title="${esc(label)}: ${dashFormat(count)}" style="--dash-size:${count / max * 100}%;--dash-color:var(--c-${marker(label, index)})"></i>`).join('');
  if (viz === 'bar' || viz === 'stacked-bar') {
    return `<div class="dash-columns">${value.map(([label, count, parts], index) => `<div class="dash-column">
      <div class="dash-column-track" aria-hidden="true">${bars(parts || [[label, count]], index)}</div>
      <strong>${dashFormat(count)}</strong><span>${esc(label)}</span>
    </div>`).join('')}</div>${viz === 'stacked-bar' ? legend([...SEVS, 'Info'].map((sev, index) => [
      sev, value.reduce((sum, [, , parts]) => sum + parts[index][1], 0)
    ])) : ''}`;
  }
  return `<ul class="dash-chart-list">${value.map(([label, count, parts], index) => `<li>
    <div class="dash-chart-label"><span>${esc(label)}</span><strong>${dashFormat(count)}</strong></div>
    <div class="dash-track" aria-hidden="true">${bars(parts || [[label, count]], index)}</div>
    ${parts ? legend(parts.filter(([, number]) => number)) : ''}
  </li>`).join('')}</ul>`;
}

const DASH_INDICATORS = [
  ['open-critical-high', 'Open Critical/High Findings', 'Open findings with Critical or High severity', 'Findings', 'number', 'flame', 'orange'],
  ['overdue-findings', 'Overdue Findings', 'Open findings past their due date', 'Findings', 'number', 'clock', 'red'],
  ['remediation-closure-rate', 'Remediation Closure Rate', 'Remediated or false-positive findings as a share of all matching findings', 'Findings', 'number', 'trending-up', 'emerald'],
  ['open-findings', 'Open Findings', 'Findings with unresolved results', 'Findings', 'number', 'circle-alert', 'red']
];

function dashboardCard(widget, value, removable, noMatches) {
  const [id, title, description, , viz, icon, tone] = widget;
  const empty = Array.isArray(value) && (!value.length || value.every(([, count]) => count === 0));
  const content = value == null
    ? `<div class="dash-skeleton ${viz === 'number' ? 'dash-skeleton-number' : ''}" aria-hidden="true"><i></i><i></i><i></i></div><p class="mut">${noMatches ? 'No matching data' : 'No data available'}</p>`
    : empty ? '<div class="dash-empty mut">No matching data</div>'
    : viz === 'number' ? `<div class="dash-value ${tone ? 't-' + tone + ' tt' : ''}">${typeof value === 'number' ? dashFormat(value) : esc(value)}</div>`
    : dashboardChart(value, viz);
  return `<article class="card dash-widget ${viz === 'number' ? '' : 'dash-wide'}" data-widget="${id}">
    <div class="dash-widget-header"><h3>${esc(title)}</h3>
      ${removable ? `<div class="dash-widget-options">
        <button type="button" class="btn ghost icon sm" id="dash-options-${id}" data-act="dashOptions"
          popovertarget="dash-menu-${id}" aria-label="Options for ${esc(title)}" title="Widget options">${ic('ellipsis')}</button>
        <div class="dash-widget-menu card" id="dash-menu-${id}" popover>
          ${['left', 'right', 'up', 'down'].map(direction => `<button type="button" class="btn ghost sm" data-act="dashMove"
            data-v="${id}" data-direction="${direction}">${ic('arrow-' + direction)} Move ${direction}</button>`).join('')}
          <button type="button" class="btn ghost sm" data-act="dashRemove" data-v="${id}" aria-label="Remove ${esc(title)}">${ic('x')} Remove widget</button>
        </div>
      </div>` : ic(icon)}
    </div>
    ${viz === 'number' ? '' : `<p class="mut">${esc(description)}</p>`}
    ${content}
    ${viz === 'number' ? `<p class="mut">${esc(description)}</p>` : ''}
  </article>`;
}

function dashboardWidgetOrder(state) {
  return state.order[state.category] ??= DASH_WIDGETS.filter(widget => widget[3] === state.category);
}

function dashboardMoveTargets(card) {
  const origin = card.getBoundingClientRect();
  const grid = card.parentElement;
  const cards = [...grid.children];
  const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  const spans = cards.map(item => columns > 1 && item.classList.contains('dash-wide') ? 2 : 1);
  const from = cards.indexOf(card);
  // Follow the same row-major placement as the grid when two card widths differ.
  const position = (widths, index) => {
    let row = 0, column = 0;
    for (let i = 0; i <= index; i++) {
      if (column + widths[i] > columns) {
        row++;
        column = 0;
      }
      if (i === index) return [row, column];
      column += widths[i];
    }
  };
  const [row, column] = position(spans, from);
  const targets = {};
  const distance = {};
  for (const [to, other] of cards.entries()) {
    if (to === from) continue;
    const rect = other.getBoundingClientRect();
    const sameRow = Math.abs(origin.top - rect.top) < 1;
    const aligned = Math.min(origin.right, rect.right) - Math.max(origin.left, rect.left) > 1;
    if (!sameRow && !aligned) continue;
    const direction = sameRow ? (rect.left < origin.left ? 'left' : 'right') : (rect.top < origin.top ? 'up' : 'down');
    const swapped = [...spans];
    [swapped[from], swapped[to]] = [swapped[to], swapped[from]];
    const [nextRow, nextColumn] = position(swapped, to);
    const moves = { left: nextRow === row && nextColumn < column, right: nextRow === row && nextColumn > column,
      up: nextRow < row, down: nextRow > row };
    if (!moves[direction]) continue;
    const gap = sameRow ? Math.abs(rect.left - origin.left) : Math.abs(rect.top - origin.top);
    const offset = sameRow ? 0 : Math.abs((origin.left + origin.right - rect.left - rect.right) / 2);
    if (!distance[direction] || gap < distance[direction][0] || (gap === distance[direction][0] && offset < distance[direction][1])) {
      targets[direction] = other.dataset.widget;
      distance[direction] = [gap, offset];
    }
  }
  return targets;
}

function dashboardUpdateMoveButtons(options) {
  const targets = dashboardMoveTargets(options.closest('[data-widget]'));
  for (const button of options.querySelectorAll('[data-direction]')) button.disabled = !targets[button.dataset.direction];
}

function dashboardPositionMenu(menu) {
  const trigger = menu.parentElement.querySelector('[data-act=dashOptions]');
  const anchor = trigger.getBoundingClientRect();
  const gap = 6;
  const viewportWidth = document.scrollingElement.clientWidth;
  const viewportHeight = window.innerHeight;
  const { offsetWidth: width, offsetHeight: height } = menu;
  const below = viewportHeight - anchor.bottom - gap;
  const above = anchor.top - gap;
  const top = below < height && above > below ? anchor.top - height - gap : anchor.bottom + gap;
  menu.style.top = Math.max(gap, Math.min(top, viewportHeight - height - gap)) + 'px';
  menu.style.left = Math.max(gap, Math.min(anchor.right - width, viewportWidth - width - gap)) + 'px';
}

window.addEventListener('resize', () => {
  const menu = document.querySelector('.dash-widget-menu:popover-open');
  if (!menu) return;
  dashboardUpdateMoveButtons(menu.parentElement);
  dashboardPositionMenu(menu);
});

window.addEventListener('scroll', () => {
  const menu = document.querySelector('.dash-widget-menu:popover-open');
  if (menu) dashboardPositionMenu(menu);
}, { passive: true });

function vDashboard() {
  const state = dashState();
  state.filters[state.category] ??= {};
  try {
    const data = dashboardData(state);
    const { metrics } = data;
    const categoryIndex = DASH_CATEGORIES.indexOf(state.category);
    const visible = dashboardWidgetOrder(state).filter(([id]) => !state.hidden.includes(id));
    const noMatches = category => data.counts[category][0] === 0;
    const arrow = (direction, icon, label) => {
      const category = DASH_CATEGORIES[(categoryIndex + direction + DASH_CATEGORIES.length) % DASH_CATEGORIES.length];
      return `<button class="btn outline icon sm" data-act="dashCategory" data-v="${category}" aria-label="${label}: ${category}">${ic(icon)}</button>`;
    };
    const posture = metrics['open-critical-high'];
    return `<div class="narrow dash stack">
      <div class="ph"><h1>Dashboard</h1></div>
      ${dashboardFilters(state, data)}
      <div class="card dash-updated">${ic('history')} <span>Findings indicators</span><span class="mut">Last weekly pull: ${STG[S.stage].date}</span></div>
      <section class="card dash-posture">
        <div class="row"><h2>Security Posture Overview</h2>${posture ? bdg(posture >= 5 ? 'Critical' : 'Needs attention', posture >= 5 ? 'red' : 'amber') : ''}</div>
        <div class="dash-posture-values">
          <div><strong>${fmt(posture)}</strong><span>Crit / High</span></div>
          <div><strong aria-label="No overdue data">—</strong><span>Overdue</span></div>
          <div><strong aria-label="No closure rate data">—</strong><span>Closure</span></div>
        </div>
      </section>
      <section class="stack dash-kpis"><div><h2>Key Risk Indicators</h2><p class="mut">Always-on posture metrics for the current Findings filters</p></div>
        <div class="dash-grid">${DASH_INDICATORS.map(widget => dashboardCard(widget, metrics[widget[0]], false, false)).join('')}</div>
      </section>
      <section class="stack" aria-label="Dashboard widgets">
        <div class="card dash-toolbar">
          <div class="row" role="group" aria-label="Dashboard category">
            ${arrow(-1, 'chevron-left', 'Previous')}<h2 aria-live="polite">${state.category}</h2>${arrow(1, 'chevron-right', 'Next')}
          </div>
          <button class="btn sm" id="dash-add-trigger" data-act="dashOpenPicker">${ic('plus')}Add widget</button>
        </div>
        <div class="dash-grid">${visible.length ? visible.map(widget => dashboardCard(widget, metrics[widget[0]], true, noMatches(state.category))).join('') :
          '<div class="card dash-empty dash-full"><p class="mut">No widgets in this category.</p><button class="btn outline sm" data-act="dashOpenPicker">Add widget</button></div>'}</div>
      </section>
    </div>`;
  } catch (error) {
    console.error('Dashboard failed to render', error);
    return '<section class="card dash-empty" role="alert">The dashboard could not be displayed. Reopen Dashboard to try again.</section>';
  }
}

function mDashboardWidgets() {
  const { category, hidden, pending } = dashState();
  const widgets = DASH_WIDGETS.filter(widget => widget[3] === category);
  return `<div class="ov" data-act="dashClosePicker" data-self><section class="modal" role="dialog" aria-modal="true" aria-labelledby="dash-picker-title">
    <div class="modal-h"><h2 class="grow" id="dash-picker-title">Add widget · ${category}</h2>
      <button class="btn ghost icon" id="dash-picker-close" data-act="dashClosePicker" aria-label="Close">${ic('x')}</button></div>
    <div class="modal-b dash-picker">${widgets.map(([id, title]) => {
      const added = !hidden.includes(id);
      return `<button class="btn outline dash-picker-row" id="dash-pick-${id}" data-act="dashPick" data-v="${id}" aria-pressed="${pending.includes(id)}" ${added ? 'disabled' : ''}>
        <span>${esc(title)}</span><span>${added ? 'Added' : pending.includes(id) ? 'Selected' : 'Select'}</span>
      </button>`;
    }).join('')}</div>
    <div class="modal-f"><button class="btn outline" data-act="dashClosePicker">Cancel</button>
      <button class="btn" data-act="dashAdd" ${pending.length ? '' : 'disabled'}>Add${pending.length ? ' (' + pending.length + ')' : ''}</button></div>
  </section></div>`;
}

const dashboardActions = {
  dashCategory({ v }) {
    dashState().category = v;
  },
  dashToggleFilters() {
    return togglePrototypeFilterDrawer(dashState(), 'dash-filter');
  },
  dashReset() {
    const state = dashState();
    state.filters[state.category] = {};
    S.focus = { id: 'dash-filter-handle' };
  },
  dashOptions(_, trigger) {
    const menu = document.getElementById(trigger.getAttribute('popovertarget'));
    // Let the native button toggle the popover, then place it before the next paint.
    if (!menu.matches(':popover-open')) {
      dashboardUpdateMoveButtons(trigger.parentElement);
      requestAnimationFrame(() => {
        if (menu.matches(':popover-open')) dashboardPositionMenu(menu);
      });
    }
    return false;
  },
  dashMove({ v, direction }, button) {
    const target = dashboardMoveTargets(button.closest('[data-widget]'))[direction];
    if (!target) return false;
    const order = dashboardWidgetOrder(dashState());
    const from = order.findIndex(widget => widget[0] === v);
    const to = order.findIndex(widget => widget[0] === target);
    [order[from], order[to]] = [order[to], order[from]];
    S.focus = { id: 'dash-options-' + v };
  },
  dashRemove({ v }) {
    dashState().hidden.push(v);
    S.focus = { id: 'dash-add-trigger' };
  },
  dashOpenPicker() {
    dashState().pending = [];
    S.modal = 'dashboardWidgets';
    S.focus = { id: 'dash-picker-close' };
  },
  dashClosePicker() {
    S.modal = null;
    S.focus = { id: 'dash-add-trigger' };
  },
  dashPick({ v }) {
    const state = dashState();
    state.pending = state.pending.includes(v) ? state.pending.filter(id => id !== v) : [...state.pending, v];
    S.focus = { id: 'dash-pick-' + v };
  },
  dashAdd() {
    const state = dashState();
    state.hidden = state.hidden.filter(id => !state.pending.includes(id));
    dashboardActions.dashClosePicker();
  }
};
