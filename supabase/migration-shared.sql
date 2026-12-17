-- =====================================================================
-- CRM Carian Surau — akses dikongsi
-- Semua pengguna yang log masuk boleh baca dan tulis SEMUA rekod.
-- (PRM asal: setiap pengguna hanya nampak rekod sendiri.)
-- Selamat dijalankan semula.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['orgs','contacts','projects','meetings','meeting_contacts','documents','tasks','interactions','inbox','templates','wa_templates','app_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists owner_all on public.%I', t);
    execute format('drop policy if exists team_all on public.%I', t);
    execute format('create policy team_all on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
