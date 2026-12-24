-- ============================================================================
-- Migration: 007_complete_sma_subjects.sql
-- Idempoten & Non-Destruktif.
-- Melengkapi referensi seluruh mata pelajaran jenjang SMA (Kurikulum Merdeka
-- Fase E & F: Wajib, Peminatan IPA/IPS/Bahasa, Tingkat Lanjut, Mulok & BK).
-- ============================================================================

INSERT INTO public.subjects (code, name, group_name)
VALUES
  -- Kelompok Mata Pelajaran Wajib
  ('PAI', 'Pendidikan Agama Islam dan Budi Pekerti', 'Wajib'),
  ('PAK', 'Pendidikan Agama Kristen dan Budi Pekerti', 'Wajib'),
  ('PAKAT', 'Pendidikan Agama Katolik dan Budi Pekerti', 'Wajib'),
  ('PAH', 'Pendidikan Agama Hindu dan Budi Pekerti', 'Wajib'),
  ('PAB', 'Pendidikan Agama Buddha dan Budi Pekerti', 'Wajib'),
  ('PAKH', 'Pendidikan Agama Khonghucu dan Budi Pekerti', 'Wajib'),
  ('PANC', 'Pendidikan Pancasila', 'Wajib'),
  ('BIN', 'Bahasa Indonesia', 'Wajib'),
  ('MAT', 'Matematika', 'Wajib'),
  ('SEJ', 'Sejarah', 'Wajib'),
  ('BIG', 'Bahasa Inggris', 'Wajib'),
  ('PJOK', 'Pendidikan Jasmani, Olahraga, dan Kesehatan', 'Wajib'),
  ('INF', 'Informatika', 'Wajib'),
  ('SBD', 'Seni Budaya', 'Wajib'),
  ('SRUP', 'Seni Rupa', 'Wajib'),
  ('SMUS', 'Seni Musik', 'Wajib'),
  ('STAR', 'Seni Tari', 'Wajib'),
  ('STEA', 'Seni Teater', 'Wajib'),
  ('PKWU', 'Prakarya dan Kewirausahaan', 'Wajib'),
  ('BJW', 'Bahasa Jawa', 'Muatan Lokal'),
  ('BMD', 'Bahasa Madura', 'Muatan Lokal'),
  ('KKA', 'Koding dan Kecerdasan Artifisial', 'Pilihan'),
  ('BK', 'Bimbingan dan Konseling', 'Pengembangan Diri'),

  -- Kelompok Mata Pelajaran Pilihan / Peminatan
  ('FIS', 'Fisika', 'Peminatan'),
  ('KIM', 'Kimia', 'Peminatan'),
  ('BIO', 'Biologi', 'Peminatan'),
  ('EKO', 'Ekonomi', 'Peminatan'),
  ('SOS', 'Sosiologi', 'Peminatan'),
  ('GEO', 'Geografi', 'Peminatan'),
  ('ANT', 'Antropologi', 'Peminatan'),
  ('BAR', 'Bahasa Arab', 'Peminatan'),
  ('BJP', 'Bahasa Jepang', 'Peminatan'),
  ('BJR', 'Bahasa Jerman', 'Peminatan'),
  ('BMN', 'Bahasa Mandarin', 'Peminatan'),
  ('BPR', 'Bahasa Prancis', 'Peminatan'),
  ('BKR', 'Bahasa Korea', 'Peminatan'),

  -- Kelompok Mata Pelajaran Tingkat Lanjut
  ('MATL', 'Matematika Tingkat Lanjut', 'Tingkat Lanjut'),
  ('BINL', 'Bahasa Indonesia Tingkat Lanjut', 'Tingkat Lanjut'),
  ('BIGL', 'Bahasa Inggris Tingkat Lanjut', 'Tingkat Lanjut'),
  ('FISL', 'Fisika Tingkat Lanjut', 'Tingkat Lanjut'),
  ('KIML', 'Kimia Tingkat Lanjut', 'Tingkat Lanjut'),
  ('BIOL', 'Biologi Tingkat Lanjut', 'Tingkat Lanjut'),
  ('INFL', 'Informatika Tingkat Lanjut', 'Tingkat Lanjut'),
  ('EKOL', 'Ekonomi Tingkat Lanjut', 'Tingkat Lanjut'),
  ('SOSL', 'Sosiologi Tingkat Lanjut', 'Tingkat Lanjut'),
  ('GEOL', 'Geografi Tingkat Lanjut', 'Tingkat Lanjut'),
  ('SEJL', 'Sejarah Tingkat Lanjut', 'Tingkat Lanjut'),
  ('ANTL', 'Antropologi Tingkat Lanjut', 'Tingkat Lanjut')
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  group_name = EXCLUDED.group_name;
