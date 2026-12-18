/* Klien Supabase palsu (in-memory) untuk ujian UI. Tiada rangkaian. Stor: window.__MOCK */
(function () {
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function day(n) { var d = new Date(); d.setDate(d.getDate() + n); return iso(d); }
  function ts(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString(); }
  var seq = 0;
  function uid() { seq += 1; return '00000000-0000-4000-8000-' + String(100000000000 + seq).slice(1); }
  var OWNER = 'u1';

  var S = {
    orgs: [
      { id: 'org-a', owner_id: OWNER, name: 'Surau Aktif Zul', category: 'Petaling', relationship: 'Baru', address: 'Taman Aman', notes: null, archived_at: null, archive_reason: null, created_at: ts(-20) },
      { id: 'org-b', owner_id: OWNER, name: 'Masjid Dibuang', category: 'Klang', relationship: 'Baru', address: null, notes: null, archived_at: day(-2), archive_reason: 'Tiada respon langsung', created_at: ts(-30) },
      { id: 'org-c', owner_id: OWNER, name: 'Surau Firdaus', category: 'Gombak', relationship: 'Baru', address: null, notes: null, archived_at: null, archive_reason: null, created_at: ts(-25) }
    ],
    contacts: [
      { id: 'c-a', owner_id: OWNER, org_id: 'org-a', full_name: 'Ust Ahmad', role: 'Imam', phone: '012-345 6789', email: null, tags: [], created_at: ts(-20) },
      { id: 'c-b', owner_id: OWNER, org_id: 'org-b', full_name: 'Tn Haji Bakar', role: 'Pengerusi', phone: '013-111 2222', email: null, tags: [], created_at: ts(-30) },
      { id: 'c-c', owner_id: OWNER, org_id: 'org-c', full_name: 'En Chik', role: 'Setiausaha', phone: '019-876 5432', email: null, tags: [], created_at: ts(-25) }
    ],
    projects: [
      { id: 'p-a', owner_id: OWNER, org_id: 'org-a', title: 'SuLOh 2026', program: 'Suloh Percuma', status: 'Kenalan baru', priority: 'Sederhana', fasa: 2, pic_dalaman: 'Zul', next_followup: day(-3), next_action: 'Follow-up Hari ke-7', program_date: null, value_rm: null, reject_reason: null, last_activity: ts(-8), created_at: ts(-10), updated_at: ts(-8) },
      { id: 'p-b', owner_id: OWNER, org_id: 'org-b', title: 'SuLOh 2026', program: 'Suloh Percuma', status: 'Potensi', priority: 'Segera', fasa: 1, pic_dalaman: 'Zul', next_followup: day(-5), next_action: 'Follow-up Hari ke-3', program_date: null, value_rm: null, reject_reason: null, last_activity: ts(-9), created_at: ts(-30), updated_at: ts(-9) },
      { id: 'p-c', owner_id: OWNER, org_id: 'org-c', title: 'SuLOh 2026', program: 'Suloh Percuma', status: 'Reject', priority: 'Sederhana', fasa: 4, pic_dalaman: 'Firdaus', next_followup: null, next_action: null, program_date: null, value_rm: null, reject_reason: 'Tidak berminat', last_activity: ts(-4), created_at: ts(-25), updated_at: ts(-4) }
    ],
    meetings: [
      { id: 'm-b', owner_id: OWNER, org_id: 'org-b', project_id: 'p-b', title: 'Meeting Masjid Dibuang', meeting_at: ts(0), location: null, summary: null, decisions: null, raw_note: null, created_at: ts(-3) }
    ],
    meeting_contacts: [],
    documents: [],
    tasks: [
      { id: 't-b', owner_id: OWNER, project_id: 'p-b', meeting_id: null, description: 'Tugasan Masjid Dibuang', assignee: 'Saya', status: 'Belum', priority: 'Sederhana', due_date: day(-1), due_time: null, done_at: null, created_at: ts(-6) }
    ],
    interactions: [
      { id: 'i-a', owner_id: OWNER, org_id: 'org-a', project_id: 'p-a', contact_id: 'c-a', channel: 'WhatsApp', summary: 'Hubungan pertama', happened_at: ts(-8), next_followup: null, created_at: ts(-8) },
      { id: 'i-b', owner_id: OWNER, org_id: 'org-b', project_id: 'p-b', contact_id: 'c-b', channel: 'Call', summary: 'Log Masjid Dibuang', happened_at: ts(-9), next_followup: null, created_at: ts(-9) }
    ],
    inbox: [
      { id: 'x-1', owner_id: OWNER, body: 'jumpa imam surau aktif', status: 'Belum disusun', meeting_id: null, processed_at: null, created_at: ts(-1) }
    ],
    templates: [],
    wa_templates: [],
    app_settings: []
  };

  var DEFAULTS = {
    orgs: function () { return { category: 'Lain-Lain', relationship: 'Baru', archived_at: null, archive_reason: null, jenis: 'Surau / Masjid' }; },
    projects: function () { return { status: 'Kenalan baru', priority: 'Sederhana', program: 'Suloh Percuma', fasa: 0, pic_dalaman: null, last_activity: new Date().toISOString(), updated_at: new Date().toISOString() }; },
    tasks: function () { return { status: 'Belum', priority: 'Sederhana', assignee: 'Saya' }; },
    inbox: function () { return { status: 'Belum disusun' }; },
    wa_templates: function () { return { program: 'Suloh Percuma' }; },
    documents: function () { return { status: 'Draf', updated_at: new Date().toISOString() }; },
    interactions: function () { return { happened_at: new Date().toISOString() }; }
  };
  var NO_ID = { app_settings: 1, meeting_contacts: 0 };
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function fill(t, r) {
    var row = Object.assign({ owner_id: OWNER, created_at: new Date().toISOString() }, DEFAULTS[t] ? DEFAULTS[t]() : {}, r);
    if (!NO_ID[t] && !row.id) row.id = uid();
    return row;
  }
  var calls = [];

  function Q(t) { this.t = t; this.op = 'select'; this.f = []; this.rng = null; this.ret = false; }
  Q.prototype.select = function () { if (this.op === 'select') this.ret = true; else this.ret = true; return this; };
  Q.prototype.range = function (a, b) { this.rng = [a, b]; return this; };
  Q.prototype.order = function () { return this; };
  Q.prototype.limit = function () { return this; };
  Q.prototype.eq = function (c, v) { this.f.push([c, v]); return this; };
  Q.prototype.insert = function (rows) { this.op = 'insert'; this.rows = [].concat(rows); return this; };
  Q.prototype.update = function (patch) { this.op = 'update'; this.patch = patch; return this; };
  Q.prototype.delete = function () { this.op = 'delete'; return this; };
  Q.prototype.upsert = function (rows, o) { this.op = 'upsert'; this.rows = [].concat(rows); this.conflict = (o && o.onConflict) || 'id'; return this; };
  Q.prototype.match = function (r) { return this.f.every(function (x) { return String(r[x[0]]) === String(x[1]); }); };
  Q.prototype.exec = function () {
    var self = this, T = S[this.t];
    if (!T) return { data: null, error: { message: 'relation "' + this.t + '" does not exist' } };
    calls.push({ table: this.t, op: this.op, rows: this.rows ? clone(this.rows) : undefined, patch: this.patch ? clone(this.patch) : undefined, filters: clone(this.f) });
    if (this.op === 'select') { var L = T.filter(function (r) { return self.match(r); }); if (this.rng) L = L.slice(this.rng[0], this.rng[1] + 1); return { data: clone(L), error: null }; }
    if (this.op === 'insert') { var ins = this.rows.map(function (r) { return fill(self.t, r); }); ins.forEach(function (r) { T.push(r); }); return { data: clone(ins), error: null }; }
    if (this.op === 'update') { var up = T.filter(function (r) { return self.match(r); }); up.forEach(function (r) { Object.assign(r, clone(self.patch)); }); return { data: clone(up), error: null }; }
    if (this.op === 'delete') { for (var i = T.length - 1; i >= 0; i--) if (self.match(T[i])) T.splice(i, 1); return { data: null, error: null }; }
    if (this.op === 'upsert') {
      var keys = this.conflict.split(',').map(function (s) { return s.trim(); }), out = [];
      this.rows.forEach(function (r0) {
        var r = Object.assign({ owner_id: OWNER }, r0);
        var hit = T.filter(function (x) { return keys.every(function (k) { return String(x[k]) === String(r[k]); }); })[0];
        if (hit) { Object.assign(hit, clone(r)); out.push(hit); } else { var n = fill(self.t, r); T.push(n); out.push(n); }
      });
      return { data: clone(out), error: null };
    }
    return { data: null, error: { message: 'op tidak disokong' } };
  };
  Q.prototype.then = function (res, rej) { var self = this; return Promise.resolve().then(function () { return self.exec(); }).then(res, rej); };

  var session = { access_token: 'mock', user: { id: OWNER, email: 'ujian@suloh.test', user_metadata: { full_name: 'Ujian' } } };
  var client = {
    from: function (t) { return new Q(t); },
    auth: {
      getSession: function () { return Promise.resolve({ data: { session: session }, error: null }); },
      getUser: function () { return Promise.resolve({ data: { user: session.user }, error: null }); },
      onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },
      signOut: function () { return Promise.resolve({ error: null }); },
      signInWithPassword: function () { return Promise.resolve({ data: { session: session }, error: null }); },
      updateUser: function (u) { Object.assign(session.user.user_metadata, u.data || {}); return Promise.resolve({ data: { user: session.user }, error: null }); }
    },
    functions: { invoke: function () { return Promise.resolve({ data: null, error: { message: 'AI tiada dalam ujian' } }); } }
  };
  window.__MOCK = S;
  window.__MOCK_CALLS = calls;
  window.supabase = { createClient: function () { return client; } };
})();
