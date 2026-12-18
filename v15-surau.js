/* CRM Carian Surau — ciri surau atas skrin PRM: fasa follow-up, WhatsApp bertemplat, Buang/Pulihkan, PIC dalaman, Tetapan template.
   Logik tulen dalam surau.js (window.SURAU). Fail ini hanya UI. */
'use strict';

var ARCHIVE_REASONS = ['Tiada respon langsung', 'Nombor tidak sah', 'Surau ditutup / bergabung', 'Rekod berganda', 'Lain-lain'];
var PIC_DEFAULT = ['Zul', 'Firdaus'];

// ---------- senarai pilihan ----------
/** PIC dalaman: Zul, Firdaus, kemudian nilai lain yang ada dalam data. */
function picList() {
  var seen = {}, out = PIC_DEFAULT.slice();
  PIC_DEFAULT.forEach(function (x) { seen[x] = 1; });
  D.projects.map(function (p) { return String(p.pic_dalaman || '').trim(); }).filter(Boolean).sort(function (a, b) { return a.localeCompare(b); })
    .forEach(function (x) { if (!seen[x]) { seen[x] = 1; out.push(x); } });
  return out;
}
function dataList(id, list) { return '<datalist id="' + id + '">' + list.map(function (x) { return '<option value="' + h(x) + '"></option>'; }).join('') + '</datalist>'; }
function kawasanInput(name, val) { return inp(name, val, 'list="dl-kawasan" placeholder="cth: Petaling" autocomplete="off"') + dataList('dl-kawasan', M.kategori); }
function picInput(name, val) { return inp(name, val, 'list="dl-pic" placeholder="cth: Zul" autocomplete="off"') + dataList('dl-pic', picList()); }

// ---------- fasa ----------
function fasaOf(p) { var f = Number(p && p.fasa) || 0; return Math.max(0, Math.min(5, f)); }
function fasaText(p) { var f = fasaOf(p); return f >= 5 ? 'Kitaran tamat' : 'Fasa ' + f + ' · ' + SURAU.phaseLabel(p && p.program)[f]; }
function fasaBadge(p) { return badge(fasaText(p), fasaOf(p) >= 5 ? ['--grey-bg', '--soft'] : ['--purple-bg', '--purple']); }
/** Tarikh approach = tarikh projek dicipta (import menetapkannya kepada TarikhApproach), jika tiada → interaksi terawal, jika tiada → null (planNext guna hari ini). */
function approachDate(p) {
  if (p.created_at) return dLocal(p.created_at);
  var first = D.interactions.filter(function (x) { return x.project_id === p.id && x.happened_at; }).map(function (x) { return dLocal(x.happened_at); }).sort()[0];
  return first || null;
}
function followupPlan(p) { return SURAU.planNext(approachDate(p), fasaOf(p), today(), p.program); }
/** Kotak "Rekod sebagai follow-up" untuk borang log. Kosong jika projek ditutup / kitaran tamat. */
function followupBox(pid) {
  var p = pid ? projOf(pid) : null;
  if (!p || closed(p) || fasaOf(p) >= 5) return '';
  var n = followupPlan(p), LB = SURAU.phaseLabel(p.program);
  return '<label class="fu-check"><input type="checkbox" name="as_followup" checked> <span>Rekod sebagai follow-up ' + h(LB[fasaOf(p)]) +
    '<span class="sub" style="display:block">Seterusnya: ' + h(n.fasa >= 5 ? 'kitaran tamat' : LB[n.fasa]) + ' pada ' + fmt(n.next_followup) + '</span></span></label>';
}
/** Patch projek selepas log follow-up. Tarikh follow-up yang diisi sendiri mengatasi tarikh dikira. */
function followupPatch(p, ownDate) { var n = followupPlan(p); return { fasa: n.fasa, next_followup: ownDate || n.next_followup, next_action: n.next_action }; }

// ---------- WhatsApp bertemplat ----------
/** Template bagi (program, fasa): template program itu → template Suloh Percuma → template lalai. */
function waTemplate(fasa, program) {
  var k = Math.max(0, Math.min(4, Number(fasa) || 0)), prog = SURAU.progKey(program);
  var find = function (pg) { var r = D.wa_templates.filter(function (x) { return Number(x.fasa) === k && SURAU.progKey(x.program) === pg && x.body; })[0]; return r && r.body; };
  return find(prog) || find(SURAU.PROGRAMS[0]) || SURAU.DEFAULT_TEMPLATES[k];
}
function waLinks() { var s = D.app_settings[0] || {}; return { link_video: s.link_video || '', link_video2: s.link_video2 || '' }; }
function jumlahConfirm() { return activeProjects().filter(function (p) { return p.status === 'Confirm' || p.status === 'Selesai'; }).length; }
function waCtx(p, c, links) {
  var o = orgOf(p.org_id) || {}, L = links || waLinks();
  return { pic: c ? c.full_name : '', pemilik: p.pic_dalaman || '', nama: o.name || '', kawasan: o.category || '', jumlah_confirm: jumlahConfirm(),
    link_video: L.link_video, link_video2: L.link_video2 };
}
/** Pautan WhatsApp (api.whatsapp.com/send, bukan wa.me: lencongan wa.me merosakkan emoji) bagi setiap bubble mesej fasa semasa projek. [] jika tiada nombor mudah alih sah. */
function waHrefs(p, c) {
  c = c || mainContact(p.org_id);
  var u = SURAU.waUrl(c && c.phone); if (!u) return [];
  var B = SURAU.waBubbles(waTemplate(p.fasa, p.program), waCtx(p, c));
  return B.length ? B.map(function (b) { return u + '&text=' + encodeURIComponent(b); }) : [u];
}
/** Pautan WhatsApp bubble pertama ('' jika tiada nombor sah). Butang bernombor ada di waButton. */
function waHref(p, c) { return waHrefs(p, c)[0] || ''; }
// Bubble yang dah ditekan hari ini (disimpan dalam pelayar, kosong semula esok).
function waSentKey(p) { return 'wab:' + p.id + ':' + Math.min(fasaOf(p), 4); }
function waSent(p) { try { var s = JSON.parse(localStorage.getItem(waSentKey(p)) || 'null'); return s && s.d === today() ? s.n : []; } catch (e) { return []; } }
function waMarkSent(p, i) { var n = waSent(p); if (n.indexOf(i) < 0) n.push(i); try { localStorage.setItem(waSentKey(p), JSON.stringify({ d: today(), n: n })); } catch (e) {} }
/** Butang "WhatsApp fasa N" atau butang bernombor bagi setiap bubble (kosong jika projek ditutup atau tiada nombor sah). */
function waButton(p, cls) {
  if (!p || closed(p)) return '';
  var H = waHrefs(p); if (!H.length) return '';
  var k = Math.min(fasaOf(p), 4);
  if (H.length === 1) return '<a class="btn ' + (cls || '') + '" href="' + h(H[0]) + '" target="_blank" rel="noopener">' + IC.chat + 'WhatsApp fasa ' + k + '</a>';
  var sent = waSent(p);
  return '<span class="wa-bubbles" role="group" aria-label="WhatsApp fasa ' + k + ', ' + H.length + ' bubble"><span class="wa-bl">' + IC.chat + 'Fasa ' + k + '</span>' +
    H.map(function (href, i) { var done = sent.indexOf(i) >= 0;
      return '<a class="btn ' + (cls || '') + (done ? ' sent' : '') + '" href="' + h(href) + '" target="_blank" rel="noopener" data-wa-bubble="' + i + '" data-pid="' + p.id + '" title="Bubble ' + (i + 1) + (done ? ' (dah dihantar)' : '') + '">' + (done ? '✓ ' : '') + (i + 1) + '</a>'; }).join('') + '</span>';
}
/** Pautan WhatsApp untuk satu PIC: bertemplat bila projek aktif diketahui, jika tidak pautan biasa. */
function waFor(p, c) { return p && !closed(p) ? waHref(p, c) : waLink(c && c.phone); }

// ---------- Buang / Pulihkan ----------
function archiveBanner(o) {
  if (!o.archived_at) return '';
  return '<section class="card arch-banner"><div><b>Dibuang dari senarai</b> pada ' + fmt(o.archived_at) + (o.archive_reason ? ' · ' + h(o.archive_reason) : '') +
    '<div class="sub">Tidak dikira dalam dashboard, pipeline, tindakan dan kalendar.</div></div><button type="button" class="btn black" data-act="org-restore" data-id="' + o.id + '">Pulihkan ke senarai</button></section>';
}
function mArchive(o) {
  modal('Buang dari senarai · ' + o.name, '<div class="sub">Surau / masjid ini akan disorok daripada senarai, dashboard, pipeline, tindakan dan kalendar. Rekod tidak dipadam dan boleh dipulihkan.</div>' +
    F('Sebab *', sel('archive_reason', ARCHIVE_REASONS, '', 'Pilih sebab…', 'required')) + F('Catatan', ta('archive_note', '', 2, 'placeholder="Pilihan"')), 'Buang dari senarai',
    function (f) {
      var reason = f.archive_reason + (f.archive_note ? ' — ' + f.archive_note : '');
      return run(function () { return upd('orgs', o.id, { archived_at: today(), archive_reason: reason }); }, 'Dibuang dari senarai', ['orgs']).then(function (ok) { if (ok) closeModal(); });
    });
}

// ---------- Tetapan: Template WhatsApp ----------
function sampleProject(prog) {
  var act = D.orgs.filter(function (x) { return !x.archived_at; });
  var hit = D.projects.filter(function (p) { return SURAU.progKey(p.program) === prog && act.some(function (o) { return o.id === p.org_id; }); })[0];
  if (hit) return hit;
  var o = act[0]; if (!o) return null;
  var p = projectsOf(o.id)[0] || { id: '', org_id: o.id, fasa: 0, pic_dalaman: '' };
  return Object.assign({}, p, { program: prog });
}
function waPreviewHtml(prog, body, links) {
  var p = sampleProject(prog); if (!p) return '<pre class="wa-preview">Tambah satu surau / masjid untuk melihat pratonton.</pre>';
  var B = SURAU.waBubbles(body, waCtx(p, mainContact(p.org_id), links));
  if (!B.length) return '<pre class="wa-preview">(mesej kosong)</pre>';
  return B.map(function (b, i) { return (B.length > 1 ? '<div class="kc-l">Bubble ' + (i + 1) + '</div>' : '') + '<pre class="wa-preview">' + h(b) + '</pre>'; }).join('');
}
function waSettings() {
  var prog = SURAU.progKey(S.waProg), L = waLinks(), k = S.waPv || 0, p = sampleProject(prog), o = p && orgOf(p.org_id), LB = SURAU.phaseLabel(prog);
  var tabsHtml = '<div class="filters" role="tablist" aria-label="Program">' + SURAU.PROGRAMS.map(function (g) {
    return '<button type="button" class="pill" role="tab" data-wapg="' + h(g) + '" aria-selected="' + (g === prog) + '" aria-pressed="' + (g === prog) + '">' + h(g) + '</button>'; }).join('') + '</div>';
  return '<form class="card" data-form="watpl" data-prog="' + h(prog) + '"><div class="card-h"><div><h2>Template WhatsApp</h2><div class="sub">Tag: {PIC} {Pemilik} {Nama} {Kawasan} {JumlahConfirm} {LinkVideo} {LinkVideo2}. Baris yang ada pautan kosong dibuang daripada mesej. Untuk hantar dalam beberapa bubble, letak satu baris <b>---</b> di antara bahagian.</div></div></div>' +
    tabsHtml + '<div class="sub">Jadual ' + h(prog) + ': Hari ' + SURAU.phaseDays(prog).join(', ') + '. Tab yang belum disimpan bermula dengan salinan template Suloh Percuma; selepas disimpan ia berdiri sendiri.</div>' +
    '<div class="row"><div style="flex:2 1 460px;min-width:0;display:flex;flex-direction:column;gap:12px">' +
    [0, 1, 2, 3, 4].map(function (i) { return F('Fasa ' + i + ' · ' + LB[i], ta('tpl_' + i, waTemplate(i, prog), 7, 'data-wa-tpl="' + i + '"')); }).join('') + '</div>' +
    '<aside style="flex:1 1 300px;min-width:0;display:flex;flex-direction:column;gap:12px"><h3 style="margin:0">Pautan media</h3><div class="sub">Dikongsi semua program.</div>' +
    F('Video testimoni', inp('link_video', L.link_video, 'type="url" placeholder="https://…" data-wa-link')) + F('Video testimoni 2', inp('link_video2', L.link_video2, 'type="url" placeholder="https://…" data-wa-link')) +
    '<div><div class="kc-l">Pratonton · <span data-wa-pv-label>Fasa ' + k + '</span></div><div class="sub">' + h(o ? o.name : 'Tiada surau / masjid') + '</div></div><div class="wa-pv" data-wa-preview>' + waPreviewHtml(prog, waTemplate(k, prog), L) + '</div></aside></div>' +
    '<div class="mfoot"><button type="submit" class="btn black">Simpan template ' + h(prog) + '</button></div></form>';
}
function paintWaPreview(form, k) {
  if (k != null) S.waPv = k; k = S.waPv || 0;
  var body = $('[name="tpl_' + k + '"]', form).value, links = { link_video: $('[name=link_video]', form).value.trim(), link_video2: $('[name=link_video2]', form).value.trim() };
  $('[data-wa-preview]', form).innerHTML = waPreviewHtml(form.dataset.prog, body, links);
  $('[data-wa-pv-label]', form).textContent = 'Fasa ' + k;
}

// ---------- peristiwa ----------
document.addEventListener('click', function (e) {
  var t = e.target.closest('[data-act="org-archive"],[data-act="org-restore"]'); if (!t) return;
  var o = orgOf(t.dataset.id); if (!o) return;
  if (t.dataset.act === 'org-archive') mArchive(o);
  else run(function () { return upd('orgs', o.id, { archived_at: null, archive_reason: null }); }, 'Dipulihkan ke senarai', ['orgs']);
});
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('[data-wa-bubble]'); if (!a) return;
  var p = projOf(a.dataset.pid); if (!p) return;
  var i = Number(a.dataset.waBubble); waMarkSent(p, i);
  if (!a.classList.contains('sent')) { a.classList.add('sent'); a.textContent = '✓ ' + (i + 1); a.title = 'Bubble ' + (i + 1) + ' (dah dihantar)'; }
});
document.addEventListener('change', function (e) {
  var t = e.target; if (!t.closest || !t.closest('#modal-root')) return;
  if (t.name === 'project_id' || t.dataset.dep === 'org') { var box = $('#modal-root [data-fu-box]'), ps = $('#modal-root [name=project_id]'); if (box) box.innerHTML = followupBox(ps ? ps.value : ''); }
});
function waFormEvent(e) {
  var t = e.target, form = t.closest && t.closest('form[data-form="watpl"]'); if (!form) return;
  if (e.type === 'input') form.dataset.dirty = '1';
  if (t.dataset.waTpl != null) paintWaPreview(form, Number(t.dataset.waTpl));
  else if (t.hasAttribute('data-wa-link')) paintWaPreview(form);
}
document.addEventListener('input', waFormEvent);
document.addEventListener('focusin', waFormEvent);
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-wapg]'); if (!b) return;
  var form = b.closest('form[data-form="watpl"]'), g = b.dataset.wapg;
  if (!form || g === form.dataset.prog) return;
  if (form.dataset.dirty && !confirm('Perubahan template ' + form.dataset.prog + ' belum disimpan. Tukar tab dan buang perubahan?')) return;
  S.waProg = g; render();
});
document.addEventListener('submit', function (e) {
  var form = e.target; if (form.dataset.form !== 'watpl') return;
  var prog = SURAU.progKey(form.dataset.prog);
  var f = formObj(form);
  run(async function () {
    var u = await sb.auth.getUser(), me = u && u.data && u.data.user && u.data.user.id;
    // Akses dikongsi: semua akaun guna satu set template, milik pemilik baris sedia ada (jika ada).
    var team = (D.app_settings[0] || D.wa_templates[0] || {}).owner_id || me;
    var own = function (r) { if (team) r.owner_id = team; return r; };
    var rows = [0, 1, 2, 3, 4].map(function (k) { return own({ program: prog, fasa: k, body: f['tpl_' + k] || waTemplate(k, prog) }); });
    var r1 = await sb.from('wa_templates').upsert(rows, { onConflict: 'owner_id,program,fasa' }); if (r1.error) throw r1.error;
    var r2 = await sb.from('app_settings').upsert([own({ link_kk: null, link_video: f.link_video || null, link_video2: f.link_video2 || null, link_poster: null })], { onConflict: 'owner_id' }); if (r2.error) throw r2.error;
  }, 'Template WhatsApp ' + prog + ' disimpan', ['wa_templates', 'app_settings']).finally(unbusy);
});
