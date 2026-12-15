-- PHONG THI TRUC TUYEN V2: persistent question banks by grade + reusable matrices
-- Run this migration once in Supabase SQL Editor. It does not modify or delete legacy data.

create extension if not exists pgcrypto;


-- Repair legacy exam columns used by the current PhysicsArena client.
-- Existing exam rows are preserved; old id values become access codes where possible.
alter table public.exams add column if not exists access_code text;
alter table public.exams add column if not exists duration_minutes integer not null default 45;
alter table public.exams add column if not exists grade text;
alter table public.exams add column if not exists questions_data jsonb not null default '[]'::jsonb;
alter table public.exams add column if not exists topic text;
alter table public.exams add column if not exists matrix_data jsonb not null default '[]'::jsonb;
do $$
declare id_type text;
begin
  select data_type into id_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'exams' and column_name = 'id';
  if id_type = 'text' then
    alter table public.exams alter column id set default (gen_random_uuid()::text);
  elsif id_type = 'uuid' then
    alter table public.exams alter column id set default gen_random_uuid();
  end if;
end $$;
update public.exams set access_code = id::text where access_code is null or btrim(access_code) = '';
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='exams' and column_name='duration') then
    execute 'update public.exams set duration_minutes = duration where duration_minutes = 45 and duration is not null';
  end if;
end $$;
create unique index if not exists idx_exams_access_code_unique on public.exams(access_code);

create table if not exists public.question_bank_items (
  id text primary key,
  grade text not null check (grade in ('6','7','8','9','10','11','12')),
  subject text not null default 'Khoa học tự nhiên',
  topic text not null default '',
  section text not null check (section in ('MCQ','TF','SHORT','ESSAY')),
  difficulty text not null default 'TH' check (difficulty in ('NB','TH','VD','VDC')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_question_bank_grade on public.question_bank_items(grade);
create index if not exists idx_question_bank_grade_topic on public.question_bank_items(grade, topic);
create index if not exists idx_question_bank_grade_section_difficulty on public.question_bank_items(grade, section, difficulty);

create table if not exists public.assessment_matrices (
  id text primary key,
  grade text not null check (grade in ('6','7','8','9','10','11','12')),
  title text not null,
  matrix_data jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_assessment_matrices_grade on public.assessment_matrices(grade);

alter table public.question_bank_items enable row level security;
alter table public.assessment_matrices enable row level security;

-- The current V1 client uses the Supabase anon key and teacher-password RPC,
-- not Supabase Auth sessions. These policies preserve that existing app model.
-- For production-grade isolation, migrate teacher mode to Supabase Auth + owner_id RLS.
drop policy if exists "v2_public_read_question_bank" on public.question_bank_items;
drop policy if exists "v2_public_insert_question_bank" on public.question_bank_items;
drop policy if exists "v2_public_update_question_bank" on public.question_bank_items;
drop policy if exists "v2_public_delete_question_bank" on public.question_bank_items;
create policy "v2_public_read_question_bank" on public.question_bank_items for select to anon, authenticated using (true);
create policy "v2_public_insert_question_bank" on public.question_bank_items for insert to anon, authenticated with check (true);
create policy "v2_public_update_question_bank" on public.question_bank_items for update to anon, authenticated using (true) with check (true);
create policy "v2_public_delete_question_bank" on public.question_bank_items for delete to anon, authenticated using (true);

drop policy if exists "v2_public_read_assessment_matrices" on public.assessment_matrices;
drop policy if exists "v2_public_insert_assessment_matrices" on public.assessment_matrices;
drop policy if exists "v2_public_update_assessment_matrices" on public.assessment_matrices;
drop policy if exists "v2_public_delete_assessment_matrices" on public.assessment_matrices;
create policy "v2_public_read_assessment_matrices" on public.assessment_matrices for select to anon, authenticated using (true);
create policy "v2_public_insert_assessment_matrices" on public.assessment_matrices for insert to anon, authenticated with check (true);
create policy "v2_public_update_assessment_matrices" on public.assessment_matrices for update to anon, authenticated using (true) with check (true);
create policy "v2_public_delete_assessment_matrices" on public.assessment_matrices for delete to anon, authenticated using (true);

grant select, insert, update, delete on public.question_bank_items to anon, authenticated;
grant select, insert, update, delete on public.assessment_matrices to anon, authenticated;
