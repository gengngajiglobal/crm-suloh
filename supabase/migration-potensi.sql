-- Tukar status "Berminat" kepada "Potensi" (18/12/2026). Selamat dijalankan semula.
begin;
alter table public.projects drop constraint if exists projects_status_check;
update public.projects set status = 'Potensi' where status = 'Berminat';
update public.projects set next_action = replace(next_action, 'tentukan Berminat / Reject', 'tentukan Potensi / Reject') where next_action like '%tentukan Berminat / Reject%';
update public.interactions set summary = replace(summary, 'Status → Berminat', 'Status → Potensi') where summary like '%Status → Berminat%';
alter table public.projects add constraint projects_status_check
  check (status in ('Kenalan baru','Potensi','Tunggu lulus','Confirm','Selesai','Reject'));
commit;
