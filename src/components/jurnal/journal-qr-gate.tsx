"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getIsoDayOfWeekWib } from "@/lib/utils/date";
import type { QrScanResult } from "./qr-scanner-modal";
import { JournalForm } from "./journal-form";
import { ManualSessionPicker } from "./manual-session-picker";
import type {
  Journal,
  LearningObjective,
  QrStatus,
  SchoolClass,
  Student,
  Subject,
} from "@/types/database";
import type { OfflineAttendanceEntry } from "@/lib/utils/offline-drafts";

const QrScannerModal = dynamic(
  () => import("./qr-scanner-modal").then((mod) => mod.QrScannerModal),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-zinc-800 dark:bg-zinc-900">
        Memuat pemindai QR Code...
      </div>
    ),
  }
);

const QR_SESSION_PREFIX = "jurnal_qr_ctx_";

function readCachedQr(key: string): QrScanResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(QR_SESSION_PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw) as QrScanResult;
  } catch {
    return null;
  }
}

function writeCachedQr(key: string, val: QrScanResult): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(QR_SESSION_PREFIX + key, JSON.stringify(val));
  } catch {
    // Abaikan jika sessionStorage diblokir
  }
}

interface JournalQrGateProps {
  teacherId: string;
  teacherName: string;
  academicYearId: string;
  scheduleId: string | null;
  substitutionId: string | null;
  date: string;
  lessonHourLabel: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  defaultMeetingNumber: number;
  students: Student[];
  learningObjectives: LearningObjective[];
  existingJournal: Journal | null;
  existingAttendance: OfflineAttendanceEntry[];
  carryOverNote: string | null;
  prefillFromCopy?: Partial<Journal> | null;
  isOutsideSchedule: boolean;
  outsideScheduleHint: string | null;
  showManualPicker: boolean;
  allClasses: SchoolClass[];
  orderedSubjects: Subject[];
}

export function JournalQrGate(props: JournalQrGateProps) {
  const router = useRouter();
  const sessionKey = `${props.date}_${props.classId}`;

  const [qrResult, setQrResult] = useState<QrScanResult | null>(() => {
    if (props.existingJournal) {
      return {
        qr_verified: props.existingJournal.qr_verified ?? false,
        qr_status: (props.existingJournal.qr_status ?? "tanpa_qr") as QrStatus,
        qr_override_reason: props.existingJournal.qr_override_reason ?? null,
      };
    }
    return readCachedQr(sessionKey);
  });

  const handleQrComplete = async (result: QrScanResult) => {
    // Jika guru memindai QR kelas yang berbeda dari URL awal & memilih pindah ke kelas tersebut
    if (
      result.matched_class_id &&
      result.matched_class_id !== props.classId
    ) {
      const targetKey = `${props.date}_${result.matched_class_id}`;
      writeCachedQr(targetKey, result);

      // Cari jadwal hari ini untuk guru + kelas hasil scan bila ada
      try {
        const supabase = createClient();
        const dow = getIsoDayOfWeekWib(new Date(`${props.date}T12:00:00+07:00`));
        const { data: matchedSchedule } = await supabase
          .from("schedules")
          .select("id")
          .eq("academic_year_id", props.academicYearId)
          .eq("teacher_id", props.teacherId)
          .eq("class_id", result.matched_class_id)
          .eq("day_of_week", dow)
          .eq("is_active", true)
          .order("lesson_hour_start")
          .limit(1)
          .maybeSingle();

        if (matchedSchedule?.id) {
          router.replace(
            `/jurnal/isi?scheduleId=${matchedSchedule.id}&date=${props.date}`
          );
          return;
        }
      } catch {
        // Fallback ke pemilihan manual dengan kelas terpilih
      }

      const params = new URLSearchParams();
      params.set("date", props.date);
      params.set("classId", result.matched_class_id);
      if (props.subjectId) params.set("subjectId", props.subjectId);
      router.replace(`/jurnal/isi?${params.toString()}`);
      return;
    }

    writeCachedQr(sessionKey, result);
    setQrResult(result);
  };

  if (!qrResult) {
    return (
      <div className="py-2">
        <QrScannerModal
          expectedClassId={props.scheduleId ? props.classId : null}
          expectedClassName={props.scheduleId ? props.className : null}
          onComplete={handleQrComplete}
          onCancel={() => router.push("/")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {props.showManualPicker && (
        <ManualSessionPicker
          date={props.date}
          classId={props.classId}
          subjectId={props.subjectId}
          classes={props.allClasses}
          subjects={props.orderedSubjects}
        />
      )}

      <JournalForm
        key={`${props.date}_${props.scheduleId ?? "manual"}_${props.classId}_${props.subjectId}`}
        teacherId={props.teacherId}
        teacherName={props.teacherName}
        academicYearId={props.academicYearId}
        scheduleId={props.scheduleId}
        substitutionId={props.substitutionId}
        date={props.date}
        lessonHourLabel={props.lessonHourLabel}
        classId={props.classId}
        className={props.className}
        subjectId={props.subjectId}
        subjectName={props.subjectName}
        defaultMeetingNumber={props.defaultMeetingNumber}
        students={props.students}
        learningObjectives={props.learningObjectives}
        existingJournal={props.existingJournal}
        existingAttendance={props.existingAttendance}
        carryOverNote={props.carryOverNote}
        prefillFromCopy={props.prefillFromCopy}
        isOutsideSchedule={props.isOutsideSchedule}
        outsideScheduleHint={props.outsideScheduleHint}
        qrContext={qrResult}
        onRescanQr={
          props.existingJournal
            ? undefined
            : () => {
                setQrResult(null);
              }
        }
      />
    </div>
  );
}
