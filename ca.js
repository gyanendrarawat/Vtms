'use strict';
/* CA screens. A check has four outcomes, passes count toward the score, and the evidence is "required by benchmark" versus "found on host". */
const CA_EV = {
  'C-2001': { sect: 'Account policies', req: '24 or more', bad: ['5', '0 (not set)', '12'], good: '24' },
  'C-2002': { sect: 'Security options', req: 'Disabled', bad: ['Enabled'], good: 'Disabled' },
  'C-2003': { sect: 'Administrative templates', req: 'Disabled', bad: ['Enabled', 'Not configured'], good: 'Disabled' },
  'C-2004': { sect: 'Security options', req: 'Send NTLMv2 response only. Refuse LM & NTLM', bad: ['Send NTLMv2 response only', 'Send LM & NTLM responses'], good: 'Send NTLMv2 response only. Refuse LM & NTLM' },
  'C-2005': { sect: 'SSH server', req: 'PermitRootLogin no', bad: ['PermitRootLogin yes', 'PermitRootLogin prohibit-password'], good: 'PermitRootLogin no' },
  'C-2006': { sect: 'User accounts', req: 'PASS_MAX_DAYS 365 or less', bad: ['PASS_MAX_DAYS 99999', 'PASS_MAX_DAYS 730'], good: 'PASS_MAX_DAYS 365' },
  'C-2007': { sect: 'Logging and auditing', req: 'enabled and active', bad: ['inactive', 'not installed'], good: 'enabled and active' },
  'C-2008': { sect: 'Database parameters', req: 'NONE', bad: ['EXCLUSIVE', 'SHARED'], good: 'NONE' },
  'C-2009': { sect: 'Database parameters', req: '3 or less', bad: ['10', 'UNLIMITED'], good: '3' },
  'C-2010': { sect: 'Software updates', req: 'Reviewed against site policy' },
  'C-2011': { sect: 'Software updates', req: 'Reviewed against site policy' }
};
const caEv = f => CA_EV[f.id] || { sect: 'General', req: 'As the benchmark recommends', bad: ['Not compliant'], good: 'Compliant' };
const caBench = (e, f) => e.benchmarks.find(b => b.id === f.bench);
const benchShort = b => b.name.replace('CIS ', '').replace('Microsoft ', '').replace('Red Hat Enterprise Linux', 'RHEL');

/* Outcome counts for one check. Passed = hosts audited that are not failing; hosts that were not audited are left out of the score. */
function caOut(e, f) {
  const b = caBench(e, f), fail = fsum(f, ['open', 'reopen']), na = fsum(f, ['auth', 'stale']), man = fsum(f, ['manual']), rem = fsum(f, ['removed']);
  if (f.manual) return { b, pass: 0, fail: 0, na, man, rem, pct: null };
  const pass = Math.max(0, b.hosts - fail - na - rem);
  return { b, pass, fail, na, man: 0, rem, pct: pct(pass, pass + fail) };
}
/* Score for a benchmark at a given pull, from the snapshot each sync records. Manual checks are left out. */
function caScore(e, b, stage, fs) {
  let pass = 0, aud = 0;
  fs.filter(f => f.bench === b.id && !f.manual).forEach(f => { const s = (e.snap[stage] || {})[f.id]; if (!s) return; const a = Math.max(0, b.hosts - s.na - s.rem); aud += a; pass += Math.max(0, a - s.fail); });
  return aud ? Math.round(pass / aud * 1000) / 10 : null;
}
function caTotals(e) {
  const fs = vf(e); let pass = 0, fail = 0, na = 0, man = 0;
  fs.forEach(f => { const o = caOut(e, f); pass += o.pass; fail += o.fail; na += o.na; man += o.man; });
  return { pass, fail, na, man, manChecks: fs.filter(f => f.manual).length, pct: pass + fail ? Math.round(pass / (pass + fail) * 1000) / 10 : null };
}
function caKpis(e, kpi, scanned, scope, cred) {
  const t = caTotals(e);
  return kpi('Failed results', fmt(t.fail), 'circle-x', t.fail ? 'red' : 'emerald') + kpi('Compliance', t.pct == null ? '&mdash;' : t.pct + '%', 'circle-check', 'emerald')
    + kpi('Hosts audited / in scope', `${fmt(scanned)} / ${fmt(scope)}`, 'server', 'blue') + kpi('Audited with working login', cred + '%', 'key-round', cred < 80 ? 'orange' : 'emerald')
    + kpi('Not audited', fmt(t.na), 'clock-alert', t.na ? 'amber' : '') + kpi('Needs manual check', `${t.manChecks} check${t.manChecks === 1 ? '' : 's'}`, 'hand', t.manChecks ? 'blue' : '');
}
function spark(vals) {
  const pts = vals.map((v, i) => [8 + i * (104 / (STG.length - 1)), 32 - Math.max(0, Math.min(1, (v - 60) / 40)) * 26]);
  return `<svg class="spark" viewBox="0 0 120 36" role="img" aria-label="Score after each pull: ${vals.join(', ')} percent">${pts.length > 1 ? `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 3 : 1.8}" fill="currentColor"/>`).join('')}</svg>`;
}
function caStatRows(st) {
  const rows = [['New failed results', st.nw, 'red'], ['Now passing', st.fixed, 'emerald'], ['Failed again', st.reopen, 'purple'], ['Not audited', st.unchecked, 'amber'], ['Audited again, still failing', st.still, ''], ['Needs manual check', st.manual, 'blue'], ['Removed', st.removed, 'slate']];
  return rows.filter(r => r[1]).map(([l, v, t]) => `<div class="row between srow"><span>${l}</span><b class="tn ${t ? 't-' + t + ' tt' : 'strongt'}">${fmt(v)}</b></div>`).join('') || `<p class="mut">No changes.</p>`;
}

/* ---------- Compliance: the CA landing tab ---------- */
function tCompliance(e) {
  const fs = vf(e), ids = fs.map(f => f.id), ls = lastSync(e), st = syncStats(ls, ids), auto = fs.filter(f => !f.manual), man = fs.filter(f => f.manual);
  const benches = e.benchmarks.filter(b => fs.some(f => f.bench === b.id));
  const cards = benches.map(b => {
    const hist = []; for (let s = 0; s <= S.stage; s++) { const v = caScore(e, b, s, fs); if (v != null) hist.push(v); }
    const now = hist[hist.length - 1], first = hist[0], bf = auto.filter(f => f.bench === b.id), delta = hist.length > 1 ? Math.round((now - first) * 10) / 10 : 0;
    const fail = bf.reduce((a, f) => a + fsum(f, ['open', 'reopen']), 0), na = bf.reduce((a, f) => a + fsum(f, ['auth', 'stale']), 0), tone = now == null ? 'slate' : now >= 90 ? 'emerald' : now >= 80 ? 'amber' : 'orange';
    return `<div class="card"><div class="card-b stack" style="gap:10px"><div class="row" style="gap:14px;flex-wrap:nowrap">
      <div class="ring t-${tone}" style="--p:${now || 0}"><b>${now == null ? '&mdash;' : Math.round(now) + '%'}</b></div>
      <div class="grow"><div class="strongt" style="font-size:13px">${b.name}</div><p class="mut">${b.ver} &middot; ${fmt(b.hosts)} hosts &middot; ${bf.length} of ${b.checks} checks shown</p>
        <p style="margin-top:4px"><b class="strongt tn">${fmt(fail)}</b> failed results${na ? ` &middot; <span class="t-amber tt">${fmt(na)} not audited</span>` : ''}</p></div></div>
      <div class="row between" style="flex-wrap:nowrap"><span class="mut">Score after each pull${hist.length > 1 ? ` &middot; <b class="${delta >= 0 ? 't-emerald' : 't-red'} tt">${delta >= 0 ? '+' : ''}${delta} points since 03 Nov</b>` : ''}</span><span class="t-${tone} tt" style="width:120px;flex:none">${spark(hist)}</span></div></div></div>`;
  }).join('');
  const top = [...auto].sort((a, b) => fsum(b, ['open', 'reopen']) - fsum(a, ['open', 'reopen'])).slice(0, 5);
  const zrows = ZONES.map(z => { const fl = vsum(e, ['open', 'reopen'], z.id), na = vsum(e, ['auth', 'stale'], z.id), ok = vsum(e, ['fixed'], z.id); return `<tr><td class="strongt">${z.name}</td><td class="num">${fmt(fl)}</td><td class="num">${na ? `<span class="t-amber tt">${fmt(na)}</span>` : '&mdash;'}</td><td class="num"><span class="t-emerald tt">${fmt(ok)}</span></td><td style="min-width:110px"><div class="bar">${barParts(k => vsum(e, k.filter(x => x !== 'manual'), z.id))}</div></td></tr>`; }).join('');
  const teams = Object.keys(TEAMS).map(t => ({ t, fs: e.findings.filter(f => f.team === t) })).filter(x => x.fs.length).map(x => ({ ...x, fail: x.fs.reduce((a, f) => a + fsum(f, ['open', 'reopen']), 0), na: x.fs.reduce((a, f) => a + fsum(f, ['auth', 'stale']), 0) })).sort((a, b) => b.fail - a.fail);
  const hosts = topHosts(auto);
  return `<div class="stack">
  <div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))">${cards}</div>
  <p class="mut">${ic('info')} Score = hosts passing &divide; hosts audited, across the checks shown. Hosts that were not audited and checks that need a manual review are left out and counted separately.</p>
  <div class="grid2">
  <div class="card"><div class="card-h"><div class="card-t">${ic('git-compare')}What changed in the last pull ${tag('new')}</div><span class="mono mut">${ls.id} &middot; ${ls.date}</span></div>
    <div class="card-b stack" style="gap:0">${caStatRows(st)}<div style="margin-top:12px"><button class="btn outline sm" data-act="tab" data-v="sync">${ic('history')}Open sync history</button></div></div></div>
  <div class="card"><div class="card-h"><div class="card-t">${ic('flame')}Checks failing on the most hosts</div><span class="mut">Ranked by hosts, not by severity</span></div><div class="tw"><table><thead><tr><th>Check</th><th>Benchmark</th><th class="num">Failing hosts</th><th class="num">Compliance</th></tr></thead><tbody>${top.map(f => { const o = caOut(e, f); return `<tr class="click" data-act="openFinding" data-v="${f.id}"><td><span class="mono">${f.check}</span> ${esc(f.title.length > 46 ? f.title.slice(0, 46) + '...' : f.title)}</td><td class="mut">${benchShort(o.b)}</td><td class="num strongt">${fmt(o.fail)}</td><td class="num">${o.pct}%</td></tr>`; }).join('')}</tbody></table></div></div>
  <div class="card"><div class="card-h"><div class="card-t">${ic('map-pin')}By zone</div></div><div class="tw"><table><thead><tr><th>Zone</th><th class="num">Failed</th><th class="num">Not audited</th><th class="num">Now passing</th><th>Mix</th></tr></thead><tbody>${zrows}</tbody></table></div></div>
  ${S.role === 'infosec' ? `<div class="card"><div class="card-h"><div class="card-t">${ic('users')}By owner team</div><span class="mut">Owner comes from the asset inventory</span></div><div class="tw"><table><thead><tr><th>Team</th><th class="num">Checks</th><th class="num">Failed results</th><th class="num">Not audited</th></tr></thead><tbody>${teams.map(x => `<tr><td class="strongt">${TEAMS[x.t]}</td><td class="num">${x.fs.length}</td><td class="num">${fmt(x.fail)}</td><td class="num">${x.na ? fmt(x.na) : '&mdash;'}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
  <div class="card"><div class="card-h"><div class="card-t">${ic('hand')}Checks waiting for a manual review ${tag('new')}</div><span class="mut">Left out of the score</span></div>
    ${man.length ? man.map(f => `<div class="item" style="cursor:pointer" data-act="openFinding" data-v="${f.id}"><div class="head"><span class="dot t-blue" style="margin-top:6px"></span><div class="grow"><div class="t"><span class="mono">${f.check}</span> ${esc(f.title)}</div><p class="mut">${benchShort(caBench(e, f))} &middot; ${fmt(fsum(f, ['manual']))} hosts &middot; Security Center returns no result for this check. Someone has to verify it by hand.</p></div></div></div>`).join('') : `<div class="empty">No manual checks in view.</div>`}</div>
  <div class="card"><div class="card-h"><div class="card-t">${ic('server-crash')}Least compliant hosts</div></div><div class="tw"><table><thead><tr><th>Host</th><th>Zone</th><th class="num">Failed checks</th></tr></thead><tbody>${hosts.length ? hosts.map(h => `<tr><td class="mono strongt">${h.name}</td><td>${h.zone}</td><td class="num">${h.n}</td></tr>`).join('') : `<tr><td colspan="3" class="empty">No host is failing a check.</td></tr>`}</tbody></table></div></div>
  </div></div>`;
}

/* ---------- Checks: every check with its outcome counts ---------- */
function tChecks(e) {
  const q = S.q.trim().toLowerCase(), all = vf(e), fb = S.fbench || 'all';
  const list = all.filter(f => {
    if (q && !(f.title.toLowerCase().includes(q) || f.id.toLowerCase().includes(q) || f.check.includes(q) || String(f.plugin).includes(q))) return false;
    if (fb !== 'all' && f.bench !== fb) return false;
    if (S.fstat === 'fail' && !fsum(f, ['open', 'reopen'])) return false;
    if (S.fstat === 'manual' && !f.manual) return false;
    if (S.fstat === 'na' && !fsum(f, ['auth', 'stale'])) return false;
    if (S.fstat === 'pass' && (f.manual || fsum(f, ['open', 'reopen', 'auth', 'stale']))) return false;
    return true;
  }).sort((a, b) => fsum(b, ['open', 'reopen']) - fsum(a, ['open', 'reopen']));
  const opt = (v, l, c) => `<option value="${v}" ${c === v ? 'selected' : ''}>${l}</option>`;
  return `<div class="card">
  <div class="card-h"><div><div class="card-t">Checks ${tag('changed')}</div><p class="mut">One row per benchmark check, with how many hosts pass, fail, or could not be judged. Showing ${list.length} of ${all.length} (sample set), most failing hosts first.</p></div>
    ${bdg('View only. Results are set by Security Center audits', '', { icon: 'lock' })}</div>
  <div class="strip"><div class="searchw">${ic('search')}<input id="fq" class="in search" placeholder="Search by title, check number or plugin..." value="${esc(S.q)}" data-bind="q" data-live></div>
    <select id="fbench" class="in" style="width:220px" data-bind="fbench" data-rerender aria-label="Benchmark">${opt('all', 'All benchmarks', fb)}${e.benchmarks.map(b => opt(b.id, benchShort(b), fb)).join('')}</select>
    <select id="fstat" class="in" style="width:200px" data-bind="fstat" data-rerender aria-label="Outcome">${opt('all', 'Any outcome', S.fstat)}${opt('fail', 'Has failing hosts', S.fstat)}${opt('na', 'Has hosts not audited', S.fstat)}${opt('manual', 'Needs manual check', S.fstat)}${opt('pass', 'Passing everywhere', S.fstat)}</select></div>
  <div class="tw"><table><thead><tr><th>Check</th><th>Title</th><th>Benchmark</th><th class="num">Passed</th><th class="num">Failed</th><th class="num">Manual</th><th class="num">Not audited</th><th style="min-width:150px">Compliance</th></tr></thead><tbody>
  ${list.length ? list.map(f => { const o = caOut(e, f), tot = o.pass + o.fail + o.na || 1, again = fsum(f, ['reopen']);
    return `<tr class="click" data-act="openFinding" data-v="${f.id}"><td class="mono">${f.check}</td>
    <td><div class="ttl">${esc(f.title)}</div><div class="row" style="gap:6px;margin-top:3px"><span class="mono mut">${f.id} &middot; ${esc(caEv(f).sect)}</span>${again ? bdg('failed again', 'purple', { flat: true }) : ''}${f.manual ? bdg('manual', 'blue', { flat: true }) : ''}</div></td>
    <td class="mut">${benchShort(o.b)}</td>
    <td class="num">${f.manual ? '&mdash;' : `<span class="t-emerald tt">${fmt(o.pass)}</span>`}</td><td class="num">${o.fail ? `<span class="t-red tt strongt">${fmt(o.fail)}</span>` : f.manual ? '&mdash;' : '0'}</td>
    <td class="num">${o.man ? `<span class="t-blue tt">${fmt(o.man)}</span>` : '&mdash;'}</td><td class="num">${o.na ? `<span class="t-amber tt">${fmt(o.na)}</span>` : '&mdash;'}</td>
    <td>${f.manual ? `<span class="mut">Not scored</span>` : `<div class="bar"><span class="t-emerald" style="width:${o.pass / tot * 100}%"></span><span class="t-amber" style="width:${o.na / tot * 100}%"></span><span class="t-red" style="width:${o.fail / tot * 100}%"></span></div><div class="mut tn" style="margin-top:3px">${o.pct}% of audited hosts pass</div>`}</td></tr>`; }).join('') : `<tr><td colspan="8" class="empty">No checks match these filters.</td></tr>`}
  </tbody></table></div></div>`;
}

/* ---------- check detail ---------- */
function caEvText(prev, to, row, first) {
  if (to === 'manual') return 'Reported as a manual check. Security Center returns no result for it.';
  if (first) return row.fresh ? `New host in repository ${row.repo}. Its first audit reports the check as failed.` : 'First audit reports the check as failed.';
  if (to === 'fixed') return 'A later audit reports the check as passed' + (prev === 'stale' ? ', the first audit of this host since 03 Nov.' : '.');
  if (to === 'auth') return 'The scanner could not log in, so the host was not audited. Its last known result stays.';
  if (to === 'stale') return 'The host has not been scanned for 30+ days, so it counts as not audited.';
  if (to === 'reopen') return 'Failed again after it had passed.';
  if (to === 'removed') return 'The host is no longer reported in the repository.';
  return 'The host was audited again and still fails.';
}
function caFound(f, r) {
  const ev = caEv(f), i = +r.key.split(':')[1];
  if (r.k === 'open' || r.k === 'reopen') return `<span class="t-red tt">${esc(ev.bad[i % ev.bad.length])}</span>`;
  if (r.k === 'fixed') return `<span class="t-emerald tt">${esc(ev.good)}</span>`;
  if (r.k === 'auth') return `<span class="mut">Scanner login failed</span>`;
  if (r.k === 'stale') return `<span class="mut">Not scanned since 03 Nov</span>`;
  if (r.k === 'manual') return `<span class="mut">No output. Verify by hand</span>`;
  return '&mdash;';
}
function mCheck() {
  const d = S.fd, f = findF(d.fid), e = engOfF(f.id), o = caOut(e, f), ev = caEv(f);
  const sg = segs(f, d.zone, d.status), total = sg.reduce((a, s) => a + s.n, 0);
  const pages = Math.max(1, Math.ceil(total / PER)); if (d.page >= pages) d.page = pages - 1;
  const rows = []; let skip = d.page * PER;
  for (const s of sg) { if (rows.length >= PER) break; if (skip >= s.n) { skip -= s.n; continue; } for (let j = skip; j < s.n && rows.length < PER; j++) rows.push(hostRow(f, e, s, j)); skip = 0; }
  const zc = z => fsum(f, d.status === 'all' ? SK : [d.status], z), sc = k => fsum(f, [k], d.zone === 'all' ? undefined : d.zone);
  const tile = (l, v, tone) => `<div class="mini" style="flex:1;min-width:110px"><p>${l}</p><p class="${tone ? 't-' + tone + ' tt' : ''}" style="font-size:16px">${v}</p></div>`;
  const hist = r => `<tr><td colspan="7" style="background:color-mix(in oklab,var(--muted) 35%,transparent)"><div class="tl"><p class="flabel" style="margin-bottom:4px">History of ${r.name} for this check. Every entry was written by a pull, not by a person.</p>${r.h.map(([st, to], i) => { const sy = syncAt(e, st); return `<div class="tl-ev t-${ST[to].tone}"><span class="dot"></span><div><div class="row" style="gap:8px">${stB(to, true)}<span class="strongt">${STG[st].date}</span><span class="mono mut">${sy ? sy.id + ' &middot; started by ' + esc(sy.by) : ''}</span></div><p class="mut" style="margin-top:2px">${caEvText(i ? r.h[i - 1][1] : null, to, r, i === 0)}</p></div></div>`; }).join('')}</div></td></tr>`;
  const hosts = `<div class="stack">
    <div class="row" style="gap:8px">${tile('Passed', f.manual ? '&mdash;' : fmt(o.pass), 'emerald')}${tile('Failed', f.manual ? '&mdash;' : fmt(o.fail), 'red')}${tile('Needs manual check', fmt(o.man), o.man ? 'blue' : '')}${tile('Not audited', fmt(o.na), o.na ? 'amber' : '')}${tile('Compliance', o.pct == null ? 'Not scored' : o.pct + '%', '')}</div>
    <div class="row"><span class="flabel" style="width:46px">Zone</span><div class="chips"><button class="chip ${d.zone === 'all' ? 'on' : ''}" data-act="hf" data-k="zone" data-v="all">All</button>${ZONES.map(z => `<button class="chip ${d.zone === z.id ? 'on' : ''}" data-act="hf" data-k="zone" data-v="${z.id}">${z.name} <i>${fmt(zc(z.id))}</i></button>`).join('')}</div></div>
    <div class="row"><span class="flabel" style="width:46px">Result</span><div class="chips"><button class="chip ${d.status === 'all' ? 'on' : ''}" data-act="hf" data-k="status" data-v="all">All</button>${SK.filter(k => fsum(f, [k])).map(k => `<button class="chip t-${ST[k].tone} ${d.status === k ? 'on' : ''}" data-act="hf" data-k="status" data-v="${k}"><span class="dot"></span>${CA_LABEL[k]} <i>${fmt(sc(k))}</i></button>`).join('')}</div></div>
    <div class="card"><div class="tw"><table><thead><tr><th>Host</th><th>IP</th><th>Zone</th><th>Result</th><th>Required by benchmark</th><th>Found on host</th><th>Last audited</th></tr></thead><tbody>
    ${rows.length ? rows.map(r => `<tr class="click" data-act="hist" data-v="${r.key}" title="Show this host's history"><td class="mono strongt"><span class="row" style="gap:4px;flex-wrap:nowrap">${ic(d.hist === r.key ? 'chevron-down' : 'chevron-right')}${r.name}</span></td><td class="mono">${r.ip}</td><td>${r.zone}</td><td>${stB(r.k, true)}</td><td class="mono">${esc(ev.req)}</td><td class="mono">${caFound(f, r)}</td><td class="mut">${r.last}</td></tr>${d.hist === r.key ? hist(r) : ''}`).join('') : `<tr><td colspan="7" class="empty">No hosts match these filters.</td></tr>`}
    </tbody></table></div><div class="foot"><span>Showing ${total ? d.page * PER + 1 : 0}&ndash;${Math.min(total, (d.page + 1) * PER)} of ${fmt(total)} hosts. ${f.manual ? '' : 'Hosts that have always passed are counted above but not listed. '}Click a host to see its history.</span><span class="row"><button class="btn ghost sm" data-act="hp" data-v="-1" ${d.page ? '' : 'disabled'}>Previous</button><span class="tn">Page ${d.page + 1} of ${fmt(pages)}</span><button class="btn ghost sm" data-act="hp" data-v="1" ${d.page < pages - 1 ? '' : 'disabled'}>Next</button></span></div></div></div>`;
  const box = (l, v) => `<div class="inset"><p class="flabel">${l}</p><p class="strongt" style="margin-top:3px">${v}</p></div>`;
  const details = `<div class="stack">
    <div class="inset"><p class="flabel">What the check looks for</p><p style="margin-top:4px;font-size:13px;max-width:70ch">${f.manual ? 'This recommendation cannot be judged automatically. Security Center reports it as a manual check with no output, so someone has to review the host against site policy.' : 'The host is compared with the value the benchmark recommends. Security Center reports the check as passed or failed and returns the value it found on the host.'}</p></div>
    <div class="inset"><p class="flabel">Remediation from the benchmark</p><p style="margin-top:4px;font-size:13px;max-width:70ch">${f.manual ? 'Review the setting on each host and record the outcome outside Assess. Assess shows these checks but does not score them.' : 'Apply the recommended setting through Group Policy or the configuration management baseline. The next audit confirms it.'}</p></div>
    <div class="fgrid">${box('Benchmark', o.b.name + ' ' + o.b.ver)}${box('Check', f.check + ' &middot; ' + esc(ev.sect))}${box('Required value', esc(ev.req))}${box('Source', 'Security Center &middot; plugin ' + f.plugin)}${box('First reported', '03 Nov 2026')}${box('Owner team', TEAMS[f.team] + ' (from the asset inventory)')}</div></div>`;
  return `<div class="ov" data-act="closeModal" data-self><div class="modal" style="max-width:1080px" role="dialog" aria-modal="true" aria-label="Check detail">
    <div class="modal-h"><div class="grow stack" style="gap:6px"><div class="row">${bdg(benchShort(o.b) + ' ' + o.b.ver, 'green')}${bdg('Check ' + f.check)}${f.manual ? bdg('Manual check', 'blue') : ''}${bdg('View only', '', { icon: 'lock' })}${tag('changed')}</div><h2>${esc(f.title)}</h2>
      <p class="mut"><span class="mono">${f.id}</span> &middot; ${esc(e.name)} &middot; ${esc(ev.sect)} &middot; owner ${TEAMS[f.team]}</p></div><button class="xbtn" data-act="closeModal" aria-label="Close">&#10005;</button></div>
    <div class="modal-b"><div class="ltabs"><button class="ltab ${d.tab === 'hosts' ? 'on' : ''}" data-act="ftab" data-v="hosts">Hosts</button><button class="ltab ${d.tab === 'details' ? 'on' : ''}" data-act="ftab" data-v="details">Details</button></div>${d.tab === 'hosts' ? hosts : details}</div></div></div>`;
}
