/* Susun conteng dengan AI: hantar conteng ke Edge Function, papar cadangan untuk disemak, simpan selepas pengesahan */
'use strict';

var NEW = '__new__';

function aiContext() {
  return {
    orgs: D.orgs.map(function (o) { return { id: o.id, name: o.name, category: o.category }; }),
    projects: D.projects.map(function (p) { return { id: p.id, org_id: p.org_id, title: p.title, status: p.status, program: p.program }; }),
    contacts: D.contacts.map(function (c) { return { id: c.id, org_id: c.org_id, full_name: c.full_name, role: c.role }; })
  };
}

async function aiError(res) {
  var e = res.error, msg = e && e.message || 'Ralat AI', code = '';
  try { if (e && e.context && e.context.json) { var b = await e.context.json(); msg = b.error || msg; code = b.code || ''; } } catch (x) {}
  return { msg: msg, code: code };
}

/** Susun satu conteng. item: rekod inbox ({id, body, created_at}). */
async function aiSusun(item) {
  modal('PRM sedang menyusun…', '<div class="ai-wait"><span class="spin" aria-hidden="true"></span><div><b>Membaca conteng dan memadankan dengan surau / masjid, projek dan PIC sedia ada.</b><div class="sub">Biasanya beberapa saat.</div></div></div>' +
    '<pre class="ai-raw">' + h(item.body) + '</pre>', 'Tunggu…', function () {});
  var btn = $('#modal-root [type=submit]'); if (btn) btn.disabled = true;
  var created = item.created_at ? new Date(item.created_at) : new Date();
  try {
    var res = await sb.functions.invoke('susun-conteng', { body: {
      note: item.body,
      note_created_at: isoDate(created) + ' ' + HARI[created.getDay()] + ' ' + pad(created.getHours()) + ':' + pad(created.getMinutes()),
      today: today() + ' ' + HARI[new Date().getDay()],
      context: aiContext()
    } });
    if (!$('#modal-root .ai-wait')) return; // pengguna menekan Batal semasa menunggu
    if (res.error) {
      var er = await aiError(res); closeModal();
      if (er.code === 'no_key' || er.code === 'bad_key') toast(er.msg + ' Lihat PANDUAN langkah 5.', true);
      else toast(er.msg, true);
      return;
    }
    mReview(res.data.proposal, item);
  } catch (e) { closeModal(); toast(friendlyErr(e), true); }
}

function validOrg(id) { return id && orgOf(id) ? id : null; }
function validProj(id, orgId) { var p = id && projOf(id); return p && (!orgId || p.org_id === orgId) ? id : null; }

function mReview(p, item) {
  p = p || {};
  var org = p.org || {}, pr = p.project || {}, mt = p.meeting || {}, it = p.interaction || {}, up = p.project_update || {};
  var orgId = validOrg(org.match_id), orgSel = orgId || (org.new_name ? NEW : '');
  var projId = validProj(pr.match_id, orgId), projSel = projId || (pr.new_title ? NEW : '');
  var existingIds = (p.participants || []).map(function (x) { return x.contact_id; }).filter(function (id) { return id && byId('contacts', id); });
  var newPeople = (p.participants || []).filter(function (x) { return !x.contact_id && x.new_name; });
  S.rv = { kind: p.kind === 'interaction' ? 'interaction' : 'meeting', item: item };
  var orgOpts = [[NEW, '+ Surau / Masjid baharu…']].concat(orgOptions());
  var dt = mt.meeting_at && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(mt.meeting_at) ? mt.meeting_at.slice(0, 16) : localDT(item.created_at || new Date().toISOString());
  var body =
    (p.notes_for_user ? '<div class="tip gold"><b>Nota AI:</b> ' + h(p.notes_for_user) + '</div>' : '') +
    '<div class="filters" role="group" aria-label="Jenis rekod"><button type="button" class="pill" data-rv-kind="meeting" aria-pressed="' + (S.rv.kind === 'meeting') + '">Nota meeting</button><button type="button" class="pill" data-rv-kind="interaction" aria-pressed="' + (S.rv.kind === 'interaction') + '">Log perbualan</button></div>' +
    '<div class="fgrid">' +
    F('Surau / Masjid *', '<select name="org_id" data-dep="rv-org" required>' + opts(orgOpts, orgSel, 'Pilih…') + '</select>') +
    '<div data-rv-neworg class="fgrid" style="grid-column:1/-1;' + (orgSel === NEW ? '' : 'display:none') + '">' + F('Nama surau / masjid baharu', inp('org_new', org.new_name || '')) + F('Kawasan', sel('org_cat', M.kategori, org.category || 'Lain-Lain')) + '</div>' +
    F('Projek', '<select name="project_id" data-dep="rv-proj">' + projOptsRv(orgSel === NEW ? null : orgSel, projSel) + '</select>') +
    '<div data-rv-newproj class="fgrid" style="grid-column:1/-1;' + (projSel === NEW ? '' : 'display:none') + '">' + F('Tajuk projek baharu', inp('proj_new', pr.new_title || 'SuLOh ' + new Date().getFullYear())) + F('Program', sel('proj_prog', M.program, pr.program, '—')) + '</div>' +
    '</div>' +
    '<div data-rv-sec="meeting" class="fgrid"' + (S.rv.kind === 'meeting' ? '' : ' hidden') + '>' + F('Tajuk meeting *', inp('m_title', mt.title || ''), true) + F('Tarikh &amp; masa', inp('m_at', dt, 'type="datetime-local"')) + F('Lokasi / pautan', inp('m_loc', mt.location || '')) +
    F('Ringkasan perbincangan', ta('m_summary', mt.summary, 3), true) + F('Keputusan', ta('m_decisions', mt.decisions, 2), true) + '</div>' +
    '<div data-rv-sec="interaction" class="fgrid"' + (S.rv.kind === 'interaction' ? '' : ' hidden') + '>' + F('Saluran', sel('i_channel', M.channel, it.channel || 'WhatsApp')) + F('Tarikh', inp('i_date', it.happened_on || dLocal(item.created_at) || today(), 'type="date"')) + F('Apa yang berlaku *', ta('i_summary', it.summary, 3), true) + '</div>' +
    '<div class="field">Peserta / PIC<div class="checks" data-rv-people>' + rvPeople(orgSel === NEW ? null : orgSel, existingIds) + '</div>' +
    (newPeople.length ? '<div class="sub" style="font-weight:400">PIC baharu (akan ditambah ke surau / masjid):</div><div class="checks">' + newPeople.map(function (x, i) { return '<label><input type="checkbox" name="np_on_' + i + '" checked> <input name="np_name_' + i + '" value="' + h(x.new_name) + '" style="border:0;background:transparent;color:inherit;font:inherit;width:140px" aria-label="Nama PIC baharu"><input name="np_role_' + i + '" value="' + h(x.role || '') + '" placeholder="Jawatan" style="border:0;background:transparent;color:var(--muted);font:inherit;width:100px" aria-label="Jawatan"></label>'; }).join('') + '</div>' : '') + '</div>' +
    '<div class="field">Tindakan susulan<div class="rows-ed" data-rows>' + ((p.tasks || []).length ? p.tasks.map(function (t) { return actionRow(t); }).join('') : actionRow()) + '</div><button type="button" class="btn sm" data-act="add-row" style="align-self:flex-start">+ Tambah tindakan</button></div>' +
    '<div class="box" style="background:var(--surface-2)"><div style="font-weight:700">Kemas kini projek</div><div class="fgrid">' +
    F('Status baharu', sel('u_status', M.status, up.status || '', '— Kekal —')) + F('Follow-up seterusnya', inp('u_followup', up.next_followup || '', 'type="date"')) +
    F('Tindakan seterusnya', inp('u_action', up.next_action || '')) + F('Tarikh program', inp('u_progdate', up.program_date || '', 'type="date"')) +
    F('Nilai (RM)', inp('u_value', up.value_rm != null ? up.value_rm : '', 'inputmode="decimal"')) + F('Sebab ditolak (jika Reject)', sel('u_reason', M.sebabReject, '', '—')) + '</div></div>' +
    '<details><summary class="sub" style="cursor:pointer">Conteng asal</summary><pre class="ai-raw">' + h(item.body) + '</pre></details>';
  modal('Semak susunan', body, 'Simpan', function (f, form) { return rvSave(f, form); }, { wide: true });
}

function projOptsRv(orgId, sel0) {
  var list = orgId ? projectsOf(orgId) : [];
  return '<option value="">— Tiada projek —</option><option value="' + NEW + '"' + (sel0 === NEW ? ' selected' : '') + '>+ Projek baharu…</option>' +
    list.map(function (p) { return '<option value="' + h(p.id) + '"' + (p.id === sel0 ? ' selected' : '') + '>' + h(p.title + ' (' + p.status + ')') + '</option>'; }).join('');
}
function rvPeople(orgId, checked) {
  var cs = orgId ? contactsOf(orgId) : [];
  return cs.length ? cs.map(function (c) { return '<label><input type="checkbox" name="people" data-multi="1" value="' + c.id + '"' + (checked.indexOf(c.id) >= 0 ? ' checked' : '') + '>' + h(c.full_name) + (c.role ? ' · ' + h(c.role) : '') + '</label>'; }).join('')
    : '<span class="sub" style="font-weight:400">' + (orgId ? 'Tiada PIC tersimpan untuk surau / masjid ini.' : 'Surau / Masjid baharu: belum ada PIC tersimpan.') + '</span>';
}

async function rvSave(f, form) {
  var kind = S.rv.kind, item = S.rv.item, t = today();
  if (!f.org_id) return toast('Pilih surau / masjid', true);
  if (f.org_id === NEW && !f.org_new) return toast('Isi nama surau / masjid baharu', true);
  if (f.project_id === NEW && !f.proj_new) return toast('Isi tajuk projek baharu', true);
  if (kind === 'meeting' && !f.m_title) return toast('Isi tajuk meeting', true);
  if (kind === 'interaction' && !f.i_summary) return toast('Isi apa yang berlaku', true);
  var st = f.u_status;
  if (st === 'Confirm' && !f.u_progdate) return toast('Status Confirm perlukan tarikh program', true);
  if (st && M.closed.indexOf(st) < 0 && !f.u_followup) f.u_followup = addDays(t, 7);
  var tasks = $$('[data-rows] .row-ed', form).map(function (r) { return { description: $('[name=t_desc]', r).value.trim(), assignee: $('[name=t_who]', r).value || 'Saya', due_date: $('[name=t_due]', r).value || null }; }).filter(function (x) { return x.description; });
  var newPeople = [];
  for (var i = 0; form.elements['np_name_' + i]; i++) if (form.elements['np_on_' + i].checked && form.elements['np_name_' + i].value.trim()) newPeople.push({ full_name: form.elements['np_name_' + i].value.trim(), role: form.elements['np_role_' + i].value.trim() || null });
  var value = f.u_value ? Number(String(f.u_value).replace(/[^\d.]/g, '')) : null;

  return run(async function () {
    var orgId = f.org_id;
    if (orgId === NEW) orgId = (await ins('orgs', [{ name: f.org_new, category: SURAU.normKawasan(f.org_cat, M.kategori) }]))[0].id;
    var projId = f.project_id || null;
    if (projId === NEW) projId = (await ins('projects', [cleanObj({ org_id: orgId, title: f.proj_new, program: f.proj_prog, next_followup: f.u_followup || addDays(t, 7), next_action: f.u_action || 'Follow up' })]))[0].id;
    var people = (f.people || []).slice();
    if (newPeople.length) (await ins('contacts', newPeople.map(function (c) { return Object.assign({ org_id: orgId }, c); }))).forEach(function (c) { people.push(c.id); });
    var meetingId = null;
    if (kind === 'meeting') {
      meetingId = (await ins('meetings', [cleanObj({ org_id: orgId, project_id: projId, title: f.m_title, meeting_at: new Date(f.m_at || new Date()).toISOString(), location: f.m_loc, summary: f.m_summary, decisions: f.m_decisions, raw_note: item.body })]))[0].id;
      if (people.length) await ins('meeting_contacts', people.map(function (c) { return { meeting_id: meetingId, contact_id: c }; }));
    } else {
      var when = f.i_date && f.i_date !== t ? new Date(f.i_date + 'T09:00:00').toISOString() : new Date().toISOString();
      await ins('interactions', [cleanObj({ org_id: orgId, project_id: projId, contact_id: people[0] || null, channel: f.i_channel, summary: f.i_summary, happened_at: when, next_followup: f.u_followup })]);
    }
    if (tasks.length) await ins('tasks', tasks.map(function (x) { return Object.assign(x, { project_id: projId, meeting_id: meetingId }); }));
    if (projId && (st || f.u_followup || f.u_action || f.u_progdate || value != null)) {
      var patch = {};
      if (f.u_followup) patch.next_followup = f.u_followup;
      if (f.u_action) patch.next_action = f.u_action;
      if (f.u_progdate) patch.program_date = f.u_progdate;
      if (value != null) patch.value_rm = value;
      if (st) {
        patch.status = st;
        if (M.closed.indexOf(st) >= 0) { patch.next_followup = null; patch.next_action = null; }
        if (st === 'Reject') patch.reject_reason = f.u_reason || 'Lain-lain';
        if (st === 'Potensi' && kind === 'meeting' && !f.u_followup) patch.next_followup = dLocal(new Date(f.m_at || new Date()).toISOString());
      }
      await upd('projects', projId, patch);
      if (st) await ins('interactions', [{ org_id: orgId, project_id: projId, channel: 'Status', summary: 'Status → ' + st + ' (disusun daripada conteng)' }]);
    }
    if (item.id) await upd('inbox', item.id, { status: 'Disusun', meeting_id: meetingId, processed_at: new Date().toISOString() });
    S.rvDone = meetingId ? '#/meeting/' + meetingId : projId ? '#/project/' + projId : '#/org/' + orgId;
  }, 'Conteng disusun dan disimpan').then(function (ok) { if (ok) { closeModal(); location.hash = S.rvDone; } });
}

// Peristiwa khusus borang semakan
document.addEventListener('click', function (e) {
  var k = e.target.closest('[data-rv-kind]');
  if (k) {
    S.rv.kind = k.dataset.rvKind;
    $$('[data-rv-kind]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === k)); });
    $$('[data-rv-sec]').forEach(function (s) { s.hidden = s.dataset.rvSec !== S.rv.kind; });
    return;
  }
  var a = e.target.closest('[data-ai-susun]');
  if (a) { var it = byId('inbox', a.dataset.aiSusun); if (it) aiSusun(it); }
});
document.addEventListener('change', function (e) {
  var t = e.target;
  if (t.dataset.dep === 'rv-org') {
    var isNew = t.value === NEW, orgId = isNew ? null : t.value;
    $('[data-rv-neworg]').style.display = isNew ? '' : 'none';
    $('[data-dep="rv-proj"]').innerHTML = projOptsRv(orgId, isNew ? NEW : (projectsOf(orgId).length === 1 ? projectsOf(orgId)[0].id : ''));
    $('[data-rv-newproj]').style.display = $('[data-dep="rv-proj"]').value === NEW ? '' : 'none';
    $('[data-rv-people]').innerHTML = rvPeople(orgId, []);
  } else if (t.dataset.dep === 'rv-proj') {
    $('[data-rv-newproj]').style.display = t.value === NEW ? '' : 'none';
  }
});
