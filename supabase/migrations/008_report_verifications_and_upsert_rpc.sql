-- Migration 008: Verifikasi QR Laporan Berbasis DB & RPC Atomic Upsert Jurnal
-- Catatan: Jalankan di Supabase SQL Editor. Aman dijalankan ulang (idempotent).

-- 1. Tabel snapshot verifikasi dokumen laporan PDF (sumber kebenaran halaman /verifikasi)
CREATE TABLE IF NOT EXISTS public.report_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref_code text NOT NULL UNIQUE,
  period_month text NOT NULL,
  scope_label text NOT NULL,
  teacher_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
  journal_count integer NOT NULL DEFAULT 0 CHECK (journal_count >= 0),
  is_endorsed boolean NOT NULL DEFAULT false,
  headmaster_name text,
  headmaster_nip text,
  endorsed_date_label text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_report_verifications_ref_code
  ON public.report_verifications (ref_code);

CREATE INDEX IF NOT EXISTS idx_report_verifications_period_month
  ON public.report_verifications (period_month);

ALTER TABLE public.report_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "report_verifications_select_public" ON public.report_verifications;
CREATE POLICY "report_verifications_select_public"
  ON public.report_verifications
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "report_verifications_insert_auth" ON public.report_verifications;
CREATE POLICY "report_verifications_insert_auth"
  ON public.report_verifications
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "report_verifications_update_auth" ON public.report_verifications;
CREATE POLICY "report_verifications_update_auth"
  ON public.report_verifications
  FOR UPDATE
  TO authenticated
  USING (
    created_by = (select auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.role IN ('admin', 'kepala_sekolah', 'waka_kurikulum')
        AND p.is_active = true
    )
  )
  WITH CHECK ((select auth.uid()) IS NOT NULL);

-- 2. Fungsi atomik untuk menyimpan/sinkronisasi jurnal beserta kehadiran siswa dalam 1 transaksi
CREATE OR REPLACE FUNCTION public.upsert_journal_with_attendance(
  p_schedule_id uuid,
  p_substitution_id uuid,
  p_academic_year_id uuid,
  p_date date,
  p_meeting_number integer,
  p_teacher_id uuid,
  p_class_id uuid,
  p_subject_id uuid,
  p_tp_ids uuid[],
  p_learning_principles text[],
  p_learning_phases text[],
  p_material_summary text,
  p_activity_summary text,
  p_outcome_status text,
  p_next_meeting_note text,
  p_obstacle_tags text[],
  p_reflection_note text,
  p_photo_urls text[],
  p_status text,
  p_attendance jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_journal_id uuid;
BEGIN
  IF p_schedule_id IS NOT NULL THEN
    SELECT id INTO v_journal_id
    FROM public.journals
    WHERE date = p_date
      AND teacher_id = p_teacher_id
      AND schedule_id = p_schedule_id
    LIMIT 1;
  ELSE
    SELECT id INTO v_journal_id
    FROM public.journals
    WHERE date = p_date
      AND teacher_id = p_teacher_id
      AND schedule_id IS NULL
      AND class_id = p_class_id
      AND subject_id = p_subject_id
    LIMIT 1;
  END IF;

  IF v_journal_id IS NOT NULL THEN
    UPDATE public.journals
    SET
      substitution_id = p_substitution_id,
      academic_year_id = p_academic_year_id,
      meeting_number = p_meeting_number,
      class_id = p_class_id,
      subject_id = p_subject_id,
      tp_ids = COALESCE(p_tp_ids, '{}'),
      learning_principles = COALESCE(p_learning_principles, '{}'),
      learning_phases = COALESCE(p_learning_phases, '{}'),
      material_summary = p_material_summary,
      activity_summary = p_activity_summary,
      outcome_status = p_outcome_status,
      next_meeting_note = p_next_meeting_note,
      obstacle_tags = COALESCE(p_obstacle_tags, '{}'),
      reflection_note = p_reflection_note,
      photo_urls = COALESCE(p_photo_urls, '{}'),
      status = p_status,
      updated_at = now()
    WHERE id = v_journal_id;
  ELSE
    INSERT INTO public.journals (
      schedule_id,
      substitution_id,
      academic_year_id,
      date,
      meeting_number,
      teacher_id,
      class_id,
      subject_id,
      tp_ids,
      learning_principles,
      learning_phases,
      material_summary,
      activity_summary,
      outcome_status,
      next_meeting_note,
      obstacle_tags,
      reflection_note,
      photo_urls,
      status
    )
    VALUES (
      p_schedule_id,
      p_substitution_id,
      p_academic_year_id,
      p_date,
      p_meeting_number,
      p_teacher_id,
      p_class_id,
      p_subject_id,
      COALESCE(p_tp_ids, '{}'),
      COALESCE(p_learning_principles, '{}'),
      COALESCE(p_learning_phases, '{}'),
      p_material_summary,
      p_activity_summary,
      p_outcome_status,
      p_next_meeting_note,
      COALESCE(p_obstacle_tags, '{}'),
      p_reflection_note,
      COALESCE(p_photo_urls, '{}'),
      p_status
    )
    RETURNING id INTO v_journal_id;
  END IF;

  DELETE FROM public.journal_attendance
  WHERE journal_id = v_journal_id;

  IF p_attendance IS NOT NULL AND jsonb_array_length(p_attendance) > 0 THEN
    INSERT INTO public.journal_attendance (journal_id, student_id, status, note)
    SELECT
      v_journal_id,
      (item->>'student_id')::uuid,
      item->>'status',
      COALESCE(item->>'note', '')
    FROM jsonb_array_elements(p_attendance) AS item;
  END IF;

  RETURN v_journal_id;
END;
$$;
