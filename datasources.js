'use strict';
/* Data Sources: the Tenable Nessus connector (Tenable Security Center) and its small API control panel. Kept apart from the story so "Restart story" does not reset it. */
const DS = { enabled: true, freq: 'Weekly', minSev: 'Low', compliance: true, tls: true, tested: false, url: 'https://sc.meridianbank.example' };
const DS_SC = {
  name: 'Tenable Security Center', header: 'x-apikey: accesskey=<access key>; secretkey=<secret key>;', test: 'GET /rest/currentUser',
  ok: 'Connected as svc-apex-assess. Security Center 6.4.5, 6 repositories visible, read-only role.'
};
const DS_TOOLS = [
  { id: 'tenable', name: 'Tenable Nessus', icon: 'radar', hl: true },
  { id: 'qualys', name: 'Qualys VMDR', icon: 'shield', line: 'Not used for this client', k: [['Pulls', '0'], ['Success', '&mdash;'], ['Last pull', '&mdash;']] },
  { id: 'cmdb', name: 'ServiceNow CMDB', icon: 'clipboard-list', line: 'Feeds assets and their owner teams', k: [['Pulls', '212'], ['Success', '99.1%'], ['Last pull', '2h ago']] }
];

function vDataSources() {
  const ls = S.syncs[0];
  return `<div class="narrow"><div class="ph"><div><h1>Data Sources</h1><p>Manage and connect the data sources and security tools used across the platform.</p></div><button class="btn" data-act="noop">${ic('plus')}Add or Link Tool</button></div>
  <div class="stats"><div class="card stat t-emerald"><div class="l">Total Active Tools${ic('circle-check')}</div><div class="v">${DS.enabled ? 2 : 1}</div><p class="mut">Connected, read-only</p></div>
    <div class="card stat t-blue"><div class="l">Tenable Nessus pull health${ic('activity')}</div><div class="v">${DS.enabled ? '97.6%' : 'Paused'}</div><p class="mut">${DS.enabled ? 'Last 41 pulls' : 'No pulls while paused'}</p></div>
    <div class="card stat t-amber"><div class="l">Coverage gaps${ic('triangle-alert')}</div><div class="v">${ZONES.filter(z => !['emerald', 'slate'].includes(cov(ENG[0], z).tone)).length}</div><p class="mut">Zones the scanner could not check</p></div></div>
  <h2 style="font-size:16px;font-weight:600;margin-bottom:12px">Integrated Tools</h2>
  <div class="tools">${DS_TOOLS.map(t => { const ten = t.id === 'tenable', line = ten ? 'Security Center &middot; read-only &middot; 6 repositories' : t.line, k = ten ? [['Frequency', DS.freq], ['Status', DS.enabled ? 'Active' : 'Paused'], ['Last pull', ls.date.slice(0, 6)]] : t.k;
    return `<button class="tool ${t.hl ? 'hl' : ''}" data-act="${ten ? 'openTool' : 'noop'}"><div class="top"><span class="itile">${ic(t.icon)}</span><div class="grow"><div class="row between" style="flex-wrap:nowrap"><b class="strongt" style="font-size:13px">${t.name}</b>${t.hl ? tag('changed') : ''}<span class="dot t-${t.id === 'qualys' ? 'slate' : ten && !DS.enabled ? 'amber' : 'green'}"></span></div><div class="mut">${line}</div></div></div>
    <div class="bot">${k.map(([l, v]) => `<div class="mini"><p>${l}</p><p>${v}</p></div>`).join('')}</div></button>`; }).join('')}</div></div>`;
}

function mTool() {
  const e = ENG[0], ls = S.syncs[0];
  const opt = (v, l, c) => `<option value="${v}" ${c === v ? 'selected' : ''}>${l}</option>`;
  const sw = (k, l, sub) => `<label class="sw"><input type="checkbox" id="ds-${k}" ${DS[k] ? 'checked' : ''} data-bind="DS.${k}" data-rerender><span><span class="strongt">${l}</span><br><span class="mut">${sub}</span></span></label>`;
  const kpi = (l, v) => `<div class="mini"><p>${l}</p><p>${v}</p></div>`;
  const can = [['Scope is picked by', 'Repository'], ['Open results', 'Read per repository; only what changed since the last pull'], ['Fixed and reopened', 'Reported by Security Center itself'], ['Compliance (CA) results', 'Yes, from audit scans in the same repositories']];
  return `<div class="ov" data-act="closeModal" data-self><div class="modal" style="max-width:940px" role="dialog" aria-modal="true" aria-label="Tenable Nessus connector">
    <div class="modal-h"><span class="itile">${ic('radar')}</span><div class="grow"><div class="row"><h2>Tenable Nessus</h2>${DS.enabled ? bdg('Connected', 'emerald', { dot: true }) : bdg('Paused', 'amber', { dot: true })}${bdg('Tenable Security Center', '', { sec: true })}${bdg('Read-only source', '', { sec: true })}${tag('changed')}</div><p class="mut">Feeds VA and CA findings. Assess reads results and never writes to Security Center or starts a scan.</p></div><button class="xbtn" data-act="closeModal" aria-label="Close">&#10005;</button></div>
    <div class="modal-b stack">
      <div class="card"><div class="card-h"><div class="card-t">${ic('sliders-horizontal')}Integration controls ${tag('new')}</div><button class="btn sm" data-act="dsPull" ${DS.enabled ? '' : 'disabled title="Resume the integration to pull"'}>${ic('refresh-cw')}Pull now</button></div>
        <div class="card-b stack">
          ${sw('enabled', 'Integration enabled', 'Turn off to pause every pull, scheduled or manual. Existing data stays as it is.')}
          <div class="fgrid"><div class="field"><label for="ds-freq">Default pull frequency</label><select id="ds-freq" class="in" data-bind="DS.freq" data-rerender>${opt('Weekly', 'Weekly', DS.freq)}${opt('Daily', 'Daily', DS.freq)}${opt('Manual only', 'Manual only', DS.freq)}</select><span class="mut">Each assessment can choose its own.</span></div>
            <div class="field"><label for="ds-sev">Lowest severity to import (VA only)</label><select id="ds-sev" class="in" data-bind="DS.minSev" data-rerender>${opt('Info', 'Info (everything)', DS.minSev)}${opt('Low', 'Low and above', DS.minSev)}${opt('Medium', 'Medium and above', DS.minSev)}</select><span class="mut">Info-level results are noise for posture and are left out by default.</span></div></div>
          ${sw('compliance', 'Import compliance (audit) results', 'Needed for CA assessments. Always imported in full, passes included, whatever the severity setting above, so the compliance score can be worked out.')}
          <div class="row" style="gap:8px">${kpi('Last pull', `${ls.date.slice(0, 6)}, ${ls.time}`)}${kpi('Result', ls.ok ? 'Full coverage' : 'Partial')}${kpi('Host rows tracked', fmt(ENG.reduce((a, x) => a + esum(x, SK), 0)))}${kpi('API errors', '0')}</div></div></div>
      <div class="card"><div class="card-h"><div class="card-t">${ic('plug-zap')}API connection ${tag('changed')}</div>${DS.tested ? bdg('Last test passed', 'emerald', { dot: true }) : bdg('Not tested in this session', 'slate', { dot: true })}</div>
        <div class="card-b stack">
          <div class="fgrid"><div class="field"><label for="ds-url">Security Center address</label><input id="ds-url" class="in" value="${esc(DS.url)}" data-bind="DS.url"></div>
            <div class="field"><label for="ds-ak">Access key</label><input id="ds-ak" class="in" type="password" autocomplete="off" placeholder="Saved. Paste a new key to replace it"></div>
            <div class="field"><label for="ds-sk">Secret key</label><input id="ds-sk" class="in" type="password" autocomplete="off" placeholder="Saved. Paste a new key to replace it"><span class="mut">Security Center shows it only once, when the key is generated. If it is lost, generate a new pair.</span></div></div>
          ${sw('tls', 'Verify the TLS certificate', 'Leave on. Turn off only for a lab instance with a self-signed certificate.')}
          <div class="inset"><p class="flabel">Header sent with every request</p><p class="mono strongt" style="margin-top:3px;word-break:break-all">${esc(DS_SC.header)}</p>
            <p class="mut" style="margin-top:6px">API keys must be allowed in Security Center (Security Settings, "Allow API Keys"). The keys belong to one Security Center user, so use a dedicated read-only account.</p></div>
          <div class="row"><button class="btn outline sm" data-act="testConn">${ic('plug')}Test connection</button><span class="mut">Calls <span class="mono">${DS_SC.test}</span> and reports what the key can see. ${DS.tested ? `<b class="strongt">${DS_SC.ok}</b>` : ''}</span></div></div></div>
      <div class="card"><div class="card-h"><div class="card-t">${ic('list-checks')}What Security Center gives Assess</div></div>
        <dl class="pg" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))">${can.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>
      <div class="card"><div class="card-h"><div class="card-t">${ic('database')}Repositories visible to the key</div><span class="mut">Fetched live. Assessments pick repositories as their scope.</span></div>
        <div class="tw"><table><thead><tr><th>Repository</th><th class="num">Hosts</th><th>Last scan seen</th><th>Health</th><th>Used by</th></tr></thead><tbody>${REPOS.map(r => { const z = ZONES.find(x => x.repo === r.id), c = z ? cov(e, z) : { hosts: r.hosts, last: STG[S.stage].date, note: r.warn ? 'Not scanned for 3+ weeks' : 'Healthy', tone: r.warn ? 'amber' : 'emerald' }; return `<tr><td class="mono strongt">${r.id}</td><td class="num">${fmt(c.hosts)}</td><td class="mut">${c.last}</td><td>${bdg(c.note, c.tone, { dot: true })}</td><td>${z ? ENG.map(x => `<span class="mono">${x.id}</span>`).join(', ') : `<span class="mut">Not in an assessment yet</span>`}</td></tr>`; }).join('')}</tbody></table></div></div>
      <div class="card"><div class="card-h"><div class="card-t">${ic('history')}Recent pulls</div></div>${S.syncs.slice(0, 6).map(s => `<div class="item"><div class="head"><span class="dot t-${s.ok ? 'emerald' : 'amber'}" style="margin-top:6px"></span><div class="grow"><span class="mono strongt">${s.id}</span> <span class="strongt">&middot; ${s.date}, ${s.time}</span> <span class="mono mut">${s.eng}</span><p class="mut">Started by ${esc(s.by)}. ${esc(s.note)}</p></div>${bdg(s.ok ? 'Full coverage' : 'Partial coverage', s.ok ? 'emerald' : 'amber')}</div></div>`).join('')}</div>
    </div></div></div>`;
}

const DSA = {
  testConn() { DS.tested = true; toast(`Connection OK. ${DS_SC.ok}`); },
  dsPull() {
    if (!DS.enabled) return toast('The integration is paused. Resume it to pull.');
    if (!runSync('Infosec (Pull now)', '11:05')) return toast('Security Center has nothing new since the last pull.');
    toast(`Pull complete for ${ENG.length} assessments. See each assessment's sync history for the changes.`);
  }
};
