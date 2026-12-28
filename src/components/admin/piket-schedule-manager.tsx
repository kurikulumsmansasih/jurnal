"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DAY_OF_WEEK_LABELS } from "@/lib/constants/curriculum";
import { getIsoDayOfWeekWib } from "@/lib/utils/date";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export interface PiketScheduleRow {
  id: string;
  academic_year_id: string;
  day_of_week: number;
  teacher_id: string;
  is_active: boolean;
  profiles: { id: string; full_name: string } | null;
}

const DAYS = [1, 2, 3, 4, 5, 6] as const;

export function PiketScheduleManager({
  academicYearId,
  teachers,
  initialSchedules,
}: {
  academicYearId: string | null;
  teachers: { id: string; full_name: string }[];
  initialSchedules: PiketScheduleRow[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const todayDow = getIsoDayOfWeekWib();

  const [dayOfWeek, setDayOfWeek] = useState<number>(() =>
    todayDow >= 1 && todayDow <= 6 ? todayDow : 1
  );
  const [teacherId, setTeacherId] = useState<string>(teachers[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<number, PiketScheduleRow[]>();
    for (const d of DAYS) map.set(d, []);
    for (const row of initialSchedules) {
      const list = map.get(row.day_of_week) ?? [];
      list.push(row);
      map.set(row.day_of_week, list);
    }
    return map;
  }, [initialSchedules]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!academicYearId || !teacherId) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("piket_schedules").upsert(
        {
          academic_year_id: academicYearId,
          day_of_week: dayOfWeek,
          teacher_id: teacherId,
          is_active: true,
        },
        { onConflict: "academic_year_id,day_of_week,teacher_id" }
      );
      if (error) throw error;
      toast({
        type: "success",
        title: "Jadwal piket ditambahkan",
        description: `Petugas aktif setiap hari ${DAY_OF_WEEK_LABELS[dayOfWeek]}.`,
      });
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal menyimpan jadwal piket",
        description: "Pastikan migrasi 009_piket_schedules.sql sudah dijalankan.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (row: PiketScheduleRow) => {
    setBusyId(row.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("piket_schedules")
        .update({ is_active: !row.is_active })
        .eq("id", row.id);
      if (error) throw error;
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal memperbarui status piket" });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (row: PiketScheduleRow) => {
    setBusyId(row.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("piket_schedules")
        .delete()
        .eq("id", row.id);
      if (error) throw error;
      toast({ type: "success", title: "Jadwal piket dihapus" });
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal menghapus jadwal piket" });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-emerald-600" />
            <span>Jadwal Guru Piket per Hari</span>
          </CardTitle>
          <Badge variant={todayDow === 7 ? "secondary" : "default"}>
            Hari ini: {DAY_OF_WEEK_LABELS[todayDow] ?? "-"}
            {todayDow === 7 ? " (Libur)" : ""}
          </Badge>
        </div>
        <CardDescription>
          Atur guru yang aktif piket per semester berdasarkan hari. Status aktif otomatis berlaku sesuai hari berjalan.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!academicYearId ? (
          <p className="text-sm text-amber-600">
            Aktifkan tahun ajaran terlebih dahulu untuk mengatur jadwal piket.
          </p>
        ) : (
          <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-3">
            <Select
              value={String(dayOfWeek)}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {DAY_OF_WEEK_LABELS[d]}
                </option>
              ))}
            </Select>
            <Select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </Select>
            <Button type="submit" disabled={saving || !teacherId}>
              <Plus className="h-4 w-4" />
              <span>{saving ? "Menyimpan..." : "Tambah Petugas Piket"}</span>
            </Button>
          </form>
        )}

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {DAYS.map((d) => {
            const rows = grouped.get(d) ?? [];
            const isToday = d === todayDow;
            return (
              <div
                key={d}
                className={`rounded-xl border p-3 ${
                  isToday
                    ? "border-emerald-300 bg-emerald-50/40 dark:border-emerald-800 dark:bg-emerald-950/20"
                    : "border-slate-200 dark:border-zinc-800"
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold">
                    {DAY_OF_WEEK_LABELS[d]}
                  </span>
                  {isToday && <Badge variant="default">Hari Ini</Badge>}
                </div>
                {rows.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada petugas</p>
                ) : (
                  <ul className="space-y-2">
                    {rows.map((row) => (
                      <li
                        key={row.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-xs dark:bg-zinc-900"
                      >
                        <span
                          className={
                            row.is_active
                              ? "font-medium text-slate-900 dark:text-zinc-100"
                              : "text-slate-400 line-through"
                          }
                        >
                          {row.profiles?.full_name ?? "-"}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => handleToggleActive(row)}
                            className="rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            {row.is_active ? "Aktif" : "Nonaktif"}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => handleDelete(row)}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            aria-label="Hapus petugas piket"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
