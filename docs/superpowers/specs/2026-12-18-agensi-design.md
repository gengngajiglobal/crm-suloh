# Agensi sebagai jenis tempat — design ringkas (18/12/2026)

## Tujuan
SuLOh kini melibatkan agensi (Projek 585), bukan surau/masjid sahaja. Pengguna mahu nampak jumlah tempat dan pecahannya, serta tab Agensi sendiri.

## Keputusan (dipersetujui pengguna)
- Dua jenis: `Surau / Masjid` dan `Agensi` (pilihan A: persatuan dikira Agensi).
- 22 rekod sedia ada yang bukan surau/masjid/madrasah (18 PAWE + POLTERA, PPKM, Persatuan Pertubuhan Perempuan Cawangan Kuala Selangor, SALWA Malaysia) ditanda Agensi; lain kekal Surau / Masjid.
- Dashboard: kad "Jumlah tempat" dengan pecahan surau / masjid dan agensi.
- Menu kiri: tab Agensi selepas Surau / Masjid; senarai, penapis dan profil sama seperti surau.
- Pipeline dan template WhatsApp tidak berubah.

## Pendekatan
- Dipilih: lajur `orgs.jenis` (default `Surau / Masjid`, check dua nilai) dan medan Jenis dalam borang.
- Ditolak: guna `category` (dah dipakai untuk kawasan); teka jenis daripada nama (rapuh).

## Pelaksanaan
- Migration `supabase/migration-agensi.sql`: tambah lajur + kemas kini 22 rekod. Serasi kod lama, dijalankan sebelum merge.
- `app.js`: NAV `agensi`, laluan `agensi` → senarai ditapis jenis, borang Jenis (default ikut tab), profil aktifkan tab ikut jenis.
- `v15-views.js`: `vOrgs` tapis ikut jenis tab; pautan balik ikut jenis.
- `v15-dash.js`: kad Jumlah tempat dengan pecahan.
- Penapis senarai (kawasan, PIC, carian, dibuang) dikongsi antara dua tab (keputusan pembina).
