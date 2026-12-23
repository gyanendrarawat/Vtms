'use strict';
/* Greybox test case library: cases, templates and categories. Kept apart from the VA/CA story so "Restart story" does not wipe edits. */
const TGT = {
  web: { label: 'Web', icon: 'globe', tone: 'blue', pre: 'WEB' },
  api: { label: 'API', icon: 'braces', tone: 'purple', pre: 'API' },
  mobile: { label: 'Mobile', icon: 'smartphone', tone: 'emerald', pre: 'MOB' },
  thick: { label: 'Thick client', icon: 'monitor', tone: 'orange', pre: 'THK' }
};
const TC_STATUS = { Active: 'emerald', Draft: 'amber', Retired: 'slate' };
let TC, TPL, CATS, L, tcSeq = {};

function initLib() {
  CATS = {
    web: ['Information gathering', 'Authentication', 'Authorization', 'Session management', 'Input validation', 'Business logic', 'Cryptography', 'Client side'],
    api: ['Authorization', 'Authentication', 'Data exposure', 'Rate limiting', 'Configuration', 'Injection'],
    mobile: ['Data storage', 'Cryptography', 'Authentication', 'Network', 'Platform interaction', 'Resilience'],
    thick: ['Binary analysis', 'Local storage', 'Network', 'Authorization', 'Memory', 'Configuration']
  };
  const raw = [
    ['web', 'Information gathering', 'Fingerprint web server and framework', 'Low', 'WSTG-INFO-02', 'CWE-200'],
    ['web', 'Authentication', 'Account lockout and brute-force protection', 'High', 'WSTG-ATHN-03', 'CWE-307', { obj: 'Check that repeated failed logins lock or slow down the account, and that the lockout cannot be bypassed.', steps: ['Submit 10 wrong passwords for a test user from one IP.', 'Repeat while rotating the X-Forwarded-For header and the session cookie.', 'Try the correct password and note whether the account is locked and for how long.'], exp: 'The account locks or is throttled after the configured number of attempts, whatever headers are sent.', ft: 'No account lockout on the login page', fr: 'Lock or progressively delay the account after 5 failed attempts and alert the user.' }],
    ['web', 'Authentication', 'Authentication bypass', 'Critical', 'WSTG-ATHN-04', 'CWE-287'],
    ['web', 'Authentication', 'Password reset and change flow', 'High', 'WSTG-ATHN-09', 'CWE-640', { obj: 'Check that reset tokens are single-use, short-lived and bound to the account.', steps: ['Request a password reset and capture the token.', 'Use the token twice, and after requesting a second token.', 'Swap the user identifier in the reset request.'], exp: 'Tokens expire, work once, and cannot be used for another account.', ft: 'Password reset token can be reused', fr: 'Invalidate the token on first use and when a new one is issued.' }],
    ['web', 'Authorization', 'Insecure direct object references', 'High', 'WSTG-ATHZ-04', 'CWE-639', { obj: 'Check that one customer cannot read or change another customer\'s records by changing an identifier.', steps: ['Log in as customer A and capture requests that carry an account or statement ID.', 'Replay them with customer B\'s identifiers.', 'Repeat for download, update and delete actions.'], exp: 'Every request for another customer\'s object is refused by the server.', ft: 'Account statements of other customers can be downloaded', fr: 'Enforce ownership checks on the server for every object reference.' }],
    ['web', 'Authorization', 'Privilege escalation between roles', 'Critical', 'WSTG-ATHZ-03', 'CWE-269'],
    ['web', 'Session management', 'Session fixation', 'High', 'WSTG-SESS-03', 'CWE-384'],
    ['web', 'Session management', 'Cross-site request forgery', 'Medium', 'WSTG-SESS-05', 'CWE-352'],
    ['web', 'Session management', 'Session timeout and logout', 'Medium', 'WSTG-SESS-07', 'CWE-613'],
    ['web', 'Input validation', 'Reflected cross-site scripting', 'Medium', 'WSTG-INPV-01', 'CWE-79'],
    ['web', 'Input validation', 'Stored cross-site scripting', 'High', 'WSTG-INPV-02', 'CWE-79'],
    ['web', 'Input validation', 'SQL injection', 'Critical', 'WSTG-INPV-05', 'CWE-89'],
    ['web', 'Business logic', 'Transaction limit and amount tampering', 'Critical', 'WSTG-BUSL-01', 'CWE-840', { obj: 'Check that transfer limits and amounts are enforced on the server and cannot be changed in transit.', steps: ['Start a fund transfer below the daily limit and intercept the request.', 'Change the amount, currency and beneficiary fields, including negative and very large values.', 'Split one transfer into several parallel requests.'], exp: 'The server rejects tampered values and applies the limit across parallel requests.', ft: 'Daily transfer limit can be bypassed', fr: 'Validate amount and cumulative limits on the server inside one transaction.' }],
    ['web', 'Business logic', 'OTP bypass on fund transfer', 'Critical', 'WSTG-BUSL-06', 'CWE-841'],
    ['web', 'Cryptography', 'Weak TLS configuration', 'Medium', 'WSTG-CRYP-01', 'CWE-326'],
    ['web', 'Client side', 'Clickjacking', 'Low', 'WSTG-CLNT-09', 'CWE-1021'],
    ['web', 'Input validation', 'Server-side template injection', 'High', 'WSTG-INPV-18', 'CWE-1336', { status: 'Draft' }],
    ['api', 'Authorization', 'Broken object level authorization', 'Critical', 'API1:2023', 'CWE-639'],
    ['api', 'Authentication', 'Broken authentication and token handling', 'Critical', 'API2:2023', 'CWE-287'],
    ['api', 'Data exposure', 'Mass assignment and excessive data exposure', 'High', 'API3:2023', 'CWE-915'],
    ['api', 'Rate limiting', 'Unrestricted resource consumption', 'Medium', 'API4:2023', 'CWE-770'],
    ['api', 'Authorization', 'Broken function level authorization', 'Critical', 'API5:2023', 'CWE-285'],
    ['api', 'Rate limiting', 'Unrestricted access to sensitive business flows', 'High', 'API6:2023', 'CWE-799'],
    ['api', 'Injection', 'Server-side request forgery', 'High', 'API7:2023', 'CWE-918'],
    ['api', 'Configuration', 'CORS, verbose errors and security headers', 'Medium', 'API8:2023', 'CWE-16'],
    ['api', 'Configuration', 'Old or undocumented API versions exposed', 'Medium', 'API9:2023', 'CWE-1059'],
    ['mobile', 'Data storage', 'Sensitive data in local storage', 'High', 'MASVS-STORAGE-1', 'CWE-312'],
    ['mobile', 'Data storage', 'Sensitive data in logs and backups', 'Medium', 'MASVS-STORAGE-2', 'CWE-532'],
    ['mobile', 'Cryptography', 'Hardcoded keys and weak algorithms', 'High', 'MASVS-CRYPTO-1', 'CWE-321'],
    ['mobile', 'Authentication', 'Biometric and local authentication bypass', 'High', 'MASVS-AUTH-2', 'CWE-287'],
    ['mobile', 'Network', 'Certificate pinning', 'Medium', 'MASVS-NETWORK-2', 'CWE-295'],
    ['mobile', 'Platform interaction', 'Exported components and deep links', 'High', 'MASVS-PLATFORM-1', 'CWE-926'],
    ['mobile', 'Resilience', 'Root and jailbreak detection', 'Low', 'MASVS-RESILIENCE-1', 'CWE-919'],
    ['mobile', 'Resilience', 'Tamper and repackaging protection', 'Medium', 'MASVS-RESILIENCE-2', 'CWE-693'],
    ['thick', 'Binary analysis', 'Hardcoded credentials in binaries and config', 'Critical', 'CWE-798', 'CWE-798'],
    ['thick', 'Binary analysis', 'Unsigned or unprotected binaries', 'Low', 'CWE-347', 'CWE-347'],
    ['thick', 'Local storage', 'Sensitive data in local files and registry', 'High', 'CWE-312', 'CWE-312'],
    ['thick', 'Network', 'Unencrypted client to server traffic', 'High', 'CWE-319', 'CWE-319'],
    ['thick', 'Authorization', 'Authorization enforced only in the client', 'Critical', 'CWE-602', 'CWE-602'],
    ['thick', 'Memory', 'Sensitive data in process memory', 'Medium', 'CWE-316', 'CWE-316'],
    ['thick', 'Configuration', 'DLL search-order hijacking', 'High', 'CWE-427', 'CWE-427'],
    ['thick', 'Configuration', 'Weak permissions on the install directory', 'Medium', 'CWE-732', 'CWE-732'],
    ['thick', 'Network', 'Citrix published-app breakout', 'High', 'CWE-284', 'CWE-284', { status: 'Retired' }]
  ];
  TC = raw.map(([target, cat, title, sev, ref, cwe, o = {}]) => {
    tcSeq[target] = (tcSeq[target] || 0) + 1;
    return {
      id: `TC-${TGT[target].pre}-${pad(tcSeq[target], 3)}`, target, cat, title, sev, ref, cwe, status: o.status || 'Active', ver: 1 + (tcSeq[target] % 3), edited: '12 Nov 2026',
      obj: o.obj || `Check whether the application is exposed to ${title.toLowerCase()}.`,
      steps: o.steps || ['Identify the screens, requests or components where this applies.', 'Run the test using an intercepting proxy or the relevant tool, as a low-privilege user and as an admin.', 'Record the request, response and a screenshot as evidence.'],
      exp: o.exp || 'The application behaves securely and no weakness is observed.',
      ft: o.ft || title, fr: o.fr || 'Fix the weakness in line with the referenced guidance and retest.'
    };
  });
  const ids = (t, skip = []) => TC.filter(c => c.target === t && c.status === 'Active' && !skip.includes(c.title)).map(c => c.id);
  TPL = [
    { id: 'TPL-001', name: 'Internet banking \u2013 Full', target: 'web', desc: 'Every active web test case, including the bank-specific business logic checks.', cases: ids('web'), used: 3, ver: 4 },
    { id: 'TPL-002', name: 'Web application \u2013 Standard', target: 'web', desc: 'Baseline for internal web apps without payment flows.', cases: ids('web', ['Transaction limit and amount tampering', 'OTP bypass on fund transfer', 'Fingerprint web server and framework', 'Clickjacking']), used: 9, ver: 7 },
    { id: 'TPL-003', name: 'REST API \u2013 Standard', target: 'api', desc: 'OWASP API Security Top 10 coverage.', cases: ids('api'), used: 6, ver: 3 },
    { id: 'TPL-004', name: 'Mobile app \u2013 Full', target: 'mobile', desc: 'Android and iOS apps, aligned to MASVS.', cases: ids('mobile'), used: 4, ver: 2 },
    { id: 'TPL-005', name: 'Thick client \u2013 Standard', target: 'thick', desc: 'Windows desktop clients such as teller and treasury applications.', cases: ids('thick'), used: 2, ver: 1 }
  ];
  L = { tab: 'cases', target: 'all', cat: 'all', status: 'all', q: '', sel: {} };
}
const tplsOf = id => TPL.filter(t => t.cases.includes(id));
const tcBy = id => TC.find(c => c.id === id);
const tgtB = t => bdg(TGT[t].label, TGT[t].tone, { icon: TGT[t].icon });
function tcFiltered() {
  const q = L.q.trim().toLowerCase();
  return TC.filter(c => (L.target === 'all' || c.target === L.target) && (L.cat === 'all' || c.cat === L.cat) && (L.status === 'all' ? c.status !== 'Retired' : c.status === L.status) && (!q || (c.title + ' ' + c.id + ' ' + c.ref + ' ' + c.cwe).toLowerCase().includes(q)));
}

/* ---------- page ---------- */
function vTestCases() {
  const act = TC.filter(c => c.status === 'Active');
  const stat = (l, v, i, tone, sub) => `<div class="card stat ${tone ? 't-' + tone : ''}"><div class="l">${l}${ic(i)}</div><div class="v">${v}</div>${sub ? `<p class="mut">${sub}</p>` : ''}</div>`;
  const tabs = [['cases', 'Test cases', 'list-checks', TC.filter(c => c.status !== 'Retired').length], ['templates', 'Templates', 'layout-template', TPL.length], ['categories', 'Categories', 'folder-tree']];
  return `<div class="narrow">
  <div class="ph"><div><div class="row"><h1>Test Case Library</h1>${tag('new')}</div><p>Predefined greybox test cases for web, API, mobile and thick client. Group them into templates that an assessment starts from.</p></div>
    <div class="row"><button class="btn outline" data-act="tplNew">${ic('layout-template')}New template</button><button class="btn" data-act="tcNew">${ic('plus')}New test case</button></div></div>
  <div class="stats">
    ${stat('Active test cases', act.length, 'list-checks', 'emerald', `${TC.filter(c => c.status === 'Draft').length} draft \u00b7 ${TC.filter(c => c.status === 'Retired').length} retired`)}
    ${Object.entries(TGT).map(([k, t]) => stat(t.label, act.filter(c => c.target === k).length, t.icon, t.tone, `${CATS[k].length} categories`)).join('')}
    ${stat('Templates', TPL.length, 'layout-template', '', `Used by ${TPL.reduce((a, t) => a + t.used, 0)} assessments`)}
  </div>
  <div style="margin-bottom:14px"><div class="tabs" role="tablist">${tabs.map(([id, l, i, c]) => `<button class="tab ${L.tab === id ? 'on' : ''}" role="tab" data-act="tcTab" data-v="${id}">${ic(i)}${l}${c != null ? `<span class="cnt">${c}</span>` : ''}</button>`).join('')}</div></div>
  ${{ cases: tcCases, templates: tcTemplates, categories: tcCategories }[L.tab]()}</div>`;
}

function tcCases() {
  const list = tcFiltered(), selIds = Object.keys(L.sel).filter(id => L.sel[id]), allSel = list.length && list.every(c => L.sel[c.id]);
  const cnt = t => TC.filter(c => c.status !== 'Retired' && (t === 'all' || c.target === t)).length;
  const side = `<div class="card side"><div class="sec-l">Target</div>
    <button class="sbtn ${L.target === 'all' ? 'on' : ''}" data-act="tcTarget" data-v="all">${ic('layers')}All targets<i>${cnt('all')}</i></button>
    ${Object.entries(TGT).map(([k, t]) => `<button class="sbtn ${L.target === k ? 'on' : ''}" data-act="tcTarget" data-v="${k}">${ic(t.icon)}${t.label}<i>${cnt(k)}</i></button>`).join('')}
    <div class="sec-l">Category</div>
    ${L.target === 'all' ? `<p class="mut" style="padding:10px 14px">Pick a target to filter by category.</p>` : `<button class="sbtn ${L.cat === 'all' ? 'on' : ''}" data-act="tcCat" data-v="all">All categories</button>${CATS[L.target].map(c => `<button class="sbtn ${L.cat === c ? 'on' : ''}" data-act="tcCat" data-v="${esc(c)}">${esc(c)}<i>${TC.filter(x => x.target === L.target && x.cat === c && x.status !== 'Retired').length}</i></button>`).join('')}`}</div>`;
  const opt = (v, l) => `<option value="${v}" ${L.status === v ? 'selected' : ''}>${l}</option>`;
  const table = `<div class="card"><div class="card-h"><div><div class="card-t">Test cases</div><p class="mut">Showing ${list.length} of ${TC.length}. Click a row to edit it.</p></div></div>
    <div class="strip"><div class="searchw">${ic('search')}<input id="tcq" class="in search" placeholder="Search by title, ID, reference or CWE\u2026" value="${esc(L.q)}" data-bind="L.q" data-live></div>
      <select id="tcst" class="in" style="width:170px" data-bind="L.status" data-rerender aria-label="Status">${opt('all', 'Active and draft')}${opt('Active', 'Active only')}${opt('Draft', 'Draft only')}${opt('Retired', 'Retired')}</select></div>
    ${selIds.length ? `<div class="strip"><div class="actionbar grow"><b class="strongt">${selIds.length} selected</b><span class="grow"></span><button class="btn sm" data-act="tcAddToTplOpen">${ic('layout-template')}Add to template\u2026</button><button class="btn outline sm" data-act="tcBulkRetire">${ic('archive')}Retire</button><button class="btn ghost sm" data-act="tcClear">Clear</button></div></div>` : ''}
    <div class="tw"><table><thead><tr><th style="width:30px"><input type="checkbox" class="cb" aria-label="Select all shown" ${allSel ? 'checked' : ''} data-act="tcSelAll"></th><th>ID</th><th>Test case</th><th>Target</th><th>Category</th><th>Default severity</th><th>Templates</th><th>Status</th><th></th></tr></thead><tbody>
    ${list.length ? list.map(c => { const ts = tplsOf(c.id); return `<tr class="click" data-act="tcEdit" data-v="${c.id}">
      <td><input type="checkbox" class="cb" aria-label="Select ${c.id}" ${L.sel[c.id] ? 'checked' : ''} data-act="tcSel" data-v="${c.id}"></td>
      <td class="mono">${c.id}</td><td><div class="ttl">${esc(c.title)}</div><div class="mono mut" style="margin-top:2px">${esc(c.ref)}${c.cwe && c.cwe !== c.ref ? ' \u00b7 ' + esc(c.cwe) : ''} \u00b7 v${c.ver}</div></td>
      <td>${tgtB(c.target)}</td><td>${esc(c.cat)}</td><td>${sevB(c.sev)}</td>
      <td>${ts.length ? `<span title="${esc(ts.map(t => t.name).join(', '))}">${ts.length} template${ts.length > 1 ? 's' : ''}</span>` : `<span class="mut">None</span>`}</td>
      <td>${bdg(c.status, TC_STATUS[c.status], { flat: true, dot: true })}</td>
      <td style="white-space:nowrap"><button class="btn ghost sm icon" data-act="tcDup" data-v="${c.id}" aria-label="Duplicate ${c.id}" title="Duplicate">${ic('copy')}</button>${c.status === 'Retired' ? `<button class="btn ghost sm icon" data-act="tcRestore" data-v="${c.id}" aria-label="Restore ${c.id}" title="Restore">${ic('archive-restore')}</button>` : `<button class="btn ghost sm icon" data-act="tcAskRemove" data-v="${c.id}" aria-label="Remove ${c.id}" title="Remove">${ic('trash-2')}</button>`}</td></tr>`; }).join('') : `<tr><td colspan="9" class="empty">No test cases match. Clear the filters or add a new test case.</td></tr>`}
    </tbody></table></div></div>`;
  return `<div class="lib">${side}${table}</div>`;
}

function tcTemplates() {
  return `<div class="tools" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">${TPL.map(t => { const cs = t.cases.map(tcBy).filter(Boolean), cats = [...new Set(cs.map(c => c.cat))], crit = cs.filter(c => c.sev === 'Critical').length;
    return `<div class="card tpl"><div class="card-b stack" style="gap:10px"><div class="row between">${tgtB(t.target)}<span class="mono mut">${t.id} \u00b7 v${t.ver}</span></div>
      <div><div class="strongt" style="font-size:14px">${esc(t.name)}</div><p class="mut">${esc(t.desc)}</p></div>
      <div class="row" style="gap:16px"><span><b class="strongt tn" style="font-size:15px">${cs.length}</b> test cases</span><span><b class="strongt tn" style="font-size:15px">${cats.length}</b> categories</span><span><b class="strongt tn" style="font-size:15px">${crit}</b> critical</span></div>
      <div class="chips">${cats.slice(0, 5).map(c => `<span class="bdg sec">${esc(c)}</span>`).join('')}${cats.length > 5 ? `<span class="mut">+${cats.length - 5}</span>` : ''}</div></div>
      <div class="foot"><span>Used by ${t.used} assessment${t.used === 1 ? '' : 's'}</span><span class="row"><button class="btn ghost sm" data-act="tplDup" data-v="${t.id}">${ic('copy')}Duplicate</button><button class="btn outline sm" data-act="tplOpen" data-v="${t.id}">${ic('pencil')}Open</button></span></div></div>`; }).join('')}
    <button class="card tpl addtpl" data-act="tplNew">${ic('plus')}<b class="strongt">New template</b><span class="mut">Start empty, then add test cases</span></button></div>
  <p class="mut" style="margin-top:12px">${ic('info')} An assessment copies its template when it starts. Editing a template later never changes a test that is already in progress.</p>`;
}

function tcCategories() {
  return `<div class="tools" style="grid-template-columns:repeat(auto-fill,minmax(270px,1fr))">${Object.entries(TGT).map(([k, t]) => `<div class="card"><div class="card-h"><div class="card-t">${ic(t.icon)}${t.label}</div><button class="btn outline sm" data-act="catAdd" data-v="${k}">${ic('plus')}Add</button></div>
    ${CATS[k].map(c => { const nC = TC.filter(x => x.target === k && x.cat === c).length; return `<div class="item" style="padding:8px 16px"><div class="head" style="align-items:center"><span class="grow strongt">${esc(c)}</span><span class="mut tn">${nC} case${nC === 1 ? '' : 's'}</span>
      <button class="btn ghost sm icon" data-act="catRename" data-k="${k}" data-v="${esc(c)}" aria-label="Rename ${esc(c)}" title="Rename">${ic('pencil')}</button>
      <button class="btn ghost sm icon" data-act="catDelete" data-k="${k}" data-v="${esc(c)}" aria-label="Delete ${esc(c)}" ${nC ? 'disabled title="Move or remove its test cases first"' : 'title="Delete"'}>${ic('trash-2')}</button></div></div>`; }).join('')}</div>`).join('')}</div>`;
}

/* ---------- dialogs ---------- */
function mTcEdit() {
  const f = S.tcform, isNew = !f.id, ts = f.id ? tplsOf(f.id) : [];
  const opt = (v, l, c) => `<option value="${esc(v)}" ${c === v ? 'selected' : ''}>${esc(l)}</option>`;
  return `<div class="ov" data-act="closeModal" data-self><div class="modal" style="max-width:860px" role="dialog" aria-modal="true" aria-label="Test case">
    <div class="modal-h"><div class="grow"><div class="row"><h2>${isNew ? 'New test case' : 'Edit test case'}</h2>${f.id ? `<span class="mono mut">${f.id} \u00b7 v${f.ver} \u00b7 last edited ${f.edited}</span>` : ''}</div><p class="mut">Saved changes apply to new assessments. Tests already in progress keep the version they started with.</p></div><button class="xbtn" data-act="closeModal" aria-label="Close">\u2715</button></div>
    <div class="modal-b">
      <div class="fsec"><h3>Test case</h3>
        <div class="field"><label for="tc-title">Title<span class="req">*</span></label><input id="tc-title" class="in" placeholder="e.g. Account lockout and brute-force protection" value="${esc(f.title)}" data-bind="tcform.title">${f.err ? `<span style="color:var(--destructive)">${f.err}</span>` : ''}</div>
        <div class="fgrid"><div class="field"><label for="tc-target">Target<span class="req">*</span></label><select id="tc-target" class="in" data-bind="tcform.target" data-rerender>${Object.entries(TGT).map(([k, t]) => opt(k, t.label, f.target)).join('')}</select></div>
          <div class="field"><label for="tc-cat">Category<span class="req">*</span></label><select id="tc-cat" class="in" data-bind="tcform.cat">${CATS[f.target].map(c => opt(c, c, f.cat)).join('')}</select></div>
          <div class="field"><label for="tc-sev">Default severity</label><select id="tc-sev" class="in" data-bind="tcform.sev">${SEVS.map(s => opt(s, s, f.sev)).join('')}</select></div>
          <div class="field"><label for="tc-ref">Reference</label><input id="tc-ref" class="in" placeholder="WSTG-ATHN-03, API1:2023, MASVS-AUTH-2" value="${esc(f.ref)}" data-bind="tcform.ref"></div>
          <div class="field"><label for="tc-cwe">CWE</label><input id="tc-cwe" class="in" placeholder="CWE-307" value="${esc(f.cwe)}" data-bind="tcform.cwe"></div>
          <div class="field"><label for="tc-status">Status</label><select id="tc-status" class="in" data-bind="tcform.status">${['Active', 'Draft', 'Retired'].map(s => opt(s, s, f.status)).join('')}</select></div></div></div>
      <div class="fsec"><h3>How to test</h3>
        <div class="field"><label for="tc-obj">Objective</label><textarea id="tc-obj" class="in" data-bind="tcform.obj">${esc(f.obj)}</textarea></div>
        <div class="field"><label for="tc-steps">Steps (one per line)</label><textarea id="tc-steps" class="in" style="min-height:96px" data-bind="tcform.steps">${esc(f.steps)}</textarea></div>
        <div class="field"><label for="tc-exp">Expected result (what a pass looks like)</label><textarea id="tc-exp" class="in" data-bind="tcform.exp">${esc(f.exp)}</textarea></div></div>
      <div class="fsec"><h3>If it fails, the finding starts with</h3><p class="mut">When a tester marks this case as Fail, a finding is opened with these values filled in. The tester adds evidence and adjusts the wording.</p>
        <div class="field"><label for="tc-ft">Finding title</label><input id="tc-ft" class="in" value="${esc(f.ft)}" data-bind="tcform.ft"></div>
        <div class="field"><label for="tc-fr">Recommendation</label><textarea id="tc-fr" class="in" data-bind="tcform.fr">${esc(f.fr)}</textarea></div></div>
      ${f.id ? `<div class="fsec"><h3>Used in</h3>${ts.length ? `<div class="chips">${ts.map(t => `<span class="bdg sec">${ic('layout-template')}${esc(t.name)}</span>`).join('')}</div>` : `<p class="mut">Not in any template yet.</p>`}</div>` : ''}
    </div>
    <div class="modal-f">${f.id ? `<button class="btn danger" data-act="tcAskRemove" data-v="${f.id}" style="margin-right:auto">${ic('trash-2')}Remove</button>` : ''}<button class="btn outline" data-act="closeModal">Cancel</button><button class="btn" data-act="tcSave">${ic('check')}${isNew ? 'Create test case' : 'Save changes'}</button></div></div></div>`;
}

function mTplEdit() {
  const f = S.tplform, cs = f.cases.map(tcBy).filter(Boolean), cats = CATS[f.target].filter(c => cs.some(x => x.cat === c));
  const avail = TC.filter(c => c.target === f.target && c.status === 'Active' && !f.cases.includes(c.id));
  const opt = (v, l, c) => `<option value="${v}" ${c === v ? 'selected' : ''}>${l}</option>`;
  return `<div class="ov" data-act="closeModal" data-self><div class="modal" style="max-width:900px" role="dialog" aria-modal="true" aria-label="Template">
    <div class="modal-h"><div class="grow"><div class="row"><h2>${f.id ? 'Edit template' : 'New template'}</h2>${f.id ? `<span class="mono mut">${f.id} \u00b7 v${f.ver} \u00b7 used by ${f.used} assessments</span>` : ''}</div><p class="mut">A template is a named set of test cases. An assessment copies it when it starts.</p></div><button class="xbtn" data-act="closeModal" aria-label="Close">\u2715</button></div>
    <div class="modal-b">
      <div class="fsec"><div class="fgrid"><div class="field"><label for="tp-name">Template name<span class="req">*</span></label><input id="tp-name" class="in" placeholder="e.g. Internet banking \u2013 Full" value="${esc(f.name)}" data-bind="tplform.name">${f.err ? `<span style="color:var(--destructive)">${f.err}</span>` : ''}</div>
        <div class="field"><label for="tp-target">Target<span class="req">*</span></label><select id="tp-target" class="in" data-bind="tplform.target" data-rerender ${f.cases.length ? 'disabled title="Remove the test cases before changing the target"' : ''}>${Object.entries(TGT).map(([k, t]) => opt(k, t.label, f.target)).join('')}</select></div></div>
        <div class="field"><label for="tp-desc">Description</label><input id="tp-desc" class="in" value="${esc(f.desc)}" data-bind="tplform.desc"></div></div>
      <div class="fsec"><h3>Test cases in this template <span class="bdg sec">${cs.length}</span><span style="margin-left:auto"><button class="btn outline sm" data-act="tplTogglePick">${ic(f.pick ? 'chevron-up' : 'plus')}${f.pick ? 'Hide list' : 'Add test cases'}</button></span></h3>
        ${f.pick ? `<div class="inset stack" style="gap:8px"><div class="row between"><span class="flabel">${avail.length} active ${TGT[f.target].label} test cases not in this template</span>${avail.length ? `<button class="btn ghost sm" data-act="tplAddAll">Add all ${avail.length}</button>` : ''}</div>
          ${avail.length ? avail.map(c => `<div class="row"><button class="btn outline sm" data-act="tplAddCase" data-v="${c.id}">${ic('plus')}Add</button><span class="mono mut">${c.id}</span><span class="grow strongt">${esc(c.title)}</span><span class="mut">${esc(c.cat)}</span>${sevB(c.sev)}</div>`).join('') : `<p class="mut">Every active ${TGT[f.target].label} test case is already in this template.</p>`}</div>` : ''}
        ${cs.length ? cats.map(cat => `<div class="card"><div class="sec-l">${esc(cat)} <span class="mut">(${cs.filter(x => x.cat === cat).length})</span></div>${cs.filter(x => x.cat === cat).map(c => `<div class="item" style="padding:8px 16px"><div class="head" style="align-items:center"><span class="mono mut">${c.id}</span><span class="grow strongt">${esc(c.title)}</span><span class="mono mut">${esc(c.ref)}</span>${sevB(c.sev)}<button class="btn ghost sm icon" data-act="tplRemoveCase" data-v="${c.id}" aria-label="Remove ${c.id} from template" title="Remove from template">${ic('x')}</button></div></div>`).join('')}</div>`).join('') : `<div class="empty inset">No test cases yet. Use "Add test cases" to pick from the library.</div>`}</div>
    </div>
    <div class="modal-f">${f.id ? `<button class="btn danger" data-act="tplAskDelete" style="margin-right:auto">${ic('trash-2')}Delete template</button>` : ''}<button class="btn outline" data-act="closeModal">Cancel</button><button class="btn" data-act="tplSave">${ic('check')}${f.id ? 'Save template' : 'Create template'}</button></div></div></div>`;
}

function mConfirm() {
  const m = S.modal2;
  return `<div class="ov two" data-act="closeModal2" data-self><div class="modal" style="max-width:460px" role="alertdialog" aria-modal="true" aria-label="${esc(m.title)}">
    <div class="modal-h"><div class="grow"><h2>${esc(m.title)}</h2></div><button class="xbtn" data-act="closeModal2" aria-label="Close">\u2715</button></div>
    <div class="modal-b"><p style="font-size:13px">${m.body}</p></div>
    <div class="modal-f"><button class="btn outline" data-act="closeModal2">Cancel</button>${m.alt ? `<button class="btn danger" data-act="confirmAlt">${esc(m.alt.label)}</button>` : ''}<button class="btn ${m.danger ? 'danger' : ''}" data-act="confirmOk">${esc(m.ok)}</button></div></div></div>`;
}
function mPrompt() {
  const m = S.modal2;
  return `<div class="ov two" data-act="closeModal2" data-self><div class="modal" style="max-width:420px" role="dialog" aria-modal="true" aria-label="${esc(m.title)}">
    <div class="modal-h"><div class="grow"><h2>${esc(m.title)}</h2></div><button class="xbtn" data-act="closeModal2" aria-label="Close">\u2715</button></div>
    <div class="modal-b"><div class="field"><label for="pr-val">${esc(m.label)}</label><input id="pr-val" class="in" value="${esc(m.value)}" data-bind="modal2.value">${m.err ? `<span style="color:var(--destructive)">${m.err}</span>` : ''}</div></div>
    <div class="modal-f"><button class="btn outline" data-act="closeModal2">Cancel</button><button class="btn" data-act="promptOk">Save</button></div></div></div>`;
}
function mAddToTpl() {
  const ids = Object.keys(L.sel).filter(id => L.sel[id]), targets = [...new Set(ids.map(id => tcBy(id).target))];
  return `<div class="ov two" data-act="closeModal2" data-self><div class="modal" style="max-width:520px" role="dialog" aria-modal="true" aria-label="Add to template">
    <div class="modal-h"><div class="grow"><h2>Add ${ids.length} test case${ids.length > 1 ? 's' : ''} to a template</h2><p class="mut">Only templates for the same target are offered.</p></div><button class="xbtn" data-act="closeModal2" aria-label="Close">\u2715</button></div>
    <div class="modal-b stack" style="gap:8px">${targets.length > 1 ? `<div class="banner t-amber">${ic('triangle-alert')}<div class="grow">The selection mixes targets. Each template only takes the test cases that match its target.</div></div>` : ''}
      ${TPL.filter(t => targets.includes(t.target)).map(t => { const add = ids.filter(id => tcBy(id).target === t.target && !t.cases.includes(id)).length; return `<button class="pick" data-act="tcAddToTpl" data-v="${t.id}" ${add ? '' : 'disabled'}><span><b>${esc(t.name)}</b><span class="mut">${TGT[t.target].label} \u00b7 ${t.cases.length} test cases</span></span><span class="mut">${add ? '+' + add + ' new' : 'Already included'}</span></button>`; }).join('') || `<p class="mut">No template exists for this target yet.</p>`}</div>
    <div class="modal-f"><button class="btn outline" data-act="closeModal2">Cancel</button></div></div></div>`;
}

/* ---------- actions ---------- */
const TCA = {
  tcTab(d) { L.tab = d.v; },
  tcTarget(d) { L.target = d.v; L.cat = 'all'; },
  tcCat(d) { L.cat = d.v; },
  tcSel(d) { L.sel[d.v] = !L.sel[d.v]; },
  tcSelAll() { const list = tcFiltered(), all = list.every(c => L.sel[c.id]); list.forEach(c => L.sel[c.id] = !all); },
  tcClear() { L.sel = {}; },
  tcNew() { const t = L.target === 'all' ? 'web' : L.target; S.tcform = { id: null, title: '', target: t, cat: L.cat !== 'all' ? L.cat : CATS[t][0], sev: 'Medium', ref: '', cwe: '', status: 'Draft', obj: '', steps: '', exp: '', ft: '', fr: '', err: '' }; S.modal = 'tcEdit'; },
  tcEdit(d) { const c = tcBy(d.v); S.tcform = Object.assign({}, c, { steps: c.steps.join('\n'), err: '' }); S.modal = 'tcEdit'; },
  tcDup(d) { const c = tcBy(d.v); S.tcform = Object.assign({}, c, { id: null, title: c.title + ' (copy)', status: 'Draft', steps: c.steps.join('\n'), err: '' }); S.modal = 'tcEdit'; },
  tcSave() {
    const f = S.tcform; if (!f.title.trim()) { f.err = 'Give the test case a title.'; return; }
    if (!CATS[f.target].includes(f.cat)) f.cat = CATS[f.target][0];
    const data = { title: f.title.trim(), target: f.target, cat: f.cat, sev: f.sev, ref: f.ref.trim(), cwe: f.cwe.trim(), status: f.status, obj: f.obj, steps: f.steps.split('\n').map(s => s.trim()).filter(Boolean), exp: f.exp, ft: f.ft || f.title.trim(), fr: f.fr, edited: 'just now' };
    if (f.id) { const c = tcBy(f.id); if (c.target !== data.target) TPL.forEach(t => t.cases = t.cases.filter(x => x !== c.id)); Object.assign(c, data, { ver: c.ver + 1 }); toast(`Saved ${c.id} as v${c.ver}.`); }
    else { tcSeq[f.target] = (tcSeq[f.target] || 0) + 1; const id = `TC-${TGT[f.target].pre}-${pad(tcSeq[f.target], 3)}`; TC.unshift(Object.assign({ id, ver: 1 }, data)); toast(`Created ${id}. Add it to a template so assessments pick it up.`); }
    S.modal = null;
  },
  tcAskRemove(d) {
    const c = tcBy(d.v), ts = tplsOf(c.id);
    S.modal2 = ts.length || c.status === 'Active'
      ? { type: 'confirm', title: `Retire ${c.id}?`, body: `<b>${esc(c.title)}</b> ${ts.length ? `is in ${ts.length} template${ts.length > 1 ? 's' : ''} (${esc(ts.map(t => t.name).join(', '))}).` : 'is active.'} Retiring removes it from templates and from new assessments. Past and in-progress assessments keep their copy, so nothing is lost.`, ok: 'Retire test case', then: 'tcRetire', arg: c.id, alt: ts.length ? null : { label: 'Delete permanently', then: 'tcDelete' } }
      : { type: 'confirm', title: `Delete ${c.id}?`, body: `<b>${esc(c.title)}</b> is not used in any template. Deleting it cannot be undone.`, ok: 'Delete permanently', danger: true, then: 'tcDelete', arg: c.id };
  },
  tcRetire(id) { const c = tcBy(id); c.status = 'Retired'; TPL.forEach(t => t.cases = t.cases.filter(x => x !== id)); delete L.sel[id]; S.modal = null; toast(`${id} retired. Find it under the "Retired" status filter.`); },
  tcDelete(id) { TC = TC.filter(c => c.id !== id); TPL.forEach(t => t.cases = t.cases.filter(x => x !== id)); delete L.sel[id]; S.modal = null; toast(`${id} deleted.`); },
  tcRestore(d) { tcBy(d.v).status = 'Active'; toast(`${d.v} is active again.`); },
  tcBulkRetire() { const ids = Object.keys(L.sel).filter(id => L.sel[id]); S.modal2 = { type: 'confirm', title: `Retire ${ids.length} test cases?`, body: 'They are removed from templates and from new assessments. Past and in-progress assessments keep their copy.', ok: 'Retire all', then: 'tcRetireMany', arg: ids.join(',') }; },
  tcRetireMany(arg) { arg.split(',').forEach(id => { tcBy(id).status = 'Retired'; TPL.forEach(t => t.cases = t.cases.filter(x => x !== id)); }); L.sel = {}; toast('Selected test cases retired.'); },
  tcAddToTplOpen() { S.modal2 = { type: 'addToTpl' }; },
  tcAddToTpl(d) { const t = TPL.find(x => x.id === d.v), ids = Object.keys(L.sel).filter(id => L.sel[id] && tcBy(id).target === t.target && !t.cases.includes(id)); t.cases.push(...ids); t.ver++; L.sel = {}; S.modal2 = null; toast(`Added ${ids.length} test case${ids.length === 1 ? '' : 's'} to "${t.name}" (now v${t.ver}).`); },
  tplNew() { S.tplform = { id: null, name: '', target: L.target === 'all' ? 'web' : L.target, desc: '', cases: [], pick: true, err: '' }; S.modal = 'tplEdit'; },
  tplOpen(d) { const t = TPL.find(x => x.id === d.v); S.tplform = Object.assign({}, t, { cases: [...t.cases], pick: false, err: '' }); S.modal = 'tplEdit'; },
  tplDup(d) { const t = TPL.find(x => x.id === d.v); S.tplform = { id: null, name: t.name + ' (copy)', target: t.target, desc: t.desc, cases: [...t.cases], pick: false, err: '' }; S.modal = 'tplEdit'; },
  tplTogglePick() { S.tplform.pick = !S.tplform.pick; },
  tplAddCase(d) { S.tplform.cases.push(d.v); },
  tplAddAll() { const f = S.tplform; TC.filter(c => c.target === f.target && c.status === 'Active' && !f.cases.includes(c.id)).forEach(c => f.cases.push(c.id)); },
  tplRemoveCase(d) { S.tplform.cases = S.tplform.cases.filter(x => x !== d.v); },
  tplSave() {
    const f = S.tplform; if (!f.name.trim()) { f.err = 'Give the template a name.'; return; }
    if (f.id) { const t = TPL.find(x => x.id === f.id); Object.assign(t, { name: f.name.trim(), desc: f.desc, cases: f.cases, ver: t.ver + 1 }); toast(`Saved "${t.name}" as v${t.ver}. Assessments already running keep their copy.`); }
    else { const id = 'TPL-' + pad(Math.max(0, ...TPL.map(t => +t.id.slice(4))) + 1, 3); TPL.push({ id, name: f.name.trim(), target: f.target, desc: f.desc, cases: f.cases, used: 0, ver: 1 }); toast(`Template "${f.name.trim()}" created with ${f.cases.length} test cases.`); }
    S.modal = null; L.tab = 'templates';
  },
  tplAskDelete() { const f = S.tplform; S.modal2 = { type: 'confirm', title: `Delete "${f.name}"?`, body: `${f.used ? `${f.used} assessments started from this template. They keep their copy of the test cases.` : 'No assessment has used this template.'} The test cases themselves stay in the library.`, ok: 'Delete template', danger: true, then: 'tplDelete', arg: f.id }; },
  tplDelete(id) { TPL = TPL.filter(t => t.id !== id); S.modal = null; toast('Template deleted. Its test cases are still in the library.'); },
  catAdd(d) { S.modal2 = { type: 'prompt', title: `New ${TGT[d.v].label} category`, label: 'Category name', value: '', then: 'catAddOk', k: d.v }; },
  catRename(d) { S.modal2 = { type: 'prompt', title: 'Rename category', label: 'Category name', value: d.v, then: 'catRenameOk', k: d.k, old: d.v }; },
  catDelete(d) { CATS[d.k] = CATS[d.k].filter(c => c !== d.v); if (L.cat === d.v) L.cat = 'all'; toast(`Category "${d.v}" deleted.`); },
  promptOk() {
    const m = S.modal2, v = (m.value || '').trim();
    if (!v) { m.err = 'Enter a name.'; return; }
    if (CATS[m.k].includes(v) && v !== m.old) { m.err = 'That category already exists for this target.'; return; }
    if (m.then === 'catAddOk') { CATS[m.k].push(v); toast(`Category "${v}" added to ${TGT[m.k].label}.`); }
    else { CATS[m.k] = CATS[m.k].map(c => c === m.old ? v : c); TC.forEach(c => { if (c.target === m.k && c.cat === m.old) c.cat = v; }); if (L.cat === m.old) L.cat = v; toast(`Renamed to "${v}". Its test cases moved with it.`); }
    S.modal2 = null;
  },
  confirmOk() { const m = S.modal2; S.modal2 = null; TCA[m.then](m.arg); },
  confirmAlt() { const m = S.modal2; S.modal2 = null; TCA[m.alt.then](m.arg); }
};
