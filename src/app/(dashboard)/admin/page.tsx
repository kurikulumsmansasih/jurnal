import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AdminPanel } from "@/components/admin/admin-panel";
import type {
  AcademicYear,
  Profile,
  School,
  SchoolClass,
  Subject,
} from "@/types/database";

export const metadata = {
  title: "Panel Admin & Master Data",
};

export default async function AdminPage() {
  const currentProfile = await requireProfile(["admin"]);
  const supabase = await createClient();

  const [
    { data: school },
    { data: academicYears },
    { data: classes },
    { data: subjects },
    { data: profiles },
    { count: schedulesCount },
    { data: students },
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
    supabase
      .from("classes")
      .select("id, academic_year_id, name, grade_level, homeroom_teacher_id")
      .order("name"),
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
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    supabase
      .from("students")
      .select("id, class_id, nis, nisn, full_name, gender, is_active, classes(name)")
      .eq("is_active", true)
      .order("full_name")
      .limit(1500),
  ]);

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
        schedulesCount={schedulesCount ?? 0}
        students={(students ?? []) as never[]}
      />
    </div>
  );
}
