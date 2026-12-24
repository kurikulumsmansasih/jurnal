-- ============================================================================
-- Migration: 006_allow_headmaster_delete_journals.sql
-- Idempoten & Non-Destruktif.
-- Memberikan izin hapus riwayat jurnal kepada admin & kepala_sekolah
-- (selain guru pemilik yang jurnalnya belum dikunci/tutup buku).
-- ============================================================================

DROP POLICY IF EXISTS "journals_delete_own" ON public.journals;
CREATE POLICY "journals_delete_own" ON public.journals FOR DELETE TO authenticated
  USING (
    (teacher_id = (select auth.uid()) AND is_locked = false AND public.is_journal_within_lock_period(academic_year_id, date))
    OR public.current_user_role() IN ('admin', 'kepala_sekolah')
  );
