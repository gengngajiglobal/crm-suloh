/* CRM Carian Surau v1.5 — pembantu bersama, Dashboard & Laporan */
'use strict';

var STAGES = ['Kenalan baru', 'Follow up', 'Potensi', 'Tunggu lulus', 'Confirm'];
var AVC = ['#0F766E', '#B45309', '#7C3AED', '#BE185D', '#1D4ED8', '#15803D', '#C2410C'];
var I = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
var IC = {
  phone: I('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'),
  chat: I('<path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z"/>'),
  mail: I('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'),
  cal: I('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
  pen: I('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  doc: I('<path d="M7 3h7l5 5v13H7zM14 3v5h5"/>'),
  task: I('<path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'),
  flag: I('<path d="M5 21V4h11l-2 4 2 4H5"/>'),
  people: I('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>'),
  pin: I('<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>'),
  build: I('<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/>'),
  trend: I('<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>'),
  trophy: I('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>'),
  target: I('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>'),
  print: I('<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z"/>'),
  copy: I('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>')
};

function rmK(n) { n = Number(n) || 0; return n >= 1e6 ? 'RM' + (n / 1e6).toFixed(1) + 'J' : n >= 1e4 ? 'RM' + (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'K' : 'RM' + n.toLocaleString('en-MY'); }
function sumRM(L) { return L.reduce(function (s, p) { return s + (Number(p.value_rm) || 0); }, 0); }
function initials(n) { var w = String(n || '?').replace(/^(en|encik|pn|puan|tn|tuan|dr|ust|ustzh|ustaz|ustazah|cik|dato'?|datin)\.?\s+/i, '').split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + ((w[1] || '')[0] || '')).toUpperCase(); }
function avatar(name, size) { var n = String(name || '?'), c = AVC[[].reduce.call(n, function (a, ch) { return a + ch.charCodeAt(0); }, 0) % AVC.length]; return '<span class="avatar" style="background:' + c + (size ? ';width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * .36) + 'px' : '') + '" aria-hidden="true">' + h(initials(n)) + '</span>'; }
function mainContact(orgId) { var cs = contactsOf(orgId); return cs.filter(function (c) { return c.phone; })[0] || cs[0] || null; }
/** Sasaran sebulan (utama) dan tahap pertama. Disimpan dalam pelayar ini. */
function numLS(k, def) { var v = 0; try { v = Number(localStorage.getItem(k)); } catch (e) {} return v > 0 ? v : def; }
function saveLS(k, v, def) { var n = Number(String(v == null ? '' : v).replace(/[^\d.]/g, '')); if (!(n > 0)) n = def; try { localStorage.setItem(k, String(n)); } catch (e) {} return n; }
function getTarget() { return numLS('prm-target', 50000); }
function setTarget(v) { return saveLS('prm-target', v, 50000); }
function getFloor() { return numLS('prm-floor', 25000); }
function setFloor(v) { return saveLS('prm-floor', v, 25000); }
function ymKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
function monthAdd(n) { var d = new Date(); return new Date(d.getFullYear(), d.getMonth() + n, 1); }
function stLog(pid, re) { return D.interactions.filter(function (x) { return x.project_id === pid && x.channel === 'Status' && re.test(x.summary || ''); }).sort(function (a, b) { return String(a.happened_at).localeCompare(String(b.happened_at)); })[0]; }
/** Tarikh projek dikunci: kali pertama status ke Confirm (atau terus Selesai/Done). Tiada log → tarikh program → updated_at. */
function lockDate(p) {
  if (p.status !== 'Confirm' && p.status !== 'Selesai') return '';
  var hit = stLog(p.id, /Status → Confirm/) || stLog(p.id, /Status → (Selesai|Done)/);
  return hit ? dLocal(hit.happened_at) : (p.program_date || dLocal(p.updated_at));
}
function rejectDate(p) { if (p.status !== 'Reject') return ''; var x = stLog(p.id, /Status → Reject/); return x ? dLocal(x.happened_at) : dLocal(p.updated_at); }
function wonIn(from, to) { return D.projects.filter(function (p) { var d = lockDate(p); return d && d >= from && d <= to; }); }
function lostIn(from, to) { return D.projects.filter(function (p) { var d = rejectDate(p); return d && d >= from && d <= to; }); }
function monthRange(d) { return [isoDate(new Date(d.getFullYear(), d.getMonth(), 1)), isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; }
function lateDays(iso) { return daysLate(iso); }
function dueBadge(iso, closedish) {
  if (!iso) return '<span class="due none">Tiada tarikh</span>';
  var n = daysLate(iso);
  if (closedish) return '<span class="due">' + (n === 0 ? 'Hari ini' : n < 0 ? (-n) + ' hari lagi' : fmtS(iso)) + '</span>';
  return n > 0 ? '<span class="due late">Lewat ' + n + ' hari</span>' : n === 0 ? '<span class="due today">Hari ini</span>' : '<span class="due">' + fmtS(iso) + '</span>';
}

// ---------- Worklist ----------
function worklist(st) {
  var L = D.projects.filter(function (p) { return p.status === st; }).map(function (p) {
    var c = mainContact(p.org_id);
    return { p: p, org: orgName(p.org_id), pic: c ? c.full_name : '', action: st === 'Confirm' ? (p.program ? 'Program ' + p.program : 'Program') : (p.next_action || 'Follow up'), date: st === 'Confirm' ? p.program_date : p.next_followup };
  });
  return L.sort(function (a, b) { if (!a.date) return 1; if (!b.date) return -1; return a.date.localeCompare(b.date); });
}
function wlKey() { var k = S.f.wl; if (!k) { try { k = localStorage.getItem('prm-wl'); } catch (e) {} } return STAGES.indexOf(k) >= 0 ? k : 'Tunggu lulus'; }
function wlPanel() {
  var cur = wlKey(), L = worklist(cur);
  return '<aside class="wl" aria-label="Worklist"><div class="wl-boxes">' + STAGES.map(function (s) {
    return '<button type="button" class="wl-box" data-wl="' + s + '" aria-pressed="' + (s === cur) + '"><span class="wl-n">' + D.projects.filter(function (p) { return p.status === s; }).length + '</span><span class="wl-l"><span class="dot" style="background:' + DOT[s] + '"></span>' + s + '</span></button>';
  }).join('') + '</div><div class="wl-h">' + h(cur) + ' <span>' + L.length + ' projek</span></div><div class="wl-list">' +
    (L.length ? L.map(function (x) {
      return '<a class="wl-item" href="#/org/' + x.p.org_id + '?p=' + x.p.id + '">' + '<span class="wl-top">' + avatar(x.pic || x.org, 34) + '<span style="min-width:0"><span class="wl-name">' + h(x.pic || x.org) + '</span><span class="wl-sub">' + h(x.pic ? x.org : x.p.title) + '</span></span></span>' +
        '<span class="wl-act"><span>' + h(x.action) + '</span>' + dueBadge(x.date, cur === 'Confirm') + '</span></a>';
    }).join('') : '<div class="wl-empty">Tiada projek dalam peringkat ini</div>') + '</div></aside>';
}

// ---------- KPI ----------
function kpis() {
  var now = new Date(), r = monthRange(now), progM = programsIn(now), won = D.projects.filter(function (p) { return p.status === 'Confirm' || p.status === 'Selesai'; }), lost = D.projects.filter(function (p) { return p.status === 'Reject'; });
  var open = D.projects.filter(function (p) { return !closed(p); });
  var valM = sumRM(progM), tgt = getTarget();
  return {
    orgs: D.orgs.length, orgsA: D.orgs.filter(function (o) { return jenisOf(o) === 'Agensi'; }).length, orgsNewM: D.orgs.filter(function (o) { return dLocal(o.created_at) >= r[0]; }).length,
    forecast: D.projects.reduce(function (s, p) { return s + (closed(p) && p.status !== 'Confirm' ? 0 : (ODDS[p.status] || 0) * (Number(p.value_rm) || 0)); }, 0),
    openVal: sumRM(open), openN: open.length,
    progM: valM, progN: progM.length, progPct: Math.round(valM / tgt * 100), target: tgt,
    rate: won.length + lost.length ? Math.round(won.length / (won.length + lost.length) * 100) : 0, closed: won.length + lost.length, won: won.length
  };
}

// ---------- Carta sasaran ----------
/** Nilai program n bulan terakhir, ikut bulan program berlangsung. */
function monthlyProg(n) { var out = []; for (var i = n - 1; i >= 0; i--) { var d = monthAdd(-i); out.push({ key: ymKey(d), label: BULAN[d.getMonth()].slice(0, 3), v: sumRM(programsIn(d)), cur: i === 0 }); } return out; }
/** Projek Confirm/Selesai yang programnya berlangsung antara dua tarikh. */
function programsBetween(from, to) { return D.projects.filter(function (p) { return (p.status === 'Confirm' || p.status === 'Selesai') && p.program_date && p.program_date >= from && p.program_date <= to; }); }
function programsIn(d) { var r = monthRange(d); return programsBetween(r[0], r[1]); }
/** Carta bar dengan garis sasaran. pts: [{label,v,cur,future}] */
function barChart(pts, tgt) {
  var W = 760, H = 260, L = 48, R = 12, T = 16, B = 30, max = Math.max(tgt * 1.2, Math.max.apply(null, pts.map(function (p) { return p.v; })) * 1.1, 1);
  var y = function (v) { return T + (H - T - B) * (1 - v / max); }, bw = (W - L - R) / pts.length, g = '';
  for (var k = 0; k <= 4; k++) { var v = max * k / 4, gy = y(v); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + gy + '" y2="' + gy + '" stroke="var(--line)"/><text x="' + (L - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + rmK(v).replace('RM', '') + '</text>'; }
  var bars = pts.map(function (p, i) {
    var x = L + i * bw + bw * 0.2, w = bw * 0.6, top = y(p.v), hh = Math.max(0, H - B - top);
    return '<g><title>' + p.label + ': ' + rm(p.v) + '</title><rect x="' + x + '" y="' + T + '" width="' + w + '" height="' + (H - B - T) + '" rx="' + Math.min(14, w / 2) + '" fill="var(--surface-3)"/>' +
      '<rect x="' + x + '" y="' + top + '" width="' + w + '" height="' + hh + '" rx="' + Math.min(14, w / 2) + '" fill="' + (p.future ? 'var(--chart-future)' : p.cur ? 'var(--chart-cur)' : 'var(--chart-bar)') + '"' + (p.future ? ' stroke="var(--chart-bar)" stroke-dasharray="4 3"' : '') + '/>' +
      (p.v ? '<text x="' + (x + w / 2) + '" y="' + (top - 6) + '" text-anchor="middle" class="bv">' + rmK(p.v).replace('RM', '') + '</text>' : '') +
      '<text x="' + (x + w / 2) + '" y="' + (H - 9) + '" text-anchor="middle"' + (p.cur ? ' class="cur"' : '') + '>' + p.label + '</text></g>';
  }).join('');
  var ty = y(tgt);
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + h(pts.map(function (p) { return p.label + ' ' + rm(p.v); }).join(', ') + '; sasaran ' + rm(tgt)) + '">' + g + bars +
    '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + ty + '" y2="' + ty + '" stroke="var(--red)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="' + (W - R) + '" y="' + (ty - 6) + '" text-anchor="end" class="tgt">Sasaran ' + rmK(tgt) + '</text></svg>';
}

// ---------- Donut program ----------
function programMix() {
  var open = D.projects.filter(function (p) { return !closed(p) || p.status === 'Confirm'; }), byValue = sumRM(open) > 0;
  var rows = M.program.map(function (g) { var L = open.filter(function (p) { return (p.program || 'Suloh Percuma') === g; }); return { prog: g, v: byValue ? sumRM(L) : L.length }; }).filter(function (r) { return r.v > 0; });
  return { byValue: byValue, rows: rows, total: rows.reduce(function (s, r) { return s + r.v; }, 0) };
}
var PROGC = { Usolli: '#4CB782', Suloh: '#6FA8E8', BPBAQ: '#E9B949', FBA: '#E07A5F', 'Lain-Lain': '#A3A8A4' };
function donut(mx) {
  if (!mx.total) return '<div class="empty">Tiada projek terbuka</div>';
  var R = 70, C = 2 * Math.PI * R, off = 0;
  var segs = mx.rows.map(function (r) { var len = r.v / mx.total * C, s = '<circle r="' + R + '" cx="90" cy="90" fill="none" stroke="' + PROGC[r.prog] + '" stroke-width="26" stroke-dasharray="' + len + ' ' + (C - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 90 90)"><title>' + r.prog + ': ' + (mx.byValue ? rm(r.v) : r.v + ' projek') + '</title></circle>'; off += len; return s; }).join('');
  return '<div class="donut"><svg viewBox="0 0 180 180" role="img" aria-label="' + h(mx.rows.map(function (r) { return r.prog + ' ' + Math.round(r.v / mx.total * 100) + '%'; }).join(', ')) + '">' + segs +
    '<text x="90" y="84" text-anchor="middle" class="dl">Terbuka</text><text x="90" y="106" text-anchor="middle" class="dv">' + (mx.byValue ? rmK(mx.total) : mx.total) + '</text></svg><ul class="legend">' +
    mx.rows.map(function (r) { return '<li><span class="dot" style="background:' + PROGC[r.prog] + '"></span>' + r.prog + '<b>' + Math.round(r.v / mx.total * 100) + '%</b><span class="sub">' + (mx.byValue ? rmK(r.v) : r.v + ' projek') + '</span></li>'; }).join('') + '</ul></div>';
}

// ---------- Hari ini ----------
function todayItems() {
  var t = today(), A = [];
  D.meetings.forEach(function (m) { if (dLocal(m.meeting_at) === t) A.push({ time: fmtT(m.meeting_at), kind: 'meet', title: m.title, sub: orgName(m.org_id) + (m.location ? ' · ' + m.location : ''), late: 0, href: '#/meeting/' + m.id }); });
  D.tasks.forEach(function (x) { if (x.status === 'Selesai' || !x.due_date || x.due_date > t) return; var p = projOf(x.project_id); A.push({ time: x.due_time ? String(x.due_time).slice(0, 5) : null, kind: 'task', title: x.description, sub: (p ? orgName(p.org_id) + ' · ' : '') + (x.assignee || 'Saya'), late: daysLate(x.due_date), id: x.id, prio: x.priority }); });
  D.projects.forEach(function (p) { if (closed(p) || !p.next_followup || p.next_followup > t) return; A.push({ time: null, kind: 'fu', title: (p.next_action || 'Follow up') + ': ' + orgName(p.org_id), sub: p.title + ' · ' + p.status, late: daysLate(p.next_followup), href: '#/org/' + p.org_id + '?p=' + p.id, prio: p.priority }); });
  return A.sort(function (a, b) { if ((a.late > 0) !== (b.late > 0)) return a.late > 0 ? -1 : 1; if (a.late !== b.late) return b.late - a.late; if (!a.time) return b.time ? 1 : 0; if (!b.time) return -1; return a.time.localeCompare(b.time); });
}
var KIC = { meet: IC.people, task: IC.task, fu: IC.phone, prog: IC.flag };
var TODAY_MAX = 15;
/** Pautan "+N lagi …" bila senarai hari ini dipotong. rest = item yang tidak dipaparkan. */
function moreLateLink(rest, cls) {
  if (!rest.length) return '';
  var allLate = rest.every(function (a) { return a.late > 0 || a.late === true; });
  return '<a class="' + cls + '" href="#/pipeline" data-more-late>+' + rest.length + ' lagi ' + (allLate ? 'follow-up lewat' : 'tindakan &amp; follow-up') + '</a>';
}
function todayList(A) {
  if (!A.length) return '<div class="empty">Tiada meeting, tindakan atau follow-up hari ini</div>';
  var rest = A.slice(TODAY_MAX); A = A.slice(0, TODAY_MAX);
  return '<ol class="today">' + A.map(function (a) {
    return '<li><span class="tt">' + (a.late > 0 ? '<span class="late-t">Lewat</span>' : (a.time || 'Sepanjang hari')) + '</span><span class="ki k-' + a.kind + '">' + KIC[a.kind] + '</span><span style="flex:1;min-width:0">' +
      (a.href ? '<a href="' + a.href + '" class="ti">' + h(a.title) + '</a>' : '<span class="ti">' + h(a.title) + '</span>') + '<span class="ts">' + h(a.sub) + (a.late > 0 ? ' · ' + a.late + ' hari lewat' : '') + '</span></span>' +
      (a.prio ? pB(a.prio) : '') + (a.kind === 'task' ? '<button type="button" class="tick" data-tdone="' + a.id + '" aria-label="Tanda selesai: ' + h(a.title) + '">' + IC.task + '</button>' : '') + '</li>';
  }).join('') + (rest.length ? '<li class="today-more">' + moreLateLink(rest, 'lnk') + '</li>' : '') + '</ol>';
}

// ---------- Dashboard ----------
function profileName() { var m = S.meta || {}; if (m.full_name) return String(m.full_name).split(/\s+/)[0]; var n = S.email ? S.email.split('@')[0].replace(/[._\d]+/g, ' ').trim().split(' ')[0] : ''; return n ? n.charAt(0).toUpperCase() + n.slice(1) : ''; }
function vDash() {
  var now = new Date(), K = kpis(), range = S.f.crange || 6, pts = monthlyProg(range), A = todayItems();
  var hello = now.getHours() < 12 ? 'Selamat pagi' : now.getHours() < 19 ? 'Selamat petang' : 'Selamat malam', nm = profileName();
  var meetT = A.filter(function (a) { return a.kind === 'meet'; }).length, taskT = A.filter(function (a) { return a.kind !== 'meet'; }).length, lateT = A.filter(function (a) { return a.late > 0; }).length;
  var stg = STAGES.map(function (s) { var L = D.projects.filter(function (p) { return p.status === s; }); return { s: s, n: L.length, v: sumRM(L) }; });
  var maxV = Math.max(1, Math.max.apply(null, stg.map(function (x) { return x.v || x.n; })));
  var card = function (cls, icon, label, val, sub, extra, href) { return '<a class="kc ' + cls + '" href="' + href + '"><span class="kc-i">' + icon + '</span><span class="kc-l">' + label + '</span><span class="kc-v">' + val + '</span>' + (extra || '') + '<span class="kc-s">' + sub + '</span></a>'; };
  return '<header class="head"><div><div class="sub">' + HARI[now.getDay()] + ', ' + now.getDate() + ' ' + BULAN[now.getMonth()] + ' ' + now.getFullYear() + ' · ' + taskT + ' tindakan & follow-up, ' + meetT + ' meeting hari ini' + (lateT ? ' · <b style="color:var(--red)">' + lateT + ' lewat</b>' : '') + '</div><h1>' + hello + (nm ? ', ' + h(nm) : '') + '</h1></div>' +
    '<div class="filters"><button type="button" class="btn" data-act="copy-summary">' + IC.copy + 'Salin ringkasan</button></div></header>' +
    '<div class="dash">' + wlPanel() + '<div class="dash-main">' +
    '<div class="kcards">' +
    card('k-black', IC.build, 'Jumlah tempat', K.orgs, K.orgsNewM ? '+' + K.orgsNewM + ' baharu bulan ini' : K.openN + ' projek terbuka', '<span class="kc-s kc-split">' + (K.orgs - K.orgsA) + ' surau / masjid · ' + K.orgsA + ' agensi</span>', '#/orgs') +
    card('k-lime', IC.trend, 'Ramalan', rmK(K.forecast), 'nilai × peluang setiap peringkat', '', '#/pipeline') +
    card('k-blue', IC.trophy, 'Program · ' + BULAN[now.getMonth()], rmK(K.progM), K.progPct + '% daripada sasaran ' + rmK(K.target) + ' · ' + K.progN + ' program', '<span class="kbar"><i style="width:' + Math.min(100, K.progPct) + '%"></i></span>', '#/report') +
    card('k-white', IC.target, 'Kadar Berjaya', K.rate + '%', K.won + ' daripada ' + K.closed + ' projek ditutup', '', '#/report') + '</div>' +
    '<div class="dgrid">' +
    '<section class="card chart"><div class="card-h"><div><h2>Nilai program berbanding sasaran</h2><div class="sub">Ikut bulan program berlangsung · sasaran ' + rm(K.target) + ' sebulan</div></div><div class="seg" role="group" aria-label="Julat carta"><button type="button" data-crange="6" aria-pressed="' + (range === 6) + '">6B</button><button type="button" data-crange="12" aria-pressed="' + (range === 12) + '">12B</button></div></div>' + barChart(pts, K.target) + '</section>' +
    '<section class="card"><div class="card-h"><div><h2>Pipeline</h2><div class="sub">' + rmK(K.openVal) + ' · ' + K.openN + ' projek terbuka</div></div></div>' +
    stg.map(function (x) { return '<a class="pstage" href="#/pipeline"><span class="pl"><b>' + x.s + '</b><span class="sub">' + x.n + ' projek</span></span><span class="pt"><i style="width:' + Math.max(x.n ? 4 : 0, Math.round((x.v || x.n) / maxV * 100)) + '%;background:' + DOT[x.s] + '"></i></span><span class="pv">' + (x.v ? rmK(x.v) : '—') + '</span></a>'; }).join('') + '</section>' +
    '<section class="card"><div class="card-h"><div><h2>Hari ini</h2><div class="sub">Meeting, tindakan &amp; follow-up ikut masa</div></div><a class="lnk" href="#/tasks">Semua tindakan</a></div>' + todayList(A) + '</section>' +
    '<section class="card"><div class="card-h"><div><h2>Ikut program</h2><div class="sub">Nilai pipeline terbuka</div></div></div>' + donut(programMix()) + '</section>' +
    '</div></div></div>';
}

// ---------- Laporan ----------
var KAWASAN_TOP = 10;
/** Kawasan yang ada ≥1 surau aktif (tidak dibuang), ikut bilangan menurun; 10 teratas + satu baris "Lain-lain (N kawasan)". */
function kawasanRows() {
  var by = {};
  D.orgs.forEach(function (o) { if (o.archived_at) return; var k = o.category || 'Lain-Lain'; (by[k] = by[k] || []).push(o.id); });
  var rows = Object.keys(by).map(function (k) { return { label: k, ids: by[k] }; }).sort(function (a, b) { return b.ids.length - a.ids.length || a.label.localeCompare(b.label); });
  if (rows.length <= KAWASAN_TOP + 1) return rows;
  var rest = rows.slice(KAWASAN_TOP);
  return rows.slice(0, KAWASAN_TOP).concat([{ label: 'Lain-lain (' + rest.length + ' kawasan)', ids: [].concat.apply([], rest.map(function (r) { return r.ids; })), rest: true }]);
}
function periodOf(kind, off) {
  var n = new Date(), y = n.getFullYear(), m = n.getMonth(), a, b, label, months;
  if (kind === 'q') { var q = Math.floor(m / 3) + off, yy = y + Math.floor(q / 4); q = ((q % 4) + 4) % 4; a = new Date(yy, q * 3, 1); b = new Date(yy, q * 3 + 3, 0); label = 'Suku ' + (q + 1) + ' ' + yy; months = 3; }
  else if (kind === 'y') { a = new Date(y + off, 0, 1); b = new Date(y + off, 11, 31); label = 'Tahun ' + (y + off); months = 12; }
  else { a = new Date(y, m + off, 1); b = new Date(y, m + off + 1, 0); label = BULAN[a.getMonth()] + ' ' + a.getFullYear(); months = 1; }
  return { from: isoDate(a), to: isoDate(b), label: label, months: months };
}
function periodStats(P) { var W = wonIn(P.from, P.to), Lo = lostIn(P.from, P.to), Pg = programsBetween(P.from, P.to); return { won: W, lost: Lo, progs: Pg, rm: sumRM(Pg), n: Pg.length, rate: W.length + Lo.length ? Math.round(W.length / (W.length + Lo.length) * 100) : 0 }; }
function delta(cur, prev, unit) { var d = cur - prev; if (!d) return '<span class="chip">sama</span>'; var up = d > 0, txt = unit === 'rm' ? (prev ? (up ? '+' : '') + Math.round(d / prev * 100) + '%' : (up ? '+' : '') + rmK(d)) : (up ? '+' : '') + d + (unit === 'pt' ? ' mata' : ''); return '<span class="chip ' + (up ? 'up' : 'down') + '">' + (up ? '▲ ' : '▼ ') + txt + '</span>'; }
// ---------- Sasaran setahun ----------
/** Nilai program bagi setiap bulan dalam tahun y, ikut tarikh program berlangsung. */
function yearRows(y) {
  var tgt = getTarget(), now = ymKey(new Date()), out = [];
  for (var m = 0; m < 12; m++) {
    var d = new Date(y, m, 1), L = programsIn(d), v = sumRM(L), k = ymKey(d);
    out.push({ m: m, L: L, v: v, pct: Math.round(v / tgt * 100), cur: k === now, future: k > now });
  }
  return out;
}
/** Bulatan kemajuan. Penuh = sasaran; tanda kecil = tahap pertama. */
function goalRing(v, tgt, floor, big) {
  var R = big ? 80 : 26, W = big ? 18 : 7, c = big ? 100 : 32, C = 2 * Math.PI * R, len = Math.min(1, v / tgt) * C, col = v >= tgt ? 'var(--gold-strong)' : 'var(--chart)', tick = '';
  if (big && floor < tgt) { var a = floor / tgt * 2 * Math.PI - Math.PI / 2, p = function (r) { return (c + r * Math.cos(a)).toFixed(1) + ' ' + (c + r * Math.sin(a)).toFixed(1); }; tick = '<path d="M' + p(R - W / 2 - 3) + 'L' + p(R + W / 2 + 3) + '" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>'; }
  return '<svg viewBox="0 0 ' + c * 2 + ' ' + c * 2 + '" aria-hidden="true"><circle cx="' + c + '" cy="' + c + '" r="' + R + '" fill="none" stroke="var(--line)" stroke-width="' + W + '"/>' +
    (v > 0 ? '<circle cx="' + c + '" cy="' + c + '" r="' + R + '" fill="none" stroke="' + col + '" stroke-width="' + W + '" stroke-linecap="round" stroke-dasharray="' + len.toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 ' + c + ' ' + c + ')"/>' : '') + tick + '</svg>';
}
/** Tahun yang ada program, sentiasa termasuk tahun ini dan tahun depan. */
function goalYears() {
  var n = new Date().getFullYear(), Y = [n, n + 1];
  D.projects.forEach(function (p) { if ((p.status !== 'Confirm' && p.status !== 'Selesai') || !p.program_date) return; var v = +p.program_date.slice(0, 4); if (v > 2000 && Y.indexOf(v) < 0) Y.push(v); });
  return Y.sort();
}
function goalCard() {
  var now = new Date(), y = S.f.gy || now.getFullYear(), tgt = getTarget(), floor = getFloor(), rows = yearRows(y);
  var sel = S.f.gm != null ? S.f.gm : y === now.getFullYear() ? now.getMonth() : Math.max(0, rows.findIndex(function (r) { return r.L.length > 0; })), x = rows[sel];
  var tot = rows.reduce(function (s, r) { return s + r.v; }, 0), nProg = rows.reduce(function (s, r) { return s + r.L.length; }, 0), ytgt = tgt * 12, hit = rows.filter(function (r) { return r.v >= tgt; }).length;
  var noVal = D.projects.filter(function (p) { return (p.status === 'Confirm' || p.status === 'Selesai') && (!p.program_date || (!(Number(p.value_rm) > 0) && +p.program_date.slice(0, 4) === y)); });
  var step = function (label, t) { var ok = x.v >= t; return '<li class="' + (ok ? 'ok' : '') + '"><i>' + (ok ? '✓' : '') + '</i><span><b>' + label + ' ' + rm(t) + '</b><span class="sub">' + (ok ? 'Dah capai' : 'Lagi ' + rm(t - x.v)) + '</span></span></li>'; };
  var L = x.L.slice().sort(function (a, b) { return (Number(b.value_rm) || 0) - (Number(a.value_rm) || 0); });
  return '<section class="card goal"><div class="card-h"><div><h2>Sasaran setahun ' + y + '</h2><div class="sub">' + 'Nilai program Confirm &amp; Selesai, ikut bulan program berlangsung · sasaran ' + rm(tgt) + ' sebulan</div></div><div class="filters no-print">' +
    '<div class="seg" role="group" aria-label="Tahun">' + goalYears().map(function (v) { return '<button type="button" data-gy="' + v + '" aria-pressed="' + (v === y) + '">' + v + '</button>'; }).join('') + '</div></div></div>' +
    '<div class="gyear"><div><b>' + rm(tot) + '</b> <span class="sub">nilai program daripada ' + rm(ytgt) + ' setahun · ' + nProg + ' program</span></div><span class="sub">' + (tot >= ytgt ? 'Sasaran setahun dah capai' : 'Lagi ' + rm(ytgt - tot)) + ' · ' + hit + '/12 bulan capai sasaran</span><span class="kbar"><i style="width:' + Math.min(100, tot / ytgt * 100) + '%"></i></span></div>' +
    '<div class="gbody"><div class="gbig"><div class="gring" role="img" aria-label="' + BULAN[sel] + ': ' + rm(x.v) + ', ' + x.pct + '% daripada sasaran">' + goalRing(x.v, tgt, floor, true) + '<div class="gmid"><span class="sub">' + BULAN[sel] + '</span><b>' + rmK(x.v) + '</b><span class="sub">' + x.pct + '%</span></div></div>' +
    '<ul class="gsteps">' + (floor < tgt ? step('Tahap 1:', floor) : '') + step('Sasaran:', tgt) + '</ul></div>' +
    '<div class="gmonths">' + rows.map(function (r) {
      var note = r.v >= tgt ? 'Capai' : r.v ? 'lagi ' + rmK(tgt - r.v) : r.future ? 'akan datang' : 'tiada';
      return '<button type="button" class="gm' + (r.cur ? ' cur' : '') + (r.v >= tgt ? ' full' : '') + '" data-gm="' + r.m + '" aria-pressed="' + (r.m === sel) + '" aria-label="' + BULAN[r.m] + ': ' + rm(r.v) + ', ' + r.L.length + ' program, ' + note + '"><span class="gmr">' + goalRing(r.v, tgt, floor) + '<span>' + (r.v >= tgt ? '✓' : r.pct + '%') + '</span></span><span class="gml">' + BULAN[r.m].slice(0, 3) + '</span><b>' + (r.v ? rmK(r.v) : '—') + '</b><span class="sub">' + (r.L.length ? r.L.length + ' program' : note) + '</span></button>'; }).join('') + '</div></div>' +
    '<div class="glist"><h3>' + BULAN[sel] + ' ' + y + ' · ' + L.length + ' program · ' + rm(x.v) + '</h3>' + (L.length ? '<div class="glrows">' + L.map(function (p) { return '<a class="listrow" href="#/org/' + p.org_id + '?p=' + p.id + '"><span style="flex:1;min-width:0"><b>' + h(orgName(p.org_id)) + '</b> <span class="sub">' + h(p.title) + '</span></span><b class="mono">' + (Number(p.value_rm) > 0 ? rm(p.value_rm) : '<span style="color:var(--red)">Tiada nilai</span>') + '</b></a>'; }).join('') + '</div>' : '<div class="sub">Tiada projek berlangsung bulan ini.</div>') + '</div>' +
    (noVal.length ? '<div class="gwarn">' + noVal.length + ' projek Confirm/Selesai belum ada tarikh program atau nilai RM, jadi RM-nya tak dikira: ' + noVal.map(function (p) { return '<a href="#/org/' + p.org_id + '?p=' + p.id + '">' + h(orgName(p.org_id)) + '</a>'; }).join(', ') + '</div>' : '') + '</section>';
}
function vReport() {
  var kind = S.f.rper || 'm', off = S.f.roff || 0, P = periodOf(kind, off), Pp = periodOf(kind, off - 1), cur = periodStats(P), prev = periodStats(Pp), tgt = getTarget() * P.months;
  var pts = [];
  for (var i = -3; i <= 3; i++) { var d = monthAdd(i); pts.push({ label: BULAN[d.getMonth()].slice(0, 3), v: sumRM(programsIn(d)), cur: i === 0, future: i > 0 }); }
  var upc = D.projects.filter(function (p) { return (p.status === 'Confirm') && p.program_date && p.program_date > monthRange(new Date())[1] && p.program_date <= monthRange(monthAdd(3))[1]; }).sort(function (a, b) { return a.program_date.localeCompare(b.program_date); });
  var reasons = {}; cur.lost.forEach(function (p) { var k = p.reject_reason || 'Tiada sebab'; reasons[k] = (reasons[k] || 0) + 1; });
  var rk = Object.keys(reasons).sort(function (a, b) { return reasons[b] - reasons[a]; }), rmax = Math.max(1, rk.length ? reasons[rk[0]] : 1);
  var stc = M.status.map(function (s) { return [s, D.projects.filter(function (p) { return p.status === s; }).length]; }), smax = Math.max(1, Math.max.apply(null, stc.map(function (x) { return x[1]; })));
  var silent = D.projects.filter(quiet);
  var bar = function (label, n, max, color) { return '<div class="rbar"><span>' + h(label) + '</span><span class="pt"><i style="width:' + Math.round(n / max * 100) + '%;background:' + color + '"></i></span><b>' + n + '</b></div>'; };
  var big = function (label, v, d, sub) { return '<div class="rk"><span class="kc-l">' + label + '</span><span class="rk-v">' + v + '</span><span class="rk-d">' + d + ' <span class="sub">vs ' + h(Pp.label) + '</span></span>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</div>'; };
  return '<header class="head"><div><div class="sub">Prestasi outreach · ' + h(P.from.split('-').reverse().join('/')) + ' – ' + h(P.to.split('-').reverse().join('/')) + '</div><h1>Laporan · ' + h(P.label) + '</h1></div><div class="filters no-print">' +
    '<div class="seg" role="group" aria-label="Tempoh">' + [['m', 'Bulan'], ['q', 'Suku'], ['y', 'Tahun']].map(function (x) { return '<button type="button" data-rper="' + x[0] + '" aria-pressed="' + (kind === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<button type="button" class="btn" data-roff="-1" aria-label="Tempoh sebelum">‹</button><button type="button" class="btn" data-roff="1" aria-label="Tempoh seterusnya">›</button><button type="button" class="btn black" data-act="print">' + IC.print + 'Cetak / PDF</button></div></header>' +
    goalCard() +
    '<div class="rks">' + big('Nilai program', rm(cur.rm), delta(cur.rm, prev.rm, 'rm'), Math.round(cur.rm / tgt * 100) + '% daripada sasaran ' + rm(tgt) + '</span><span class="kbar"><i style="width:' + Math.min(100, Math.round(cur.rm / tgt * 100)) + '%"></i></span><span>') +
    big('Program berlangsung', cur.n, delta(cur.n, prev.n), cur.n ? h(cur.progs.slice(0, 3).map(function (p) { return orgName(p.org_id); }).join(', ')) + (cur.n > 3 ? ' +' + (cur.n - 3) : '') : '') +
    big('Kadar confirm', cur.rate + '%', delta(cur.rate, prev.rate, 'pt'), cur.won.length + ' confirm · ' + cur.lost.length + ' reject dalam tempoh') + '</div>' +
    '<section class="card chart"><div class="card-h"><div><h2>3 bulan lepas · bulan ini · 3 bulan depan</h2><div class="sub">RM ikut bulan program berlangsung. Garis putus: program Confirm yang akan datang.</div></div></div>' + barChart(pts, getTarget()) +
    (upc.length ? '<div class="scroll"><table class="tbl" style="margin-top:8px"><thead><tr><th>Tarikh program</th><th>Tempat</th><th>Program</th><th style="text-align:right">Nilai</th></tr></thead><tbody>' + upc.map(function (p) { return '<tr><td class="mono">' + fmt(p.program_date) + '</td><td>' + link('org', p.org_id, orgName(p.org_id)) + '</td><td>' + h(p.program || '—') + '</td><td class="mono" style="text-align:right">' + rm(p.value_rm) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="sub">Tiada program Confirm dijadualkan 3 bulan depan.</div>') + '</section>' +
    '<div class="row"><section class="card" style="flex:1 1 360px"><h2>Sebab ditolak · ' + h(P.label) + '</h2>' + (rk.length ? rk.map(function (k) { return bar(k, reasons[k], rmax, 'var(--red)'); }).join('') : '<div class="empty">Tiada reject dalam tempoh ini</div>') + '</section>' +
    '<section class="card" style="flex:1 1 360px"><h2>Taburan status <span class="tag">semasa</span></h2>' + stc.map(function (x) { return bar(x[0], x[1], smax, DOT[x[0]]); }).join('') + '</section></div>' +
    '<section class="card"><h2>Prestasi ikut kawasan · ' + h(P.label) + '</h2><div class="scroll"><table class="tbl"><thead><tr><th>Kawasan</th><th>Tempat</th><th>Confirm</th><th>Reject</th><th>Kadar confirm</th><th>Program</th><th style="text-align:right">Nilai program</th></tr></thead><tbody>' +
    kawasanRows().map(function (r) { var ids = r.ids, w = cur.won.filter(function (p) { return ids.indexOf(p.org_id) >= 0; }), l = cur.lost.filter(function (p) { return ids.indexOf(p.org_id) >= 0; }), g = cur.progs.filter(function (p) { return ids.indexOf(p.org_id) >= 0; });
      return '<tr' + (r.rest ? ' class="krest"' : '') + '><td>' + (r.rest ? h(r.label) : '<b>' + h(r.label) + '</b>') + '</td><td class="mono">' + ids.length + '</td><td class="mono" style="color:var(--green)">' + w.length + '</td><td class="mono" style="color:var(--red)">' + l.length + '</td><td class="mono">' + (w.length + l.length ? Math.round(w.length / (w.length + l.length) * 100) : 0) + '%</td><td class="mono">' + g.length + '</td><td class="mono" style="text-align:right">' + rm(sumRM(g)) + '</td></tr>'; }).join('') + '</tbody></table></div></section>' +
    '<section class="card"><h2>Senyap lebih 30 hari <span class="tag">semasa</span> <span class="sub">' + silent.length + ' projek perlu dihubungi semula</span></h2>' + (silent.length ? silent.slice(0, 30).map(function (p) { return '<a class="listrow" href="#/org/' + p.org_id + '?p=' + p.id + '" style="text-decoration:none;color:var(--ink)"><span style="flex:1"><b>' + h(orgName(p.org_id)) + '</b> <span class="sub">' + h(p.title) + '</span></span>' + sB(p.status) + '<span class="mono sub">' + daysSince(p.last_activity) + ' hari</span></a>'; }).join('') : '<div class="empty">Tiada</div>') + '</section>';
}
