-- Jenis tempat: Surau / Masjid atau Agensi (18/12/2026). Selamat dijalankan semula; serasi dengan kod lama.
alter table public.orgs add column if not exists jenis text not null default 'Surau / Masjid';
alter table public.orgs drop constraint if exists orgs_jenis_check;
alter table public.orgs add constraint orgs_jenis_check check (jenis in ('Surau / Masjid','Agensi'));
-- Rekod sedia ada yang bukan surau / masjid / madrasah (PAWE dan persatuan) = Agensi
update public.orgs set jenis = 'Agensi' where jenis = 'Surau / Masjid' and name !~* '(surau|masjid|musolla|musalla|madrasah)';
