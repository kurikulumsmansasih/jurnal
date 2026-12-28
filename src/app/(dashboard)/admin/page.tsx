import { getActiveAcademicYear, requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AdminPanel } from "@/components/admin/admin-panel";
import {
  PiketScheduleManager,
  type PiketScheduleRow,
} from "@/components/admin/piket-schedule-manager";
import type {
  AcademicYear,
  Profile,
  School,
  SchoolClass,
  Subject,
} from "@/types/database";

export default async function AdminPage() {
  const currentProfile = await requireProfile(["admin"]);
  const supabase = await createClient();
  const activeYear = await getActiveAcademicYear();

  const classesQuery = supabase
    .from("classes")
    .select(
      "id, academic_year_id, name, grade_level, homeroom_teacher_id, qr_token, qr_updated_at"
    )
    .order("name");
  if (activeYear) {
    classesQuery.eq("academic_year_id", activeYear.id);
  }

  const studentsQuery = supabase
    .from("students")
    .select(
      "id, class_id, nis, nisn, full_name, gender, is_active, classes!inner(name, academic_year_id)"
    )
    .eq("is_active", true)
    .order("full_name")
    .limit(1500);
  if (activeYear) {
    studentsQuery.eq("classes.academic_year_id", activeYear.id);
  }

  const [
    { data: school },
    { data: academicYears },
    { data: classes },
    { data: subjects },
    { data: profiles },
    { data: schedulesRaw },
    { data: students },
    { data: piketSchedulesRaw },
  ] = await Promise.all([
    supabase
      .from("schools")
      .select(
        "id, name, npsn, address, district, regency, province, headmaster_name, headmaster_nip, logo_url, letterhead_text, updated_at"
      )
      .limit(1)
      .maybeSingle(),
    supabase
      .from("academic_years")
      .select(
        "id, name, semester, start_date, end_date, lock_day_of_month, is_active, created_at, updated_at"
      )
      .order("start_date", { ascending: false }),
    classesQuery,
    supabase
      .from("subjects")
      .select("id, code, name, group_name")
      .order("name"),
    supabase
      .from("profiles")
      .select(
        "id, full_name, nip_nuptk, email, role, subject_ids, avatar_url, signature_url, is_active, created_at, updated_at"
      )
      .order("full_name"),
    supabase
      .from("schedules")
      .select(
        "id, academic_year_id, teacher_id, subject_id, class_id, day_of_week, lesson_hour_start, lesson_hour_end, is_active, profiles:teacher_id(full_name, email), subjects(code, name), classes(name)"
      )
      .eq("is_active", true)
      .order("day_of_week")
      .order("lesson_hour_start")
      .limit(1000),
    studentsQuery,
    activeYear
      ? supabase
          .from("piket_schedules")
          .select(
            "id, academic_year_id, day_of_week, teacher_id, is_active, profiles:teacher_id(id, full_name)"
          )
          .eq("academic_year_id", activeYear.id)
          .order("day_of_week")
      : Promise.resolve({ data: [] }),
  ]);

  const schedules = (schedulesRaw ?? []) as never[];
  const piketTeachers = ((profiles ?? []) as Profile[])
    .filter((p) => p.is_active)
    .map((p) => ({ id: p.id, full_name: p.full_name }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          Master Data & Pengaturan Admin
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Kelola profil sekolah, kelas, mata pelajaran, import massal siswa & jadwal, serta role pengguna.
        </p>
      </div>
      <AdminPanel
        currentUserId={currentProfile.id}
        school={(school as School | null) ?? null}
        academicYears={(academicYears ?? []) as AcademicYear[]}
        classes={(classes ?? []) as SchoolClass[]}
        subjects={(subjects ?? []) as Subject[]}
        profiles={(profiles ?? []) as Profile[]}
        schedules={schedules}
        schedulesCount={schedules.length}
        students={(students ?? []) as never[]}
      />
      <PiketScheduleManager
        academicYearId={activeYear?.id ?? null}
        teachers={piketTeachers}
        initialSchedules={(piketSchedulesRaw ?? []) as unknown as PiketScheduleRow[]}
      />
    </div>
  );
}
