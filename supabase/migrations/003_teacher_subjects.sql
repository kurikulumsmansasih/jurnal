-- ============================================================================
-- Migration: 003_teacher_subjects.sql
-- Menambahkan penugasan mata pelajaran per guru (subject_ids) pada profiles
-- agar guru hanya melihat mapel yang ditentukan oleh Admin.
-- ============================================================================

alter table public.profiles
  add column if not exists subject_ids uuid[] not null default '{}';
