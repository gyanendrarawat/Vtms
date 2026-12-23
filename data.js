'use strict';
/* Mock data and the sync story. Assess only reads from Tenable.sc: every status below is set by a sync, never by a person. */
const fmt = x => Math.round(x).toLocaleString('en-US');
const pad = (x, l) => String(x).padStart(l, '0');
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ZONES = [
  { id: 'core', name: 'Core data centre', repo: 'DC-Prod', share: .48, hosts: 8600, ip: '10.20', pre: 'MBK-DC1' },
  { id: 'branch', name: 'Branch servers', repo: 'Branch', share: .24, hosts: 4300, ip: '10.88', pre: 'MBK-BR' },
  { id: 'dr', name: 'DR site', repo: 'DR', share: .24, hosts: 4300, ip: '10.60', pre: 'MBK-DR1' },
  { id: 'legacy', name: 'Legacy estate', repo: 'DC-NonProd', share: .04, hosts: 800, ip: '10.9', pre: 'MBK-LEG' }
];
const ZN = Object.fromEntries(ZONES.map(z => [z.id, z]));
const REPOS = [
  { id: 'DC-Prod', hosts: 8600, last: '2 days ago' }, { id: 'Branch', hosts: 4300, last: '3 days ago' }, { id: 'DR', hosts: 4300, last: '5 days ago' },
  { id: 'DC-NonProd', hosts: 800, last: '2 days ago' }, { id: 'DMZ', hosts: 620, last: '1 day ago' }, { id: 'PCI-CDE', hosts: 1140, last: '24 days ago', warn: true }
];
const TEAMS = { infra: 'Infrastructure', network: 'Network Ops', database: 'Database', appdev: 'App Dev', security: 'Security' };
const SEV = { Critical: 'red', High: 'orange', Medium: 'amber', Low: 'green', Info: 'slate' };
const SEVS = ['Critical', 'High', 'Medium', 'Low'];
const TYPE_TONE = { VA: 'blue', CA: 'green', Greybox: 'purple' };
const STATUS_TONE = { Planned: 'amber', 'In Progress': 'blue', Completed: 'green' };
const TYPE_LONG = { VA: 'Vulnerability Assessment (VA)', CA: 'Configuration Audit (CA)', Greybox: 'Greybox Assessment' };

/* Per-host statuses. All of them come from what Tenable.sc reports. */
const ST = {
  open: { label: 'Open', tone: 'red' },
  reopen: { label: 'Reopened', tone: 'purple' },
  auth: { label: 'Open \u00b7 login failed', tone: 'orange' },
  stale: { label: 'Not re-verified', tone: 'amber' },
  manual: { label: 'Needs manual check', tone: 'blue' },
  fixed: { label: 'Fixed', tone: 'emerald' },
  removed: { label: 'Removed from repository', tone: 'slate' }
};
const SK = Object.keys(ST);
const OPENISH = ['open', 'reopen', 'auth', 'stale'];
const CLOSED = ['fixed', 'removed'];
/* CA uses the same host statuses under audit wording. */
const CA_LABEL = { open: 'Failed', reopen: 'Failed again', auth: 'Not audited (login failed)', stale: 'Not audited (no recent scan)', manual: 'Needs manual check', fixed: 'Passed (was failing)', removed: 'Removed' };

const STG = [
  { date: '03 Nov 2026', wk: 'Week 1', t: 'First pull from Tenable.sc', d: 'Every result Tenable.sc reports as open is imported. Nothing is typed in by hand.', note: 'First pull. Every open result in the selected repositories was imported.', ok: true },
  { date: '17 Nov 2026', wk: 'Week 3', t: 'Rescan after Patch Tuesday', d: 'Rows that Tenable.sc rechecked turn Fixed on their own. Branch logins failed, so those checks could not run.', note: 'DC-Prod and Branch were scanned. Branch logins failed on most hosts, so patch and configuration checks could not run there. The DR scanner was unreachable.', ok: false },
  { date: '08 Dec 2026', wk: 'Week 6', t: 'Branch logins work again, DR goes quiet', d: 'Branch hosts are checked and most turn Fixed. DR has not been scanned for 30+ days, so its rows are flagged "Not re-verified".', note: 'Branch was scanned with working logins. DR has not been scanned since 03 Nov.', ok: false },
  { date: '22 Dec 2026', wk: 'Week 8', t: 'New hosts appear and a fix comes undone', d: '120 new servers in DC-Prod join the assessment automatically. Some fixed rows reopen after a server image was restored.', note: '120 hosts are new in DC-Prod. Some rows fixed in November were seen again after a server image was restored.', ok: true },
  { date: '05 Jan 2027', wk: 'Week 10', t: 'DR scanner is back, legacy hosts are gone', d: 'DR is scanned again and its fixes are confirmed. Legacy hosts no longer appear in the repository.', note: 'DR was scanned for the first time since 03 Nov. Tenable.sc no longer reports the legacy hosts in DC-NonProd.', ok: true }
];

/* A finding holds "cohorts" per zone: groups of hosts that share a status and a history. Each host keeps a fixed index, so its history is stable across syncs. */
function mkF(id, sev, title, plugin, total, team, o = {}) {
  const c = {}; let used = 0;
  ZONES.forEach((zn, i) => { const n = i === ZONES.length - 1 ? total - used : Math.round(total * zn.share); used += n; c[zn.id] = n > 0 ? [{ k: o.manual ? 'manual' : 'open', n, s: 0, h: [[0, o.manual ? 'manual' : 'open']] }] : []; });
  return Object.assign({ id, sev, title, plugin, team, fix: false, local: false, rate: .95, port: '445/tcp', cvss: null, cve: [], c }, o);
}

function build() {
  const va = {
    id: 'ASM-2026-0031', name: 'FY26 Q3 Infrastructure VA', type: 'VA', status: 'In Progress', start: '03 Nov 2026', pull: 'Weekly', repos: ['DC-Prod', 'Branch', 'DR', 'DC-NonProd'], trend: {},
    findings: [
      mkF('F-1001', 'Critical', 'Windows Server cumulative security update missing (November 2026)', 245117, 8400, 'infra', { fix: true, local: true, cvss: 9.8, cve: ['CVE-2026-41120', 'CVE-2026-41133'], desc: 'The remote Windows host is missing the November 2026 cumulative update. It is affected by multiple vulnerabilities, including remote code execution in the SMB server service.', sol: 'Apply the November 2026 cumulative update through WSUS or SCCM and restart the host.' }),
      mkF('F-1002', 'Critical', 'OpenSSL 3.0.x < 3.0.16 multiple vulnerabilities', 241903, 3100, 'infra', { fix: true, local: true, cvss: 9.1, cve: ['CVE-2026-2511'], port: '443/tcp', desc: 'The version of OpenSSL installed on the remote host is earlier than 3.0.16 and is affected by multiple vulnerabilities.', sol: 'Upgrade to OpenSSL 3.0.16 or later using the distribution package.' }),
      mkF('F-1003', 'Critical', 'Cisco IOS XE web UI privilege escalation', 239114, 86, 'network', { fix: true, cvss: 10.0, cve: ['CVE-2026-20198'], port: '443/tcp', desc: 'The web UI of the remote Cisco IOS XE device allows an unauthenticated attacker to create a privileged account.', sol: 'Upgrade to a fixed IOS XE release and turn off the HTTP server on internet-facing interfaces.' }),
      mkF('F-1004', 'High', 'Apache Tomcat 9.0.x < 9.0.98 remote code execution', 240877, 640, 'appdev', { fix: true, local: true, cvss: 8.1, cve: ['CVE-2026-24813'], port: '8443/tcp' }),
      mkF('F-1005', 'High', 'SMB signing not required', 57608, 5200, 'infra', { cvss: 5.3, desc: 'Signing is not required on the remote SMB server. An unauthenticated remote attacker can exploit this to conduct man-in-the-middle attacks.', sol: 'Enforce message signing in the host configuration ("Microsoft network server: Digitally sign communications (always)").' }),
      mkF('F-1006', 'High', 'Oracle Database Server critical patch update (October 2026)', 243560, 380, 'database', { fix: true, local: true, cvss: 8.8, port: '1521/tcp' }),
      mkF('F-1007', 'High', 'SSL certificate expired', 15901, 212, 'appdev', { fix: true, cvss: 5.3, port: '443/tcp' }),
      mkF('F-1008', 'Medium', 'TLS version 1.0 protocol detection', 104743, 1950, 'network', { cvss: 6.5, port: '443/tcp' }),
      mkF('F-1009', 'Medium', 'SSH weak algorithms supported', 90317, 2400, 'infra', { fix: true, cvss: 4.3, port: '22/tcp' }),
      mkF('F-1010', 'Medium', 'VMware Tools 12.x < 12.5.1 privilege escalation', 242118, 1120, 'infra', { fix: true, local: true, cvss: 6.7, port: '0/tcp' }),
      mkF('F-1011', 'Medium', 'Microsoft SQL Server unsupported version detection', 73756, 44, 'database', { cvss: 6.0, port: '1433/tcp' }),
      mkF('F-1012', 'Low', 'ICMP timestamp request remote date disclosure', 10114, 9800, 'network', { cvss: 2.1, cve: ['CVE-1999-0524'], port: '0/icmp' })
    ]
  };
  const ca = {
    id: 'ASM-2026-0032', name: 'FY26 Server Hardening Audit', type: 'CA', status: 'In Progress', start: '03 Nov 2026', pull: 'Weekly', repos: ['DC-Prod', 'Branch', 'DR', 'DC-NonProd'], trend: {},
    benchmarks: [
      { id: 'win', name: 'CIS Microsoft Windows Server 2022 L1', ver: 'v3.0.0', hosts: 9200, checks: 338, base: 81, max: 95 },
      { id: 'rhel', name: 'CIS Red Hat Enterprise Linux 9 L1', ver: 'v2.0.0', hosts: 6400, checks: 271, base: 84, max: 96 },
      { id: 'ora', name: 'CIS Oracle Database 19c', ver: 'v1.2.0', hosts: 1500, checks: 112, base: 77, max: 91 }
    ],
    findings: [
      mkF('C-2001', 'High', "Ensure 'Enforce password history' is set to '24 or more password(s)'", 1004417, 1380, 'infra', { fix: true, local: true, bench: 'win', check: '1.1.1', port: 'local' }),
      mkF('C-2002', 'High', "Ensure 'Accounts: Guest account status' is set to 'Disabled'", 1004452, 412, 'infra', { fix: true, local: true, bench: 'win', check: '2.3.1.1', port: 'local' }),
      mkF('C-2003', 'Medium', "Ensure 'Configure SMB v1 server' is set to 'Disabled'", 1004611, 2260, 'infra', { fix: true, local: true, bench: 'win', check: '18.4.2', port: 'local' }),
      mkF('C-2004', 'Medium', "Ensure 'Network security: LAN Manager authentication level' refuses LM and NTLM", 1004530, 3140, 'infra', { local: true, bench: 'win', check: '2.3.11.7', port: 'local' }),
      mkF('C-2005', 'High', 'Ensure sshd PermitRootLogin is disabled', 1007120, 890, 'infra', { fix: true, local: true, bench: 'rhel', check: '5.1.20', port: 'local' }),
      mkF('C-2006', 'Medium', 'Ensure password expiration is configured', 1007188, 1720, 'infra', { fix: true, local: true, bench: 'rhel', check: '5.4.1.1', port: 'local' }),
      mkF('C-2007', 'Medium', 'Ensure auditd service is enabled and active', 1007231, 640, 'infra', { fix: true, local: true, bench: 'rhel', check: '6.2.1.2', port: 'local' }),
      mkF('C-2008', 'High', "Ensure 'REMOTE_LOGIN_PASSWORDFILE' is set to 'NONE'", 1009044, 310, 'database', { local: true, bench: 'ora', check: '2.2.5', port: 'local' }),
      mkF('C-2009', 'Medium', "Ensure 'SEC_MAX_FAILED_LOGIN_ATTEMPTS' is '3' or less", 1009061, 280, 'database', { fix: true, local: true, bench: 'ora', check: '2.2.9', port: 'local' }),
      mkF('C-2010', 'Medium', 'Ensure GPG keys are configured', 1007044, 6400, 'infra', { manual: true, local: true, bench: 'rhel', check: '1.2.1', port: 'local' }),
      mkF('C-2011', 'Medium', 'Ensure package manager repositories are configured', 1007045, 6400, 'infra', { manual: true, local: true, bench: 'rhel', check: '1.2.2', port: 'local' })
    ]
  };
  return [va, ca];
}


/* ---------- state ---------- */
let ENG, S, THEME = null, REC = null;
const fsum = (f, keys, zone) => ZONES.reduce((a, z) => (zone && z.id !== zone) ? a : a + f.c[z.id].reduce((b, co) => keys.includes(co.k) ? b + co.n : b, 0), 0);
const ftot = f => fsum(f, SK);
const esum = (e, keys, zone) => e.findings.reduce((a, f) => a + fsum(f, keys, zone), 0);
const eng = id => ENG.find(e => e.id === id);
const cur = () => eng(S.eng);
const findF = id => { for (const e of ENG) { const f = e.findings.find(x => x.id === id); if (f) return f; } return null; };
const engOfF = id => ENG.find(e => e.findings.some(x => x.id === id));

function move(f, zone, from, to, frac = 1) {
  let tot = 0; const list = f.c[zone];
  for (const co of [...list]) {
    if (co.k !== from || !co.n) continue;
    const c = Math.round(co.n * frac); if (!c) continue;
    co.n -= c; list.push({ k: to, n: c, s: co.s + co.n, h: [...co.h, [S.stage, to]] }); tot += c;
  }
  f.c[zone] = list.filter(co => co.n > 0);
  if (tot && REC) REC.push({ fid: f.id, zone, from, to, n: tot });
  return tot;
}
function addNew(f, zone, n) {
  const list = f.c[zone], start = list.reduce((a, co) => Math.max(a, co.s + co.n), 0);
  list.push({ k: 'open', n, s: start, h: [[S.stage, 'open']], fresh: true });
  if (REC) REC.push({ fid: f.id, zone, from: null, to: 'open', n });
}

const APPLY = {
  1(e) { e.findings.forEach(f => { if (f.fix) { move(f, 'core', 'open', 'fixed', f.rate); if (!f.local) move(f, 'branch', 'open', 'fixed', f.rate); } if (f.local) move(f, 'branch', 'open', 'auth', 1); }); },
  2(e) { e.findings.forEach(f => { if (f.fix) move(f, 'branch', 'auth', 'fixed', f.rate); move(f, 'branch', 'auth', 'open', 1); move(f, 'dr', 'open', 'stale', 1); }); },
  3(e) {
    let re = 0;
    e.findings.forEach(f => {
      if (f.manual) return;
      addNew(f, 'core', f.fix ? Math.min(120, Math.round(ftot(f) * 0.012) + 6) : Math.min(120, Math.round(ftot(f) * 0.02) + 4));
      if (f.fix && f.local && re < 2) { move(f, 'core', 'fixed', 'reopen', 0.03); re++; }
    });
  },
  4(e) { e.findings.forEach(f => { if (f.fix) move(f, 'dr', 'stale', 'fixed', f.rate); move(f, 'dr', 'stale', 'open', 1); [...OPENISH, 'manual'].forEach(k => move(f, 'legacy', k, 'removed', 1)); }); }
};

const zoneHosts = z => z.id === 'core' ? z.hosts + (S.stage >= 3 ? 120 : 0) : z.id === 'legacy' ? (S.stage >= 4 ? 0 : z.hosts) : z.hosts;
const scopeHosts = () => ZONES.reduce((a, z) => a + zoneHosts(z), 0);

function recordSync(e, by, time, changes) {
  S.syncs.unshift({ id: 'SYN-' + pad(++S.seq, 4), eng: e.id, stage: S.stage, date: STG[S.stage].date, time, by, repos: e.repos.join(', '), changes, note: STG[S.stage].note, ok: STG[S.stage].ok, hosts: scopeHosts() });
  e.trend[S.stage] = Object.fromEntries(e.findings.map(f => [f.id, fsum(f, OPENISH)]));
  e.snap = e.snap || {};
  e.snap[S.stage] = Object.fromEntries(e.findings.map(f => [f.id, { fail: fsum(f, ['open', 'reopen']), na: fsum(f, ['auth', 'stale']), rem: fsum(f, ['removed']) }]));
}
function runSync(by, time) {
  if (S.stage >= STG.length - 1) return false;
  S.stage++;
  ENG.forEach(e => { REC = []; APPLY[S.stage](e); recordSync(e, by, time, REC); REC = null; });
  return true;
}
function syncStats(s, fids) {
  const r = { nw: 0, fixed: 0, reopen: 0, unchecked: 0, still: 0, removed: 0, manual: 0 };
  s.changes.forEach(c => {
    if (fids && !fids.includes(c.fid)) return;
    if (c.to === 'manual') r.manual += c.n; else if (c.from === null) r.nw += c.n; else if (c.to === 'fixed') r.fixed += c.n; else if (c.to === 'reopen') r.reopen += c.n;
    else if (c.to === 'auth' || c.to === 'stale') r.unchecked += c.n; else if (c.to === 'removed') r.removed += c.n; else if (c.to === 'open') r.still += c.n;
  });
  return r;
}
const syncAt = (e, stage) => S.syncs.find(s => s.eng === e.id && s.stage === stage);
const lastSync = e => S.syncs.find(s => s.eng === e.id);

function init() {
  ENG = build();
  S = { view: 'assessments', eng: null, tab: 'posture', stage: 0, role: 'infosec', modal: null, modal2: null, fd: null, q: '', fsev: 'all', fteam: 'all', fstat: 'all', syncs: [], acc: {}, seq: 40, created: [], form: null, focus: null };
  ENG.forEach(e => {
    const ch = []; e.findings.forEach(f => ZONES.forEach(z => { const n = fsum(f, SK, z.id); if (n) ch.push({ fid: f.id, zone: z.id, from: null, to: f.manual ? 'manual' : 'open', n }); }));
    recordSync(e, 'Infosec (assessment created)', '10:30', ch);
  });
}

/* Coverage per zone, driven by the story stage. */
function cov(e, z) {
  const s = S.stage, d = STG[s].date, hosts = zoneHosts(z);
  if (z.id === 'core') return { hosts, scanned: hosts - 40, cred: 98, last: d, tone: 'emerald', note: 'Healthy', added: s === 3 ? 120 : 0 };
  if (z.id === 'branch') return s === 1 ? { hosts, scanned: 4250, cred: 3, last: d, tone: 'orange', note: 'Logins failing' } : { hosts, scanned: 4260, cred: 97, last: d, tone: 'emerald', note: 'Healthy' };
  if (z.id === 'dr') {
    if (s === 0 || s === 4) return { hosts, scanned: 4240, cred: 96, last: d, tone: 'emerald', note: 'Healthy' };
    return { hosts, scanned: 0, cred: 0, last: '03 Nov 2026', tone: s === 1 ? 'orange' : 'amber', note: s === 1 ? 'Scanner unreachable since 11 Nov' : 'Not scanned for 30+ days' };
  }
  return s >= 4 ? { hosts, scanned: 0, cred: 0, last: STG[3].date, tone: 'slate', note: 'No longer reported by Tenable.sc', removed: 800 } : { hosts, scanned: 790, cred: 95, last: d, tone: 'emerald', note: 'Healthy' };
}

/* Host rows are generated on demand from the cohorts, so thousands of hosts never hit the DOM. */
function segs(f, zone, status) {
  const out = [];
  ZONES.forEach(z => {
    if (zone !== 'all' && zone !== z.id) return;
    [...f.c[z.id]].sort((a, b) => SK.indexOf(a.k) - SK.indexOf(b.k) || a.s - b.s).forEach(co => { if (status === 'all' || status === co.k) out.push({ z, co, k: co.k, n: co.n }); });
  });
  return out;
}
const hostName = (z, i) => z.id === 'branch' ? `${z.pre}${pad(Math.floor(i / 5) + 1, 3)}-SRV-${pad(i % 5 + 1, 2)}` : `${z.pre}-SRV-${pad(i + 1, 4)}`;
function hostRow(f, e, seg, j) {
  const i = seg.co.s + j, z = seg.z, k = seg.k, h = seg.co.h, lastEv = h[h.length - 1][0];
  const last = (k === 'open' || k === 'reopen') ? cov(e, z).last : k === 'stale' ? '03 Nov 2026' : STG[Math.max(0, lastEv - 1)].date;
  const cred = k === 'auth' ? 'Failed' : k === 'stale' ? 'Not scanned' : k === 'removed' ? '\u2014' : f.local ? 'Worked' : 'Not needed';
  return { key: z.id + ':' + i, name: hostName(z, i), ip: `${z.ip}.${Math.floor(i / 250) + 4}.${i % 250 + 4}`, zone: z.name, repo: z.repo, k, first: STG[h[0][0]].date, last, cred, h, fresh: seg.co.fresh };
}
/* Hosts with the most open findings, worked out from the same cohorts. */
function topHosts(findings) {
  const out = [];
  ZONES.forEach(z => { for (let i = 0; i < 3; i++) {
    let n = 0, crit = 0;
    findings.forEach(f => { const co = f.c[z.id].find(c => i >= c.s && i < c.s + c.n); if (co && OPENISH.includes(co.k)) { n++; if (f.sev === 'Critical') crit++; } });
    if (n) out.push({ name: hostName(z, i), zone: z.name, n, crit });
  } });
  return out.sort((a, b) => b.n - a.n || b.crit - a.crit).slice(0, 5);
}
