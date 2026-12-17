/**
 * CRM Carian Surau (SuLOh) — backend (Google Apps Script)
 * Data disimpan dalam 2 tab baharu: DB_Surau, DB_Log.
 * Hanya tab Zul & Firdaus diimport. Tab lama tidak diubah.
 */

var SHEETS = { surau: 'DB_Surau', log: 'DB_Log' };

var COLS = {
  surau: ['ID', 'Nama', 'Kawasan', 'Pemilik', 'Status', 'StatusAsal', 'PIC', 'NoTel', 'TarikhApproach',
    'KemasKiniTerakhir', 'FollowUp', 'Fasa', 'Tindakan', 'KK', 'SebabTolak', 'TarikhProgram', 'Catatan', 'Sumber', 'Dibuang'],
  log: ['ID', 'SurauID', 'Tarikh', 'Jenis', 'Teks', 'Oleh']
};

/**
 * Kitaran follow-up, dikira dari tarikh hubungan pertama (TarikhApproach):
 * Fasa 0 = hubungan pertama, Fasa 1..4 = hari ke-3, 7, 14, 30, Fasa 5 = kitaran tamat.
 * Lajur Fasa menyimpan fasa yang PERLU dibuat seterusnya; FollowUp ialah tarikhnya.
 */
var PHASE_DAYS = [0, 3, 7, 14, 30];
var PHASE_LABEL = ['Hubungan pertama', 'Hari ke-3', 'Hari ke-7', 'Hari ke-14', 'Hari ke-30'];
var CYCLE_DONE = 5;
// Selesai = program sudah berjalan; tiada follow-up lagi.
var CLOSED = ['Confirm', 'Selesai', 'Ditolak', 'Nombor invalid'];

var STATUS = ['Belum hubungi', 'Kena call', 'Tunggu balasan', 'Follow-up', 'Positif', 'Confirm', 'Selesai', 'KIV', 'Ditolak', 'Nombor invalid'];
var PEMILIK = ['Zul', 'Firdaus'];
var SEBAB_TOLAK = ['Jemaah kurang', 'Tidak berminat', 'Ada caj / bayaran', 'Perlu kelulusan pejabat agama',
  'Diuruskan ustaz lain', 'Tiada jawapan selepas banyak kali cuba', 'Lain-lain'];
var TINDAKAN = ['WhatsApp PIC', 'Call PIC', 'Hantar KK & surat', 'Set meeting', 'Tunggu keputusan AJK', 'Cari nombor baru'];

// Satu template WhatsApp bagi setiap fasa. Baris yang mengandungi pautan kosong ({LinkKK} dsb.)
// dibuang secara automatik sebelum mesej dihantar.
var DEFAULT_TEMPLATES = {
  f0: 'Assalamualaikum {PIC}.\n\n' +
    'Saya {Pemilik} dari program SuLOh (Surah Lazim Ohsem). Kami ingin menawarkan bengkel santai untuk jemaah {Nama} ' +
    'memperbaiki bacaan surah-surah lazim yang dibaca dalam solat.\n\n' +
    'Kertas kerja ringkas: {LinkKK}\n\n' +
    'Boleh saya tahu siapa wakil AJK yang sesuai untuk saya berbincang? Terima kasih.',
  f1: 'Assalamualaikum {PIC}, semoga sihat.\n\n' +
    'Sekadar susulan mesej saya beberapa hari lepas tentang program SuLOh di {Nama}. ' +
    'Ini kertas kerja ringkas untuk dibincangkan bersama AJK: {LinkKK}\n\n' +
    'Jika ada soalan tentang format atau aturcara, saya sedia membantu.',
  // Lokasi dari tab "Video Testimoni" (tempat testimoni jemaah dirakam).
  f2: 'Assalamualaikum {PIC}.\n\n' +
    'Alhamdulillah, SuLOh telah diadakan di beberapa tempat, antaranya Masjid Damansara Perdana, ' +
    'Masjid Al-Falah Taman Tun Teja, Masjid Tengku Ampuan Jamaah, Masjid Jamek Jamaiyah, Masjid Pintal Tali, ' +
    'Masjid Ar Raudhah Taman Rasa Sayang, Masjid Raja Bendahara Tengku Badar Shah dan Pondok Unais. ' +
    'Jemaah di sana telah berkongsi testimoni mereka selepas program.\n' +
    'Video testimoni: {LinkVideo}\n\n' +
    'Bacaan surah lazim yang betul memberi kesan terus kepada solat harian jemaah. ' +
    'Apakah slot yang biasanya sesuai di {Nama}? Selepas Maghrib atau hujung minggu?',
  f3: 'Assalamualaikum {PIC}.\n\n' +
    'Alhamdulillah, setakat ini {JumlahConfirm} surau dan masjid telah bersetuju menganjurkan SuLOh bersama kami.\n' +
    'Poster program: {LinkPoster}\n\n' +
    'Jika AJK {Nama} berminat, saya boleh cadangkan beberapa tarikh untuk dipilih.',
  f4: 'Assalamualaikum {PIC}.\n\n' +
    'Kami faham jadual surau sentiasa padat. Jika masa belum sesuai sekarang, tidak mengapa. ' +
    'Boleh saya hubungi semula dalam beberapa bulan lagi?\n\n' +
    'Semoga Allah permudahkan urusan {Nama}. Terima kasih atas masa {PIC}.'
};
var MEDIA_KEYS = ['LinkKK', 'LinkVideo', 'LinkPoster'];

// ---------- Menu & web app ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('CRM Carian Surau')
    .addItem('1. Sediakan tab DB', 'setupSheets')
    .addItem('2. Import dari tab Zul & Firdaus', 'importLegacy')
    .addItem('3. Isi tarikh follow-up yang kosong (ikut fasa)', 'fillMissingFollowUps')
    .addSeparator()
    .addItem('4. Semak perbezaan tab manual (tanpa ubah)', 'syncPreview')
    .addItem('5. Selaraskan sistem dari tab Zul & Firdaus', 'syncApply')
    .addToUi();
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('CRM Carian Surau')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ---------- Setup ----------

function setupSheets() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(SHEETS).forEach(function (k) {
    var sh = ss.getSheetByName(SHEETS[k]);
    if (!sh) sh = ss.insertSheet(SHEETS[k]);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, COLS[k].length).setValues([COLS[k]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    } else {
      // Tab dari versi lama: tambah lajur baharu (cth Fasa) di hujung.
      var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
      COLS[k].filter(function (c) { return head.indexOf(c) < 0; }).forEach(function (c) {
        sh.getRange(1, sh.getLastColumn() + 1).setValue(c).setFontWeight('bold');
      });
    }
  });
  var su = ss.getSheetByName(SHEETS.surau);
  var col = headIndex_(su);
  var rows = function (sh) { return Math.max(sh.getMaxRows() - 1, 1); };
  var rule = function (list) {
    return SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build();
  };
  su.getRange(2, col.Status, rows(su)).setDataValidation(rule(STATUS));
  su.getRange(2, col.Pemilik, rows(su)).setDataValidation(rule(PEMILIK));
  ['TarikhApproach', 'KemasKiniTerakhir', 'FollowUp', 'TarikhProgram'].forEach(function (c) {
    su.getRange(2, col[c], rows(su)).setNumberFormat('dd/mm/yyyy');
  });
  su.getRange(2, col.NoTel, rows(su)).setNumberFormat('@');
  var lg = ss.getSheetByName(SHEETS.log);
  lg.getRange(2, 3, rows(lg)).setNumberFormat('dd/mm/yyyy');
}

// ---------- Import dari tab Zul & Firdaus ----------

/**
 * Selamat dijalankan berulang kali: surau yang sudah ada (nama + pemilik sama) dilangkau,
 * jadi baris baharu dalam tab lama boleh ditarik masuk kemudian.
 */
function importLegacy() {
  setupSheets();
  var ss = SpreadsheetApp.getActive();
  var ui = SpreadsheetApp.getUi();
  var existing = {};
  readTable_(SHEETS.surau).forEach(function (s) { existing[s.Pemilik + '|' + normName_(s.Nama)] = true; });
  var suRows = [], logRows = [], skipped = 0;
  PEMILIK.forEach(function (tab) {
    var sh = ss.getSheetByName(tab);
    if (!sh || sh.getLastRow() < 2) return;
    var res = parseLegacyTab_(sh.getDataRange().getDisplayValues(), tab, today_());
    res.surau.forEach(function (s) {
      if (existing[tab + '|' + normName_(s.Nama)]) { skipped++; return; }
      suRows.push(s);
      logRows = logRows.concat(res.log.filter(function (l) { return l.SurauID === s.ID; }));
    });
  });
  appendObjects_(SHEETS.surau, suRows);
  appendObjects_(SHEETS.log, logRows);
  ui.alert('Import selesai: ' + suRows.length + ' surau/masjid baharu, ' + logRows.length + ' log.' +
    (skipped ? '\n' + skipped + ' dilangkau kerana sudah ada dalam DB_Surau.' : ''));
}

/** values = getDisplayValues() satu tab. Pulangkan { surau: [{...}], log: [{...}] } ikut COLS. */
function parseLegacyTab_(values, tab, today) {
  var hr = -1;
  for (var i = 0; i < Math.min(values.length, 6); i++) {
    if (/^status$/i.test(String(values[i][0]).trim())) { hr = i; break; }
  }
  if (hr < 0) return { surau: [], log: [] };
  var head = values[hr].map(function (x) { return String(x).toLowerCase().replace(/\s+/g, ' ').trim(); });
  var find = function (re) { for (var i = 0; i < head.length; i++) if (re.test(head[i])) return i; return -1; };
  var c = {
    status: 0,
    kawasan: find(/kawasan/),
    nama: find(/nama (masjid|surau)/),
    pic: find(/pic/),
    approach: find(/tarikh approach/)
  };
  if (c.nama < 0 || c.approach < 0) return { surau: [], log: [] };

  var surau = [], log = [];
  for (var r = hr + 1; r < values.length; r++) {
    var row = values[r];
    var nama = clean_(row[c.nama]);
    if (!nama) continue;
    var id = newId_();
    var statusAsal = clean_(row[c.status]);
    var picRaw = c.pic >= 0 ? String(row[c.pic] || '') : '';

    // Pasangan (tarikh, respon) bermula pada lajur TARIKH APPROACH.
    var myLogs = [], lastDate = null, approach = null;
    for (var k = c.approach; k < row.length; k += 2) {
      var d = parseDate_(row[k]);
      var text = clean_(row[k + 1]);
      if (d) lastDate = d;
      if (d && !approach) approach = d;
      if (!text || /^[\/\-.]+$/.test(text)) continue;
      // _noDate: sel tarikh kosong; import guna tarikh sebelumnya, selaras menandakannya "tiada tarikh".
      myLogs.push({ ID: newId_(), SurauID: id, Tarikh: d || lastDate || '', Jenis: 'Log', Teks: text, Oleh: tab, _noDate: !d });
    }
    var joined = myLogs.map(function (l) { return l.Teks; }).join(' ');
    var status = mapStatus_(statusAsal, joined);
    joined = joined.toLowerCase();
    var sebab = status === 'Ditolak' ? guessSebab_(statusAsal, joined) : '';
    // Follow-up yang sudah dibuat = tarikh log berbeza selepas tarikh approach.
    var seen = {};
    myLogs.forEach(function (l) { if (l.Tarikh instanceof Date && approach && l.Tarikh > approach) seen[l.Tarikh.getTime()] = 1; });
    var plan = initialPlan_(status, approach, Object.keys(seen).length, lastDate, today);

    surau.push({
      ID: id, Nama: nama, Kawasan: clean_(row[c.kawasan]), Pemilik: tab, Status: status, StatusAsal: statusAsal,
      PIC: extractPic_(picRaw), NoTel: extractPhone_(picRaw), TarikhApproach: approach || '',
      KemasKiniTerakhir: lastDate || approach || '', FollowUp: plan.FollowUp, Fasa: plan.Fasa, Tindakan: plan.Tindakan,
      KK: /\bkk\b|kertas kerja|proposal|surat permohonan/.test(joined) ? 'Ya' : '', SebabTolak: sebab,
      TarikhProgram: '', Catatan: '', Sumber: tab + '!' + (r + 1)
    });
    log = log.concat(myLogs);
  }
  return { surau: surau, log: log };
}

// ---------- Kitaran follow-up ----------

/** Tarikh & fasa follow-up untuk rekod lama yang belum ada tarikh. */
function initialPlan_(status, approach, done, lastDate, today) {
  if (CLOSED.indexOf(status) >= 0) return { Fasa: '', FollowUp: '', Tindakan: '' };
  if (!approach) {
    var first = status === 'Belum hubungi';
    return { Fasa: first ? 0 : 1, FollowUp: today, Tindakan: first ? 'Hubungi kali pertama' : 'Follow-up ' + PHASE_LABEL[1] };
  }
  var k = Math.min(done + 1, CYCLE_DONE);
  if (k === CYCLE_DONE) return { Fasa: k, FollowUp: addDays_(lastDate || approach, 30), Tindakan: 'Kitaran tamat: tentukan KIV / Ditolak' };
  return { Fasa: k, FollowUp: addDays_(approach, PHASE_DAYS[k]), Tindakan: 'Follow-up ' + PHASE_LABEL[k] };
}

/**
 * Selepas fasa `done` dibuat hari ini. Tarikh ikut jadual dari hubungan pertama; jika sudah lewat,
 * jarak minimum antara fasa dikekalkan supaya follow-up tidak bertimbun.
 */
function planNext_(approach, done, today) {
  var k = done + 1;
  if (k >= CYCLE_DONE) return { Fasa: CYCLE_DONE, FollowUp: addDays_(today, 30), Tindakan: 'Kitaran tamat: tentukan KIV / Ditolak' };
  var due = addDays_(approach, PHASE_DAYS[k]), min = addDays_(today, PHASE_DAYS[k] - PHASE_DAYS[k - 1]);
  return { Fasa: k, FollowUp: due > min ? due : min, Tindakan: 'Follow-up ' + PHASE_LABEL[k] };
}

/** Menu 3: isi FollowUp & Fasa bagi surau aktif yang masih kosong (untuk data yang diimport dengan versi lama). */
function fillMissingFollowUps() {
  setupSheets();
  var sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.surau);
  var v = sh.getDataRange().getValues(), col = headIndex_(sh), today = today_();
  var logs = readTable_(SHEETS.log), byS = {};
  logs.forEach(function (l) { (byS[l.SurauID] = byS[l.SurauID] || []).push(l); });
  var n = 0;
  for (var r = 1; r < v.length; r++) {
    var g = function (k) { return v[r][col[k] - 1]; };
    if (!g('ID') || g('FollowUp') || CLOSED.indexOf(g('Status')) >= 0) continue;
    var ap = g('TarikhApproach') instanceof Date ? g('TarikhApproach') : null, seen = {};
    (byS[g('ID')] || []).forEach(function (l) { var d = toDate_(l.Tarikh); if (d instanceof Date && ap && d > ap) seen[d.getTime()] = 1; });
    var last = g('KemasKiniTerakhir') instanceof Date ? g('KemasKiniTerakhir') : null;
    var plan = initialPlan_(g('Status'), ap, Object.keys(seen).length, last, today);
    v[r][col.FollowUp - 1] = plan.FollowUp; v[r][col.Fasa - 1] = plan.Fasa;
    if (!g('Tindakan')) v[r][col.Tindakan - 1] = plan.Tindakan;
    n++;
  }
  if (v.length > 1) sh.getRange(2, 1, v.length - 1, v[0].length).setValues(v.slice(1));
  SpreadsheetApp.getUi().alert(n + ' surau diberi tarikh follow-up ikut fasa 3 / 7 / 14 / 30 hari.');
}

// ---------- Selaras: tab manual → sistem ----------

var SYNC_REPORT = 'Laporan_Selaras';

/** Menu 4: tulis laporan perbezaan sahaja. */
function syncPreview() { runSync_(false); }

/** Menu 5: tulis laporan dan kemas kini DB_Surau / DB_Log. */
function syncApply() { runSync_(true); }

/**
 * Bawa suntingan manual dalam tab Zul & Firdaus masuk ke sistem:
 * status yang ditukar, respon/tarikh baharu, maklumat PIC yang kosong, dan surau baharu.
 * Sistem tidak ditulis semula ke tab manual, dan nama surau tidak ditukar secara automatik.
 */
function runSync_(apply) {
  setupSheets();
  if (!apply) return runSyncInner_(false);
  // Kunci dari baca hingga tulis, supaya kemas kini serentak dari web app tidak ditimpa.
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { runSyncInner_(true); } finally { lock.releaseLock(); }
}

function runSyncInner_(apply) {
  var ss = SpreadsheetApp.getActive(), ui = SpreadsheetApp.getUi(), today = today_();
  var su = ss.getSheetByName(SHEETS.surau);
  var sv = su.getDataRange().getValues(), head = sv[0];
  var recs = [];
  for (var r = 1; r < sv.length; r++) {
    if (!sv[r][0]) continue;
    var o = { _row: r };
    head.forEach(function (h, i) { o[h] = sv[r][i]; });
    recs.push(o);
  }
  var logs = readTable_(SHEETS.log).map(function (l) { l.Tarikh = toDate_(l.Tarikh); return l; });
  var tabs = {};
  PEMILIK.forEach(function (t) { var sh = ss.getSheetByName(t); if (sh) tabs[t] = sh.getDataRange().getDisplayValues(); });

  var res = computeSync_(recs, logs, tabs, today);

  // Laporan
  var rep = ss.getSheetByName(SYNC_REPORT) || ss.insertSheet(SYNC_REPORT);
  rep.clear();
  var rows = [['Pemilik', 'Surau / masjid', 'Perkara', 'Dalam sistem', 'Dalam tab manual', 'Tindakan']].concat(res.report);
  rep.getRange(1, 1, rows.length, 6).setValues(rows);
  rep.getRange(1, 1, 1, 6).setFontWeight('bold');
  rep.setFrozenRows(1);
  rep.getRange(1, 1).setNote((apply ? 'Diselaraskan' : 'Semakan sahaja (belum diubah)') + ' pada ' + new Date());

  if (apply) {
    res.updates.forEach(function (u) {
      Object.keys(u.patch).forEach(function (k) { var c = head.indexOf(k); if (c >= 0) sv[u.row][c] = u.patch[k]; });
    });
    if (res.updates.length) su.getRange(1, 1, sv.length, head.length).setValues(sv);
    appendObjects_(SHEETS.surau, res.newSurau);
    appendObjects_(SHEETS.log, res.newLogs);
  }
  var c = res.count;
  ui.alert((apply ? 'Selaras selesai.' : 'Semakan selesai (tiada apa diubah).') + '\n\n' +
    c.status + ' status ditukar\n' + c.logs + ' respon baharu\n' + c.info + ' maklumat PIC / kawasan diisi\n' +
    c.added + ' surau baharu\n' + c.check + ' perkara perlu disemak manual\n\n' +
    'Butiran dalam tab "' + SYNC_REPORT + '".' + (apply ? '' : '\nJika betul, jalankan menu 5 untuk selaraskan.'));
}

/**
 * Logik selaras (tanpa akses sheet, supaya boleh diuji).
 * recs: rekod DB_Surau (tarikh sebagai Date, _row = indeks baris), logs: DB_Log (Tarikh sebagai Date),
 * tabs: { Zul: displayValues, Firdaus: displayValues }.
 */
function computeSync_(recs, logs, tabs, today) {
  var out = { updates: [], newSurau: [], newLogs: [], report: [], count: { status: 0, logs: 0, info: 0, added: 0, check: 0 } };
  var rep = function (own, nama, what, before, after, action) { out.report.push([own, nama, what, before || '', after || '', action]); };
  var fmt = function (d) { return d instanceof Date ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy') : (d || ''); };
  var digits = function (s) { var d = String(s || '').replace(/\D/g, ''); return d.replace(/^60/, '0'); };
  var logsBy = {};
  logs.forEach(function (l) { (logsBy[l.SurauID] = logsBy[l.SurauID] || []).push(l); });
  var used = {};

  PEMILIK.forEach(function (tab) {
    if (!tabs[tab]) return;
    var parsed = parseLegacyTab_(tabs[tab], tab, today);
    var mine = recs.filter(function (a) { return a.Pemilik === tab; });
    var findBy = function (test) { for (var i = 0; i < mine.length; i++) if (!used[mine[i].ID] && test(mine[i])) return mine[i]; return null; };

    parsed.surau.forEach(function (p) {
      var pLogs = parsed.log.filter(function (l) { return l.SurauID === p.ID; });
      var n = normName_(p.Nama), tel = digits(p.NoTel);
      var how = 'nama';
      var m = findBy(function (a) { return normName_(a.Nama) === n; });
      if (!m && n.length >= 10) m = findBy(function (a) { var x = normName_(a.Nama); return x.length >= 10 && (x.indexOf(n) === 0 || n.indexOf(x) === 0); });
      if (!m && tel.length >= 9) { m = findBy(function (a) { return digits(a.NoTel) === tel; }); how = 'telefon'; }

      if (!m) {
        out.newSurau.push(p);
        out.newLogs = out.newLogs.concat(pLogs);
        out.count.added++;
        rep(tab, p.Nama, 'Surau baharu dalam tab', '', p.StatusAsal || '(tiada status)', 'Ditambah ke sistem (' + p.Status + ')');
        if (p.Status === 'Confirm') {
          out.count.check++;
          rep(tab, p.Nama, 'Confirm tanpa tarikh program', '', '', 'Isi tarikh program dalam sistem (Tukar status → Confirm)');
        }
        return;
      }
      used[m.ID] = true;
      if (m.Dibuang) return; // dibuang dari senarai: jangan ubah, jangan tambah semula
      var patch = {}, mLogs = logsBy[m.ID] || [];

      if (normName_(m.Nama) !== n) {
        out.count.check++;
        rep(tab, m.Nama, 'Nama berbeza (dipadankan ikut ' + how + ')', m.Nama, p.Nama, 'Tidak diubah: semak dan betulkan sendiri');
      }

      // 1. Status ditukar dalam tab (berbanding status tab semasa import / selaras lepas)
      var oldRaw = String(m.StatusAsal || '').trim().toUpperCase(), newRaw = String(p.StatusAsal || '').trim().toUpperCase();
      var status = m.Status;
      if (oldRaw !== newRaw) {
        var sysEdited = mLogs.some(function (l) { return l.Jenis === 'Status'; });
        if (p.Status !== m.Status && sysEdited) {
          out.count.check++;
          rep(tab, m.Nama, 'Status bercanggah', m.Status, p.StatusAsal + ' → ' + p.Status, 'Tidak diubah: status juga ditukar dalam sistem, pilih yang betul');
        } else {
          patch.StatusAsal = p.StatusAsal;
          if (p.Status !== m.Status) {
            status = patch.Status = p.Status;
            out.count.status++;
            out.newLogs.push({ ID: newId_(), SurauID: m.ID, Tarikh: today, Jenis: 'Status', Teks: 'Status → ' + p.Status + ' (diselaraskan dari tab ' + tab + ': "' + p.StatusAsal + '")', Oleh: tab });
            rep(tab, m.Nama, 'Status', m.Status, p.StatusAsal + ' → ' + p.Status, 'Ditukar');
            patch.SebabTolak = p.Status === 'Ditolak' ? (m.SebabTolak || p.SebabTolak) : '';
            if (CLOSED.indexOf(p.Status) >= 0) { patch.FollowUp = ''; patch.Fasa = ''; patch.Tindakan = p.Status === 'Nombor invalid' ? 'Cari nombor baru' : ''; }
            if (p.Status === 'Confirm' && !m.TarikhProgram) {
              out.count.check++;
              rep(tab, m.Nama, 'Confirm tanpa tarikh program', '', '', 'Isi tarikh program dalam sistem (Tukar status → Confirm)');
            }
          }
        }
      }

      // 2. Respon / tarikh baharu
      // Teks dianggap sama jika satu mengandungi yang lain, atau ≥70% perkataan sama (suntingan kecil).
      var similar = function (x, y) {
        var a = normName_(x), b = normName_(y);
        if (!a || !b) return a === b;
        if (a.indexOf(b) >= 0 || b.indexOf(a) >= 0) return true;
        var wx = String(x).toLowerCase().match(/[a-z0-9]+/g) || [], wy = String(y).toLowerCase().match(/[a-z0-9]+/g) || [];
        var sy = {}; wy.forEach(function (w) { sy[w] = 1; });
        var inter = wx.filter(function (w) { return sy[w]; }).length;
        return inter / Math.max(wx.length, wy.length, 1) >= 0.7;
      };
      var sameDay = function (a, b) { return (a instanceof Date && b instanceof Date) ? a.getTime() === b.getTime() : (!(a instanceof Date) && !(b instanceof Date)); };
      var added = [];
      pLogs.forEach(function (pl) {
        var exists = mLogs.some(function (ml) { return similar(ml.Teks, pl.Teks) && (pl._noDate || sameDay(ml.Tarikh, pl.Tarikh) || !(pl.Tarikh instanceof Date) || !(ml.Tarikh instanceof Date)); });
        if (exists) return;
        var undated = pl._noDate || !(pl.Tarikh instanceof Date);
        // Respon tanpa tarikh disimpan bertarikh hari selaras, tetapi tidak dikira sebagai tarikh hubungan.
        var nl = { ID: newId_(), SurauID: m.ID, Tarikh: undated ? today : pl.Tarikh, Jenis: 'Log', Teks: (undated ? '[tiada tarikh dalam tab] ' : '') + pl.Teks, Oleh: tab, _undated: undated };
        out.newLogs.push(nl); added.push(nl);
        out.count.logs++;
        rep(tab, m.Nama, 'Respon baharu', '', (undated ? '(tiada tarikh) ' : fmt(pl.Tarikh) + ': ') + pl.Teks, 'Ditambah ke sejarah');
      });
      // Tarikh layer diisi tanpa respon
      var pLast = p.KemasKiniTerakhir instanceof Date ? p.KemasKiniTerakhir : null;
      var mLast = m.KemasKiniTerakhir instanceof Date ? m.KemasKiniTerakhir : null;
      if (pLast && (!mLast || pLast > mLast) && !added.some(function (l) { return sameDay(l.Tarikh, pLast); }) &&
          !mLogs.some(function (l) { return sameDay(l.Tarikh, pLast); })) {
        var nl2 = { ID: newId_(), SurauID: m.ID, Tarikh: pLast, Jenis: 'Log', Teks: 'Dihubungi (tarikh dalam tab ' + tab + ', tiada catatan)', Oleh: tab };
        out.newLogs.push(nl2); added.push(nl2);
        out.count.logs++;
        rep(tab, m.Nama, 'Tarikh hubungan baharu', fmt(mLast), fmt(pLast), 'Ditambah ke sejarah');
      }

      // 3. Tarikh approach, hubungan terakhir & fasa follow-up
      var approach = m.TarikhApproach instanceof Date ? m.TarikhApproach : null;
      if (!approach && p.TarikhApproach instanceof Date) { approach = patch.TarikhApproach = p.TarikhApproach; }
      var dated = added.filter(function (l) { return !l._undated; });
      var dates = mLogs.concat(dated).map(function (l) { return l.Tarikh; }).filter(function (d) { return d instanceof Date; });
      var last = mLast;
      dated.forEach(function (l) { if (!last || l.Tarikh > last) last = l.Tarikh; });
      if (last && (!mLast || last > mLast)) patch.KemasKiniTerakhir = last;
      var reopened = CLOSED.indexOf(m.Status) >= 0 && CLOSED.indexOf(status) < 0;
      if (CLOSED.indexOf(status) < 0 && approach && (dated.length || reopened || !m.FollowUp)) {
        var seen = {};
        dates.forEach(function (d) { if (d > approach) seen[d.getTime()] = 1; });
        var done = Object.keys(seen).length, ref = last || approach;
        var plan = done === 0 ? { Fasa: 1, FollowUp: addDays_(approach, PHASE_DAYS[1]), Tindakan: 'Follow-up ' + PHASE_LABEL[1] }
          : planNext_(approach, Math.min(done, CYCLE_DONE - 1), ref);
        patch.Fasa = plan.Fasa; patch.FollowUp = plan.FollowUp; patch.Tindakan = plan.Tindakan;
      }

      // 4. Maklumat kosong dalam sistem diisi dari tab
      [['PIC', p.PIC], ['NoTel', p.NoTel], ['Kawasan', p.Kawasan]].forEach(function (f) {
        if (!m[f[0]] && f[1]) { patch[f[0]] = f[1]; out.count.info++; rep(tab, m.Nama, f[0], '', f[1], 'Diisi'); }
      });
      if (m.NoTel && p.NoTel && digits(m.NoTel) !== digits(p.NoTel)) {
        out.count.check++;
        rep(tab, m.Nama, 'No. telefon berbeza', m.NoTel, p.NoTel, 'Tidak diubah: semak nombor yang betul');
      }
      if (p.KK === 'Ya' && m.KK !== 'Ya') patch.KK = 'Ya';

      if (Object.keys(patch).length) out.updates.push({ row: m._row, ID: m.ID, patch: patch });
    });

    recs.filter(function (a) { return a.Pemilik === tab && !used[a.ID] && !a.Dibuang && String(a.Sumber).indexOf(tab + '!') === 0; }).forEach(function (a) {
      out.count.check++;
      rep(tab, a.Nama, 'Ada dalam sistem, tiada dalam tab', a.Status, '', 'Tidak diubah: mungkin dipadam atau ditukar nama dalam tab');
    });
  });

  // Surau yang sama diuruskan oleh dua orang (no. telefon sama)
  var all = recs.filter(function (a) { return !a.Dibuang; }).concat(out.newSurau), byTel = {};
  all.forEach(function (a) { var t = digits(a.NoTel); if (t.length >= 9) (byTel[t] = byTel[t] || []).push(a); });
  Object.keys(byTel).forEach(function (t) {
    var owners = {}; byTel[t].forEach(function (a) { owners[a.Pemilik] = 1; });
    if (Object.keys(owners).length > 1) {
      out.count.check++;
      rep(byTel[t].map(function (a) { return a.Pemilik; }).join(' & '), byTel[t].map(function (a) { return a.Nama; }).join(' / '), 'Dihubungi oleh dua orang (no. telefon sama)', '', t, 'Bincang siapa yang uruskan');
    }
  });
  return out;
}

function mapStatus_(s, text) {
  s = String(s || '').toLowerCase();
  if (/selesai/.test(s)) return 'Selesai';
  if (/yeay|diterima|confirm/.test(s)) return 'Confirm';
  if (/positif|proceed/.test(s)) return 'Positif';
  if (/reject|ditolak|negatif|stop|kurang jemaah/.test(s)) return 'Ditolak';
  if (/invalid/.test(s)) return 'Nombor invalid';
  if (/kena call/.test(s)) return 'Kena call';
  if (/follow/.test(s)) return 'Follow-up';
  if (/kiv/.test(s)) return 'KIV';
  if (/seen|dibaca|belum reply|palau|done pm/.test(s)) return 'Tunggu balasan';
  return text ? 'Tunggu balasan' : 'Belum hubungi';
}

function guessSebab_(statusAsal, text) {
  var s = (statusAsal + ' ' + text).toLowerCase();
  if (/jemaah|ahli x ramai|ahli tak ramai/.test(s)) return 'Jemaah kurang';
  if (/sewa|bayar|caj/.test(s)) return 'Ada caj / bayaran';
  if (/pejabat agama|jais|mais|jheains/.test(s)) return 'Perlu kelulusan pejabat agama';
  if (/ust|ustaz|ustzh/.test(s) && /contact|refer|bagi/.test(s)) return 'Diuruskan ustaz lain';
  if (/x reply|tak reply|tiada respon/.test(s)) return 'Tiada jawapan selepas banyak kali cuba';
  if (/negatif/.test(s)) return 'Tidak berminat';
  return 'Lain-lain';
}

function parseDate_(v) {
  if (v instanceof Date && !isNaN(v)) return v;
  var m = String(v || '').trim().match(/^(\d{1,2})[\/.](\d{1,2})(?:\/?(\d{2,4}))?$/);
  if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > 31) return null;
  var y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : 2026;
  return new Date(y, +m[2] - 1, +m[1]);
}

/** Nombor pertama yang kelihatan seperti telefon (bukan tarikh). */
function extractPhone_(s) {
  var m = String(s).match(/\+?6?0\s?\d[\d\s‑-]{6,}\d/);
  return m ? m[0].replace(/[\s‑]+/g, ' ').trim() : '';
}

/** Nama dalam kurungan, cth "(tn Ahmad Syafikar)", atau teks selepas tanda sempang. */
function extractPic_(s) {
  s = String(s || '');
  var m = s.match(/\(([^)]*[a-z][^)]*)\)/i);
  if (m && !/^(google|fb)$/i.test(m[1].trim())) return m[1].trim();
  var rest = s.replace(/\+?\d[\d\s‑\/-]{6,}\d/g, '').replace(/[(),\-\/]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(email|thread|dm fb|chat messenger|google|fb)$/i.test(rest)) return '';
  return rest.length > 1 && rest.length < 60 ? rest : '';
}

function clean_(v) { return String(v == null ? '' : v).replace(/\r/g, '').replace(/[ \t]+/g, ' ').trim(); }
function normName_(s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
function newId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 10); }

// ---------- API untuk web app ----------

function getData() {
  var ss = SpreadsheetApp.getActive();
  if (!ss.getSheetByName(SHEETS.surau)) setupSheets();
  return {
    surau: readTable_(SHEETS.surau),
    log: readTable_(SHEETS.log),
    meta: { status: STATUS, pemilik: PEMILIK, sebabTolak: SEBAB_TOLAK, tindakan: TINDAKAN,
      phaseDays: PHASE_DAYS, phaseLabel: PHASE_LABEL, sebabBuang: SEBAB_BUANG, templates: getTemplates_(), media: getMedia_(),
      today: iso_(new Date()) }
  };
}

function getTemplates_() {
  var saved = {};
  try { saved = JSON.parse(PropertiesService.getScriptProperties().getProperty('templates') || '{}'); } catch (e) {}
  var out = {};
  Object.keys(DEFAULT_TEMPLATES).forEach(function (k) { out[k] = saved[k] || DEFAULT_TEMPLATES[k]; });
  return out;
}

function getMedia_() {
  var saved = {};
  try { saved = JSON.parse(PropertiesService.getScriptProperties().getProperty('media') || '{}'); } catch (e) {}
  var out = {};
  MEDIA_KEYS.forEach(function (k) { out[k] = saved[k] || ''; });
  return out;
}

/** Simpan template setiap fasa dan pautan media (dikongsi semua pengguna). */
function saveTemplates(templates, media) {
  var t = {}, m = {};
  Object.keys(DEFAULT_TEMPLATES).forEach(function (k) { t[k] = String((templates || {})[k] || '').trim() || DEFAULT_TEMPLATES[k]; });
  MEDIA_KEYS.forEach(function (k) { m[k] = String((media || {})[k] || '').trim(); });
  PropertiesService.getScriptProperties().setProperties({ templates: JSON.stringify(t), media: JSON.stringify(m) });
  return true;
}

function createSurau(f) {
  requireFields_(f, ['Nama', 'Pemilik', 'FollowUp']);
  var today = new Date();
  var rec = {
    ID: newId_(), Nama: f.Nama, Kawasan: f.Kawasan || '', Pemilik: f.Pemilik, Status: 'Belum hubungi',
    PIC: f.PIC || '', NoTel: f.NoTel || '', TarikhApproach: '', KemasKiniTerakhir: today,
    FollowUp: toDate_(f.FollowUp), Fasa: 0, Tindakan: 'Hubungi kali pertama', Catatan: f.Catatan || '', Sumber: 'Sistem'
  };
  withLock_(function () {
    appendRow_(SHEETS.surau, rec);
    appendRow_(SHEETS.log, { ID: newId_(), SurauID: rec.ID, Tarikh: today, Jenis: 'Status', Teks: 'Ditambah (Belum hubungi)', Oleh: f.Pemilik });
  });
  return rec.ID;
}

var SEBAB_BUANG = ['Tiada respon langsung', 'Masjid / surau tidak wujud', 'Rekod berganda', 'Lain-lain'];

/**
 * Buang dari senarai = arkib (tarikh dalam lajur Dibuang), bukan padam.
 * Rekod disimpan supaya menu Selaras tidak menambahnya semula dari tab manual, dan boleh dipulihkan.
 */
function archiveSurau(id, f) {
  requireFields_(f, ['Sebab']);
  ensureCol_(SHEETS.surau, 'Dibuang');
  var today = today_();
  withLock_(function () {
    updateRow_(SHEETS.surau, id, { Dibuang: today, FollowUp: '', Tindakan: '' });
    appendRow_(SHEETS.log, { ID: newId_(), SurauID: id, Tarikh: today, Jenis: 'Dibuang',
      Teks: 'Dibuang dari senarai: ' + f.Sebab + (f.Catatan ? '\n' + f.Catatan : ''), Oleh: f.Oleh || '' });
  });
  return true;
}

/** Pulihkan ke senarai; muncul semula dalam Follow-Up hari ini. */
function restoreSurau(id, f) {
  ensureCol_(SHEETS.surau, 'Dibuang');
  var today = today_();
  withLock_(function () {
    var rec = findRow_(SHEETS.surau, id), patch = { Dibuang: '' };
    if (CLOSED.indexOf(rec.Status) < 0) { patch.FollowUp = today; patch.Tindakan = 'Hubungi semula'; }
    updateRow_(SHEETS.surau, id, patch);
    appendRow_(SHEETS.log, { ID: newId_(), SurauID: id, Tarikh: today, Jenis: 'Dipulihkan', Teks: 'Dipulihkan ke senarai', Oleh: (f && f.Oleh) || '' });
  });
  return true;
}

/** Tambah lajur di hujung jika tab dibuat dengan versi lama (updateRow_ abaikan lajur yang tiada). */
function ensureCol_(name, col) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].indexOf(col) < 0) {
    sh.getRange(1, sh.getLastColumn() + 1).setValue(col).setFontWeight('bold');
  }
}

function updateSurau(id, f) {
  var allowed = ['Nama', 'Kawasan', 'Pemilik', 'PIC', 'NoTel', 'KK', 'Catatan'];
  withLock_(function () {
    var patch = {};
    allowed.forEach(function (k) { if (k in f) patch[k] = f[k]; });
    updateRow_(SHEETS.surau, id, patch);
  });
  return true;
}

/** Tukar status: follow-up wajib kecuali Confirm / Selesai / Ditolak / Nombor invalid. */
function changeStatus(id, f) {
  if (STATUS.indexOf(f.Status) < 0) throw new Error('Status tidak sah.');
  if (f.Status === 'Selesai') ensureStatusRule_();
  var today = new Date();
  var patch = { Status: f.Status, KemasKiniTerakhir: today, SebabTolak: '', Tindakan: f.Tindakan || '' };
  if (f.Status === 'Ditolak') {
    requireFields_(f, ['SebabTolak']);
    patch.SebabTolak = f.SebabTolak;
    patch.FollowUp = f.CubaSemula ? addDays_(today, 180) : '';
    patch.Tindakan = f.CubaSemula ? 'Cuba semula' : '';
  } else if (f.Status === 'Confirm') {
    requireFields_(f, ['TarikhProgram']);
    patch.TarikhProgram = toDate_(f.TarikhProgram);
    patch.FollowUp = '';
  } else if (f.Status === 'Selesai') {
    if (f.TarikhProgram) patch.TarikhProgram = toDate_(f.TarikhProgram);
    patch.FollowUp = ''; patch.Fasa = ''; patch.Tindakan = '';
  } else if (f.Status === 'Nombor invalid') {
    patch.FollowUp = f.FollowUp ? toDate_(f.FollowUp) : '';
    patch.Tindakan = 'Cari nombor baru';
  } else {
    requireFields_(f, ['FollowUp']);
    patch.FollowUp = toDate_(f.FollowUp);
  }
  var text = 'Status → ' + f.Status +
    (patch.SebabTolak ? ' (' + patch.SebabTolak + ')' : '') +
    (f.Status === 'Confirm' ? ' · program ' + f.TarikhProgram : '') +
    (f.Status === 'Selesai' ? ' · program sudah berjalan' : '') +
    (f.Catatan ? '\n' + f.Catatan : '');
  withLock_(function () {
    updateRow_(SHEETS.surau, id, patch);
    appendRow_(SHEETS.log, { ID: newId_(), SurauID: id, Tarikh: today, Jenis: 'Status', Teks: text, Oleh: f.Oleh || '' });
  });
  return true;
}

/**
 * Log biasa. Jenis 'Follow-up' juga memajukan kitaran: fasa seterusnya dan tarikhnya dikira
 * (planNext_), kecuali pengguna memilih tarikh lain (f.FollowUp).
 */
function addLog(id, f) {
  requireFields_(f, ['Teks']);
  var today = today_();
  withLock_(function () {
    appendRow_(SHEETS.log, { ID: newId_(), SurauID: id, Tarikh: today, Jenis: f.Jenis || 'Log', Teks: f.Teks, Oleh: f.Oleh || '' });
    var patch = { KemasKiniTerakhir: today };
    if (f.Jenis === 'Follow-up') {
      var rec = findRow_(SHEETS.surau, id);
      var ap = rec.TarikhApproach instanceof Date ? rec.TarikhApproach : today;
      if (!(rec.TarikhApproach instanceof Date)) patch.TarikhApproach = today;
      var done = rec.Fasa === '' ? (rec.Status === 'Belum hubungi' ? 0 : 1) : Number(rec.Fasa);
      var plan = planNext_(ap, Math.min(done, CYCLE_DONE - 1), today);
      patch.Fasa = plan.Fasa; patch.FollowUp = plan.FollowUp; patch.Tindakan = plan.Tindakan;
    }
    if (f.FollowUp) patch.FollowUp = toDate_(f.FollowUp);
    if (f.Tindakan) patch.Tindakan = f.Tindakan;
    if (f.Status && STATUS.indexOf(f.Status) >= 0) patch.Status = f.Status;
    updateRow_(SHEETS.surau, id, patch);
  });
  return true;
}

// ---------- Utiliti jadual ----------

function readTable_(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues();
  var head = v.shift();
  return v.filter(function (r) { return r[0] !== ''; }).map(function (r) {
    var o = {};
    head.forEach(function (h, i) { o[h] = r[i] instanceof Date ? iso_(r[i]) : r[i]; });
    return o;
  });
}

/** { NamaLajur: nombor lajur (1-based) } */
function headIndex_(sh) {
  var o = {};
  sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].forEach(function (h, i) { o[h] = i + 1; });
  return o;
}

/** Tulis banyak rekod sekali gus, ikut susunan tajuk sebenar dalam tab. */
function appendObjects_(name, list) {
  if (!list.length) return;
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var rows = list.map(function (o) { return head.map(function (h) { return h in o ? o[h] : ''; }); });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, head.length).setValues(rows);
}

function findRow_(name, id) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  var v = sh.getDataRange().getValues(), head = v[0];
  for (var r = 1; r < v.length; r++) {
    if (String(v[r][0]) === String(id)) { var o = {}; head.forEach(function (h, i) { o[h] = v[r][i]; }); return o; }
  }
  throw new Error('Rekod tidak dijumpai: ' + id);
}

function appendRow_(name, obj) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.appendRow(head.map(function (h) { return h in obj ? obj[h] : ''; }));
}

function updateRow_(name, id, patch) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  var v = sh.getDataRange().getValues();
  var head = v[0];
  for (var r = 1; r < v.length; r++) {
    if (String(v[r][0]) === String(id)) {
      Object.keys(patch).forEach(function (k) {
        var c = head.indexOf(k);
        if (c >= 0) sh.getRange(r + 1, c + 1).setValue(patch[k]);
      });
      return;
    }
  }
  throw new Error('Rekod tidak dijumpai: ' + id);
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { fn(); } finally { lock.releaseLock(); }
}

function requireFields_(f, keys) {
  keys.forEach(function (k) {
    if (f[k] === undefined || f[k] === null || String(f[k]).trim() === '') throw new Error('Medan wajib kosong: ' + k);
  });
}

function toDate_(s) {
  var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : s;
}

/** Tab yang disediakan sebelum status Selesai wujud: kemas kini senarai pilihan lajur Status. */
function ensureStatusRule_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(SHEETS.surau), col = headIndex_(sh);
  var rule = sh.getRange(2, col.Status).getDataValidation();
  var list = rule && rule.getCriteriaValues()[0];
  if (list && list.indexOf('Selesai') >= 0) return;
  sh.getRange(2, col.Status, Math.max(sh.getMaxRows() - 1, 1)).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUS, true).setAllowInvalid(false).build());
}

function today_() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

function addDays_(d, n) {
  var x = new Date(d); x.setDate(x.getDate() + n); return x;
}

function iso_(d) {
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}
