-- =====================================================================
-- Outreach PRM — skema pangkalan data Supabase
-- Jalankan SEKALI dalam Supabase: SQL Editor → New query → tampal → Run.
-- Selamat dijalankan semula (guna IF NOT EXISTS / OR REPLACE).
-- =====================================================================

create extension if not exists pgcrypto;

-- Pemilik rekod: pengguna yang log masuk; jika ditulis oleh Claude melalui
-- MCP (tiada pengguna log masuk), rekod diberi kepada pengguna pertama.
create or replace function public.default_owner()
returns uuid language sql stable security definer set search_path = public, auth as $$
  select coalesce(auth.uid(), (select id from auth.users order by created_at limit 1))
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------- Organisasi
create table if not exists public.orgs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'Lain-Lain'
    check (category in ('Kerajaan','Swasta','Sekolah / Tadika','Pusat Zakat','Persatuan','Lain-Lain')),
  relationship text not null default 'Baru' check (relationship in ('Baru','Aktif','Cold','VIP')),
  notes text,
  address text,
  legacy_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- PIC / kenalan
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  full_name text not null,
  role text,
  phone text,
  email text,
  tags text[] not null default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- Projek
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  title text not null,
  program text check (program in ('Suloh Percuma','Suloh Lanjutan','Projek 585')),
  status text not null default 'Kenalan baru'
    check (status in ('Kenalan baru','Follow up','Potensi','Tunggu lulus','Confirm','Selesai','Reject')),
  priority text not null default 'Sederhana' check (priority in ('Segera','Sederhana','Hold')),
  next_followup date,
  next_action text,
  program_date date,
  value_rm numeric(12,2),
  reject_reason text,
  last_activity timestamptz not null default now(),
  legacy_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- Meeting
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  meeting_at timestamptz not null,
  location text,
  summary text,      -- ringkasan perbincangan (key takeaways)
  decisions text,    -- keputusan
  raw_note text,     -- conteng asal
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.meeting_contacts (
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  primary key (meeting_id, contact_id)
);

-- ---------------------------------------------------------------- Dokumen
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  doc_type text not null default 'Surat' check (doc_type in ('Proposal','Surat','Deck','Quotation','Lain-lain')),
  title text not null,
  reference_no text,
  status text not null default 'Draf'
    check (status in ('Draf','Semakan','Lulus','Dihantar')),
  file_url text,
  sent_at date,
  sent_method text check (sent_method in ('E-mel','Serahan tangan','WhatsApp','Pos')),
  due_date date,
  value_rm numeric(12,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- Tindakan susulan
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  meeting_id uuid references public.meetings(id) on delete set null,
  document_id uuid references public.documents(id) on delete set null,
  description text not null,
  assignee text not null default 'Saya',
  due_date date,
  due_time time,
  priority text not null default 'Sederhana' check (priority in ('Segera','Sederhana','Hold')),
  status text not null default 'Belum' check (status in ('Belum','Dalam proses','Selesai')),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- Log perbualan
create table if not exists public.interactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  channel text not null default 'WhatsApp'
    check (channel in ('Call','WhatsApp','E-mel','Meeting','Surat','Status','Lain-lain')),
  summary text not null,
  happened_at timestamptz not null default now(),
  next_followup date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- Peti Conteng
create table if not exists public.inbox (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  body text not null,
  status text not null default 'Belum disusun' check (status in ('Belum disusun','Disusun')),
  meeting_id uuid references public.meetings(id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- Indeks
create index if not exists contacts_org_idx on public.contacts(org_id);
create index if not exists projects_org_idx on public.projects(org_id);
create index if not exists projects_status_idx on public.projects(status);
create index if not exists meetings_org_idx on public.meetings(org_id);
create index if not exists meetings_project_idx on public.meetings(project_id);
create index if not exists meetings_at_idx on public.meetings(meeting_at);
create index if not exists documents_org_idx on public.documents(org_id);
create index if not exists tasks_project_idx on public.tasks(project_id);
create index if not exists interactions_org_idx on public.interactions(org_id);
create index if not exists inbox_status_idx on public.inbox(status);

-- ---------------------------------------------------------------- updated_at & aktiviti projek
do $$
declare t text;
begin
  foreach t in array array['orgs','contacts','projects','meetings','documents','tasks','interactions','inbox'] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- Setiap meeting/log/dokumen/tindakan baharu mengemas kini "aktiviti terakhir" projeknya
create or replace function public.touch_project_activity()
returns trigger language plpgsql as $$
begin
  if new.project_id is not null then
    update public.projects set last_activity = now() where id = new.project_id;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['meetings','documents','tasks','interactions'] loop
    execute format('drop trigger if exists %I_activity on public.%I', t, t);
    execute format('create trigger %I_activity after insert or update on public.%I for each row execute function public.touch_project_activity()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------- Kawalan akses (RLS)
-- Setiap pengguna hanya boleh baca/tulis rekod miliknya sendiri.
do $$
declare t text;
begin
  foreach t in array array['orgs','contacts','projects','meetings','meeting_contacts','documents','tasks','interactions','inbox'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists owner_all on public.%I', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

revoke execute on function public.default_owner() from anon;

-- v1.5: jadual templat ditambah oleh migration-v1.5.sql (bahagian 6). Untuk pemasangan baharu, jalankan fail itu selepas fail ini.
