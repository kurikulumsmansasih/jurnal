-- Rekomendasi Index Tambahan untuk Optimalisasi Query & Hemat CPU/IO Supabase
-- Catatan: Jalankan secara manual di Supabase SQL Editor. Tidak mengubah/menghapus data.

-- 1. Tahun ajaran aktif (sering dipanggil hampir di setiap halaman)
CREATE INDEX IF NOT EXISTS idx_academic_years_active
  ON public.academic_years (is_active)
  WHERE is_active = true;

-- 2. Jadwal per tahun ajaran, hari, dan status aktif (dipakai di Beranda, Piket, Monitoring)
CREATE INDEX IF NOT EXISTS idx_schedules_ay_day_active
  ON public.schedules (academic_year_id, day_of_week, is_active, lesson_hour_start);

-- 3. Jurnal berdasarkan tanggal & status (dipakai di Monitoring & Piket)
CREATE INDEX IF NOT EXISTS idx_journals_date_status
  ON public.journals (date, status);

-- 4. Riwayat pertemuan terakhir per mapel & kelas (dipakai saat mengisi jurnal baru)
CREATE INDEX IF NOT EXISTS idx_journals_ay_class_subject_date
  ON public.journals (academic_year_id, class_id, subject_id, date DESC);

-- 5. Tugas inval/pengganti harian (dipakai di Beranda & Piket)
CREATE INDEX IF NOT EXISTS idx_journal_substitutions_date_sub_status
  ON public.journal_substitutions (date, substitute_teacher_id, status);

-- 6. Kehadiran siswa per jurnal (dipakai di Isi Jurnal & Laporan)
CREATE INDEX IF NOT EXISTS idx_journal_attendance_journal_id
  ON public.journal_attendance (journal_id);

-- 7. Tujuan Pembelajaran (TP/ATP) per tahun ajaran, mapel, dan tingkat
CREATE INDEX IF NOT EXISTS idx_tp_ay_subject_grade_active
  ON public.learning_objectives (academic_year_id, subject_id, grade_level, is_active, code);

-- 8. Profil aktif berdasarkan role & nama (dipakai di Piket, Laporan, Admin, Bank TP)
CREATE INDEX IF NOT EXISTS idx_profiles_active_role
  ON public.profiles (is_active, role, full_name);

-- 9. Filter status keterlaksanaan pembelajaran & riwayat guru per tahun ajaran
CREATE INDEX IF NOT EXISTS idx_journals_outcome_status
  ON public.journals (outcome_status, date DESC);

CREATE INDEX IF NOT EXISTS idx_journals_teacher_ay_date
  ON public.journals (teacher_id, academic_year_id, date DESC);

-- 10. GIN index untuk pencarian & agregasi TP/ATP pada kolom tp_ids (uuid[])
CREATE INDEX IF NOT EXISTS idx_journals_tp_ids_gin
  ON public.journals USING GIN (tp_ids);

-- 11. Optimasi RLS (catatan manual):
-- Pada Supabase Free tier, gunakan `(select auth.uid())` alih-alih `auth.uid()`
-- di dalam policy agar dievaluasi sekali per statement (InitPlan) dan hemat CPU DB.
