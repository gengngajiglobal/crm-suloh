# CRM Carian Surau versi PRM — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gantikan CRM Carian Surau (Apps Script) dengan fork Outreach PRM v1.5.2 yang guna Supabase "Suloh CRM", dengan ciri surau (fasa 3/7/14/30, template WhatsApp, Buang/Pulihkan, label PIC dalaman).

**Architecture:** Website statik (HTML/JS biasa, tiada build) di GitHub Pages `gengngajiglobal/crm-suloh`, bercakap terus dengan Supabase melalui `supabase-js` dan RLS. Logik khusus surau duduk dalam satu fail baharu `surau.js` (fungsi tulen, diuji dengan `node:test`) dan disambung ke skrin PRM dengan perubahan kecil. Import data dibuat sekali melalui SQL yang dijana daripada `DB_Surau`/`DB_Log`.

**Tech Stack:** HTML/CSS/JS ES5-gaya (ikut PRM), supabase-js 2.45.4 (CDN), Postgres 17 (Supabase), Node 20 `node:test`, Playwright (sedia ada) untuk smoke test.

**Spec:** `docs/superpowers/specs/2026-12-17-crm-surau-ikut-prm-design.md`

## Global Constraints

- Projek Supabase: `eficxyqavrmyjqhyqizc` ("Suloh CRM"), region eu-central-1. Jangan sentuh `uvshsmtwklurmkoobdwq`, `umbfgutbsgqtxoqykjyn`.
- Hanya publishable key dalam `config.js`. Tiada secret/service_role dalam repo.
- 6 status: `Kenalan baru, Berminat, Tunggu lulus, Confirm, Selesai, Reject`.
- Padanan status lama → baharu ikut jadual spec (Follow-up & Tunggu balasan & Kena call & Belum hubungi → Kenalan baru; Positif & KIV → Berminat; Nombor invalid & Ditolak → Reject).
- Fasa follow-up: `PHASE_DAYS = [0, 3, 7, 14, 30]`, dikira dari tarikh approach.
- Nama paparan: "CRM Carian Surau"; "Agensi" → "Surau / Masjid"; "Kategori" → "Kawasan".
- Satu akaun; RLS `owner_id = auth.uid()` kekal.
- "Susun dengan AI" disorok (tiada butang) sehingga `PRM_CONFIG.ai === true`.

## Review Focus

1. No. telefon pelik (`012-000 1003`, `60...`, dua nombor dalam satu sel, kosong) → butang WhatsApp tak keluar bila tiada nombor sah; tiada ralat. Ujian dalam Task 3 (`waUrl`).
2. Template dengan pautan media kosong (`{LinkVideo}` belum diisi) → baris itu dibuang daripada mesej, bukan dihantar dengan `{LinkVideo}` mentah. Ujian dalam Task 3.
3. Surau tanpa tarikh approach bila log follow-up → tarikh approach = hari ini, fasa seterusnya dikira dari hari ini. Ujian dalam Task 3 (`planNext`).
4. Rekod yang dibuang tidak muncul dalam dashboard/pipeline/tindakan lewat. Ujian smoke dalam Task 4.
5. Import dijalankan dua kali → tiada rekod berganda (semak `legacy_id`). Ujian dalam Task 5.

---

### Task 1: Fork PRM ke crm-suloh dan jenama SuLOh

**Files:**
- Create (salin dari `mrkhalaf92/outreach-prm@33b557a`): `index.html, app.js, v15-dash.js, v15-views.js, import.js, ai.js, styles.css, config.js, assets/*, supabase/*`
- Move: `Code.gs, Index.html, appsscript.json, PANDUAN.md` → `apps-script-lama/`
- Create: `assets/suloh-logo.png` (dari `suloh-logo.png` root), `tests/smoke.mjs`

- [ ] Salin fail, pindah fail lama dengan `git mv`.
- [ ] `config.js`: `url: 'https://eficxyqavrmyjqhyqizc.supabase.co'`, `anonKey`: publishable key dari `get_publishable_keys`.
- [ ] Ganti teks "Outreach PRM" → "CRM Carian Surau" (title, login, sidebar, export filename), sub-tajuk login → "SuLOh"; label `Agensi` → `Surau / Masjid`; `Kategori` → `Kawasan`.
- [ ] Logo SuLOh di login & sidebar; emblem GNG kekal sebagai favicon.
- [ ] `tests/smoke.mjs`: Playwright buka `index.html` melalui `python3 -m http.server`, jangka tajuk = "CRM Carian Surau", borang log masuk kelihatan, tiada ralat console selain rangkaian.
- [ ] Jalankan: `node tests/smoke.mjs` → `OK`.
- [ ] Commit.

### Task 2: Skema Supabase "Suloh CRM"

**Files:**
- Create: `supabase/migration-surau.sql`

**Interfaces:**
- Produces: kolum `projects.fasa smallint default 0`, `projects.pic_dalaman text`, `orgs.archived_at date`, `orgs.archive_reason text`; jadual `wa_templates(id, owner_id, fasa smallint unique per owner, body text)`, `app_settings(owner_id pk, link_kk text, link_video text, link_poster text)`; `orgs.category` tanpa check constraint, default `'Lain-Lain'`; `projects.program` default `'Suloh'`.

- [ ] Tulis `migration-surau.sql` (idempotent, RLS + grant ikut corak `schema.sql`).
- [ ] Apply `schema.sql`, `migration-v1.5.sql`, `migration-surau.sql` melalui `apply_migration` (3 migration bernama).
- [ ] Semak: `list_tables` ada 13 jadual public, semua `rls_enabled: true`; `get_advisors(security)` tiada amaran RLS.
- [ ] Commit.

### Task 3: Logik surau (`surau.js`)

**Files:**
- Create: `surau.js`, `tests/surau.test.mjs`

**Interfaces (global `window.SURAU`, juga `module.exports` untuk Node):**
- `PHASE_DAYS: number[]` = `[0,3,7,14,30]`
- `planNext(approachIso: string|null, fasa: number, todayIso: string) -> {fasa: number, next_followup: string|null, next_action: string}` — fasa naik satu (maks 4); tarikh = approach + PHASE_DAYS[fasa baharu]; jika tarikh itu sudah lepas, guna hari ini + 1; selepas fasa 4 → `next_followup` = hari ini + 30, `next_action` = 'Kitaran tamat: semak semula'.
- `waUrl(phone: string) -> string` — `''` jika tiada nombor mudah alih Malaysia sah (`/^601\d{7,9}$/` selepas normalisasi); ambil nombor pertama jika sel ada dua.
- `waText(template: string, ctx: {pic, nama, kawasan, link_kk, link_video, link_poster}) -> string` — ganti `{PIC} {Nama} {Kawasan} {LinkKK} {LinkVideo} {LinkPoster}`; buang baris yang tag pautannya kosong.
- `DEFAULT_TEMPLATES: string[5]` — salin teks fasa 0–4 dari `DEFAULT_TEMPLATES` dalam `apps-script-lama/Code.gs`.
- `mapStatus(old: string) -> {status, priority, reject_reason?, next_action?}` — ikut Global Constraints (KIV → priority 'Hold'; Kena call → next_action 'Call PIC'; Nombor invalid → reject_reason 'Nombor invalid').

- [ ] Tulis ujian: `planNext('2026-12-01', 1, '2026-12-05')` → `{fasa:2, next_followup:'2026-12-08'}`; `planNext(null, 0, '2026-12-17')` → fasa 1, `'2026-12-20'`; tarikh lepas → hari ini+1; selepas fasa 4. `waUrl('012-000 1003')` → `'https://wa.me/60120001003'`; `waUrl('03-8925 8694')` → `''`; `waUrl('')` → `''`; dua nombor dalam sel. `waText` dengan `link_video:''` buang baris `{LinkVideo}`. `mapStatus` untuk semua 10 status lama.
- [ ] `node --test tests/` → FAIL.
- [ ] Laksana `surau.js`.
- [ ] `node --test tests/` → PASS.
- [ ] Commit.

### Task 4: Sambung ciri surau ke skrin PRM

**Files:**
- Modify: `index.html` (muat `surau.js` sebelum `app.js`; sorok butang AI kecuali `PRM_CONFIG.ai`), `app.js` (`M.kategori` dibina dari data; `TABLES` tambah `wa_templates`, `app_settings`; penapis `pic_dalaman` dalam `vOrgs`/`vPipe`; `closed()`/senarai abaikan org dengan `archived_at`), `v15-views.js` (halaman projek: badge fasa + butang "WhatsApp fasa N"; `mLog` dengan saluran Follow-up panggil `SURAU.planNext`; halaman org: Buang/Pulihkan dengan sebab; `vSettings`: tab "Template WhatsApp" + 3 pautan media)
- Create: `tests/mock-supabase.js`, `tests/harness.html`, `tests/ui.mjs`

- [ ] `tests/mock-supabase.js`: `window.supabase.createClient` palsu (in-memory: `from().select().range()`, `insert().select()`, `update().eq().select()`, `delete().eq()`, `auth.getSession` → sesi palsu) dengan 3 surau contoh (satu dibuang, satu fasa 2, satu Reject).
- [ ] `tests/ui.mjs` (Playwright atas `harness.html`): dashboard tidak papar surau dibuang; pipeline penapis "Zul" tunjuk hanya surau Zul; halaman projek ada pautan `wa.me` mengandungi teks fasa 2 tanpa `{LinkVideo}`; log follow-up naikkan fasa ke 3; Buang → hilang dari senarai, Pulihkan → kembali.
- [ ] `node tests/ui.mjs` → FAIL, laksana, → PASS; `node --test tests/` masih PASS.
- [ ] Commit.

### Task 5: Import data dari sheet

**Files:**
- Create: `tools/build-import.mjs`, `tests/build-import.test.mjs`, `tools/data/` (gitignored: `db_surau.json`, `db_log.json`)

**Interfaces:**
- `buildImportSql(surau: object[], log: object[], ownerId: string) -> string` — SQL dalam satu transaksi; `insert ... where not exists (select 1 from orgs where legacy_id = $id)`; guna `SURAU.mapStatus`; status lama dalam `projects.notes`... (simpan dalam `orgs.notes` sebagai `Status lama: X`); setiap log → `interactions` (Jenis Status → channel 'Status', lain → 'Lain-lain').

- [ ] **Bergantung pada manager:** satu pengguna wujud dalam Auth. Ambil `id` dengan `select id from auth.users`.
- [ ] Ujian: 2 surau + 3 log contoh → SQL mengandungi 2 org, 2 projek, kenalan hanya untuk yang ada PIC/NoTel, 3 interaksi; jana dua kali tak berganda (klausa `not exists`).
- [ ] Ambil `DB_Surau!A1:S` dan `DB_Log!A1:F` melalui Sheets, simpan JSON, jana SQL, jalankan melalui `execute_sql` (pecah jika > 1.5 MB).
- [ ] Semak: `count(*)` orgs = baris DB_Surau; interactions = baris DB_Log; agihan status ikut jadual spec (Kenalan baru 163, Berminat 30, Confirm 3, Selesai 20, Reject 68 bagi data 17/12, dikira semula semasa import).
- [ ] Commit (tanpa data).

### Task 6: PANDUAN, GitHub Pages, PR

**Files:**
- Create: `PANDUAN.md` (baharu), Modify: `README.md`

- [ ] PANDUAN: log masuk, skrin, fasa & template, Buang/Pulihkan, cara hidupkan AI, PDPA (data di Frankfurt).
- [ ] Push branch, buka PR ke `main`.
- [ ] Selepas merge: hidupkan Pages (`gh api -X POST repos/gengngajiglobal/crm-suloh/pages -f source[branch]=main -f source[path]=/`), atau minta manager.
- [ ] Semak URL `https://gengngajiglobal.github.io/crm-suloh/` memaparkan halaman log masuk.
