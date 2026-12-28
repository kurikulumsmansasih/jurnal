"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Eye,
  Lock,
  MessageSquarePlus,
  Radio,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatIndonesianDate } from "@/lib/utils/date";
import { JOURNAL_STATUS_LABELS } from "@/lib/constants/curriculum";
import type { JournalStatus, QrStatus, UserRole } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

const ObstacleChart = dynamic(
  () => import("./obstacle-chart").then((mod) => mod.ObstacleChart),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 w-full items-center justify-center text-xs text-slate-400">
        Memuat grafik...
      </div>
    ),
  }
);

export interface MonitoringStats {
  date: string;
  total_schedules: number;
  filled_journals: number;
  draft_journals: number;
  substitutions: number;
  completion_rate: number;
}

export interface UnfilledSessionItem {
  id: string;
  lesson_hour_start: number;
  lesson_hour_end: number;
  class_name: string;
  subject_name: string;
  teacher_name: string;
}

export interface EarlyAbsentAlert {
  student_id: string;
  student_name: string;
  nis: string | null;
  class_name: string;
  alpa_count: number;
  subjects: string[];
}

export interface ObstaclePattern {
  tag: string;
  total: number;
}

export interface MonitoringJournalItem {
  id: string;
  date: string;
  teacher_id: string;
  teacher_name: string;
  class_name: string;
  subject_name: string;
  material_summary: string;
  status: JournalStatus;
  is_locked: boolean;
  qr_verified?: boolean;
  qr_status?: QrStatus;
  qr_override_reason?: string | null;
  is_outside_schedule?: boolean;
  outside_schedule_reason?: string | null;
}

export function MonitoringDashboard({
  userRole,
  authorId,
  authorSignatureUrl,
  today,
  stats,
  unfilledSessions,
  absentAlerts,
  obstaclePatterns,
  recentJournals,
}: {
  userRole: UserRole;
  authorId: string;
  authorSignatureUrl: string | null;
  today: string;
  stats: MonitoringStats;
  unfilledSessions: UnfilledSessionItem[];
  absentAlerts: EarlyAbsentAlert[];
  obstaclePatterns: ObstaclePattern[];
  recentJournals: MonitoringJournalItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [liveConnected, setLiveConnected] = useState(false);
  const [qrFilter, setQrFilter] = useState<
    "all" | QrStatus | "outside_schedule"
  >("all");
  const canDeleteJournal =
    userRole === "admin" || userRole === "kepala_sekolah";

  const filteredJournals =
    qrFilter === "all"
      ? recentJournals
      : qrFilter === "outside_schedule"
        ? recentJournals.filter((j) => j.is_outside_schedule)
        : recentJournals.filter(
            (j) => (j.qr_status ?? "tanpa_qr") === qrFilter
          );

  // Hapus jurnal (admin / kepala sekolah)
  const [deleteTarget, setDeleteTarget] =
    useState<MonitoringJournalItem | null>(null);
  const [deletingJournal, setDeletingJournal] = useState(false);

  // Detail modal (lazy-load kolom berat hanya saat dibuka untuk hemat egress)
  const [detailTarget, setDetailTarget] =
    useState<MonitoringJournalItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<{
    tp_labels: string[];
    learning_principles: string[];
    learning_phases: string[];
    activity_summary: string;
    outcome_status: string;
    obstacle_tags: string[];
    reflection_note: string;
    photo_urls: string[];
  } | null>(null);

  const openDetailModal = async (j: MonitoringJournalItem) => {
    setDetailTarget(j);
    setDetailData(null);
    setDetailLoading(true);
    try {
      const supabase = createClient();
      const { data: row } = await supabase
        .from("journals")
        .select(
          "tp_ids, learning_principles, learning_phases, activity_summary, outcome_status, obstacle_tags, reflection_note, photo_urls"
        )
        .eq("id", j.id)
        .single();

      if (!row) return;
      const tpIds = (row.tp_ids as string[] | null) ?? [];
      let tpLabels: string[] = [];
      if (tpIds.length > 0) {
        const { data: tps } = await supabase
          .from("learning_objectives")
          .select("description")
          .in("id", tpIds);
        tpLabels = (tps ?? []).map((t) => t.description as string);
      }
      setDetailData({
        tp_labels: tpLabels,
        learning_principles: (row.learning_principles as string[] | null) ?? [],
        learning_phases: (row.learning_phases as string[] | null) ?? [],
        activity_summary: (row.activity_summary as string | null) ?? "",
        outcome_status: (row.outcome_status as string | null) ?? "",
        obstacle_tags: (row.obstacle_tags as string[] | null) ?? [],
        reflection_note: (row.reflection_note as string | null) ?? "",
        photo_urls: (row.photo_urls as string[] | null) ?? [],
      });
    } finally {
      setDetailLoading(false);
    }
  };

  // Umpan balik & Validasi modal
  const [feedbackTarget, setFeedbackTarget] =
    useState<MonitoringJournalItem | null>(null);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [validateSession, setValidateSession] = useState(true);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  // Tutup buku bulanan
  const [lockMonth, setLockMonth] = useState(today.slice(0, 7));
  const [lockingMonth, setLockingMonth] = useState(false);

  // Supabase Realtime HANYA di halaman monitoring ini
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("monitoring-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "journals" },
        () => router.refresh()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "journal_substitutions" },
        () => router.refresh()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "journal_attendance" },
        () => router.refresh()
      )
      .subscribe((status) => {
        setLiveConnected(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [router]);

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackTarget) return;
    setSubmittingFeedback(true);
    try {
      const supabase = createClient();
      const { error: fbError } = await supabase.from("journal_feedback").insert({
        journal_id: feedbackTarget.id,
        teacher_id: feedbackTarget.teacher_id,
        period_month: feedbackTarget.date.slice(0, 7),
        author_id: authorId,
        note: feedbackNote.trim() || "Terlaksana dengan baik.",
        is_validation: validateSession,
        signature_url: validateSession ? authorSignatureUrl : null,
      });
      if (fbError) throw fbError;

      if (validateSession) {
        const { error: updateErr } = await supabase
          .from("journals")
          .update({ status: "validated", is_locked: true })
          .eq("id", feedbackTarget.id);
        if (updateErr) throw updateErr;
      } else {
        const { error: updateErr } = await supabase
          .from("journals")
          .update({ status: "submitted", is_locked: true })
          .eq("id", feedbackTarget.id);
        if (updateErr) throw updateErr;
      }

      toast({
        type: "success",
        title: validateSession
          ? "Jurnal divalidasi & umpan balik terkirim"
          : "Validasi ditolak & jurnal dikunci",
        description: validateSession
          ? undefined
          : "Status bukan draft lagi dan tidak bisa diedit guru kecuali dibuka kembali.",
      });
      setFeedbackTarget(null);
      setFeedbackNote("");
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal mengirim umpan balik",
      });
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleUnvalidateJournal = async (j: MonitoringJournalItem) => {
    if (!canDeleteJournal) return;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("journals")
        .update({ status: "submitted", is_locked: false })
        .eq("id", j.id);
      if (error) throw error;
      toast({
        type: "success",
        title:
          j.status === "validated"
            ? "Validasi dibatalkan"
            : "Kunci jurnal dibuka",
        description: "Guru kini dapat mengedit kembali jurnal ini.",
      });
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal membatalkan validasi" });
    }
  };

  const handleDeleteJournal = async () => {
    if (!deleteTarget || !canDeleteJournal) return;
    setDeletingJournal(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("journals")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;
      toast({
        type: "success",
        title: "Riwayat jurnal berhasil dihapus",
      });
      setDeleteTarget(null);
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal menghapus jurnal",
        description:
          "Pastikan akun memiliki izin hapus (jalankan migrasi 006 untuk Kepala Sekolah).",
      });
    } finally {
      setDeletingJournal(false);
    }
  };

  const handleLockMonth = async () => {
    if (!lockMonth) return;
    setLockingMonth(true);
    try {
      const supabase = createClient();
      const [y, m] = lockMonth.split("-").map(Number);
      const start = `${lockMonth}-01`;
      const endDate = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);

      const { error } = await supabase
        .from("journals")
        .update({ is_locked: true })
        .gte("date", start)
        .lte("date", endDate);

      if (error) throw error;
      toast({
        type: "success",
        title: `Arsip bulan ${lockMonth} dikunci`,
        description: "Guru tidak lagi dapat mengubah entri jurnal pada periode tersebut.",
      });
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal mengunci arsip bulan",
      });
    } finally {
      setLockingMonth(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Live indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
          <Radio
            className={`h-3.5 w-3.5 ${
              liveConnected ? "animate-pulse text-emerald-600" : "text-slate-400"
            }`}
          />
          <span>
            {liveConnected
              ? "Pemantauan Real-Time Aktif"
              : "Menghubungkan pemantauan..."}
          </span>
        </div>

        {/* Tutup Buku Bulanan */}
        <div className="flex items-center gap-2">
          <Input
            type="month"
            value={lockMonth}
            onChange={(e) => setLockMonth(e.target.value)}
            className="h-9 min-h-[36px] w-40"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={lockingMonth}
            onClick={handleLockMonth}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{lockingMonth ? "Mengunci..." : "Tutup Buku Bulan"}</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards (Ringkas & Rapi) */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Card className="p-3.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Keterisian Hari Ini
          </p>
          <p className="mt-1 text-2xl font-bold leading-none text-[#297bbf] dark:text-[#60a5fa]">
            {stats.completion_rate}%
          </p>
          <p className="mt-1.5 truncate text-[11px] text-slate-500">
            {stats.filled_journals} dari {stats.total_schedules} sesi
          </p>
        </Card>

        <Card className="p-3.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Draft Berjalan
          </p>
          <p className="mt-1 text-2xl font-bold leading-none text-amber-600">
            {stats.draft_journals}
          </p>
          <p className="mt-1.5 truncate text-[11px] text-slate-500">
            Menunggu dikirim
          </p>
        </Card>

        <Card className="p-3.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Inval / Piket
          </p>
          <p className="mt-1 text-2xl font-bold leading-none text-indigo-600">
            {stats.substitutions}
          </p>
          <p className="mt-1.5 truncate text-[11px] text-slate-500">
            Guru pengganti hari ini
          </p>
        </Card>

        <Card className="p-3.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Deteksi Dini Alpa
          </p>
          <p className="mt-1 text-2xl font-bold leading-none text-rose-600">
            {absentAlerts.length}
          </p>
          <p className="mt-1.5 truncate text-[11px] text-slate-500">
            Alpa &ge; 2 mapel hari ini
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Grafik Pola Kendala Kelas */}
        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart3 className="h-4 w-4 text-emerald-600" />
              <span>Pola Kendala &amp; Situasi Kelas (30 Hari)</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            {obstaclePatterns.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Belum ada data tag kendala pada rentang ini.
              </p>
            ) : (
              <ObstacleChart data={obstaclePatterns} />
            )}
          </CardContent>
        </Card>

        {/* Deteksi Dini Ketidakhadiran */}
        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Users className="h-4 w-4 text-rose-600" />
              <span>Deteksi Dini Siswa Alpa (&ge; 2 Mapel Hari Ini)</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Untuk ditindaklanjuti segera oleh Wali Kelas / BK.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            {absentAlerts.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                <span>Tidak ada siswa dengan Alpa berulang hari ini.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {absentAlerts.map((item) => (
                  <div
                    key={item.student_id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/50 p-3 dark:border-rose-900 dark:bg-rose-950/30"
                  >
                    <div>
                      <p className="text-sm font-semibold text-rose-950 dark:text-rose-200">
                        {item.student_name} ({item.class_name})
                      </p>
                      <p className="text-xs text-rose-800 dark:text-rose-300">
                        Mapel: {item.subjects.join(", ")}
                      </p>
                    </div>
                    <Badge variant="destructive">{item.alpa_count}× Alpa</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Sesi Belum Terisi Hari Ini */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span>Sesi Belum Memiliki Jurnal Hari Ini ({unfilledSessions.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {unfilledSessions.length === 0 ? (
            <p className="py-4 text-sm text-emerald-700 dark:text-emerald-400">
              Seluruh sesi terjadwal hari ini sudah memiliki entri jurnal.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {unfilledSessions.map((u) => (
                <div
                  key={u.id}
                  className="rounded-xl border border-slate-200 p-3 text-xs dark:border-zinc-800"
                >
                  <p className="font-semibold text-slate-900 dark:text-zinc-100">
                    {u.class_name} • {u.subject_name}
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    Jam {u.lesson_hour_start}–{u.lesson_hour_end} • {u.teacher_name}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Jurnal Terbaru untuk Umpan Balik Ringan & Validasi */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Validasi & Umpan Balik Ringan</span>
            </CardTitle>
            <CardDescription>
              Berikan apresiasi atau catatan pembinaan singkat, lalu validasi sesi.
            </CardDescription>
          </div>
          <select
            aria-label="Filter status validasi"
            value={qrFilter}
            onChange={(e) =>
              setQrFilter(
                e.target.value as "all" | QrStatus | "outside_schedule"
              )
            }
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="all">Semua Status</option>
            <option value="outside_schedule">Di Luar Jadwal</option>
            <option value="valid">Valid QR</option>
            <option value="tanpa_qr">Tanpa QR</option>
            <option value="mismatch">QR Tidak Sesuai</option>
          </select>
        </CardHeader>
        <CardContent>
          <div className="space-y-2.5">
            {filteredJournals.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                Tidak ada jurnal dengan filter status QR ini.
              </p>
            ) : (
              filteredJournals.map((j) => (
              <div
                key={j.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-zinc-800 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-500">
                      {formatIndonesianDate(j.date)}
                    </span>
                    <Badge
                      variant={
                        j.status === "validated"
                          ? "info"
                          : j.status === "submitted"
                            ? "default"
                            : "warning"
                      }
                    >
                      {JOURNAL_STATUS_LABELS[j.status]}
                    </Badge>
                    {j.qr_status === "valid" ? (
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Valid QR
                      </span>
                    ) : j.qr_status === "mismatch" ? (
                      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                        QR Tidak Sesuai
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Tanpa QR
                      </span>
                    )}
                    {j.is_outside_schedule && (
                      <span className="inline-flex items-center rounded-full border border-orange-300 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-800 dark:border-orange-800 dark:bg-orange-950/60 dark:text-orange-300">
                        Di Luar Jadwal
                      </span>
                    )}
                    {j.is_locked && <Badge variant="secondary">Terkunci</Badge>}
                  </div>
                  <p className="text-sm font-semibold">
                    {j.teacher_name} — {j.class_name} ({j.subject_name})
                  </p>
                  <p className="line-clamp-1 text-xs text-slate-500">
                    {j.material_summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openDetailModal(j)}
                  >
                    <Eye className="h-4 w-4" />
                    <span>Detail</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={j.status === "validated" ? "outline" : "default"}
                    onClick={() => {
                      setFeedbackTarget(j);
                      setFeedbackNote("");
                      setValidateSession(true);
                    }}
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                    <span>
                      {j.status === "validated"
                        ? "Tambah Catatan"
                        : "Validasi"}
                    </span>
                  </Button>
                  {canDeleteJournal &&
                    (j.status === "validated" || j.is_locked) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleUnvalidateJournal(j)}
                        className="border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
                      >
                        <span>
                          {j.status === "validated"
                            ? "Batal Validasi"
                            : "Buka Kunci"}
                        </span>
                      </Button>
                    )}
                  {canDeleteJournal && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setDeleteTarget(j)}
                      className="border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Hapus</span>
                    </Button>
                  )}
                </div>
              </div>
            ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Modal Detail Lengkap Jurnal (Lazy-Loaded) */}
      {detailTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold">Detail Jurnal Mengajar</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatIndonesianDate(detailTarget.date)} •{" "}
                  {detailTarget.teacher_name} — {detailTarget.class_name} (
                  {detailTarget.subject_name})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
                aria-label="Tutup detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading ? (
              <div className="animate-pulse space-y-2 py-6">
                <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-zinc-800" />
                <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-zinc-800" />
                <div className="h-16 w-full rounded bg-slate-100 dark:bg-zinc-800" />
              </div>
            ) : detailData ? (
              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-700 dark:text-zinc-300">
                    Materi & Kegiatan
                  </p>
                  <p className="mt-0.5 text-slate-900 dark:text-zinc-100">
                    {detailTarget.material_summary || "-"}
                  </p>
                  <p className="mt-0.5 text-slate-600 dark:text-zinc-400">
                    {detailData.activity_summary || "-"}
                  </p>
                </div>

                <div>
                  <p className="font-semibold text-slate-700 dark:text-zinc-300">
                    Tujuan Pembelajaran (TP/ATP)
                  </p>
                  {detailData.tp_labels.length > 0 ? (
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600 dark:text-zinc-400">
                      {detailData.tp_labels.map((tp, idx) => (
                        <li key={idx}>{tp}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-0.5 text-slate-500">-</p>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-zinc-300">
                      Prinsip Pembelajaran
                    </p>
                    <p className="mt-0.5 capitalize text-slate-600 dark:text-zinc-400">
                      {detailData.learning_principles.join(", ") || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-zinc-300">
                      Pengalaman Belajar
                    </p>
                    <p className="mt-0.5 capitalize text-slate-600 dark:text-zinc-400">
                      {detailData.learning_phases.join(", ") || "-"}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-zinc-300">
                      Keterlaksanaan
                    </p>
                    <p className="mt-0.5 capitalize text-slate-600 dark:text-zinc-400">
                      {detailData.outcome_status.replaceAll("_", " ") || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-zinc-300">
                      Situasi & Kendala Kelas
                    </p>
                    <p className="mt-0.5 text-slate-600 dark:text-zinc-400">
                      {detailData.obstacle_tags.join(", ") || "-"}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="font-semibold text-slate-700 dark:text-zinc-300">
                    Catatan Refleksi
                  </p>
                  <p className="mt-0.5 text-slate-600 dark:text-zinc-400">
                    {detailData.reflection_note || "-"}
                  </p>
                </div>

                <div>
                  <p className="font-semibold text-slate-700 dark:text-zinc-300">
                    Status Validasi QR Kelas
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    {detailTarget.qr_status === "valid" ? (
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Valid QR
                      </span>
                    ) : detailTarget.qr_status === "mismatch" ? (
                      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                        QR Tidak Sesuai
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Tanpa QR
                      </span>
                    )}
                    {detailTarget.qr_override_reason && (
                      <span className="text-slate-600 dark:text-zinc-400">
                        Alasan: {detailTarget.qr_override_reason}
                      </span>
                    )}
                  </div>
                </div>

                {detailTarget.is_outside_schedule && (
                  <div className="rounded-lg border border-orange-300 bg-orange-50 p-3 dark:border-orange-800 dark:bg-orange-950/40">
                    <p className="font-semibold text-orange-900 dark:text-orange-200">
                      Di Luar Ketentuan Jadwal
                    </p>
                    <p className="mt-1 text-orange-800 dark:text-orange-300">
                      <strong>Alasan Guru:</strong>{" "}
                      {detailTarget.outside_schedule_reason || "-"}
                    </p>
                  </div>
                )}

                {detailData.photo_urls.length > 0 && (
                  <div>
                    <p className="mb-1.5 font-semibold text-slate-700 dark:text-zinc-300">
                      Dokumentasi Foto ({detailData.photo_urls.length})
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {detailData.photo_urls.map((url, idx) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="overflow-hidden rounded-lg border border-slate-200 dark:border-zinc-700"
                        >
                          <img
                            src={url}
                            alt={`Dokumentasi ${idx + 1}`}
                            loading="lazy"
                            decoding="async"
                            className="h-28 w-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-slate-500">
                Gagal memuat detail jurnal.
              </p>
            )}

            <div className="mt-5 flex justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDetailTarget(null)}
              >
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Jurnal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-base font-semibold text-rose-600 dark:text-rose-400">
              Hapus Riwayat Jurnal?
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-zinc-400">
              Anda akan menghapus jurnal milik{" "}
              <strong>{deleteTarget.teacher_name}</strong> ({deleteTarget.class_name}{" "}
              • {deleteTarget.subject_name},{" "}
              {formatIndonesianDate(deleteTarget.date)}) beserta seluruh data
              absensi dan umpan balik terkait. Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={deletingJournal}
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deletingJournal}
                onClick={handleDeleteJournal}
              >
                <Trash2 className="h-4 w-4" />
                <span>{deletingJournal ? "Menghapus..." : "Ya, Hapus"}</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Umpan Balik */}
      {feedbackTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-base font-semibold">
              Umpan Balik & Validasi Jurnal
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {feedbackTarget.teacher_name} • {feedbackTarget.class_name} (
              {feedbackTarget.subject_name})
            </p>
            <form onSubmit={handleSendFeedback} className="mt-4 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">
                  Catatan Apresiasi / Pembinaan Ringan
                </label>
                <Textarea
                  required
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder="Mis. Pembelajaran kontekstual berjalan baik. Pertahankan keterlibatan aktif siswa."
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={validateSession}
                  onChange={(e) => setValidateSession(e.target.checked)}
                  className="h-4 w-4 accent-emerald-600"
                />
                <span>Tandai sesi sebagai Tervalidasi</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFeedbackTarget(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={submittingFeedback}>
                  {submittingFeedback ? "Menyimpan..." : "Simpan"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
