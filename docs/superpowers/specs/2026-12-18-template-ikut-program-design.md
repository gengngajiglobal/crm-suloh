# Template WhatsApp ikut program — design ringkas (18/12/2026)

## Tujuan
Ayat WhatsApp berbeza untuk tiga jenis program: Suloh Percuma (surau baru, bengkel percuma),
Suloh Lanjutan (surau yang dah pernah buat), Projek 585 (jabatan, banyak proposal, proses lebih lama).

## Keputusan (dipersetujui pengguna)
- Pautan media: buang Kertas kerja dan Poster; kekal Video testimoni `{LinkVideo}`; tambah Video testimoni 2 `{LinkVideo2}`. Dikongsi semua program.
- Template WhatsApp: tiga set (5 fasa setiap satu) ikut program. Set sedia ada = Suloh Percuma.
  Lanjutan dan 585 bermula dengan salinan template Percuma.
- Jadual fasa: Percuma dan Lanjutan Hari 0, 3, 7, 14, 30. Projek 585 Hari 0, 7, 14, 21, 30.
- Projek tanpa program dianggap Suloh Percuma.
- Tukar program di tengah kitaran: nombor fasa kekal, tarikh seterusnya ikut jadual program baharu.

## Pendekatan
- Dipilih: lajur `program` dalam `wa_templates` (unik owner_id, program, fasa) dan jadual fasa per program dalam `surau.js`.
- Ditolak: satu template dengan blok bersyarat per program (sukar diedit pengguna);
  jadual fasa dalam database (tiada keperluan edit jadual dari UI buat masa ini).

## Pelaksanaan
- `surau.js`: `phaseDays(program)`, `phaseLabel(program)`, `planNext(approach, fasa, today, program)`; tag `LinkVideo2`.
- `v15-surau.js`: `waTemplate(fasa, program)`; tab program dalam Tetapan; label fasa ikut program.
- Migration `supabase/migration-template-program.sql`: tambah `wa_templates.program` (default 'Suloh Percuma'), tukar unik, tambah `app_settings.link_video2`. Serasi dengan kod lama, jadi dijalankan sebelum kod baharu live.
