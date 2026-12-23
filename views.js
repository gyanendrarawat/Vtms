'use strict';
/* Screens. Each function returns an HTML string; app.js wires the clicks. */
const ic = (name, c = '') => `<i data-lucide="${name}" class="ic ${c}"></i>`;
const tag = t => `<span class="tag">${t}</span>`;
const bdg = (label, tone, o = {}) => `<span class="bdg ${tone ? 'tone t-' + tone : ''} ${o.flat ? 'flat' : ''} ${o.sec ? 'sec' : ''}">${o.dot ? '<span class="dot"></span>' : ''}${o.icon ? ic(o.icon) : ''}${label}</span>`;
const sevB = s => bdg(s, SEV[s]);
const stL = (k, ca) => ca ? CA_LABEL[k] : ST[k].label;
const stB = (k, ca) => bdg(stL(k, ca), ST[k].tone, { flat: true, dot: true });
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const MY_TEAM = 'infra';
/* What the current role can see: Infosec and the CISO see everything, a team sees only its own findings. */
const vf = e => S.role === 'team' ? e.findings.filter(f => f.team === MY_TEAM) : e.findings;
const vsum = (e, keys, zone) => vf(e).reduce((a, f) => a + fsum(f, keys, zone), 0);

function barParts(get) {
  const parts = [['emerald', get(['fixed'])], ['slate', get(['removed'])], ['blue', get(['manual'])], ['amber', get(['stale'])], ['orange', get(['auth'])], ['purple', get(['reopen'])], ['red', get(['open'])]];
  const tot = parts.reduce((a, p) => a + p[1], 0) || 1;
  return parts.map(([t, c]) => c ? `<span class="t-${t}" style="width:${(c / tot * 100).toFixed(2)}%"></span>` : '').join('');
}
const fbar = (f, cls = '') => `<div class="bar ${cls}">${barParts(k => fsum(f, k))}</div>`;
function legend(get, ca) {
  return `<div class="legend">${SK.map(k => { const c = get([k]); return c ? `<span class="t-${ST[k].tone}"><span class="dot"></span>${stL(k, ca)} <b>${fmt(c)}</b></span>` : ''; }).join('')}</div>`;
}

/* ---------- shell ---------- */
const NAV = [['dashboard', 'Dashboard', 'house'], ['findings', 'Findings', 'shield'], ['assets', 'Assets', 'server'], ['applications', 'Applications', 'app-window'], ['assessments', 'Assessments', 'clipboard-list'], ['testcases', 'Test Cases', 'list-checks'], ['datasources', 'Data Sources', 'plug-zap'], ['analytics', 'Analytics', 'chart-column'], ['chat', 'AI Chat', 'message-square']];
function vShell(body) {
  const active = (S.view === 'workbench' || S.view === 'gbench') ? 'assessments' : S.view, last = S.stage >= STG.length - 1;
  return `<header class="nav"><div class="nav-in gut">
    <div class="logo">${ic('shield')}<span>Apex <b>Assess</b></span></div>
    <nav class="navtrack" aria-label="Main">${NAV.map(([id, l, i]) => `<button class="navlink ${active === id ? 'on' : ''}" data-act="nav" data-v="${id}">${ic(i)}${l}</button>`).join('')}</nav>
    <div class="nav-r"><button class="btn ghost icon bell" aria-label="Notifications" data-act="bell">${ic('bell')}</button><div class="avatar" title="${S.role === 'infosec' ? 'Infosec / CISO' : TEAMS[MY_TEAM] + ' team'}">${S.role === 'infosec' ? 'IS' : 'IT'}</div></div>
  </div></header>
  <main class="page gut">${body}</main>
  <div class="demo"><div class="demo-in gut">
    <div class="stack" style="gap:5px"><span class="lbl">Prototype \u00b7 mock data \u00b7 Meridian Bank (fictional)</span><div class="steps">${STG.map((_, i) => `<i class="${i <= S.stage ? 'on' : ''}"></i>`).join('')}</div></div>
    <div class="grow"><div class="st">${STG[S.stage].wk} \u00b7 ${STG[S.stage].date} \u2014 ${STG[S.stage].t}</div><div class="sd">${STG[S.stage].d}</div></div>
    <div class="seg" role="group" aria-label="View as"><button class="${S.role === 'infosec' ? 'on' : ''}" data-act="role" data-v="infosec">Infosec / CISO</button><button class="${S.role === 'team' ? 'on' : ''}" data-act="role" data-v="team">${TEAMS[MY_TEAM]} team</button></div>
    <button class="btn" data-act="syncStrip">${ic(last ? 'rotate-ccw' : 'fast-forward')}${last ? 'Restart story' : 'Run next weekly pull'}</button>
    <button class="btn outline icon" data-act="theme" aria-label="Switch light or dark theme">${ic('sun-moon')}</button>
  </div></div>`;
}
function vPlaceholder() {
  const l = (NAV.find(x => x[0] === S.view) || [])[1];
  return `<div class="narrow"><div class="ph"><div><h1>${l}</h1><p>This page is unchanged and is not part of the prototype.</p></div></div>
  <div class="card"><div class="empty">${ic('construction')}<p style="margin-top:8px">Open <b>Assessments</b>, <b>Test Cases</b> or <b>Data Sources</b> to see the proposed changes.</p><p style="margin-top:12px"><button class="btn" data-act="nav" data-v="assessments">Go to Assessments</button></p></div></div></div>`;
}

/* ---------- assessments list ---------- */
function vAssessments() {
  const rows = [
    ...S.created,
    ...ENG.map(e => ({ id: e.id, name: e.name, type: e.type, status: e.status, dates: `${e.start} \u2014 continuous`, src: true, f: e.findings.length, inst: esum(e, SK.filter(k => k !== 'manual')), open: esum(e, OPENISH), sync: lastSync(e).date, live: true })),
    ...gbRows()
  ];
  const openInst = ENG.reduce((a, e) => a + esum(e, ['open', 'reopen']), 0), unk = ENG.reduce((a, e) => a + esum(e, ['stale', 'auth']), 0);
  const stat = (l, v, i, tone, sub) => `<div class="card stat ${tone ? 't-' + tone : ''}"><div class="l">${l}${ic(i)}</div><div class="v">${v}</div>${sub ? `<p class="mut">${sub}</p>` : ''}</div>`;
  return `<div class="narrow">
  <div class="ph"><div><h1>Assessments Dashboard</h1><p>Track VA, CA and Greybox assessment cycles, findings, and risk posture.</p></div>
    <button class="btn" data-act="newAssessment">${ic('plus')}New Assessment Cycle</button></div>
  <div class="stats">
    ${stat('Total Assessments', rows.length, 'clipboard-check', '', 'All assessment cycles')}
    ${stat('In Progress', rows.filter(r => r.status === 'In Progress').length, 'activity', 'blue')}
    ${stat('Planned', rows.filter(r => r.status === 'Planned').length, 'clock', 'amber')}
    ${stat('Completed', rows.filter(r => r.status === 'Completed').length, 'circle-check', 'emerald')}
    ${stat('Open instances', fmt(openInst), 'shield-alert', 'red', 'VA and CA, confirmed by scanner')}
    ${stat('Could not be checked', fmt(unk), 'clock-alert', 'amber', 'Not scanned, or login failed')}
  </div>
  <div class="card"><div class="card-h"><div><div class="card-t">Assessment Cycles</div><p class="mut">VA and CA rows are read from Tenable.sc. Greybox rows run from a test case checklist. Click a row to open it.</p></div></div>
  <div class="tw"><table><thead><tr><th>ID</th><th>Name</th><th>Type</th><th>Source ${tag('new')}</th><th>Status</th><th>Dates</th><th>Last pull / progress ${tag('new')}</th><th class="num">Findings</th><th class="num">Open</th><th class="num">Fixed</th></tr></thead><tbody>
  ${rows.map(r => `<tr class="click" data-act="${r.gb ? 'openGb' : r.live ? 'openEng' : 'pendingEng'}" data-v="${r.id}">
    <td class="mono">${r.id}</td><td class="strongt">${esc(r.name)}</td><td>${bdg(r.type, TYPE_TONE[r.type])}</td>
    <td>${r.gb ? bdg('Test case checklist', '', { icon: 'list-checks' }) : bdg('Tenable.sc', '', { icon: 'radar' })}</td>
    <td>${bdg(r.status, STATUS_TONE[r.status])}</td><td class="mut" style="white-space:nowrap">${r.dates}</td>
    <td class="mut" style="white-space:nowrap">${r.sync || (r.src ? 'First pull pending' : '\u2014')}</td>
    <td class="num">${r.f || '\u2014'}${r.inst ? ` <span class="mut">\u00b7 ${fmt(r.inst)} instances</span>` : ''}</td>
    <td class="num">${r.open ? `<span class="t-orange tt strongt">${fmt(r.open)}</span>` : '\u2014'}</td>
    <td class="num">${r.inst ? pct(r.inst - r.open, r.inst) + '%' : '\u2014'}</td></tr>`).join('')}
  </tbody></table></div></div></div>`;
}

/* ---------- workbench ---------- */
function vWorkbench() {
  const e = cur(), isCA = e.type === 'CA', fs = vf(e), ls = lastSync(e);
  const valid = isCA ? ['compliance', 'checks', 'coverage', 'sync', 'details'] : ['posture', 'findings', 'coverage', 'sync', 'details'];
  if (!valid.includes(S.tab)) S.tab = valid[0];
  const open = vsum(e, OPENISH), tot = vsum(e, SK), unk = vsum(e, ['stale', 'auth']);
  const scope = scopeHosts(), scanned = ZONES.reduce((a, z) => a + cov(e, z).scanned, 0);
  const cred = scope ? Math.round(ZONES.reduce((a, z) => a + cov(e, z).cred * zoneHosts(z), 0) / scope) : 0;
  const tabs = [...(isCA ? [['compliance', 'Compliance', 'clipboard-check'], ['checks', 'Checks', 'list-checks', fs.length]] : [['posture', 'Posture', 'gauge'], ['findings', 'Findings', 'shield-alert', fs.length]]), ['coverage', 'Hosts & coverage', 'server'], ['sync', 'Sync history', 'history', S.syncs.filter(s => s.eng === e.id).length], ['details', 'Details', 'info']];
  const kpi = (l, v, i, tone) => `<div class="card kpi ${tone ? 't-' + tone : ''}"><div><div class="l">${l}</div><div class="v">${v}</div></div>${ic(i)}</div>`;
  const body = { posture: tPosture, compliance: tCompliance, checks: tChecks, findings: tFindings, coverage: tCoverage, sync: tSync, details: tDetails }[S.tab](e);
  return `<div class="crumb"><button data-act="nav" data-v="assessments">${ic('arrow-left')}Assessments</button><span>/</span><span class="mono strongt">${e.id}</span></div>
  <div class="stack" style="gap:16px">
  <div class="wh"><div class="tile">${ic(isCA ? 'clipboard-check' : 'shield')}</div>
    <div class="grow stack" style="gap:3px;justify-content:center"><div class="row"><h1>${esc(e.name)}</h1>${bdg(e.type, TYPE_TONE[e.type])}${bdg('Read-only from Tenable.sc', '', { icon: 'radar' })}${tag('changed')}</div>
      <p class="mut"><span class="mono">${e.id}</span> \u00b7 last pull ${ls.date}, ${ls.time} by ${esc(ls.by)} \u00b7 pulls ${e.pull.toLowerCase()}</p></div>
    <div class="row"><button class="btn" data-act="syncNow">${ic('refresh-cw')}Sync now</button></div></div>
  ${S.role === 'team' ? `<div class="banner t-blue">${ic('users')}<div class="grow"><b>Viewing as the ${TEAMS[MY_TEAM]} team.</b> You see only the ${isCA ? 'checks' : 'findings'} on assets your team owns. Nothing here can be edited: fix the host, and the next scan closes the row.</div></div>` : ''}
  <div class="kpis">${isCA ? caKpis(e, kpi, scanned, scope, cred) : `
    ${kpi('Open instances', fmt(open), 'shield-alert', open ? 'red' : 'emerald')}
    ${kpi('Fixed', pct(tot - open, tot) + '%', 'circle-check', 'emerald')}
    ${kpi('Hosts scanned / in scope', `${fmt(scanned)} / ${fmt(scope)}`, 'server', 'blue')}
    ${kpi('Scanned with working login', cred + '%', 'key-round', cred < 80 ? 'orange' : 'emerald')}
    ${kpi('Could not be checked', fmt(unk), 'clock-alert', unk ? 'amber' : '')}`}
  </div>
  <div><div class="tabs" role="tablist">${tabs.map(([id, l, i, c]) => `<button class="tab ${S.tab === id ? 'on' : ''}" role="tab" data-act="tab" data-v="${id}">${ic(i)}${l}${c ? `<span class="cnt">${c}</span>` : ''}</button>`).join('')}</div></div>
  ${body}</div>`;
}

function statRows(st) {
  const rows = [['New instances', st.nw, ''], ['Fixed, confirmed by scanner', st.fixed, 'emerald'], ['Reopened', st.reopen, 'purple'], ['Could not be checked', st.unchecked, 'amber'], ['Rechecked, still open', st.still, ''], ['Removed from repository', st.removed, 'slate']];
  return rows.filter(r => r[1]).map(([l, v, t]) => `<div class="row between srow"><span>${l}</span><b class="tn ${t ? 't-' + t + ' tt' : 'strongt'}">${fmt(v)}</b></div>`).join('') || `<p class="mut">No changes.</p>`;
}

function tPosture(e) {
  const isCA = e.type === 'CA', fs = vf(e), ids = fs.map(f => f.id), ls = lastSync(e), st = syncStats(ls, ids);
  const cols = []; for (let s = 0; s <= S.stage; s++) { const by = {}; SEVS.forEach(v => by[v] = 0); fs.forEach(f => by[f.sev] += (e.trend[s] || {})[f.id] || 0); cols.push({ s, by, tot: SEVS.reduce((a, v) => a + by[v], 0) }); }
  const max = Math.max(...cols.map(c => c.tot), 1);
  const trend = `<div class="trend">${cols.map(c => `<div class="tcol"><div class="tnum">${fmt(c.tot)}</div><div class="tstack" style="height:${Math.max(4, Math.round(c.tot / max * 130))}px">${[...SEVS].reverse().map(v => c.by[v] ? `<div class="tseg t-${SEV[v]}" style="flex:${c.by[v]}" title="${v}: ${fmt(c.by[v])}"></div>` : '').join('')}</div><div class="tlab">${STG[c.s].date.slice(0, 6)}</div></div>`).join('')}</div>
    <div class="legend" style="margin-top:10px">${SEVS.map(v => `<span class="t-${SEV[v]}"><span class="dot"></span>${v} <b>${fmt(cols[cols.length - 1].by[v])}</b></span>`).join('')}</div>`;
  const zrows = ZONES.map(z => { const o = vsum(e, OPENISH, z.id), t = vsum(e, SK, z.id); return `<tr><td class="strongt">${z.name}</td><td class="num">${fmt(o)}</td><td style="min-width:120px"><div class="bar">${barParts(k => vsum(e, k, z.id))}</div></td><td class="num">${pct(t - o, t)}%</td></tr>`; }).join('');
  const teams = Object.keys(TEAMS).map(t => ({ t, fs: e.findings.filter(f => f.team === t) })).filter(x => x.fs.length).map(x => ({ ...x, open: x.fs.reduce((a, f) => a + fsum(f, OPENISH), 0), tot: x.fs.reduce((a, f) => a + ftot(f), 0) })).sort((a, b) => b.open - a.open);
  const top = [...fs].sort((a, b) => fsum(b, OPENISH) - fsum(a, OPENISH)).slice(0, 5);
  const hosts = topHosts(fs);
  return `<div class="grid2">
  <div class="card"><div class="card-h"><div class="card-t">${ic('chart-column')}Open instances after each pull ${tag('new')}</div><span class="mut">${isCA ? 'Failed checks' : 'Findings'} shown are a sample set</span></div><div class="card-b">${trend}</div></div>
  <div class="card"><div class="card-h"><div class="card-t">${ic('git-compare')}What changed in the last pull ${tag('new')}</div><span class="mono mut">${ls.id} \u00b7 ${ls.date}</span></div>
    <div class="card-b stack" style="gap:0">${statRows(st)}<div style="margin-top:12px"><button class="btn outline sm" data-act="tab" data-v="sync">${ic('history')}Open sync history</button></div></div></div>
  <div class="card"><div class="card-h"><div class="card-t">${ic('map-pin')}By zone</div></div><div class="tw"><table><thead><tr><th>Zone</th><th class="num">Open</th><th>Status mix</th><th class="num">Fixed</th></tr></thead><tbody>${zrows}</tbody></table></div></div>
  ${S.role === 'infosec' ? `<div class="card"><div class="card-h"><div class="card-t">${ic('users')}By owner team</div><span class="mut">Owner comes from the asset inventory</span></div><div class="tw"><table><thead><tr><th>Team</th><th class="num">${isCA ? 'Checks' : 'Findings'}</th><th class="num">Open</th><th class="num">Fixed</th></tr></thead><tbody>${teams.map(x => `<tr><td class="strongt">${TEAMS[x.t]}</td><td class="num">${x.fs.length}</td><td class="num">${fmt(x.open)}</td><td class="num">${pct(x.tot - x.open, x.tot)}%</td></tr>`).join('')}</tbody></table></div></div>` : ''}
  <div class="card"><div class="card-h"><div class="card-t">${ic('flame')}Most widespread ${isCA ? 'failed checks' : 'findings'}</div></div><div class="tw"><table><thead><tr><th>${isCA ? 'Check' : 'Finding'}</th><th>Severity</th><th class="num">Open hosts</th></tr></thead><tbody>${top.map(f => `<tr class="click" data-act="openFinding" data-v="${f.id}"><td><span class="mono">${f.id}</span> ${esc(f.title.length > 52 ? f.title.slice(0, 52) + '\u2026' : f.title)}</td><td>${sevB(f.sev)}</td><td class="num strongt">${fmt(fsum(f, OPENISH))}</td></tr>`).join('')}</tbody></table></div></div>
  <div class="card"><div class="card-h"><div class="card-t">${ic('server-crash')}Most exposed hosts</div></div><div class="tw"><table><thead><tr><th>Host</th><th>Zone</th><th class="num">Open ${isCA ? 'checks' : 'findings'}</th><th class="num">Critical</th></tr></thead><tbody>${hosts.length ? hosts.map(h => `<tr><td class="mono strongt">${h.name}</td><td>${h.zone}</td><td class="num">${h.n}</td><td class="num">${h.crit ? `<span class="t-red tt strongt">${h.crit}</span>` : '\u2014'}</td></tr>`).join('') : `<tr><td colspan="4" class="empty">No host has an open row.</td></tr>`}</tbody></table></div></div>
  </div>`;
}

function tFindings(e) {
  const isCA = e.type === 'CA', q = S.q.trim().toLowerCase(), all = vf(e);
  const list = all.filter(f => {
    if (q && !(f.title.toLowerCase().includes(q) || f.id.toLowerCase().includes(q) || String(f.plugin).includes(q))) return false;
    if (S.fsev !== 'all' && f.sev !== S.fsev) return false;
    if (S.fteam !== 'all' && f.team !== S.fteam) return false;
    if (S.fstat === 'open' && !fsum(f, ['open', 'reopen'])) return false;
    if (S.fstat === 'reopen' && !fsum(f, ['reopen'])) return false;
    if (S.fstat === 'unk' && !fsum(f, ['auth', 'stale'])) return false;
    if (S.fstat === 'closed' && fsum(f, OPENISH)) return false;
    return true;
  });
  const opt = (v, l, curv) => `<option value="${v}" ${curv === v ? 'selected' : ''}>${l}</option>`;
  return `<div class="card">
  <div class="card-h"><div><div class="card-t">${isCA ? 'Failed checks' : 'Findings'} ${tag('changed')}</div><p class="mut">One row per ${isCA ? 'audit check' : 'Tenable plugin'}, covering every host it was found on. Showing ${list.length} of ${all.length} (sample set).</p></div>
    ${bdg('View only. Status is set by Tenable.sc scans', '', { icon: 'lock' })}</div>
  <div class="strip"><div class="searchw">${ic('search')}<input id="fq" class="in search" placeholder="Search by title, ID or plugin\u2026" value="${esc(S.q)}" data-bind="q" data-live></div>
    <select id="fsev" class="in" style="width:140px" data-bind="fsev" data-rerender aria-label="Severity">${opt('all', 'All severities', S.fsev)}${SEVS.map(s => opt(s, s, S.fsev)).join('')}</select>
    ${S.role === 'infosec' ? `<select id="fteam" class="in" style="width:150px" data-bind="fteam" data-rerender aria-label="Owner team">${opt('all', 'All teams', S.fteam)}${Object.entries(TEAMS).map(([k, v]) => opt(k, v, S.fteam)).join('')}</select>` : ''}
    <select id="fstat" class="in" style="width:190px" data-bind="fstat" data-rerender aria-label="Status">${opt('all', 'Any status', S.fstat)}${opt('open', 'Has open hosts', S.fstat)}${opt('reopen', 'Has reopened hosts', S.fstat)}${opt('unk', 'Has hosts not checked', S.fstat)}${opt('closed', 'Fully fixed', S.fstat)}</select></div>
  <div class="tw"><table><thead><tr><th>ID</th><th>${isCA ? 'Check' : 'Title'}</th><th>Severity</th><th class="num">Hosts</th><th style="min-width:170px">Status mix</th><th class="num">Open</th><th>Owner</th><th>First seen</th></tr></thead><tbody>
  ${list.length ? list.map(f => { const o = fsum(f, OPENISH), t = ftot(f), flags = (fsum(f, ['reopen']) ? bdg('reopened', 'purple', { flat: true }) : '') + (fsum(f, ['auth']) ? bdg('login failed', 'orange', { flat: true }) : '') + (fsum(f, ['stale']) ? bdg('not re-verified', 'amber', { flat: true }) : '');
    return `<tr class="click" data-act="openFinding" data-v="${f.id}"><td class="mono">${f.id}</td>
    <td><div class="ttl">${esc(f.title)}</div><div class="row" style="gap:6px;margin-top:3px"><span class="mono mut">${isCA ? 'Check ' + f.check + ' \u00b7 ' : ''}plugin ${f.plugin}</span>${flags}</div></td>
    <td>${sevB(f.sev)}</td><td class="num">${fmt(t)}</td>
    <td>${fbar(f)}<div class="mut tn" style="margin-top:3px">${pct(t - o, t)}% fixed</div></td>
    <td class="num">${o ? `<span class="strongt">${fmt(o)}</span>` : `<span class="t-emerald tt">0</span>`}</td><td>${TEAMS[f.team]}</td><td class="mut" style="white-space:nowrap">03 Nov 2026</td></tr>`; }).join('') : `<tr><td colspan="8" class="empty">No findings match these filters.</td></tr>`}
  </tbody></table></div></div>`;
}

function tCoverage(e) {
  const ca = e.type === 'CA';
  const need = ZONES.map(z => ({ z, stale: vsum(e, ['stale'], z.id), auth: vsum(e, ['auth'], z.id), c: cov(e, z) })).filter(x => x.stale || x.auth);
  return `<div class="stack"><div class="card"><div class="card-h"><div><div class="card-t">${ic('server')}Hosts and scan coverage ${tag('new')}</div><p class="mut">Scope follows the repository. New hosts join at the next pull. Scans are run in Tenable.sc by the scanning team; Assess only reads the results.</p></div></div>
  <div class="tw"><table><thead><tr><th>Zone</th><th>Tenable.sc repository</th><th class="num">Hosts in scope</th><th class="num">Change since last pull</th><th class="num">Scanned last run</th><th class="num">Login worked</th><th>Last scanned</th><th>Status</th><th class="num">${ca ? 'Failed results' : 'Open instances'}</th></tr></thead><tbody>
  ${ZONES.map(z => { const c = cov(e, z), o = vsum(e, ca ? ['open', 'reopen'] : OPENISH, z.id);
    return `<tr><td class="strongt">${z.name}</td><td class="mono">${z.repo}</td><td class="num">${fmt(c.hosts)}</td><td class="num">${c.added ? `<span class="t-blue tt strongt">+${c.added} new</span>` : c.removed ? `<span class="t-slate tt strongt">\u2212${c.removed} removed</span>` : '\u2014'}</td><td class="num">${fmt(c.scanned)}</td><td class="num">${c.scanned ? c.cred + '%' : '\u2014'}</td><td class="mut" style="white-space:nowrap">${c.last}</td>
    <td>${bdg(c.note, c.tone, { dot: true })}</td><td class="num">${fmt(o)}</td></tr>`; }).join('')}
  </tbody></table></div></div>
  <div class="card"><div class="card-h"><div><div class="card-t">${ic('clock-alert')}${ca ? 'Hosts that were not audited' : 'Hosts the scanner could not check'} ${tag('new')}</div><p class="mut">${ca ? 'Their last known results stay as they are and are left out of the compliance score. A host that was not audited is never treated as passing.' : 'These rows stay open. A host that was not scanned, or where the login failed, is never treated as fixed.'}</p></div></div>
  ${need.length ? need.map(x => `<div class="item"><div class="head"><span class="dot t-${x.stale ? 'amber' : 'orange'}" style="margin-top:6px"></span><div class="grow"><div class="t">${x.z.name}: ${fmt(x.stale + x.auth)} ${ca ? 'results not audited, because' : x.stale ? 'instances not re-verified, because' : 'instances could not be checked, because'} ${x.stale ? 'the zone has not been scanned for 30+ days' : 'the scanner login failed'}</div><p class="mut">Repository <span class="mono">${x.z.repo}</span> \u00b7 last scanned ${x.c.last} \u00b7 ${x.c.note}. Raise it with the scanning team; the next successful scan updates these rows.</p></div></div></div>`).join('') : `<div class="empty">Every host in scope was checked in the last 30 days.</div>`}</div></div>`;
}

function tSync(e) {
  const list = S.syncs.filter(s => s.eng === e.id), ids = vf(e).map(f => f.id), ca = e.type === 'CA';
  const chip = (l, v, t) => v ? `<span class="mut">${l} <b class="tn ${t ? 't-' + t + ' tt' : 'strongt'}">${fmt(v)}</b></span>` : '';
  return `<div class="card"><div class="card-h"><div><div class="card-t">${ic('history')}Sync history ${tag('new')}</div><p class="mut">The audit trail. Every pull from Tenable.sc, who started it, and each status change it caused.</p></div><button class="btn outline sm" data-act="exportLog">${ic('download')}Export audit log (CSV)</button></div>
  ${list.map(s => { const st = syncStats(s, ids), exp = S.acc[s.id], ch = s.changes.filter(c => ids.includes(c.fid));
    return `<div class="item"><div class="head"><span class="dot t-${s.ok ? 'emerald' : 'amber'}" style="margin-top:6px"></span><div class="grow"><div class="t"><span class="mono">${s.id}</span> \u00b7 ${s.date}, ${s.time}</div><p class="mut">Started by ${esc(s.by)} \u00b7 repositories <span class="mono">${s.repos}</span> \u00b7 ${fmt(s.hosts)} hosts in scope</p><p style="margin-top:3px">${esc(s.note)}</p>
      <div class="row" style="gap:16px;margin-top:6px">${chip(ca ? 'New failed' : 'New', st.nw)}${chip(ca ? 'Now passing' : 'Fixed', st.fixed, 'emerald')}${chip(ca ? 'Failed again' : 'Reopened', st.reopen, 'purple')}${chip(ca ? 'Not audited' : 'Could not be checked', st.unchecked, 'amber')}${chip(ca ? 'Audited again, still failing' : 'Rechecked, still open', st.still)}${chip('Needs manual check', st.manual, 'blue')}${chip('Removed', st.removed, 'slate')}</div></div>
      ${bdg(s.ok ? 'Full coverage' : 'Partial coverage', s.ok ? 'emerald' : 'amber')}<button class="btn outline sm" data-act="acc" data-v="${s.id}">${ic(exp ? 'chevron-down' : 'chevron-right')}${ch.length} changes</button></div>
      ${exp ? `<div class="inset tw" style="padding:0"><table><thead><tr><th>${ca ? 'Check' : 'Finding'}</th><th>Zone</th><th>Change</th><th class="num">Hosts</th></tr></thead><tbody>${ch.map(c => { const f = findF(c.fid); return `<tr class="click" data-act="openFinding" data-v="${f.id}" data-z="${c.zone}" data-k="${c.to}"><td><span class="mono">${f.id}</span> ${esc(f.title.length > 50 ? f.title.slice(0, 50) + '\u2026' : f.title)}</td><td>${ZN[c.zone].name}</td><td><span class="row" style="gap:6px;flex-wrap:nowrap">${c.from ? stB(c.from, ca) : `<span class="mut">New</span>`}${ic('arrow-right')}${stB(c.to, ca)}</span></td><td class="num">${fmt(c.n)}</td></tr>`; }).join('')}</tbody></table></div>` : ''}</div>`; }).join('')}</div>`;
}

function tDetails(e) {
  const isCA = e.type === 'CA';
  const P = (dt, dd, t) => `<div><dt>${dt}${t ? ' ' + tag(t) : ''}</dt><dd>${dd}</dd></div>`;
  return `<div class="card"><div class="card-h"><div class="card-t">Assessment Information</div></div>
    <div class="sec-l">Assessment details</div>
    <dl class="pg">${P('Assessment ID', e.id)}${P('Assessment type', TYPE_LONG[e.type])}${P('Start date', e.start)}${P('End date', 'Continuous, no end date', 'changed')}${P('Status', e.status)}${P('Findings entered by hand', 'None. Manual entry and CSV import are off for this type', 'changed')}</dl>
    <div class="sec-l">Source and scope ${tag('new')}</div>
    <dl class="pg">${P('Source', 'Tenable.sc \u00b7 sc.meridianbank.example (read-only)')}${P('Repositories in scope', e.repos.join(', '))}${isCA ? P('Benchmarks included', e.benchmarks.map(b => b.name).join('; ')) : ''}${P('Pull frequency', e.pull + ', or on demand with "Sync now"')}${P('Hosts in scope', fmt(scopeHosts()))}${P('New hosts in a repository', 'Join automatically at the next pull')}</dl>
    <div class="sec-l">How status is set ${tag('new')}</div>
    <dl class="pg">${isCA ? P('Passed', 'A later audit reports the check as passed on that host') + P('Failed again', 'A check that had passed fails in a later audit') + P('Not audited', 'The scanner could not log in, or the host has not been scanned for 30 days. Left out of the score') + P('Needs manual check', 'Security Center returns no result for it. Someone verifies it by hand. Left out of the score') + P('Removed', 'The host is no longer in the repository') + P('Changed by hand', 'Never. Nobody can edit a result in Assess') : ''}${isCA ? '' : P('Fixed', 'Tenable.sc rechecked the host and the issue is gone') + P('Reopened', 'A fixed issue was seen again') + P('Open \u00b7 login failed', 'The scanner could not log in, so the check did not run') + P('Not re-verified', 'The host has not been scanned for 30 days') + P('Removed from repository', 'Tenable.sc no longer reports the host') + P('Changed by hand', 'Never. Nobody can close or edit a row in Assess')}</dl>
  </div>`;
}

/* ---------- finding detail ---------- */
const PER = 8;
function evText(prev, to, row, first) {
  if (first) return row.fresh ? `New host in repository ${row.repo}. First reported by Tenable.sc.` : 'First reported by Tenable.sc.';
  if (to === 'fixed') return 'Tenable.sc reports the issue as fixed. The host was rescanned' + (prev === 'stale' ? ' for the first time since 03 Nov.' : ' and the check ran.');
  if (to === 'auth') return 'The scanner could not log in to the host, so this check did not run. The row stays open.';
  if (to === 'stale') return 'The host has not been scanned for 30+ days. The row stays open but is flagged.';
  if (to === 'reopen') return 'Seen again by Tenable.sc after it had been fixed.';
  if (to === 'removed') return 'Tenable.sc no longer reports this host in the repository.';
  return 'The host was rechecked and is still affected.';
}
function mFinding() {
  if (engOfF(S.fd.fid).type === 'CA') return mCheck();
  const d = S.fd, f = findF(d.fid), e = engOfF(f.id), isCA = e.type === 'CA', tot = ftot(f);
  const sg = segs(f, d.zone, d.status), total = sg.reduce((a, s) => a + s.n, 0);
  const pages = Math.max(1, Math.ceil(total / PER)); if (d.page >= pages) d.page = pages - 1;
  const rows = []; let skip = d.page * PER;
  for (const s of sg) { if (rows.length >= PER) break; if (skip >= s.n) { skip -= s.n; continue; } for (let j = skip; j < s.n && rows.length < PER; j++) rows.push(hostRow(f, e, s, j)); skip = 0; }
  const zc = z => fsum(f, d.status === 'all' ? SK : [d.status], z), sc = k => fsum(f, [k], d.zone === 'all' ? undefined : d.zone);
  const hist = r => `<tr><td colspan="8" style="background:color-mix(in oklab,var(--muted) 35%,transparent)"><div class="tl"><p class="flabel" style="margin-bottom:4px">History of ${r.name} for this ${isCA ? 'check' : 'finding'}. Every entry was written by a pull, not by a person.</p>${r.h.map(([st, to], i) => { const sy = syncAt(e, st); return `<div class="tl-ev t-${ST[to].tone}"><span class="dot"></span><div><div class="row" style="gap:8px">${stB(to)}<span class="strongt">${STG[st].date}</span><span class="mono mut">${sy ? sy.id + ' \u00b7 started by ' + esc(sy.by) : ''}</span></div><p class="mut" style="margin-top:2px">${evText(i ? r.h[i - 1][1] : null, to, r, i === 0)}</p></div></div>`; }).join('')}</div></td></tr>`;
  const hosts = `
    <div class="stack">${fbar(f, 'tall')}${legend(k => fsum(f, k))}
    <div class="row"><span class="flabel" style="width:46px">Zone</span><div class="chips"><button class="chip ${d.zone === 'all' ? 'on' : ''}" data-act="hf" data-k="zone" data-v="all">All</button>${ZONES.map(z => `<button class="chip ${d.zone === z.id ? 'on' : ''}" data-act="hf" data-k="zone" data-v="${z.id}">${z.name} <i>${fmt(zc(z.id))}</i></button>`).join('')}</div></div>
    <div class="row"><span class="flabel" style="width:46px">Status</span><div class="chips"><button class="chip ${d.status === 'all' ? 'on' : ''}" data-act="hf" data-k="status" data-v="all">All</button>${SK.filter(k => fsum(f, [k])).map(k => `<button class="chip t-${ST[k].tone} ${d.status === k ? 'on' : ''}" data-act="hf" data-k="status" data-v="${k}"><span class="dot"></span>${ST[k].label} <i>${fmt(sc(k))}</i></button>`).join('')}</div></div>
    <div class="card"><div class="tw"><table><thead><tr><th>Host</th><th>IP</th><th>Zone</th><th>Port</th><th>Status</th><th>First seen</th><th>Last seen by scanner</th><th>Login</th></tr></thead><tbody>
    ${rows.length ? rows.map(r => `<tr class="click" data-act="hist" data-v="${r.key}" title="Show this host's history"><td class="mono strongt"><span class="row" style="gap:4px;flex-wrap:nowrap">${ic(d.hist === r.key ? 'chevron-down' : 'chevron-right')}${r.name}</span></td><td class="mono">${r.ip}</td><td>${r.zone}</td><td class="mono">${f.port}</td><td>${stB(r.k)}</td><td class="mut">${r.first}</td><td class="mut">${r.last}</td><td class="${r.cred === 'Failed' ? 't-orange tt' : 'mut'}">${r.cred}</td></tr>${d.hist === r.key ? hist(r) : ''}`).join('') : `<tr><td colspan="8" class="empty">No hosts match these filters.</td></tr>`}
    </tbody></table></div><div class="foot"><span>Showing ${total ? d.page * PER + 1 : 0}\u2013${Math.min(total, (d.page + 1) * PER)} of ${fmt(total)} hosts. Click a host to see its history.</span><span class="row"><button class="btn ghost sm" data-act="hp" data-v="-1" ${d.page ? '' : 'disabled'}>Previous</button><span class="tn">Page ${d.page + 1} of ${fmt(pages)}</span><button class="btn ghost sm" data-act="hp" data-v="1" ${d.page < pages - 1 ? '' : 'disabled'}>Next</button></span></div></div></div>`;
  const box = (l, v) => `<div class="inset"><p class="flabel">${l}</p><p class="strongt" style="margin-top:3px">${v}</p></div>`;
  const details = `<div class="stack">
    <div class="inset"><p class="flabel">Description</p><p style="margin-top:4px;font-size:13px;max-width:70ch">${esc(f.desc || (isCA ? 'The host does not meet this benchmark recommendation. Tenable.sc reported the audit check as FAILED and returned the actual value found on the host.' : 'Tenable.sc reported this plugin on the hosts listed. The plugin output for each host is kept as evidence.'))}</p></div>
    <div class="inset"><p class="flabel">${isCA ? 'Remediation from the benchmark' : 'Solution from Tenable'}</p><p style="margin-top:4px;font-size:13px;max-width:70ch">${esc(f.sol || (isCA ? 'Apply the recommended setting through Group Policy or the configuration management baseline. The next scan confirms it.' : 'Apply the vendor fix or configuration change. The next scan confirms it.'))}</p></div>
    <div class="fgrid">${box('Source', 'Tenable.sc')}${box(isCA ? 'Audit check' : 'Plugin ID', isCA ? f.check + ' \u00b7 plugin ' + f.plugin : f.plugin)}${box('CVSS', f.cvss || '\u2014')}${box('CVE', f.cve.length ? f.cve.join(', ') : '\u2014')}${box('First seen', '03 Nov 2026')}${box('Owner team', TEAMS[f.team] + ' (from the asset inventory)')}</div></div>`;
  return `<div class="ov" data-act="closeModal" data-self><div class="modal" style="max-width:1040px" role="dialog" aria-modal="true" aria-label="Finding detail">
    <div class="modal-h"><div class="grow stack" style="gap:6px"><div class="row">${sevB(f.sev)}${f.cvss ? bdg('CVSS ' + f.cvss) : ''}${bdg('Tenable.sc \u00b7 plugin ' + f.plugin, '', { icon: 'radar' })}${bdg('View only', '', { icon: 'lock' })}${tag('changed')}</div><h2>${esc(f.title)}</h2>
      <p class="mut"><span class="mono">${f.id}</span> \u00b7 ${esc(e.name)} \u00b7 ${fmt(tot)} hosts \u00b7 ${pct(tot - fsum(f, OPENISH), tot)}% fixed \u00b7 owner ${TEAMS[f.team]}</p></div><button class="xbtn" data-act="closeModal" aria-label="Close">\u2715</button></div>
    <div class="modal-b"><div class="ltabs"><button class="ltab ${d.tab === 'hosts' ? 'on' : ''}" data-act="ftab" data-v="hosts">Affected hosts</button><button class="ltab ${d.tab === 'details' ? 'on' : ''}" data-act="ftab" data-v="details">Details</button></div>${d.tab === 'hosts' ? hosts : details}</div></div></div>`;
}

/* ---------- create assessment ---------- */
function mCreate() {
  const f = S.form, scan = f.type === 'VA' || f.type === 'CA';
  const opt = (v, l, c) => `<option value="${v}" ${c === v ? 'selected' : ''}>${l}</option>`;
  const pick = (k, v, l, sub, warn) => `<button type="button" class="pick ${f[k][v] ? 'on' : ''}" data-act="pick" data-k="${k}" data-v="${v}"><span><b>${l}</b><span class="${warn ? 't-amber tt' : 'mut'}">${sub}</span></span>${f[k][v] ? ic('check') : ''}</button>`;
  const sw = (k, l, sub) => `<label class="sw"><input type="checkbox" id="c-${k}" ${f[k] ? 'checked' : ''} data-bind="form.${k}" data-rerender><span><span class="strongt">${l}</span><br><span class="mut">${sub}</span></span></label>`;
  const hosts = REPOS.filter(r => f.repos[r.id]).reduce((a, r) => a + r.hosts, 0), stale = REPOS.filter(r => f.repos[r.id] && r.warn);
  const scanBody = `
    <div class="fsec"><h3>${ic('radar')}Findings source ${tag('new')}</h3>
      <div class="banner t-emerald">${ic('plug-zap')}<div class="grow"><b>Tenable.sc \u00b7 sc.meridianbank.example</b> is connected, read-only. Findings for ${f.type} are pulled from the scanner. Nothing is entered by hand, and Assess never starts or schedules a scan.</div></div></div>
    <div class="fsec"><h3>Assessment scope<span class="req">*</span> ${tag('changed')}<span class="mut" style="font-weight:400;margin-left:auto">${f.loading ? 'Loading\u2026' : `${Object.values(f.repos).filter(Boolean).length}/${REPOS.length} repositories \u00b7 ${fmt(hosts)} hosts`}</span></h3>
      <div class="row between"><p class="mut">${f.loading ? 'Asking Tenable.sc for its current repositories\u2026' : `Repository list fetched live from Tenable.sc ${f.fetched}.`} New hosts that appear in a chosen repository join the assessment automatically.</p><button class="btn outline sm" data-act="refreshRepos" ${f.loading ? 'disabled' : ''}>${ic('refresh-cw')}Refresh list</button></div>
      ${f.loading ? `<div class="tiles">${REPOS.map(() => `<div class="pick skel"></div>`).join('')}</div>` : `<div class="tiles">${REPOS.map(r => pick('repos', r.id, r.id, `${fmt(r.hosts)} hosts \u00b7 last scanned ${r.last}`, r.warn)).join('')}</div>`}
      ${!f.loading && stale.length ? `<div class="banner t-amber">${ic('triangle-alert')}<div class="grow"><b>${stale.map(r => r.id).join(', ')}</b> has not been scanned for more than three weeks. Its rows will start as "Not re-verified" until the scanning team scans it.</div></div>` : ''}
      ${f.type === 'CA' ? `<div class="field"><span class="flabel">Benchmarks to include (found in these repositories)<span class="req">*</span></span><div class="tiles">${pick('bench', 'win', 'CIS Windows Server 2022 L1', '338 checks')}${pick('bench', 'rhel', 'CIS RHEL 9 L1', '271 checks')}${pick('bench', 'ora', 'CIS Oracle Database 19c', '112 checks')}${pick('bench', 'ios', 'CIS Cisco IOS XE 17', '94 checks')}</div></div>` : ''}</div>
    <div class="fsec"><h3>Schedule ${tag('changed')}</h3>
      <div class="fgrid"><div class="field"><label for="c-start">Start date<span class="req">*</span></label><input id="c-start" class="in" type="date" value="2026-12-07"></div>
        <div class="field"><label for="c-end">End date</label><input id="c-end" class="in" type="date" ${f.cont ? 'disabled' : ''}></div>
        <div class="field"><label for="c-pull">Pull frequency</label><select id="c-pull" class="in" data-bind="form.pull">${opt('Weekly', 'Weekly', f.pull)}${opt('Daily', 'Daily', f.pull)}${opt('Manual only', 'Manual only (Sync now)', f.pull)}</select></div></div>
      <p class="mut">This is how often Assess reads results. How often the repositories are scanned is set in Tenable.sc by the scanning team. Anyone with access can also press "Sync now".</p>
      ${sw('cont', 'Continuous assessment', 'No end date. The assessment stays open and keeps following its repositories.')}</div>`;
  return `<div class="ov" data-act="closeModal" data-self><div class="modal" style="max-width:900px" role="dialog" aria-modal="true" aria-label="Create assessment">
    <div class="modal-h"><div class="grow"><h2>Create New Assessment Cycle</h2><p class="mut">The form changes with the assessment type. Try switching between VA, CA and Greybox.</p></div><button class="xbtn" data-act="closeModal" aria-label="Close">\u2715</button></div>
    <div class="modal-b">
      <div class="fsec"><h3>Basics</h3><div class="fgrid">
        <div class="field"><label for="c-name">Assessment name<span class="req">*</span></label><input id="c-name" class="in" placeholder="e.g. FY26 Q4 Infrastructure VA" value="${esc(f.name)}" data-bind="form.name">${f.err ? `<span style="color:var(--destructive)">${f.err}</span>` : ''}</div>
        <div class="field"><label for="c-type">Assessment type<span class="req">*</span></label><select id="c-type" class="in" data-bind="form.type" data-rerender>${['VA', 'CA', 'Greybox'].map(t => opt(t, TYPE_LONG[t], f.type)).join('')}</select></div></div></div>
      ${scan ? scanBody : gbCreateBody(f)}
    </div>
    <div class="modal-f"><button class="btn outline" data-act="closeModal">Cancel</button><button class="btn" data-act="createSubmit" ${scan && f.loading ? 'disabled' : ''}>Create Assessment Cycle</button></div></div></div>`;
}
