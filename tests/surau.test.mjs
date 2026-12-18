import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const S = require('../surau.js');

test('PHASE_DAYS & PHASE_LABEL', () => {
  assert.deepEqual(S.PHASE_DAYS, [0, 3, 7, 14, 30]);
  assert.equal(S.PHASE_LABEL[2], 'Hari ke-7');
});

test('planNext', () => {
  assert.deepEqual(S.planNext('2026-12-01', 1, '2026-12-05'), { fasa: 2, next_followup: '2026-12-09', next_action: 'Follow-up Hari ke-7' });
  const a = S.planNext(null, 0, '2026-12-17');
  assert.equal(a.fasa, 1); assert.equal(a.next_followup, '2026-12-20');
  assert.equal(S.planNext('2026-12-01', 1, '2026-12-02').next_followup, '2026-12-08');
  assert.deepEqual(S.planNext('2026-11-01', 4, '2026-12-17'), { fasa: 5, next_followup: '2027-01-16', next_action: 'Kitaran tamat: tentukan Potensi / Reject' });
});

test('waUrl', () => {
  assert.equal(S.waUrl('012-000 1003'), 'https://api.whatsapp.com/send?phone=60120001003');
  assert.equal(S.waUrl('03-8925 8694'), '');
  assert.equal(S.waUrl(''), '');
  assert.equal(S.waUrl(null), '');
  assert.equal(S.waUrl('+60 12-345 6789'), 'https://api.whatsapp.com/send?phone=60123456789');
  assert.equal(S.waUrl('9999'), '');
  assert.equal(S.waUrl('Ust Ali\n60123456789'), 'https://api.whatsapp.com/send?phone=60123456789');
  assert.equal(S.waUrl('012-345 6789 / 019-876 5432'), 'https://api.whatsapp.com/send?phone=60123456789');
  assert.equal(S.waUrl('12-345 6789'), 'https://api.whatsapp.com/send?phone=60123456789');
});

test('waText', () => {
  assert.equal(S.DEFAULT_TEMPLATES.length, 5);
  const ctx = { pic: 'Ust Ali', pemilik: '', nama: 'Surau A', kawasan: 'JB', jumlah_confirm: '12', link_kk: 'http://kk', link_video: '', link_poster: 'http://p' };
  assert.ok(S.waText(S.DEFAULT_TEMPLATES[0], ctx).includes('Saya dari program SuLOh'));
  const t2 = S.waText(S.DEFAULT_TEMPLATES[2], ctx);
  assert.ok(!t2.includes('{LinkVideo}'));
  assert.ok(!t2.includes('Video testimoni:'));
  assert.ok(!/\n{3,}/.test(t2));
  const t3 = S.waText(S.DEFAULT_TEMPLATES[3], ctx);
  assert.ok(t3.includes('12 surau') && t3.includes('http://p') && t3.includes('Surau A'));
  assert.ok(!/\{\w+\}/.test(S.waText(S.DEFAULT_TEMPLATES[1], ctx)));
});

test('mapStatus', () => {
  const m = S.mapStatus;
  assert.deepEqual(m('Belum hubungi'), { status: 'Kenalan baru', priority: 'Sederhana' });
  assert.deepEqual(m('Kena call'), { status: 'Kenalan baru', priority: 'Sederhana', next_action: 'Call PIC' });
  assert.deepEqual(m('Tunggu balasan'), { status: 'Kenalan baru', priority: 'Sederhana' });
  assert.deepEqual(m('Follow-up'), { status: 'Kenalan baru', priority: 'Sederhana' });
  assert.deepEqual(m('Positif'), { status: 'Potensi', priority: 'Sederhana' });
  assert.deepEqual(m('KIV'), { status: 'Potensi', priority: 'Hold' });
  assert.deepEqual(m('Confirm'), { status: 'Confirm', priority: 'Sederhana' });
  assert.deepEqual(m('Selesai'), { status: 'Selesai', priority: 'Sederhana' });
  assert.deepEqual(m('Ditolak'), { status: 'Reject', priority: 'Sederhana' });
  assert.deepEqual(m('Nombor invalid'), { status: 'Reject', priority: 'Sederhana', reject_reason: 'Nombor invalid' });
  assert.deepEqual(m('???'), { status: 'Kenalan baru', priority: 'Sederhana' });
  assert.deepEqual(m(''), { status: 'Kenalan baru', priority: 'Sederhana' });
});

test('waBubbles', () => {
  const ctx = { pic: 'Ust Ali', pemilik: 'Zul', nama: 'Surau X' };
  assert.deepEqual(S.waBubbles('Salam {PIC}.\n---\nSaya {Pemilik}.\n  ---  \nTerima kasih', ctx), ['Salam Ust Ali.', 'Saya Zul.', 'Terima kasih']);
  // tiada pemisah: satu bubble, sama dengan waText
  assert.deepEqual(S.waBubbles(S.DEFAULT_TEMPLATES[0], ctx), [S.waText(S.DEFAULT_TEMPLATES[0], ctx)]);
  // bubble kosong (cth. hanya baris pautan kosong) dibuang
  assert.deepEqual(S.waBubbles('A\n---\nKertas kerja: {LinkKK}\n---\nB', ctx), ['A', 'B']);
  // '--' atau teks dengan --- di tengah bukan pemisah
  assert.deepEqual(S.waBubbles('A -- B\nC --- D', ctx), ['A -- B\nC --- D']);
  assert.deepEqual(S.waBubbles('', ctx), []);
});

test('normKawasan', () => {
  const ada = ['Gombak', 'Kuala Lumpur', 'Lain-Lain', 'Seremban'];
  assert.equal(S.normKawasan('GOMBAK', ada), 'Gombak');
  assert.equal(S.normKawasan('  kuala   lumpur ', ada), 'Kuala Lumpur');
  assert.equal(S.normKawasan('HULU LANGAT', ada), 'Hulu Langat');
  assert.equal(S.normKawasan('batang kali', ada), 'Batang Kali');
  assert.equal(S.normKawasan('', ada), 'Lain-Lain');
  assert.equal(S.normKawasan(null, ada), 'Lain-Lain');
  assert.equal(S.normKawasan('lain-lain', []), 'Lain-Lain');
});

test('emoji kekal dalam pautan WhatsApp', () => {
  const t = 'Terima kasih 😊🙏';
  const href = S.waUrl('012-345 6789') + '&text=' + encodeURIComponent(t);
  assert.ok(href.startsWith('https://api.whatsapp.com/send?phone=60123456789&text='));
  assert.equal(decodeURIComponent(new URL(href).searchParams.get('text')), t);
});

test('jadual ikut program', () => {
  assert.deepEqual(S.phaseDays('Projek 585'), [0, 7, 14, 21, 30]);
  assert.deepEqual(S.phaseDays('Suloh Lanjutan'), [0, 3, 7, 14, 30]);
  assert.deepEqual(S.phaseDays(null), [0, 3, 7, 14, 30]);
  assert.equal(S.phaseLabel('Projek 585')[3], 'Hari ke-21');
  assert.equal(S.phaseLabel('Projek 585')[0], 'Hubungan pertama');
  assert.equal(S.progKey('xyz'), 'Suloh Percuma');
  assert.deepEqual(S.planNext('2026-12-01', 0, '2026-12-01', 'Projek 585'), { fasa: 1, next_followup: '2026-12-08', next_action: 'Follow-up Hari ke-7' });
  // tukar program di tengah kitaran: fasa kekal, tarikh ikut jadual baharu
  assert.deepEqual(S.planNext('2026-12-01', 2, '2026-12-15', 'Projek 585'), { fasa: 3, next_followup: '2026-12-22', next_action: 'Follow-up Hari ke-21' });
  assert.equal(S.waText('Video: {LinkVideo2}\nOk', {}), 'Ok');
  assert.equal(S.waText('Video: {LinkVideo2}', { link_video2: 'https://v/2' }), 'Video: https://v/2');
});
