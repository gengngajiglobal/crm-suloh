# CRM Carian Surau — Panduan

Sistem follow-up surau/masjid untuk SuLOh. Ia jalan sebagai Google Apps Script web app yang terikat pada Google Sheet "laporan Carian Surau SuLOh". Yang diimport cuma tab **Zul** dan **Firdaus**. Tab lain tak diusik.

## Fail

| Fail | Guna |
|---|---|
| `Code.gs` | Backend (menu, import, simpan data, selaras) |
| `Index.html` | Paparan web app (logo SuLOh dah ada di dalam) |
| `appsscript.json` | Setting projek: zon waktu Asia/Kuala_Lumpur, akses web app |
| `suloh-logo.png` | Salinan logo, untuk rujukan sahaja |

## Pasang / kemas kini (guna laptop)

1. Buka Google Sheet → **Extensions → Apps Script**.
2. Fail `Code.gs`: padam isi lama, tampal isi `Code.gs` dari repo ni.
3. Fail `Index` (HTML): padam isi lama, tampal isi `Index.html`. Kalau belum ada, klik **+ → HTML** dan namakan `Index`.
4. (Pilihan) **Project Settings → Show "appsscript.json"**, kemudian tampal isi `appsscript.json`.
5. Tekan **Save** (ikon disket).
6. Refresh Google Sheet. Menu **CRM Carian Surau** akan keluar.
7. Jalankan **1. Sediakan tab DB** sekali. Langkah ni tambah kolum `Dibuang` dan pilihan status `Selesai` kalau belum ada.
8. **Deploy → Manage deployments → ikon pensel → Version: New version → Deploy.** URL kekal sama.

Telefon boleh buka dan guna web app, tapi tak boleh edit Apps Script. Kemas kini kod kena buat guna laptop.

## Menu dalam Sheet

1. **Sediakan tab DB**: cipta/kemas kini tab `DB_Surau` dan `DB_Log`.
2. **Import dari tab Zul & Firdaus**: import kali pertama. Rekod yang dah ada dilangkau.
3. **Isi tarikh follow-up yang kosong (ikut fasa)**: beri fasa dan tarikh pada rekod yang belum ada.
4. **Semak perbezaan tab manual (tanpa ubah)**: tulis laporan ke tab `Laporan_Selaras`. Tiada data diubah.
5. **Selaraskan sistem dari tab Zul & Firdaus**: guna perubahan yang disenaraikan dalam langkah 4. Rekod yang dah dibuang tak disentuh.

Kalau ada orang edit terus dalam tab Zul/Firdaus, jalankan 4 dulu, semak laporan, baru jalankan 5.

## Status

Belum hubungi · Kena call · Tunggu balasan · Follow-up · Positif · Confirm · **Selesai** (program dah berjalan, tiada follow-up lagi) · KIV · Ditolak · Nombor invalid

## Fasa follow-up

Hari ke-3, 7, 14 dan 30 dari tarikh approach. Setiap fasa ada template WhatsApp sendiri, yang boleh diubah di skrin **Template**. Tag `{LinkKK}`, `{LinkVideo}` dan `{LinkPoster}` diisi di skrin yang sama. Baris yang pautannya kosong tak akan dihantar.

## Buang dari senarai

Masjid yang langsung tak respon boleh **dibuang** (diarkib, bukan dipadam) berserta sebab. Ia boleh dilihat semula melalui penapis **Dibuang** dan dipulihkan dengan **Pulihkan ke senarai**.

## Akses

`appsscript.json` set `"access": "ANYONE"`, maksudnya sesiapa yang ada akaun Google dan ada link boleh buka. Untuk benarkan orang tanpa login, tukar kepada `ANYONE_ANONYMOUS` (kurang selamat) dan deploy semula.
