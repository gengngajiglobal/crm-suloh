-- Senarai program baharu: Suloh Percuma, Suloh Lanjutan, Projek 585 (18/12/2026). Selamat dijalankan semula.
begin;
alter table public.projects drop constraint if exists projects_program_check;
update public.projects set program = 'Suloh Percuma' where program is null or program not in ('Suloh Percuma','Suloh Lanjutan','Projek 585');
alter table public.projects alter column program set default 'Suloh Percuma';
alter table public.projects add constraint projects_program_check
  check (program in ('Suloh Percuma','Suloh Lanjutan','Projek 585'));
commit;
