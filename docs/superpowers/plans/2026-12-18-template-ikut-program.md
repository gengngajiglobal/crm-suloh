# Template WhatsApp ikut program — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tiga set template WhatsApp dan jadual fasa ikut program projek; pautan media jadi Video testimoni 1 dan 2.

**Architecture:** Jadual fasa per program dalam `surau.js` (fungsi tulen, diuji dengan node:test). `wa_templates` dapat lajur `program`; UI Tetapan dapat tab program. Migration dua langkah supaya kod lama terus jalan sehingga PR di-merge.

**Tech Stack:** HTML/JS statik (ES5), supabase-js, Postgres 17, node:test + Playwright (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-18-template-ikut-program-design.md`

## Global Constraints
- Program: `'Suloh Percuma'`, `'Suloh Lanjutan'`, `'Projek 585'`. Program null/tak dikenali → `'Suloh Percuma'`.
- Jadual: Percuma & Lanjutan `[0, 3, 7, 14, 30]`; Projek 585 `[0, 7, 14, 21, 30]`.
- Label: `'Hubungan pertama'`, kemudian `'Hari ke-N'` ikut jadual.
- Tag baharu `{LinkVideo2}` ↔ `app_settings.link_video2`. Medan Kertas kerja dan Poster dibuang dari UI (lajur DB dikekalkan, nilai yang disimpan dikosongkan).
- Cache-buster `1.5.2-s8`.

## Review Focus
- Projek program null → guna template dan jadual Percuma (ujian unit `phaseDays(null)`, `waTemplate` UI).
- Program 585 belum ada baris template → guna template Percuma tersimpan, jika tiada → DEFAULT_TEMPLATES (ujian UI).
- Simpan tab Lanjutan tidak menimpa template Percuma (ujian UI: upsert ikut program).
- Template lama ada `{LinkKK}` / `{LinkPoster}` → baris dibuang (ujian unit sedia ada waText kekal lulus).
- Tukar program di tengah kitaran → fasa kekal, tarikh seterusnya ikut jadual baharu (ujian unit planNext dengan program 585).

---

### Task 1: Jadual fasa dan tag ikut program (`surau.js`)

**Files:** Modify `surau.js`; Test `tests/surau.test.mjs`

**Interfaces — Produces:**
- `SURAU.PROGRAMS = ['Suloh Percuma','Suloh Lanjutan','Projek 585']`
- `SURAU.progKey(program) -> string` (salah satu PROGRAMS)
- `SURAU.phaseDays(program) -> number[5]`, `SURAU.phaseLabel(program) -> string[5]`
- `SURAU.planNext(approachIso, fasa, todayIso, program?)` (program kosong = Percuma; keputusan lama tak berubah)
- `waText` kenal tag `LinkVideo2` (ctx key `link_video2`) sebagai tag pautan.

- [ ] Step 1: Ujian gagal:
```js
test('jadual ikut program', () => {
  assert.deepEqual(S.phaseDays('Projek 585'), [0, 7, 14, 21, 30]);
  assert.deepEqual(S.phaseDays('Suloh Lanjutan'), [0, 3, 7, 14, 30]);
  assert.deepEqual(S.phaseDays(null), [0, 3, 7, 14, 30]);
  assert.equal(S.phaseLabel('Projek 585')[3], 'Hari ke-21');
  assert.equal(S.progKey('xyz'), 'Suloh Percuma');
  assert.deepEqual(S.planNext('2026-12-01', 0, '2026-12-01', 'Projek 585'), { fasa: 1, next_followup: '2026-12-08', next_action: 'Follow-up Hari ke-7' });
  assert.equal(S.waText('Video: {LinkVideo2}\nOk', {}), 'Ok');
  assert.equal(S.waText('Video: {LinkVideo2}', { link_video2: 'https://v/2' }), 'Video: https://v/2');
});
```
- [ ] Step 2: `node --test tests/surau.test.mjs` → FAIL.
- [ ] Step 3: Laksana; `PHASE_DAYS`/`PHASE_LABEL` kekal sebagai jadual Percuma.
- [ ] Step 4: `npm test` → lulus.
- [ ] Step 5: Commit.

### Task 2: Migration langkah 1 (serasi kod lama)

**Files:** Create `supabase/migration-template-program.sql`; Modify `tests/mock-supabase.js` (wa_templates default `program: 'Suloh Percuma'`)

- [ ] Bahagian A (sebelum merge): `alter table wa_templates add column if not exists program text not null default 'Suloh Percuma' check (program in (...3...))`; `add constraint wa_templates_owner_program_fasa_key unique (owner_id, program, fasa)`; `alter table app_settings add column if not exists link_video2 text`.
- [ ] Bahagian B (selepas merge): `drop constraint if exists wa_templates_owner_id_fasa_key`.
- [ ] Jalankan Bahagian A pada Supabase; semak 5 baris sedia ada = 'Suloh Percuma'.

### Task 3: UI ikut program (`v15-surau.js`, `app.js` jika perlu)

**Files:** Modify `v15-surau.js`, `styles.css`, `index.html`; Test `tests/ui.mjs`

**Interfaces — Consumes:** Task 1.
- `waTemplate(fasa, program)`: baris (program, fasa) → baris (Percuma, fasa) → `DEFAULT_TEMPLATES[fasa]`.
- `waCtx` tambah `link_video2`; `waLinks()` pulangkan `{ link_video, link_video2 }`.
- Label fasa (`fasaText`, kotak follow-up, `followupPlan`) guna `phaseLabel(p.program)` / `planNext(..., p.program)`.
- Tetapan: tab `data-wapg` untuk tiga program (`S.waProg`), 5 textarea program terpilih, pratonton guna projek contoh program tu (fallback mana-mana surau), pautan media: Video testimoni, Video testimoni 2. Simpan upsert `onConflict: 'owner_id,program,fasa'` hanya untuk program terpilih; app_settings simpan `link_video`, `link_video2`, `link_kk: null`, `link_poster: null`.

- [ ] Step 1: Ujian UI (15): projek p-a ditukar ke 'Projek 585' → label fasa 1 "Hari ke-7"; template 585 tersimpan dipakai oleh butang WhatsApp; simpan tab Lanjutan tak ubah baris Percuma; tiada medan `link_kk`/`link_poster`; medan `link_video2` ada.
- [ ] Step 2: `node tests/ui.mjs` → GAGAL.
- [ ] Step 3: Laksana.
- [ ] Step 4: `npm test` → lulus; tangkapan skrin Tetapan.
- [ ] Step 5: Commit, PR. Selepas merge: Bahagian B migration.
