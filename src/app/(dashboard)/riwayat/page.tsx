import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  HistoryClient,
  type HistoryJournalRow,
  type ParallelScheduleOption,
} from "@/components/jurnal/history-client";

export const metadata = {
  title: "Riwayat & Rekap Mengajar",
};

export default async function RiwayatPage() {
  const profile = await requireProfile(["guru", "waka_kurikulum"]);
  const supabase = await createClient();

  const [{ data: journals }, { data: schedules }] = await Promise.all([
    supabase
      .from("journals")
      .select(
        "id, schedule_id, date, meeting_number, class_id, subject_id, material_summary, outcome_status, status, is_locked, classes(id, name), subjects(id, name)"
      )
      .eq("teacher_id", profile.id)
      .order("date", { ascending: false })
      .limit(100),
    supabase
      .from("schedules")
      .select(
        "id, day_of_week, lesson_hour_start, lesson_hour_end, class_id, subject_id, classes(id, name), subjects(id, name)"
      )
      .eq("teacher_id", profile.id)
      .eq("is_active", true)
      .order("day_of_week"),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          Riwayat & Rekap Mengajar
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Filter jurnal terdahulu, lanjutkan draft, atau salin sesi ke kelas paralel.
        </p>
      </div>
      <HistoryClient
        journals={(journals ?? []) as unknown as HistoryJournalRow[]}
        schedules={(schedules ?? []) as unknown as ParallelScheduleOption[]}
      />
    </div>
  );
}
