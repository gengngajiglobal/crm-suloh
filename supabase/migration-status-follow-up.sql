-- Tambah status "Follow up" antara "Kenalan baru" dan "Potensi" (31/12/2026).
-- Hanya longgarkan semakan; tiada data diubah. Serasi dengan kod lama. Selamat dijalankan semula.
begin;
alter table public.projects drop constraint if exists projects_status_check;
alter table public.projects add constraint projects_status_check
  check (status in ('Kenalan baru','Follow up','Potensi','Tunggu lulus','Confirm','Selesai','Reject'));
commit;
