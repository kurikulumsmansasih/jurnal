"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CloudOff,
  Lightbulb,
  Lock,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  ATTENDANCE_STATUS_OPTIONS,
  LEARNING_PHASES,
  LEARNING_PRINCIPLES,
  OBSTACLE_QUICK_TAGS,
  OUTCOME_STATUS_OPTIONS,
} from "@/lib/constants/curriculum";
import { formatIndonesianDate } from "@/lib/utils/date";
import { compressImageToWebP, formatBytes } from "@/lib/utils/image-compress";
import {
  deleteOfflineDraft,
  getOfflineDraft,
  saveOfflineDraft,
  type OfflineAttendanceEntry,
} from "@/lib/utils/offline-drafts";
import type {
  AttendanceStatus,
  Journal,
  LearningObjective,
  OutcomeStatus,
  QrStatus,
  Student,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { MultiSelectDropdown } from "@/components/ui/multi-select";
import { SingleSelectDropdown } from "@/components/ui/single-select";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { useToast } from "@/components/ui/toast";

interface JournalFormProps {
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
  isOutsideSchedule?: boolean;
  outsideScheduleHint?: string | null;
  qrContext?: {
    qr_verified: boolean;
    qr_status: QrStatus;
    qr_override_reason: string | null;
  };
  onRescanQr?: () => void;
}

interface PhotoPreviewMeta {
  url: string;
  compressionInfo?: string;
}

function generatePhotoId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function JournalForm({
  teacherId,
  teacherName,
  academicYearId,
  scheduleId,
  substitutionId,
  date,
  lessonHourLabel,
  classId,
  className,
  subjectId,
  subjectName,
  defaultMeetingNumber,
  students,
  learningObjectives,
  existingJournal,
  existingAttendance,
  carryOverNote,
  prefillFromCopy,
  isOutsideSchedule = false,
  outsideScheduleHint = null,
  qrContext,
  onRescanQr,
}: JournalFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const draftKey = scheduleId
    ? `${date}_${scheduleId}_${teacherId}`
    : `${date}_manual_${classId}_${subjectId}_${teacherId}`;
  const isValidated = existingJournal?.status === "validated";
  const isLocked = (existingJournal?.is_locked ?? false) || isValidated;

  const [meetingNumber, setMeetingNumber] = useState<number>(
    existingJournal?.meeting_number ?? defaultMeetingNumber
  );
  const [tpIds, setTpIds] = useState<string[]>(
    existingJournal?.tp_ids ?? prefillFromCopy?.tp_ids ?? []
  );
  const [principles, setPrinciples] = useState<string[]>(
    existingJournal?.learning_principles ??
      prefillFromCopy?.learning_principles ??
      []
  );
  const [phases, setPhases] = useState<string[]>(
    existingJournal?.learning_phases ?? prefillFromCopy?.learning_phases ?? []
  );
  const [materialSummary, setMaterialSummary] = useState<string>(
    existingJournal?.material_summary ?? prefillFromCopy?.material_summary ?? ""
  );
  const [activitySummary, setActivitySummary] = useState<string>(
    existingJournal?.activity_summary ?? prefillFromCopy?.activity_summary ?? ""
  );
  const [outcomeStatus, setOutcomeStatus] = useState<OutcomeStatus | "">(
    existingJournal?.outcome_status ?? ""
  );
  const [nextMeetingNote, setNextMeetingNote] = useState<string>(
    existingJournal?.next_meeting_note ?? ""
  );
  const [obstacleTags, setObstacleTags] = useState<string[]>(
    existingJournal?.obstacle_tags ?? []
  );
  const [reflectionNote, setReflectionNote] = useState<string>(
    existingJournal?.reflection_note ?? ""
  );
  const [photos, setPhotos] = useState<PhotoPreviewMeta[]>(
    (existingJournal?.photo_urls ?? []).map((url) => ({ url }))
  );
  const [outsideScheduleReason, setOutsideScheduleReason] = useState<string>(
    existingJournal?.outside_schedule_reason ?? ""
  );

  // Sparse attendance state: hanya siswa yang tidak hadir
  const [attendanceMap, setAttendanceMap] = useState<
    Record<string, { status: AttendanceStatus; note: string }>
  >(() => {
    const initial: Record<string, { status: AttendanceStatus; note: string }> =
      {};
    for (const item of existingAttendance) {
      initial[item.student_id] = { status: item.status, note: item.note };
    }
    return initial;
  });

  const [attendanceFilter, setAttendanceFilter] = useState<"all" | "absent">("all");
  const [studentSearch, setStudentSearch] = useState("");
  const debouncedStudentSearch = useDebounce(studentSearch, 300);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [offlineRestored, setOfflineRestored] = useState(false);
  const [pendingSyncMeta, setPendingSyncMeta] = useState<{
    pending_sync: boolean;
    target_status: "draft" | "submitted";
  }>({ pending_sync: false, target_status: "draft" });

  // Muat draft offline jika belum ada di server atau lebih baru
  useEffect(() => {
    if (existingJournal || prefillFromCopy) return;
    getOfflineDraft(draftKey).then((draft) => {
      if (!draft) return;
      setMeetingNumber(draft.meeting_number);
      setTpIds(draft.tp_ids);
      setPrinciples(draft.learning_principles);
      setPhases(draft.learning_phases);
      setMaterialSummary(draft.material_summary);
      setActivitySummary(draft.activity_summary);
      setOutcomeStatus(draft.outcome_status);
      setNextMeetingNote(draft.next_meeting_note);
      setObstacleTags(draft.obstacle_tags);
      setReflectionNote(draft.reflection_note);
      setPhotos(draft.photo_urls.map((url) => ({ url })));
      if (draft.outside_schedule_reason) {
        setOutsideScheduleReason(draft.outside_schedule_reason);
      }
      setPendingSyncMeta({
        pending_sync: draft.pending_sync,
        target_status: draft.target_status,
      });
      const map: Record<string, { status: AttendanceStatus; note: string }> = {};
      for (const a of draft.attendance) {
        map[a.student_id] = { status: a.status, note: a.note };
      }
      setAttendanceMap(map);
      setOfflineRestored(true);
    });
  }, [draftKey, existingJournal, prefillFromCopy]);

  // Auto-save ke IndexedDB setiap perubahan ringan
  useEffect(() => {
    if (isLocked) return;
    const timer = setTimeout(() => {
      if (!materialSummary && !activitySummary && Object.keys(attendanceMap).length === 0) {
        return;
      }
      const attendanceList: OfflineAttendanceEntry[] = Object.entries(
        attendanceMap
      ).map(([student_id, val]) => ({
        student_id,
        status: val.status,
        note: val.note,
      }));
      saveOfflineDraft({
        key: draftKey,
        schedule_id: scheduleId,
        substitution_id: substitutionId,
        academic_year_id: academicYearId,
        date,
        meeting_number: meetingNumber,
        teacher_id: teacherId,
        class_id: classId,
        subject_id: subjectId,
        tp_ids: tpIds,
        learning_principles: principles,
        learning_phases: phases,
        material_summary: materialSummary,
        activity_summary: activitySummary,
        outcome_status: (outcomeStatus || "tercapai") as OutcomeStatus,
        next_meeting_note: nextMeetingNote,
        obstacle_tags: obstacleTags,
        reflection_note: reflectionNote,
        photo_urls: photos.map((p) => p.url).filter(Boolean),
        attendance: attendanceList,
        qr_verified: qrContext?.qr_verified ?? existingJournal?.qr_verified ?? false,
        qr_status: qrContext?.qr_status ?? existingJournal?.qr_status ?? "tanpa_qr",
        qr_override_reason:
          qrContext?.qr_override_reason ?? existingJournal?.qr_override_reason ?? null,
        is_outside_schedule: isOutsideSchedule,
        outside_schedule_reason: isOutsideSchedule
          ? outsideScheduleReason.trim()
          : null,
        pending_sync: pendingSyncMeta.pending_sync,
        target_status: pendingSyncMeta.target_status,
        updated_at: new Date().toISOString(),
      });
    }, 600);
    return () => clearTimeout(timer);
  }, [
    isLocked,
    draftKey,
    scheduleId,
    substitutionId,
    academicYearId,
    date,
    meetingNumber,
    teacherId,
    classId,
    subjectId,
    tpIds,
    principles,
    phases,
    materialSummary,
    activitySummary,
    outcomeStatus,
    nextMeetingNote,
    obstacleTags,
    reflectionNote,
    photos,
    attendanceMap,
    qrContext,
    existingJournal,
    isOutsideSchedule,
    outsideScheduleReason,
    pendingSyncMeta,
  ]);

  const filteredStudents = useMemo(() => {
    const q = debouncedStudentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (attendanceFilter === "absent" && !attendanceMap[s.id]) return false;
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        (s.nis ?? "").toLowerCase().includes(q)
      );
    });
  }, [students, debouncedStudentSearch, attendanceFilter, attendanceMap]);

  const attendanceCounts = useMemo(() => {
    const counts = {
      alpa: 0,
      izin: 0,
      sakit: 0,
      dispensasi: 0,
    };
    for (const val of Object.values(attendanceMap)) {
      counts[val.status] += 1;
    }
    const absent =
      counts.alpa + counts.izin + counts.sakit + counts.dispensasi;
    const present = Math.max(0, students.length - absent);
    return { ...counts, absent, present };
  }, [attendanceMap, students.length]);

  const absentCount = attendanceCounts.absent;
  const presentCount = attendanceCounts.present;

  const setStudentAbsent = (
    studentId: string,
    status: AttendanceStatus | "hadir"
  ) => {
    if (status === "hadir") {
      setAttendanceMap((prev) => {
        if (!prev[studentId]) return prev;
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
      return;
    }
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        status,
        note: prev[studentId]?.note ?? "",
      },
    }));
  };

  const resetFormState = () => {
    setMeetingNumber(defaultMeetingNumber);
    setTpIds([]);
    setPrinciples([]);
    setPhases([]);
    setMaterialSummary("");
    setActivitySummary("");
    setOutcomeStatus("");
    setNextMeetingNote("");
    setObstacleTags([]);
    setReflectionNote("");
    setPhotos([]);
    setAttendanceMap({});
    setAttendanceFilter("all");
    setStudentSearch("");
    setOfflineRestored(false);
  };

  const resetAllPresent = () => {
    setAttendanceMap({});
    setAttendanceFilter("all");
  };

  const setStudentNote = (studentId: string, note: string) => {
    setAttendanceMap((prev) => {
      if (!prev[studentId]) return prev;
      return {
        ...prev,
        [studentId]: { ...prev[studentId], note },
      };
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const slotLabel = "Foto Kegiatan Mengajar";

    setUploadingPhoto(true);
    try {
      const compressed = await compressImageToWebP(file, {
        contextLabel: `${className} • ${subjectName} • ${slotLabel}`,
        includeLocation: true,
        enabled: true,
      });
      const info = `${formatBytes(compressed.originalSize)} → ${formatBytes(
        compressed.compressedSize
      )} (WebP ${compressed.width}×${compressed.height}${
        compressed.hasLocation ? " + Waktu & Lokasi" : " + Waktu"
      })`;

      const supabase = createClient();
      const uniqueId = generatePhotoId();
      const filePath = `${teacherId}/${date}-${uniqueId}.webp`;
      const { error } = await supabase.storage
        .from("journal-photos")
        .upload(filePath, compressed.blob, {
          contentType: "image/webp",
          cacheControl: "31536000",
          upsert: false,
        });

      if (error) throw error;

      const {
        data: { publicUrl },
      } = supabase.storage.from("journal-photos").getPublicUrl(filePath);

      setPhotos([{ url: publicUrl, compressionInfo: info }]);
      toast({
        type: "success",
        title: `${slotLabel} dikompresi & diunggah`,
        description: info,
      });
    } catch {
      toast({
        type: "error",
        title: `Gagal mengunggah ${slotLabel.toLowerCase()}`,
        description: "Pastikan koneksi stabil dan bucket 'journal-photos' aktif.",
      });
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (targetStatus: "draft" | "submitted") => {
    if (isLocked) return;
    if (targetStatus === "submitted") {
      if (!materialSummary.trim() || !activitySummary.trim()) {
        toast({
          type: "error",
          title: "Isian belum lengkap",
          description:
            "Ringkasan Materi dan Kegiatan Pembelajaran wajib diisi sebelum mengirim.",
        });
        return;
      }
      if (principles.length === 0 || phases.length === 0) {
        toast({
          type: "error",
          title: "Pilih prinsip & pengalaman belajar",
          description:
            "Minimal pilih 1 Prinsip Pembelajaran dan 1 Pengalaman Belajar.",
        });
        return;
      }
      if (!outcomeStatus) {
        toast({
          type: "error",
          title: "Pilih status keterlaksanaan",
          description:
            "Silakan pilih status keterlaksanaan pembelajaran terlebih dahulu.",
        });
        return;
      }
      if (isOutsideSchedule && outsideScheduleReason.trim().length < 5) {
        toast({
          type: "error",
          title: "Alasan di luar jadwal wajib diisi",
          description:
            "Jelaskan singkat alasan mengisi jurnal di luar jadwal (minimal 5 karakter).",
        });
        return;
      }
    }

    setSaving(true);
    const attendanceEntries: OfflineAttendanceEntry[] = Object.entries(
      attendanceMap
    ).map(([student_id, val]) => ({
      student_id,
      status: val.status,
      note: val.note,
    }));

    // Jika offline, antrekan ke IndexedDB
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      await saveOfflineDraft({
        key: draftKey,
        schedule_id: scheduleId,
        substitution_id: substitutionId,
        academic_year_id: academicYearId,
        date,
        meeting_number: meetingNumber,
        teacher_id: teacherId,
        class_id: classId,
        subject_id: subjectId,
        tp_ids: tpIds,
        learning_principles: principles,
        learning_phases: phases,
        material_summary: materialSummary.trim(),
        activity_summary: activitySummary.trim(),
        outcome_status: (outcomeStatus || "tercapai") as OutcomeStatus,
        next_meeting_note:
          outcomeStatus === "tercapai" ? "" : nextMeetingNote.trim(),
        obstacle_tags: obstacleTags,
        reflection_note: reflectionNote.trim(),
        photo_urls: photos.map((p) => p.url).filter(Boolean),
        attendance: attendanceEntries,
        qr_verified: qrContext?.qr_verified ?? existingJournal?.qr_verified ?? false,
        qr_status: qrContext?.qr_status ?? existingJournal?.qr_status ?? "tanpa_qr",
        qr_override_reason:
          qrContext?.qr_override_reason ?? existingJournal?.qr_override_reason ?? null,
        is_outside_schedule: isOutsideSchedule,
        outside_schedule_reason: isOutsideSchedule
          ? outsideScheduleReason.trim()
          : null,
        pending_sync: true,
        target_status: targetStatus,
        updated_at: new Date().toISOString(),
      });
      setSaving(false);
      toast({
        type: "info",
        title: "Disimpan secara offline",
        description:
          "Jurnal akan otomatis disinkronkan ke server saat koneksi internet kembali.",
      });
      router.push("/");
      return;
    }

    try {
      const supabase = createClient();
      const payload = {
        schedule_id: scheduleId,
        substitution_id: substitutionId,
        academic_year_id: academicYearId,
        date,
        meeting_number: meetingNumber,
        teacher_id: teacherId,
        class_id: classId,
        subject_id: subjectId,
        tp_ids: tpIds,
        learning_principles: principles,
        learning_phases: phases,
        material_summary: materialSummary.trim(),
        activity_summary: activitySummary.trim(),
        outcome_status: (outcomeStatus || "tercapai") as OutcomeStatus,
        next_meeting_note:
          outcomeStatus === "tercapai" ? "" : nextMeetingNote.trim(),
        obstacle_tags: obstacleTags,
        reflection_note: reflectionNote.trim(),
        photo_urls: photos.map((p) => p.url).filter(Boolean),
        status: targetStatus,
        qr_verified: qrContext?.qr_verified ?? existingJournal?.qr_verified ?? false,
        qr_status: qrContext?.qr_status ?? existingJournal?.qr_status ?? "tanpa_qr",
        qr_override_reason:
          qrContext?.qr_override_reason ?? existingJournal?.qr_override_reason ?? null,
        is_outside_schedule: isOutsideSchedule,
        outside_schedule_reason: isOutsideSchedule
          ? outsideScheduleReason.trim()
          : null,
      };

      let journalId = existingJournal?.id;

      if (journalId) {
        const { error } = await supabase
          .from("journals")
          .update(payload)
          .eq("id", journalId);
        if (error) throw error;
      } else {
        const { data: inserted, error } = await supabase
          .from("journals")
          .insert(payload)
          .select("id")
          .single();
        if (error || !inserted) throw error;
        journalId = inserted.id;
      }

      // Simpan sparse attendance: hapus lama, insert hanya yang tidak hadir
      const { error: delAttError } = await supabase
        .from("journal_attendance")
        .delete()
        .eq("journal_id", journalId);
      if (delAttError) throw delAttError;

      if (attendanceEntries.length > 0) {
        const { error: attError } = await supabase
          .from("journal_attendance")
          .insert(
            attendanceEntries.map((a) => ({
              journal_id: journalId,
              student_id: a.student_id,
              status: a.status,
              note: a.note,
            }))
          );
        if (attError) throw attError;
      }

      if (substitutionId && targetStatus === "submitted") {
        await supabase
          .from("journal_substitutions")
          .update({ status: "completed" })
          .eq("id", substitutionId);
      }

      await deleteOfflineDraft(draftKey);
      resetFormState();
      toast({
        type: "success",
        title: "Jurnal berhasil dikirim",
      });
      router.push("/");
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal menyimpan jurnal",
        description:
          "Pastikan periode bulan ini belum dikunci/tutup buku atau periksa koneksi.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          prefetch={false}
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Beranda</span>
        </Link>
        {offlineRestored && (
          <Badge variant="warning">
            <CloudOff className="h-3 w-3" />
            Draft offline dipulihkan
          </Badge>
        )}
      </div>

      {/* Status Validasi QR Code Kelas */}
      {qrContext && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center gap-2">
            {qrContext.qr_status === "valid" ? (
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                Valid QR
              </span>
            ) : qrContext.qr_status === "mismatch" ? (
              <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                QR Tidak Sesuai
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Tanpa QR
              </span>
            )}
            {qrContext.qr_override_reason && (
              <span className="text-slate-600 dark:text-zinc-400">
                Alasan: {qrContext.qr_override_reason}
              </span>
            )}
          </div>
          {onRescanQr && !isLocked && (
            <button
              type="button"
              onClick={onRescanQr}
              className="text-xs font-medium text-[#297bbf] hover:underline dark:text-[#60a5fa]"
            >
              Pindai Ulang QR
            </button>
          )}
        </div>
      )}

      {isLocked && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-300 bg-slate-100 p-3.5 text-sm text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            {isValidated
              ? "Jurnal ini sudah divalidasi oleh Admin / Kepala Sekolah dan tidak dapat diedit kecuali validasinya dibatalkan."
              : "Jurnal ini sudah dikunci (tutup buku bulanan) dan bersifat baca saja."}
          </span>
        </div>
      )}

      {/* Peringatan Pengisian di Luar Ketentuan Jadwal */}
      {isOutsideSchedule && (
        <div className="space-y-2.5 rounded-xl border border-orange-300 bg-orange-50 p-3.5 text-xs dark:border-orange-800 dark:bg-orange-950/40">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
            <div className="space-y-0.5">
              <p className="font-bold text-orange-900 dark:text-orange-200">
                Peringatan: Pengisian Jurnal di Luar Ketentuan Jadwal
              </p>
              <p className="text-orange-800 dark:text-orange-300">
                {outsideScheduleHint ||
                  "Anda mengisi jurnal di luar hari atau jadwal mengajar yang terdaftar."}{" "}
                Entri ini akan ditandai untuk peninjauan &amp; validasi Waka Kurikulum / Kepala Sekolah.
              </p>
            </div>
          </div>
          <div className="space-y-1">
            <label className="block font-semibold text-orange-950 dark:text-orange-100">
              Alasan Mengisi di Luar Jadwal (Wajib) *
            </label>
            <Textarea
              rows={2}
              required
              disabled={isLocked}
              value={outsideScheduleReason}
              onChange={(e) => setOutsideScheduleReason(e.target.value)}
              placeholder="Contoh: Tukar jam dengan guru mapel lain / jam pengganti / susulan pertemuan yang tertunda"
              className="min-h-[68px] border-orange-300 bg-white text-xs dark:border-orange-700 dark:bg-zinc-900"
            />
          </div>
        </div>
      )}

      {/* Auto-fill Konteks Sesi */}
      <Card className="border-emerald-200 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20">
        <CardContent className="grid grid-cols-2 gap-3 p-4 md:grid-cols-3 lg:grid-cols-6">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-zinc-400">
              Kelas
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              {className}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-zinc-400">
              Mata Pelajaran
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              {subjectName}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-zinc-400">
              Hari &amp; Tanggal
            </p>
            <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">
              {formatIndonesianDate(date)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-zinc-400">
              Jam Pelajaran
            </p>
            <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">
              {lessonHourLabel}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-zinc-400">
              Guru Pengampu
            </p>
            <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">
              {teacherName}
            </p>
          </div>
          <div>
            <label className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-zinc-400">
              Pertemuan Ke-
            </label>
            <Input
              type="number"
              min={1}
              disabled={isLocked}
              value={meetingNumber}
              onChange={(e) =>
                setMeetingNumber(Math.max(1, Number(e.target.value) || 1))
              }
              className="mt-0.5 h-8 min-h-[34px] w-24 bg-white"
            />
          </div>
        </CardContent>
      </Card>

      {/* Carry-over Saran dari Pertemuan Sebelumnya */}
      {carryOverNote && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm dark:border-amber-800 dark:bg-amber-950/40">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold text-amber-900 dark:text-amber-200">
              Catatan Lanjutan dari Pertemuan Sebelumnya
            </p>
            <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
              {carryOverNote}
            </p>
          </div>
        </div>
      )}

      {/* 1. Tujuan Pembelajaran & Standar Proses */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>1. Tujuan & Standar Proses (Permendikdasmen 1/2026)</CardTitle>
            <Link
              href="/tp"
              prefetch={false}
              className="text-xs font-medium text-[#297bbf] hover:underline dark:text-[#60a5fa]"
            >
              + Kelola Bank TP
            </Link>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Bank TP/ATP */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Tujuan Pembelajaran (TP/ATP)
            </label>
            {learningObjectives.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500 dark:border-zinc-700">
                Belum ada TP untuk mapel & tingkat ini. Anda tetap dapat mengisi materi di bawah atau{" "}
                <Link href="/tp" className="font-semibold text-[#297bbf] underline">
                  tambah TP terlebih dahulu
                </Link>
                .
              </p>
            ) : (
              <MultiSelectDropdown
                options={learningObjectives.map((tp) => ({
                  value: tp.id,
                  label: tp.description,
                }))}
                selected={tpIds}
                onChange={setTpIds}
                disabled={isLocked}
                searchable
                accentColor="blue"
                placeholder="Pilih Tujuan Pembelajaran (bisa lebih dari 1)..."
                searchPlaceholder="Cari isi TP..."
              />
            )}
          </div>

          {/* Prinsip Pembelajaran */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Prinsip Pembelajaran *
            </label>
            <MultiSelectDropdown
              options={LEARNING_PRINCIPLES.map((item) => ({
                value: item.id,
                label: item.label,
              }))}
              selected={principles}
              onChange={setPrinciples}
              disabled={isLocked}
              accentColor="emerald"
              placeholder="Pilih Prinsip Pembelajaran (bisa lebih dari 1)..."
            />
          </div>

          {/* Pengalaman Belajar */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Pengalaman / Tahap Belajar *
            </label>
            <MultiSelectDropdown
              options={LEARNING_PHASES.map((item) => ({
                value: item.id,
                label: item.label,
              }))}
              selected={phases}
              onChange={setPhases}
              disabled={isLocked}
              accentColor="teal"
              placeholder="Pilih Pengalaman Belajar (bisa lebih dari 1)..."
            />
          </div>
        </CardContent>
      </Card>

      {/* 2. Materi & Kegiatan */}
      <Card>
        <CardHeader>
          <CardTitle>2. Materi & Kegiatan Pembelajaran</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Ringkasan Materi / Topik *
            </label>
            <Textarea
              required
              rows={3}
              disabled={isLocked}
              value={materialSummary}
              onChange={(e) => setMaterialSummary(e.target.value)}
              placeholder="Contoh: Sifat-sifat bilangan berpangkat dan penerapannya"
              className="min-h-[88px] resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Kegiatan Pembelajaran *
            </label>
            <Textarea
              required
              rows={6}
              disabled={isLocked}
              value={activitySummary}
              onChange={(e) => setActivitySummary(e.target.value)}
              placeholder="Contoh: Apersepsi kontekstual, diskusi kelompok LKPD, presentasi hasil, dan refleksi singkat."
              className="min-h-[160px] resize-y"
            />
          </div>
        </CardContent>
      </Card>

      {/* 3. Absensi Default Hadir */}
      <Card>
        <CardHeader className="space-y-2.5 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#297bbf]" />
              <CardTitle>3. Absensi Siswa (Default Hadir Semua)</CardTitle>
            </div>
            {!isLocked && absentCount > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetAllPresent}
                className="h-7 min-h-[28px] px-2.5 text-xs"
              >
                Set Semua Hadir
              </Button>
            )}
          </div>

          {/* Ringkasan Kehadiran Langsung */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Badge variant="secondary">Total: {students.length}</Badge>
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              Hadir: {presentCount}
            </span>
            <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
              A: {attendanceCounts.alpa}
            </span>
            <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 font-medium text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
              I: {attendanceCounts.izin}
            </span>
            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              S: {attendanceCounts.sakit}
            </span>
            {attendanceCounts.dispensasi > 0 && (
              <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-medium text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                D: {attendanceCounts.dispensasi}
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5 pt-0">
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            Default <strong>H</strong> (Hadir). Ketuk <strong>A</strong> (Alpa),{" "}
            <strong>I</strong> (Izin), <strong>S</strong> (Sakit), atau{" "}
            <strong>D</strong> (Dispensasi) untuk menandai ketidakhadiran.
          </p>

          {students.length > 0 && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <Input
                placeholder="Cari nama siswa..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="h-9 min-h-[36px] text-xs sm:max-w-xs"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAttendanceFilter("all")}
                  className={`min-h-[32px] rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    attendanceFilter === "all"
                      ? "border-[#297bbf] bg-[#eff6fc] text-[#1a4f7d] dark:border-[#3b93db] dark:bg-[#297bbf]/20 dark:text-[#93c5fd]"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  }`}
                >
                  Semua ({students.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAttendanceFilter("absent")}
                  className={`min-h-[32px] rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    attendanceFilter === "absent"
                      ? "border-rose-500 bg-rose-50 text-rose-800 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-300"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  }`}
                >
                  Tidak Hadir ({absentCount})
                </button>
              </div>
            </div>
          )}

          {students.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
              Belum ada data siswa aktif di rombel ini.
            </p>
          ) : filteredStudents.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
              {attendanceFilter === "absent" && absentCount === 0
                ? "Semua siswa hadir."
                : "Tidak ada siswa yang sesuai dengan pencarian."}
            </p>
          ) : (
            <>
              {/* Tampilan Mobile: Baris Padat 1 Baris per Siswa (Tanpa NIS) */}
              <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 dark:divide-zinc-800 dark:border-zinc-800 md:hidden">
                {filteredStudents.map((st, idx) => {
                  const entry = attendanceMap[st.id];
                  const statusMeta = entry
                    ? ATTENDANCE_STATUS_OPTIONS.find(
                        (o) => o.value === entry.status
                      )
                    : null;

                  return (
                    <div
                      key={st.id}
                      className={`px-2.5 py-2 transition-colors ${
                        entry
                          ? "bg-amber-50/50 dark:bg-amber-950/20"
                          : "bg-white dark:bg-zinc-900"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="min-w-0 flex-1 truncate text-xs font-medium text-slate-900 dark:text-zinc-100">
                          <span className="mr-1 text-[11px] text-slate-400">
                            {idx + 1}.
                          </span>
                          {st.full_name}
                        </p>

                        <div
                          className="flex shrink-0 items-center gap-1"
                          role="group"
                          aria-label={`Status kehadiran ${st.full_name}`}
                        >
                          <button
                            type="button"
                            disabled={isLocked}
                            title="Hadir"
                            aria-label="Hadir"
                            aria-pressed={!entry}
                            onClick={() => setStudentAbsent(st.id, "hadir")}
                            className={`flex h-7 w-7 items-center justify-center rounded-md border text-[11px] font-bold transition-all active:scale-95 disabled:opacity-60 ${
                              !entry
                                ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                                : "border-slate-200 bg-white text-slate-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                            }`}
                          >
                            H
                          </button>
                          {ATTENDANCE_STATUS_OPTIONS.map((opt) => {
                            const isSelected = entry?.status === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={isLocked}
                                title={opt.label}
                                aria-label={opt.label}
                                aria-pressed={isSelected}
                                onClick={() => setStudentAbsent(st.id, opt.value)}
                                className={`flex h-7 w-7 items-center justify-center rounded-md border text-[11px] font-bold transition-all active:scale-95 disabled:opacity-60 ${
                                  isSelected
                                    ? opt.activeClass
                                    : "border-slate-200 bg-white text-slate-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                                }`}
                              >
                                {opt.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {entry && (
                        <div className="mt-1.5">
                          <Input
                            disabled={isLocked}
                            placeholder={
                              statusMeta?.placeholder ??
                              "Keterangan ketidakhadiran..."
                            }
                            value={entry.note}
                            onChange={(e) =>
                              setStudentNote(st.id, e.target.value)
                            }
                            aria-label={`Keterangan ketidakhadiran ${st.full_name}`}
                            className="h-8 min-h-[32px] text-xs"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Tampilan Desktop/Tablet: Tabel Padat Tanpa NIS */}
              <div className="hidden overflow-hidden rounded-xl border border-slate-200 dark:border-zinc-800 md:block">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-800/70 dark:text-zinc-400">
                        <th className="w-10 px-3 py-2 text-center">No</th>
                        <th className="px-3 py-2">Nama Siswa</th>
                        <th className="w-[215px] px-3 py-2">
                          Status (H / A / I / S / D)
                        </th>
                        <th className="min-w-[200px] px-3 py-2">
                          Keterangan Ketidakhadiran
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {filteredStudents.map((st, idx) => {
                        const entry = attendanceMap[st.id];
                        const statusMeta = entry
                          ? ATTENDANCE_STATUS_OPTIONS.find(
                              (o) => o.value === entry.status
                            )
                          : null;

                        return (
                          <tr
                            key={st.id}
                            className={
                              entry
                                ? "bg-amber-50/40 dark:bg-amber-950/15"
                                : "bg-white hover:bg-slate-50/70 dark:bg-zinc-900 dark:hover:bg-zinc-800/40"
                            }
                          >
                            <td className="px-3 py-1.5 text-center font-medium text-slate-500 dark:text-zinc-400">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-1.5">
                              <p className="text-sm font-medium leading-tight text-slate-900 dark:text-zinc-100">
                                {st.full_name}
                              </p>
                            </td>
                            <td className="px-3 py-1.5">
                              <div
                                className="inline-flex items-center gap-1"
                                role="group"
                                aria-label={`Status kehadiran ${st.full_name}`}
                              >
                                <button
                                  type="button"
                                  disabled={isLocked}
                                  title="Hadir"
                                  aria-label="Hadir"
                                  aria-pressed={!entry}
                                  onClick={() =>
                                    setStudentAbsent(st.id, "hadir")
                                  }
                                  className={`flex h-8 w-8 items-center justify-center rounded-md border text-xs font-bold transition-colors disabled:opacity-60 ${
                                    !entry
                                      ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                                      : "border-slate-200 bg-white text-slate-500 hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                                  }`}
                                >
                                  H
                                </button>
                                {ATTENDANCE_STATUS_OPTIONS.map((opt) => {
                                  const isSelected =
                                    entry?.status === opt.value;
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      disabled={isLocked}
                                      title={opt.label}
                                      aria-label={opt.label}
                                      aria-pressed={isSelected}
                                      onClick={() =>
                                        setStudentAbsent(st.id, opt.value)
                                      }
                                      className={`flex h-8 w-8 items-center justify-center rounded-md border text-xs font-bold transition-colors disabled:opacity-60 ${
                                        isSelected
                                          ? opt.activeClass
                                          : "border-slate-200 bg-white text-slate-500 hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                                      }`}
                                    >
                                      {opt.shortLabel}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="px-3 py-1.5">
                              {entry ? (
                                <Input
                                  disabled={isLocked}
                                  placeholder={
                                    statusMeta?.placeholder ??
                                    "Alasan / keterangan ketidakhadiran..."
                                  }
                                  value={entry.note}
                                  onChange={(e) =>
                                    setStudentNote(st.id, e.target.value)
                                  }
                                  aria-label={`Keterangan ketidakhadiran ${st.full_name}`}
                                  className="h-8 min-h-[32px] text-xs"
                                />
                              ) : (
                                <span className="text-xs text-slate-400 dark:text-zinc-500">
                                  —
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* 4. Keterlaksanaan, Refleksi & Foto */}
      <Card>
        <CardHeader>
          <CardTitle>4. Keterlaksanaan, Refleksi & Dokumentasi</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Status Keterlaksanaan *
            </label>
            <SingleSelectDropdown
              options={OUTCOME_STATUS_OPTIONS.map((opt) => ({
                value: opt.value,
                label: opt.label,
                description: opt.description,
              }))}
              value={outcomeStatus}
              onChange={(val) => setOutcomeStatus(val as OutcomeStatus)}
              disabled={isLocked}
              placeholder="Pilih Status Keterlaksanaan (pilih satu)..."
            />
          </div>

          {outcomeStatus !== "" && outcomeStatus !== "tercapai" && (
            <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
              <label className="flex items-center gap-1.5 text-xs font-medium text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                Catatan untuk Pertemuan Berikutnya
              </label>
              <Input
                disabled={isLocked}
                value={nextMeetingNote}
                onChange={(e) => setNextMeetingNote(e.target.value)}
                placeholder="Mis. Lanjutkan pembahasan soal nomor 3-5 sebelum kuis."
              />
            </div>
          )}

          {/* Tag Cepat Kendala & Refleksi */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Tag Cepat Situasi & Kendala Kelas
            </label>
            <MultiSelectDropdown
              options={OBSTACLE_QUICK_TAGS.map((tag) => ({
                value: tag,
                label: tag,
              }))}
              selected={obstacleTags}
              onChange={setObstacleTags}
              disabled={isLocked}
              searchable
              accentColor="slate"
              placeholder="Pilih tag situasi / kendala kelas (bisa lebih dari 1)..."
              searchPlaceholder="Cari tag kendala..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Catatan Refleksi Singkat (Opsional)
            </label>
            <Textarea
              rows={4}
              disabled={isLocked}
              value={reflectionNote}
              onChange={(e) => setReflectionNote(e.target.value)}
              placeholder="Catatan reflektif guru tentang respon belajar siswa..."
              className="min-h-[112px] resize-y"
            />
          </div>

          {/* Upload Foto Terkompresi WebP + Watermark (1 Slot: Foto Kegiatan Mengajar) */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Dokumentasi Kegiatan (Opsional, otomatis dikompresi WebP &le; 120 KB + watermark waktu &amp; lokasi jika GPS aktif)
            </label>
            <div className="max-w-md">
              {[
                {
                  slot: "kegiatan" as const,
                  index: 0,
                  title: "Foto Kegiatan Mengajar",
                  capture: "environment" as const,
                },
              ].map((cfg) => {
                const photo = photos[cfg.index]?.url ? photos[cfg.index] : null;
                return (
                  <div
                    key={cfg.slot}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <div className="mb-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                        {cfg.title}
                      </p>
                    </div>

                    {photo ? (
                      <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
                        <img
                          src={photo.url}
                          alt={cfg.title}
                          loading="lazy"
                          decoding="async"
                          className="h-36 w-full object-cover"
                        />
                        {photo.compressionInfo && (
                          <p className="truncate px-2 py-1 text-[10px] text-emerald-700 dark:text-emerald-400">
                            {photo.compressionInfo}
                          </p>
                        )}
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => setPhotos([])}
                            className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-white shadow"
                            aria-label={`Hapus ${cfg.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ) : !isLocked ? (
                      <label className="flex h-28 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
                        <Camera className="h-5 w-5 text-[#297bbf]" />
                        <span>
                          {uploadingPhoto ? "Memproses..." : `Ambil ${cfg.title}`}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          capture={cfg.capture}
                          className="hidden"
                          disabled={uploadingPhoto}
                          onChange={handlePhotoUpload}
                        />
                      </label>
                    ) : (
                      <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400 dark:border-zinc-800">
                        Tidak ada foto
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons: statis di bawah pada mobile, sticky di desktop */}
      {!isLocked && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs md:sticky md:bottom-4 md:z-10 md:bg-white/95 md:shadow-md md:backdrop-blur dark:border-zinc-800 dark:bg-zinc-900 md:dark:bg-zinc-900/95">
          <p className="text-xs text-slate-600 dark:text-zinc-400">
            Absensi:{" "}
            <strong className="text-emerald-700 dark:text-emerald-400">
              {presentCount}/{students.length} Hadir
            </strong>
            {absentCount > 0 && (
              <span className="ml-1.5 text-slate-500">
                (
                {[
                  attendanceCounts.alpa > 0
                    ? `${attendanceCounts.alpa} A`
                    : null,
                  attendanceCounts.izin > 0
                    ? `${attendanceCounts.izin} I`
                    : null,
                  attendanceCounts.sakit > 0
                    ? `${attendanceCounts.sakit} S`
                    : null,
                  attendanceCounts.dispensasi > 0
                    ? `${attendanceCounts.dispensasi} D`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                )
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              disabled={saving || uploadingPhoto}
              onClick={() => handleSubmit("submitted")}
            >
              <Send className="h-4 w-4" />
              <span>{saving ? "Menyimpan..." : "Kirim Jurnal"}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
