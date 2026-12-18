/* Logik khusus surau (fasa follow-up, template WhatsApp, padanan status lama). Pelayar: window.SURAU; Node: module.exports. */
var SURAU = (function () {
  var PHASE_DAYS = [0, 3, 7, 14, 30];
  var PHASE_LABEL = ['Hubungan pertama', 'Hari ke-3', 'Hari ke-7', 'Hari ke-14', 'Hari ke-30'];
  var PROGRAMS = ['Suloh Percuma', 'Suloh Lanjutan', 'Projek 585'];
  var DAYS_BY_PROGRAM = { 'Suloh Percuma': PHASE_DAYS, 'Suloh Lanjutan': PHASE_DAYS, 'Projek 585': [0, 7, 14, 21, 30] };
  /** Program yang dikenali; null / tak dikenali → Suloh Percuma. */
  function progKey(program) { return PROGRAMS.indexOf(program) >= 0 ? program : PROGRAMS[0]; }
  function phaseDays(program) { return DAYS_BY_PROGRAM[progKey(program)].slice(); }
  function phaseLabel(program) { return phaseDays(program).map(function (d, i) { return i === 0 ? 'Hubungan pertama' : 'Hari ke-' + d; }); }

  var DEFAULT_TEMPLATES = [
    'Assalamualaikum {PIC}.\n\n' +
    'Saya {Pemilik} dari program SuLOh (Surah Lazim Ohsem). Kami ingin menawarkan bengkel santai untuk jemaah {Nama} ' +
    'memperbaiki bacaan surah-surah lazim yang dibaca dalam solat.\n\n' +
    'Kertas kerja ringkas: {LinkKK}\n\n' +
    'Boleh saya tahu siapa wakil AJK yang sesuai untuk saya berbincang? Terima kasih.',
    'Assalamualaikum {PIC}, semoga sihat.\n\n' +
    'Sekadar susulan mesej saya beberapa hari lepas tentang program SuLOh di {Nama}. ' +
    'Ini kertas kerja ringkas untuk dibincangkan bersama AJK: {LinkKK}\n\n' +
    'Jika ada soalan tentang format atau aturcara, saya sedia membantu.',
    'Assalamualaikum {PIC}.\n\n' +
    'Alhamdulillah, SuLOh telah diadakan di beberapa tempat, antaranya Masjid Damansara Perdana, ' +
    'Masjid Al-Falah Taman Tun Teja, Masjid Tengku Ampuan Jamaah, Masjid Jamek Jamaiyah, Masjid Pintal Tali, ' +
    'Masjid Ar Raudhah Taman Rasa Sayang, Masjid Raja Bendahara Tengku Badar Shah dan Pondok Unais. ' +
    'Jemaah di sana telah berkongsi testimoni mereka selepas program.\n' +
    'Video testimoni: {LinkVideo}\n\n' +
    'Bacaan surah lazim yang betul memberi kesan terus kepada solat harian jemaah. ' +
    'Apakah slot yang biasanya sesuai di {Nama}? Selepas Maghrib atau hujung minggu?',
    'Assalamualaikum {PIC}.\n\n' +
    'Alhamdulillah, setakat ini {JumlahConfirm} surau dan masjid telah bersetuju menganjurkan SuLOh bersama kami.\n' +
    'Poster program: {LinkPoster}\n\n' +
    'Jika AJK {Nama} berminat, saya boleh cadangkan beberapa tarikh untuk dipilih.',
    'Assalamualaikum {PIC}.\n\n' +
    'Kami faham jadual surau sentiasa padat. Jika masa belum sesuai sekarang, tidak mengapa. ' +
    'Boleh saya hubungi semula dalam beberapa bulan lagi?\n\n' +
    'Semoga Allah permudahkan urusan {Nama}. Terima kasih atas masa {PIC}.'
  ];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function parse(iso) { var p = String(iso).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(iso, n) { var d = parse(iso); d.setDate(d.getDate() + n); return fmt(d); }

  function planNext(approachIso, fasa, todayIso, program) {
    var approach = approachIso || todayIso, DAYS = phaseDays(program), LABEL = phaseLabel(program);
    var k = fasa + 1;
    if (k >= 5) return { fasa: 5, next_followup: addDays(todayIso, 30), next_action: 'Kitaran tamat: tentukan Potensi / Reject' };
    var due = addDays(approach, DAYS[k]);
    var min = addDays(todayIso, DAYS[k] - DAYS[k - 1]);
    return { fasa: k, next_followup: due > min ? due : min, next_action: 'Follow-up ' + LABEL[k] };
  }

  function normPhone(s) {
    var d = String(s).replace(/\D/g, '');
    if (!d) return '';
    if (d.charAt(0) === '0') d = '6' + d;
    else if (d.charAt(0) === '1' && (d.length === 9 || d.length === 10)) d = '60' + d;
    return /^601\d{7,9}$/.test(d) ? d : '';
  }

  function waUrl(phone) {
    if (phone === null || phone === undefined) return '';
    var parts = String(phone).split(/[\n\r\/,;]+/);
    for (var i = 0; i < parts.length; i++) {
      var n = normPhone(parts[i]);
      if (n) return 'https://api.whatsapp.com/send?phone=' + n;
    }
    return '';
  }

  var TAGS = { PIC: 'pic', Pemilik: 'pemilik', Nama: 'nama', Kawasan: 'kawasan', JumlahConfirm: 'jumlah_confirm',
    LinkKK: 'link_kk', LinkVideo: 'link_video', LinkVideo2: 'link_video2', LinkPoster: 'link_poster' };
  var LINK_TAGS = ['LinkKK', 'LinkVideo', 'LinkVideo2', 'LinkPoster'];

  function waText(template, ctx) {
    ctx = ctx || {};
    function val(tag) { var v = ctx[TAGS[tag]]; return v === null || v === undefined ? '' : String(v).trim(); }
    var lines = String(template).split('\n').filter(function (line) {
      return !LINK_TAGS.some(function (t) { return line.indexOf('{' + t + '}') >= 0 && !val(t); });
    });
    var out = lines.join('\n').replace(/\{(\w+)\}/g, function (m, tag) { return TAGS.hasOwnProperty(tag) ? val(tag) : m; });
    return out.replace(/[ \t]{2,}/g, ' ').replace(/ +\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /** Pecah template kepada bubble WhatsApp: baris yang hanya ada --- (atau lebih) jadi pemisah. Bubble kosong dibuang. */
  function waBubbles(template, ctx) {
    return String(template || '').split(/\n[ \t]*-{3,}[ \t]*(?=\n|$)|^[ \t]*-{3,}[ \t]*\n/).map(function (part) { return waText(part, ctx); })
      .filter(function (s) { return s !== ''; });
  }

  /** Seragamkan kawasan: guna ejaan sedia ada jika sama (abaikan huruf besar / ruang), jika tidak Huruf Awal Besar. Kosong → Lain-Lain. */
  function normKawasan(v, existing) {
    var s = String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
    if (!s) return 'Lain-Lain';
    var key = s.toLowerCase(), list = existing || [];
    for (var i = 0; i < list.length; i++) if (String(list[i]).replace(/\s+/g, ' ').trim().toLowerCase() === key) return String(list[i]).trim();
    return key.replace(/(^|[\s\-\/(])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }

  function mapStatus(old) {
    var B = 'Kenalan baru', S = 'Sederhana';
    switch (old) {
      case 'Kena call': return { status: B, priority: S, next_action: 'Call PIC' };
      case 'Positif': return { status: 'Potensi', priority: S };
      case 'KIV': return { status: 'Potensi', priority: 'Hold' };
      case 'Confirm': return { status: 'Confirm', priority: S };
      case 'Selesai': return { status: 'Selesai', priority: S };
      case 'Ditolak': return { status: 'Reject', priority: S };
      case 'Nombor invalid': return { status: 'Reject', priority: S, reject_reason: 'Nombor invalid' };
      default: return { status: B, priority: S };
    }
  }

  return { PHASE_DAYS: PHASE_DAYS, PHASE_LABEL: PHASE_LABEL, PROGRAMS: PROGRAMS, progKey: progKey, phaseDays: phaseDays, phaseLabel: phaseLabel, DEFAULT_TEMPLATES: DEFAULT_TEMPLATES,
    planNext: planNext, waUrl: waUrl, waText: waText, waBubbles: waBubbles, normKawasan: normKawasan, mapStatus: mapStatus };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SURAU; else window.SURAU = SURAU;
