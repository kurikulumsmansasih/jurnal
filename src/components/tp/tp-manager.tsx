"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, Target, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { sortSubjectsByRaporOrder } from "@/lib/constants/curriculum";
import type { LearningObjective, Subject } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface TpRow extends LearningObjective {
  subjects?: { id: string; name: string; code: string } | null;
}

export function TpManager({
  teacherId,
  academicYearId,
  subjects,
  initialTps,
  schoolTemplates = [],
}: {
  teacherId: string;
  academicYearId: string | null;
  subjects: Subject[];
  initialTps: TpRow[];
  schoolTemplates?: TpRow[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const orderedSubjects = useMemo(
    () => sortSubjectsByRaporOrder(subjects),
    [subjects]
  );

  const [tps, setTps] = useState<TpRow[]>(initialTps);
  const [subjectId, setSubjectId] = useState(orderedSubjects[0]?.id ?? "");
  const [gradeLevel, setGradeLevel] = useState("X");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [atpOrder, setAtpOrder] = useState(1);
  const [atpTitle, setAtpTitle] = useState("");
  const [saving, setSaving] = useState(false);

  // Edit inline state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCode, setEditCode] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editAtpOrder, setEditAtpOrder] = useState(1);
  const [editAtpTitle, setEditAtpTitle] = useState("");

  const selectedSubject = orderedSubjects.find((s) => s.id === subjectId);

  const combinedTps = useMemo(() => {
    const gradeOrder: Record<string, number> = { X: 1, XI: 2, XII: 3 };
    const ownIds = new Set(tps.map((t) => t.id));
    const merged = [
      ...tps.map((t) => ({ ...t, isOwn: true })),
      ...schoolTemplates
        .filter((t) => !ownIds.has(t.id))
        .map((t) => ({ ...t, isOwn: false })),
    ];
    return merged.sort((a, b) => {
      const gDiff =
        (gradeOrder[a.grade_level] ?? 99) - (gradeOrder[b.grade_level] ?? 99);
      if (gDiff !== 0) return gDiff;
      const atpDiff = (a.atp_order ?? 1) - (b.atp_order ?? 1);
      if (atpDiff !== 0) return atpDiff;
      return a.code.localeCompare(b.code, "id", { numeric: true });
    });
  }, [tps, schoolTemplates]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!academicYearId) {
      toast({
        type: "error",
        title: "Tahun ajaran belum aktif",
        description: "Hubungi Admin Kurikulum untuk mengaktifkan tahun ajaran.",
      });
      return;
    }
    if (!subjectId || !code.trim() || !description.trim()) return;

    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("learning_objectives")
        .insert({
          academic_year_id: academicYearId,
          teacher_id: teacherId,
          subject_id: subjectId,
          grade_level: gradeLevel,
          code: code.trim(),
          description: description.trim(),
          atp_order: Math.max(1, atpOrder),
          atp_title: atpTitle.trim(),
          is_active: true,
        })
        .select("*, subjects(id, name, code)")
        .single();

      if (error) throw error;
      setTps((prev) => [data as TpRow, ...prev]);
      setCode("");
      setDescription("");
      setAtpOrder((prev) => prev + 1);
      setAtpTitle("");
      toast({ type: "success", title: "TP/ATP ditambahkan" });
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal menambahkan TP/ATP" });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (tp: TpRow) => {
    setEditingId(tp.id);
    setEditCode(tp.code);
    setEditDescription(tp.description);
    setEditAtpOrder(tp.atp_order ?? 1);
    setEditAtpTitle(tp.atp_title ?? "");
  };

  const handleSaveEdit = async (id: string) => {
    if (!editCode.trim() || !editDescription.trim()) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("learning_objectives")
      .update({
        code: editCode.trim(),
        description: editDescription.trim(),
        atp_order: Math.max(1, editAtpOrder),
        atp_title: editAtpTitle.trim(),
      })
      .eq("id", id);

    if (error) {
      toast({ type: "error", title: "Gagal memperbarui TP/ATP" });
      return;
    }
    setTps((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              code: editCode.trim(),
              description: editDescription.trim(),
              atp_order: Math.max(1, editAtpOrder),
              atp_title: editAtpTitle.trim(),
            }
          : item
      )
    );
    setEditingId(null);
    toast({ type: "success", title: "TP/ATP diperbarui" });
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("learning_objectives")
      .delete()
      .eq("id", id);
    if (error) {
      toast({ type: "error", title: "Gagal menghapus TP/ATP" });
      return;
    }
    setTps((prev) => prev.filter((item) => item.id !== id));
    toast({ type: "info", title: "TP/ATP dihapus" });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#297bbf]" />
            <span>Tambah TP / ATP Baru</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">Mata Pelajaran</label>
              <Select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                required
              >
                {orderedSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium">Tingkat</label>
                <Select
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                >
                  <option value="X">Kelas X</option>
                  <option value="XI">Kelas XI</option>
                  <option value="XII">Kelas XII</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Kode TP</label>
                <Input
                  required
                  placeholder={`Mis. ${selectedSubject?.code ?? "MAT"}-${gradeLevel}.1`}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium">Urutan ATP</label>
                <Input
                  type="number"
                  min={1}
                  value={atpOrder}
                  onChange={(e) =>
                    setAtpOrder(Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </div>
              <div className="col-span-2 space-y-1">
                <label className="text-xs font-medium">
                  Alur / Unit ATP (Opsional)
                </label>
                <Input
                  placeholder="Mis. Alur 1: Eksponen"
                  value={atpTitle}
                  onChange={(e) => setAtpTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">
                Rumusan Tujuan Pembelajaran
              </label>
              <Textarea
                required
                placeholder="Peserta didik mampu..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <Button type="submit" className="w-full" disabled={saving}>
              <Plus className="h-4 w-4" />
              <span>{saving ? "Menyimpan..." : "Simpan ke Bank TP"}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-4 w-4 text-[#297bbf]" />
            <span>Daftar Bank TP/ATP ({combinedTps.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {combinedTps.length === 0 ? (
            <div className="space-y-2 rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-zinc-700">
              <p>
                Belum ada TP/ATP tersimpan. Tambahkan TP/ATP baru di sebelah kiri.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {combinedTps.map((tp) => {
                const isEditing = editingId === tp.id;
                return (
                  <div
                    key={tp.id}
                    className="rounded-xl border border-slate-200 p-3 dark:border-zinc-800"
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            type="number"
                            min={1}
                            value={editAtpOrder}
                            onChange={(e) =>
                              setEditAtpOrder(
                                Math.max(1, Number(e.target.value) || 1)
                              )
                            }
                            className="h-9 min-h-[36px] w-16 text-xs"
                            title="Urutan ATP"
                          />
                          <Input
                            value={editAtpTitle}
                            onChange={(e) => setEditAtpTitle(e.target.value)}
                            placeholder="Nama Alur ATP"
                            className="h-9 min-h-[36px] flex-1 text-xs"
                          />
                          <Input
                            value={editCode}
                            onChange={(e) => setEditCode(e.target.value)}
                            className="h-9 min-h-[36px] w-32 text-xs"
                          />
                        </div>
                        <Textarea
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="min-h-[70px] text-xs"
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingId(null)}
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Batal</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleSaveEdit(tp.id)}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Simpan</span>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="default">{tp.code}</Badge>
                            <Badge variant="info">
                              ATP #{tp.atp_order ?? 1}
                              {tp.atp_title ? ` • ${tp.atp_title}` : ""}
                            </Badge>
                            <Badge variant="secondary">
                              {tp.subjects?.name ?? "-"} • Kelas {tp.grade_level}
                            </Badge>
                          </div>
                          <p className="text-sm text-slate-700 dark:text-zinc-300">
                            {tp.description}
                          </p>
                        </div>
                        {tp.isOwn && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(tp)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
                              title="Edit TP"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(tp.id)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Hapus TP"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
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
    </div>
  );
}
