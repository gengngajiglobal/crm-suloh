import test from 'node:test';
import assert from 'node:assert/strict';
import { buildImportSql, parseDate } from '../tools/build-import.mjs';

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
];
const count = (s, re) => (s.match(re) || []).length;

test('buildImportSql content', () => {
  const chunks = buildImportSql(surau, log, OWNER);
  assert.ok(Array.isArray(chunks));
  const sql = chunks.join('\n');
  assert.equal(count(sql, /insert into public\.orgs/g), 2);
  assert.equal(count(sql, /insert into public\.projects/g), 2);
  assert.equal(count(sql, /insert into public\.contacts/g), 1);
  assert.equal(count(sql, /insert into public\.interactions/g), 2);
  assert.match(sql, /'Reject'/); assert.match(sql, /'Nombor invalid'/);
  assert.match(sql, /'Berminat'/); assert.match(sql, /'Hold'/);
  assert.match(sql, /2026-11-05/);
  assert.match(sql, /dia kata ''esok'' ok/);
  assert.match(sql, /\[Firdaus\] Status/);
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
