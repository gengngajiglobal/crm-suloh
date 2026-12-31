/* CRM Carian Surau v1.5 — Surau / Masjid, Pipeline, Kalendar, Tindakan, Dokumen, Tetapan + peristiwa */
'use strict';

// Laluan boleh bawa ?p=<projek> (cth. #/org/<id>?p=<projek>)
parseRoute = function () { var raw = (location.hash || '#/dashboard').replace(/^#\/?/, ''), q = raw.split('?'); S.qp = (q[1] || '').replace(/^p=/, ''); var r = q[0].split('/').map(decodeURIComponent); S.route = r[0] ? r : ['dashboard']; };
function tabs(key, list, cur) { return '<div class="tabs" role="tablist">' + list.map(function (x) { return '<button type="button" role="tab" data-tab="' + key + ':' + x[0] + '" aria-selected="' + (x[0] === cur) + '">' + x[1] + (x[2] != null ? ' <span class="tc">' + x[2] + '</span>' : '') + '</button>'; }).join('') + '</div>'; }
function pills(key, list, cur) { return '<div class="pills">' + list.map(function (x) { var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x; return '<button type="button" class="pill" data-pf="' + key + ':' + h(v) + '" aria-pressed="' + (v === cur) + '">' + l + '</button>'; }).join('') + '</div>'; }
function searchBox(key, ph) { return '<label class="sbox">' + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" data-f2="' + key + '" value="' + h(S.f[key] || '') + '" placeholder="' + ph + '" aria-label="' + ph + '"></label>'; }

// ---------- Surau / Masjid: senarai ----------
vOrgs = function () {
  var J = S.route[0] === 'agensi' ? 'Agensi' : 'Surau / Masjid', ag = J === 'Agensi', nm = ag ? 'agensi' : 'surau / masjid';
  // Penapis berasingan bagi setiap tab: o* (Surau / Masjid), a* (Agensi)
  var k = ag ? 'a' : 'o', f = S.f, q = (f[k + 'q'] || '').toLowerCase(), arch = f[k + 'arch'] === 'dibuang', pic = f[k + 'pic'] || '', cat = f[k + 'cat'] || '';
  var pool = D.orgs.filter(function (o) { return jenisOf(o) === J; });
  var nArch = pool.filter(function (o) { return o.archived_at; }).length, nAct = pool.length - nArch;
  var list = pool.filter(function (o) { return (arch ? !!o.archived_at : !o.archived_at) && (!cat || o.category === cat) && (!pic || projectsOf(o.id).some(function (p) { return p.pic_dalaman === pic; })) && (!q || (o.name + ' ' + contactsOf(o.id).map(function (c) { return c.full_name; }).join(' ')).toLowerCase().indexOf(q) >= 0); }).sort(function (a, b) { return a.name.localeCompare(b.name); });
  return header(nAct + ' ' + nm + (nArch ? ' · ' + nArch + ' dibuang' : ''), J, '<button class="btn black" data-act="new-org" data-jenis="' + J + '">+ ' + J + '</button>') +
    '<section class="card" style="padding:0"><div class="card-h" style="padding:18px 20px 0;flex-wrap:wrap;gap:12px"><div class="filters">' + pills(k + 'arch', [['', 'Dalam senarai <span class="tc">' + nAct + '</span>'], ['dibuang', 'Dibuang <span class="tc">' + nArch + '</span>']], f[k + 'arch'] || '') +
    '<select data-f="' + k + 'cat" aria-label="Kawasan" class="selpill">' + opts(M.kategori.filter(function (c) { return pool.some(function (o) { return String(o.category || '').trim() === c; }); }), cat, 'Semua kawasan') + '</select><select data-f="' + k + 'pic" aria-label="PIC dalaman" class="selpill">' + opts(picList(), pic, 'PIC dalaman: Semua') + '</select></div>' + searchBox(k + 'q', 'Nama ' + nm + ' atau PIC') + '</div>' +
    '<div class="scroll"><table class="tbl"><thead><tr><th>' + J + '</th><th>Kawasan</th><th>Projek aktif</th><th>' + (arch ? 'Sebab dibuang' : 'Peringkat terkini') + '</th><th>' + (arch ? 'Tarikh dibuang' : 'Aktiviti terakhir') + '</th></tr></thead><tbody>' +
    list.map(function (o) {
      var ps = sortBy(projectsOf(o.id), 'last_activity', true), act = ps.filter(function (p) { return !closed(p); }), c = mainContact(o.id), top = act[0] || ps[0];
      return '<tr class="click" data-href="#/org/' + o.id + '"><td><span class="who">' + avatar(c ? c.full_name : o.name, 32) + '<span>' + link('org', o.id, o.name) + '<span class="sub" style="display:block">' + h(c ? c.full_name + (c.role ? ' · ' + c.role : '') : 'Tiada PIC') + (top && top.pic_dalaman ? ' · PIC dalaman ' + h(top.pic_dalaman) : '') + '</span></span></span></td><td style="color:var(--soft)">' + h(o.category) + '</td><td class="mono">' + act.length + ' / ' + ps.length + '</td>' +
        (arch ? '<td style="color:var(--soft)">' + h(o.archive_reason || '—') + '</td><td class="mono" style="font-size:0.75rem;color:var(--muted)">' + fmt(o.archived_at) + '</td>' : '<td>' + (top ? sB(top.status) : '—') + '</td><td class="mono" style="font-size:0.75rem;color:var(--muted)">' + fmt(top && top.last_activity) + '</td>') + '</tr>';
    }).join('') + '</tbody></table></div>' + (list.length ? '' : '<div class="empty" style="margin:16px">' + (arch ? 'Tiada ' + nm + ' dibuang' : 'Tiada ' + nm + ' sepadan') + '</div>') + '</section>';
};

// ---------- Surau / Masjid: profil ----------
function stageAt(pid, at) {
  var logs = D.interactions.filter(function (x) { return x.project_id === pid && x.channel === 'Status' && String(x.happened_at) <= String(at); }).sort(function (a, b) { return String(b.happened_at).localeCompare(String(a.happened_at)); });
  for (var i = 0; i < logs.length; i++) { var m = /Status → ([^(·\n]+)/.exec(logs[i].summary || ''); if (m) { var s = m[1].trim(); return SC[s] ? s : ({ 'Baru': 'Kenalan baru', 'Need to Call': 'Kenalan baru', 'Meeting': 'Potensi', 'Waiting Proposal': 'Potensi', 'Follow Up': 'Tunggu lulus', 'Done': 'Selesai', 'Berminat': 'Potensi' })[s] || null; } }
  var p = projOf(pid); return p && logs.length === 0 ? null : null;
}
var AKIND = { M: ['meet', IC.people], L: ['fu', IC.chat], S: ['prog', IC.flag], D: ['doc', IC.doc], T: ['task', IC.task] };
vOrg = function (id) {
  var o = orgOf(id); if (!o) return notFound();
  var ps = sortBy(projectsOf(id), 'last_activity', true), cs = contactsOf(id), c = mainContact(id);
  var pid = (S.qp && projOf(S.qp) && projOf(S.qp).org_id === id) ? S.qp : (S.f.oproj && projOf(S.f.oproj) && projOf(S.f.oproj).org_id === id ? S.f.oproj : ((ps.filter(function (p) { return !closed(p); })[0] || ps[0] || {}).id));
  var p = pid ? projOf(pid) : null, tab = S.f.otab || 'sum', wa = c && waFor(p, c);
  var rb = function (href, icon, label, attrs) { return href ? '<a class="rbtn" href="' + href + '"' + (attrs || '') + ' aria-label="' + label + '" title="' + label + '">' + icon + '</a>' : '<button type="button" class="rbtn" ' + attrs + ' aria-label="' + label + '" title="' + label + '">' + icon + '</button>'; };
  var head = (jenisOf(o) === 'Agensi' ? '<a href="#/agensi" class="back">← Semua agensi</a>' : '<a href="#/orgs" class="back">← Semua surau / masjid</a>') + '<header class="prof"><div class="prof-av">' + avatar(c ? c.full_name : o.name, 96) + '<div class="rbtns">' +
    (c && c.phone ? rb('tel:' + String(c.phone).replace(/[^\d+]/g, ''), IC.phone, 'Telefon ' + c.full_name) : '') + (wa ? rb(wa, IC.chat, 'WhatsApp ' + c.full_name, ' target="_blank" rel="noopener"') : '') + (c && c.email ? rb('mailto:' + c.email, IC.mail, 'E-mel ' + c.full_name) : '') +
    rb('', IC.cal, 'Meeting baharu', 'data-act="meeting" data-org="' + id + '"' + (p ? ' data-project="' + p.id + '"' : '')) + '</div></div>' +
    '<div class="prof-main"><h1>' + h(o.name) + '</h1><div class="prof-meta"><span>' + h(c ? c.full_name + (c.role ? ' – ' + c.role : '') : 'Tiada PIC') + ' · ' + h(o.category) + '</span>' + (c && c.phone ? '<span class="mono">' + h(c.phone) + '</span>' : '') + (o.address ? '<span>' + h(o.address) + '</span>' : '') + (c && c.email ? '<span>' + h(c.email) + '</span>' : '') + '</div>' +
    '<div class="pchips">' + ps.map(function (x) { return '<button type="button" class="pchip" data-oproj="' + x.id + '" aria-pressed="' + (x.id === pid) + '"><span class="dot" style="background:' + DOT[x.status] + '"></span>' + h(x.title) + '</button>'; }).join('') + '<button type="button" class="pchip add" data-act="new-project" data-org="' + id + '">+ Projek</button></div></div>' +
    '<div class="prof-right">' + (p ? '<button type="button" class="prio-btn" data-prio="' + p.id + '" title="Klik untuk tukar keutamaan">' + pB(p.priority) + '</button>' : '') + '<button class="btn sm" data-act="edit-org" data-id="' + id + '">Edit surau / masjid</button>' + (o.archived_at ? '' : '<button class="btn sm ghost" data-act="org-archive" data-id="' + id + '">Buang dari senarai</button>') + '</div></header>' + archiveBanner(o) +
    tabs('otab', [['sum', 'Ringkasan'], ['det', 'Details'], ['files', 'Files', D.documents.filter(function (d) { return p ? d.project_id === p.id : d.org_id === id; }).length]], tab);
  if (tab === 'det') return head + orgDetails(o, p, cs);
  if (tab === 'files') return head + orgFiles(o, p);
  // Ringkasan
  var acts = activities(function (x) { return p ? x.project_id === p.id : x.org_id === id; }).slice(0, 40);
  var tl = acts.length ? '<ol class="ptl">' + acts.map(function (a) { var k = AKIND[a.kind] || AKIND.L, st = p ? stageAt(p.id, a.at) : null; return '<li><span class="ptl-d"><span class="ki k-' + k[0] + '">' + k[1] + '</span><span class="mono">' + fmtS(dLocal(a.at)) + '</span></span><div class="ptl-c"><div class="ptl-t">' + (a.href ? '<a href="' + a.href + '">' + h(a.title) + '</a>' : h(a.title)) + (st ? sB(st) : '') + '</div>' + (a.body ? '<div class="sub">' + h(a.body) + '</div>' : '') + '</div></li>'; }).join('') + '</ol>' : '<div class="empty">Belum ada aktiviti</div>';
  var qlog = '<form class="card qlog" data-form="qlog"><input type="hidden" name="org_id" value="' + id + '"><input type="hidden" name="project_id" value="' + (p ? p.id : '') + '"><div class="card-h"><div><h2>Log perbualan</h2><div class="sub">Ringkaskan WhatsApp / call. Terus masuk garis masa.</div></div></div>' +
    '<div class="seg" role="radiogroup" aria-label="Saluran">' + ['WhatsApp', 'Call', 'E-mel', 'Meeting', 'Surat'].map(function (ch, i) { return '<label class="segopt"><input type="radio" name="channel" value="' + ch + '"' + (i === 0 ? ' checked' : '') + '><span>' + ch + '</span></label>'; }).join('') + '</div>' +
    (cs.length > 1 ? F('Dengan', sel('contact_id', cs.map(function (x) { return [x.id, x.full_name]; }), c ? c.id : '')) : '<input type="hidden" name="contact_id" value="' + (c ? c.id : '') + '">') +
    '<textarea name="summary" rows="4" required placeholder="cth: Imam kata AJK setuju, tunggu tarikh minggu depan"></textarea>' + (p ? followupBox(p.id) : '') + '<div class="qlog-f">' + F('Follow-up seterusnya', inp('next_followup', '', 'type="date"')) + '<button type="submit" class="btn black">Simpan log</button></div></form>';
  var right = p ? projCards(p) : '<section class="card"><div class="empty">' + (jenisOf(o) === 'Agensi' ? 'Agensi' : 'Surau / Masjid') + ' ini belum ada projek.<br><button class="btn black" data-act="new-project" data-org="' + id + '" style="margin-top:10px">+ Projek</button></div></section>';
  return head + '<div class="osum"><section class="card"><div class="card-h"><h2>Garis masa</h2><button class="btn sm" data-act="log" data-org="' + id + '"' + (p ? ' data-project="' + p.id + '"' : '') + '>+ Log penuh</button></div>' + tl + '</section>' + qlog + '<div class="ocards">' + right + '</div></div>';
};
function projCards(p) {
  var si = STAGES.indexOf(p.status), tasks = sortBy(D.tasks.filter(function (x) { return x.project_id === p.id && x.status !== 'Selesai'; }), 'due_date');
  var prop = sortBy(D.documents.filter(function (d) { return d.project_id === p.id && (d.doc_type === 'Proposal' || d.doc_type === 'Quotation'); }), 'updated_at', true)[0];
  var nextT = tasks[0];
  return '<section class="pc-blue"><div class="pc-h"><span class="kc-l">' + (p.program ? h(p.program) + ' · ' : '') + 'Projek</span><a href="#/project/' + p.id + '" aria-label="Buka projek">↗</a></div><div class="pc-t">' + h(p.title) + '</div>' +
    '<div class="stepper" role="list">' + STAGES.map(function (s, i) { return '<span role="listitem" class="' + (i < si ? 'done' : i === si ? 'cur' : '') + '">' + (i < si ? '✓ ' : '') + s + '</span>'; }).join('') + '</div>' +
    (p.status === 'Selesai' || p.status === 'Reject' ? '<div class="sub">' + sB(p.status) + (p.reject_reason ? ' ' + h(p.reject_reason) : '') + '</div>' : '') +
    '<div class="kc-l" style="margin-top:6px">Nilai dibincangkan</div><div class="pc-v">' + (p.value_rm != null ? rm(p.value_rm) : '—') + '</div><div class="sub">' + Math.round((ODDS[p.status] || 0) * 100) + '% peluang' + (p.program_date ? ' · program ' + fmt(p.program_date) : '') + (!closed(p) ? ' · follow-up ' + (p.next_followup ? fmt(p.next_followup) : 'tiada tarikh') : '') + '</div>' +
    (closed(p) ? '' : '<div class="filters">' + fasaBadge(p) + (p.pic_dalaman ? '<span class="tag">PIC: ' + h(p.pic_dalaman) + '</span>' : '') + '</div>') +
    '<div class="pc-a">' + waButton(p, 'sm') + '<button type="button" class="btn sm black" data-act="status" data-id="' + p.id + '">Tukar status</button><button type="button" class="btn sm" data-act="edit-project" data-id="' + p.id + '">Edit</button></div></section>' +
    '<section class="pc-lime"><div class="pc-h"><span class="kc-l">Tugasan</span><span class="sub">' + tasks.length + ' belum selesai</span></div>' +
    (nextT ? '<div class="pc-t">' + h(nextT.description) + '</div><div class="sub">' + (nextT.due_date ? (daysLate(nextT.due_date) > 0 ? '<b style="color:var(--red)">Lewat ' + daysLate(nextT.due_date) + ' hari</b>' : fmt(nextT.due_date)) + (nextT.due_time ? ', ' + String(nextT.due_time).slice(0, 5) : '') : 'Tiada tarikh') + ' · ' + h(nextT.assignee || 'Saya') + ' ' + pB(nextT.priority) + '</div>' : '<div class="pc-t">Tiada tugasan tertunggak</div>') +
    (tasks.length > 1 ? '<ul class="pc-list">' + tasks.slice(1, 4).map(function (x) { return '<li><button type="button" class="tick sm" data-tdone="' + x.id + '" aria-label="Tanda selesai">' + IC.task + '</button>' + h(x.description) + '</li>'; }).join('') + '</ul>' : '') +
    '<div class="pc-doc">' + IC.doc + '<span style="flex:1">' + (prop ? h(prop.doc_type) + '<span class="sub" style="display:block">' + h(prop.title) + '</span>' : 'Belum ada proposal') + '</span>' + (prop ? badge(prop.status, DSC[prop.status]) : '<button type="button" class="btn sm" data-act="new-doc" data-org="' + p.org_id + '" data-project="' + p.id + '">+ Proposal</button>') + '</div>' +
    '<div class="pc-a">' + (nextT ? '<button type="button" class="btn sm black" data-tdone="' + nextT.id + '">✓ Selesai</button>' : '') + '<button type="button" class="btn sm" data-act="new-task" data-project="' + p.id + '">+ Tugasan</button></div></section>';
}
function orgDetails(o, p, cs) {
  var c = (S.f.ocontact && byId('contacts', S.f.ocontact) && byId('contacts', S.f.ocontact).org_id === o.id) ? byId('contacts', S.f.ocontact) : mainContact(o.id);
  return '<form data-form="details" class="det"><input type="hidden" name="org_id" value="' + o.id + '"><input type="hidden" name="contact_id" value="' + (c ? c.id : '') + '"><input type="hidden" name="project_id" value="' + (p ? p.id : '') + '">' +
    '<div class="row"><section class="card" style="flex:1 1 380px"><div class="card-h"><div><h2>PIC</h2><div class="sub">' + (c ? h(c.full_name) + ' di ' + h(o.name) : 'Belum ada PIC') + '</div></div><div class="filters">' + (cs.length > 1 ? '<select data-ocontact aria-label="Pilih PIC" style="height:34px;border-radius:8px">' + opts(cs.map(function (x) { return [x.id, x.full_name]; }), c ? c.id : '') + '</select>' : '') + '<button type="button" class="btn sm" data-act="new-contact" data-org="' + o.id + '">+ PIC</button></div></div>' +
    (c ? '<div class="fgrid">' + F('Nama', inp('c_full_name', c.full_name, 'required')) + F('Jawatan', inp('c_role', c.role)) + F('E-mel', inp('c_email', c.email, 'type="email"')) + F('Telefon', inp('c_phone', c.phone, 'type="tel"')) + '</div>' : '<div class="empty">Tambah PIC dengan butang + PIC</div>') + '</section>' +
    '<section class="card" style="flex:1 1 380px"><div class="card-h"><div><h2>' + h(jenisOf(o)) + '</h2><div class="sub">' + h(o.category) + '</div></div></div><div class="fgrid">' + F(jenisOf(o) === 'Agensi' ? 'Nama agensi' : 'Nama surau / masjid', inp('o_name', o.name, 'required')) + F('Kawasan', kawasanInput('o_category', o.category)) + F('Alamat', inp('o_address', o.address), true) + F('Catatan', ta('o_notes', o.notes, 2), true) + '</div></section></div>' +
    (p ? '<section class="card"><div class="card-h"><div><h2>Projek</h2><div class="sub">' + h(p.title) + '</div></div>' + sB(p.status) + '</div><div class="fgrid three">' + F('Tajuk projek', inp('p_title', p.title, 'required')) + F('Program', sel('p_program', M.program, p.program, '—')) + F('Keutamaan', sel('p_priority', M.priority, p.priority || 'Sederhana')) +
      F('Nilai (RM)', inp('p_value_rm', p.value_rm, 'inputmode="decimal"')) + F('Tarikh program', inp('p_program_date', p.program_date, 'type="date"')) + F('Follow-up', inp('p_next_followup', p.next_followup, 'type="date"')) + F('PIC dalaman', picInput('p_pic_dalaman', p.pic_dalaman)) + F('Tindakan seterusnya', inp('p_next_action', p.next_action), true) + '</div><div class="sub">Status ditukar melalui butang "Tukar status" supaya sejarah direkod.</div></section>' : '') +
    '<div class="mfoot"><button type="button" class="btn" data-tab="otab:det">Batal perubahan</button><button type="submit" class="btn black">✓ Simpan maklumat</button></div></form>';
}
function orgFiles(o, p) {
  var L = sortBy(D.documents.filter(function (d) { return p ? d.project_id === p.id : d.org_id === o.id; }), 'updated_at', true);
  return '<section class="card"><div class="card-h"><div><h2>Files' + (p ? ' · ' + h(p.title) : '') + '</h2><div class="sub">Proposal, surat & dokumen (pautan Google Drive)</div></div><button class="btn black" data-act="new-doc" data-org="' + o.id + '"' + (p ? ' data-project="' + p.id + '"' : '') + '>+ Dokumen</button></div>' + docTable(L, true) + '</section>';
}

// ---------- Pipeline Projek ----------
vPipe = function () {
  var f = S.f, tab = f.ptab || 'board', open = D.projects.filter(function (p) { return !closed(p); });
  var flt = function (p) { var o = orgOf(p.org_id); return (!f.ppr || f.ppr === 'Semua' || p.priority === f.ppr) && (!f.pcat || (o && o.category === f.pcat)) && (!f.pprog || p.program === f.pprog) && (!f.ppic || p.pic_dalaman === f.ppic); };
  var hdr = header(open.length + ' projek terbuka bernilai ' + rm(sumRM(open)), 'Pipeline Projek', '<button class="btn" data-act="export">Eksport</button><button class="btn black" data-act="new-project">+ Projek</button>') + tabs('ptab', [['board', 'Papan'], ['list', 'Semua projek', D.projects.length]], tab);
  if (tab === 'list') return hdr + pipeList();
  var since = addDays(today(), -90), cols = STAGES.concat(['Selesai']);
  return hdr + '<div class="filters">' + pills('ppr', [['Semua', 'Semua']].concat(M.priority.map(function (x) { return [x, x]; })), f.ppr || 'Semua') +
    '<select data-f="pcat" aria-label="Kawasan" class="selpill">' + opts(M.kategori, f.pcat, 'Semua kawasan') + '</select><select data-f="pprog" aria-label="Program" class="selpill">' + opts(M.program, f.pprog, 'Semua program') + '</select>' + picSelect() + '<span class="sub" style="margin-left:auto">Seret kad untuk tukar status</span></div>' +
    '<div class="board">' + cols.map(function (s) {
      var L = sortBy(D.projects.filter(function (p) { return p.status === s && flt(p) && (s !== 'Selesai' || dLocal(p.updated_at) >= since); }), 'last_activity', true);
      return '<section class="bcol" data-drop="' + s + '"><div class="bcol-h"><span class="dot" style="background:' + DOT[s] + '"></span><b>' + s + '</b><span class="tc">' + L.length + '</span><span class="bsum">' + rmK(sumRM(L)) + '</span></div>' +
        (L.length ? L.map(bCard).join('') : '<div class="bempty">Tiada projek</div>') + '</section>';
    }).join('') + '</div>';
};
function picSelect() { return '<select data-f="ppic" aria-label="PIC dalaman" class="selpill">' + opts(picList(), S.f.ppic, 'PIC dalaman: Semua') + '</select>'; }
function bCard(p) {
  var c = mainContact(p.org_id), pct = Math.round((ODDS[p.status] || 0) * 100), dt = p.status === 'Confirm' || p.status === 'Selesai' ? (p.program_date ? 'program ' + fmtS(p.program_date) : 'tiada tarikh program') : (p.next_followup ? 'follow-up ' + fmtS(p.next_followup) : '<span style="color:var(--red)">tiada tarikh!</span>');
  return '<a class="bcard" draggable="true" data-pid="' + p.id + '" href="#/org/' + p.org_id + '?p=' + p.id + '"><span class="bc-top">' + avatar(c ? c.full_name : orgName(p.org_id), 28) + '<b>' + h(orgName(p.org_id)) + '</b></span><span class="bc-v">' + (p.value_rm != null ? rm(p.value_rm) : '—') + '</span><span class="sub">' + h(p.program || p.title) + ' · ' + dt + '</span>' +
    '<span class="bc-f">' + pB(p.priority) + '<span class="pbar"><i style="width:' + pct + '%"></i></span><span class="mono sub">' + pct + '%</span></span></a>';
}
function pipeList() {
  var f = S.f, st = f.lst || '', q = (f.lq || '').toLowerCase(), sk = f.lsort || 'value', dir = f.ldir || -1;
  var L = D.projects.filter(function (p) { var c = mainContact(p.org_id); return (!st || p.status === st) && (!f.ppic || p.pic_dalaman === f.ppic) && (!q || (orgName(p.org_id) + ' ' + p.title + ' ' + (c ? c.full_name : '')).toLowerCase().indexOf(q) >= 0); });
  var key = { org: function (p) { return orgName(p.org_id); }, prog: function (p) { return p.program || ''; }, status: function (p) { return M.status.indexOf(p.status); }, value: function (p) { return Number(p.value_rm) || 0; }, odds: function (p) { return ODDS[p.status] || 0; }, date: function (p) { return (closed(p) ? p.program_date : p.next_followup) || ''; } }[sk];
  L.sort(function (a, b) { var x = key(a), y = key(b); if (sk === 'date' && (!x || !y) && x !== y) return x ? -1 : 1; return (x > y ? 1 : x < y ? -1 : 0) * dir; }); // tanpa tarikh sentiasa di bawah
  var th = function (k, label, right) { return '<th' + (right ? ' style="text-align:right"' : '') + '><button type="button" class="thbtn" data-lsort="' + k + '">' + label + (sk === k ? (dir > 0 ? ' ↑' : ' ↓') : '') + '</button></th>'; };
  return '<section class="card" style="padding:0"><div class="card-h" style="padding:18px 20px 0;flex-wrap:wrap;gap:12px"><div><h2>Semua projek</h2><div class="sub">' + L.length + ' projek · ' + rm(sumRM(L)) + '</div></div><div class="filters">' + picSelect() + searchBox('lq', 'Surau / Masjid, PIC atau projek') + '</div></div>' +
    '<div style="padding:12px 20px 0">' + pills('lst', [['', 'Semua <span class="tc">' + D.projects.length + '</span>']].concat(M.status.map(function (s) { return [s, '<span class="dot" style="background:' + DOT[s] + '"></span>' + s + ' <span class="tc">' + D.projects.filter(function (p) { return p.status === s; }).length + '</span>']; })), st) + '</div>' +
    '<div class="scroll"><table class="tbl"><thead><tr>' + th('org', 'Surau / Masjid') + th('prog', 'Program') + th('status', 'Status') + th('value', 'Nilai', 1) + th('odds', 'Peluang', 1) + th('date', 'Tarikh', 1) + '</tr></thead><tbody>' +
    L.map(function (p) { var c = mainContact(p.org_id), dt = closed(p) ? p.program_date : p.next_followup; return '<tr class="click" data-href="#/org/' + p.org_id + '?p=' + p.id + '"><td><span class="who">' + avatar(c ? c.full_name : orgName(p.org_id), 30) + '<span><b>' + h(orgName(p.org_id)) + '</b><span class="sub" style="display:block">' + h((c ? c.full_name + ' · ' : '') + p.title) + '</span></span></span></td><td>' + h(p.program || '—') + '</td><td' + (p.reject_reason ? ' title="' + h(p.reject_reason) + '"' : '') + '>' + sB(p.status) + '</td><td class="mono" style="text-align:right">' + rm(p.value_rm) + '</td><td class="mono" style="text-align:right">' + Math.round((ODDS[p.status] || 0) * 100) + '%</td><td class="mono" style="text-align:right">' + fmtS(dt) + '</td></tr>'; }).join('') +
    '</tbody></table></div>' + (L.length ? '' : '<div class="empty" style="margin:16px">Tiada projek</div>') + '</section>';
}

// ---------- Kalendar ----------
vCal = function () {
  if (!S.cal) { var n = new Date(); S.cal = [n.getFullYear(), n.getMonth()]; }
  var tab = S.f.ctab || 'month', y = S.cal[0], m = S.cal[1], t = today();
  var K = { meet: ['--red-bg', '--red', 'Meeting'], prog: ['--green-bg', '--green', 'Program'], fup: ['--blue-bg', '--blue', 'Follow-up'] };
  var legend = '<div class="filters" style="gap:16px;font-size:0.8125rem;color:var(--soft)">' + Object.keys(K).map(function (k) { return '<span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:' + cv(K[k][1]) + '"></span>' + K[k][2] + '</span>'; }).join('') + '</div>';
  var nMeet = D.meetings.filter(function (x) { var d = dLocal(x.meeting_at); return d.slice(0, 7) === y + '-' + pad(m + 1); }).length;
  var hdr = header(nMeet + ' meeting pada ' + BULAN[m] + ' ' + y, 'Kalendar', (tab === 'month' ? '<button class="btn" data-cal="-1" aria-label="Bulan sebelum">‹</button><span style="font-weight:700;min-width:130px;text-align:center">' + BULAN[m] + ' ' + y + '</span><button class="btn" data-cal="1" aria-label="Bulan seterusnya">›</button>' : '') + '<button class="btn black" data-act="meeting">+ Meeting</button>') + tabs('ctab', [['month', 'Bulan'], ['agenda', 'Agenda']], tab) + legend;
  if (tab === 'agenda') return hdr + agenda();
  var off = (new Date(y, m, 1).getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate(), ev = {};
  var add = function (iso, kind, label, href) { if (!iso) return; var p = iso.split('-'); if (+p[0] !== y || +p[1] - 1 !== m) return; (ev[+p[2]] = ev[+p[2]] || []).push([kind, label, href]); };
  D.meetings.forEach(function (x) { add(dLocal(x.meeting_at), 'meet', fmtT(x.meeting_at) + ' ' + orgName(x.org_id), '#/meeting/' + x.id); });
  D.projects.forEach(function (p) { if ((p.status === 'Confirm' || p.status === 'Selesai') && p.program_date) add(p.program_date, 'prog', orgName(p.org_id) + (p.program ? ' · ' + p.program : ''), '#/org/' + p.org_id + '?p=' + p.id); else if (!closed(p) && p.next_followup) add(p.next_followup, 'fup', orgName(p.org_id), '#/org/' + p.org_id + '?p=' + p.id); });
  var cells = '', n = Math.ceil((off + dim) / 7) * 7;
  for (var i = 0; i < n; i++) {
    var d = i - off + 1, inM = d >= 1 && d <= dim, iso = inM ? y + '-' + pad(m + 1) + '-' + pad(d) : '';
    cells += '<div class="cell" style="background:' + (inM ? 'var(--surface)' : 'var(--surface-2)') + '">' + (inM ? '<div class="num" style="' + (iso === t ? 'background:var(--ink);color:var(--bg)' : '') + '">' + d + '</div>' + (ev[d] || []).slice(0, 5).map(function (e) { var k = K[e[0]]; return '<a href="' + e[2] + '" class="ev" style="background:' + cv(k[0]) + ';color:' + cv(k[1]) + ';text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + h(e[1]) + '</a>'; }).join('') + ((ev[d] || []).length > 5 ? '<span class="sub">+' + (ev[d].length - 5) + ' lagi</span>' : '') : '') + '</div>';
  }
  return hdr + '<section class="card scroll" style="padding:0"><div class="cal">' + ['Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab', 'Ahd'].map(function (x) { return '<div class="dow">' + x + '</div>'; }).join('') + cells + '</div></section>';
};
function agenda() {
  var t = today(), days = {};
  var push = function (d, it) { (days[d] = days[d] || []).push(it); };
  D.meetings.forEach(function (x) { var d = dLocal(x.meeting_at); if (d >= t && d <= addDays(t, 13)) { var c = participants(x.id)[0]; push(d, { k: 'meet', time: fmtT(x.meeting_at), title: x.title, sub: fmtT(x.meeting_at) + ' · ' + orgName(x.org_id) + (x.location ? ' · ' + x.location : ''), href: '#/meeting/' + x.id, right: c ? avatar(c.full_name, 26) : '' }); } });
  D.projects.forEach(function (p) {
    if ((p.status === 'Confirm' || p.status === 'Selesai') && p.program_date && p.program_date >= t && p.program_date <= addDays(t, 13)) push(p.program_date, { k: 'prog', time: '', title: 'Program ' + (p.program || '') + ' · ' + orgName(p.org_id), sub: p.title + (p.value_rm != null ? ' · ' + rm(p.value_rm) : ''), href: '#/org/' + p.org_id + '?p=' + p.id, right: '' });
    else if (!closed(p) && p.next_followup && p.next_followup <= addDays(t, 13)) { var late = daysLate(p.next_followup); push(late > 0 ? t : p.next_followup, { k: 'fu', time: late > 0 ? '0' : '1', title: (p.next_action || 'Follow up') + ': ' + orgName(p.org_id), sub: (late > 0 ? 'Lewat ' + late + ' hari · ' : 'Follow-up · ') + p.title, late: late > 0, href: '#/org/' + p.org_id + '?p=' + p.id, right: pB(p.priority) }); }
  });
  var keys = Object.keys(days).sort();
  if (!keys.length) return '<div class="empty card">Tiada meeting, program atau follow-up 14 hari ke depan</div>';
  return '<div class="agenda">' + keys.map(function (d) {
    var L = days[d].sort(function (a, b) { if (!!a.late !== !!b.late) return a.late ? -1 : 1; return String(a.time).localeCompare(String(b.time)); }), p = d.split('-'), dd = new Date(+p[0], +p[1] - 1, +p[2]);
    var cnt = function (k) { return L.filter(function (x) { return x.k === k; }).length; };
    return '<section class="aday"><div class="aday-h"><span class="dtile' + (d === t ? ' today' : '') + '"><b>' + dd.getDate() + '</b><span>' + BULAN[dd.getMonth()].slice(0, 3) + '</span></span><span><b>' + (d === t ? 'Hari ini' : d === addDays(t, 1) ? 'Esok' : HARI[dd.getDay()]) + '</b><span class="sub" style="display:block">' + cnt('meet') + ' meeting · ' + cnt('prog') + ' program · ' + cnt('fu') + ' follow-up</span></span></div>' +
      (d === t ? L.slice(0, TODAY_MAX) : L).map(function (x) { return '<a class="aitem" href="' + x.href + '"><span class="ki k-' + x.k + '">' + KIC[x.k] + '</span><span style="flex:1;min-width:0"><span class="ti">' + h(x.title) + '</span><span class="ts"' + (x.late ? ' style="color:var(--red)"' : '') + '>' + h(x.sub) + '</span></span>' + x.right + '</a>'; }).join('') + (d === t ? moreLateLink(L.slice(TODAY_MAX), 'aitem amore') : '') + '</section>';
  }).join('') + '</div>';
}

// ---------- Tindakan ----------
function taskTs(x) { return (x.due_date || '9999') + ' ' + (x.due_time ? String(x.due_time).slice(0, 5) : '99:99') + ' ' + M.priority.indexOf(x.priority || 'Sederhana'); }
vTasks = function () {
  var f = S.f, t = today(), tab = f.ttab || 'today', pr = f.tpr || '';
  var mine = D.tasks.filter(function (x) { return !pr || (x.priority || 'Sederhana') === pr; })
    .concat(D.projects.filter(function (p) { return !closed(p) && (!pr || (p.priority || 'Sederhana') === pr); }).map(fuItem));
  var open = mine.filter(function (x) { return x.status !== 'Selesai'; }), late = open.filter(function (x) { return x.due_date && x.due_date < t; }), tod = open.filter(function (x) { return x.due_date === t; }), up = open.filter(function (x) { return !x.due_date || x.due_date > t; });
  var doneToday = mine.filter(function (x) { return x.status === 'Selesai' && dLocal(x.done_at) === t; }).length, totalToday = late.length + tod.length + doneToday;
  var srt = function (L) { return L.slice().sort(function (a, b) { return taskTs(a).localeCompare(taskTs(b)); }); };
  var grp = function (title, L, sub) { return '<section class="card"><div class="card-h"><div><h2>' + title + '</h2><div class="sub">' + (sub || L.length + ' tindakan & follow-up') + '</div></div></div>' + (L.length ? srt(L).map(anyRow).join('') : '<div class="empty">Tiada</div>') + '</section>'; };
  var body;
  if (tab === 'up') { var wk = addDays(t, 7), b1 = up.filter(function (x) { return x.due_date === addDays(t, 1); }), b2 = up.filter(function (x) { return x.due_date > addDays(t, 1) && x.due_date <= wk; }), b3 = up.filter(function (x) { return x.due_date > wk; }), b4 = up.filter(function (x) { return !x.due_date; }); body = grp('Esok', b1) + grp('7 hari akan datang', b2) + grp('Kemudian', b3) + grp('Tiada tarikh', b4); }
  else if (tab === 'done') body = '<section class="card">' + (mine.filter(function (x) { return x.status === 'Selesai'; }).length ? sortBy(mine.filter(function (x) { return x.status === 'Selesai'; }), 'done_at', true).slice(0, 100).map(tRow).join('') : '<div class="empty">Belum ada tindakan selesai</div>') + '</section>';
  else body = (late.length ? grp('Lewat', late) : '') + grp('Hari ini', tod);
  var pct = totalToday ? doneToday / totalToday : 0, C = 2 * Math.PI * 22;
  return header(open.length + ' belum selesai · ' + late.length + ' lewat', 'Tindakan', '<button class="btn black" data-act="new-task">+ Tindakan</button>') +
    tabs('ttab', [['today', 'Hari ini', late.length + tod.length], ['up', 'Akan datang', up.length], ['done', 'Selesai']], tab) +
    '<div class="filters">' + pills('tpr', [['', 'Semua']].concat(M.priority.map(function (x) { return [x, x]; })), pr) + '</div>' +
    '<div class="tgrid"><div style="display:flex;flex-direction:column;gap:16px;min-width:0">' + body + '</div><aside class="tside">' +
    '<section class="card ring"><svg viewBox="0 0 54 54" width="64" height="64" aria-hidden="true"><circle cx="27" cy="27" r="22" fill="none" stroke="var(--surface-3)" stroke-width="5"/><circle cx="27" cy="27" r="22" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + (pct * C) + ' ' + C + '" transform="rotate(-90 27 27)"/><text x="27" y="31" text-anchor="middle" style="font-size:0.6875rem;font-weight:800;fill:var(--ink)">' + doneToday + '/' + totalToday + '</text></svg><div><h2>Hari ini</h2><div class="sub">' + (late.length + tod.length) + ' lagi' + (late.length ? ', ' + late.length + ' lewat' : '') + '</div></div></section>' +
    '<form class="card" data-form="qtask"><h2>Tambah tindakan</h2><div class="sub">Muncul di sini dan pada projek</div>' + F('Tindakan *', inp('description', '', 'required placeholder="cth: Hantar quotation"')) + F('Projek', sel('project_id', projOptions(''), '', '— Tiada projek —')) +
    '<div class="fgrid">' + F('Tarikh', inp('due_date', t, 'type="date"')) + F('Masa', inp('due_time', '', 'type="time"')) + '</div><div class="field">Keutamaan' + prioPick('priority', 'Sederhana') + '</div>' + '<button type="submit" class="btn black">+ Tambah</button></form></aside></div>';
};
/** Follow-up projek sebagai item Tindakan (bukan rekod tasks): tarikh = next_followup. */
function fuItem(p) { return { fu: true, p: p, id: 'fu-' + p.id, description: (p.next_action || 'Follow up') + ': ' + orgName(p.org_id), due_date: p.next_followup || null, due_time: null, priority: p.priority || 'Sederhana', status: 'Belum' }; }
function anyRow(x) { return x.fu ? fuRow(x) : tRow(x); }
function fuRow(x) {
  var p = x.p, t = today(), late = x.due_date && x.due_date < t, wa = waHref(p);
  var when = x.due_date ? (late ? 'Lewat ' + daysLate(x.due_date) + ' hari' : x.due_date === t ? 'Hari ini' : fmtS(x.due_date)) : 'Tiada tarikh';
  return '<div class="trow"><span class="ki k-fu">' + KIC.fu + '</span><a href="#/org/' + p.org_id + '" style="flex:1;min-width:0;color:inherit;text-decoration:none"><div class="ti">' + h(x.description) + '</div><div class="ts">' + h(p.title + ' · ' + p.status + (p.program ? ' · ' + p.program : '')) + '</div></a>' +
    (wa ? '<a class="btn sm" href="' + h(wa) + '" target="_blank" rel="noopener">WhatsApp</a>' : '') +
    '<span class="mono" style="font-size:0.75rem;white-space:nowrap;color:' + (late ? 'var(--red)' : 'var(--muted)') + '">' + when + '</span>' + pB(x.priority) + '<button type="button" class="btn sm" data-act="log" data-org="' + p.org_id + '" data-project="' + p.id + '" title="Rekod perbualan &amp; tetapkan follow-up seterusnya">Log</button></div>';
}
function tRow(x) {
  var p = projOf(x.project_id), t = today(), done = x.status === 'Selesai', late = !done && x.due_date && x.due_date < t;
  var when = x.due_date ? (late ? 'Lewat · ' + HARI[new Date(x.due_date + 'T00:00').getDay()].slice(0, 3) + ' ' + fmtS(x.due_date) : x.due_date === t ? 'Hari ini' : fmtS(x.due_date)) + (x.due_time ? ', ' + String(x.due_time).slice(0, 5) : '') : 'Tiada tarikh';
  return '<div class="trow' + (done ? ' done' : '') + '"><input type="checkbox" data-tdone="' + x.id + '"' + (done ? ' checked' : '') + ' aria-label="Tanda selesai: ' + h(x.description) + '"><span class="ki k-task">' + IC.task + '</span><div style="flex:1;min-width:0"><div class="ti">' + h(x.description) + '</div><div class="ts">' + (p ? h(p.title + ' · ' + orgName(p.org_id)) : 'Tindakan') + '</div></div>' +
    '<span class="mono" style="font-size:0.75rem;white-space:nowrap;color:' + (late ? 'var(--red)' : 'var(--muted)') + '">' + when + '</span>' + pB(x.priority || 'Sederhana') + '<button type="button" class="btn sm ghost" data-task-edit="' + x.id + '" aria-label="Edit tindakan">⋯</button></div>';
}

// ---------- Dokumen ----------
var DSTEP = { 'Draf': 1, 'Semakan': 2, 'Lulus': 3, 'Dihantar': 4 };
function docTable(L, compact) {
  if (!L.length) return '<div class="empty">Tiada dokumen</div>';
  return '<div class="scroll"><table class="tbl"><thead><tr><th>Dokumen</th><th>Status</th><th style="text-align:right">Nilai</th><th>Dihantar</th><th style="text-align:right">Kemas kini</th><th></th></tr></thead><tbody>' + L.map(function (d) {
    var p = projOf(d.project_id), n = DSTEP[d.status] || 1;
    return '<tr class="click" data-doc-row="' + d.id + '"><td><span class="who"><span class="ki k-doc">' + IC.doc + '</span><span><b>' + h(d.title) + '</b><span class="sub" style="display:block">' + h(d.doc_type) + (compact ? '' : ' · ' + orgName(d.org_id)) + (p && !compact ? ' · ' + h(p.title) : '') + (d.reference_no && d.doc_type === 'Surat' ? ' · Ruj. ' + h(d.reference_no) : '') + '</span></span></span></td>' +
      '<td><span class="dstat">' + badge(d.status, DSC[d.status]) + '<span class="steps" aria-label="Langkah ' + n + ' daripada 4">' + [1, 2, 3, 4].map(function (i) { return '<i' + (i <= n ? ' class="on"' : '') + '></i>'; }).join('') + '</span></span></td>' +
      '<td class="mono" style="text-align:right">' + (d.value_rm != null ? rm(d.value_rm) : '—') + '</td><td class="mono" style="font-size:0.75rem">' + (d.sent_at ? fmt(d.sent_at) + (d.sent_method ? '<div class="sub">' + h(d.sent_method) + '</div>' : '') : '—') + '</td><td class="mono" style="text-align:right;font-size:0.75rem;color:var(--muted)">' + fmtDT(d.updated_at || d.created_at) + '</td>' +
      '<td>' + (d.file_url ? '<a class="btn sm" href="' + h(safeUrl(d.file_url)) + '" target="_blank" rel="noopener">Buka</a>' : '') + '</td></tr>';
  }).join('') + '</tbody></table></div>';
}
vDocs = function () {
  var f = S.f, tab = f.dtab || 'docs';
  var hdr = header(D.documents.length + ' dokumen · ' + rm(sumRM(D.documents)), 'Dokumen', tab === 'tpl' ? '<button class="btn black" data-act="new-template">+ Templat</button>' : '<button class="btn black" data-act="new-doc">+ Dokumen</button>') + tabs('dtab', [['docs', 'Dokumen'], ['tpl', 'Templat', D.templates.length]], tab);
  if (tab === 'tpl') return hdr + '<div class="tpls">' + (D.templates.length ? sortBy(D.templates, 'title').map(function (x) { return '<section class="card tpl"><span class="ki k-doc">' + IC.doc + '</span><div style="flex:1;min-width:0"><b>' + h(x.title) + '</b><div class="sub">' + h(x.doc_type) + (x.notes ? ' · ' + h(x.notes) : '') + '</div></div><a class="btn sm black" href="' + h(safeUrl(x.file_url)) + '" target="_blank" rel="noopener">Guna</a><button type="button" class="btn sm" data-tpl-edit="' + x.id + '">Edit</button></section>'; }).join('') : '<div class="empty card">Belum ada templat. Tambah pautan Google Drive templat proposal, surat dan lain-lain.</div>') + '</div>';
  var ty = f.dtype || '', st = f.dstatus || '', q = (f.dq || '').toLowerCase();
  var base = D.documents.filter(function (d) { return !ty || d.doc_type === ty; });
  var L = sortBy(base.filter(function (d) { return (!st || d.status === st) && (!q || (d.title + ' ' + orgName(d.org_id) + ' ' + (d.reference_no || '')).toLowerCase().indexOf(q) >= 0); }), 'updated_at', true);
  return hdr + pills('dtype', [['', 'Semua <span class="tc">' + D.documents.length + '</span>']].concat(M.docType.map(function (x) { return [x, x + ' <span class="tc">' + D.documents.filter(function (d) { return d.doc_type === x; }).length + '</span>']; })), ty) +
    '<section class="card" style="padding:0"><div class="card-h" style="padding:18px 20px 0;flex-wrap:wrap;gap:12px"><div><h2>' + h(ty || 'Semua dokumen') + '</h2><div class="sub">' + L.length + ' dokumen · ' + rm(sumRM(L)) + '</div></div>' + searchBox('dq', 'Tajuk, surau / masjid atau no. rujukan') + '</div>' +
    '<div style="padding:12px 20px 4px">' + pills('dstatus', [['', 'Semua status']].concat(M.docStatus.map(function (s) { return [s, s + ' <span class="tc">' + base.filter(function (d) { return d.status === s; }).length + '</span>']; })), st) + '</div>' + docTable(L) + '</section>';
};

// ---------- Tetapan ----------
var PALETTES = [['zamrud', 'Zamrud', '#0F5B45'], ['limau', 'Limau', '#C6E03A'], ['laut', 'Biru Laut', '#2563EB'], ['terakota', 'Terakota', '#C2410C'], ['ungu', 'Ungu', '#7C3AED']];
function look() { var L = {}; try { L = JSON.parse(localStorage.getItem('prm-look') || '{}'); } catch (e) {} return { theme: L.theme || 'light', pal: L.pal || 'zamrud', size: L.size || 'M', dens: L.dens || 'selesa' }; }
function applyLook(L) {
  L = L || look(); var el = document.documentElement;
  var th = L.theme === 'system' ? (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : L.theme;
  el.setAttribute('data-theme', th); el.setAttribute('data-pal', L.pal); el.setAttribute('data-size', L.size); el.setAttribute('data-dens', L.dens);
  try { localStorage.setItem('crm-theme', th); } catch (e) {}
}
function saveLook(k, v) { var L = look(); L[k] = v; try { localStorage.setItem('prm-look', JSON.stringify(L)); } catch (e) {} applyLook(L); render(); }
toggleTheme = function () { saveLook('theme', theme() === 'dark' ? 'light' : 'dark'); };
function vSettings() {
  var tab = S.f.stab || 'profil', m = S.meta || {}, L = look();
  var hdr = header('Profil, rupa &amp; data', 'Tetapan') + tabs('stab', [['profil', 'Profil'], ['wa', 'Template WhatsApp'], ['rupa', 'Rupa'], ['data', 'Data']], tab);
  if (tab === 'wa') return hdr + waSettings();
  if (tab === 'rupa') {
    var opt = function (k, list, cur) { return '<div class="seg">' + list.map(function (x) { return '<button type="button" data-look="' + k + ':' + x[0] + '" aria-pressed="' + (x[0] === cur) + '">' + x[1] + '</button>'; }).join('') + '</div>'; };
    var rowx = function (label, ctl) { return '<div class="lrow"><span>' + label + '</span>' + ctl + '</div>'; };
    return hdr + '<div class="row"><section class="card" style="flex:2 1 460px">' +
      rowx('Tema', opt('theme', [['light', 'Cerah'], ['dark', 'Gelap'], ['system', 'Ikut sistem']], L.theme)) +
      rowx('Palet warna', '<div class="seg">' + PALETTES.map(function (x) { return '<button type="button" data-look="pal:' + x[0] + '" aria-pressed="' + (x[0] === L.pal) + '"><span class="dot" style="background:' + x[2] + '"></span>' + x[1] + '</button>'; }).join('') + '</div>') +
      rowx('Saiz teks', opt('size', [['S', 'S'], ['M', 'M'], ['L', 'L']], L.size)) + rowx('Kepadatan', opt('dens', [['selesa', 'Selesa'], ['padat', 'Padat']], L.dens)) +
      '<div class="lrow"><span class="sub">Tetapan disimpan dalam pelayar peranti ini.</span><button type="button" class="btn sm" data-look="reset:1">Set semula</button></div></section>' +
      '<section class="card" style="flex:1 1 280px"><div class="kc-l">Pratonton</div><div class="kcards" style="grid-template-columns:1fr 1fr"><span class="kc k-black"><span class="kc-l">Jumlah Surau / Masjid</span><span class="kc-v">48</span></span><span class="kc k-lime"><span class="kc-l">Ramalan</span><span class="kc-v">RM62K</span></span></div><div class="filters"><button type="button" class="btn black">Butang utama</button>' + pB('Segera') + sB('Tunggu lulus') + '</div></section></div>';
  }
  if (tab === 'data') return hdr + '<form class="card" data-form="target"><h2>Sasaran bulanan</h2><div class="sub">Dipakai di Dashboard (kad Program, carta) dan Laporan (suku = ×3, tahun = ×12).</div><div class="filters">' + F('Sasaran sebulan (RM)', inp('target', getTarget(), 'inputmode="decimal" required style="width:180px"')) + F('Tahap 1 (RM)', inp('floor', getFloor(), 'inputmode="decimal" required style="width:180px"')) + '<button type="submit" class="btn black" style="align-self:flex-end">Simpan sasaran</button></div></form>' +
    vSettingsOld().replace(/^[\s\S]*?<\/header>/, '').replace(/<section class="card"><h2>Akaun<\/h2>[\s\S]*?<\/section>/, '') +
    '<section class="card"><h2>Rekod</h2><div class="sub">' + TABLES.filter(function (x) { return x !== 'meeting_contacts'; }).map(function (x) { return x + ': ' + D[x].length; }).join(' · ') + '</div></section>';
  var nm = m.full_name || '';
  return hdr + '<form class="card" data-form="profile" style="max-width:760px"><div class="who" style="gap:14px">' + avatar(nm || S.email || '?', 56) + '<div><b style="font-size:1.125rem">' + h(nm || 'Nama belum diisi') + '</b><div class="sub">' + h((m.title || 'Jawatan belum diisi') + ' · Geng Ngaji Global') + '</div></div></div>' +
    '<div class="fgrid">' + F('Nama penuh', inp('full_name', nm, 'placeholder="cth: Mohd Khalaf"')) + F('Jawatan', inp('title', m.title || '', 'placeholder="cth: Pegawai Outreach SuLOh"')) + F('E-mel log masuk', '<input value="' + h(S.email || '') + '" disabled>') + F('Telefon', inp('phone', m.phone || '', 'type="tel"')) + '</div>' +
    '<div class="mfoot"><button type="button" class="btn" data-act="logout">Log keluar</button><button type="submit" class="btn black">Simpan profil</button></div></form>';
};

// ---------- peristiwa v1.5 ----------
function undoToast(msg, fn) {
  var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = h(msg) + ' · <button type="button" class="lnk" style="color:inherit;text-decoration:underline">Batal</button>';
  t.querySelector('button').onclick = function () { t.remove(); fn(); };
  document.body.appendChild(t); setTimeout(function () { t.remove(); }, 5000);
}
function taskDone(id, done) {
  var x = byId('tasks', id); if (!x) return;
  run(function () { return upd('tasks', id, { status: done ? 'Selesai' : 'Belum', done_at: done ? new Date().toISOString() : null }); }, '', ['tasks', 'projects']).then(function (ok) {
    if (ok && done) undoToast('Selesai: ' + x.description, function () { taskDone(id, false); });
    else if (ok) toast('Tindakan dibuka semula');
  });
}
document.addEventListener('click', function (e) {
  var t = e.target.closest('[data-wl],[data-oproj],[data-tab],[data-pf],[data-lsort],[data-look],[data-prio],[data-tpl-edit],[data-rper],[data-roff],[data-gm],[data-gy],[data-doc-row],button[data-tdone],[data-act="new-template"],[data-act="del-template"],[data-act="print"]');
  if (!t) return;
  var d = t.dataset;
  if (d.wl) { S.f.wl = d.wl; try { localStorage.setItem('prm-wl', d.wl); } catch (err) {} render(); }
  else if (d.oproj) { S.f.oproj = d.oproj; S.qp = ''; history.replaceState(null, '', '#/org/' + S.route[1]); render(); }
  else if (d.tab) { var kv = d.tab.split(':'); S.f[kv[0]] = kv[1]; render(); }
  else if (d.pf != null) { var i = d.pf.indexOf(':'); S.f[d.pf.slice(0, i)] = d.pf.slice(i + 1); render(); }
  else if (d.lsort) { if (S.f.lsort === d.lsort) S.f.ldir = -(S.f.ldir || -1); else { S.f.lsort = d.lsort; S.f.ldir = d.lsort === 'org' || d.lsort === 'prog' || d.lsort === 'date' ? 1 : -1; } render(); }
  else if (d.look) { var lv = d.look.split(':'); if (lv[0] === 'reset') { try { localStorage.removeItem('prm-look'); } catch (err) {} applyLook(); render(); } else saveLook(lv[0], lv[1]); }
  else if (d.prio) { var p = projOf(d.prio), nx = M.priority[(M.priority.indexOf(p.priority) + 1) % M.priority.length]; run(function () { return upd('projects', p.id, { priority: nx }); }, 'Keutamaan: ' + nx, ['projects']); }
  else if (d.tplEdit) mTemplate(byId('templates', d.tplEdit));
  else if (d.rper) { S.f.rper = d.rper; S.f.roff = 0; render(); }
  else if (d.gm) { S.f.gm = Number(d.gm); render(); }
  else if (d.gy) { S.f.gy = Number(d.gy); S.f.gm = null; render(); }
  else if (d.roff) { S.f.roff = (S.f.roff || 0) + Number(d.roff); render(); }
  else if (d.docRow) { if (!e.target.closest('a')) mDoc({}, byId('documents', d.docRow)); }
  else if (d.tdone) taskDone(d.tdone, true);
  else if (d.act === 'new-template') mTemplate();
  else if (d.act === 'del-template') confirmDel('templat ini', function () { run(function () { return del('templates', 'id', d.id); }, 'Dipadam', ['templates']).then(function (ok) { if (ok) closeModal(); }); });
  else if (d.act === 'print') window.print();
});
document.addEventListener('change', function (e) {
  var t = e.target;
  if (t.matches('input[type=checkbox][data-tdone]')) { taskDone(t.dataset.tdone, t.checked); return; }
  if (t.matches('[data-ocontact]')) { S.f.ocontact = t.value; render(); return; }
  if (t.name === 'types' && t.closest('#modal-root')) {
    var box = $('#modal-root [data-perbox]'), on = $$('#modal-root [name=types]').filter(function (x) { return x.checked; }).map(function (x) { return x.value; });
    $$('.doc-per', box).forEach(function (el) { if (on.indexOf(el.dataset.type) < 0) el.remove(); });
    on.forEach(function (ty) { if (!$('.doc-per[data-type="' + ty + '"]', box)) box.insertAdjacentHTML('beforeend', docPer(ty)); });
  }
});
var f2Timer;
document.addEventListener('input', function (e) {
  var t = e.target; if (!t.dataset.f2) return;
  clearTimeout(f2Timer); f2Timer = setTimeout(function () { S.f[t.dataset.f2] = t.value; render(); var el = $('[data-f2="' + t.dataset.f2 + '"]'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 250);
});
document.addEventListener('submit', function (e) {
  var form = e.target, k = form.dataset.form; if (['qlog', 'details', 'qtask', 'profile', 'target'].indexOf(k) < 0) return;
  var f = formObj(form), done = function () { unbusy(); };
  if (k === 'qlog') run(async function () {
    await ins('interactions', [cleanObj({ org_id: f.org_id, project_id: f.project_id, contact_id: f.contact_id, channel: f.channel || 'WhatsApp', summary: f.summary, next_followup: f.next_followup })]);
    var p = f.project_id && projOf(f.project_id);
    if (f.as_followup && p) await upd('projects', p.id, followupPatch(p, f.next_followup));
    else if (f.project_id && f.next_followup) await upd('projects', f.project_id, { next_followup: f.next_followup });
  }, 'Log disimpan', ['interactions', 'projects']).finally(done);
  else if (k === 'details') run(async function () {
    await upd('orgs', f.org_id, cleanObj({ name: f.o_name, category: f.o_category || 'Lain-Lain', address: f.o_address, notes: f.o_notes }));
    if (f.contact_id && f.c_full_name) await upd('contacts', f.contact_id, cleanObj({ full_name: f.c_full_name, role: f.c_role, email: f.c_email, phone: f.c_phone }));
    if (f.project_id) await upd('projects', f.project_id, cleanObj({ title: f.p_title, program: f.p_program, priority: f.p_priority, value_rm: NUM(f.p_value_rm) == null ? '' : NUM(f.p_value_rm), program_date: f.p_program_date, next_followup: f.p_next_followup, next_action: f.p_next_action, pic_dalaman: f.p_pic_dalaman }));
  }, 'Maklumat disimpan', ['orgs', 'contacts', 'projects']).finally(done);
  else if (k === 'qtask') run(function () { return ins('tasks', [cleanObj({ description: f.description, project_id: f.project_id, due_date: f.due_date, due_time: f.due_time, priority: f.priority || 'Sederhana', assignee: f.assignee || 'Saya' })]); }, 'Tindakan ditambah', ['tasks', 'projects']).finally(done);
  else if (k === 'target') { var v = setTarget(f.target); setFloor(f.floor); toast('Sasaran: ' + rm(v) + ' sebulan'); done(); render(); }
  else if (k === 'profile') sb.auth.updateUser({ data: { full_name: f.full_name, title: f.title, phone: f.phone } }).then(function (r) { if (r.error) toast(friendlyErr(r.error), true); else { S.meta = (r.data.user && r.data.user.user_metadata) || {}; toast('Profil disimpan'); render(); } }).finally(done);
});
// Seret kad pipeline
document.addEventListener('dragstart', function (e) { var c = e.target.closest && e.target.closest('[data-pid]'); if (c) { e.dataTransfer.setData('text/plain', c.dataset.pid); c.classList.add('dragging'); } });
document.addEventListener('dragend', function (e) { $$('.dragging,.drop-on').forEach(function (x) { x.classList.remove('dragging', 'drop-on'); }); });
document.addEventListener('dragover', function (e) { var col = e.target.closest && e.target.closest('[data-drop]'); if (col) { e.preventDefault(); $$('.drop-on').forEach(function (x) { if (x !== col) x.classList.remove('drop-on'); }); col.classList.add('drop-on'); } });
document.addEventListener('drop', function (e) { var col = e.target.closest && e.target.closest('[data-drop]'); if (!col) return; e.preventDefault(); col.classList.remove('drop-on'); var p = projOf(e.dataTransfer.getData('text/plain')); if (p && p.status !== col.dataset.drop) mStatus(p, col.dataset.drop); });
// Rupa semasa mula
applyLook();
