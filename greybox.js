'use strict';
/* Greybox: an assessment copies a template's test cases into its own checklist. The tester marks each case, and a Fail opens a finding. */
let GB = [], gbSeq = 141;
const GB_ST = { none: { label: 'Not tested', tone: 'slate' }, pass: { label: 'Pass', tone: 'emerald' }, fail: { label: 'Fail', tone: 'red' }, na: { label: 'N/A', tone: 'amber' } };
const GB_TODAY = '08 Dec 2026';

/* The copy: every field the tester needs is taken from the library at this moment. Later library edits do not touch it. */
function gbCopy(tplIds) {
  const cases = [], seen = {};
  tplIds.map(id => TPL.find(t => t.id === id)).filter(Boolean).forEach(t => t.cases.map(tcBy).filter(Boolean).forEach(c => {
    if (seen[c.id]) return; seen[c.id] = 1;
    cases.push({ id: c.id, title: c.title, cat: c.cat, sev: c.sev, ref: c.ref, cwe: c.cwe, obj: c.obj, steps: [...c.steps], exp: c.exp, ft: c.ft, fr: c.fr, ver: c.ver, tpl: t.name, st: 'none', notes: '', by: '', on: '', finding: null });
  }));
  return cases;
}
const gbTpls = ids => ids.map(id => TPL.find(t => t.id === id)).filter(Boolean).map(t => ({ id: t.id, name: t.name, ver: t.ver }));
function gbRaise(g, c, o = {}) {
  const f = { id: 'FND-' + pad(++gbSeq, 4), title: o.title || c.ft, sev: o.sev || c.sev, caseId: c.id, status: 'Open', team: o.team || 'appdev', rec: o.rec || c.fr, desc: o.desc || c.notes, on: o.on || GB_TODAY, where: o.where || '', impact: o.impact || '' };
  g.findings.push(f); c.finding = f.id; return f;
}
function initGB() {
  const a = { id: 'ASM-2026-0027', name: 'Retail Internet Banking - Greybox', target: 'web', app: 'Retail Internet Banking (netbanking.meridianbank.example)', status: 'In Progress', dates: '20 Oct 2026 to 14 Nov 2026', copied: '20 Oct 2026', testers: 'A. Rao, N. Shah', tpls: gbTpls(['TPL-001']), cases: gbCopy(['TPL-001']), findings: [], rep: gbRep({ reviewer: 'K. Iyer', env: 'UAT (uat-netbanking.meridianbank.example)', accounts: 'Two retail customers, one maker and one checker', oos: 'Card management module. Denial-of-service testing.' }) };
  const seed = {
    'Fingerprint web server and framework': ['pass', 'Server header removed, framework version not disclosed.'], 'Account lockout and brute-force protection': ['pass', 'Locked after 5 attempts for 30 minutes. Header rotation made no difference.'],
    'Authentication bypass': ['pass', ''], 'Privilege escalation between roles': ['pass', 'Maker cannot reach checker functions.'], 'Session fixation': ['pass', 'Session ID is reissued at login.'],
    'Cross-site request forgery': ['pass', ''], 'Session timeout and logout': ['pass', 'Idle timeout 5 minutes, token invalid after logout.'], 'Reflected cross-site scripting': ['pass', ''],
    'Password reset and change flow': ['fail', 'Reset token stays valid after use and after a second token is issued. Reused it 20 minutes later to set a new password.'],
    'Insecure direct object references': ['fail', 'Changing accountId in /api/statements/download returns another customer\'s PDF statement. Confirmed with two test customers.'],
    'Transaction limit and amount tampering': ['fail', 'Six parallel transfers of INR 90,000 all succeed against a daily limit of INR 200,000.'],
    'Weak TLS configuration': ['na', 'Covered by the infrastructure VA (ASM-2026-0031), so not repeated here.']
  };
  a.cases.forEach((c, i) => { const s = seed[c.title]; if (!s) return; c.st = s[0]; c.notes = s[1]; c.by = i % 2 ? 'N. Shah' : 'A. Rao'; c.on = `${pad(22 + (i % 6), 2)} Oct 2026`; if (c.st === 'fail') gbRaise(a, c, { on: c.on }); });
  [['POST /auth/reset-password', 'Anyone who gets hold of an old reset link can take over the customer\'s account.'], ['GET /api/statements/download (accountId parameter)', 'Any logged-in customer can download other customers\' account statements.']].forEach((w, i) => { if (a.findings[i]) { a.findings[i].where = w[0]; a.findings[i].impact = w[1]; } });
  const b = { id: 'ASM-2026-0029', name: 'Mobile Banking App v6 - Greybox', target: 'mobile', app: 'Meridian Mobile v6 (Android and iOS)', status: 'Planned', dates: '14 Dec 2026 to 08 Jan 2027', copied: '01 Dec 2026', testers: 'N. Shah', tpls: gbTpls(['TPL-004']), cases: gbCopy(['TPL-004']), findings: [], rep: gbRep() };
  GB = [a, b];
}
const gbCur = () => GB.find(g => g.id === S.gb);
function gbCount(g) { const r = { pass: 0, fail: 0, na: 0, none: 0 }; g.cases.forEach(c => r[c.st]++); r.total = g.cases.length; r.tested = r.total - r.none; return r; }
const gbRows = () => GB.map(g => { const c = gbCount(g); return { id: g.id, name: g.name, type: 'Greybox', status: g.status, dates: g.dates, gb: true, f: g.findings.length, open: g.findings.filter(f => f.status === 'Open').length, sync: `${c.tested} of ${c.total} cases tested` }; });
const gbCanEdit = () => S.role === 'infosec';

/* ---------- workbench ---------- */
function vGbench() {
  const g = gbCur(), c = gbCount(g), t = TGT[g.target];
  S.grep = g.rep; S.gfind = g.findings;
  const tabs = [['checklist', 'Checklist', 'list-checks', c.total], ['findings', 'Findings', 'shield-alert', g.findings.length], ['report', 'Report', 'file-text'], ['details', 'Details', 'info']];
  const tab = tabs.some(x => x[0] === S.gtab) ? S.gtab : 'checklist';
  const kpi = (l, v, i, tone) => `<div class="card kpi ${tone ? 't-' + tone : ''}"><div><div class="l">${l}</div><div class="v">${v}</div></div>${ic(i)}</div>`;
  return `<div class="crumb"><button data-act="nav" data-v="assessments">${ic('arrow-left')}Assessments</button><span>/</span><span class="mono strongt">${g.id}</span></div>
  <div class="stack" style="gap:16px">
  <div class="wh"><div class="tile">${ic('list-checks')}</div>
    <div class="grow stack" style="gap:3px;justify-content:center"><div class="row"><h1>${esc(g.name)}</h1>${bdg('Greybox', TYPE_TONE.Greybox)}${bdg(t.label, t.tone, { icon: t.icon })}${bdg('Checklist from template', '', { icon: 'layout-template' })}${tag('new')}</div>
      <p class="mut"><span class="mono">${g.id}</span> &middot; ${esc(g.app)} &middot; ${g.tpls.map(x => `${esc(x.name)} v${x.ver}`).join(', ')}, copied ${g.copied}</p></div></div>
  ${gbCanEdit() ? '' : `<div class="banner t-blue">${ic('users')}<div class="grow"><b>Viewing as a team.</b> The checklist is filled in by the testers. Switch to Infosec / CISO in the strip below to record results.</div></div>`}
  <div class="kpis">
    ${kpi('Coverage', `${c.tested} / ${c.total} &middot; ${pct(c.tested, c.total)}%`, 'gauge', 'blue')}
    ${kpi('Pass', c.pass, 'circle-check', 'emerald')}${kpi('Fail', c.fail, 'circle-x', c.fail ? 'red' : '')}${kpi('N/A', c.na, 'circle-slash', c.na ? 'amber' : '')}
    ${kpi('Not tested', c.none, 'circle-dashed', '')}${kpi('Open findings', g.findings.filter(f => f.status === 'Open').length, 'shield-alert', g.findings.length ? 'orange' : '')}
  </div>
  <div><div class="tabs" role="tablist">${tabs.map(([id, l, i, n]) => `<button class="tab ${tab === id ? 'on' : ''}" role="tab" data-act="gbTab" data-v="${id}">${ic(i)}${l}${n ? `<span class="cnt">${n}</span>` : ''}</button>`).join('')}</div></div>
  ${{ checklist: gbChecklist, findings: gbFindings, report: gbReport, details: gbDetails }[tab](g)}</div>`;
}

function gbChecklist(g) {
  const c = gbCount(g), q = (S.gq || '').trim().toLowerCase(), cat = S.gcat || 'all', st = S.gst || 'all', cats = [...new Set(g.cases.map(x => x.cat))];
  const list = g.cases.filter(x => (cat === 'all' || x.cat === cat) && (st === 'all' || x.st === st) && (!q || (x.title + ' ' + x.id + ' ' + x.ref).toLowerCase().includes(q)));
  const opt = (v, l, cv) => `<option value="${esc(v)}" ${cv === v ? 'selected' : ''}>${esc(l)}</option>`;
  const seg = k => c[k] ? `<span class="t-${GB_ST[k].tone}" style="width:${c[k] / c.total * 100}%"></span>` : '';
  const btn = (x, k) => `<button class="rb t-${GB_ST[k].tone} ${x.st === k ? 'on' : ''}" data-act="gbSet" data-v="${x.id}" data-k="${k}" ${gbCanEdit() ? '' : 'disabled'} aria-pressed="${x.st === k}">${GB_ST[k].label}</button>`;
  const shown = cats.filter(k => list.some(x => x.cat === k));
  return `<div class="card">
  <div class="card-h"><div><div class="card-t">Test case checklist ${tag('new')}</div><p class="mut">Copied from the template when the assessment started. Mark each case; a Fail asks for a finding. Showing ${list.length} of ${c.total}.</p></div>
    <div style="min-width:220px"><div class="bar tall"><span class="t-emerald" style="width:${c.pass / c.total * 100}%"></span>${seg('fail')}${seg('na')}</div><div class="mut tn" style="margin-top:3px;text-align:right">${c.tested} of ${c.total} tested</div></div></div>
  <div class="strip"><div class="searchw">${ic('search')}<input id="gq" class="in search" placeholder="Search by title, ID or reference..." value="${esc(S.gq || '')}" data-bind="gq" data-live></div>
    <select id="gcat" class="in" style="width:200px" data-bind="gcat" data-rerender aria-label="Category">${opt('all', 'All categories', cat)}${cats.map(k => opt(k, k, cat)).join('')}</select>
    <select id="gst" class="in" style="width:160px" data-bind="gst" data-rerender aria-label="Result">${opt('all', 'Any result', st)}${Object.entries(GB_ST).map(([k, v]) => opt(k, v.label, st)).join('')}</select></div>
  <div class="tw"><table><thead><tr><th>ID</th><th>Test case</th><th>Default severity</th><th>Result</th><th>Finding</th><th>Tested by</th></tr></thead><tbody>
  ${shown.length ? shown.map(k => { const rows = list.filter(x => x.cat === k), all = g.cases.filter(x => x.cat === k);
    return `<tr class="grp"><td colspan="6">${esc(k)} <span class="mut">&middot; ${all.filter(x => x.st !== 'none').length} of ${all.length} tested</span></td></tr>` + rows.map(x => `<tr class="click" data-act="gbOpenCase" data-v="${x.id}">
      <td class="mono">${x.id}</td><td><div class="ttl">${esc(x.title)}</div><div class="row" style="gap:6px;margin-top:2px"><span class="mono mut">${esc(x.ref)}</span>${x.notes ? `<span class="mut">${ic('message-square')}</span>` : ''}</div></td>
      <td>${sevB(x.sev)}</td><td><span class="rbs">${btn(x, 'pass')}${btn(x, 'fail')}${btn(x, 'na')}</span></td>
      <td>${x.finding ? `<span class="mono strongt">${x.finding}</span>` : x.st === 'fail' ? bdg('Finding needed', 'red', { flat: true }) : `<span class="mut">&mdash;</span>`}</td>
      <td class="mut" style="white-space:nowrap">${x.by ? `${esc(x.by)} &middot; ${x.on}` : '&mdash;'}</td></tr>`).join(''); }).join('') : `<tr><td colspan="6" class="empty">No test cases match these filters.</td></tr>`}
  </tbody></table></div></div>`;
}

function gbFindings(g) {
  return `<div class="stack"><div class="card"><div class="card-h"><div><div class="card-t">Findings from failed test cases ${tag('changed')}</div><p class="mut">Each one starts with the wording stored on its test case. From here it follows the existing remediation and approval flow, which is unchanged.</p></div></div>
  <div class="tw"><table><thead><tr><th>ID</th><th>Title</th><th>Severity</th><th>From test case</th><th>Status</th><th>Assigned to</th><th>Raised</th></tr></thead><tbody>
  ${g.findings.length ? g.findings.map(f => { const c = g.cases.find(x => x.id === f.caseId); return `<tr class="click" data-act="gbOpenCase" data-v="${f.caseId}"><td class="mono">${f.id}</td><td><div class="ttl">${esc(f.title)}</div></td><td>${sevB(f.sev)}</td><td><span class="mono">${f.caseId}</span> <span class="mut">${esc(c ? c.cat : '')}</span></td><td>${bdg(f.status, 'red', { flat: true, dot: true })}</td><td>${TEAMS[f.team]}</td><td class="mut">${f.on}</td></tr>`; }).join('') : `<tr><td colspan="7" class="empty">No findings yet. Mark a test case as Fail to raise one.</td></tr>`}
  </tbody></table></div></div></div>`;
}

function gbDetails(g) {
  const P = (dt, dd) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`;
  return `<div class="card"><div class="card-h"><div class="card-t">Assessment Information</div></div>
    <div class="sec-l">Assessment details</div>
    <dl class="pg">${P('Assessment ID', g.id)}${P('Assessment type', TYPE_LONG.Greybox)}${P('Target', TGT[g.target].label)}${P('Application in scope', esc(g.app))}${P('Dates', g.dates)}${P('Testers', esc(g.testers))}</dl>
    <div class="sec-l">Checklist ${tag('new')}</div>
    <dl class="pg">${P('Template used', g.tpls.map(x => `${esc(x.name)} v${x.ver}`).join(', '))}${P('Copied on', g.copied)}${P('Test cases copied', g.cases.length)}${P('If the template changes later', 'This checklist does not change. It keeps the version it was copied from')}${P('A failed test case', 'Raises a finding, prefilled from the test case')}${P('Findings', 'Follow the existing remediation and approval flow')}</dl></div>`;
}

/* ---------- test case dialog ---------- */
function mGbCase() {
  const g = gbCur(), c = g.cases.find(x => x.id === S.gcase), fm = S.gbform, f = c.finding ? g.findings.find(x => x.id === c.finding) : null, ed = gbCanEdit();
  const opt = (v, l, cv) => `<option value="${v}" ${cv === v ? 'selected' : ''}>${l}</option>`;
  const finding = c.st !== 'fail' && !f ? '' : f
    ? `<div class="fsec"><h3>${ic('shield-alert')}Finding raised</h3><div class="inset stack" style="gap:6px"><div class="row"><span class="mono strongt">${f.id}</span>${sevB(f.sev)}${bdg(f.status, 'red', { flat: true, dot: true })}<span class="mut">assigned to ${TEAMS[f.team]} &middot; raised ${f.on}</span></div><p class="strongt" style="font-size:13px">${esc(f.title)}</p><p>${esc(f.desc)}</p><p class="mut">Recommendation: ${esc(f.rec)}</p></div>
        <p class="mut">The finding now follows the existing remediation and approval flow. ${c.st !== 'fail' ? 'The test case result was changed after the finding was raised; the finding stays open until it is closed through remediation.' : ''}</p></div>`
    : `<div class="fsec"><h3>${ic('shield-alert')}Raise the finding ${tag('new')}</h3><p class="mut">Prefilled from the test case. Adjust the wording to what was actually observed.</p>
        <div class="field"><label for="gf-title">Finding title<span class="req">*</span></label><input id="gf-title" class="in" value="${esc(fm.ft)}" data-bind="gbform.ft" ${ed ? '' : 'disabled'}>${fm.err ? `<span style="color:var(--destructive)">${fm.err}</span>` : ''}</div>
        <div class="fgrid"><div class="field"><label for="gf-sev">Severity</label><select id="gf-sev" class="in" data-bind="gbform.fsev" ${ed ? '' : 'disabled'}>${SEVS.map(s => opt(s, s, fm.fsev)).join('')}</select></div>
          <div class="field"><label for="gf-team">Assign to</label><select id="gf-team" class="in" data-bind="gbform.fteam" ${ed ? '' : 'disabled'}>${Object.entries(TEAMS).map(([k, v]) => opt(k, v, fm.fteam)).join('')}</select></div></div>
        <div class="field"><label for="gf-where">Affected URL, screen or component</label><input id="gf-where" class="in" placeholder="e.g. POST /api/transfer" value="${esc(fm.fwhere)}" data-bind="gbform.fwhere" ${ed ? '' : 'disabled'}></div>
        <div class="field"><label for="gf-impact">Impact</label><input id="gf-impact" class="in" placeholder="What an attacker could do with this" value="${esc(fm.fimpact)}" data-bind="gbform.fimpact" ${ed ? '' : 'disabled'}></div>
        <div class="field"><label for="gf-desc">What was observed</label><textarea id="gf-desc" class="in" data-bind="gbform.fdesc" ${ed ? '' : 'disabled'}>${esc(fm.fdesc)}</textarea></div>
        <div class="field"><label for="gf-rec">Recommendation</label><textarea id="gf-rec" class="in" data-bind="gbform.frec" ${ed ? '' : 'disabled'}>${esc(fm.frec)}</textarea></div>
        <div><button class="btn" data-act="gbRaiseFinding" ${ed ? '' : 'disabled'}>${ic('plus')}Create finding</button></div></div>`;
  return `<div class="ov" data-act="closeModal" data-self><div class="modal" style="max-width:880px" role="dialog" aria-modal="true" aria-label="Test case">
    <div class="modal-h"><div class="grow stack" style="gap:6px"><div class="row">${bdg(GB_ST[c.st].label, GB_ST[c.st].tone, { flat: true, dot: true })}${sevB(c.sev)}${bdg(esc(c.cat))}<span class="mono mut">${c.id} &middot; ${esc(c.ref)}</span></div><h2>${esc(c.title)}</h2>
      <p class="mut">${esc(g.name)} &middot; copied from "${esc(c.tpl)}", test case v${c.ver}</p></div><button class="xbtn" data-act="closeModal" aria-label="Close">&#10005;</button></div>
    <div class="modal-b">
      <div class="fsec"><h3>How to test</h3>
        <div class="inset"><p class="flabel">Objective</p><p style="margin-top:3px;font-size:13px">${esc(c.obj)}</p></div>
        <div class="inset"><p class="flabel">Steps</p><ol style="margin:4px 0 0;padding-left:18px;font-size:13px">${c.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
        <div class="inset"><p class="flabel">Expected result (what a pass looks like)</p><p style="margin-top:3px;font-size:13px">${esc(c.exp)}</p></div></div>
      <div class="fsec"><h3>Result</h3>
        <div class="row"><span class="rbs">${Object.keys(GB_ST).map(k => `<button class="rb big t-${GB_ST[k].tone} ${c.st === k ? 'on' : ''}" data-act="gbSet" data-v="${c.id}" data-k="${k}" data-keep="1" ${ed ? '' : 'disabled'} aria-pressed="${c.st === k}">${GB_ST[k].label}</button>`).join('')}</span><span class="mut">${c.by ? `Recorded by ${esc(c.by)} on ${c.on}` : 'Not recorded yet'}</span></div>
        <div class="field"><label for="gc-notes">Tester notes${c.st === 'na' ? ' (say why it does not apply)' : ''}</label><textarea id="gc-notes" class="in" placeholder="What you did and what you saw" data-bind="gbform.notes" ${ed ? '' : 'disabled'}>${esc(fm.notes)}</textarea></div>
        <div class="row"><button class="btn outline sm" data-act="gbEvidence" ${ed ? '' : 'disabled'}>${ic('paperclip')}Add evidence</button><span class="mut">Screenshots and request/response captures attach to the test case and carry over to its finding.</span></div></div>
      ${finding}
    </div>
    <div class="modal-f"><button class="btn outline" data-act="closeModal">Close</button><button class="btn" data-act="gbSave" ${ed ? '' : 'disabled'}>${ic('check')}Save</button></div></div></div>`;
}

/* ---------- create form: the Greybox part ---------- */
function gbCreateBody(f) {
  const opt = (v, l, cv) => `<option value="${v}" ${cv === v ? 'selected' : ''}>${l}</option>`;
  const tpls = TPL.filter(t => t.target === f.target), picked = tpls.filter(t => f.tpls[t.id]), n = new Set(picked.flatMap(t => t.cases)).size;
  return `<div class="fsec"><h3>${ic('layout-template')}Target and checklist ${tag('new')}</h3>
      <div class="fgrid"><div class="field"><label for="g-target">Target<span class="req">*</span></label><select id="g-target" class="in" data-bind="form.target" data-rerender>${Object.entries(TGT).map(([k, t]) => opt(k, t.label, f.target)).join('')}</select></div>
        <div class="field"><label for="g-app">Application in scope<span class="req">*</span></label><input id="g-app" class="in" placeholder="e.g. Corporate Internet Banking" value="${esc(f.gbApp)}" data-bind="form.gbApp"></div></div>
      <div class="field"><span class="flabel">Template to copy<span class="req">*</span> <span class="mut">(from the Test Cases library, ${TGT[f.target].label} only)</span></span>
        ${tpls.length ? `<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">${tpls.map(t => `<button type="button" class="pick ${f.tpls[t.id] ? 'on' : ''}" data-act="pick" data-k="tpls" data-v="${t.id}"><span><b>${esc(t.name)}</b><span class="mut">${t.cases.length} test cases &middot; v${t.ver}</span></span>${f.tpls[t.id] ? ic('check') : ''}</button>`).join('')}</div>` : `<div class="banner t-amber">${ic('triangle-alert')}<div class="grow">No ${TGT[f.target].label} template exists yet. Create one under Test Cases, then come back.</div></div>`}</div>
      <p class="mut">${n ? `<b class="strongt">${n} test cases</b> will be copied into this assessment as its checklist.` : 'Pick at least one template.'} The copy is fixed: later edits to the library or the template do not change a test in progress.</p></div>
    <div class="fsec"><h3>Schedule</h3><div class="fgrid"><div class="field"><label for="c-start">Start date<span class="req">*</span></label><input id="c-start" class="in" type="date" value="2026-12-14"></div><div class="field"><label for="c-end">End date<span class="req">*</span></label><input id="c-end" class="in" type="date" value="2027-01-08"></div>
      <div class="field"><label for="g-testers">Testers</label><input id="g-testers" class="in" placeholder="Names of the internal testers" value="${esc(f.gbTesters)}" data-bind="form.gbTesters"></div></div>
      <p class="mut">Findings are raised by the testers from failed test cases, then follow the existing remediation and approval flow.</p></div>`;
}
function gbCreateSubmit(f) {
  const ids = TPL.filter(t => t.target === f.target && f.tpls[t.id]).map(t => t.id);
  if (!f.name.trim()) { f.err = 'Give the assessment a name.'; return; }
  if (!ids.length) { f.err = 'Pick a template to copy in the checklist section.'; return; }
  const g = { id: 'ASM-2026-00' + (++S.seq), name: f.name.trim(), target: f.target, app: f.gbApp.trim() || 'Not specified', status: 'Planned', dates: '14 Dec 2026 to 08 Jan 2027', copied: GB_TODAY, testers: f.gbTesters.trim() || 'Not assigned', tpls: gbTpls(ids), cases: gbCopy(ids), findings: [], rep: gbRep() };
  GB.unshift(g); S.modal = null; toast(`Assessment created with ${g.cases.length} test cases copied from ${g.tpls.map(t => t.name).join(' and ')}.`);
}

const GBA = {
  openGb(d) { S.gb = d.v; S.view = 'gbench'; S.gtab = 'checklist'; S.gq = ''; S.gcat = S.gst = 'all'; window.scrollTo(0, 0); },
  gbTab(d) { S.gtab = d.v; },
  gbOpenCase(d) { const c = gbCur().cases.find(x => x.id === d.v); S.gcase = c.id; S.gbform = { notes: c.notes, ft: c.ft, fsev: c.sev, fteam: 'appdev', fdesc: c.notes, frec: c.fr, fwhere: '', fimpact: '', err: '' }; S.modal = 'gbCase'; },
  gbSet(d) {
    if (!gbCanEdit()) return toast('Only the testers record results. Switch to Infosec / CISO in the strip below.');
    const g = gbCur(), c = g.cases.find(x => x.id === d.v), was = c.st;
    if (S.modal === 'gbCase' && S.gbform) c.notes = S.gbform.notes;
    c.st = was === d.k && d.k !== 'none' ? 'none' : d.k;
    c.by = c.st === 'none' ? '' : 'You (tester)'; c.on = c.st === 'none' ? '' : GB_TODAY;
    if (g.status === 'Planned' && c.st !== 'none') g.status = 'In Progress';
    if (c.st === 'fail' && !c.finding) { if (!d.keep) GBA.gbOpenCase({ v: c.id }); if (S.gbform && !S.gbform.fdesc) S.gbform.fdesc = c.notes; toast('Marked as Fail. Add what you observed and create the finding.'); }
    else if (was === 'fail' && c.finding && c.st !== 'fail') toast(`${c.finding} stays open. A finding is closed through remediation, not by changing the result.`);
  },
  gbSave() { const c = gbCur().cases.find(x => x.id === S.gcase); c.notes = S.gbform.notes; S.modal = null; toast(c.st === 'fail' && !c.finding ? 'Saved. This failed case still needs a finding.' : 'Saved.'); },
  gbRaiseFinding() {
    const g = gbCur(), c = g.cases.find(x => x.id === S.gcase), fm = S.gbform;
    if (!fm.ft.trim()) { fm.err = 'Give the finding a title.'; return; }
    c.notes = fm.notes;
    const f = gbRaise(g, c, { title: fm.ft.trim(), sev: fm.fsev, team: fm.fteam, desc: fm.fdesc || fm.notes, rec: fm.frec, where: fm.fwhere, impact: fm.fimpact });
    toast(`${f.id} created and assigned to ${TEAMS[f.team]}.`);
  },
  gbEvidence() { toast('File upload is not wired in this prototype. Evidence would attach here and carry over to the finding.'); }
};
