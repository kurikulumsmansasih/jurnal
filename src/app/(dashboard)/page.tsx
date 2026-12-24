import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileEdit,
  LayoutDashboard,
  PlusCircle,
  UserCheck,
} from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  formatIndonesianDate,
  getIsoDayOfWeekWib,
  getPreviousWorkdayDate,
  getTodayWibDate,
} from "@/lib/utils/date";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OfflineSyncBanner } from "@/components/jurnal/offline-sync-banner";

export const metadata = {
  title: "Beranda — Jadwal Hari Ini",
};

interface ScheduleRow {
  id: string;
  day_of_week: number;
  lesson_hour_start: number;
  lesson_hour_end: number;
  class_id: string;
  subject_id: string;
  classes: { id: string; name: string; grade_level: string } | null;
  subjects: { id: string; name: string; code: string } | null;
}

export default async function BerandaPage() {
  const profile = await requireProfile();
  if (profile.role === "admin" || profile.role === "kepala_sekolah") {
    redirect("/monitoring");
  }
  const supabase = await createClient();

  const today = getTodayWibDate();
  const todayDow = getIsoDayOfWeekWib();
  const yesterday = getPreviousWorkdayDate(today);
  const yesterdayDow = getIsoDayOfWeekWib(new Date(`${yesterday}T12:00:00+07:00`));

  const { data: activeYear } = await supabase
    .from("academic_years")
    .select("id, name, semester")
    .eq("is_active", true)
    .maybeSingle();

  const [
    { data: lessonHours },
    { data: todaySchedulesRaw },
    { data: todayInvalRaw },
    { data: todayJournals },
    { data: yesterdaySchedulesRaw },
    { data: yesterdayJournals },
  ] = await Promise.all([
    activeYear
      ? supabase
          .from("lesson_hours")
          .select("slot_number, start_time, end_time")
          .eq("academic_year_id", activeYear.id)
          .order("slot_number")
      : Promise.resolve({ data: [] }),
    activeYear
      ? supabase
          .from("schedules")
          .select(
            "id, day_of_week, lesson_hour_start, lesson_hour_end, class_id, subject_id, classes(id, name, grade_level), subjects(id, name, code)"
          )
          .eq("academic_year_id", activeYear.id)
          .eq("teacher_id", profile.id)
          .eq("day_of_week", todayDow)
          .eq("is_active", true)
          .order("lesson_hour_start")
      : Promise.resolve({ data: [] }),
    supabase
      .from("journal_substitutions")
      .select(
        "id, schedule_id, reason, task_instruction, schedules(id, day_of_week, lesson_hour_start, lesson_hour_end, class_id, subject_id, classes(id, name, grade_level), subjects(id, name, code))"
      )
      .eq("date", today)
      .eq("substitute_teacher_id", profile.id)
      .neq("status", "cancelled"),
    supabase
      .from("journals")
      .select("id, schedule_id, status, material_summary")
      .eq("date", today)
      .eq("teacher_id", profile.id),
    activeYear
      ? supabase
          .from("schedules")
          .select("id, classes(name), subjects(name)")
          .eq("academic_year_id", activeYear.id)
          .eq("teacher_id", profile.id)
          .eq("day_of_week", yesterdayDow)
          .eq("is_active", true)
      : Promise.resolve({ data: [] }),
    supabase
      .from("journals")
      .select("schedule_id, status")
      .eq("date", yesterday)
      .eq("teacher_id", profile.id)
      .in("status", ["submitted", "validated"]),
  ]);

  const hourMap = new Map(
    (lessonHours ?? []).map((h) => [h.slot_number as number, h])
  );

  const journalBySchedule = new Map(
    (todayJournals ?? []).map((j) => [j.schedule_id as string, j])
  );

  const doneYesterdaySet = new Set(
    (yesterdayJournals ?? []).map((j) => j.schedule_id as string)
  );
  const pendingYesterday = (yesterdaySchedulesRaw ?? []).filter(
    (s) => !doneYesterdaySet.has(s.id)
  );

  const todaySchedules = (todaySchedulesRaw ?? []) as unknown as ScheduleRow[];
  const todayInvals = (todayInvalRaw ?? []) as unknown as {
    id: string;
    schedule_id: string;
    reason: string;
    task_instruction: string;
    schedules: ScheduleRow | null;
  }[];

  return (
    <div className="space-y-5">
      <OfflineSyncBanner />

      {/* Header Salam & Tanggal */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Halo, {profile.full_name || "Bapak/Ibu Guru"}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-emerald-600" />
              {formatIndonesianDate(today)}
            </span>
            {activeYear && (
              <Badge variant="secondary">
                TA {activeYear.name} • Semester{" "}
                {activeYear.semester === "ganjil" ? "Ganjil" : "Genap"}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {profile.role === "waka_kurikulum" && (
            <Link
              href="/monitoring"
              prefetch={false}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Dashboard Pimpinan</span>
            </Link>
          )}
          {profile.role === "guru_piket" && (
            <Link
              href="/piket"
              prefetch={false}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <UserCheck className="h-4 w-4" />
              <span>Pantau Jam Piket</span>
            </Link>
          )}
        </div>
      </div>

      {/* Pengingat Lembut Sesi Tertunggak Kemarin */}
      {pendingYesterday.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 dark:border-amber-800 dark:bg-amber-950/40">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="flex-1 text-sm">
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                Pengingat: {pendingYesterday.length} sesi kemarin ({formatIndonesianDate(yesterday)}) belum selesai diisi
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {pendingYesterday.map((s) => {
                  const cls = (s.classes as unknown as { name: string } | null)?.name ?? "-";
                  const sub = (s.subjects as unknown as { name: string } | null)?.name ?? "-";
                  return (
                    <Link
                      key={s.id}
                      href={`/jurnal/isi?scheduleId=${s.id}&date=${yesterday}`}
                      prefetch={false}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-xs font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200"
                    >
                      <span>{cls} • {sub}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Daftar Sesi Mengajar Hari Ini */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Jadwal Mengajar Hari Ini ({todaySchedules.length + todayInvals.length} Sesi)
          </h2>
          <Link
            href="/riwayat"
            prefetch={false}
            className="text-xs font-medium text-[#297bbf] hover:underline dark:text-[#60a5fa]"
          >
            Lihat Semua Riwayat →
          </Link>
        </div>

        {todaySchedules.length === 0 && todayInvals.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-10 text-center">
              <Clock className="mb-2 h-8 w-8 text-slate-300 dark:text-zinc-600" />
              <p className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                Tidak ada jadwal mengajar terdaftar hari ini.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                Jika jadwal belum muncul, hubungi Admin Kurikulum untuk pemetaan jadwal.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {todaySchedules.map((s) => {
              const journal = journalBySchedule.get(s.id);
              const startSlot = hourMap.get(s.lesson_hour_start);
              const endSlot = hourMap.get(s.lesson_hour_end);
              const timeRange =
                startSlot && endSlot
                  ? `${String(startSlot.start_time).slice(0, 5)}–${String(endSlot.end_time).slice(0, 5)}`
                  : `Jam ke-${s.lesson_hour_start}${
                      s.lesson_hour_end > s.lesson_hour_start
                        ? `–${s.lesson_hour_end}`
                        : ""
                    }`;

              const statusBadge = !journal ? (
                <Badge variant="secondary">Belum Diisi</Badge>
              ) : journal.status === "draft" ? (
                <Badge variant="warning">Draft</Badge>
              ) : journal.status === "validated" ? (
                <Badge variant="info">Tervalidasi</Badge>
              ) : (
                <Badge variant="default">
                  <CheckCircle2 className="h-3 w-3" />
                  Selesai
                </Badge>
              );

              return (
                <Card key={s.id} className="flex flex-col justify-between">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Jam ke-{s.lesson_hour_start}
                          {s.lesson_hour_end > s.lesson_hour_start
                            ? `–${s.lesson_hour_end}`
                            : ""}{" "}
                          • {timeRange}
                        </p>
                        <CardTitle className="mt-1 text-base">
                          {s.classes?.name ?? "-"} — {s.subjects?.name ?? "-"}
                        </CardTitle>
                      </div>
                      {statusBadge}
                    </div>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between gap-3 pt-0">
                    <p className="line-clamp-1 text-xs text-slate-500 dark:text-zinc-400">
                      {journal?.material_summary || "Belum ada ringkasan materi"}
                    </p>
                    <Link
                      href={`/jurnal/isi?scheduleId=${s.id}&date=${today}`}
                      prefetch={false}
                      className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-4 text-sm font-medium transition-colors ${
                        !journal
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : journal.status === "draft"
                            ? "bg-amber-600 text-white hover:bg-amber-700"
                            : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                      }`}
                    >
                      {!journal ? (
                        <>
                          <PlusCircle className="h-4 w-4" />
                          <span>Isi Jurnal</span>
                        </>
                      ) : journal.status === "draft" ? (
                        <>
                          <FileEdit className="h-4 w-4" />
                          <span>Lanjutkan</span>
                        </>
                      ) : (
                        <span>Lihat / Edit</span>
                      )}
                    </Link>
                  </CardContent>
                </Card>
              );
            })}

            {todayInvals.map((inv) => {
              const s = inv.schedules;
              if (!s) return null;
              const journal = journalBySchedule.get(s.id);
              return (
                <Card
                  key={inv.id}
                  className="border-indigo-200 bg-indigo-50/30 dark:border-indigo-900 dark:bg-indigo-950/20"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-indigo-700 dark:text-indigo-400">
                          Tugas Inval • Jam ke-{s.lesson_hour_start}
                          {s.lesson_hour_end > s.lesson_hour_start
                            ? `–${s.lesson_hour_end}`
                            : ""}
                        </p>
                        <CardTitle className="mt-1 text-base">
                          {s.classes?.name ?? "-"} — {s.subjects?.name ?? "-"}
                        </CardTitle>
                      </div>
                      <Badge variant="info">Inval</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between gap-3 pt-0">
                    <p className="line-clamp-2 text-xs text-slate-600 dark:text-zinc-400">
                      {inv.task_instruction || inv.reason || "Guru berhalangan hadir"}
                    </p>
                    <Link
                      href={`/jurnal/isi?scheduleId=${s.id}&date=${today}&substitutionId=${inv.id}`}
                      prefetch={false}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"
                    >
                      <PlusCircle className="h-4 w-4" />
                      <span>{journal ? "Edit Inval" : "Isi Jurnal"}</span>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
