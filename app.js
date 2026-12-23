'use strict';
/* Rendering loop and click handling. */
const root = document.getElementById('app'), mroot = document.getElementById('modal-root'), toastEl = document.getElementById('toast');
let toastT;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 3600); }

function render() {
  const sc1 = mroot.querySelector('.ov:not(.two) .modal-b'), sc2 = mroot.querySelector('.ov.two .modal-b');
  const keep = [sc1 ? sc1.scrollTop : 0, sc2 ? sc2.scrollTop : 0];
  const filterScroll = root.querySelector('#analytics-filter-panel')?.scrollTop;
  const view = { dashboard: vDashboard, analytics: vAnalytics, assessments: vAssessments, workbench: vWorkbench, datasources: vDataSources, testcases: vTestCases, gbench: vGbench }[S.view] || vPlaceholder;
  root.innerHTML = vShell(view());
  const reportFilters = root.querySelector('#analytics-filter-panel');
  if (reportFilters && filterScroll) reportFilters.scrollTop = filterScroll;
  const m1 = { finding: mFinding, create: mCreate, tool: mTool, tcEdit: mTcEdit, tplEdit: mTplEdit, gbCase: mGbCase, dashboardWidgets: mDashboardWidgets, analyticsHistory: mAnalyticsHistory }[S.modal], m2 = S.modal2 ? { confirm: mConfirm, prompt: mPrompt, addToTpl: mAddToTpl }[S.modal2.type] : null;
  mroot.innerHTML = (m1 ? m1() : '') + (m2 ? m2() : '');
  const n1 = mroot.querySelector('.ov:not(.two) .modal-b'), n2 = mroot.querySelector('.ov.two .modal-b');
  if (n1) n1.scrollTop = keep[0]; if (n2) n2.scrollTop = keep[1];
  document.body.style.overflow = (S.modal || S.modal2) ? 'hidden' : '';
  if (window.lucide) { try { lucide.createIcons(); } catch (_) { try { lucide.createIcons({ icons: lucide.icons }); } catch (__) { } } }
  if (S.focus) { const el = document.getElementById(S.focus.id); if (el) { el.focus({ preventScroll: S.focus.preventScroll }); try { el.setSelectionRange(S.focus.pos, S.focus.pos); } catch (_) { } } S.focus = null; }
}

function togglePrototypeFilterDrawer(state, prefix) {
  const handle = document.getElementById(prefix + '-handle');
  const panel = document.getElementById(prefix + '-panel');
  state.expanded = !state.expanded;
  panel.inert = !state.expanded;
  handle.setAttribute('aria-expanded', state.expanded);
  handle.setAttribute('aria-label', state.expanded ? 'Collapse filters' : 'Expand filters');
  handle.parentElement.classList.toggle('is-open', state.expanded);
  handle.focus();
  return false; // Keep the drawer mounted while it slides.
}

function setPath(path, val) { const p = path.split('.'); let o = S; if (p[0] === 'L') { p.shift(); o = L; } else if (p[0] === 'DS') { p.shift(); o = DS; } while (p.length > 1) o = o[p.shift()]; o[p[0]] = val; }
function loadRepos() { S.form.loading = true; setTimeout(() => { if (S.form && S.modal === 'create') { S.form.loading = false; S.form.fetched = 'just now'; render(); } }, 900); }
function pullToast(e) {
  const st = syncStats(lastSync(e), vf(e).map(f => f.id)), bits = [];
  if (st.nw) bits.push(`${fmt(st.nw)} new`); if (st.fixed) bits.push(`${fmt(st.fixed)} fixed`); if (st.reopen) bits.push(`${fmt(st.reopen)} reopened`); if (st.unchecked) bits.push(`${fmt(st.unchecked)} could not be checked`); if (st.removed) bits.push(`${fmt(st.removed)} removed`);
  toast(`Pull complete: ${bits.join(', ') || 'no changes'}.`);
}

const A = {
  nav(d) { S.view = d.v; S.modal = S.modal2 = null; window.scrollTo(0, 0); },
  openEng(d) { S.eng = d.v; S.view = 'workbench'; S.tab = eng(d.v).type === 'CA' ? 'compliance' : 'posture'; S.q = ''; S.fsev = S.fteam = S.fstat = S.fbench = 'all'; window.scrollTo(0, 0); },
  pendingEng() { toast('This assessment is planned. Its first pull from Tenable.sc has not run yet.'); },
  tab(d) { S.tab = d.v; },
  openFinding(d) { S.eng = engOfF(d.v).id; S.fd = { fid: d.v, tab: 'hosts', zone: d.z || 'all', status: d.k || 'all', page: 0, hist: null }; S.modal = 'finding'; },
  closeModal() { S.modal = S.modal2 = null; },
  closeModal2() { S.modal2 = null; },
  ftab(d) { S.fd.tab = d.v; },
  hf(d) { S.fd[d.k] = d.v; S.fd.page = 0; S.fd.hist = null; },
  hp(d) { S.fd.page += +d.v; S.fd.hist = null; },
  hist(d) { S.fd.hist = S.fd.hist === d.v ? null : d.v; },
  acc(d) { S.acc[d.v] = !S.acc[d.v]; },
  role(d) { S.role = d.v; S.fteam = 'all'; toast(d.v === 'infosec' ? 'Viewing as Infosec / CISO: every finding in the assessment.' : `Viewing as the ${TEAMS[MY_TEAM]} team: only findings on its own assets. Still view only.`); },
  theme() { const now = THEME || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); THEME = now === 'dark' ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', THEME); },
  syncNow() {
    if (!DS.enabled) return toast('The Tenable Nessus integration is paused in Data Sources. Resume it to pull.');
    if (!runSync(S.role === 'infosec' ? 'Infosec (Sync now)' : `${TEAMS[MY_TEAM]} team (Sync now)`, '09:12')) return toast('Tenable.sc has nothing new since the last pull.');
    pullToast(cur());
  },
  syncStrip() {
    if (S.stage >= STG.length - 1) {
      const { role, view, dashboard, analytics } = S;
      init();
      Object.assign(S, { role, dashboard, analytics });
      if (view === 'dashboard' || view === 'analytics') S.view = view;
      toast('Story restarted at Week 1.');
      return;
    }
    if (!DS.enabled) return toast('The Tenable Nessus integration is paused in Data Sources, so the weekly pull did not run.');
    const where = { view: S.view, eng: S.eng, tab: S.tab };
    runSync('Scheduler (weekly pull)', '04:00'); Object.assign(S, where);
    toast(`${STG[S.stage].wk}: ${STG[S.stage].t}.`);
  },
  bell() { toast("You're all caught up."); },
  noop() { toast('Not part of this prototype.'); },
  exportLog() { toast('The export would list every pull and every status change. File download is not wired in this prototype.'); },
  newAssessment() { S.form = { name: '', type: 'VA', repos: { 'DC-Prod': true, Branch: true, DR: true, 'DC-NonProd': true, DMZ: false, 'PCI-CDE': false }, bench: { win: true, rhel: true, ora: false, ios: false }, cont: true, pull: 'Weekly', target: 'web', gbApp: '', gbTesters: '', tpls: {}, loading: true, fetched: '', err: '' }; S.modal = 'create'; loadRepos(); },
  refreshRepos() { loadRepos(); },
  pick(d) { S.form[d.k][d.v] = !S.form[d.k][d.v]; },
  createSubmit() {
    if (S.form.type === 'Greybox') return gbCreateSubmit(S.form);
    const f = S.form, scan = f.type === 'VA' || f.type === 'CA';
    if (!f.name.trim()) { f.err = 'Give the assessment a name.'; return; }
    if (scan && !Object.values(f.repos).some(Boolean)) { f.err = 'Pick at least one repository in the scope section.'; return; }
    S.created.unshift({ id: 'ASM-2026-00' + (++S.seq), name: f.name.trim(), type: f.type, status: 'Planned', dates: '07 Dec 2026 \u2014 ' + (scan && f.cont ? 'continuous' : '24 Dec 2026'), src: scan, f: 0, inst: 0, open: 0 });
    S.modal = null; toast(scan ? `Assessment created. It will pull from Tenable.sc ${f.pull === 'Manual only' ? 'when someone presses "Sync now"' : f.pull.toLowerCase()}.` : 'Assessment created.');
  },
  openTool() { S.modal = 'tool'; }
};

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  if (el.hasAttribute('data-self') && ev.target !== el) return;
  if (el.disabled) return;
  const fn = A[el.dataset.act]; if (!fn) return;
  if (fn(el.dataset, el) !== false) render();
});
document.addEventListener('input', ev => {
  const t = ev.target, b = t.dataset.bind; if (!b || t.type === 'checkbox' || t.tagName === 'SELECT') return;
  setPath(b, t.value);
  if (t.hasAttribute('data-live')) { S.focus = { id: t.id, pos: t.selectionStart }; render(); }
});
document.addEventListener('change', ev => {
  const t = ev.target, b = t.dataset.bind; if (!b) return;
  setPath(b, t.type === 'checkbox' ? t.checked : t.value);
  if (b.startsWith('dashboard.filters.')) S.focus = { id: t.id };
  if (b.startsWith('analytics.filters.')) S.focus = { id: t.id, preventScroll: true };
  if (t.hasAttribute('data-rerender')) render();
});
document.addEventListener('keydown', ev => {
  if (['dashboardWidgets', 'analyticsHistory'].includes(S.modal) && ev.key === 'Tab') {
    const buttons = mroot.querySelectorAll('button:not(:disabled)');
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }
  if (ev.key !== 'Escape') return;
  if (S.modal2) S.modal2 = null;
  else if (S.modal === 'dashboardWidgets') dashboardActions.dashClosePicker();
  else if (S.modal === 'analyticsHistory') analyticsActions.analyticsCloseHistory();
  else if (S.modal) S.modal = null;
  else if (document.querySelector('.dash-widget-menu:popover-open')) return;
  else if (S.view === 'analytics' && document.getElementById('analytics-filter-handle') && analyticsState().expanded) {
    analyticsActions.analyticsToggleFilters();
    return;
  }
  else if (S.view === 'dashboard' && dashState().expanded) {
    dashboardActions.dashToggleFilters();
    return;
  }
  else return;
  render();
});

Object.assign(A, TCA, DSA, GBA, GBRA, dashboardActions, analyticsActions);
initLib(); initGB(); init(); render();
