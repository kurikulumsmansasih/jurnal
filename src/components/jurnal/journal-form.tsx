"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CloudOff,
  Lightbulb,
  Lock,
  Save,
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
import { formatIndonesianDate, getDayLabelFromDate } from "@/lib/utils/date";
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
  Student,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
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
}

interface PhotoPreviewMeta {
  url: string;
  compressionInfo?: string;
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
}: JournalFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const draftKey = scheduleId
    ? `${date}_${scheduleId}_${teacherId}`
    : `${date}_manual_${classId}_${subjectId}_${teacherId}`;
  const isLocked = existingJournal?.is_locked ?? false;

  const [meetingNumber, setMeetingNumber] = useState<number>(
    existingJournal?.meeting_number ?? defaultMeetingNumber
  );
  const [tpIds, setTpIds] = useState<string[]>(
    existingJournal?.tp_ids ?? prefillFromCopy?.tp_ids ?? []
  );
  const [principles, setPrinciples] = useState<string[]>(
    existingJournal?.learning_principles ??
      prefillFromCopy?.learning_principles ?? ["berkesadaran", "bermakna"]
  );
  const [phases, setPhases] = useState<string[]>(
    existingJournal?.learning_phases ??
      prefillFromCopy?.learning_phases ?? ["memahami", "mengaplikasi"]
  );
  const [materialSummary, setMaterialSummary] = useState<string>(
    existingJournal?.material_summary ?? prefillFromCopy?.material_summary ?? ""
  );
  const [activitySummary, setActivitySummary] = useState<string>(
    existingJournal?.activity_summary ?? prefillFromCopy?.activity_summary ?? ""
  );
  const [outcomeStatus, setOutcomeStatus] = useState<OutcomeStatus>(
    existingJournal?.outcome_status ?? "tercapai"
  );
  const [nextMeetingNote, setNextMeetingNote] = useState<string>(
    existingJournal?.next_meeting_note ?? ""
  );
  const [obstacleTags, setObstacleTags] = useState<string[]>(
    existingJournal?.obstacle_tags ?? ["Kondusif"]
  );
  const [reflectionNote, setReflectionNote] = useState<string>(
    existingJournal?.reflection_note ?? ""
  );
  const [photos, setPhotos] = useState<PhotoPreviewMeta[]>(
    (existingJournal?.photo_urls ?? []).map((url) => ({ url }))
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

  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [offlineRestored, setOfflineRestored] = useState(false);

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
        outcome_status: outcomeStatus,
        next_meeting_note: nextMeetingNote,
        obstacle_tags: obstacleTags,
        reflection_note: reflectionNote,
        photo_urls: photos.map((p) => p.url),
        attendance: attendanceList,
        pending_sync: false,
        target_status: "draft",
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
  ]);

  const toggleArrayItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    val: string
  ) => {
    setList(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  };

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        (s.nis ?? "").toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const absentCount = Object.keys(attendanceMap).length;
  const presentCount = Math.max(0, students.length - absentCount);

  const setStudentAbsent = (studentId: string, status: AttendanceStatus | "hadir") => {
    if (status === "hadir") {
      setAttendanceMap((prev) => {
        const next = { ...prev };
        delete next[studentId];
        return next;
      });
      setActiveStudentId(null);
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
    if (photos.length >= 2) {
      toast({
        type: "error",
        title: "Maksimal 2 foto",
        description: "Hapus salah satu foto jika ingin mengganti.",
      });
      return;
    }

    setUploadingPhoto(true);
    try {
      const compressed = await compressImageToWebP(file);
      const info = `${formatBytes(compressed.originalSize)} → ${formatBytes(
        compressed.compressedSize
      )} (WebP ${compressed.width}×${compressed.height})`;

      const supabase = createClient();
      const uniqueId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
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

      setPhotos((prev) => [...prev, { url: publicUrl, compressionInfo: info }]);
      toast({
        type: "success",
        title: "Foto dikompresi & diunggah",
        description: info,
      });
    } catch {
      toast({
        type: "error",
        title: "Gagal mengunggah foto",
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
        outcome_status: outcomeStatus,
        next_meeting_note: nextMeetingNote.trim(),
        obstacle_tags: obstacleTags,
        reflection_note: reflectionNote.trim(),
        photo_urls: photos.map((p) => p.url),
        attendance: attendanceEntries,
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
        outcome_status: outcomeStatus,
        next_meeting_note:
          outcomeStatus === "tercapai" ? "" : nextMeetingNote.trim(),
        obstacle_tags: obstacleTags,
        reflection_note: reflectionNote.trim(),
        photo_urls: photos.map((p) => p.url),
        status: targetStatus,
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
      await supabase
        .from("journal_attendance")
        .delete()
        .eq("journal_id", journalId);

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
      toast({
        type: "success",
        title:
          targetStatus === "submitted"
            ? "Jurnal berhasil dikirim"
            : "Draft jurnal disimpan",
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

      {isLocked && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-300 bg-slate-100 p-3.5 text-sm text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Jurnal ini sudah dikunci (tutup buku bulanan) dan bersifat baca saja.
          </span>
        </div>
      )}

      {/* Auto-fill Konteks Sesi */}
      <Card className="border-emerald-200 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20">
        <CardContent className="grid gap-2 p-4 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-zinc-400">
              Kelas & Mapel
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              {className} • {subjectName}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-zinc-400">
              Hari & Tanggal
            </p>
            <p className="text-sm font-medium">
              {getDayLabelFromDate(date)}, {formatIndonesianDate(date)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-zinc-400">
              Jam Pelajaran & Guru
            </p>
            <p className="text-sm font-medium">
              {lessonHourLabel} • {teacherName}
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
              className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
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
                <Link href="/tp" className="font-semibold text-emerald-700 underline">
                  tambah TP terlebih dahulu
                </Link>
                .
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {learningObjectives.map((tp) => {
                  const selected = tpIds.includes(tp.id);
                  return (
                    <button
                      key={tp.id}
                      type="button"
                      disabled={isLocked}
                      onClick={() => toggleArrayItem(tpIds, setTpIds, tp.id)}
                      className={`touch-target flex items-center gap-1.5 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        selected
                          ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                      <span>
                        <strong className="text-[#297bbf]">
                          [ATP #{tp.atp_order ?? 1}]
                        </strong>{" "}
                        <strong>{tp.code}</strong>: {tp.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Prinsip Pembelajaran */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Prinsip Pembelajaran *
            </label>
            <div className="flex flex-wrap gap-2">
              {LEARNING_PRINCIPLES.map((item) => {
                const selected = principles.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      toggleArrayItem(principles, setPrinciples, item.id)
                    }
                    className={`touch-target inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                      selected
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pengalaman Belajar */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Pengalaman / Tahap Belajar *
            </label>
            <div className="flex flex-wrap gap-2">
              {LEARNING_PHASES.map((item) => {
                const selected = phases.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() => toggleArrayItem(phases, setPhases, item.id)}
                    className={`touch-target inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                      selected
                        ? "border-teal-600 bg-teal-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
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
            <Input
              required
              disabled={isLocked}
              value={materialSummary}
              onChange={(e) => setMaterialSummary(e.target.value)}
              placeholder="Contoh: Sifat-sifat bilangan berpangkat dan penerapannya"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Kegiatan Pembelajaran *
            </label>
            <Textarea
              required
              disabled={isLocked}
              value={activitySummary}
              onChange={(e) => setActivitySummary(e.target.value)}
              placeholder="Contoh: Apersepsi kontekstual, diskusi kelompok LKPD, presentasi hasil, dan refleksi singkat."
            />
          </div>
        </CardContent>
      </Card>

      {/* 3. Absensi Default Hadir */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-600" />
              <CardTitle>3. Absensi Siswa (Default Hadir)</CardTitle>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <Badge variant="default">Hadir: {presentCount}</Badge>
              {absentCount > 0 && (
                <Badge variant="warning">Tidak Hadir: {absentCount}</Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Semua siswa otomatis berstatus <strong>Hadir</strong>. Ketuk nama siswa yang{" "}
            <strong>tidak hadir</strong> untuk mencatat Sakit, Izin, Alpa, atau Dispensasi.
          </p>

          {students.length > 0 && (
            <Input
              placeholder="Cari nama atau NIS siswa..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
            />
          )}

          {students.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
              Belum ada data siswa aktif di rombel ini.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {filteredStudents.map((st) => {
                const entry = attendanceMap[st.id];
                const isExpanded = activeStudentId === st.id;
                const statusMeta = entry
                  ? ATTENDANCE_STATUS_OPTIONS.find((o) => o.value === entry.status)
                  : null;

                return (
                  <div
                    key={st.id}
                    className={`rounded-xl border p-2.5 transition-colors ${
                      entry
                        ? "border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/30"
                        : "border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() =>
                        setActiveStudentId(isExpanded ? null : st.id)
                      }
                      className="flex min-h-[40px] w-full items-center justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-zinc-100">
                          {st.full_name}
                        </p>
                        {st.nis && (
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                            NIS: {st.nis}
                          </p>
                        )}
                      </div>
                      {statusMeta ? (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          Hadir
                        </span>
                      )}
                    </button>

                    {(isExpanded || entry) && !isLocked && (
                      <div className="mt-2 space-y-2 border-t border-slate-200/70 pt-2 dark:border-zinc-800">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setStudentAbsent(st.id, "hadir")}
                            className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-medium ${
                              !entry
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-slate-300 bg-white text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                            }`}
                          >
                            Hadir
                          </button>
                          {ATTENDANCE_STATUS_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setStudentAbsent(st.id, opt.value)}
                              className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-medium ${
                                entry?.status === opt.value
                                  ? "border-slate-900 bg-slate-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                                  : "border-slate-300 bg-white text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        {entry && (
                          <Input
                            placeholder="Catatan singkat (opsional)"
                            value={entry.note}
                            onChange={(e) => setStudentNote(st.id, e.target.value)}
                            className="h-9 min-h-[36px] text-xs"
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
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
              Status Keterlaksanaan
            </label>
            <div className="grid gap-2 sm:grid-cols-3">
              {OUTCOME_STATUS_OPTIONS.map((opt) => {
                const selected = outcomeStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isLocked}
                    onClick={() => setOutcomeStatus(opt.value)}
                    className={`touch-target rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? "border-emerald-600 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/50"
                        : "border-slate-200 bg-white hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900"
                    }`}
                  >
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {outcomeStatus !== "tercapai" && (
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
            <div className="flex flex-wrap gap-2">
              {OBSTACLE_QUICK_TAGS.map((tag) => {
                const selected = obstacleTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      toggleArrayItem(obstacleTags, setObstacleTags, tag)
                    }
                    className={`touch-target rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-slate-900 bg-slate-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Catatan Refleksi Singkat (Opsional)
            </label>
            <Textarea
              disabled={isLocked}
              value={reflectionNote}
              onChange={(e) => setReflectionNote(e.target.value)}
              placeholder="Catatan reflektif guru tentang respon belajar siswa..."
              className="min-h-[70px]"
            />
          </div>

          {/* Upload Foto Terkompresi WebP */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Dokumentasi Kegiatan (Opsional, maks. 2 foto, otomatis dikompresi WebP &lt; 150 KB)
            </label>
            <div className="flex flex-wrap items-start gap-3">
              {photos.map((photo, idx) => (
                <div
                  key={photo.url}
                  className="relative w-36 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <img
                    src={photo.url}
                    alt={`Dokumentasi ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="h-24 w-full object-cover"
                  />
                  {photo.compressionInfo && (
                    <p className="truncate px-2 py-1 text-[10px] text-emerald-700 dark:text-emerald-400">
                      {photo.compressionInfo}
                    </p>
                  )}
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-white shadow"
                      aria-label="Hapus foto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}

              {!isLocked && photos.length < 2 && (
                <label className="flex h-24 w-36 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
                  <Camera className="h-5 w-5 text-emerald-600" />
                  <span>{uploadingPhoto ? "Mengompresi..." : "Tambah Foto"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={handlePhotoUpload}
                  />
                </label>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      {!isLocked && (
        <div className="sticky bottom-16 z-10 flex flex-wrap items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-md backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95 md:bottom-4">
          <Button
            type="button"
            variant="outline"
            disabled={saving || uploadingPhoto}
            onClick={() => handleSubmit("draft")}
          >
            <Save className="h-4 w-4" />
            <span>Simpan Draft</span>
          </Button>
          <Button
            type="button"
            disabled={saving || uploadingPhoto}
            onClick={() => handleSubmit("submitted")}
          >
            <Send className="h-4 w-4" />
            <span>{saving ? "Menyimpan..." : "Kirim Jurnal"}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
