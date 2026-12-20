-- ============================================================================
-- JURNAL — Sistem Jurnal Mengajar Elektronik & Aktivitas Kelas
-- SMA Negeri 1 Sumberasih (Kec. Sumberasih, Kab. Probolinggo)
-- Migration: 001_initial_schema.sql
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. MASTER & KONFIGURASI SEKOLAH
-- ----------------------------------------------------------------------------

create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'SMA Negeri 1 Sumberasih',
  npsn text not null default '20546500',
  address text not null default 'Jl. Raya Sumberasih, Kec. Sumberasih',
  district text not null default 'Kecamatan Sumberasih',
  regency text not null default 'Kabupaten Probolinggo',
  province text not null default 'Jawa Timur',
  headmaster_name text not null default 'Kepala Sekolah',
  headmaster_nip text not null default '-',
  logo_url text,
  letterhead_text text default 'PEMERINTAH PROVINSI JAWA TIMUR\nDINAS PENDIDIKAN\nSMA NEGERI 1 SUMBERASIH',
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  nip_nuptk text,
  email text not null default '',
  role text not null default 'guru' check (role in ('guru', 'guru_piket', 'waka_kurikulum', 'kepala_sekolah', 'admin')),
  avatar_url text,
  signature_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  semester text not null check (semester in ('ganjil', 'genap')),
  start_date date not null,
  end_date date not null,
  lock_day_of_month integer not null default 3 check (lock_day_of_month between 1 and 28),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lesson_hours (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  slot_number integer not null check (slot_number >= 1),
  label text not null,
  start_time time not null,
  end_time time not null,
  is_break boolean not null default false,
  unique (academic_year_id, slot_number)
);

create table if not exists public.academic_calendar (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  date date not null,
  type text not null check (type in ('efektif', 'libur', 'ujian', 'kegiatan')),
  description text not null default '',
  unique (academic_year_id, date)
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  name text not null,
  grade_level text not null,
  homeroom_teacher_id uuid references public.profiles(id) on delete set null,
  unique (academic_year_id, name)
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  group_name text not null default 'Umum'
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  nis text,
  nisn text,
  full_name text not null,
  gender text not null default 'L' check (gender in ('L', 'P')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_students_class_active on public.students(class_id, is_active);

-- ----------------------------------------------------------------------------
-- 2. JADWAL, BANK TP/ATP, INVAL & JURNAL
-- ----------------------------------------------------------------------------

create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  day_of_week integer not null check (day_of_week between 1 and 6),
  lesson_hour_start integer not null check (lesson_hour_start >= 1),
  lesson_hour_end integer not null check (lesson_hour_end >= lesson_hour_start),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_schedules_teacher_day on public.schedules(teacher_id, day_of_week, is_active);
create index if not exists idx_schedules_class_day on public.schedules(class_id, day_of_week, is_active);

create table if not exists public.learning_objectives (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  grade_level text not null,
  code text not null,
  description text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_tp_teacher_subject on public.learning_objectives(teacher_id, subject_id, grade_level, is_active);

create table if not exists public.journal_substitutions (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.schedules(id) on delete cascade,
  date date not null,
  absent_teacher_id uuid not null references public.profiles(id) on delete cascade,
  substitute_teacher_id uuid references public.profiles(id) on delete set null,
  reason text not null default '',
  task_instruction text not null default '',
  status text not null default 'assigned' check (status in ('pending', 'assigned', 'completed', 'cancelled')),
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (schedule_id, date)
);

create table if not exists public.journals (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid references public.schedules(id) on delete set null,
  substitution_id uuid references public.journal_substitutions(id) on delete set null,
  academic_year_id uuid not null references public.academic_years(id) on delete restrict,
  date date not null,
  meeting_number integer not null default 1 check (meeting_number >= 1),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  tp_ids uuid[] not null default '{}',
  learning_principles text[] not null default '{}',
  learning_phases text[] not null default '{}',
  material_summary text not null default '',
  activity_summary text not null default '',
  outcome_status text not null default 'tercapai' check (outcome_status in ('tercapai', 'sebagian', 'perlu_penguatan')),
  next_meeting_note text default '',
  obstacle_tags text[] not null default '{}',
  reflection_note text default '',
  photo_urls text[] not null default '{}',
  status text not null default 'submitted' check (status in ('draft', 'submitted', 'validated')),
  is_locked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_journals_unique_session
  on public.journals (date, schedule_id, teacher_id)
  where schedule_id is not null;

create index if not exists idx_journals_date on public.journals(date);
create index if not exists idx_journals_teacher_date on public.journals(teacher_id, date desc);
create index if not exists idx_journals_class_subject on public.journals(class_id, subject_id, date desc);

-- Sparse attendance storage: hanya menyimpan siswa yang TIDAK hadir
create table if not exists public.journal_attendance (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.journals(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null check (status in ('sakit', 'izin', 'alpa', 'dispensasi')),
  note text default '',
  unique (journal_id, student_id)
);

create index if not exists idx_journal_attendance_student on public.journal_attendance(student_id, status);

create table if not exists public.journal_feedback (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid references public.journals(id) on delete cascade,
  teacher_id uuid references public.profiles(id) on delete cascade,
  period_month text, -- format YYYY-MM
  author_id uuid not null references public.profiles(id) on delete cascade,
  note text not null default '',
  is_validation boolean not null default false,
  signature_url text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. TRIGGERS (updated_at & auto profile creation)
-- ----------------------------------------------------------------------------

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_schools_updated_at on public.schools;
create trigger trg_schools_updated_at before update on public.schools
for each row execute function public.handle_updated_at();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
for each row execute function public.handle_updated_at();

drop trigger if exists trg_academic_years_updated_at on public.academic_years;
create trigger trg_academic_years_updated_at before update on public.academic_years
for each row execute function public.handle_updated_at();

drop trigger if exists trg_journals_updated_at on public.journals;
create trigger trg_journals_updated_at before update on public.journals
for each row execute function public.handle_updated_at();

-- Auto-create profile when auth.users row is inserted (strictly defaults to 'guru')
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'guru@smansasihsmart.online'), '@', 1)),
    coalesce(new.email, ''),
    'guru',
    true
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 4. HELPER FUNCTIONS FOR RLS & ANALYTICS
-- ----------------------------------------------------------------------------

create or replace function public.current_user_role()
returns text
language sql
stable
security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active = true limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

create or replace function public.is_leadership_or_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select coalesce(public.current_user_role() in ('waka_kurikulum', 'kepala_sekolah', 'admin'), false);
$$;

create or replace function public.is_piket_or_above()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select coalesce(public.current_user_role() in ('guru_piket', 'waka_kurikulum', 'kepala_sekolah', 'admin'), false);
$$;

create or replace function public.is_journal_within_lock_period(p_academic_year_id uuid, p_date date)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select case
    when public.is_admin() then true
    else (
      select
        case
          when current_date <= (date_trunc('month', p_date)::date + interval '1 month' + ((ay.lock_day_of_month - 1) || ' days')::interval)::date
            then true
          else false
        end
      from public.academic_years ay
      where ay.id = p_academic_year_id
    )
  end;
$$;

-- RPC: Statistik keterisian jurnal hari ini
create or replace function public.get_today_journal_stats(p_date date default current_date)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_dow integer;
  v_total_schedules integer := 0;
  v_filled_journals integer := 0;
  v_draft_journals integer := 0;
  v_substitutions integer := 0;
begin
  -- ISO day of week: 1=Mon .. 7=Sun
  v_dow := extract(isodow from p_date)::integer;

  select count(*) into v_total_schedules
  from public.schedules s
  join public.academic_years ay on ay.id = s.academic_year_id and ay.is_active = true
  where s.day_of_week = v_dow and s.is_active = true;

  select
    count(*) filter (where j.status in ('submitted', 'validated')),
    count(*) filter (where j.status = 'draft')
  into v_filled_journals, v_draft_journals
  from public.journals j
  where j.date = p_date;

  select count(*) into v_substitutions
  from public.journal_substitutions js
  where js.date = p_date and js.status <> 'cancelled';

  return jsonb_build_object(
    'date', p_date,
    'day_of_week', v_dow,
    'total_schedules', v_total_schedules,
    'filled_journals', v_filled_journals,
    'draft_journals', v_draft_journals,
    'substitutions', v_substitutions,
    'completion_rate', case when v_total_schedules > 0 then round((v_filled_journals::numeric / v_total_schedules::numeric) * 100, 1) else 0 end
  );
end;
$$;

-- RPC: Deteksi dini siswa Alpa >= 2 mapel di hari yang sama
create or replace function public.get_early_absent_alerts(p_date date default current_date)
returns table (
  student_id uuid,
  student_name text,
  nis text,
  class_name text,
  alpa_count bigint,
  subjects text[]
)
language sql
stable
security definer set search_path = public
as $$
  select
    st.id as student_id,
    st.full_name as student_name,
    st.nis,
    c.name as class_name,
    count(ja.id) as alpa_count,
    array_agg(sub.name order by sub.name) as subjects
  from public.journal_attendance ja
  join public.journals j on j.id = ja.journal_id
  join public.students st on st.id = ja.student_id
  join public.classes c on c.id = st.class_id
  join public.subjects sub on sub.id = j.subject_id
  where j.date = p_date
    and ja.status = 'alpa'
  group by st.id, st.full_name, st.nis, c.name
  having count(ja.id) >= 2
  order by count(ja.id) desc, c.name, st.full_name;
$$;

-- RPC: Rekap pola kendala kelas per rentang tanggal
create or replace function public.get_obstacle_patterns(p_start date, p_end date)
returns table (
  tag text,
  total bigint
)
language sql
stable
security definer set search_path = public
as $$
  select
    t.tag,
    count(*) as total
  from public.journals j,
  lateral unnest(j.obstacle_tags) as t(tag)
  where j.date between p_start and p_end
    and j.status in ('submitted', 'validated')
  group by t.tag
  order by total desc;
$$;

-- ----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------

alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.academic_years enable row level security;
alter table public.lesson_hours enable row level security;
alter table public.academic_calendar enable row level security;
alter table public.classes enable row level security;
alter table public.subjects enable row level security;
alter table public.students enable row level security;
alter table public.schedules enable row level security;
alter table public.learning_objectives enable row level security;
alter table public.journal_substitutions enable row level security;
alter table public.journals enable row level security;
alter table public.journal_attendance enable row level security;
alter table public.journal_feedback enable row level security;

-- SCHOOLS: semua user terautentikasi bisa baca; hanya admin bisa ubah
create policy "schools_select_auth" on public.schools for select to authenticated using (true);
create policy "schools_admin_all" on public.schools for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- PROFILES: semua user terautentikasi bisa baca; user hanya bisa edit profil sendiri (tanpa ubah role/is_active); admin bebas
create policy "profiles_select_auth" on public.profiles for select to authenticated using (true);
create policy "profiles_update_self" on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select role from public.profiles where id = auth.uid())
    and is_active = (select is_active from public.profiles where id = auth.uid())
  );
create policy "profiles_admin_all" on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- MASTER DATA (academic_years, lesson_hours, academic_calendar, classes, subjects, students, schedules)
-- Semua user terautentikasi dapat membaca; hanya admin dapat mengubah
create policy "ay_select" on public.academic_years for select to authenticated using (true);
create policy "ay_admin" on public.academic_years for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "lh_select" on public.lesson_hours for select to authenticated using (true);
create policy "lh_admin" on public.lesson_hours for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "ac_select" on public.academic_calendar for select to authenticated using (true);
create policy "ac_admin" on public.academic_calendar for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "classes_select" on public.classes for select to authenticated using (true);
create policy "classes_admin" on public.classes for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "subjects_select" on public.subjects for select to authenticated using (true);
create policy "subjects_admin" on public.subjects for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "students_select" on public.students for select to authenticated using (true);
create policy "students_admin" on public.students for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "schedules_select" on public.schedules for select to authenticated using (true);
create policy "schedules_admin" on public.schedules for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- LEARNING OBJECTIVES (Bank TP/ATP): baca semua authenticated; kelola milik sendiri atau admin
create policy "tp_select" on public.learning_objectives for select to authenticated using (true);
create policy "tp_insert_own" on public.learning_objectives for insert to authenticated
  with check (teacher_id = auth.uid() or public.is_admin());
create policy "tp_update_own" on public.learning_objectives for update to authenticated
  using (teacher_id = auth.uid() or public.is_admin())
  with check (teacher_id = auth.uid() or public.is_admin());
create policy "tp_delete_own" on public.learning_objectives for delete to authenticated
  using (teacher_id = auth.uid() or public.is_admin());

-- JOURNAL SUBSTITUTIONS (Inval): baca semua authenticated; guru_piket / pimpinan / admin dapat kelola
create policy "subs_select" on public.journal_substitutions for select to authenticated using (true);
create policy "subs_manage_piket" on public.journal_substitutions for all to authenticated
  using (public.is_piket_or_above())
  with check (public.is_piket_or_above());

-- JOURNALS:
-- Guru baca miliknya (atau semua jika pimpinan/piket/admin);
-- Guru insert/update/delete miliknya selama belum is_locked dan masih dalam periode aktif/sebelum tutup buku
create policy "journals_select" on public.journals for select to authenticated
  using (teacher_id = auth.uid() or public.is_piket_or_above());

create policy "journals_insert_own" on public.journals for insert to authenticated
  with check (
    (teacher_id = auth.uid() and public.is_journal_within_lock_period(academic_year_id, date))
    or public.is_admin()
  );

create policy "journals_update_own" on public.journals for update to authenticated
  using (
    (teacher_id = auth.uid() and is_locked = false and public.is_journal_within_lock_period(academic_year_id, date))
    or public.is_admin()
    or public.is_leadership_or_admin()
  )
  with check (
    (teacher_id = auth.uid() and is_locked = false and public.is_journal_within_lock_period(academic_year_id, date))
    or public.is_admin()
    or public.is_leadership_or_admin()
  );

create policy "journals_delete_own" on public.journals for delete to authenticated
  using (
    (teacher_id = auth.uid() and is_locked = false and public.is_journal_within_lock_period(academic_year_id, date))
    or public.is_admin()
  );

-- JOURNAL ATTENDANCE:
create policy "attendance_select" on public.journal_attendance for select to authenticated
  using (
    exists (
      select 1 from public.journals j
      where j.id = journal_id
        and (j.teacher_id = auth.uid() or public.is_piket_or_above())
    )
  );

create policy "attendance_write_own" on public.journal_attendance for all to authenticated
  using (
    exists (
      select 1 from public.journals j
      where j.id = journal_id
        and ((j.teacher_id = auth.uid() and j.is_locked = false and public.is_journal_within_lock_period(j.academic_year_id, j.date)) or public.is_admin())
    )
  )
  with check (
    exists (
      select 1 from public.journals j
      where j.id = journal_id
        and ((j.teacher_id = auth.uid() and j.is_locked = false and public.is_journal_within_lock_period(j.academic_year_id, j.date)) or public.is_admin())
    )
  );

-- JOURNAL FEEDBACK & VALIDASI:
create policy "feedback_select" on public.journal_feedback for select to authenticated
  using (
    teacher_id = auth.uid()
    or exists (select 1 from public.journals j where j.id = journal_id and j.teacher_id = auth.uid())
    or public.is_leadership_or_admin()
  );

create policy "feedback_write_leadership" on public.journal_feedback for all to authenticated
  using (public.is_leadership_or_admin())
  with check (public.is_leadership_or_admin());

-- ----------------------------------------------------------------------------
-- 6. SUPABASE STORAGE BUCKETS & POLICIES
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values
  ('journal-photos', 'journal-photos', true),
  ('signatures', 'signatures', true),
  ('school-assets', 'school-assets', true)
on conflict (id) do nothing;

-- journal-photos: authenticated dapat melihat; upload/hapus di folder userId sendiri
create policy "journal_photos_read" on storage.objects for select to authenticated
  using (bucket_id = 'journal-photos');

create policy "journal_photos_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'journal-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "journal_photos_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'journal-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- signatures: authenticated dapat melihat; upload/update/hapus hanya folder userId sendiri atau admin
create policy "signatures_read" on storage.objects for select to authenticated
  using (bucket_id = 'signatures');

create policy "signatures_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'signatures' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "signatures_update" on storage.objects for update to authenticated
  using (bucket_id = 'signatures' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "signatures_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'signatures' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- school-assets: public read (untuk kop PDF & logo sekolah); hanya admin yang dapat kelola
create policy "school_assets_read" on storage.objects for select to public
  using (bucket_id = 'school-assets');

create policy "school_assets_admin_write" on storage.objects for all to authenticated
  using (bucket_id = 'school-assets' and public.is_admin())
  with check (bucket_id = 'school-assets' and public.is_admin());
