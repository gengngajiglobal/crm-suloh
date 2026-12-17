-- CRM Carian Surau: tambahan di atas skema Outreach PRM.
-- Jalankan selepas schema.sql dan migration-v1.5.sql. Idempotent.

-- Surau tidak ikut kategori PRM tetap; kekalkan default
alter table public.orgs drop constraint if exists orgs_category_check;
alter table public.orgs alter column category set default 'Lain-Lain';

-- Arkib (Buang / Pulihkan) pada surau
alter table public.orgs add column if not exists archived_at date;
alter table public.orgs add column if not exists archive_reason text;

-- Projek: program default Suloh, fasa follow-up, PIC dalaman
alter table public.projects alter column program set default 'Suloh';
alter table public.projects add column if not exists fasa smallint not null default 0;
alter table public.projects drop constraint if exists projects_fasa_check;
alter table public.projects add constraint projects_fasa_check check (fasa between 0 and 5);
alter table public.projects add column if not exists pic_dalaman text;

-- Templat WhatsApp mengikut fasa
create table if not exists public.wa_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default public.default_owner() references auth.users(id) on delete cascade,
  fasa smallint not null check (fasa between 0 and 4),
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, fasa)
);

-- Tetapan (pautan media)
create table if not exists public.app_settings (
  owner_id uuid primary key default public.default_owner() references auth.users(id) on delete cascade,
  link_kk text,
  link_video text,
  link_poster text,
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['wa_templates','app_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists owner_all on public.%I', t);
    execute format('create policy owner_all on public.%I for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;
