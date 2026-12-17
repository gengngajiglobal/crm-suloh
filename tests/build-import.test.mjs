import test from 'node:test';
import assert from 'node:assert/strict';
import { buildImportSql, parseDate, prmStatusText, archiveReasonFrom } from '../tools/build-import.mjs';

const OWNER = '11111111-2222-3333-4444-555555555555';
const H = ['ID','Nama','Kawasan','Pemilik','Status','StatusAsal','PIC','NoTel','TarikhApproach','KemasKiniTerakhir','FollowUp','Fasa','Tindakan','KK','SebabTolak','TarikhProgram','Catatan','Sumber','Dibuang'];
const mk = o => Object.assign(Object.fromEntries(H.map(k => [k, ''])), o);
const surau = [
  mk({ ID: 'aaa1', Nama: "Surau Al-Ikhlas", Kawasan: 'Kajang', Pemilik: 'Zul', Status: 'Nombor invalid', PIC: 'Ust Ali', NoTel: '012-345 6789', TarikhApproach: '02/07/2026', KemasKiniTerakhir: '04/11/2026', Fasa: '2' }),
  mk({ ID: 'bbb2', Nama: 'Masjid Baru', Pemilik: 'Firdaus', Status: 'KIV', Dibuang: '05/11/2026' }),
];
const log = [
  { ID: 'l1', SurauID: 'aaa1', Tarikh: '19/10/2026', Jenis: 'Status', Teks: 'Status → Nombor invalid', Oleh: 'Firdaus' },
  { ID: 'l2', SurauID: 'bbb2', Tarikh: '20/10/2026', Jenis: 'Log', Teks: "dia kata 'esok' ok", Oleh: '' },
  { ID: 'l3', SurauID: 'zzz9', Tarikh: '20/10/2026', Jenis: 'Log', Teks: 'orphan', Oleh: 'Zul' },
  { ID: 'l4', SurauID: 'bbb2', Tarikh: '01/11/2026', Jenis: 'Log', Teks: 'Dibuang dari senarai: Tiada respon langsung', Oleh: 'Zul' },
  { ID: 'l5', SurauID: 'bbb2', Tarikh: '05/11/2026', Jenis: 'Log', Teks: 'Dibuang dari senarai: Lain-lain\nmelaka', Oleh: 'Zul' },
  { ID: 'l6', SurauID: 'bbb2', Tarikh: '10/09/2026', Jenis: 'Status', Teks: 'Status → KIV\nmenunggu surat', Oleh: '' },
];
const count = (s, re) => (s.match(re) || []).length;

test('buildImportSql content', () => {
  const chunks = buildImportSql(surau, log, OWNER);
  assert.ok(Array.isArray(chunks));
  const sql = chunks.join('\n');
  assert.equal(count(sql, /insert into public\.orgs/g), 2);
  assert.equal(count(sql, /insert into public\.projects/g), 2);
  assert.equal(count(sql, /insert into public\.contacts/g), 1);
  assert.equal(count(sql, /insert into public\.interactions/g), 5);
  assert.match(sql, /'Reject'/); assert.match(sql, /'Nombor invalid'/);
  assert.match(sql, /'Berminat'/); assert.match(sql, /'Hold'/);
  assert.match(sql, /2026-11-05/);
  assert.match(sql, /dia kata ''esok'' ok/);
  assert.match(sql, /\[Firdaus\] Status → Reject \(lama: Nombor invalid\)/);
  assert.match(sql, /'Status → Berminat \(lama: KIV\nmenunggu surat\)'/);
  assert.ok(sql.includes(OWNER));
  assert.ok(count(sql, /not exists/g) >= 7);
  for (const c of chunks) { assert.ok(c.startsWith('begin;')); assert.ok(c.trimEnd().endsWith('commit;')); }
});

test('skipped logs reported', () => {
  const r = buildImportSql(surau, log, OWNER);
  assert.equal(r.skippedLogs, 1);
});

test('parseDate', () => {
  assert.equal(parseDate('2/7/2026'), '2026-07-02');
  assert.equal(parseDate('04/11/2026 17:09:52'), '2026-11-04');
  assert.equal(parseDate('2026-11-04'), '2026-11-04');
  assert.equal(parseDate('abc'), null);
  assert.equal(parseDate(''), null);
});

test('splits into multiple chunks under cap', () => {
  const rows = [];
  for (let i = 0; i < 300; i++) rows.push(mk({ ID: 'id' + i, Nama: 'Surau ' + i, Status: 'Positif', PIC: 'P', NoTel: '011' + i }));
  const chunks = buildImportSql(rows, [], OWNER, 20000);
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(c.length < 25000);
});

test('prmStatusText rewrites old status logs into PRM form', () => {
  assert.equal(prmStatusText('Status → Ditolak (Tidak berminat)'), 'Status → Reject (lama: Ditolak (Tidak berminat))');
  assert.equal(prmStatusText('Status → Nombor invalid\nsalah nombor'), 'Status → Reject (lama: Nombor invalid\nsalah nombor)');
  assert.equal(prmStatusText('Status → Positif'), 'Status → Berminat (lama: Positif)');
  assert.equal(prmStatusText('Status → Confirm · program 2026-12-03'), 'Status → Confirm (lama: Confirm · program 2026-12-03)');
  assert.equal(prmStatusText('Status → Selesai · program sudah berjalan'), 'Status → Selesai (lama: Selesai · program sudah berjalan)');
  assert.equal(prmStatusText('Status → Follow-up\nblutick'), 'Status → Kenalan baru (lama: Follow-up\nblutick)');
  assert.equal(prmStatusText('Ditambah (Belum hubungi)'), null);
  assert.equal(prmStatusText('Status → Entah apa'), null);
  // rejectDate()/lockDate() di v15-dash.js mesti jumpa teks ini (dengan awalan [Oleh])
  assert.match('[Zul] ' + prmStatusText('Status → Ditolak'), /Status → Reject/);
  assert.match('[Zul] ' + prmStatusText('Status → Confirm · program 2026-12-03'), /Status → Confirm/);
});

test('unparseable status logs kept as is; rewrite count reported', () => {
  const r = buildImportSql(surau, log.concat([{ SurauID: 'aaa1', Tarikh: '21/10/2026', Jenis: 'Status', Teks: 'Ditambah (Belum hubungi)', Oleh: '' }]), OWNER);
  assert.equal(r.statusRewritten, 2);
  assert.match(r.join('\n'), /'Ditambah \(Belum hubungi\)'/);
});

test('created_at = approach date, else earliest log date', () => {
  const sql = buildImportSql(surau, log, OWNER).join('\n');
  const org = l => sql.split('\n').find(x => x.startsWith('insert into public.orgs') && x.includes("legacy_id = '" + l + "')"));
  assert.match(org('aaa1'), /archive_reason, created_at\) select .*'2026-07-02T00:00:00\+08:00'::timestamptz where/);
  assert.match(org('bbb2'), /'2026-09-10T00:00:00\+08:00'::timestamptz where/); // tiada TarikhApproach → log terawal
  const prj = sql.split('\n').find(x => x.startsWith('insert into public.projects') && x.includes("legacy_id = 'aaa1' and"));
  assert.match(prj, /'Zul', '2026-07-02T00:00:00\+08:00'::timestamptz from/);
});

test('last chunk restores last_activity after the interactions trigger', () => {
  const chunks = buildImportSql(surau, log, OWNER);
  const last = chunks[chunks.length - 1];
  assert.equal(count(last, /update public\.projects set last_activity/g), 2);
  assert.equal(count(last, /insert into/g), 0);
  assert.ok(last.startsWith('begin;') && last.trimEnd().endsWith('commit;'));
  assert.match(last, /set last_activity = coalesce\(greatest\('2026-11-04T00:00:00\+08:00'::timestamptz, \(select max\(i\.happened_at\) from public\.interactions i where i\.project_id = projects\.id\)\), '2026-11-04T00:00:00\+08:00'::timestamptz\) where legacy_id = 'aaa1';/);
  assert.match(last, /greatest\(null::timestamptz, .*\), '2026-09-10T00:00:00\+08:00'::timestamptz\) where legacy_id = 'bbb2';/);
  const interIdx = chunks.findIndex(c => c.includes('insert into public.interactions'));
  assert.ok(interIdx < chunks.length - 1);
});

test('archive_reason from latest "Dibuang dari senarai" log', () => {
  assert.equal(archiveReasonFrom('Dibuang dari senarai: Lain-lain\nmelaka. jauh'), 'Lain-lain — melaka. jauh');
  assert.equal(archiveReasonFrom('Dibuang dari senarai: Tiada respon langsung'), 'Tiada respon langsung');
  const sql = buildImportSql(surau, log, OWNER).join('\n');
  assert.match(sql, /'2026-11-05'::date, 'Lain-lain — melaka', /);
  const a = sql.split('\n').find(x => x.startsWith('insert into public.orgs') && x.includes("legacy_id = 'aaa1')"));
  assert.match(a, /, null, null, '2026-07-02/); // tidak dibuang → archived_at & archive_reason null
});

test('next_action lama KIV / Ditolak dipetakan', () => {
  const sql = buildImportSql([mk({ ID: 'ccc3', Nama: 'S', Status: 'Kena call', Tindakan: 'x' }), mk({ ID: 'ddd4', Nama: 'T', Status: 'Positif', Tindakan: 'Kitaran tamat: tentukan KIV / Ditolak' })], [], OWNER).join('\n');
  assert.match(sql, /'Kitaran tamat: tentukan Berminat \/ Reject'/);
  assert.doesNotMatch(sql, /KIV \/ Ditolak/);
});
