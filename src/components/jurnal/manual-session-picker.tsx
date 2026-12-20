"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { setMasterCache } from "@/lib/utils/master-cache";
import type { SchoolClass, Subject } from "@/types/database";

export function ManualSessionPicker({
  date,
  classId,
  subjectId,
  classes,
  subjects,
}: {
  date: string;
  classId: string;
  subjectId: string;
  classes: SchoolClass[];
  subjects: Subject[];
}) {
  const router = useRouter();

  useEffect(() => {
    if (classes.length > 0) setMasterCache("classes", classes);
    if (subjects.length > 0) setMasterCache("subjects", subjects);
  }, [classes, subjects]);

  const updateParams = (next: {
    date?: string;
    classId?: string;
    subjectId?: string;
  }) => {
    const params = new URLSearchParams();
    params.set("date", next.date ?? date);
    params.set("classId", next.classId ?? classId);
    params.set("subjectId", next.subjectId ?? subjectId);
    router.push(`/jurnal/isi?${params.toString()}`);
  };

  return (
    <Card>
      <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
            Tanggal Mengajar
          </label>
          <Input
            type="date"
            value={date}
            onChange={(e) => updateParams({ date: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
            Pilih Kelas / Rombel
          </label>
          <Select
            value={classId}
            onChange={(e) => updateParams({ classId: e.target.value })}
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
            Pilih Mata Pelajaran
          </label>
          <Select
            value={subjectId}
            onChange={(e) => updateParams({ subjectId: e.target.value })}
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} - {s.name}
              </option>
            ))}
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}
