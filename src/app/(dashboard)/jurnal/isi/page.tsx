import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getIsoDayOfWeekWib, getTodayWibDate } from "@/lib/utils/date";
import { DAY_OF_WEEK_LABELS, sortSubjectsByRaporOrder } from "@/lib/constants/curriculum";
import { JournalQrGate } from "@/components/jurnal/journal-qr-gate";
import type {
  Journal,
  LearningObjective,
  SchoolClass,
  Student,
  Subject,
} from "@/types/database";
import type { OfflineAttendanceEntry } from "@/lib/utils/offline-drafts";

export default async function IsiJurnalPage({
  searchParams,
}: {
  searchParams: Promise<{
    scheduleId?: string;
    date?: string;
    substitutionId?: string;
    copyFrom?: string;
    classId?: string;
    subjectId?: string;
  }>;
}) {
  const profile = await requireProfile(["guru", "guru_piket", "waka_kurikulum"]);
  const params = await searchParams;
  const supabase = await createClient();

  const date = params.date || getTodayWibDate();
  const scheduleId = params.scheduleId || null;
  const substitutionId = params.substitutionId || null;

  let academicYearId = "";
  let classId = params.classId || "";
  let className = "";
  let gradeLevel = "X";
  let subjectId = params.subjectId || "";
  let subjectName = "";
  let lessonHourLabel = "Sesi Mengajar";
  let allClasses: SchoolClass[] = [];
  let orderedSubjects: Subject[] = [];
  const selectedDow = getIsoDayOfWeekWib(new Date(`${date}T12:00:00+07:00`));
  let scheduleDayOfWeek: number | null = null;
  let scheduleOwnerId: string | null = null;

  if (scheduleId) {
    const { data: schedule } = await supabase
      .from("schedules")
      .select(
        "id, academic_year_id, teacher_id, class_id, subject_id, day_of_week, lesson_hour_start, lesson_hour_end, classes(id, name, grade_level), subjects(id, name)"
      )
      .eq("id", scheduleId)
      .single();

    if (!schedule) {
      redirect("/jurnal/isi");
    }

    const cls = schedule.classes as unknown as {
      id: string;
      name: string;
      grade_level: string;
    };
    const sub = schedule.subjects as unknown as { id: string; name: string };

    academicYearId = schedule.academic_year_id;
    classId = cls.id;
    className = cls.name;
    gradeLevel = cls.grade_level;
    subjectId = sub.id;
    subjectName = sub.name;
    scheduleDayOfWeek = schedule.day_of_week;
    scheduleOwnerId = schedule.teacher_id;
    lessonHourLabel =
      schedule.lesson_hour_end > schedule.lesson_hour_start
        ? `Jam ke-${schedule.lesson_hour_start}–${schedule.lesson_hour_end}`
        : `Jam ke-${schedule.lesson_hour_start}`;
  } else {
    const { data: activeYear } = await supabase
      .from("academic_years")
      .select("id")
      .eq("is_active", true)
      .maybeSingle();

    const classesQuery = supabase
      .from("classes")
      .select("id, academic_year_id, name, grade_level, homeroom_teacher_id")
      .order("name");
    if (activeYear) {
      classesQuery.eq("academic_year_id", activeYear.id);
    }

    const [{ data: classesRaw }, { data: subjectsRaw }] = await Promise.all([
      classesQuery,
      supabase
        .from("subjects")
        .select("id, code, name, group_name")
        .order("name"),
    ]);

    const rawClasses = (classesRaw ?? []) as SchoolClass[];
    allClasses = Array.from(
      new Map(rawClasses.map((c) => [c.name.trim().toUpperCase(), c])).values()
    );
    const rawSubjects = (subjectsRaw ?? []) as Subject[];
    const assignedIds = profile.subject_ids ?? [];
    const filteredSubjects =
      assignedIds.length > 0
        ? rawSubjects.filter((s) => assignedIds.includes(s.id))
        : rawSubjects;
    orderedSubjects = sortSubjectsByRaporOrder(filteredSubjects);

    if (!activeYear || allClasses.length === 0 || orderedSubjects.length === 0) {
      return (
        <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-semibold">Data Master Belum Lengkap</p>
          <p>
            Pastikan Tahun Ajaran aktif, Kelas, dan Mata Pelajaran sudah disiapkan oleh Admin sebelum mengisi jurnal.
          </p>
        </div>
      );
    }

    academicYearId = activeYear.id;
    const pickedClass =
      allClasses.find((c) => c.id === classId) ?? allClasses[0];
    const pickedSubject =
      orderedSubjects.find((s) => s.id === subjectId) ?? orderedSubjects[0];

    classId = pickedClass.id;
    className = pickedClass.name;
    gradeLevel = pickedClass.grade_level;
    subjectId = pickedSubject.id;
    subjectName = pickedSubject.name;
  }

  const existingJournalQuery = supabase
    .from("journals")
    .select(
      "id, schedule_id, substitution_id, academic_year_id, date, meeting_number, teacher_id, class_id, subject_id, tp_ids, learning_principles, learning_phases, material_summary, activity_summary, outcome_status, next_meeting_note, obstacle_tags, reflection_note, photo_urls, status, is_locked, qr_verified, qr_verified_at, qr_status, qr_override_reason, is_outside_schedule, outside_schedule_reason, created_at, updated_at"
    )
    .eq("date", date)
    .eq("teacher_id", profile.id);

  if (scheduleId) {
    existingJournalQuery.eq("schedule_id", scheduleId);
  } else {
    existingJournalQuery
      .is("schedule_id", null)
      .eq("class_id", classId)
      .eq("subject_id", subjectId);
  }

  const [
    { data: students },
    { data: tps },
    { data: existingJournal },
    { data: prevJournals },
    { data: copySource },
    { data: matchingSchedules },
  ] = await Promise.all([
    supabase
      .from("students")
      .select("id, class_id, nis, nisn, full_name, gender, is_active, created_at")
      .eq("class_id", classId)
      .eq("is_active", true)
      .order("full_name"),
    supabase
      .from("learning_objectives")
      .select(
        "id, academic_year_id, teacher_id, subject_id, grade_level, code, description, atp_order, atp_title, is_active, created_at"
      )
      .eq("academic_year_id", academicYearId)
      .eq("subject_id", subjectId)
      .eq("grade_level", gradeLevel)
      .eq("is_active", true)
      .order("code"),
    existingJournalQuery.maybeSingle(),
    supabase
      .from("journals")
      .select("meeting_number, outcome_status, next_meeting_note")
      .eq("academic_year_id", academicYearId)
      .eq("class_id", classId)
      .eq("subject_id", subjectId)
      .lt("date", date)
      .order("date", { ascending: false })
      .limit(1),
    params.copyFrom
      ? supabase
          .from("journals")
          .select(
            "tp_ids, learning_principles, learning_phases, material_summary, activity_summary"
          )
          .eq("id", params.copyFrom)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    !scheduleId && !substitutionId
      ? supabase
          .from("schedules")
          .select("id")
          .eq("academic_year_id", academicYearId)
          .eq("teacher_id", profile.id)
          .eq("class_id", classId)
          .eq("subject_id", subjectId)
          .eq("day_of_week", selectedDow)
          .eq("is_active", true)
          .limit(1)
      : Promise.resolve({ data: null }),
  ]);

  const selectedDayLabel = DAY_OF_WEEK_LABELS[selectedDow] ?? `Hari ke-${selectedDow}`;
  let isOutsideSchedule = false;
  let outsideScheduleHint: string | null = null;
  if (!substitutionId) {
    if (scheduleId) {
      if (scheduleDayOfWeek !== null && scheduleDayOfWeek !== selectedDow) {
        isOutsideSchedule = true;
        const scheduledDayLabel =
          DAY_OF_WEEK_LABELS[scheduleDayOfWeek] ?? `Hari ke-${scheduleDayOfWeek}`;
        outsideScheduleHint = `Jadwal ${subjectName} di kelas ${className} tercatat pada hari ${scheduledDayLabel}, tetapi Anda mengisi untuk hari ${selectedDayLabel}.`;
      } else if (scheduleOwnerId && scheduleOwnerId !== profile.id) {
        isOutsideSchedule = true;
        outsideScheduleHint = `Sesi ini bukan jadwal mengajar terdaftar atas nama Anda.`;
      }
    } else if (!matchingSchedules || matchingSchedules.length === 0) {
      isOutsideSchedule = true;
      outsideScheduleHint = `Tidak ada jadwal ${subjectName} di kelas ${className} untuk Anda pada hari ${selectedDayLabel}.`;
    }
  }

  const isJournalClosed = Boolean(
    existingJournal &&
      (existingJournal.is_locked || existingJournal.status === "validated")
  );

  let existingAttendance: OfflineAttendanceEntry[] = [];
  if (existingJournal && !isJournalClosed) {
    const { data: attRows } = await supabase
      .from("journal_attendance")
      .select("student_id, status, note")
      .eq("journal_id", existingJournal.id);
    existingAttendance = (attRows ?? []).map((a) => ({
      student_id: a.student_id,
      status: a.status,
      note: a.note ?? "",
    }));
  }

  const latestPrev = prevJournals?.[0];
  const defaultMeetingNumber = latestPrev ? latestPrev.meeting_number + 1 : 1;
  const carryOverNote =
    latestPrev &&
    latestPrev.outcome_status !== "tercapai" &&
    latestPrev.next_meeting_note
      ? latestPrev.next_meeting_note
      : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Isi Jurnal Mengajar</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Target pengisian ringkas &lt; 2 menit per sesi.
        </p>
      </div>

      <JournalQrGate
        key={`${date}_${scheduleId ?? "manual"}_${classId}_${subjectId}`}
        teacherId={profile.id}
        teacherName={profile.full_name || profile.email}
        academicYearId={academicYearId}
        scheduleId={scheduleId}
        substitutionId={substitutionId}
        date={date}
        lessonHourLabel={lessonHourLabel}
        classId={classId}
        className={className}
        subjectId={subjectId}
        subjectName={subjectName}
        defaultMeetingNumber={defaultMeetingNumber}
        students={(students ?? []) as Student[]}
        learningObjectives={(tps ?? []) as LearningObjective[]}
        existingJournal={
          isJournalClosed ? null : ((existingJournal as Journal | null) ?? null)
        }
        existingAttendance={existingAttendance}
        carryOverNote={carryOverNote}
        prefillFromCopy={(copySource as Partial<Journal> | null) ?? null}
        isOutsideSchedule={isOutsideSchedule}
        outsideScheduleHint={outsideScheduleHint}
        showManualPicker={!scheduleId}
        allClasses={allClasses}
        orderedSubjects={orderedSubjects}
      />
    </div>
  );
}
