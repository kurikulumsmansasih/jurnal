import { getActiveAcademicYear, requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  formatIndonesianDate,
  getIsoDayOfWeekWib,
  getTodayWibDate,
} from "@/lib/utils/date";
import {
  MonitoringDashboard,
  type EarlyAbsentAlert,
  type MonitoringJournalItem,
  type MonitoringStats,
  type ObstaclePattern,
  type UnfilledSessionItem,
} from "@/components/monitoring/monitoring-dashboard";
import type { JournalStatus, QrStatus } from "@/types/database";

export default async function MonitoringPage() {
  const profile = await requireProfile([
    "waka_kurikulum",
    "kepala_sekolah",
    "admin",
  ]);
  const supabase = await createClient();

  const today = getTodayWibDate();
  const todayDow = getIsoDayOfWeekWib();
  const [ty, tm, td] = today.split("-").map(Number);
  const thirtyDaysAgoDate = new Date(Date.UTC(ty, tm - 1, td - 30));
  const thirtyDaysAgo = thirtyDaysAgoDate.toISOString().slice(0, 10);

  const activeYear = await getActiveAcademicYear();

  const [
    { data: statsRpc },
    { data: alertsRpc },
    { data: patternsRpc },
    { data: todaySchedules },
    { data: todayJournals },
    { data: recentJournalsRaw },
  ] = await Promise.all([
    supabase.rpc("get_today_journal_stats", { p_date: today }),
    supabase.rpc("get_early_absent_alerts", { p_date: today }),
    supabase.rpc("get_obstacle_patterns", {
      p_start: thirtyDaysAgo,
      p_end: today,
    }),
    activeYear
      ? supabase
          .from("schedules")
          .select(
            "id, lesson_hour_start, lesson_hour_end, classes(name), subjects(name), profiles:teacher_id(full_name)"
          )
          .eq("academic_year_id", activeYear.id)
          .eq("day_of_week", todayDow)
          .eq("is_active", true)
          .order("lesson_hour_start")
      : Promise.resolve({ data: [] }),
    supabase
      .from("journals")
      .select("schedule_id, status")
      .eq("date", today)
      .in("status", ["submitted", "validated"]),
    supabase
      .from("journals")
      .select(
        "id, date, teacher_id, material_summary, status, is_locked, qr_verified, qr_status, qr_override_reason, is_outside_schedule, outside_schedule_reason, profiles:teacher_id(full_name), classes(name), subjects(name)"
      )
      .order("date", { ascending: false })
      .limit(20),
  ]);

  const filledSet = new Set(
    (todayJournals ?? []).map((j) => j.schedule_id as string)
  );
  const unfilledSessions: UnfilledSessionItem[] = (todaySchedules ?? [])
    .filter((s) => !filledSet.has(s.id))
    .map((s) => ({
      id: s.id,
      lesson_hour_start: s.lesson_hour_start,
      lesson_hour_end: s.lesson_hour_end,
      class_name:
        (s.classes as unknown as { name: string } | null)?.name ?? "-",
      subject_name:
        (s.subjects as unknown as { name: string } | null)?.name ?? "-",
      teacher_name:
        (s.profiles as unknown as { full_name: string } | null)?.full_name ??
        "-",
    }));

  const recentJournals: MonitoringJournalItem[] = (recentJournalsRaw ?? []).map(
    (j) => ({
      id: j.id,
      date: j.date,
      teacher_id: j.teacher_id,
      teacher_name:
        (j.profiles as unknown as { full_name: string } | null)?.full_name ??
        "-",
      class_name:
        (j.classes as unknown as { name: string } | null)?.name ?? "-",
      subject_name:
        (j.subjects as unknown as { name: string } | null)?.name ?? "-",
      material_summary: j.material_summary,
      status: j.status as JournalStatus,
      is_locked: j.is_locked,
      qr_verified: (j as { qr_verified?: boolean }).qr_verified ?? false,
      qr_status: ((j as { qr_status?: QrStatus }).qr_status ??
        "tanpa_qr") as QrStatus,
      qr_override_reason:
        (j as { qr_override_reason?: string | null }).qr_override_reason ??
        null,
      is_outside_schedule:
        (j as { is_outside_schedule?: boolean }).is_outside_schedule ?? false,
      outside_schedule_reason:
        (j as { outside_schedule_reason?: string | null })
          .outside_schedule_reason ?? null,
    })
  );

  const stats: MonitoringStats = (statsRpc as MonitoringStats | null) ?? {
    date: today,
    total_schedules: 0,
    filled_journals: 0,
    draft_journals: 0,
    substitutions: 0,
    completion_rate: 0,
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          Dashboard Eksekutif Monitoring
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          {formatIndonesianDate(today)} • Monitoring keterisian, pola kendala kelas, dan validasi bulanan.
        </p>
      </div>

      <MonitoringDashboard
        userRole={profile.role}
        authorId={profile.id}
        authorSignatureUrl={profile.signature_url}
        today={today}
        stats={stats}
        unfilledSessions={unfilledSessions}
        absentAlerts={(alertsRpc ?? []) as EarlyAbsentAlert[]}
        obstaclePatterns={(patternsRpc ?? []) as ObstaclePattern[]}
        recentJournals={recentJournals}
      />
    </div>
  );
}
