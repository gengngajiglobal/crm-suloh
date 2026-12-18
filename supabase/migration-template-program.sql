-- Template WhatsApp ikut program + Video testimoni 2 (18/12/2026). Selamat dijalankan semula.

-- Bahagian A: jalankan SEBELUM kod baharu live (kod lama masih serasi).
alter table public.wa_templates add column if not exists program text not null default 'Suloh Percuma';
alter table public.wa_templates drop constraint if exists wa_templates_program_check;
alter table public.wa_templates add constraint wa_templates_program_check check (program in ('Suloh Percuma','Suloh Lanjutan','Projek 585'));
alter table public.wa_templates drop constraint if exists wa_templates_owner_program_fasa_key;
alter table public.wa_templates add constraint wa_templates_owner_program_fasa_key unique (owner_id, program, fasa);
alter table public.app_settings add column if not exists link_video2 text;

-- Bahagian B: jalankan SELEPAS kod baharu live (benarkan satu template setiap fasa bagi setiap program).
alter table public.wa_templates drop constraint if exists wa_templates_owner_id_fasa_key;
