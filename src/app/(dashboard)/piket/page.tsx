import { getActiveAcademicYear, requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  formatIndonesianDate,
  getIsoDayOfWeekWib,
  getTodayWibDate,
} from "@/lib/utils/date";
import {
  PiketClient,
  type PiketScheduleItem,
  type PiketSubstitutionItem,
} from "@/components/piket/piket-client";

export default async function PiketPage() {
  const profile = await requireProfile([
    "guru",
    "guru_piket",
    "waka_kurikulum",
    "kepala_sekolah",
    "admin",
  ]);
  const supabase = await createClient();

  const today = getTodayWibDate();
  const todayDow = getIsoDayOfWeekWib();

  const activeYear = await getActiveAcademicYear();

  const [
    { data: schedules },
    { data: journals },
    { data: substitutions },
    { data: teachers },
    { data: piketToday },
  ] = await Promise.all([
    activeYear
      ? supabase
          .from("schedules")
          .select(
            "id, lesson_hour_start, lesson_hour_end, teacher_id, classes(id, name), subjects(id, name), profiles:teacher_id(id, full_name)"
          )
          .eq("academic_year_id", activeYear.id)
          .eq("day_of_week", todayDow)
          .eq("is_active", true)
          .order("lesson_hour_start")
      : Promise.resolve({ data: [] }),
    supabase
      .from("journals")
      .select("schedule_id, status")
      .eq("date", today),
    supabase
      .from("journal_substitutions")
      .select("id, schedule_id, substitute_teacher_id, reason, task_instruction, status")
      .eq("date", today)
      .neq("status", "cancelled"),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("is_active", true)
      .order("full_name"),
    activeYear
      ? supabase
          .from("piket_schedules")
          .select("id, teacher_id, profiles:teacher_id(id, full_name)")
          .eq("academic_year_id", activeYear.id)
          .eq("day_of_week", todayDow)
          .eq("is_active", true)
      : Promise.resolve({ data: [] }),
  ]);

  const piketNames = (
    (piketToday ?? []) as unknown as {
      id: string;
      teacher_id: string;
      profiles: { id: string; full_name: string } | null;
    }[]
  )
    .map((p) => p.profiles?.full_name)
    .filter((n): n is string => Boolean(n));

  const isOnDutyToday = (piketToday ?? []).some(
    (p: { teacher_id: string }) => p.teacher_id === profile.id
  );

  const journalScheduleIds = (journals ?? [])
    .filter((j) => j.status === "submitted" || j.status === "validated")
    .map((j) => j.schedule_id as string);
  const draftScheduleIds = (journals ?? [])
    .filter((j) => j.status === "draft")
    .map((j) => j.schedule_id as string);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          Guru Piket & Pengaturan Inval
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          {formatIndonesianDate(today)} • Pantau keterisian jam berjalan dan tetapkan guru pengganti.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
            <strong>Jadwal Piket Hari Ini:</strong>{" "}
            {piketNames.length > 0
              ? piketNames.join(", ")
              : "Belum diatur oleh admin"}
          </span>
          {isOnDutyToday && (
            <span className="rounded-lg bg-emerald-100 px-2.5 py-1 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              Anda bertugas piket hari ini
            </span>
          )}
        </div>
      </div>
      <PiketClient
        date={today}
        recorderId={profile.id}
        schedules={(schedules ?? []) as unknown as PiketScheduleItem[]}
        journalScheduleIds={journalScheduleIds}
        draftScheduleIds={draftScheduleIds}
        substitutions={(substitutions ?? []) as PiketSubstitutionItem[]}
        teachers={(teachers ?? []) as { id: string; full_name: string }[]}
      />
    </div>
  );
}
