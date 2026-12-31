# CRM Carian Surau: Panduan

CRM untuk kerja outreach SuLOh ke surau dan masjid. Ia fork daripada Outreach PRM, jadi susunan skrin dan cara guna sama dengan PRM, ditambah beberapa ciri khusus surau (fasa follow-up, template WhatsApp, buang dari senarai).

- Website: https://gengngajiglobal.github.io/crm-suloh/
- Data: Supabase projek "Suloh CRM", rantau Frankfurt (eu-central-1)
- Versi lama (Apps Script + Google Sheet) disimpan dalam folder `apps-script-lama/` sebagai arkib

---

## 1. Log masuk

Semua orang guna satu akaun kongsi. Tiada lagi pengasingan akaun Zul dan Firdaus; semua nampak data yang sama.

1. Buka URL di atas.
2. Masukkan e-mel dan kata laluan akaun kongsi.
3. Kalau lupa kata laluan, minta manager tukar di Supabase.

Manager cipta akaun di Supabase: **Authentication → Users → Add user**, tandakan **Auto Confirm User**. Pendaftaran awam (sign-up) sudah dimatikan, jadi orang luar tak boleh daftar sendiri.

## 2. Skrin

| Skrin | Fungsi |
|---|---|
| Dashboard | Meeting hari ini dan minggu ini, tindakan lewat, follow-up 7 hari, aktiviti terkini |
| Peti Conteng | Tempat taip nota pantas. Simpan dulu, susun kemudian dengan "Susun sendiri" |
| Surau / Masjid | Senarai surau dan masjid. Buka satu untuk nampak PIC, projek, dokumen dan sejarah. Tapis ikut Kawasan dan PIC dalaman |
| Pipeline Projek | Papan projek ikut 6 status. Tapis ikut Kawasan |
| Kalendar | Meeting, follow-up, tindakan dan tarikh program |
| Tindakan | Tindakan susulan: lewat, 7 hari, kemudian |
| Dokumen | Kertas kerja dan dokumen lain, dengan status dan pautan |
| Tetapan | Template WhatsApp, pautan media, rupa dan sasaran bulanan. Tiada import di sini (lihat bahagian 5, Import) |
| Laporan | Kad sasaran setahun (12 bulan), prestasi ikut bulan, suku atau tahun, sebab ditolak, status dan kawasan. RM dan bilangan program dikira ikut bulan program berlangsung |

Di telefon, bar bawah ada jalan pintas untuk Conteng, Nota meeting dan Log perbualan.

## 3. Status projek

Ada 7 status. Peraturannya:

| Status | Peraturan |
|---|---|
| Kenalan baru | Wajib ada tarikh follow-up. Tempat yang baru dimasukkan atau baru dihubungi |
| Follow up | Wajib ada tarikh follow-up. Dah dihubungi dan sedang di-follow-up, tapi belum nampak minat |
| Potensi | Wajib ada tarikh follow-up. Boleh isi tarikh dan masa meeting; kalau diisi, ia masuk Kalendar |
| Tunggu lulus | Wajib ada tarikh follow-up |
| Confirm | Wajib isi program (Suloh Percuma, Suloh Lanjutan atau Projek 585) dan tarikh program. Tarikh follow-up dibuang |
| Selesai | Program dah siap. Tiada follow-up |
| Reject | Wajib isi sebab. Boleh tanda "Ingatkan saya cuba semula selepas 6 bulan" |

Tukar status melalui butang **Tukar status** di halaman projek.

### Padanan dengan status sistem lama

| Status lama | Status sekarang |
|---|---|
| Belum hubungi, Kena call, Tunggu balasan, Follow-up | Kenalan baru |
| Positif | Potensi |
| KIV | Potensi (keutamaan Hold) |
| Confirm | Confirm |
| Selesai | Selesai |
| Ditolak, Nombor invalid | Reject |

Status lama setiap surau disimpan dalam nota surau itu sebagai "Status lama: ...".

## 4. Ciri khusus surau

### Fasa follow-up

Follow-up dibuat ikut fasa, dikira dari tarikh approach: hari 3, hari 7, hari 14 dan hari 30.

- Bila buka **Log perbualan**, ada kotak "Rekod sebagai follow-up ...". Kalau ditanda, projek bergerak ke fasa seterusnya dan tarikh follow-up seterusnya diisi sendiri.
- Kalau surau tiada tarikh approach, tarikh hari ini dipakai dan fasa seterusnya dikira dari situ.
- Selepas fasa 4 (hari ke-30), sistem tulis "Kitaran tamat". Masa itu putuskan sama ada tukar ke Potensi atau Reject.

### WhatsApp bertemplat

Di halaman projek ada butang **WhatsApp fasa N** (N ikut fasa semasa). Tekan, WhatsApp terbuka dengan mesej siap berdasarkan template fasa itu.

- Butang tak keluar kalau projek sudah ditutup (Confirm, Selesai, Reject) atau PIC tiada nombor telefon yang sah.
- Nombor yang pelik (dua nombor dalam satu sel, kosong, format salah) tak akan menyebabkan ralat; butang cuma tak dipaparkan.

### Tetapan, Template WhatsApp

Di **Tetapan → Template WhatsApp** ada 5 template (Fasa 0 hingga Fasa 4). Tag yang boleh guna: `{PIC}` `{Pemilik}` `{Nama}` `{Kawasan}` `{JumlahConfirm}` `{LinkKK}` `{LinkVideo}` `{LinkPoster}`.

Di sebelahnya ada tiga ruangan pautan: **Kertas kerja**, **Video testimoni** dan **Poster**. Kalau satu pautan belum diisi, baris yang ada tag pautan itu dibuang daripada mesej. Jadi tak ada `{LinkVideo}` mentah terhantar ke surau. Ada pratonton sebelum simpan; tekan **Simpan template**.

### Buang dari senarai dan Pulihkan

Surau yang tak perlu di-follow-up lagi (nombor tak sah, ditutup, rekod berganda) boleh dibuang dari senarai tanpa dipadam.

1. Buka surau di **Surau / Masjid**, tekan **Buang dari senarai**.
2. Pilih sebab: Tiada respon langsung, Nombor tidak sah, Surau ditutup / bergabung, Rekod berganda, atau Lain-lain. Catatan pilihan.
3. Surau itu tak dikira lagi dalam dashboard, pipeline, tindakan dan kalendar.

Untuk lihat yang dibuang, pada skrin **Surau / Masjid** pilih penapis **Dibuang**. Buka surau itu dan tekan **Pulihkan ke senarai** kalau nak aktifkan semula.

### PIC dalaman

Penapis **PIC dalaman** di skrin Surau / Masjid hanya label (Zul atau Firdaus) untuk tahu siapa pegang surau itu. Ia tak mengawal siapa boleh nampak apa.

## 5. Import: pindah data dari sistem lama

Dibuat sekali oleh team teknikal, bukan oleh pengguna biasa. Ini satu-satunya cara import data surau. Skrin **Tetapan → Data** tiada butang import; kod import CSV lama PRM (`import.js`, DB_Agensi / DB_Log / DB_Proposal) tidak dipakai untuk data surau.

1. Eksport DB_Surau dan DB_Log dari Google Sheet lama.
2. Jalankan `node tools/build-import.mjs <owner-uuid>`. Ia jana fail `tools/data/import-NNN.sql`.
3. Jalankan fail SQL itu dalam Supabase (SQL Editor), ikut urutan nombor (001, 002, …). Fail terakhir membetulkan tarikh "aktiviti terakhir" setiap projek, jadi jangan langkau.

Folder `tools/data` tak masuk Git (gitignored) sebab ada nombor telefon. Import boleh dijalankan semula tanpa risiko rekod berganda. Selepas import, Google Sheet jadi arkib sahaja; jangan kemas kini di situ lagi.

## 6. Penyelenggaraan

### Tetapan GitHub Pages

Pages dah aktif: repo **Settings → Pages** → Source: **Deploy from a branch** → **main** / **/(root)**. Jangan tukar tetapan ini, nanti website tak dikemas kini.

### Kemas kini website

Edit fail terus di GitHub (atau push dari komputer). Pages dikemas kini sendiri dalam 1 hingga 2 minit.

### Susun dengan AI (disorok)

Butang **Susun dengan AI** di Peti Conteng disorok secara lalai. Untuk hidupkan:

1. Deploy Supabase Edge Function `susun-conteng` (kod dalam `supabase/functions/susun-conteng`).
2. Tambah secret `ANTHROPIC_API_KEY` di Supabase: **Edge Functions → Secrets**.
3. Dalam `config.js`, letak `ai: true`.

Jangan letak API key dalam `config.js` atau mana-mana fail website. Ia hanya boleh disimpan sebagai secret Supabase.

### Ujian (untuk developer)

```
npm test
```

## 7. Data peribadi (PDPA)

- Data PIC (nama, telefon, e-mel) disimpan dalam Supabase di Frankfurt, dan hanya boleh dibaca selepas log masuk.
- Pendaftaran awam ditutup. Setiap jadual dikunci dengan RLS.
- Kod website di GitHub boleh dibaca umum, tapi tak ada data atau secret key di dalamnya. Hanya publishable key yang ada dalam `config.js`.
- Kalau "Susun dengan AI" dihidupkan, kandungan conteng dan nama surau, projek dan PIC dihantar kepada Anthropic (Claude) untuk diproses. Jangan masukkan maklumat sensitif yang tak perlu, contohnya no. IC.
