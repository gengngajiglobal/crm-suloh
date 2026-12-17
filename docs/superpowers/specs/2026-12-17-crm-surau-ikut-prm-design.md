# CRM Carian Surau versi PRM: design

Tarikh: 17/12/2026

## Tujuan dan sebab

Kita tukar CRM Carian Surau daripada Google Apps Script + Google Sheet kepada sistem yang sama dengan
**Outreach PRM** (repo `mrkhalaf92/outreach-prm`), iaitu website di GitHub Pages + Supabase. Manager nak
semua sistem outreach GNG guna rupa dan cara kerja yang sama, supaya pasukan tak perlu belajar dua sistem.
Bonusnya, masalah orang edit manual dalam Google Sheet hilang sendiri sebab data tak lagi duduk dalam sheet.

## Matlamat

- Rupa, menu, skrin dan aliran **sebijik macam PRM v1.5.2**.
- Semua data surau dan log dari sheet "laporan Carian Surau SuLOh" (tab `DB_Surau`, `DB_Log`) dipindah ke
  Supabase **"Suloh CRM"** (`eficxyqavrmyjqhyqizc`, region eu-central-1, dikekalkan).
- Kod dalam repo **`gengngajiglobal/crm-suloh`**, dihoskan di GitHub Pages
  (`https://gengngajiglobal.github.io/crm-suloh/`).
- **Satu akaun** untuk semua orang. Semua orang nampak semua data. Tiada peranan admin/Zul/Firdaus.

## Bukan matlamat

- Tidak sentuh projek Supabase Outreach-PRM atau GNG-Hub. Tiada data bercampur.
- Tidak sync dua hala dengan Google Sheet. Sheet jadi arkib selepas import.
- Tidak hidupkan "Susun dengan AI" sekarang (perlu API key Claude berbayar). Kod kekal, butang disorok
  sehingga key dimasukkan.

## Anti-matlamat (gagal walaupun "jalan")

- Ada rekod surau, PIC atau log yang hilang semasa import.
- Data PIC boleh dibaca tanpa log masuk.
- Rupa berbeza dengan PRM sampai pasukan rasa ini sistem lain.

## Pendekatan yang dipertimbangkan

| Pendekatan | Kebaikan | Kos | Keputusan |
|---|---|---|---|
| **A. Fork penuh PRM** (GitHub Pages + Supabase) | Sebijik; ciri baharu PRM senang dibawa | Perlu akaun login dan projek Supabase | **Dipilih oleh manager** |
| B. Kekalkan Apps Script, tiru skrin PRM | Kekal login Google dan sheet | Bukan sebijik; kerja dua kali bila PRM berubah | Ditolak |

## Keputusan manager

- Pendekatan A.
- Data dalam Supabase "Suloh CRM". Region Frankfurt dikekalkan.
- GitHub guna organisasi `gengngajiglobal`.
- Satu akaun, semua nampak semua.
- Status ikut 6 status PRM: Kenalan baru, Berminat, Tunggu lulus, Confirm, Selesai, Reject. Kalau tak pasti,
  tanya dulu.

### Padanan status (diluluskan)

| Status CRM Surau | Bil. (17/12) | Status PRM | Nota |
|---|---|---|---|
| Belum hubungi | 45 | Kenalan baru | |
| Kena call | 9 | Kenalan baru | Tindakan seterusnya: "Call PIC" |
| Tunggu balasan | 67 | Kenalan baru | |
| Follow-up | 42 | Kenalan baru | Dah dihubungi, belum berminat |
| Positif | 23 | Berminat | |
| KIV | 7 | Berminat | Priority Hold (panggilan builder) |
| Confirm | 3 | Confirm | |
| Selesai | 20 | Selesai | |
| Ditolak | 45 | Reject | Sebab lama (`SebabTolak`) dibawa |
| Nombor invalid | 23 | Reject | Sebab: "Nombor invalid" |

Status asal setiap rekod disimpan dalam nota projek (`Status lama: …`) supaya tiada maklumat hilang.

## Bentuk sistem

### Kod

Salin semua fail website PRM v1.5.2 (`index.html`, `app.js`, `v15-dash.js`, `v15-views.js`, `import.js`,
`ai.js`, `styles.css`, `config.js`, `supabase/`, `assets/`) ke root repo `crm-suloh`, kemudian ubah:

- Nama "Outreach PRM" → **"CRM Carian Surau"**; sub-tajuk login "Pengurusan Perhubungan Awam" → "SuLOh".
- Logo: kekalkan logo GNG pada login dan sidebar macam PRM, dan tambah logo SuLOh (`suloh-logo.png`)
  sebagai logo utama. (Panggilan builder: SuLOh di depan, GNG kecil di bawah.)
- Label "Agensi" → **"Surau / Masjid"**; "Kategori" → **"Kawasan"**.
- `config.js` → URL dan publishable key projek "Suloh CRM".
- Fail Apps Script lama (`Code.gs`, `Index.html`, `appsscript.json`, `PANDUAN.md` lama) dipindah ke folder
  `apps-script-lama/` sebagai arkib, bukan dipadam.
- `PANDUAN.md` baharu ditulis untuk sistem ini.

### Pangkalan data

Jalankan `supabase/schema.sql` + `supabase/migration-v1.5.sql` PRM pada "Suloh CRM", dengan perubahan:

1. `orgs.category`: buang senarai tetap (Kerajaan, Swasta…). Ia menyimpan **kawasan** (teks bebas). Penapis
   kategori dalam UI dibina daripada nilai yang ada dalam data.
2. `projects.program`: tambah nilai lalai **'Suloh'**.
3. `projects` tambah kolum:
   - `fasa smallint` (0–5): fasa follow-up semasa.
   - `pic_dalaman text`: label Zul/Firdaus dari kolum `Pemilik` lama. Hanya label dan penapis, bukan kawalan akses.
   - `archived_at date` + `archive_reason text`: untuk Buang/Pulihkan.
4. Jadual baharu `wa_templates` (fasa, teks) dan `settings` (LinkKK, LinkVideo, LinkPoster) untuk template
   WhatsApp ikut fasa. RLS sama macam jadual lain.
5. RLS kekal `owner_id = auth.uid()`. Dengan satu akaun, semua rekod milik akaun itu, jadi semua orang yang
   log masuk dengan akaun itu nampak semua.

### Ciri CRM Surau yang dikekalkan dalam rupa PRM

- **Fasa follow-up 3/7/14/30 hari**: bila log follow-up direkod, `fasa` naik satu dan `next_followup` diisi
  ikut tarikh approach + hari fasa (logik sama macam `planNext_` dalam `Code.gs` lama). Dashboard PRM sedia
  ada (tindakan lewat, follow-up 7 hari) terus guna `next_followup`.
- **Template WhatsApp ikut fasa**: butang WhatsApp di halaman projek dan senarai follow-up buka `wa.me`
  dengan teks template fasa semasa. Template dan pautan media disunting di **Tetapan → Template WhatsApp**.
  Template lalai diambil dari `DEFAULT_TEMPLATES` dalam `Code.gs` lama.
- **Buang / Pulihkan**: di halaman organisasi. Rekod dibuang tak keluar dalam pipeline, dashboard dan
  tindakan; ada penapis "Dibuang" dalam senarai Surau / Masjid.
- **Penapis PIC dalaman** (Zul / Firdaus / Semua) dalam senarai dan pipeline.

### Import data

Import sekali dibuat terus ke Supabase (bukan muat naik CSV), selepas akaun dicipta:

| Sumber (`DB_Surau` / `DB_Log`) | Sasaran |
|---|---|
| Satu baris surau | 1 `orgs` (nama, kawasan, catatan) + 1 `projects` "SuLOh" |
| PIC, NoTel | 1 `contacts` (jika ada nama atau nombor) |
| Status | `projects.status` ikut jadual padanan |
| FollowUp, Fasa, Tindakan | `next_followup`, `fasa`, `next_action` |
| TarikhProgram, SebabTolak | `program_date`, `reject_reason` |
| Pemilik | `pic_dalaman` |
| Dibuang | `archived_at` |
| ID lama | `legacy_id` (untuk semakan) |
| Setiap baris `DB_Log` | 1 `interactions` (saluran: Lain-lain; jenis Status → Status) |

Selepas import: kiraan dalam Supabase mesti sama dengan bilangan baris dalam sheet, dan laporan ringkas
dihantar kepada manager.

### Akaun dan keselamatan

- Manager cipta **satu** pengguna dalam Supabase (Authentication → Users → Add user, Auto Confirm), dengan
  kata laluan yang dikongsi dengan pasukan. Pendaftaran awam ditutup.
- Hanya publishable key dalam `config.js`. Tiada secret key dalam repo.
- Repo `crm-suloh` public (perlu untuk GitHub Pages percuma). Kod tiada data atau kunci rahsia.
- `<meta name="robots" content="noindex">` dikekalkan.

## Langkah yang perlukan manager

1. Cipta pengguna dalam Supabase "Suloh CRM" dan tutup pendaftaran awam.
2. Luluskan sebarang permintaan kebenaran semasa schema dan import dijalankan.
3. Hidupkan GitHub Pages jika tak dapat dibuat dari sini (Settings → Pages → main / root).

## Diserahkan kepada builder

- Susunan kerja, ujian, dan butiran kecil UI yang tak mengubah rupa PRM.
- Teks penuh PANDUAN.md baharu.
- Saluran untuk log lama (semua jadi "Lain-lain" kecuali log status).

## Panggilan yang dibuat oleh pembantu (sila semak)

- KIV → Berminat dengan priority **Hold**.
- Label Zul/Firdaus disimpan sebagai `pic_dalaman` (penapis sahaja).
- Logo SuLOh di depan, logo GNG kecil.
- "Susun dengan AI" disorok sehingga API key ada.
- Fail Apps Script lama diarkib dalam `apps-script-lama/`.
