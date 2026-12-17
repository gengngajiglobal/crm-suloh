-- Outreach PRM v1.5: migrasi pangkalan data
-- Jalankan SEKALI di Supabase → SQL Editor. Selamat diulang (idempotent setakat yang boleh).
-- Kandungan: 6 status projek, keutamaan Segera/Sederhana/Hold (projek & tindakan),
-- masa tindakan, alamat agensi, jenis & status dokumen baharu, jadual templat.

begin;

-- 1. Status projek → 6 status
alter table public.projects drop constraint if exists projects_status_check;
update public.projects set status = case status
  when 'Baru' then 'Kenalan baru' when 'Need to Call' then 'Kenalan baru'
  when 'Meeting' then 'Berminat' when 'Waiting Proposal' then 'Berminat'
  when 'Follow Up' then 'Tunggu lulus' when 'Done' then 'Selesai'
  else status end;
alter table public.projects alter column status set default 'Kenalan baru';
alter table public.projects add constraint projects_status_check
  check (status in ('Kenalan baru','Berminat','Tunggu lulus','Confirm','Selesai','Reject'));

-- 2. Keutamaan projek → Segera / Sederhana / Hold
alter table public.projects drop constraint if exists projects_priority_check;
update public.projects set priority = case priority
  when 'Urgent' then 'Segera' when 'Hold' then 'Hold'
  when 'Segera' then 'Segera' else 'Sederhana' end;
alter table public.projects alter column priority set default 'Sederhana';
alter table public.projects add constraint projects_priority_check
  check (priority in ('Segera','Sederhana','Hold'));

-- 3. Tindakan: keutamaan sendiri + masa
alter table public.tasks add column if not exists priority text not null default 'Sederhana';
alter table public.tasks drop constraint if exists tasks_priority_check;
alter table public.tasks add constraint tasks_priority_check check (priority in ('Segera','Sederhana','Hold'));
alter table public.tasks add column if not exists due_time time;

-- 4. Agensi: alamat
alter table public.orgs add column if not exists address text;

-- 5. Dokumen: jenis & status baharu
alter table public.documents drop constraint if exists documents_doc_type_check;
update public.documents set doc_type = 'Proposal' where doc_type = 'Paper';
alter table public.documents add constraint documents_doc_type_check
  check (doc_type in ('Proposal','Surat','Deck','Quotation','Lain-lain'));
alter table public.documents drop constraint if exists documents_status_check;
update public.documents set status = case status
  when 'Diluluskan' then 'Lulus' when 'Telah Dihantar' then 'Dihantar'
  when 'Diterima/Selesai' then 'Dihantar' else status end;
alter table public.documents add constraint documents_status_check
  check (status in ('Draf','Semakan','Lulus','Dihantar'));

-- 6. Templat (pautan Google Drive)
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  title text not null,
  doc_type text not null default 'Proposal' check (doc_type in ('Proposal','Surat','Deck','Quotation','Lain-lain')),
  file_url text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.templates enable row level security;
drop policy if exists owner_all on public.templates;
create policy owner_all on public.templates for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke all on public.templates from anon;
grant select, insert, update, delete on public.templates to authenticated;
drop trigger if exists templates_touch on public.templates;
create trigger templates_touch before update on public.templates for each row execute function public.touch_updated_at();

commit;
