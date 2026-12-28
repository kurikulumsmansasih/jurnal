-- ============================================================================
-- JURNAL — Validasi QR Code per Kelas
-- SMA Negeri 1 Sumberasih (jurnal.smansasihsmart.online)
-- Migration: add_class_qr_validation.sql
-- Non-destruktif & Idempoten (aman dijalankan berulang di SQL Editor Supabase)
-- ============================================================================

-- Pastikan ekstensi pgcrypto tersedia untuk string acak aman
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. KOLOM QR CODE PADA TABEL CLASSES (ROMBEL)
-- ----------------------------------------------------------------------------
alter table public.classes
  add column if not exists qr_token text;

alter table public.classes
  add column if not exists qr_updated_at timestamptz not null default now();

-- Pastikan qr_token unik (idempoten)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'classes_qr_token_unique'
      and conrelid = 'public.classes'::regclass
  ) then
    alter table public.classes
      add constraint classes_qr_token_unique unique (qr_token);
  end if;
end $$;

-- Isi qr_token acak aman bagi kelas existing yang masih NULL
update public.classes
set
  qr_token = 'JRN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  qr_updated_at = coalesce(qr_updated_at, now())
where qr_token is null or btrim(qr_token) = '';

-- B-tree index pada classes.qr_token
create index if not exists idx_classes_qr_token
  on public.classes (qr_token);

-- ----------------------------------------------------------------------------
-- 2. KOLOM VALIDASI QR CODE PADA TABEL JOURNALS
-- ----------------------------------------------------------------------------
alter table public.journals
  add column if not exists qr_verified boolean not null default false;

alter table public.journals
  add column if not exists qr_verified_at timestamptz;

alter table public.journals
  add column if not exists qr_status text not null default 'tanpa_qr';

alter table public.journals
  add column if not exists qr_override_reason text;

-- Constraint nilai qr_status (idempoten)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'journals_qr_status_check'
      and conrelid = 'public.journals'::regclass
  ) then
    alter table public.journals
      add constraint journals_qr_status_check
      check (qr_status in ('valid', 'mismatch', 'tanpa_qr'));
  end if;
end $$;

-- B-tree index pada journals.qr_status
create index if not exists idx_journals_qr_status
  on public.journals (qr_status);

-- ----------------------------------------------------------------------------
-- 3. TRIGGER WAKTU SERVER OTOMATIS UNTUK QR_VERIFIED_AT
--    Memastikan qr_verified_at diisi waktu server (now()), bukan jam HP.
-- ----------------------------------------------------------------------------
create or replace function public.handle_journal_qr_timestamp()
returns trigger
language plpgsql
as $$
begin
  if new.qr_verified = true and new.qr_verified_at is null then
    new.qr_verified_at = now();
  elsif new.qr_verified = false then
    new.qr_verified_at = null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_journals_qr_timestamp on public.journals;
create trigger trg_journals_qr_timestamp
  before insert or update on public.journals
  for each row execute function public.handle_journal_qr_timestamp();

-- ----------------------------------------------------------------------------
-- 4. VERIFIKASI & OPTIMASI RINGAN RLS (MENGGUNAKAN (select auth.uid()))
--    Policy existing tetap aman; perbarui hanya jika dibutuhkan tanpa DROP tabel.
-- ----------------------------------------------------------------------------
drop policy if exists "journals_select" on public.journals;
create policy "journals_select" on public.journals
  for select to authenticated
  using (teacher_id = (select auth.uid()) or public.is_piket_or_above());

drop policy if exists "journals_insert_own" on public.journals;
create policy "journals_insert_own" on public.journals
  for insert to authenticated
  with check (
    (teacher_id = (select auth.uid()) and public.is_journal_within_lock_period(academic_year_id, date))
    or public.is_admin()
  );

drop policy if exists "journals_update_own" on public.journals;
create policy "journals_update_own" on public.journals
  for update to authenticated
  using (
    (teacher_id = (select auth.uid()) and is_locked = false and public.is_journal_within_lock_period(academic_year_id, date))
    or public.is_admin()
    or public.is_leadership_or_admin()
  )
  with check (
    (teacher_id = (select auth.uid()) and is_locked = false and public.is_journal_within_lock_period(academic_year_id, date))
    or public.is_admin()
    or public.is_leadership_or_admin()
  );

drop policy if exists "journals_delete_own" on public.journals;
create policy "journals_delete_own" on public.journals
  for delete to authenticated
  using (
    (teacher_id = (select auth.uid()) and is_locked = false and public.is_journal_within_lock_period(academic_year_id, date))
    or public.is_admin()
    or public.current_user_role() = 'kepala_sekolah'
  );
