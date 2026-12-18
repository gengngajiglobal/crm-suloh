/* CRM Carian Surau — aplikasi (HTML/JS biasa + Supabase) */
'use strict';

var VERSION = '1.5.2';
var M = {
  kategori: [],                       // Kawasan: dibina daripada orgs.category dalam data (deriveMeta)
  hubungan: ['Baru', 'Aktif', 'Cold', 'VIP'],
  status: ['Kenalan baru', 'Potensi', 'Tunggu lulus', 'Confirm', 'Selesai', 'Reject'],
  closed: ['Confirm', 'Reject', 'Selesai'],
  priority: ['Segera', 'Sederhana', 'Hold'],
  assignee: ['Saya', 'Boss'],
  program: ['Suloh Percuma', 'Suloh Lanjutan', 'Projek 585'],
  jenis: ['Surau / Masjid', 'Agensi'],
  channel: ['Call', 'WhatsApp', 'E-mel', 'Meeting', 'Surat', 'Lain-lain'],
  docType: ['Proposal', 'Surat', 'Deck', 'Quotation', 'Lain-lain'],
  docStatus: ['Draf', 'Semakan', 'Lulus', 'Dihantar'],
  sentMethod: ['E-mel', 'Serahan tangan', 'WhatsApp', 'Pos'],
  taskStatus: ['Belum', 'Dalam proses', 'Selesai'],
  sebabReject: ['Tiada jawapan selepas 5 kali cuba', 'Tiada bajet', 'Tidak berminat', 'Masa tidak sesuai', 'Sudah ada penyedia lain', 'Nombor invalid', 'Lain-lain']
};
var TABLES = ['orgs', 'contacts', 'projects', 'meetings', 'meeting_contacts', 'documents', 'tasks', 'interactions', 'inbox', 'templates', 'wa_templates', 'app_settings'];
var D = {}; TABLES.forEach(function (t) { D[t] = []; });
var S = { route: ['dashboard'], f: { ocat: '', orel: '', oq: '', oarch: '', opic: '', ppic: '', ppr: 'Semua', pcat: '', pprog: '', tassign: '', tshowdone: false, dstatus: '', dtype: '', ishow: false }, cal: null };
var sb = null;

// ---------- util ----------
function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function $(s, el) { return (el || document).querySelector(s); }
function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
function cv(v) { return v.indexOf('--') === 0 ? 'var(' + v + ')' : v; }
function badge(text, pair) { return '<span class="badge" style="background:' + cv(pair ? pair[0] : '--grey-bg') + ';color:' + cv(pair ? pair[1] : '--soft') + '">' + h(text) + '</span>'; }
var SC = { 'Kenalan baru': ['--teal-bg', '--teal'], 'Potensi': ['--amber-bg', '--amber'], 'Tunggu lulus': ['--blue-bg', '--blue'], 'Confirm': ['--green-bg', '--green'], 'Selesai': ['--lime-bg', '--lime-ink'], 'Reject': ['--grey-bg', '--soft'] };
var DOT = { 'Kenalan baru': '#5FC4C4', 'Potensi': '#E9B949', 'Tunggu lulus': '#6FA8E8', 'Confirm': '#4CB782', 'Selesai': '#C3D94A', 'Reject': '#A3A8A4' };
var ODDS = { 'Kenalan baru': 0.1, 'Potensi': 0.3, 'Tunggu lulus': 0.6, 'Confirm': 0.9, 'Selesai': 1, 'Reject': 0 };
var PC = { Segera: ['--red-bg', '--red'], Sederhana: ['--amber-bg', '--amber'], Hold: ['--hold-bg', '--hold'] };
var RC = { Baru: ['--grey-bg', '--soft'], Aktif: ['--green-bg', '--green'], Cold: ['--blue-bg', '--blue'], VIP: ['--amber-bg', '--amber'] };
var DSC = { 'Draf': ['--grey-bg', '--soft'], 'Semakan': ['--amber-bg', '--amber'], 'Lulus': ['--blue-bg', '--blue'], 'Dihantar': ['--green-bg', '--green'] };
var TSC = { 'Belum': ['--grey-bg', '--soft'], 'Dalam proses': ['--blue-bg', '--blue'], 'Selesai': ['--green-bg', '--green'] };
function sB(s) { return badge(s, SC[s]); }
function pB(p) { return p ? badge(p, PC[p]) : ''; }
var BULAN = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
function pad(n) { return String(n).padStart(2, '0'); }
function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function today() { return isoDate(new Date()); }
function addDays(iso, n) { var p = iso.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); d.setDate(d.getDate() + n); return isoDate(d); }
function dpart(v) { return v ? String(v).slice(0, 10) : ''; }          // tarikh dari date / timestamptz
function localDT(v) { if (!v) return ''; var d = new Date(v); return isNaN(d) ? '' : isoDate(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function dLocal(v) { if (!v) return ''; var d = new Date(v); return isNaN(d) ? dpart(v) : isoDate(d); }
function fmt(v) { var s = dpart(v); if (!s) return '—'; var p = s.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
function fmtS(v) { var s = dpart(v); if (!s) return '—'; var p = s.split('-'); return p[2] + '/' + p[1]; }
function fmtT(v) { if (!v) return ''; var d = new Date(v); return isNaN(d) ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function fmtDT(v) { if (!v) return '—'; var d = new Date(v); return isNaN(d) ? fmt(v) : fmt(isoDate(d)) + ' ' + fmtT(v); }
function daysSince(v) { if (!v) return null; var d = new Date(v); return isNaN(d) ? null : Math.floor((Date.now() - d.getTime()) / 864e5); }
function rm(n) { return n == null || n === '' ? '—' : 'RM' + Number(n).toLocaleString('en-MY'); }
function waLink(tel) { var d = String(tel || '').replace(/\D/g, ''); if (!d) return ''; if (d[0] === '0') d = '6' + d; else if (d[0] === '1' && d.length >= 9 && d.length <= 10) d = '60' + d; return 'https://wa.me/' + d; }
function opts(list, sel, blank) { return (blank != null ? '<option value="">' + h(blank) + '</option>' : '') + list.map(function (x) { var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x; return '<option value="' + h(v) + '"' + (String(v) === String(sel == null ? '' : sel) ? ' selected' : '') + '>' + h(l) + '</option>'; }).join(''); }
function toast(msg, err) { var t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500); }
function byId(t, id) { for (var i = 0; i < D[t].length; i++) if (D[t][i].id === id) return D[t][i]; return null; }
function orgOf(id) { return byId('orgs', id); }
function projOf(id) { return byId('projects', id); }
function orgName(id) { var o = orgOf(id); return o ? o.name : '(tiada)'; }
function closed(p) { return M.closed.indexOf(p.status) >= 0; }
function quiet(p) { var d = daysSince(p.last_activity); return !closed(p) && d != null && d > 30; }
function noFU(p) { return !closed(p) && !p.next_followup; }
function aiOn() { return !!(window.PRM_CONFIG && window.PRM_CONFIG.ai === true); }
// Surau dibuang (orgs.archived_at) tidak dikira dalam dashboard, pipeline, tindakan, kalendar dan laporan.
function archivedSet() { var a = {}; D.orgs.forEach(function (o) { if (o.archived_at) a[o.id] = 1; }); return a; }
function isArchivedOrg(orgId) { var o = orgOf(orgId); return !!(o && o.archived_at); }
function activeProjects() { var a = archivedSet(); return D.projects.filter(function (p) { return !a[p.org_id]; }); }
/** Jalankan fn dengan D yang mengecualikan surau dibuang serta projek, tindakan, meeting, dokumen dan log mereka. */
function withActive(fn) {
  var a = archivedSet(), pid = {}, keep = {};
  var V = { orgs: D.orgs.filter(function (o) { return !a[o.id]; }), projects: activeProjects() };
  V.projects.forEach(function (p) { pid[p.id] = 1; });
  var okOrg = function (x) { return !x.org_id || !a[x.org_id]; };
  V.tasks = D.tasks.filter(function (x) { return !x.project_id || pid[x.project_id]; });
  V.meetings = D.meetings.filter(okOrg); V.documents = D.documents.filter(okOrg); V.interactions = D.interactions.filter(okOrg);
  Object.keys(V).forEach(function (k) { keep[k] = D[k]; D[k] = V[k]; });
  try { return fn(); } finally { Object.keys(keep).forEach(function (k) { D[k] = keep[k]; }); }
}
/** Jenis tempat; kosong / tak dikenali → Surau / Masjid. */
function jenisOf(o) { return o && o.jenis === 'Agensi' ? 'Agensi' : 'Surau / Masjid'; }
/** Kawasan = nilai orgs.category yang ada dalam data (tersusun). */
function deriveMeta() { var s = {}; D.orgs.forEach(function (o) { var c = String(o.category || '').trim(); if (c) s[c] = 1; }); M.kategori = Object.keys(s).sort(function (a, b) { return a.localeCompare(b); }); }
function sortBy(arr, key, desc) { return arr.slice().sort(function (a, b) { var x = String(a[key] || ''), y = String(b[key] || ''); return desc ? y.localeCompare(x) : x.localeCompare(y); }); }
function projectsOf(orgId) { return D.projects.filter(function (p) { return p.org_id === orgId; }); }
function contactsOf(orgId) { return D.contacts.filter(function (c) { return c.org_id === orgId; }); }
function participants(meetingId) { return D.meeting_contacts.filter(function (x) { return x.meeting_id === meetingId; }).map(function (x) { return byId('contacts', x.contact_id); }).filter(Boolean); }
function cleanObj(o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = o[k] === '' ? null : o[k]; }); return r; }

// ---------- data ----------
async function fetchAll(t) {
  var out = [], from = 0, size = 1000;
  for (;;) {
    var res = await sb.from(t).select('*').range(from, from + size - 1);
    if (res.error) throw res.error;
    out = out.concat(res.data || []);
    if (!res.data || res.data.length < size) return out;
    from += size;
  }
}
function stamp() { var n = new Date(); S.loadedAt = pad(n.getHours()) + ':' + pad(n.getMinutes()); }
async function loadAll() { var r = await Promise.all(TABLES.map(fetchAll)); TABLES.forEach(function (t, i) { D[t] = r[i]; }); deriveMeta(); stamp(); }
async function reload(ts) { var r = await Promise.all(ts.map(fetchAll)); ts.forEach(function (t, i) { D[t] = r[i]; }); deriveMeta(); stamp(); render(); }
async function ins(t, rows) { var res = await sb.from(t).insert(rows).select(); if (res.error) throw res.error; return res.data; }
async function upd(t, id, patch) { var res = await sb.from(t).update(patch).eq('id', id).select(); if (res.error) throw res.error; return res.data; }
async function del(t, col, val) { var res = await sb.from(t).delete().eq(col, val); if (res.error) throw res.error; }
async function run(fn, okMsg, tables) {
  try { await fn(); if (okMsg) toast(okMsg); await reload(tables || TABLES); return true; }
  catch (e) { toast(friendlyErr(e), true); unbusy(); return false; }
}
function friendlyErr(e) {
  var m = (e && (e.message || e.error_description)) || String(e);
  if (/JWT|session|not authenticated/i.test(m)) return 'Sesi tamat. Sila log masuk semula.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Tiada sambungan internet. Cuba lagi.';
  return 'Ralat: ' + m;
}
function unbusy() { $$('[data-busy]').forEach(function (b) { b.disabled = false; b.removeAttribute('data-busy'); }); }

// ---------- tema ----------
var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
var MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
function theme() { return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
function paintTheme() { var d = theme() === 'dark'; $('#theme-knob').innerHTML = d ? MOON : SUN; $('#theme-label').textContent = d ? 'Gelap' : 'Cerah'; $('#theme-btn').setAttribute('aria-label', d ? 'Tema gelap aktif. Tukar ke tema cerah' : 'Tema cerah aktif. Tukar ke tema gelap'); }
function toggleTheme() { var t = theme() === 'dark' ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', t); try { localStorage.setItem('crm-theme', t); } catch (e) {} paintTheme(); }

// ---------- navigasi ----------
var NAV = [
  ['dashboard', 'Dashboard', '<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>'],
  ['inbox', 'Peti Conteng', '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'],
  ['orgs', 'Surau / Masjid', '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M9 10h.01M15 10h.01"/>'],
  ['agensi', 'Agensi', '<path d="M3 8h18v12H3zM8 8V5h8v3M3 13h18M12 12v2"/>'],
  ['pipeline', 'Pipeline Projek', '<path d="M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z"/>'],
  ['calendar', 'Kalendar', '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>'],
  ['tasks', 'Tindakan', '<path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'],
  ['docs', 'Dokumen', '<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/>'],
  ['settings', 'Tetapan', '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'],
  ['report', 'Laporan', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>']
];
var PARENT = { org: 'orgs', project: 'pipeline', meeting: 'calendar', meetings: 'calendar', search: '' };
function parseRoute() { var r = (location.hash || '#/dashboard').replace(/^#\/?/, '').split('/').map(decodeURIComponent); S.route = r[0] ? r : ['dashboard']; }
function go() { location.hash = '#/' + Array.prototype.slice.call(arguments).map(encodeURIComponent).join('/'); }

function render() {
  var cur = S.route[0], navOn = PARENT[cur] != null ? PARENT[cur] : cur;
  if (cur === 'org' && jenisOf(orgOf(S.route[1])) === 'Agensi') navOn = 'agensi';
  $('#nav').innerHTML = withActive(function () { return NAV.map(function (n) {
    var badgeN = n[0] === 'inbox' ? D.inbox.filter(function (x) { return x.status === 'Belum disusun'; }).length : n[0] === 'tasks' ? D.tasks.filter(function (x) { return x.status !== 'Selesai'; }).length : 0;
    return '<button type="button" data-go="' + n[0] + '"' + (n[0] === navOn ? ' aria-current="page"' : '') + ' title="' + h(n[1]) + (badgeN ? ' (' + badgeN + ')' : '') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + n[2] + '</svg><span class="nl">' + h(n[1]) + '</span>' + (badgeN ? '<span class="navcount" aria-label="' + badgeN + (n[0] === 'inbox' ? ' belum disusun' : ' belum selesai') + '">' + badgeN + '</span>' : '') + '</button>';
  }).join(''); });
  $('#app').classList.toggle('is-dash', cur === 'dashboard' || !S.route[0]);
  $('#sidefoot').textContent = 'v' + VERSION;
  paintTheme();
  var V = { dashboard: vDash, inbox: vInbox, orgs: vOrgs, agensi: vOrgs, org: vOrg, pipeline: vPipe, project: vProject, meetings: vCal, meeting: vMeeting, tasks: vTasks, docs: vDocs, calendar: vCal, search: vSearch, settings: vSettings, report: vReport }[cur];
  var scoped = !V || ['dashboard', 'pipeline', 'tasks', 'calendar', 'meetings', 'report'].indexOf(cur) >= 0; V = V || vDash;
  var el = $('#main');
  try { el.innerHTML = scoped ? withActive(function () { return V.apply(null, S.route.slice(1)); }) : V.apply(null, S.route.slice(1)); }
  catch (e) { console.error(e); el.innerHTML = '<div class="empty">Ralat memaparkan halaman: ' + h(e.message) + '</div>'; }
}
function header(sub, title, right) { return '<header class="head"><div><div class="sub">' + sub + '</div><h1>' + title + '</h1></div><div class="filters">' + (right || '') + '</div></header>'; }
function kpi(label, v, sub, color, act) { return '<' + (act ? 'button type="button" ' + act : 'div') + ' class="kpi"><span class="sub">' + h(label) + '</span><span class="v" style="color:' + color + '">' + v + '</span><span style="font-size:0.75rem;color:var(--faint)">' + h(sub) + '</span></' + (act ? 'button' : 'div') + '>'; }
function link(view, id, text, style) { return '<a href="#/' + view + '/' + encodeURIComponent(id) + '" style="color:var(--ink);text-decoration:none;font-weight:600;' + (style || '') + '">' + h(text) + '</a>'; }

// ---------- aktiviti (timeline) ----------
function activities(filter) {
  var A = [];
  D.meetings.forEach(function (m) { if (filter(m)) A.push({ at: m.meeting_at, kind: 'M', color: ['--purple-bg', '--purple'], title: m.title, body: m.summary || (new Date(m.meeting_at) > new Date() ? 'Dijadualkan' : ''), org: m.org_id, proj: m.project_id, href: '#/meeting/' + m.id }); });
  D.interactions.forEach(function (x) { if (filter(x)) A.push({ at: x.happened_at, kind: x.channel === 'Status' ? 'S' : 'L', color: x.channel === 'Status' ? ['--grey-bg', '--soft'] : ['--blue-bg', '--blue'], title: x.channel, body: x.summary, org: x.org_id, proj: x.project_id }); });
  D.documents.forEach(function (d) { if (filter(d)) A.push({ at: d.updated_at || d.created_at, kind: 'D', color: ['--amber-bg', '--amber'], title: d.doc_type + ': ' + d.title, body: d.status + (d.reference_no ? ' · Ruj. ' + d.reference_no : ''), org: d.org_id, proj: d.project_id }); });
  D.tasks.forEach(function (t) { var p = projOf(t.project_id); if (filter(Object.assign({ org_id: p && p.org_id }, t))) A.push({ at: t.done_at || t.created_at, kind: 'T', color: ['--green-bg', '--green'], title: t.status === 'Selesai' ? 'Tindakan selesai' : 'Tindakan baharu', body: t.description + (t.due_date ? ' · ' + fmtS(t.due_date) : ''), org: p && p.org_id, proj: t.project_id }); });
  return A.sort(function (a, b) { return String(b.at || '').localeCompare(String(a.at || '')); });
}
function timeline(A, showOrg) {
  if (!A.length) return '<div class="empty">Belum ada aktiviti</div>';
  return '<ol class="tl">' + A.map(function (a) {
    var p = a.proj && projOf(a.proj);
    return '<li><span class="ic" style="background:' + cv(a.color[0]) + ';color:' + cv(a.color[1]) + '" aria-hidden="true">' + a.kind + '</span><div style="min-width:0"><div class="meta"><span class="mono">' + fmtDT(a.at) + '</span>' +
      (showOrg && a.org ? '· ' + link('org', a.org, orgName(a.org), 'font-weight:600') : '') + (p ? ' <a class="tag" href="#/project/' + p.id + '" style="text-decoration:none">' + h(p.title) + '</a>' : '') + '</div>' +
      '<div style="font-weight:600;margin-top:2px">' + (a.href ? '<a href="' + a.href + '" style="color:var(--ink)">' + h(a.title) + '</a>' : h(a.title)) + '</div>' + (a.body ? '<div class="body" style="color:var(--soft)">' + h(a.body) + '</div>' : '') + '</div></li>';
  }).join('') + '</ol>';
}

// ---------- Dashboard ----------
var HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'], HARI3 = ['AHD', 'ISN', 'SEL', 'RAB', 'KHA', 'JUM', 'SAB'];
var ICO = {
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5"/></svg>'
};
function daysLate(iso) { var p = iso.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]); return Math.round((new Date(today() + 'T00:00:00') - d) / 864e5); }
function primaryPhone(orgId) { var c = contactsOf(orgId).filter(function (x) { return x.phone; })[0]; return c ? waLink(c.phone) : ''; }

/** Senarai "Tindakan perlu dibuat": semua yang perlu disentuh, disusun ikut keterdesakan. */
function actionItems() {
  var t = today(), A = [];
  D.projects.forEach(function (p) {
    if (closed(p) || !p.next_followup || p.next_followup > t) return;
    var late = daysLate(p.next_followup), wa = waHref(p);
    A.push({ rank: late > 0 ? 100 + late : 50, dot: late > 0 ? '#E5484D' : '#E3B341', title: (p.next_action || 'Follow up') + ': ' + orgName(p.org_id), sub: p.title + ' · ' + p.status,
      badge: late > 0 ? '<span class="late">LEWAT ' + late + ' HARI</span>' : '<span class="soon">HARI INI</span>',
      links: (wa ? '<a class="lnk" href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '<a class="lnk" href="#/project/' + p.id + '">Buka</a>' });
  });
  D.tasks.forEach(function (x) {
    if (x.status === 'Selesai' || !x.due_date || x.due_date > addDays(t, 1)) return;
    var late = daysLate(x.due_date), p = projOf(x.project_id);
    A.push({ rank: late > 0 ? 90 + late : 40, dot: late > 0 ? '#E5484D' : '#E3B341', title: x.description, sub: (p ? orgName(p.org_id) + ' · ' + p.title + ' · ' : '') + (x.assignee || 'Saya'),
      badge: late > 0 ? '<span class="late">LEWAT ' + late + ' HARI</span>' : '<span class="soon">' + (late === 0 ? 'HARI INI' : 'ESOK') + '</span>',
      links: '<button type="button" class="lnk" data-task-done="' + x.id + '">Tanda selesai</button>' });
  });
  var inboxN = D.inbox.filter(function (x) { return x.status === 'Belum disusun'; }).length;
  if (inboxN) A.push({ rank: 45, dot: '#E3B341', title: inboxN + ' conteng belum disusun', sub: 'Susun bersama Claude ("susun conteng saya") atau jadikan nota meeting', badge: '', links: '<a class="lnk" href="#/inbox">Susun</a>' });
  D.documents.forEach(function (d) {
    if (d.status === 'Dihantar') return;
    var due = d.due_date && d.due_date <= addDays(t, 3);
    if (!due && d.status !== 'Semakan') return;
    var late = d.due_date ? daysLate(d.due_date) : null;
    A.push({ rank: late > 0 ? 80 + late : 35, dot: late > 0 ? '#E5484D' : '#3B82F6', title: d.doc_type + ': ' + d.title + ' (' + d.status + ')', sub: orgName(d.org_id) + (d.reference_no ? ' · Ruj. ' + d.reference_no : '') + (d.due_date ? ' · tarikh akhir ' + fmtS(d.due_date) : ''),
      badge: late > 0 ? '<span class="late">LEWAT ' + late + ' HARI</span>' : '', links: '<a class="lnk" href="#" data-doc-edit="' + d.id + '">Buka</a>' });
  });
  var nofu = D.projects.filter(noFU).length;
  if (nofu) A.push({ rank: 20, dot: '#3B82F6', title: nofu + ' projek aktif tiada tarikh follow-up', sub: 'Tanpa tarikh, projek ini tak akan muncul dalam peringatan', badge: '', links: '<a class="lnk" href="#/pipeline">Lihat</a>' });
  var q = D.projects.filter(quiet).length;
  if (q) A.push({ rank: 15, dot: '#3B82F6', title: q + ' projek senyap lebih 30 hari', sub: 'Tiada meeting, log atau dokumen baharu sejak sebulan', badge: '', links: '<a class="lnk" href="#/pipeline">Lihat</a>' });
  return A.sort(function (a, b) { return b.rank - a.rank; });
}

function upcoming() {
  var t = today(), lim = addDays(t, 14), L = [];
  D.meetings.forEach(function (m) { var d = dLocal(m.meeting_at); if (d >= t && d <= lim) L.push({ d: d, kind: 'meet', title: m.title, sub: orgName(m.org_id) + ' · ' + fmtT(m.meeting_at) + (m.location ? ' · ' + m.location : ''), href: '#/meeting/' + m.id, right: participants(m.id).length ? participants(m.id).length + ' peserta' : 'Meeting' }); });
  D.projects.forEach(function (p) { if ((p.status === 'Confirm') && p.program_date && p.program_date >= t && p.program_date <= addDays(t, 60)) L.push({ d: p.program_date, kind: 'prog', title: orgName(p.org_id), sub: 'Program ' + (p.program || '') + ' · ' + p.title, href: '#/project/' + p.id, right: p.value_rm != null ? rm(p.value_rm) : 'Program' }); });
  return L.sort(function (a, b) { return a.d.localeCompare(b.d); });
}

function exportCSV() {
  var cols = ['Tempat', 'Jenis', 'Kawasan', 'Projek', 'Program', 'Status', 'Priority', 'Follow-up', 'Tindakan seterusnya', 'Tarikh program', 'Nilai (RM)', 'Aktiviti terakhir', 'PIC', 'No. telefon'];
  var esc = function (v) { v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var rows = sortBy(D.projects, 'last_activity', true).map(function (p) {
    var o = orgOf(p.org_id) || {}, c = contactsOf(p.org_id)[0] || {};
    return [o.name, jenisOf(o), o.category, p.title, p.program, p.status, p.priority, p.next_followup, p.next_action, p.program_date, p.value_rm, dLocal(p.last_activity), c.full_name, c.phone];
  });
  var csv = '﻿' + [cols].concat(rows).map(function (r) { return r.map(esc).join(','); }).join('\r\n');
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'crm-surau-projek-' + today() + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  toast(rows.length + ' projek dieksport ke CSV');
}

function summaryText() {
  var t = today(), A = actionItems(), U = upcoming().filter(function (u) { return u.d <= addDays(t, 7); });
  var active = D.projects.filter(function (p) { return !closed(p); }).length;
  var won = D.projects.filter(function (p) { return p.status === 'Confirm' || p.status === 'Selesai'; });
  var L = ['*Ringkasan SuLOh · ' + HARI[new Date().getDay()] + ' ' + fmt(t) + '*', '',
    'Projek aktif: ' + active + ' · Confirm/Done: ' + won.length + ' (' + rm(won.reduce(function (s, p) { return s + (Number(p.value_rm) || 0); }, 0)) + ')', ''];
  L.push('*Perlu dibuat (' + A.length + ')*');
  A.slice(0, 10).forEach(function (a) { L.push('• ' + a.title + (a.badge.indexOf('LEWAT') >= 0 ? ' — ' + a.badge.replace(/<[^>]+>/g, '').toLowerCase() : '')); });
  if (!A.length) L.push('• Tiada');
  L.push('', '*Minggu ini*');
  U.forEach(function (u) { L.push('• ' + fmtS(u.d) + ' ' + (u.kind === 'meet' ? 'Meeting: ' : 'Program: ') + u.title); });
  if (!U.length) L.push('• Tiada meeting/program');
  return L.join('\n');
}

function taskRow(x) {
  var p = projOf(x.project_id), t = today(), late = x.due_date && x.due_date < t && x.status !== 'Selesai';
  return '<div class="task' + (x.status === 'Selesai' ? ' done' : '') + '"><input type="checkbox" data-task-toggle="' + x.id + '"' + (x.status === 'Selesai' ? ' checked' : '') + ' aria-label="Tanda selesai: ' + h(x.description) + '">' +
    '<div style="flex:1;min-width:0"><div class="desc" style="font-weight:600;overflow-wrap:anywhere">' + h(x.description) + '</div><div class="sub">' + (p ? link('project', p.id, p.title, 'font-weight:500;color:var(--muted)') + ' · ' + h(orgName(p.org_id)) + ' · ' : '') + h(x.assignee || 'Saya') + '</div></div>' +
    '<span class="mono" style="font-size:0.75rem;white-space:nowrap;color:' + (late ? 'var(--red)' : 'var(--muted)') + '">' + (x.due_date ? (late ? 'Lewat ' : '') + fmtS(x.due_date) : '') + '</span>' +
    '<button type="button" class="btn sm" data-task-edit="' + x.id + '" aria-label="Edit tindakan">Edit</button></div>';
}
function docRow(d) {
  return '<div class="listrow" style="align-items:center"><div style="flex:1;min-width:0"><a href="#" data-doc-edit="' + d.id + '" style="color:var(--ink);font-weight:600;text-decoration:none">' + h(d.doc_type + ': ' + d.title) + '</a><div class="sub">' + h(orgName(d.org_id)) + (d.reference_no ? ' · Ruj. ' + h(d.reference_no) : '') + (d.due_date ? ' · Tarikh akhir ' + fmtS(d.due_date) : '') + '</div></div>' + badge(d.status, DSC[d.status]) + '</div>';
}

// ---------- Peti Conteng ----------
function vInbox() {
  var open = sortBy(D.inbox.filter(function (x) { return x.status === 'Belum disusun'; }), 'created_at', true);
  var done = sortBy(D.inbox.filter(function (x) { return x.status === 'Disusun'; }), 'processed_at', true);
  return header('Conteng pantas selepas meeting atau panggilan', 'Peti <span class="accent-word">Conteng</span>', '') +
    '<form class="card" data-form="conteng"><label class="field" style="font-size:0.875rem">Conteng baharu<textarea name="body" rows="5" required placeholder="Taip apa sahaja. cth: jumpa en wahid tsg, setuju usolli 19/11 40 pax, nak quotation minggu ni"></textarea></label>' +
    '<div class="filters" style="justify-content:space-between"><span class="sub">' + (aiOn() ? 'PRM akan padankan surau / masjid, projek, PIC dan tindakan. Anda semak dahulu sebelum disimpan.' : 'Simpan dahulu, kemudian tekan "Susun sendiri" untuk jadikan nota meeting.') + '</span><span class="filters">' + (aiOn() ? '<button type="submit" class="btn" value="save">Simpan sahaja</button><button type="submit" class="btn primary" value="ai">' + SPARK + 'Simpan &amp; susun</button>' : '<button type="submit" class="btn primary" value="save">Simpan</button>') + '</span></div></form>' +
    '<section class="card"><h2>Belum disusun (' + open.length + ')</h2>' + (open.length ? open.map(function (x) {
      return '<div class="inbox-item"><div class="meta sub mono">' + fmtDT(x.created_at) + '</div><pre>' + h(x.body) + '</pre><div class="filters">' +
        (aiOn() ? '<button class="btn sm primary" data-ai-susun="' + x.id + '">' + SPARK + 'Susun dengan AI</button>' : '') + '<button class="btn sm" data-inbox-meeting="' + x.id + '">Susun sendiri</button><button class="btn sm" data-inbox-done="' + x.id + '">Tanda disusun</button><button class="btn sm" data-inbox-del="' + x.id + '">Padam</button></div></div>';
    }).join('') : '<div class="empty">Tiada conteng tertunggak</div>') + '</section>' +
    '<section class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Sudah disusun (' + done.length + ')</h2><button class="btn sm" data-toggle="ishow">' + (S.f.ishow ? 'Sembunyi' : 'Tunjuk') + '</button></div>' +
    (S.f.ishow ? done.slice(0, 50).map(function (x) { var m = x.meeting_id && byId('meetings', x.meeting_id); return '<div class="inbox-item"><div class="sub mono">' + fmtDT(x.created_at) + (m ? ' → ' + link('meeting', m.id, m.title, 'font-weight:600') : '') + '</div><pre style="color:var(--soft)">' + h(x.body) + '</pre></div>'; }).join('') || '<div class="empty">Tiada</div>' : '') + '</section>';
}
function claudePrompt(items) {
  return 'Susun conteng berikut ke dalam CRM Carian Surau (Supabase). Ikut panduan SUSUN-CONTENG. Tunjuk cadangan susunan dahulu dan tunggu pengesahan saya sebelum menulis.\n\n' +
    items.map(function (x) { return '--- Conteng ' + x.id + ' (' + fmtDT(x.created_at) + ') ---\n' + x.body; }).join('\n\n');
}
function copyText(s, msg) { msg = msg || 'Disalin. Tampal dalam Claude.';
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s).then(function () { toast(msg); }, function () { fallbackCopy(s, msg); });
  fallbackCopy(s, msg);
}
function fallbackCopy(s, msg) { var ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(msg || 'Disalin'); } catch (e) { toast('Tidak dapat menyalin', true); } ta.remove(); }

// ---------- Surau / Masjid ----------
function vOrgs() {
  var f = S.f, q = f.oq.toLowerCase();
  var list = D.orgs.filter(function (o) { return (!f.ocat || o.category === f.ocat) && (!f.orel || o.relationship === f.orel) && (!q || (o.name + ' ' + contactsOf(o.id).map(function (c) { return c.full_name; }).join(' ')).toLowerCase().indexOf(q) >= 0); })
    .sort(function (a, b) { return a.name.localeCompare(b.name); });
  return header(D.orgs.length + ' surau / masjid', 'Surau / Masjid', '<button class="btn primary" data-act="new-org">+ Surau / Masjid</button>') +
    '<div class="filters"><label class="field" style="flex-direction:row;align-items:center">Cari <input type="search" data-f="oq" value="' + h(f.oq) + '" placeholder="Nama atau PIC" style="width:220px"></label>' +
    '<label class="field" style="flex-direction:row;align-items:center">Kawasan <select data-f="ocat" style="height:40px">' + opts(M.kategori, f.ocat, 'Semua') + '</select></label>' +
    '<label class="field" style="flex-direction:row;align-items:center">Hubungan <select data-f="orel" style="height:40px">' + opts(M.hubungan, f.orel, 'Semua') + '</select></label><span class="sub" style="margin-left:auto">' + list.length + ' dipaparkan</span></div>' +
    '<section class="card scroll" style="padding:0"><table class="tbl"><thead><tr><th>Surau / Masjid</th><th>Kawasan</th><th>Hubungan</th><th>Projek aktif</th><th>PIC</th><th>Aktiviti terakhir</th></tr></thead><tbody>' +
    list.map(function (o) {
      var ps = projectsOf(o.id), act = ps.filter(function (p) { return !closed(p); }).length, cs = contactsOf(o.id);
      var last = ps.map(function (p) { return p.last_activity; }).sort().pop();
      return '<tr class="click" data-href="#/org/' + o.id + '"><td>' + link('org', o.id, o.name) + '</td><td style="color:var(--soft)">' + h(o.category) + '</td><td>' + badge(o.relationship, RC[o.relationship]) + '</td><td class="mono">' + act + ' / ' + ps.length + '</td><td style="color:var(--soft)">' + h(cs.map(function (c) { return c.full_name; }).slice(0, 2).join(', ') || '—') + (cs.length > 2 ? ' +' + (cs.length - 2) : '') + '</td><td class="mono" style="font-size:0.75rem;color:var(--muted)">' + fmt(last) + '</td></tr>';
    }).join('') + '</tbody></table>' + (list.length ? '' : '<div class="empty" style="margin:16px">Tiada surau / masjid sepadan</div>') + '</section>';
}
function vOrg(id) {
  var o = orgOf(id); if (!o) return notFound();
  var ps = sortBy(projectsOf(id), 'last_activity', true), cs = contactsOf(id);
  return '<a href="#/orgs" style="font-size:0.8125rem;text-decoration:none">← Semua surau / masjid</a>' +
    '<header class="head" style="align-items:flex-start"><div style="display:flex;flex-direction:column;gap:8px"><div class="filters">' + badge(o.relationship, RC[o.relationship]) + '<span class="tag">' + h(o.category) + '</span></div><h1 style="margin:0">' + h(o.name) + '</h1>' + (o.notes ? '<div class="sub" style="white-space:pre-line;max-width:720px">' + h(o.notes) + '</div>' : '') + '</div>' +
    '<div class="filters"><button class="btn" data-act="edit-org" data-id="' + id + '">Edit</button><button class="btn" data-act="log" data-org="' + id + '">+ Log</button><button class="btn" data-act="new-project" data-org="' + id + '">+ Projek</button><button class="btn primary" data-act="meeting" data-org="' + id + '">+ Nota meeting</button></div></header>' +
    '<section class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2>PIC (' + cs.length + ')</h2><button class="btn sm" data-act="new-contact" data-org="' + id + '">+ PIC</button></div>' +
    (cs.length ? '<div class="pics">' + cs.map(contactCard).join('') + '</div>' : '<div class="empty">Belum ada PIC</div>') + '</section>' +
    '<section class="card"><h2>Projek (' + ps.length + ')</h2>' + (ps.length ? ps.map(function (p) {
      return '<a href="#/project/' + p.id + '" class="listrow" style="text-decoration:none;color:var(--ink);align-items:center"><span style="width:10px;height:10px;border-radius:3px;background:' + DOT[p.status] + ';flex-shrink:0"></span><div style="flex:1;min-width:0"><div style="font-weight:600">' + h(p.title) + '</div><div class="sub">' + (p.program ? h(p.program) + ' · ' : '') + (closed(p) ? '' : 'Follow-up ' + fmtS(p.next_followup)) + '</div></div>' + pB(p.priority) + sB(p.status) + '</a>';
    }).join('') : '<div class="empty">Belum ada projek</div>') + '</section>' +
    '<section class="card"><h2>Sejarah interaksi</h2>' + timeline(activities(function (x) { return x.org_id === id; }), false) + '</section>';
}
function contactCard(c) {
  var wa = waLink(c.phone);
  return '<div class="pic"><div style="display:flex;justify-content:space-between;gap:8px"><div><div style="font-weight:700">' + h(c.full_name) + '</div><div class="sub">' + h(c.role || '—') + '</div></div><button class="btn sm" data-contact-edit="' + c.id + '" aria-label="Edit ' + h(c.full_name) + '">Edit</button></div>' +
    (c.tags && c.tags.length ? '<div class="filters" style="gap:4px">' + c.tags.map(function (t) { return '<span class="tag">#' + h(t) + '</span>'; }).join('') + '</div>' : '') +
    '<div class="sub mono">' + h(c.phone || '') + (c.email ? '<br>' + h(c.email) : '') + '</div><div class="acts">' +
    (wa ? '<a class="btn sm primary" href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + (c.phone ? '<a class="btn sm" href="tel:' + h(String(c.phone).replace(/[^\d+]/g, '')) + '">Call</a>' : '') + (c.email ? '<a class="btn sm" href="mailto:' + h(c.email) + '">E-mel</a>' : '') + '</div></div>';
}
function notFound() { return '<div class="empty" style="padding:32px">Rekod tidak dijumpai. <a href="#/dashboard">Kembali ke Dashboard</a></div>'; }

// ---------- Projek (pipeline) ----------
function vPipe() {
  var f = S.f;
  var list = D.projects.filter(function (p) { var o = orgOf(p.org_id); return (f.ppr === 'Semua' || p.priority === f.ppr) && (!f.pcat || (o && o.category === f.pcat)) && (!f.pprog || p.program === f.pprog); });
  return header('Klik kad untuk buka projek', 'Pipeline Projek', ['Semua'].concat(M.priority).map(function (p) { return '<button type="button" class="pill" data-ppr="' + p + '" aria-pressed="' + (f.ppr === p) + '">' + p + '</button>'; }).join('') +
      '<select data-f="pcat" aria-label="Kawasan" style="height:38px;border-radius:999px;border:1px solid var(--border);background:var(--surface);color:var(--ink);padding:0 12px">' + opts(M.kategori, f.pcat, 'Semua kawasan') + '</select>' +
      '<select data-f="pprog" aria-label="Program" style="height:38px;border-radius:999px;border:1px solid var(--border);background:var(--surface);color:var(--ink);padding:0 12px">' + opts(M.program, f.pprog, 'Semua program') + '</select>' +
      '<button class="btn primary" data-act="new-project">+ Projek</button>') +
    '<div class="kanban">' + M.status.map(function (s) {
      var cards = sortBy(list.filter(function (p) { return p.status === s; }), 'last_activity', true);
      return '<section class="col" data-col="' + h(s) + '" style="--c:' + DOT[s] + '"><div style="display:flex;justify-content:space-between;align-items:center;padding:4px"><div style="display:flex;align-items:center;gap:8px"><span style="width:10px;height:10px;border-radius:3px;background:' + DOT[s] + '"></span><h2 style="margin:0;font-size:0.875rem">' + s + '</h2></div><span class="mono" style="font-size:0.75rem;color:var(--muted)">' + cards.length + '</span></div>' +
        (cards.length ? cards.slice(0, 80).map(projCard).join('') : '<div class="empty">Tiada projek</div>') + '</section>';
    }).join('') + '</div>';
}
function projCard(p) {
  var fu = closed(p) ? (p.program_date ? 'Program ' + fmtS(p.program_date) : '') : (p.next_followup ? '→ ' + fmtS(p.next_followup) : '<span style="color:var(--red)">Tiada tarikh!</span>');
  return '<a href="#/project/' + p.id + '" class="kcard" style="text-decoration:none;color:var(--ink)"><span style="display:flex;justify-content:space-between;gap:8px"><span style="font-weight:700;line-height:1.3">' + h(orgName(p.org_id)) + '</span>' + pB(p.priority) + '</span>' +
    '<span style="font-size:0.8125rem;color:var(--soft)">' + h(p.title) + (p.program ? ' · ' + h(p.program) : '') + '</span>' +
    (quiet(p) ? '<span class="badge" style="align-self:flex-start;background:var(--red-bg);color:var(--red)">Senyap ' + daysSince(p.last_activity) + ' hari</span>' : '') +
    '<span style="display:flex;justify-content:space-between;gap:8px;font-size:0.75rem;color:var(--muted);border-top:1px solid var(--line2);padding-top:8px"><span>' + h(p.next_action || '') + '</span><span class="mono">' + fu + '</span></span></a>';
}
function vProject(id) {
  var p = projOf(id); if (!p) return notFound();
  var o = orgOf(p.org_id), tasks = D.tasks.filter(function (x) { return x.project_id === id; }), docs = D.documents.filter(function (d) { return d.project_id === id; });
  var openT = sortBy(tasks.filter(function (x) { return x.status !== 'Selesai'; }), 'due_date'), doneT = tasks.filter(function (x) { return x.status === 'Selesai'; });
  var meetSoon = D.meetings.filter(function (m) { return m.project_id === id && new Date(m.meeting_at) >= new Date(); }).sort(function (a, b) { return String(a.meeting_at).localeCompare(String(b.meeting_at)); })[0];
  var next = p.status === 'Confirm' ? ['Program ' + (p.program || ''), p.program_date] : p.status === 'Selesai' ? ['Program selesai', p.program_date] : p.status === 'Reject' ? [p.next_followup ? 'Cuba semula' : 'Ditutup: ' + (p.reject_reason || ''), p.next_followup] : p.status === 'Potensi' && meetSoon ? ['Meeting: ' + meetSoon.title, dLocal(meetSoon.meeting_at)] : [p.next_action || 'Follow up', p.next_followup];
  var warn = !next[1] && !closed(p);
  return '<a href="#/org/' + p.org_id + '" style="font-size:0.8125rem;text-decoration:none">← ' + h(o ? o.name : 'Surau / Masjid') + '</a>' +
    '<header class="head" style="align-items:flex-start"><div style="display:flex;flex-direction:column;gap:8px"><div class="filters">' + pB(p.priority) + sB(p.status) + (closed(p) ? '' : fasaBadge(p)) + (p.pic_dalaman ? '<span class="tag">PIC: ' + h(p.pic_dalaman) + '</span>' : '') + (p.program ? '<span class="tag">' + h(p.program) + '</span>' : '') + (quiet(p) ? badge('Senyap ' + daysSince(p.last_activity) + ' hari', ['--red-bg', '--red']) : '') + '</div><h1 style="margin:0">' + h(p.title) + '</h1><div class="sub">' + (o ? link('org', o.id, o.name, 'color:var(--soft)') : '') + (p.value_rm != null ? ' · Nilai ' + rm(p.value_rm) : '') + '</div></div>' +
    '<div class="filters">' + waButton(p) + '<button class="btn" data-act="edit-project" data-id="' + id + '">Edit</button><button class="btn" data-act="status" data-id="' + id + '">Tukar status</button><button class="btn" data-act="log" data-org="' + p.org_id + '" data-project="' + id + '">+ Log</button><button class="btn primary" data-act="meeting" data-org="' + p.org_id + '" data-project="' + id + '">+ Nota meeting</button></div></header>' +
    '<section class="card" style="flex-direction:row;flex-wrap:wrap;justify-content:space-between;align-items:center;background:' + (warn ? 'var(--red-bg)' : 'var(--warn-bg)') + ';border-color:' + (warn ? 'var(--red-line)' : 'var(--warn-line)') + '"><div><div style="font-size:0.7188rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--amber)">Tindakan seterusnya</div><div style="font-size:1rem;font-weight:700;margin-top:4px">' + h(next[0]) + '</div></div><div class="mono" style="color:' + (warn ? 'var(--red)' : 'var(--amber)') + '">' + (next[1] ? fmt(next[1]) : warn ? 'Tiada tarikh. Tekan "Tukar status"' : '') + '</div></section>' +
    '<div class="row"><div style="flex:3 1 480px;min-width:0;display:flex;flex-direction:column;gap:20px">' +
    '<section class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Tindakan susulan (' + openT.length + ')</h2><button class="btn sm" data-act="new-task" data-project="' + id + '">+ Tindakan</button></div>' + (openT.length ? openT.map(taskRow).join('') : '<div class="empty">Tiada tindakan tertunggak</div>') + (doneT.length ? '<details><summary class="sub" style="cursor:pointer;padding-top:8px">' + doneT.length + ' selesai</summary>' + doneT.map(taskRow).join('') + '</details>' : '') + '</section>' +
    '<section class="card"><h2>Sejarah projek</h2>' + timeline(activities(function (x) { return x.project_id === id; }), false) + '</section></div>' +
    '<aside style="flex:2 1 300px;min-width:0;display:flex;flex-direction:column;gap:20px"><section class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Dokumen (' + docs.length + ')</h2><button class="btn sm" data-act="new-doc" data-org="' + p.org_id + '" data-project="' + id + '">+ Dokumen</button></div>' + (docs.length ? docs.map(docRow).join('') : '<div class="empty">Belum ada dokumen</div>') + '</section>' +
    '<section class="card"><h2>PIC surau / masjid</h2>' + (o && contactsOf(o.id).length ? contactsOf(o.id).map(function (c) { var wa = waFor(p, c); return '<div class="listrow" style="align-items:center"><div style="flex:1;min-width:0"><div style="font-weight:600">' + h(c.full_name) + '</div><div class="sub">' + h(c.role || '') + '</div></div>' + (wa ? '<a class="btn sm" href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</div>'; }).join('') : '<div class="empty">Tiada PIC. <a href="#/org/' + p.org_id + '">Tambah di halaman surau / masjid</a></div>') + '</section></aside></div>';
}

// ---------- Meeting ----------
function vMeetings() {
  var now = new Date();
  var up = D.meetings.filter(function (m) { return new Date(m.meeting_at) >= now; }).sort(function (a, b) { return String(a.meeting_at).localeCompare(String(b.meeting_at)); });
  var past = sortBy(D.meetings.filter(function (m) { return new Date(m.meeting_at) < now; }), 'meeting_at', true);
  var row = function (m) { var ps = participants(m.id), p = projOf(m.project_id); return '<a href="#/meeting/' + m.id + '" class="listrow" style="text-decoration:none;color:var(--ink)"><div class="mono" style="font-size:0.75rem;color:var(--muted);min-width:96px">' + fmtDT(m.meeting_at) + '</div><div style="flex:1;min-width:0"><div style="font-weight:600">' + h(m.title) + '</div><div class="sub">' + h(orgName(m.org_id)) + (p ? ' · ' + h(p.title) : '') + (ps.length ? ' · ' + h(ps.map(function (c) { return c.full_name; }).join(', ')) : '') + '</div>' + (m.summary ? '<div class="sub" style="margin-top:4px;color:var(--soft);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + h(m.summary) + '</div>' : '') + '</div></a>'; };
  return header(D.meetings.length + ' meeting direkodkan', 'Meeting', '<button class="btn primary" data-act="meeting">+ Nota meeting</button>') +
    '<section class="card"><h2>Akan datang (' + up.length + ')</h2>' + (up.length ? up.map(row).join('') : '<div class="empty">Tiada meeting dijadualkan</div>') + '</section>' +
    '<section class="card"><h2>Lepas (' + past.length + ')</h2>' + (past.length ? past.slice(0, 100).map(row).join('') : '<div class="empty">Belum ada nota meeting</div>') + '</section>';
}
function vMeeting(id) {
  var m = byId('meetings', id); if (!m) return notFound();
  var ps = participants(id), p = projOf(m.project_id), tasks = D.tasks.filter(function (x) { return x.meeting_id === id; });
  var sec = function (t, v) { return v ? '<section class="card"><h2>' + t + '</h2><div style="white-space:pre-line;line-height:1.65;overflow-wrap:anywhere">' + h(v) + '</div></section>' : ''; };
  return '<a href="#/calendar" style="font-size:0.8125rem;text-decoration:none">← Kalendar</a>' +
    '<header class="head" style="align-items:flex-start"><div style="display:flex;flex-direction:column;gap:6px"><div class="sub mono">' + fmtDT(m.meeting_at) + (m.location ? ' · ' + h(m.location) : '') + '</div><h1 style="margin:0">' + h(m.title) + '</h1><div class="sub">' + link('org', m.org_id, orgName(m.org_id), 'color:var(--soft)') + (p ? ' · ' + link('project', p.id, p.title, 'color:var(--soft)') : '') + '</div></div>' +
    '<div class="filters"><button class="btn" data-act="del-meeting" data-id="' + id + '">Padam</button><button class="btn primary" data-act="edit-meeting" data-id="' + id + '">Edit nota</button></div></header>' +
    '<section class="card"><h2>Peserta</h2>' + (ps.length ? '<div class="filters">' + ps.map(function (c) { return '<span class="tag" style="font-size:0.8125rem;padding:4px 10px">' + h(c.full_name) + (c.role ? ' · ' + h(c.role) : '') + '</span>'; }).join('') + '</div>' : '<div class="empty">Tiada peserta direkod</div>') + '</section>' +
    (!m.summary && !m.decisions && new Date(m.meeting_at) > new Date() ? '<div class="card" style="background:var(--purple-bg);border-color:transparent">Meeting ini dijadualkan. Selepas meeting, tekan <b>Edit nota</b> untuk isi ringkasan, keputusan dan tindakan.</div>' : '') +
    sec('Ringkasan perbincangan', m.summary) + sec('Keputusan', m.decisions) +
    '<section class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Tindakan susulan (' + tasks.length + ')</h2><button class="btn sm" data-act="new-task" data-project="' + (m.project_id || '') + '" data-meeting="' + id + '">+ Tindakan</button></div>' + (tasks.length ? tasks.map(taskRow).join('') : '<div class="empty">Tiada tindakan</div>') + '</section>' +
    (m.raw_note ? '<details class="card"><summary style="cursor:pointer;font-weight:700">Conteng asal</summary><pre style="margin:10px 0 0;font:inherit;white-space:pre-wrap;color:var(--soft)">' + h(m.raw_note) + '</pre></details>' : '');
}

// ---------- Tindakan ----------
function vTasks() {
  var f = S.f, t = today(), wk = addDays(t, 7);
  var people = Array.from(new Set(D.tasks.map(function (x) { return x.assignee || 'Saya'; }))).sort();
  var list = D.tasks.filter(function (x) { return (!f.tassign || (x.assignee || 'Saya') === f.tassign); });
  var open = list.filter(function (x) { return x.status !== 'Selesai'; });
  var groups = [['Lewat', open.filter(function (x) { return x.due_date && x.due_date < t; })], ['7 hari akan datang', open.filter(function (x) { return x.due_date && x.due_date >= t && x.due_date <= wk; })], ['Kemudian', open.filter(function (x) { return x.due_date && x.due_date > wk; })], ['Tiada tarikh', open.filter(function (x) { return !x.due_date; })]];
  var done = sortBy(list.filter(function (x) { return x.status === 'Selesai'; }), 'done_at', true);
  return header(open.length + ' belum selesai', 'Tindakan susulan', '<label class="field" style="flex-direction:row;align-items:center">Ahli <select data-f="tassign" style="height:40px">' + opts(people, f.tassign, 'Semua') + '</select></label><button class="btn primary" data-act="new-task">+ Tindakan</button>') +
    groups.map(function (g) { return '<section class="card"><h2>' + g[0] + ' (' + g[1].length + ')</h2>' + (g[1].length ? sortBy(g[1], 'due_date').map(taskRow).join('') : '<div class="empty">Tiada</div>') + '</section>'; }).join('') +
    '<section class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Selesai (' + done.length + ')</h2><button class="btn sm" data-toggle="tshowdone">' + (f.tshowdone ? 'Sembunyi' : 'Tunjuk') + '</button></div>' + (f.tshowdone ? done.slice(0, 100).map(taskRow).join('') : '') + '</section>';
}

// ---------- Dokumen ----------
function vDocs() {
  var f = S.f;
  var list = sortBy(D.documents.filter(function (d) { return (!f.dstatus || d.status === f.dstatus) && (!f.dtype || d.doc_type === f.dtype); }), 'updated_at', true);
  return header('Surat rasmi, proposal, paper', 'Dokumen', '<button class="btn primary" data-act="new-doc">+ Dokumen</button>') +
    '<div class="filters" role="group" aria-label="Status dokumen">' + [''].concat(M.docStatus).map(function (s) { return '<button type="button" class="pill" data-dstatus="' + h(s) + '" aria-pressed="' + (f.dstatus === s) + '">' + h(s || 'Semua') + ' · ' + D.documents.filter(function (d) { return !s || d.status === s; }).length + '</button>'; }).join('') +
    '<select data-f="dtype" aria-label="Jenis" style="height:38px;border-radius:999px;border:1px solid var(--border);background:var(--surface);color:var(--ink);padding:0 12px">' + opts(M.docType, f.dtype, 'Semua jenis') + '</select></div>' +
    '<section class="card scroll" style="padding:0"><table class="tbl" style="min-width:960px"><thead><tr><th>Dokumen</th><th>Surau / Masjid / projek</th><th>No. rujukan</th><th>Status</th><th>Dihantar</th><th>Tarikh akhir</th><th></th></tr></thead><tbody>' +
    list.map(function (d) { var p = projOf(d.project_id); return '<tr><td><a href="#" data-doc-edit="' + d.id + '" style="color:var(--ink);font-weight:600;text-decoration:none">' + h(d.title) + '</a><div class="sub">' + h(d.doc_type) + '</div></td><td>' + link('org', d.org_id, orgName(d.org_id), 'font-weight:500') + (p ? '<div class="sub">' + h(p.title) + '</div>' : '') + '</td><td class="mono" style="font-size:0.75rem">' + h(d.reference_no || '—') + '</td><td><select data-doc-status="' + d.id + '" aria-label="Status ' + h(d.title) + '" style="height:34px;border-radius:8px;border:1px solid var(--border);background:var(--surface-2);color:var(--ink);padding:0 8px">' + opts(M.docStatus, d.status) + '</select></td><td class="mono" style="font-size:0.75rem">' + fmt(d.sent_at) + (d.sent_method ? '<div class="sub">' + h(d.sent_method) + '</div>' : '') + '</td><td class="mono" style="font-size:0.75rem">' + fmt(d.due_date) + '</td><td>' + (d.file_url ? '<a href="' + h(safeUrl(d.file_url)) + '" target="_blank" rel="noopener">Buka</a>' : '') + '</td></tr>'; }).join('') +
    '</tbody></table>' + (list.length ? '' : '<div class="empty" style="margin:16px">Tiada dokumen</div>') + '</section>';
}
function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? u : '#'; }

// ---------- Kalendar ----------
function vCal() {
  if (!S.cal) { var n = new Date(); S.cal = [n.getFullYear(), n.getMonth()]; }
  var y = S.cal[0], m = S.cal[1], off = (new Date(y, m, 1).getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate(), ev = {}, t = today();
  var K = { meet: ['--purple-bg', '--purple', 'Meeting'], prog: ['--green-bg', '--green', 'Program'], fup: ['--blue-bg', '--blue', 'Follow-up'], task: ['--amber-bg', '--amber', 'Tindakan'], doc: ['--red-bg', '--red', 'Dokumen'] };
  var add = function (iso, kind, label, href) { if (!iso) return; var p = iso.split('-'); if (+p[0] !== y || +p[1] - 1 !== m) return; (ev[+p[2]] = ev[+p[2]] || []).push([kind, label, href]); };
  D.meetings.forEach(function (x) { add(dLocal(x.meeting_at), 'meet', fmtT(x.meeting_at) + ' ' + orgName(x.org_id), '#/meeting/' + x.id); });
  D.projects.forEach(function (p) { if ((p.status === 'Confirm' || p.status === 'Selesai') && p.program_date) add(p.program_date, 'prog', orgName(p.org_id) + (p.program ? ' · ' + p.program : ''), '#/project/' + p.id); else if (!closed(p) && p.next_followup) add(p.next_followup, 'fup', orgName(p.org_id), '#/project/' + p.id); });
  D.tasks.forEach(function (x) { if (x.status !== 'Selesai' && x.due_date) add(x.due_date, 'task', x.description, x.project_id ? '#/project/' + x.project_id : '#/tasks'); });
  D.documents.forEach(function (d) { if (d.due_date && d.status !== 'Dihantar') add(d.due_date, 'doc', d.title, '#/docs'); });
  var cells = '', n = Math.ceil((off + dim) / 7) * 7;
  for (var i = 0; i < n; i++) {
    var d = i - off + 1, inM = d >= 1 && d <= dim, iso = inM ? y + '-' + pad(m + 1) + '-' + pad(d) : '';
    cells += '<div class="cell" style="background:' + (inM ? 'var(--surface)' : 'var(--surface-2)') + '">' + (inM ? '<div class="num" style="' + (iso === t ? 'background:var(--accent);color:var(--on-accent)' : '') + '">' + d + '</div>' + (ev[d] || []).slice(0, 5).map(function (e) { var k = K[e[0]]; return '<a href="' + e[2] + '" class="ev" style="background:' + cv(k[0]) + ';color:' + cv(k[1]) + ';text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + h(e[1]) + '</a>'; }).join('') + ((ev[d] || []).length > 5 ? '<span class="sub">+' + (ev[d].length - 5) + ' lagi</span>' : '') : '') + '</div>';
  }
  return header('Meeting, program, follow-up, tindakan &amp; dokumen', 'Kalendar', '<button class="btn" data-cal="-1" aria-label="Bulan sebelum">‹</button><span style="font-weight:700;min-width:140px;text-align:center">' + BULAN[m] + ' ' + y + '</span><button class="btn" data-cal="1" aria-label="Bulan seterusnya">›</button>') +
    '<div class="filters" style="gap:16px;font-size:0.8125rem;color:var(--soft)">' + Object.keys(K).map(function (k) { return '<span style="display:flex;align-items:center;gap:6px"><span style="width:12px;height:12px;border-radius:3px;background:' + cv(K[k][0]) + ';border:1px solid ' + cv(K[k][1]) + '"></span>' + K[k][2] + '</span>'; }).join('') + '</div>' +
    '<section class="card scroll" style="padding:0"><div class="cal">' + ['Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab', 'Ahd'].map(function (x) { return '<div class="dow">' + x + '</div>'; }).join('') + cells + '</div></section>';
}

// ---------- Carian ----------
function vSearch(q) {
  q = String(q || '').trim(); var lq = q.toLowerCase();
  if (lq.length < 2) return header('', 'Carian') + '<div class="empty">Taip sekurang-kurangnya 2 huruf di kotak carian atas</div>';
  var hit = function () { return Array.prototype.slice.call(arguments).join(' ').toLowerCase().indexOf(lq) >= 0; };
  var mark = function (s) { s = String(s || ''); var i = s.toLowerCase().indexOf(lq); if (i < 0) return h(s.slice(0, 160)); var a = Math.max(0, i - 60); return (a ? '…' : '') + h(s.slice(a, i)) + '<mark class="hl">' + h(s.slice(i, i + q.length)) + '</mark>' + h(s.slice(i + q.length, i + q.length + 100)) + '…'; };
  var R = [];
  D.orgs.forEach(function (o) { if (hit(o.name, o.notes)) R.push([jenisOf(o), '#/org/' + o.id, o.name, mark(o.notes || o.category)]); });
  D.contacts.forEach(function (c) { if (hit(c.full_name, c.role, c.phone, c.email, (c.tags || []).join(' '))) R.push(['PIC', '#/org/' + c.org_id, c.full_name + ' · ' + orgName(c.org_id), mark([c.role, c.phone, c.email].filter(Boolean).join(' · '))]); });
  D.projects.forEach(function (p) { if (hit(p.title, p.next_action, p.program)) R.push(['Projek', '#/project/' + p.id, p.title + ' · ' + orgName(p.org_id), mark(p.next_action || p.status)]); });
  D.meetings.forEach(function (m) { if (hit(m.title, m.summary, m.decisions, m.raw_note, m.location)) R.push(['Meeting', '#/meeting/' + m.id, m.title + ' · ' + fmt(dLocal(m.meeting_at)), mark([m.summary, m.decisions, m.raw_note].filter(Boolean).join(' · '))]); });
  D.interactions.forEach(function (x) { if (hit(x.summary)) R.push(['Log', x.project_id ? '#/project/' + x.project_id : '#/org/' + x.org_id, x.channel + ' · ' + orgName(x.org_id) + ' · ' + fmt(dLocal(x.happened_at)), mark(x.summary)]); });
  D.documents.forEach(function (d) { if (hit(d.title, d.reference_no)) R.push(['Dokumen', '#/docs', d.title + ' · ' + orgName(d.org_id), mark((d.reference_no ? 'Ruj. ' + d.reference_no + ' · ' : '') + d.status)]); });
  D.tasks.forEach(function (x) { if (hit(x.description, x.assignee)) R.push(['Tindakan', x.project_id ? '#/project/' + x.project_id : '#/tasks', x.description, mark(x.assignee + ' · ' + x.status)]); });
  D.inbox.forEach(function (x) { if (hit(x.body)) R.push(['Conteng', '#/inbox', 'Conteng ' + fmt(dLocal(x.created_at)), mark(x.body)]); });
  return header(R.length + ' hasil', 'Carian: "' + h(q) + '"') + '<section class="card">' + (R.length ? R.slice(0, 200).map(function (r) { return '<a href="' + r[1] + '" class="listrow" style="text-decoration:none;color:var(--ink)"><span class="tag" style="min-width:84px;text-align:center">' + r[0] + '</span><div style="min-width:0"><div style="font-weight:600">' + h(r[2]) + '</div><div class="sub" style="overflow-wrap:anywhere">' + r[3] + '</div></div></a>'; }).join('') : '<div class="empty">Tiada hasil</div>') + '</section>';
}

// ---------- Tetapan ----------
function vSettingsOld() {
  var counts = TABLES.filter(function (t) { return t !== 'meeting_contacts'; }).map(function (t) { return t + ': ' + D[t].length; }).join(' · ');
  return header('Akaun, data &amp; import', 'Tetapan') +
    '<section class="card"><h2>Akaun</h2><div>Log masuk sebagai <b>' + h(S.email || '') + '</b></div><div class="sub">' + h(counts) + '</div><div><button class="btn" data-act="logout">Log keluar</button></div></section>' +
    '<section class="card"><h2>Import data</h2><p class="sub" style="margin:0;line-height:1.6">Import data surau dibuat sekali oleh pasukan teknikal (lihat PANDUAN.md, bahagian Import).</p></section>' +
    (aiOn() ? '<section class="card"><h2>Susun dengan AI</h2><p class="sub" style="margin:0;line-height:1.6">Butang <b>Susun dengan AI</b> menghantar conteng beserta senarai surau / masjid, projek dan PIC anda kepada Claude (melalui Supabase Edge Function) untuk dicadangkan susunannya. Tiada apa disimpan sebelum anda tekan Simpan. Memerlukan rahsia <b>ANTHROPIC_API_KEY</b> di Supabase (lihat PANDUAN).</p></section>' : '');
}

// ---------- Borang (modal) ----------
function modal(title, body, submitLabel, onSubmit, opt) {
  opt = opt || {};
  $('#modal-root').innerHTML = '<div class="modal-bg" data-close-bg><form class="modal" role="dialog" aria-modal="true" aria-label="' + h(title) + '" data-form="modal"' + (opt.wide ? ' style="max-width:780px"' : '') + '><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2>' + h(title) + '</h2><button type="button" class="btn sm" data-close aria-label="Tutup">✕</button></div>' + body +
    '<div class="mfoot">' + (opt.extra || '') + '<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn primary">' + h(submitLabel) + '</button></div></form></div>';
  S.onSubmit = onSubmit;
  var first = $('#modal-root input:not([type=hidden]):not([type=checkbox]), #modal-root select, #modal-root textarea'); if (first) first.focus();
}
function closeModal() { $('#modal-root').innerHTML = ''; S.onSubmit = null; }
function formObj(form) { var o = {}; $$('input,select,textarea', form).forEach(function (el) { if (!el.name || el.disabled) return; if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else if (el.type === 'checkbox') { if (el.dataset.multi) { (o[el.name] = o[el.name] || []); if (el.checked) o[el.name].push(el.value); } else o[el.name] = el.checked; } else if (el.type !== 'file') o[el.name] = String(el.value).trim(); }); return o; }
function F(label, html, full) { return '<label class="field"' + (full ? ' style="grid-column:1/-1"' : '') + '>' + label + html + '</label>'; }
function inp(name, val, attrs) { return '<input name="' + name + '" value="' + h(val == null ? '' : val) + '" ' + (attrs || '') + '>'; }
function sel(name, list, val, blank, attrs) { return '<select name="' + name + '" ' + (attrs || '') + '>' + opts(list, val, blank) + '</select>'; }
function ta(name, val, rows, attrs) { return '<textarea name="' + name + '" rows="' + (rows || 3) + '" ' + (attrs || '') + '>' + h(val || '') + '</textarea>'; }
function orgOptions() { return sortBy(D.orgs, 'name').map(function (o) { return [o.id, o.name]; }); }
function projOptions(orgId) { return sortBy(D.projects.filter(function (p) { return !orgId || p.org_id === orgId; }), 'title').map(function (p) { return [p.id, (orgId ? '' : orgName(p.org_id) + ' · ') + p.title + ' (' + p.status + ')']; }); }

function mOrg(o, jenis) {
  var J = o ? jenisOf(o) : (jenis === 'Agensi' ? 'Agensi' : 'Surau / Masjid');
  modal(o ? 'Edit ' + J.toLowerCase() : J + ' baharu', '<div class="fgrid">' + F('Nama *', inp('name', o && o.name, 'required'), true) + F('Jenis', sel('jenis', M.jenis, J)) + F('Kawasan', kawasanInput('category', o ? o.category : '')) + F('Alamat', inp('address', o && o.address)) + F('Catatan', ta('notes', o && o.notes, 3), true) +
    (o ? '' : F('Nama PIC', inp('pic_name', '', 'placeholder="cth: Ustaz Ahmad (Imam)"'), true) + F('No. telefon', inp('pic_phone', '', 'type="tel" placeholder="01X-XXX XXXX"')) + F('E-mel', inp('pic_email', '', 'type="email"'))) + '</div>' +
    (o ? '' : '<label style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="with_project" checked style="width:18px;height:18px;accent-color:var(--accent)"> Cipta projek pertama sekali ("SuLOh ' + new Date().getFullYear() + '")</label>'), 'Simpan',
    function (f) { var nJ = f.jenis === 'Agensi' ? 'Agensi' : 'Surau / Masjid'; return run(async function () {
      var row = cleanObj({ name: f.name, jenis: nJ, category: SURAU.normKawasan(f.category, M.kategori), address: f.address, notes: f.notes });
      if (o) await upd('orgs', o.id, row);
      else { var r = await ins('orgs', [row]); S.newId = r[0].id;
        if (f.pic_name || f.pic_phone || f.pic_email) await ins('contacts', [cleanObj({ org_id: r[0].id, full_name: f.pic_name || 'PIC ' + f.name, phone: f.pic_phone, email: f.pic_email })]);
        if (f.with_project) await ins('projects', [{ org_id: r[0].id, title: 'SuLOh ' + new Date().getFullYear(), program: 'Suloh Percuma', next_followup: addDays(today(), 3), next_action: 'Hubungi PIC' }]); }
    }, !o ? 'Disimpan dalam tab ' + nJ : (nJ !== J ? 'Disimpan, kini dalam tab ' + nJ : 'Disimpan')).then(function (ok) { if (ok) { closeModal(); if (!o && S.newId) go('org', S.newId); } }); },
    o ? { extra: '<button type="button" class="btn" style="margin-right:auto" data-act="del-org" data-id="' + o.id + '">Padam</button>' } : null);
}
function mContact(orgId, c) {
  modal(c ? 'Edit PIC' : 'PIC baharu', '<div class="fgrid">' + F('Nama penuh *', inp('full_name', c && c.full_name, 'required'), true) + F('Jawatan', inp('role', c && c.role)) + F('No. telefon', inp('phone', c && c.phone, 'type="tel" placeholder="01X-XXX XXXX"')) + F('E-mel', inp('email', c && c.email, 'type="email"')) + F('Tag (pisah dengan koma)', inp('tags', c && c.tags ? c.tags.join(', ') : '', 'placeholder="PembuatKeputusan, HR"')) + F('Catatan', ta('notes', c && c.notes, 2), true) + '</div>', 'Simpan',
    function (f) { var row = cleanObj({ full_name: f.full_name, role: f.role, phone: f.phone, email: f.email, notes: f.notes }); row.tags = f.tags ? f.tags.split(',').map(function (s) { return s.trim().replace(/^#/, ''); }).filter(Boolean) : [];
      return run(async function () { if (c) await upd('contacts', c.id, row); else { row.org_id = orgId; await ins('contacts', [row]); } }, 'PIC disimpan', ['contacts']).then(function (ok) { if (ok) closeModal(); }); },
    c ? { extra: '<button type="button" class="btn" style="margin-right:auto" data-act="del-contact" data-id="' + c.id + '">Padam</button>' } : null);
}
function mProject(orgId, p) {
  modal(p ? 'Edit projek' : 'Projek baharu', '<div class="fgrid">' + F('Surau / Masjid / Agensi *', sel('org_id', orgOptions(), p ? p.org_id : orgId, 'Pilih…', 'required'), true) + F('Tajuk projek *', inp('title', p ? p.title : '', 'required placeholder="cth: Bengkel Usolli Nov 2026"'), true) +
    F('Program', sel('program', M.program, p ? p.program : 'Suloh Percuma', '—')) + F('Keutamaan', sel('priority', M.priority, p ? p.priority : 'Sederhana')) + F('PIC dalaman', picInput('pic_dalaman', p && p.pic_dalaman)) +
    (p ? '' : F('Tarikh follow-up pertama *', inp('next_followup', addDays(today(), 3), 'type="date" required')) + F('Tindakan', inp('next_action', 'Hubungi PIC'))) +
    F('Nilai anggaran (RM)', inp('value_rm', p && p.value_rm, 'inputmode="decimal"')) + '</div>', 'Simpan',
    function (f) { var row = cleanObj({ org_id: f.org_id, title: f.title, program: f.program, priority: f.priority || 'Sederhana', pic_dalaman: f.pic_dalaman, value_rm: f.value_rm ? Number(String(f.value_rm).replace(/[^\d.]/g, '')) : '' });
      if (!p) { row.next_followup = f.next_followup; row.next_action = f.next_action || null; }
      return run(async function () { if (p) await upd('projects', p.id, row); else { var r = await ins('projects', [row]); S.newId = r[0].id; } }, 'Projek disimpan', ['projects']).then(function (ok) { if (ok) { closeModal(); if (!p) go('project', S.newId); } }); },
    p ? { extra: '<button type="button" class="btn" style="margin-right:auto" data-act="del-project" data-id="' + p.id + '">Padam</button>' } : null);
}
/** Senarai sebab reject; sebab semasa projek (cth. dari import) yang tiada dalam senarai dikekalkan sebagai pilihan tambahan. */
function rejectReasons(p) { return p.reject_reason && M.sebabReject.indexOf(p.reject_reason) < 0 ? M.sebabReject.concat([p.reject_reason]) : M.sebabReject; }
/** Borang tukar status. `to` (pilihan) = status yang dipilih awal (cth. bila kad diseret). */
function mStatus(p, to) {
  S.ms = to || p.status;
  var body = function () {
    var s = S.ms, won = s === 'Confirm' || s === 'Selesai';
    return '<div class="sub">Sekarang: ' + sB(p.status) + '</div><fieldset style="border:0;padding:0;margin:0"><legend style="font-size:0.8125rem;font-weight:600;margin-bottom:8px">Status baharu *</legend><div class="sgrid">' + M.status.map(function (x) { return '<button type="button" data-ms="' + x + '" aria-pressed="' + (x === s) + '">' + x + '</button>'; }).join('') + '</div></fieldset>' +
      (s === 'Potensi' ? '<div class="box fgrid" style="background:var(--amber-bg)">' + F('Tarikh &amp; masa meeting (jika ada)', inp('meeting_at', '', 'type="datetime-local"')) + F('Lokasi / pautan', inp('location', '', 'placeholder="cth: Pejabat TSG / Google Meet"')) + F('Tajuk meeting', inp('mtitle', 'Meeting ' + orgName(p.org_id)), true) + '<div class="sub" style="grid-column:1/-1">Isi tarikh meeting jika sudah ditetapkan; ia akan masuk Kalendar.</div></div>' : '') +
      (won ? '<div class="box fgrid" style="background:var(--green-tint)">' + F('Program' + (s === 'Confirm' ? ' *' : ''), sel('program', M.program, p.program, '—', s === 'Confirm' ? 'required' : '')) + F('Tarikh program' + (s === 'Confirm' ? ' *' : ''), inp('program_date', p.program_date, 'type="date"' + (s === 'Confirm' ? ' required' : ''))) + F('Nilai (RM)', inp('value_rm', p.value_rm, 'inputmode="decimal"')) + '</div>' : '') +
      (s === 'Reject' ? '<div class="box" style="background:var(--rej-tint)">' + F('Sebab ditolak *', sel('reject_reason', rejectReasons(p), p.reject_reason, null, 'required')) + '<label style="display:flex;align-items:center;gap:10px"><input type="checkbox" name="retry" style="width:20px;height:20px;accent-color:var(--accent)"> Ingatkan saya cuba semula selepas 6 bulan</label></div>' : '') +
      (M.closed.indexOf(s) < 0 ? '<div class="box fgrid" style="background:var(--surface-2)">' + F('Tarikh follow-up seterusnya *', inp('next_followup', p.next_followup && p.next_followup >= today() ? p.next_followup : addDays(today(), 7), 'type="date" required')) + F('Tindakan', sel('next_action', ['Call PIC', 'WhatsApp PIC', 'Hantar proposal', 'Set meeting', 'Hantar surat', 'Tunggu jawapan'], p.next_action)) + '</div>' : '') +
      F('Catatan', ta('note', '', 3, 'placeholder="Apa yang berlaku?"'));
  };
  modal('Tukar status · ' + p.title, '<div data-msbody>' + body() + '</div>', 'Simpan status', function (f) {
    var s = S.ms, patch = { status: s, reject_reason: null };
    if (s === 'Confirm' || s === 'Selesai') { patch.program = f.program || p.program || null; patch.program_date = f.program_date || p.program_date || null; patch.value_rm = f.value_rm ? Number(String(f.value_rm).replace(/[^\d.]/g, '')) : p.value_rm; patch.next_followup = null; patch.next_action = null; }
    else if (s === 'Reject') { patch.reject_reason = f.reject_reason; patch.next_followup = f.retry ? addDays(today(), 180) : null; patch.next_action = f.retry ? 'Cuba semula' : null; }
    else { patch.next_followup = f.next_followup; patch.next_action = f.next_action; }
    var mt = s === 'Potensi' && f.meeting_at;
    return run(async function () {
      await upd('projects', p.id, patch);
      if (mt) await ins('meetings', [{ org_id: p.org_id, project_id: p.id, title: f.mtitle || 'Meeting', meeting_at: new Date(f.meeting_at).toISOString(), location: f.location || null }]);
      await ins('interactions', [{ org_id: p.org_id, project_id: p.id, channel: 'Status', summary: 'Status → ' + s + (patch.reject_reason ? ' (' + patch.reject_reason + ')' : '') + (mt ? ' · meeting ' + fmtDT(new Date(f.meeting_at).toISOString()) : '') + (f.note ? '\n' + f.note : '') }]);
    }, 'Status dikemas kini', ['projects', 'meetings', 'interactions']).then(function (ok) { if (ok) closeModal(); });
  });
  S.msRender = function () { $('[data-msbody]').innerHTML = body(); };
}
function mMeeting(ctx, m) {
  ctx = ctx || {}; var orgId = m ? m.org_id : ctx.org || '', projId = m ? m.project_id : ctx.project || '';
  var pids = m ? participants(m.id).map(function (c) { return c.id; }) : [];
  var dt = m ? localDT(m.meeting_at) : localDT(new Date().toISOString());
  modal(m ? 'Edit nota meeting' : 'Nota meeting', '<div class="fgrid">' + F('Surau / Masjid / Agensi *', sel('org_id', orgOptions(), orgId, 'Pilih…', 'required data-dep="org"')) + F('Projek', '<select name="project_id" data-dep="proj">' + opts(projOptions(orgId), projId, '— Tiada projek —') + '</select>') +
    F('Tajuk *', inp('title', m ? m.title : '', 'required placeholder="cth: Meeting HR TSG – bengkel Usolli"'), true) + F('Tarikh &amp; masa *', inp('meeting_at', dt, 'type="datetime-local" required')) + F('Lokasi / pautan', inp('location', m && m.location)) +
    '<div class="field" style="grid-column:1/-1">Peserta<div class="checks" data-dep="people">' + peopleChecks(orgId, pids) + '</div></div>' +
    F('Ringkasan perbincangan', ta('summary', m && m.summary, 4, 'placeholder="Perkara utama yang dibincangkan"'), true) + F('Keputusan', ta('decisions', m && m.decisions, 2), true) + '</div>' +
    '<div class="field">Tindakan susulan baharu<div class="rows-ed" data-rows>' + actionRow() + '</div><button type="button" class="btn sm" data-act="add-row" style="align-self:flex-start">+ Tambah tindakan</button></div>' +
    F('Conteng asal', ta('raw_note', m ? m.raw_note : ctx.raw || '', 3), true), 'Simpan nota',
    function (f, form) {
      var rows = $$('[data-rows] .row-ed', form).map(function (r) { return { description: $('[name=t_desc]', r).value.trim(), assignee: $('[name=t_who]', r).value.trim() || 'Saya', due_date: $('[name=t_due]', r).value || null }; }).filter(function (r) { return r.description; });
      var row = cleanObj({ org_id: f.org_id, project_id: f.project_id, title: f.title, meeting_at: new Date(f.meeting_at).toISOString(), location: f.location, summary: f.summary, decisions: f.decisions, raw_note: f.raw_note });
      return run(async function () {
        var id;
        if (m) { await upd('meetings', m.id, row); id = m.id; await del('meeting_contacts', 'meeting_id', id); }
        else { var r = await ins('meetings', [row]); id = r[0].id; }
        var ppl = f.people || [];
        if (ppl.length) await ins('meeting_contacts', ppl.map(function (c) { return { meeting_id: id, contact_id: c }; }));
        if (rows.length) await ins('tasks', rows.map(function (t) { return Object.assign(t, { meeting_id: id, project_id: row.project_id }); }));
        if (ctx.inbox) await upd('inbox', ctx.inbox, { status: 'Disusun', meeting_id: id, processed_at: new Date().toISOString() });
        S.newId = id;
      }, 'Nota meeting disimpan', ['meetings', 'meeting_contacts', 'tasks', 'inbox', 'projects']).then(function (ok) { if (ok) { closeModal(); go('meeting', S.newId); } });
    }, { wide: true });
}
function peopleChecks(orgId, sel) { var cs = orgId ? contactsOf(orgId) : []; return cs.length ? cs.map(function (c) { return '<label><input type="checkbox" name="people" data-multi="1" value="' + c.id + '"' + (sel.indexOf(c.id) >= 0 ? ' checked' : '') + '>' + h(c.full_name) + (c.role ? ' · ' + h(c.role) : '') + '</label>'; }).join('') : '<span class="sub">' + (orgId ? 'Tiada PIC untuk surau / masjid ini. Tambah di halaman surau / masjid.' : 'Pilih surau / masjid dahulu') + '</span>'; }
function actionRow(t) { t = t || {}; return '<div class="row-ed"><input name="t_desc" class="desc" placeholder="Tindakan, cth: Hantar quotation" aria-label="Tindakan" value="' + h(t.description || '') + '"><select name="t_who" aria-label="Siapa">' + opts(M.assignee, t.assignee === 'Boss' ? 'Boss' : 'Saya') + '</select><input name="t_due" type="date" aria-label="Tarikh akhir" value="' + h(t.due_date && /^\d{4}-\d{2}-\d{2}$/.test(t.due_date) ? t.due_date : '') + '"><button type="button" class="btn sm" data-act="del-row" aria-label="Buang baris">✕</button></div>'; }
function mLog(ctx) {
  ctx = ctx || {}; var orgId = ctx.org || '';
  modal('Log perbualan', '<div class="fgrid">' + F('Surau / Masjid / Agensi *', sel('org_id', orgOptions(), orgId, 'Pilih…', 'required data-dep="org"')) + F('Projek', '<select name="project_id" data-dep="proj">' + opts(projOptions(orgId), ctx.project || '', '— Tiada projek —') + '</select>') +
    F('Dengan siapa', '<select name="contact_id" data-dep="contact">' + opts(orgId ? contactsOf(orgId).map(function (c) { return [c.id, c.full_name]; }) : [], '', '—') + '</select>') + F('Saluran', sel('channel', M.channel, 'WhatsApp')) +
    F('Apa yang berlaku *', ta('summary', '', 3, 'required placeholder="cth: Call En Ahmad, setuju semak draf proposal"'), true) + F('Tarikh', inp('happened', today(), 'type="date"')) + F('Follow-up seterusnya', inp('next_followup', '', 'type="date"')) + '</div><div data-fu-box>' + followupBox(ctx.project) + '</div><div class="sub">Jika projek dipilih, tarikh follow-up projek dikemas kini.</div>', 'Simpan log',
    function (f) { var p = f.project_id && projOf(f.project_id), fu = f.as_followup && p ? followupPatch(p, f.next_followup) : null; return run(async function () {
      var when = f.happened === today() ? new Date().toISOString() : new Date(f.happened + 'T09:00:00').toISOString();
      await ins('interactions', [cleanObj({ org_id: f.org_id, project_id: f.project_id, contact_id: f.contact_id, channel: f.channel, summary: f.summary, happened_at: when, next_followup: f.next_followup })]);
      if (fu) await upd('projects', f.project_id, fu);
      else if (f.project_id && f.next_followup) await upd('projects', f.project_id, { next_followup: f.next_followup });
    }, fu ? 'Log disimpan · ' + fasaText({ fasa: fu.fasa, program: p.program }) : 'Log disimpan', ['interactions', 'projects']).then(function (ok) { if (ok) closeModal(); }); });
}
function prioPick(name, val) { return '<div class="seg" role="radiogroup" aria-label="Keutamaan">' + M.priority.map(function (x) { return '<label class="segopt"><input type="radio" name="' + name + '" value="' + x + '"' + (x === val ? ' checked' : '') + '><span>' + x + '</span></label>'; }).join('') + '</div>'; }
function mTask(ctx, x) {
  ctx = ctx || {};
  modal(x ? 'Edit tindakan' : 'Tindakan baharu', '<div class="fgrid">' + F('Tindakan *', inp('description', x && x.description, 'required'), true) + F('Projek', sel('project_id', projOptions(''), x ? x.project_id : ctx.project || '', '— Tiada projek —'), true) +
    F('Siapa', sel('assignee', M.assignee, x ? (x.assignee === 'Boss' ? 'Boss' : 'Saya') : 'Saya')) + '<div class="field">Keutamaan' + prioPick('priority', x ? x.priority || 'Sederhana' : 'Sederhana') + '</div>' +
    F('Tarikh akhir', inp('due_date', x ? x.due_date : ctx.due || '', 'type="date"')) + F('Masa (pilihan)', inp('due_time', x && x.due_time ? String(x.due_time).slice(0, 5) : '', 'type="time"')) +
    (x ? F('Status', sel('status', M.taskStatus, x.status)) : '') + '</div>', 'Simpan',
    function (f) { var row = cleanObj({ description: f.description, project_id: f.project_id, assignee: f.assignee || 'Saya', due_date: f.due_date, due_time: f.due_time, priority: f.priority || 'Sederhana' }); if (x) { row.status = f.status; row.done_at = f.status === 'Selesai' ? (x.done_at || new Date().toISOString()) : null; } else if (ctx.meeting) row.meeting_id = ctx.meeting;
      return run(async function () { if (x) await upd('tasks', x.id, row); else await ins('tasks', [row]); }, 'Tindakan disimpan', ['tasks', 'projects']).then(function (ok) { if (ok) closeModal(); }); },
    x ? { extra: '<button type="button" class="btn" style="margin-right:auto" data-act="del-task" data-id="' + x.id + '">Padam</button>' } : null);
}
var NUM = function (v) { return v ? Number(String(v).replace(/[^\d.]/g, '')) : null; };
/** Borang dokumen. Baharu: boleh tanda beberapa jenis sekali gus (satu rekod setiap jenis). No. rujukan hanya untuk Surat. */
function docPer(t, v) {
  v = v || {}; var k = t.replace(/\W/g, '');
  return '<div class="box fgrid doc-per" data-type="' + h(t) + '" style="background:var(--surface-2)"><div style="grid-column:1/-1;font-weight:800">' + h(t) + '</div>' +
    F('Tajuk', inp('title_' + k, v.title || '', 'placeholder="Kosongkan untuk tajuk auto: ' + h(t) + ' – projek"'), true) +
    (t === 'Surat' ? F('No. rujukan', inp('ref_' + k, v.reference_no || '', 'placeholder="cth: GNG/SR/2026/031"')) : '') +
    (t === 'Proposal' || t === 'Quotation' ? F('Nilai (RM)', inp('val_' + k, v.value_rm == null ? '' : v.value_rm, 'inputmode="decimal"')) : '') +
    F('Pautan Google Drive', inp('url_' + k, v.file_url || '', 'type="url" placeholder="https://drive.google.com/…"'), true) + '</div>';
}
function mDoc(ctx, d) {
  ctx = ctx || {}; var orgId = d ? d.org_id : ctx.org || '', projId = d ? d.project_id : ctx.project || '';
  var types = d ? [d.doc_type] : [ctx.type || 'Proposal'];
  var body = '<div class="fgrid">' + F('Surau / Masjid / Agensi *', sel('org_id', orgOptions(), orgId, 'Pilih…', 'required data-dep="org"')) + F('Projek', '<select name="project_id" data-dep="proj">' + opts(projOptions(orgId), projId, '— Tiada projek —') + '</select>') +
    (d ? '' : '<div class="field" style="grid-column:1/-1">Jenis * <span class="sub">(tanda lebih daripada satu jika dihantar serentak)</span><div class="checks" data-doctypes>' + M.docType.map(function (t) { return '<label><input type="checkbox" name="types" data-multi="1" value="' + t + '"' + (types.indexOf(t) >= 0 ? ' checked' : '') + '>' + t + '</label>'; }).join('') + '</div></div>') +
    F('Status', sel('status', M.docStatus, d ? d.status : 'Draf')) + F('Tarikh dihantar', inp('sent_at', d && d.sent_at, 'type="date"')) + F('Cara hantar', sel('sent_method', M.sentMethod, d && d.sent_method, '—')) + F('Tarikh akhir', inp('due_date', d && d.due_date, 'type="date"')) + '</div>' +
    '<div data-perbox style="display:flex;flex-direction:column;gap:10px">' + types.map(function (t) { return docPer(t, d); }).join('') + '</div>';
  modal(d ? 'Edit dokumen' : 'Dokumen baharu', body, 'Simpan', function (f) {
    var ts = d ? [d.doc_type] : (f.types || []);
    if (!ts.length) return toast('Tanda sekurang-kurangnya satu jenis', true);
    if (f.status === 'Dihantar' && (!f.sent_at || !f.sent_method)) return toast('Dokumen Dihantar perlukan tarikh dan cara hantar', true);
    var p = projOf(f.project_id);
    var rows = ts.map(function (t) { var k = t.replace(/\W/g, ''); return cleanObj({ org_id: f.org_id, project_id: f.project_id, doc_type: t, status: f.status, title: f['title_' + k] || (t + (p ? ' – ' + p.title : ' – ' + orgName(f.org_id))), reference_no: t === 'Surat' ? f['ref_' + k] : (d ? d.reference_no : ''), file_url: f['url_' + k], value_rm: NUM(f['val_' + k]), sent_at: f.sent_at, sent_method: f.sent_method, due_date: f.due_date }); });
    return run(async function () { if (d) await upd('documents', d.id, rows[0]); else await ins('documents', rows); }, rows.length > 1 ? rows.length + ' dokumen disimpan' : 'Dokumen disimpan', ['documents', 'projects']).then(function (ok) { if (ok) closeModal(); });
  }, Object.assign({ wide: true }, d ? { extra: '<button type="button" class="btn" style="margin-right:auto" data-act="del-doc" data-id="' + d.id + '">Padam</button>' } : {}));
  var st = document.querySelector('#modal-root [name=status]'), sa = document.querySelector('#modal-root [name=sent_at]');
  if (st && sa) st.addEventListener('change', function () { if (st.value === 'Dihantar' && !sa.value) sa.value = today(); });
}
function mTemplate(x) {
  modal(x ? 'Edit templat' : 'Templat baharu', '<div class="fgrid">' + F('Tajuk *', inp('title', x && x.title, 'required placeholder="cth: Templat proposal Usolli"'), true) + F('Jenis', sel('doc_type', M.docType, x ? x.doc_type : 'Proposal')) + F('Pautan Google Drive *', inp('file_url', x && x.file_url, 'type="url" required placeholder="https://docs.google.com/…"'), true) + F('Nota', ta('notes', x && x.notes, 2), true) + '</div>', 'Simpan',
    function (f) { var row = cleanObj({ title: f.title, doc_type: f.doc_type, file_url: f.file_url, notes: f.notes }); return run(async function () { if (x) await upd('templates', x.id, row); else await ins('templates', [row]); }, 'Templat disimpan', ['templates']).then(function (ok) { if (ok) closeModal(); }); },
    x ? { extra: '<button type="button" class="btn" style="margin-right:auto" data-act="del-template" data-id="' + x.id + '">Padam</button>' } : null);
}
function mConteng() {
  if (!aiOn()) return modal('Conteng pantas', F('Apa yang berlaku?', ta('body', '', 7, 'required placeholder="Taip apa sahaja. cth: jumpa imam surau, setuju bengkel 19/11"')) +
    '<div class="sub">Simpan ke Peti Conteng, kemudian "Susun sendiri" untuk jadikan nota meeting.</div>', 'Simpan', function (f) { return saveConteng(f.body, false); });
  modal('Conteng pantas', F('Apa yang berlaku?', ta('body', '', 7, 'required placeholder="Taip apa sahaja. cth: jumpa en wahid tsg, setuju usolli 19/11 40 pax, aku hantar quotation jumaat"')) +
    '<div class="sub">"Simpan &amp; susun": PRM padankan surau / masjid, projek, PIC dan tindakan, kemudian anda semak sebelum disimpan.</div>', 'Simpan & susun',
    function (f) { return saveConteng(f.body, S.submitter !== 'save'); },
    { extra: '<button type="submit" class="btn" value="save">Simpan sahaja</button>' });
}
async function saveConteng(body, withAI) {
  var row = null;
  var ok = await run(async function () { row = (await ins('inbox', [{ body: body }]))[0]; }, withAI ? '' : 'Conteng disimpan', ['inbox']);
  if (!ok) return;
  closeModal();
  if (withAI && row && aiOn()) aiSusun(row);
}
var SPARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 3v4M21 5h-4M5 17v4M7 19H3"/></svg>';
function confirmDel(what, fn) { if (window.confirm('Padam ' + what + '? Tindakan ini tidak boleh diundur.')) fn(); }

// ---------- peristiwa ----------
document.addEventListener('click', function (e) {
  if (e.target.closest('[data-theme-toggle]')) { toggleTheme(); return; }
  // "+N lagi follow-up lewat" (Dashboard / agenda) → Pipeline · Semua projek, disusun ikut tarikh follow-up
  if (e.target.closest('[data-more-late]')) { e.preventDefault(); S.f.ptab = 'list'; S.f.lsort = 'date'; S.f.ldir = 1; S.f.lst = ''; S.f.lq = ''; if (location.hash === '#/pipeline') render(); else go('pipeline'); return; }
  var t = e.target.closest('[data-go],[data-href],[data-act],[data-ppr],[data-dstatus],[data-toggle],[data-cal],[data-ms],[data-close],[data-close-bg],[data-task-edit],[data-doc-edit],[data-contact-edit],[data-inbox-meeting],[data-inbox-copy],[data-inbox-done],[data-inbox-del],[data-task-done],[data-stage],[data-crange]');
  if (!t) return;
  if (t.hasAttribute('data-close-bg') && e.target !== t) return;
  if (t.tagName === 'A' && t.getAttribute('href') === '#') e.preventDefault();
  var d = t.dataset;
  if (d.go) go(d.go);
  else if (d.href) { if (!e.target.closest('a')) location.hash = d.href.slice(1); }
  else if (d.ppr) { S.f.ppr = d.ppr; render(); }
  else if (d.dstatus != null) { S.f.dstatus = d.dstatus; render(); }
  else if (d.toggle) { S.f[d.toggle] = !S.f[d.toggle]; render(); }
  else if (d.cal) { var c = new Date(S.cal[0], S.cal[1] + Number(d.cal), 1); S.cal = [c.getFullYear(), c.getMonth()]; render(); }
  else if (d.ms) { S.ms = d.ms; S.msRender(); }
  else if (d.close != null || d.closeBg != null) closeModal();
  else if (d.taskEdit) mTask({}, byId('tasks', d.taskEdit));
  else if (d.docEdit) mDoc({}, byId('documents', d.docEdit));
  else if (d.contactEdit) { var c0 = byId('contacts', d.contactEdit); mContact(c0.org_id, c0); }
  else if (d.inboxMeeting) { var it = byId('inbox', d.inboxMeeting); mMeeting({ raw: it.body, inbox: it.id }); }
  else if (d.inboxCopy) copyText(claudePrompt([byId('inbox', d.inboxCopy)]));
  else if (d.inboxDone) run(function () { return upd('inbox', d.inboxDone, { status: 'Disusun', processed_at: new Date().toISOString() }); }, 'Ditanda disusun', ['inbox']);
  else if (d.inboxDel) confirmDel('conteng ini', function () { run(function () { return del('inbox', 'id', d.inboxDel); }, 'Dipadam', ['inbox']); });
  else if (d.crange) { S.f.crange = Number(d.crange); render(); }
  else if (d.taskDone) run(function () { return upd('tasks', d.taskDone, { status: 'Selesai', done_at: new Date().toISOString() }); }, 'Tindakan selesai', ['tasks', 'projects']);
  else if (d.stage) { S.f.ppr = 'Semua'; S.f.pcat = ''; S.f.pprog = ''; go('pipeline'); setTimeout(function () { var col = $('[data-col="' + d.stage + '"]'); if (col) col.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); }, 120); }
  else act(d, t);
});
function act(d, t) {
  var a = d.act;
  if (a === 'conteng') mConteng();
  else if (a === 'meeting') mMeeting({ org: d.org, project: d.project });
  else if (a === 'log') mLog({ org: d.org, project: d.project });
  else if (a === 'new-org') mOrg(null, d.jenis);
  else if (a === 'edit-org') mOrg(orgOf(d.id));
  else if (a === 'new-contact') mContact(d.org);
  else if (a === 'new-project') mProject(d.org);
  else if (a === 'edit-project') mProject(null, projOf(d.id));
  else if (a === 'status') mStatus(projOf(d.id));
  else if (a === 'new-task') mTask({ project: d.project, meeting: d.meeting });
  else if (a === 'new-doc') mDoc({ org: d.org, project: d.project });
  else if (a === 'edit-meeting') mMeeting({}, byId('meetings', d.id));
  else if (a === 'add-row') { var box = $('[data-rows]'); box.insertAdjacentHTML('beforeend', actionRow()); $('.row-ed:last-child input', box).focus(); }
  else if (a === 'del-row') { var r = t.closest('.row-ed'); if ($$('.row-ed', r.parentNode).length > 1) r.remove(); else $$('input', r).forEach(function (i) { i.value = ''; }); }
  else if (a === 'export') exportCSV();
  else if (a === 'copy-summary') copyText(withActive(summaryText), 'Ringkasan disalin. Tampal di WhatsApp.');
  else if (a === 'reload') reload(TABLES).then(function () { toast('Data dimuat semula'); });
  else if (a === 'copy-all') copyText(claudePrompt(D.inbox.filter(function (x) { return x.status === 'Belum disusun'; })));
  else if (a === 'logout') sb.auth.signOut().then(function () { location.hash = ''; location.reload(); });
  else if (a === 'del-org') { var dJ = jenisOf(orgOf(d.id)); confirmDel(dJ.toLowerCase() + ' ini beserta semua PIC, projek, meeting, log dan dokumennya', function () { run(function () { return del('orgs', 'id', d.id); }, dJ + ' dipadam').then(function (ok) { if (ok) { closeModal(); go(dJ === 'Agensi' ? 'agensi' : 'orgs'); } }); }); }
  else if (a === 'del-contact') confirmDel('PIC ini', function () { run(function () { return del('contacts', 'id', d.id); }, 'PIC dipadam', ['contacts', 'meeting_contacts']).then(function (ok) { if (ok) closeModal(); }); });
  else if (a === 'del-project') confirmDel('projek ini beserta tindakannya', function () { var p = projOf(d.id); run(function () { return del('projects', 'id', d.id); }, 'Projek dipadam').then(function (ok) { if (ok) { closeModal(); go('org', p.org_id); } }); });
  else if (a === 'del-task') confirmDel('tindakan ini', function () { run(function () { return del('tasks', 'id', d.id); }, 'Dipadam', ['tasks']).then(function (ok) { if (ok) closeModal(); }); });
  else if (a === 'del-doc') confirmDel('dokumen ini', function () { run(function () { return del('documents', 'id', d.id); }, 'Dipadam', ['documents']).then(function (ok) { if (ok) closeModal(); }); });
  else if (a === 'del-meeting') confirmDel('nota meeting ini', function () { run(function () { return del('meetings', 'id', d.id); }, 'Dipadam', ['meetings', 'meeting_contacts', 'tasks', 'inbox']).then(function (ok) { if (ok) go('calendar'); }); });
}
document.addEventListener('change', function (e) {
  var t = e.target;
  if (t.dataset.f) { S.f[t.dataset.f] = t.value; render(); return; }
  if (t.dataset.taskToggle) { var done = t.checked; run(function () { return upd('tasks', t.dataset.taskToggle, { status: done ? 'Selesai' : 'Belum', done_at: done ? new Date().toISOString() : null }); }, done ? 'Tindakan selesai' : 'Dibuka semula', ['tasks', 'projects']); return; }
  if (t.dataset.docStatus) { var patch = { status: t.value }; if (t.value === 'Dihantar') { var d0 = byId('documents', t.dataset.docStatus); if (d0 && !d0.sent_at) patch.sent_at = today(); } run(function () { return upd('documents', t.dataset.docStatus, patch); }, 'Status dokumen dikemas kini', ['documents']); return; }
  if (t.dataset.dep === 'org') {
    var form = t.form, orgId = t.value;
    var ps = $('[data-dep="proj"]', form); if (ps) ps.innerHTML = opts(projOptions(orgId), '', '— Tiada projek —');
    var pp = $('[data-dep="people"]', form); if (pp) pp.innerHTML = peopleChecks(orgId, []);
    var cs = $('[data-dep="contact"]', form); if (cs) cs.innerHTML = opts(contactsOf(orgId).map(function (c) { return [c.id, c.full_name]; }), '', '—');
  }
});
var fTimer;
document.addEventListener('input', function (e) {
  var t = e.target; if (t.dataset.f !== 'oq') return;
  clearTimeout(fTimer); fTimer = setTimeout(function () { S.f.oq = t.value; render(); var el = $('[data-f="oq"]'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 250);
});
document.addEventListener('submit', function (e) {
  var form = e.target; e.preventDefault();
  if (form.id === 'login-form') return doLogin(form);
  if (form.id === 'search-form') { var q = $('#search-q').value.trim(); if (q) go('search', q); return; }
  S.submitter = e.submitter && e.submitter.value || '';
  $$('[type=submit]', form).forEach(function (b) { b.disabled = true; b.setAttribute('data-busy', ''); });
  var f = formObj(form);
  if (form.dataset.form === 'modal' && S.onSubmit) { var r = S.onSubmit(f, form); if (!r || !r.then) unbusy(); }
  else if (form.dataset.form === 'conteng') saveConteng(f.body, S.submitter === 'ai').finally(unbusy);
  else if (form.dataset.form === 'import') window.PRM_IMPORT(form).finally(unbusy);
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && S.onSubmit) closeModal();
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { var q = $('#search-q'); if (q && !$('#app').hidden) { e.preventDefault(); q.focus(); q.select(); } }
});
window.addEventListener('hashchange', function () { parseRoute(); render(); window.scrollTo(0, 0); });

// ---------- log masuk & mula ----------
async function doLogin(form) {
  var f = formObj(form), btn = $('[type=submit]', form); btn.disabled = true; $('#login-err').textContent = '';
  var res = await sb.auth.signInWithPassword({ email: f.email, password: f.password });
  btn.disabled = false;
  if (res.error) { $('#login-err').textContent = /Invalid login/i.test(res.error.message) ? 'E-mel atau kata laluan salah.' : res.error.message; return; }
  await start(res.data.session);
}
async function start(session) {
  S.email = session && session.user && session.user.email; S.meta = (session && session.user && session.user.user_metadata) || {};
  $('#login').hidden = true; $('#app').hidden = false;
  parseRoute(); $('#main').innerHTML = '<div class="loading">Memuatkan data…</div>';
  try { await loadAll(); } catch (e) { $('#main').innerHTML = '<div class="empty">' + h(friendlyErr(e)) + '</div>'; return; }
  render();
}
function showLogin(note) { $('#app').hidden = true; $('#login').hidden = false; if (note) $('#login-note').textContent = note; }
window.addEventListener('DOMContentLoaded', async function boot() {
  var C = window.PRM_CONFIG || {};
  if (!/^https:\/\/.+\.supabase\.co/.test(C.url || '') || !C.anonKey || /TAMPAL/.test(C.anonKey)) {
    showLogin(); $('#login-form').innerHTML = ($('.login-logo') ? $('.login-logo').outerHTML : '') + '<h1>Tetapan belum lengkap</h1><p class="sub" style="line-height:1.6">Buka fail <b>config.js</b> dan tampal <b>Project URL</b> serta <b>anon public key</b> dari Supabase (Project Settings → API). Lihat PANDUAN.md.</p>'; return;
  }
  if (!window.supabase || !window.supabase.createClient) { showLogin('Tidak dapat memuatkan pustaka Supabase. Semak sambungan internet.'); return; }
  sb = window.supabase.createClient(C.url, C.anonKey);
  window.PRM_SB = function () { return sb; };
  window.PRM_RELOAD = function () { return reload(TABLES); };
  var s = await sb.auth.getSession();
  if (s.data && s.data.session) start(s.data.session); else showLogin();
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') showLogin('Anda telah log keluar.'); });
});
