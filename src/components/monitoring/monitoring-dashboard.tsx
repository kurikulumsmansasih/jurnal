"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Lock,
  MessageSquarePlus,
  Radio,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { createClient } from "@/lib/supabase/client";
import { formatIndonesianDate } from "@/lib/utils/date";
import { JOURNAL_STATUS_LABELS } from "@/lib/constants/curriculum";
import type { JournalStatus } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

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
}

export function MonitoringDashboard({
  authorId,
  authorSignatureUrl,
  today,
  stats,
  unfilledSessions,
  absentAlerts,
  obstaclePatterns,
  recentJournals,
}: {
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
        await supabase
          .from("journals")
          .update({ status: "validated" })
          .eq("id", feedbackTarget.id);
      }

      toast({
        type: "success",
        title: validateSession
          ? "Jurnal divalidasi & umpan balik terkirim"
          : "Umpan balik terkirim",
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
    <div className="space-y-6">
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

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Keterisian Hari Ini</CardDescription>
            <CardTitle className="text-2xl text-[#297bbf] dark:text-[#60a5fa]">
              {stats.completion_rate}%
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            {stats.filled_journals} dari {stats.total_schedules} sesi terjadwal
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Draft Berjalan</CardDescription>
            <CardTitle className="text-2xl text-amber-600">
              {stats.draft_journals}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Menunggu dikirim oleh guru
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Inval / Piket Hari Ini</CardDescription>
            <CardTitle className="text-2xl text-indigo-600">
              {stats.substitutions}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Sesi dengan guru pengganti/tugas
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Deteksi Dini Alpa</CardDescription>
            <CardTitle className="text-2xl text-rose-600">
              {absentAlerts.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Siswa Alpa &ge; 2 mapel hari ini
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Grafik Pola Kendala Kelas */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-emerald-600" />
              <span>Pola Kendala & Situasi Kelas (30 Hari)</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {obstaclePatterns.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">
                Belum ada data tag kendala pada rentang ini.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={obstaclePatterns}
                    layout="vertical"
                    margin={{ left: 16, right: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis type="number" allowDecimals={false} fontSize={12} />
                    <YAxis
                      type="category"
                      dataKey="tag"
                      width={150}
                      fontSize={11}
                    />
                    <Tooltip />
                    <Bar dataKey="total" fill="#297bbf" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Deteksi Dini Ketidakhadiran */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-rose-600" />
              <span>Deteksi Dini Siswa Alpa (&ge; 2 Mapel Hari Ini)</span>
            </CardTitle>
            <CardDescription>
              Untuk ditindaklanjuti segera oleh Wali Kelas / BK.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {absentAlerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-slate-500">
                <CheckCircle2 className="mb-2 h-7 w-7 text-emerald-600" />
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
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Validasi & Umpan Balik Ringan</span>
          </CardTitle>
          <CardDescription>
            Berikan apresiasi atau catatan pembinaan singkat, lalu validasi sesi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2.5">
            {recentJournals.map((j) => (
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
                    {j.is_locked && <Badge variant="secondary">Terkunci</Badge>}
                  </div>
                  <p className="text-sm font-semibold">
                    {j.teacher_name} — {j.class_name} ({j.subject_name})
                  </p>
                  <p className="line-clamp-1 text-xs text-slate-500">
                    {j.material_summary}
                  </p>
                </div>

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
                      : "Beri Umpan Balik & Validasi"}
                  </span>
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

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
