-- ============================================================================
-- Migration: 004_add_atp_fields.sql
-- Menambahkan dukungan Alur Tujuan Pembelajaran (ATP): urutan alur & nama unit ATP
-- pada tabel learning_objectives.
-- ============================================================================

alter table public.learning_objectives
  add column if not exists atp_order integer not null default 1,
  add column if not exists atp_title text not null default '';
