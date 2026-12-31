/* Import CSV dari sistem Google Sheets lama (DB_Agensi, DB_Log, DB_Proposal) */
'use strict';
(function () {
  function parseCSV(text) {
    var rows = [], row = [], cur = '', q = false;
    text = text.replace(/^﻿/, '');
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    var head = (rows.shift() || []).map(function (x) { return x.trim(); });
    return rows.filter(function (r) { return r.some(function (x) { return x.trim() !== ''; }); }).map(function (r) {
      var o = {}; head.forEach(function (k, i) { o[k] = (r[i] || '').trim(); }); return o;
    });
  }
  function readFile(file) { return new Promise(function (ok, bad) { var r = new FileReader(); r.onload = function () { ok(String(r.result)); }; r.onerror = bad; r.readAsText(file, 'utf-8'); }); }
  function date(v) {
    v = String(v || '').trim(); if (!v) return null;
    var m = v.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (m) { var y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return y + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0'); }
    return null;
  }
  function pick(v, list, dflt) { return list.indexOf(v) >= 0 ? v : dflt; }
  function norm(n) { return String(n || '').toUpperCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\s+(SDN\s*BHD|BHD|BERHAD)$/, '').trim(); }
  function num(v) { var n = Number(String(v || '').replace(/[^\d.]/g, '')); return v && !isNaN(n) ? n : null; }
  async function insertChunks(sb, table, rows, cols) {
    var out = [];
    for (var i = 0; i < rows.length; i += 200) {
      var res = await sb.from(table).insert(rows.slice(i, i + 200)).select(cols || 'id');
      if (res.error) throw res.error;
      out = out.concat(res.data);
    }
    return out;
  }

  window.PRM_IMPORT = async function (form) {
    var st = document.getElementById('import-status'), sb = window.PRM_SB();
    var say = function (m) { st.textContent = m; };
    try {
      var fAg = form.agensi.files[0], fLog = form.log.files[0], fProp = form.proposal.files[0];
      if (!fAg) return say('Pilih DB_Agensi.csv');
      var ag = parseCSV(await readFile(fAg));
      if (!ag.length || !('Nama' in ag[0]) || !('ID' in ag[0])) return say('Fail DB_Agensi tidak dikenali. Pastikan baris pertama ada lajur ID, Nama, Kategori…');
      var logs = fLog ? parseCSV(await readFile(fLog)) : [];
      var props = fProp ? parseCSV(await readFile(fProp)) : [];
      var existing = (await sb.from('orgs').select('id', { count: 'exact', head: true })).count || 0;
      if (existing && !window.confirm('Sudah ada ' + existing + ' surau / masjid. Import akan MENAMBAH data (mungkin berganda). Teruskan?')) return say('Dibatalkan');
      var M = { kat: ['Kerajaan', 'Swasta', 'Sekolah / Tadika', 'Pusat Zakat', 'Persatuan', 'Lain-Lain'], st: { 'Berminat': 'Potensi', 'Baru': 'Kenalan baru', 'Need to Call': 'Kenalan baru', 'Waiting Proposal': 'Potensi', 'Meeting': 'Potensi', 'Follow Up': 'Tunggu lulus', 'Confirm': 'Confirm', 'Reject': 'Reject', 'Done': 'Selesai' }, pr: { 'Urgent': 'Segera', 'Hold': 'Hold' }, prog: ['Suloh Percuma', 'Suloh Lanjutan', 'Projek 585'] };

      // 1. Surau / Masjid (satu bagi setiap nama unik)
      say('Mengimport surau / masjid…');
      var groups = {}, order = [];
      ag.forEach(function (a) { if (!a.Nama) return; var k = norm(a.Nama); if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(a); });
      var orgRows = order.map(function (k) {
        var g = groups[k], first = g[0];
        var notes = g.map(function (a) { return a.Catatan; }).filter(Boolean).join('\n');
        return { name: first.Nama, category: pick(first.Kategori, M.kat, 'Lain-Lain'), relationship: g.some(function (a) { return a.Status === 'Confirm' || a.Status === 'Done'; }) ? 'Aktif' : 'Baru', notes: notes || null, legacy_id: k };
      });
      var orgsIns = await insertChunks(sb, 'orgs', orgRows, 'id, legacy_id');
      var orgId = {}; orgsIns.forEach(function (o) { orgId[o.legacy_id] = o.id; });

      // 2. PIC (unik bagi setiap surau / masjid)
      say('Mengimport PIC…');
      var cRows = [], seen = {};
      ag.forEach(function (a) {
        if (!a.Nama || (!a.PIC && !a.NoTel)) return; var oid = orgId[norm(a.Nama)];
        var name = a.PIC || 'PIC ' + a.Nama, key = oid + '|' + name.toLowerCase();
        if (seen[key]) return; seen[key] = 1;
        cRows.push({ org_id: oid, full_name: name, phone: a.NoTel || null });
      });
      if (cRows.length) await insertChunks(sb, 'contacts', cRows);

      // 3. Projek (satu bagi setiap rekod surau / masjid lama)
      say('Mengimport projek…');
      var pRows = ag.filter(function (a) { return a.Nama; }).map(function (a) {
        var stt = M.st[String(a.Status || '').trim()] || pick(a.Status, ['Kenalan baru', 'Follow up', 'Potensi', 'Tunggu lulus', 'Confirm', 'Selesai', 'Reject'], 'Kenalan baru');
        return {
          org_id: orgId[norm(a.Nama)], title: (a.Program ? a.Program + ' – ' : 'SuLOh – ') + (a.Sumber ? String(a.Sumber).split('!')[0] : '2026'),
          program: pick(a.Program, M.prog, null), status: stt, priority: M.pr[String(a.Priority || '').trim()] || 'Sederhana',
          next_followup: date(a.FollowUp), next_action: a.Tindakan || null, program_date: date(a.TarikhProgram), value_rm: num(a.NilaiRM),
          reject_reason: stt === 'Reject' ? (a.SebabReject || 'Lain-lain') : null,
          last_activity: (date(a.KemasKiniTerakhir) || date(a.TarikhApproach) || new Date().toISOString().slice(0, 10)) + 'T09:00:00+08:00',
          legacy_id: a.ID
        };
      });
      var projIns = await insertChunks(sb, 'projects', pRows, 'id, legacy_id, org_id');
      var projBy = {}; projIns.forEach(function (p) { projBy[p.legacy_id] = p; });

      // Jadualkan meeting untuk projek status Meeting yang ada tarikh
      var mtg = ag.filter(function (a) { return a.Status === 'Meeting' && date(a.TarikhMeeting) && projBy[a.ID]; }).map(function (a) {
        var p = projBy[a.ID]; return { org_id: p.org_id, project_id: p.id, title: 'Meeting ' + a.Nama, meeting_at: date(a.TarikhMeeting) + 'T10:00:00+08:00', location: a.Tindakan && a.Tindakan !== 'Meeting' ? a.Tindakan : null };
      });
      if (mtg.length) await insertChunks(sb, 'meetings', mtg);

      // 4. Log
      say('Mengimport log…');
      var lRows = logs.map(function (l) {
        var p = projBy[l.AgensiID]; if (!p || !l.Teks) return null;
        return { org_id: p.org_id, project_id: p.id, channel: l.Jenis === 'Status' || l.Jenis === 'Gabung' ? 'Status' : 'Lain-lain', summary: l.Teks, happened_at: (date(l.Tarikh) || '2026-01-01') + 'T09:00:00+08:00' };
      }).filter(Boolean);
      if (lRows.length) await insertChunks(sb, 'interactions', lRows);

      // 5. Proposal → dokumen
      say('Mengimport dokumen…');
      var DS = { 'Perlu buat': 'Draf', 'Dihantar': 'Dihantar', 'Diterima': 'Dihantar', 'Ditangguh': 'Draf' };
      var dRows = props.map(function (x) {
        var p = projBy[x.AgensiID]; if (!p) return null;
        var t = x.Jenis === 'Paper' ? 'Proposal' : ['Surat', 'Proposal', 'Deck', 'Quotation'].indexOf(x.Jenis) >= 0 ? x.Jenis : 'Lain-lain';
        return { org_id: p.org_id, project_id: p.id, doc_type: t, title: t + ' ' + (x.Program || ''), status: DS[x.Status] || 'Draf', file_url: x.Pautan || null, value_rm: num(x.NilaiRM), sent_at: x.Status === 'Dihantar' || x.Status === 'Diterima' ? date(x.Tarikh) : null };
      }).filter(Boolean);
      if (dRows.length) await insertChunks(sb, 'documents', dRows);

      var done = 'Import selesai: ' + orgRows.length + ' surau / masjid, ' + cRows.length + ' PIC, ' + pRows.length + ' projek, ' + lRows.length + ' log, ' + dRows.length + ' dokumen.';
      if (window.PRM_RELOAD) await window.PRM_RELOAD();
      st = document.getElementById('import-status');
      if (st) st.textContent = done;
      if (window.toast) window.toast(done);
    } catch (e) {
      say('Ralat import: ' + (e.message || e));
    }
  };
})();
