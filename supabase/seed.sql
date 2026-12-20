-- ============================================================================
-- Seed Data Contoh Aman — JURNAL SMA Negeri 1 Sumberasih
-- Jalankan setelah 001_initial_schema.sql
-- ============================================================================

-- 1. Profil Sekolah
insert into public.schools (name, npsn, address, district, regency, province, headmaster_name, headmaster_nip, letterhead_text)
select
  'SMA Negeri 1 Sumberasih',
  '20546500',
  'Jl. Raya Sumberasih No. 1, Sumberasih',
  'Kecamatan Sumberasih',
  'Kabupaten Probolinggo',
  'Jawa Timur',
  'Drs. H. Ahmad Fauzi, M.Pd.',
  '196805121994031008',
  E'PEMERINTAH PROVINSI JAWA TIMUR\nDINAS PENDIDIKAN\nSMA NEGERI 1 SUMBERASIH\nJl. Raya Sumberasih, Kec. Sumberasih, Kab. Probolinggo'
where not exists (select 1 from public.schools);

-- 2. Tahun Ajaran & Semester Aktif
with ay as (
  insert into public.academic_years (name, semester, start_date, end_date, lock_day_of_month, is_active)
  select '2026/2027', 'ganjil', '2026-07-13', '2026-12-20', 3, true
  where not exists (select 1 from public.academic_years where is_active = true)
  returning id
),
active_ay as (
  select id from ay
  union all
  select id from public.academic_years where is_active = true limit 1
)
-- 3. Jam Pelajaran (1 - 10 + istirahat)
insert into public.lesson_hours (academic_year_id, slot_number, label, start_time, end_time, is_break)
select active_ay.id, v.slot_number, v.label, v.start_time::time, v.end_time::time, v.is_break
from active_ay
cross join (
  values
    (1, 'Jam ke-1', '07:00', '07:45', false),
    (2, 'Jam ke-2', '07:45', '08:30', false),
    (3, 'Jam ke-3', '08:30', '09:15', false),
    (4, 'Istirahat 1', '09:15', '09:30', true),
    (5, 'Jam ke-4', '09:30', '10:15', false),
    (6, 'Jam ke-5', '10:15', '11:00', false),
    (7, 'Jam ke-6', '11:00', '11:45', false),
    (8, 'Istirahat 2 / Dzuhur', '11:45', '12:15', true),
    (9, 'Jam ke-7', '12:15', '13:00', false),
    (10, 'Jam ke-8', '13:00', '13:45', false)
) as v(slot_number, label, start_time, end_time, is_break)
on conflict (academic_year_id, slot_number) do nothing;

-- 4. Mata Pelajaran
insert into public.subjects (code, name, group_name)
values
  ('MAT', 'Matematika', 'Umum'),
  ('BIN', 'Bahasa Indonesia', 'Umum'),
  ('BIG', 'Bahasa Inggris', 'Umum'),
  ('INF', 'Informatika', 'Pilihan'),
  ('FIS', 'Fisika', 'MIPA'),
  ('BIO', 'Biologi', 'MIPA'),
  ('PAI', 'Pendidikan Agama Islam', 'Umum'),
  ('PJOK', 'Pendidikan Jasmani, Olahraga & Kesehatan', 'Umum')
on conflict (code) do nothing;

-- 5. Kelas X-1 s.d. X-3
with active_ay as (
  select id from public.academic_years where is_active = true limit 1
)
insert into public.classes (academic_year_id, name, grade_level)
select active_ay.id, c.name, c.grade_level
from active_ay
cross join (
  values
    ('X-1', 'X'),
    ('X-2', 'X'),
    ('X-3', 'X')
) as c(name, grade_level)
on conflict (academic_year_id, name) do nothing;

-- 6. Siswa Dummy per Kelas (X-1 s.d. X-3)
do $$
declare
  v_class record;
  v_names text[] := array[
    'Aditya Pratama', 'Aulia Rahmawati', 'Bagus Santoso', 'Citra Dewi Lestari',
    'Dimas Saputra', 'Eka Putri Wulandari', 'Fajar Nugroho', 'Gita Permata Sari',
    'Hendra Wijaya', 'Intan Nuraini'
  ];
  v_i integer;
  v_prefix text;
begin
  for v_class in select id, name from public.classes where name in ('X-1', 'X-2', 'X-3') loop
    if not exists (select 1 from public.students where class_id = v_class.id) then
      v_prefix := replace(v_class.name, '-', '');
      for v_i in 1..array_length(v_names, 1) loop
        insert into public.students (class_id, nis, nisn, full_name, gender, is_active)
        values (
          v_class.id,
          v_prefix || lpad(v_i::text, 3, '0'),
          '009' || v_prefix || lpad(v_i::text, 4, '0'),
          v_names[v_i] || ' (' || v_class.name || ')',
          case when v_i % 2 = 0 then 'P' else 'L' end,
          true
        );
      end loop;
    end if;
  end loop;
end $$;

-- 7. Catatan Jadwal & TP Contoh:
-- Setelah Anda mendaftarkan akun pertama di Supabase Auth (mis. melalui /login atau Supabase Dashboard),
-- jalankan query berikut di SQL Editor untuk menjadikan akun tersebut Admin & mengisi jadwal contoh:
--
--   update public.profiles set role = 'admin', full_name = 'Admin Kurikulum' where email = 'admin@smansasihsmart.online';
--
--   -- Opsional: buat jadwal & TP contoh untuk user pertama yang ada di profiles:
--   do $$
--   declare
--     v_teacher uuid;
--     v_ay uuid;
--     v_sub uuid;
--     v_c1 uuid;
--     v_c2 uuid;
--   begin
--     select id into v_teacher from public.profiles limit 1;
--     select id into v_ay from public.academic_years where is_active = true limit 1;
--     select id into v_sub from public.subjects where code = 'MAT' limit 1;
--     select id into v_c1 from public.classes where name = 'X-1' limit 1;
--     select id into v_c2 from public.classes where name = 'X-2' limit 1;
--     if v_teacher is not null and v_ay is not null and v_sub is not null then
--       insert into public.learning_objectives (academic_year_id, teacher_id, subject_id, grade_level, code, description)
--       values
--         (v_ay, v_teacher, v_sub, 'X', 'MAT-X.1', 'Peserta didik mampu menggeneralisasi sifat-sifat operasi bilangan berpangkat (eksponen).'),
--         (v_ay, v_teacher, v_sub, 'X', 'MAT-X.2', 'Peserta didik mampu menyelesaikan masalah kontekstual yang berkaitan dengan barisan dan deret.');
--       insert into public.schedules (academic_year_id, teacher_id, subject_id, class_id, day_of_week, lesson_hour_start, lesson_hour_end)
--       values
--         (v_ay, v_teacher, v_sub, v_c1, 1, 1, 2),
--         (v_ay, v_teacher, v_sub, v_c2, 1, 3, 5);
--     end if;
--   end $$;
