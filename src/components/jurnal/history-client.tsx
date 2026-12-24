"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, FileEdit, Lock, Search, X } from "lucide-react";
import { DAY_OF_WEEK_LABELS, JOURNAL_STATUS_LABELS } from "@/lib/constants/curriculum";
import { formatIndonesianDate, getTodayWibDate } from "@/lib/utils/date";
import type { JournalStatus } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useDebounce } from "@/lib/hooks/use-debounce";

export interface HistoryJournalRow {
  id: string;
  schedule_id: string | null;
  date: string;
  meeting_number: number;
  class_id: string;
  subject_id: string;
  material_summary: string;
  outcome_status: string;
  status: JournalStatus;
  is_locked: boolean;
  classes: { id: string; name: string } | null;
  subjects: { id: string; name: string } | null;
}

export interface ParallelScheduleOption {
  id: string;
  day_of_week: number;
  lesson_hour_start: number;
  lesson_hour_end: number;
  class_id: string;
  subject_id: string;
  classes: { id: string; name: string } | null;
  subjects: { id: string; name: string } | null;
}

export function HistoryClient({
  journals,
  schedules,
}: {
  journals: HistoryJournalRow[];
  schedules: ParallelScheduleOption[];
}) {
  const router = useRouter();
  const [classFilter, setClassFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 350);

  // Modal Salin ke Kelas Paralel
  const [copySource, setCopySource] = useState<HistoryJournalRow | null>(null);
  const [targetScheduleId, setTargetScheduleId] = useState("");
  const [targetDate, setTargetDate] = useState(getTodayWibDate());

  const classOptions = useMemo(() => {
    const map = new Map<string, string>();
    journals.forEach((j) => {
      if (j.classes) map.set(j.classes.id, j.classes.name);
    });
    return Array.from(map.entries());
  }, [journals]);

  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    journals.forEach((j) => {
      if (j.subjects) map.set(j.subjects.id, j.subjects.name);
    });
    return Array.from(map.entries());
  }, [journals]);

  const filtered = useMemo(() => {
    return journals.filter((j) => {
      if (classFilter !== "all" && j.class_id !== classFilter) return false;
      if (subjectFilter !== "all" && j.subject_id !== subjectFilter) return false;
      if (statusFilter !== "all" && j.status !== statusFilter) return false;
      if (monthFilter && !j.date.startsWith(monthFilter)) return false;
      if (
        debouncedSearch.trim() &&
        !j.material_summary
          .toLowerCase()
          .includes(debouncedSearch.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [journals, classFilter, subjectFilter, statusFilter, monthFilter, debouncedSearch]);

  const parallelOptions = useMemo(() => {
    if (!copySource) return [];
    return schedules.filter(
      (s) =>
        s.subject_id === copySource.subject_id &&
        s.class_id !== copySource.class_id
    );
  }, [copySource, schedules]);

  const openCopyModal = (j: HistoryJournalRow) => {
    setCopySource(j);
    const firstMatch = schedules.find(
      (s) => s.subject_id === j.subject_id && s.class_id !== j.class_id
    );
    setTargetScheduleId(firstMatch?.id ?? schedules[0]?.id ?? "");
    setTargetDate(getTodayWibDate());
  };

  const handleConfirmCopy = () => {
    if (!copySource || !targetScheduleId) return;
    router.push(
      `/jurnal/isi?scheduleId=${targetScheduleId}&date=${targetDate}&copyFrom=${copySource.id}`
    );
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Cari materi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
          >
            <option value="all">Semua Kelas</option>
            {classOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <Select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
          >
            <option value="all">Semua Mapel</option>
            {subjectOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="submitted">Selesai</option>
            <option value="validated">Tervalidasi</option>
          </Select>
          <Input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
          />
        </CardContent>
      </Card>

      {/* List Riwayat */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-slate-500">
            Tidak ada jurnal yang sesuai dengan filter.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((j) => (
            <Card key={j.id}>
              <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                      {formatIndonesianDate(j.date)}
                    </span>
                    <Badge
                      variant={
                        j.status === "draft"
                          ? "warning"
                          : j.status === "validated"
                            ? "info"
                            : "default"
                      }
                    >
                      {JOURNAL_STATUS_LABELS[j.status]}
                    </Badge>
                    {j.is_locked && (
                      <Badge variant="secondary">
                        <Lock className="h-3 w-3" />
                        Terkunci
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    {j.classes?.name ?? "-"} • {j.subjects?.name ?? "-"} (Pertemuan ke-
                    {j.meeting_number})
                  </p>
                  <p className="line-clamp-2 text-xs text-slate-600 dark:text-zinc-400">
                    {j.material_summary || "Belum ada ringkasan materi"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    prefetch={false}
                    href={
                      j.schedule_id
                        ? `/jurnal/isi?scheduleId=${j.schedule_id}&date=${j.date}`
                        : `/jurnal/isi?date=${j.date}&classId=${j.class_id}&subjectId=${j.subject_id}`
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <FileEdit className="h-3.5 w-3.5" />
                    <span>
                      {j.is_locked || j.status === "validated"
                        ? "Lihat"
                        : j.status === "draft"
                          ? "Lanjutkan Draft"
                          : "Edit"}
                    </span>
                  </Link>
                  {j.status !== "draft" && schedules.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openCopyModal(j)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin ke Kelas Paralel</span>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal Salin Sesi ke Kelas Paralel */}
      {copySource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold">
                Salin Sesi ke Kelas Paralel
              </h3>
              <button
                type="button"
                onClick={() => setCopySource(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-500 dark:text-zinc-400">
              TP, materi, kegiatan, prinsip, dan pengalaman belajar akan disalin dari{" "}
              <strong>
                {copySource.classes?.name} ({copySource.subjects?.name})
              </strong>
              . Absensi otomatis direset ke Default Hadir dan refleksi dikosongkan.
            </p>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Jadwal Kelas Tujuan</label>
                <Select
                  value={targetScheduleId}
                  onChange={(e) => setTargetScheduleId(e.target.value)}
                >
                  {(parallelOptions.length > 0 ? parallelOptions : schedules).map(
                    (s) => (
                      <option key={s.id} value={s.id}>
                        {s.classes?.name} • {s.subjects?.name} (
                        {DAY_OF_WEEK_LABELS[s.day_of_week]}, Jam {s.lesson_hour_start}
                        –{s.lesson_hour_end})
                      </option>
                    )
                  )}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Tanggal Mengajar</label>
                <Input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCopySource(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                disabled={!targetScheduleId}
                onClick={handleConfirmCopy}
              >
                <Copy className="h-4 w-4" />
                <span>Buka Form Salinan</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
