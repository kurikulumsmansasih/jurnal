import { getActiveAcademicYear, requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getTodayWibDate } from "@/lib/utils/date";
import {
  LaporanClient,
  type ReportJournalRow,
} from "@/components/laporan/laporan-client";
import type { JournalStatus, School } from "@/types/database";

export const metadata = {
  title: "Laporan & Ekspor PDF / Excel",
};

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const profile = await requireProfile();
  const params = await searchParams;
  const supabase = await createClient();
  const defaultMonth = getTodayWibDate().slice(0, 7);
  const activeMonth = params.month !== undefined ? params.month : defaultMonth;

  const isLeadership =
    profile.role === "kepala_sekolah" ||
    profile.role === "waka_kurikulum" ||
    profile.role === "admin";

  const journalQuery = supabase
    .from("journals")
    .select(
      "id, date, meeting_number, teacher_id, class_id, tp_ids, learning_principles, learning_phases, material_summary, activity_summary, outcome_status, obstacle_tags, reflection_note, photo_urls, status, profiles:teacher_id(full_name, nip_nuptk, signature_url), classes(name), subjects(name), journal_attendance(status, note, students(full_name, nis))"
    )
    .order("date", { ascending: false })
    .limit(300);

  if (activeMonth && /^\d{4}-\d{2}$/.test(activeMonth)) {
    const [y, m] = activeMonth.split("-").map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    journalQuery
      .gte("date", `${activeMonth}-01`)
      .lte("date", `${activeMonth}-${String(lastDay).padStart(2, "0")}`);
  }

  if (!isLeadership) {
    journalQuery.eq("teacher_id", profile.id);
  }

  const activeYear = await getActiveAcademicYear();
  const classesQuery = supabase.from("classes").select("id, name").order("name");
  if (activeYear) {
    classesQuery.eq("academic_year_id", activeYear.id);
  }

  const [
    { data: school },
    { data: journalsRaw },
    { data: teachers },
    { data: classes },
    { data: studentsRaw },
    { data: tpRows },
  ] = await Promise.all([
    supabase
      .from("schools")
      .select(
        "id, name, npsn, address, district, regency, province, headmaster_name, headmaster_nip, logo_url, letterhead_text, updated_at"
      )
      .limit(1)
      .maybeSingle(),
    journalQuery,
    supabase
      .from("profiles")
      .select("id, full_name, nip_nuptk, signature_url, role")
      .eq("is_active", true)
      .order("full_name"),
    classesQuery,
    supabase.from("students").select("class_id").eq("is_active", true),
    supabase.from("learning_objectives").select("id, code, description"),
  ]);

  const tpLabelMap = new Map<string, string>();
  for (const tp of tpRows ?? []) {
    tpLabelMap.set(tp.id as string, tp.description as string);
  }

  const classStudentCount = new Map<string, number>();
  for (const s of studentsRaw ?? []) {
    classStudentCount.set(
      s.class_id,
      (classStudentCount.get(s.class_id) ?? 0) + 1
    );
  }

  const journals: ReportJournalRow[] = (journalsRaw ?? []).map((j) => {
    const teacher = j.profiles as unknown as {
      full_name: string;
      nip_nuptk: string | null;
      signature_url: string | null;
    } | null;
    const cls = j.classes as unknown as { name: string } | null;
    const sub = j.subjects as unknown as { name: string } | null;
    const atts = (j.journal_attendance as unknown as {
      status: string;
      note: string | null;
      students: { full_name: string; nis: string | null } | null;
    }[]) ?? [];

    return {
      id: j.id,
      date: j.date,
      meeting_number: j.meeting_number,
      teacher_id: j.teacher_id,
      teacher_name: teacher?.full_name ?? "-",
      teacher_nip: teacher?.nip_nuptk ?? null,
      teacher_signature_url: teacher?.signature_url ?? null,
      class_id: j.class_id,
      class_name: cls?.name ?? "-",
      subject_name: sub?.name ?? "-",
      material_summary: j.material_summary,
      activity_summary: j.activity_summary,
      outcome_status: j.outcome_status,
      tp_labels: ((j.tp_ids as string[] | null) ?? []).map(
        (id) => tpLabelMap.get(id) ?? id
      ),
      learning_principles: (j.learning_principles as string[] | null) ?? [],
      learning_phases: (j.learning_phases as string[] | null) ?? [],
      obstacle_tags: (j.obstacle_tags as string[] | null) ?? [],
      reflection_note: (j.reflection_note as string | null) ?? "",
      photo_urls: (j.photo_urls as string[] | null) ?? [],
      status: j.status as JournalStatus,
      student_total: classStudentCount.get(j.class_id) ?? 0,
      attendances: atts.map((a) => ({
        student_name: a.students?.full_name ?? "-",
        nis: a.students?.nis ?? null,
        status: a.status,
        note: a.note,
      })),
    };
  });

  const allProfiles = (teachers ?? []) as {
    id: string;
    full_name: string;
    nip_nuptk: string | null;
    signature_url: string | null;
    role: string;
  }[];

  const uniqueClasses = Array.from(
    new Map(
      (classes ?? []).map((c) => [c.name.trim().toUpperCase(), c])
    ).values()
  );

  const teachingProfiles = allProfiles.filter(
    (p) => p.role !== "kepala_sekolah" && p.role !== "admin"
  );
  const headmasterProfile =
    allProfiles.find((p) => p.role === "kepala_sekolah") ?? null;

  return (
    <div className="space-y-5">
      <div className="no-print">
        <h1 className="text-xl font-bold tracking-tight">
          Laporan & Ekspor Resmi
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Cetak laporan PDF ber-kop sekolah dengan QR verifikasi atau ekspor ke Excel (.xlsx).
        </p>
      </div>

      <LaporanClient
        role={profile.role}
        currentUserId={profile.id}
        school={(school as School | null) ?? null}
        headmaster={headmasterProfile}
        journals={journals}
        teachers={teachingProfiles}
        classes={uniqueClasses as { id: string; name: string }[]}
        defaultMonth={activeMonth}
      />
    </div>
  );
}
