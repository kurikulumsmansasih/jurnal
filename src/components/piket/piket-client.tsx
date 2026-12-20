"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, UserPlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export interface PiketScheduleItem {
  id: string;
  lesson_hour_start: number;
  lesson_hour_end: number;
  teacher_id: string;
  classes: { id: string; name: string } | null;
  subjects: { id: string; name: string } | null;
  profiles: { id: string; full_name: string } | null;
}

export interface PiketSubstitutionItem {
  id: string;
  schedule_id: string;
  substitute_teacher_id: string | null;
  reason: string;
  task_instruction: string;
  status: string;
}

export function PiketClient({
  date,
  recorderId,
  schedules,
  journalScheduleIds,
  draftScheduleIds,
  substitutions,
  teachers,
}: {
  date: string;
  recorderId: string;
  schedules: PiketScheduleItem[];
  journalScheduleIds: string[];
  draftScheduleIds: string[];
  substitutions: PiketSubstitutionItem[];
  teachers: { id: string; full_name: string }[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [selectedSchedule, setSelectedSchedule] =
    useState<PiketScheduleItem | null>(null);
  const [subTeacherId, setSubTeacherId] = useState("");
  const [reason, setReason] = useState("Dinas Luar / Izin");
  const [taskInstruction, setTaskInstruction] = useState("");
  const [saving, setSaving] = useState(false);

  const doneSet = new Set(journalScheduleIds);
  const draftSet = new Set(draftScheduleIds);
  const subMap = new Map(substitutions.map((s) => [s.schedule_id, s]));

  const openInvalModal = (s: PiketScheduleItem) => {
    const existing = subMap.get(s.id);
    setSelectedSchedule(s);
    setSubTeacherId(existing?.substitute_teacher_id ?? "");
    setReason(existing?.reason ?? "Dinas Luar / Izin");
    setTaskInstruction(existing?.task_instruction ?? "");
  };

  const handleSaveInval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSchedule) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("journal_substitutions").upsert(
        {
          schedule_id: selectedSchedule.id,
          date,
          absent_teacher_id: selectedSchedule.teacher_id,
          substitute_teacher_id: subTeacherId || null,
          reason: reason.trim(),
          task_instruction: taskInstruction.trim(),
          status: subTeacherId ? "assigned" : "pending",
          recorded_by: recorderId,
        },
        { onConflict: "schedule_id,date" }
      );
      if (error) throw error;
      toast({
        type: "success",
        title: "Catatan piket disimpan",
        description: subTeacherId
          ? "Guru pengganti (inval) telah ditetapkan."
          : "Izin guru dicatat tanpa pengganti.",
      });
      setSelectedSchedule(null);
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal menyimpan catatan piket",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Pantau Jam Mengajar Hari Ini ({schedules.length} Sesi)</CardTitle>
        </CardHeader>
        <CardContent>
          {schedules.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Tidak ada jadwal pelajaran terdaftar pada hari ini.
            </p>
          ) : (
            <div className="space-y-2.5">
              {schedules.map((s) => {
                const isDone = doneSet.has(s.id);
                const isDraft = draftSet.has(s.id);
                const inval = subMap.get(s.id);
                const subTeacher = inval?.substitute_teacher_id
                  ? teachers.find((t) => t.id === inval.substitute_teacher_id)
                  : null;

                return (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-3.5 dark:border-zinc-800 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          Jam {s.lesson_hour_start}–{s.lesson_hour_end}
                        </span>
                        {isDone ? (
                          <Badge variant="default">
                            <CheckCircle2 className="h-3 w-3" />
                            Terisi
                          </Badge>
                        ) : isDraft ? (
                          <Badge variant="warning">Draft</Badge>
                        ) : (
                          <Badge variant="secondary">
                            <Clock className="h-3 w-3" />
                            Belum Diisi
                          </Badge>
                        )}
                        {inval && (
                          <Badge variant="info">
                            Inval: {subTeacher?.full_name ?? "Belum ada pengganti"}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm font-semibold">
                        {s.classes?.name ?? "-"} • {s.subjects?.name ?? "-"}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Guru: {s.profiles?.full_name ?? "-"}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant={inval ? "secondary" : "outline"}
                      size="sm"
                      onClick={() => openInvalModal(s)}
                    >
                      <UserPlus className="h-4 w-4" />
                      <span>{inval ? "Ubah Inval" : "Catat Izin / Inval"}</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedSchedule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold">
                Catat Izin / Dinas Luar & Inval
              </h3>
              <button
                type="button"
                onClick={() => setSelectedSchedule(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              {selectedSchedule.classes?.name} • {selectedSchedule.subjects?.name} (
              {selectedSchedule.profiles?.full_name})
            </p>
            <form onSubmit={handleSaveInval} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Alasan Ketidakhadiran</label>
                <Input
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Mis. Dinas Luar / Sakit / Izin"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">
                  Guru Pengganti (Inval)
                </label>
                <Select
                  value={subTeacherId}
                  onChange={(e) => setSubTeacherId(e.target.value)}
                >
                  <option value="">-- Belum ditetapkan / Tugas mandiri --</option>
                  {teachers
                    .filter((t) => t.id !== selectedSchedule.teacher_id)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">
                  Instruksi / Tugas untuk Kelas
                </label>
                <Textarea
                  value={taskInstruction}
                  onChange={(e) => setTaskInstruction(e.target.value)}
                  placeholder="Mis. Mengerjakan latihan LKS halaman 24 secara berkelompok."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedSchedule(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Menyimpan..." : "Simpan Catatan Piket"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
