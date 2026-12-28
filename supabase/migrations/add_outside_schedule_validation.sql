-- ============================================================================
-- JURNAL — Validasi Pengisian Jurnal di Luar Ketentuan Jadwal
-- SMA Negeri 1 Sumberasih (jurnal.smansasihsmart.online)
-- Migration: add_outside_schedule_validation.sql
-- Non-destruktif & Idempoten (aman dijalankan berulang di SQL Editor Supabase)
-- ============================================================================

alter table public.journals
  add column if not exists is_outside_schedule boolean not null default false;

alter table public.journals
  add column if not exists outside_schedule_reason text;

-- Partial B-tree index ringan khusus entri di luar jadwal
create index if not exists idx_journals_outside_schedule
  on public.journals (date desc)
  where is_outside_schedule = true;
