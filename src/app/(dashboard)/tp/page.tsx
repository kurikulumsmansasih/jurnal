import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { TpManager } from "@/components/tp/tp-manager";
import type { Subject } from "@/types/database";

export const metadata = {
  title: "Bank TP / ATP",
};

export default async function TpPage() {
  const profile = await requireProfile(["guru", "waka_kurikulum"]);
  const supabase = await createClient();

  const [{ data: activeYear }, { data: subjects }, { data: tps }, { data: adminProfiles }] =
    await Promise.all([
      supabase
        .from("academic_years")
        .select("id")
        .eq("is_active", true)
        .maybeSingle(),
      supabase
        .from("subjects")
        .select("id, code, name, group_name")
        .order("name"),
      supabase
        .from("learning_objectives")
        .select(
          "id, academic_year_id, teacher_id, subject_id, grade_level, code, description, atp_order, atp_title, is_active, created_at, subjects(id, name, code)"
        )
        .eq("teacher_id", profile.id)
        .order("created_at", { ascending: false }),
      supabase.from("profiles").select("id").eq("role", "admin"),
    ]);

  const allSubjects = (subjects ?? []) as Subject[];
  const assignedIds = profile.subject_ids ?? [];
  const visibleSubjects =
    assignedIds.length > 0
      ? allSubjects.filter((s) => assignedIds.includes(s.id))
      : allSubjects;

  const adminIds = (adminProfiles ?? []).map((a) => a.id);
  const { data: schoolTemplatesRaw } =
    activeYear && adminIds.length > 0
      ? await supabase
          .from("learning_objectives")
          .select(
            "id, academic_year_id, teacher_id, subject_id, grade_level, code, description, atp_order, atp_title, is_active, created_at, subjects(id, name, code)"
          )
          .eq("academic_year_id", activeYear.id)
          .in("teacher_id", adminIds)
          .eq("is_active", true)
      : { data: [] };

  const schoolTemplates =
    assignedIds.length > 0
      ? (schoolTemplatesRaw ?? []).filter((t) =>
          assignedIds.includes(t.subject_id)
        )
      : (schoolTemplatesRaw ?? []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Bank TP / ATP</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Kelola Tujuan Pembelajaran Anda atau gunakan Template TP Sekolah yang disiapkan Admin.
        </p>
      </div>
      <TpManager
        teacherId={profile.id}
        academicYearId={activeYear?.id ?? null}
        subjects={visibleSubjects}
        initialTps={(tps ?? []) as never[]}
        schoolTemplates={schoolTemplates as never[]}
      />
    </div>
  );
}
