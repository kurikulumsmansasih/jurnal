-- ============================================================================
-- Migration: 005_optional_settings_and_rls_notes.sql
-- Idempoten & Non-Destruktif (AMAN untuk produksi).
-- Tinjau terlebih dahulu lalu jalankan manual di Supabase SQL Editor.
-- ============================================================================

-- 1. Toggle opsional: wajib/tidaknya foto dokumentasi saat kirim jurnal
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS require_photo boolean NOT NULL DEFAULT false;

-- 2. Optimasi RLS InitPlan pada tabel utama (ganti auth.uid() -> (select auth.uid()))
--    Policy tetap menggunakan logika hak akses yang sama tanpa mengubah/menghapus data.

DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self" ON public.profiles FOR UPDATE TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (
    id = (select auth.uid())
    AND role = (SELECT role FROM public.profiles WHERE id = (select auth.uid()))
    AND is_active = (SELECT is_active FROM public.profiles WHERE id = (select auth.uid()))
  );

DROP POLICY IF EXISTS "tp_insert_own" ON public.learning_objectives;
CREATE POLICY "tp_insert_own" ON public.learning_objectives FOR INSERT TO authenticated
  WITH CHECK (teacher_id = (select auth.uid()) OR public.is_admin());

DROP POLICY IF EXISTS "tp_update_own" ON public.learning_objectives;
CREATE POLICY "tp_update_own" ON public.learning_objectives FOR UPDATE TO authenticated
  USING (teacher_id = (select auth.uid()) OR public.is_admin())
  WITH CHECK (teacher_id = (select auth.uid()) OR public.is_admin());

DROP POLICY IF EXISTS "tp_delete_own" ON public.learning_objectives;
CREATE POLICY "tp_delete_own" ON public.learning_objectives FOR DELETE TO authenticated
  USING (teacher_id = (select auth.uid()) OR public.is_admin());

DROP POLICY IF EXISTS "journals_select" ON public.journals;
CREATE POLICY "journals_select" ON public.journals FOR SELECT TO authenticated
  USING (teacher_id = (select auth.uid()) OR public.is_piket_or_above());

DROP POLICY IF EXISTS "journals_insert_own" ON public.journals;
CREATE POLICY "journals_insert_own" ON public.journals FOR INSERT TO authenticated
  WITH CHECK (
    (teacher_id = (select auth.uid()) AND public.is_journal_within_lock_period(academic_year_id, date))
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "journals_update_own" ON public.journals;
CREATE POLICY "journals_update_own" ON public.journals FOR UPDATE TO authenticated
  USING (
    (teacher_id = (select auth.uid()) AND is_locked = false AND public.is_journal_within_lock_period(academic_year_id, date))
    OR public.is_admin()
    OR public.is_leadership_or_admin()
  )
  WITH CHECK (
    (teacher_id = (select auth.uid()) AND is_locked = false AND public.is_journal_within_lock_period(academic_year_id, date))
    OR public.is_admin()
    OR public.is_leadership_or_admin()
  );

DROP POLICY IF EXISTS "journals_delete_own" ON public.journals;
CREATE POLICY "journals_delete_own" ON public.journals FOR DELETE TO authenticated
  USING (
    (teacher_id = (select auth.uid()) AND is_locked = false AND public.is_journal_within_lock_period(academic_year_id, date))
    OR public.is_admin()
  );
