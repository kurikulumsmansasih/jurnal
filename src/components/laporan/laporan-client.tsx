"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, Printer } from "lucide-react";
import {
  formatEndOfMonthIndonesianDate,
  formatIndonesianMonth,
  formatShortIndonesianDate,
} from "@/lib/utils/date";
import {
  ATTENDANCE_STATUS_OPTIONS,
  JOURNAL_STATUS_LABELS,
} from "@/lib/constants/curriculum";
import type { JournalStatus, School, UserRole } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";

export interface ReportJournalRow {
  id: string;
  date: string;
  meeting_number: number;
  teacher_id: string;
  teacher_name: string;
  teacher_nip: string | null;
  teacher_signature_url: string | null;
  class_id: string;
  class_name: string;
  subject_name: string;
  material_summary: string;
  activity_summary: string;
  outcome_status: string;
  tp_labels: string[];
  learning_principles: string[];
  learning_phases: string[];
  obstacle_tags: string[];
  reflection_note: string;
  photo_urls: string[];
  status: JournalStatus;
  student_total: number;
  attendances: {
    student_name: string;
    nis: string | null;
    status: string;
    note: string | null;
  }[];
}

export function LaporanClient({
  role,
  currentUserId,
  school,
  headmaster,
  journals,
  teachers,
  classes,
  defaultMonth,
}: {
  role: UserRole;
  currentUserId: string;
  school: School | null;
  headmaster?: {
    full_name: string;
    nip_nuptk: string | null;
    signature_url: string | null;
  } | null;
  journals: ReportJournalRow[];
  teachers: { id: string; full_name: string; nip_nuptk: string | null; signature_url: string | null }[];
  classes: { id: string; name: string }[];
  defaultMonth: string;
}) {
  const isLeadership =
    role === "kepala_sekolah" ||
    role === "waka_kurikulum" ||
    role === "admin";

  const router = useRouter();
  const month = defaultMonth;
  const [teacherFilter, setTeacherFilter] = useState(
    isLeadership ? "all" : currentUserId
  );
  const [classFilter, setClassFilter] = useState("all");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const handleMonthChange = (nextMonth: string) => {
    router.replace(`/laporan?month=${encodeURIComponent(nextMonth)}`);
  };

  const filtered = useMemo(() => {
    return journals.filter((j) => {
      if (month && !j.date.startsWith(month)) return false;
      if (teacherFilter !== "all" && j.teacher_id !== teacherFilter) return false;
      if (classFilter !== "all" && j.class_id !== classFilter) return false;
      return true;
    });
  }, [journals, month, teacherFilter, classFilter]);

  const selectedTeacher = useMemo(() => {
    if (teacherFilter !== "all") {
      return teachers.find((t) => t.id === teacherFilter) ?? null;
    }
    // Supervisor (kepala_sekolah / admin) yang melihat rekap kolektif TIDAK boleh tampil sebagai Guru
    if (role === "kepala_sekolah" || role === "admin") {
      return null;
    }
    return teachers.find((t) => t.id === currentUserId) ?? null;
  }, [teachers, teacherFilter, currentUserId, role]);

  const headmasterName =
    school?.headmaster_name || headmaster?.full_name || "Kepala Sekolah";
  const headmasterNip = school?.headmaster_nip || headmaster?.nip_nuptk || "-";
  const headmasterSignatureUrl = headmaster?.signature_url ?? null;
  const hasValidatedJournal = useMemo(
    () => filtered.some((j) => j.status === "validated"),
    [filtered]
  );

  const verifyCode = useMemo(() => {
    const base = `${month}-${teacherFilter}-${filtered.length}`;
    let hash = 0;
    for (let i = 0; i < base.length; i++) {
      hash = (hash * 31 + base.charCodeAt(i)) >>> 0;
    }
    return `JRN-${hash.toString(16).toUpperCase().padStart(8, "0")}`;
  }, [month, teacherFilter, filtered.length]);

  useEffect(() => {
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      (typeof window !== "undefined" ? window.location.origin : "");
    const endDateLabel = formatEndOfMonthIndonesianDate(month);
    const params = new URLSearchParams({
      ref: verifyCode,
      periode: month,
      guru: selectedTeacher?.full_name ?? "Seluruh Guru",
      jumlah: String(filtered.length),
      kepsek: headmasterName,
      nip_kepsek: headmasterNip,
      disahkan: endDateLabel,
      status: hasValidatedJournal ? "sah" : "terdaftar",
    });
    const verifyUrl = `${appUrl}/verifikasi?${params.toString()}`;

    import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(verifyUrl, { width: 160, margin: 1 })
      )
      .then(setQrDataUrl)
      .catch(() => undefined);
  }, [
    verifyCode,
    month,
    selectedTeacher,
    filtered.length,
    headmasterName,
    headmasterNip,
    hasValidatedJournal,
  ]);

  const handleExportExcel = async () => {
    const XLSX = await import("xlsx");
    const journalSheetData = filtered.map((j, idx) => {
      const absentCount = j.attendances.length;
      const presentCount = Math.max(0, j.student_total - absentCount);
      const countBy = (s: string) =>
        j.attendances.filter((a) => a.status === s).length;
      const presentPct =
        j.student_total > 0
          ? ((presentCount / j.student_total) * 100).toFixed(1)
          : "100.0";
      const absenceNotes = j.attendances
        .map((a) => {
          const code =
            ATTENDANCE_STATUS_OPTIONS.find((o) => o.value === a.status)
              ?.shortLabel ?? a.status.toUpperCase();
          return a.note
            ? `${a.student_name} (${code}: ${a.note})`
            : `${a.student_name} (${code})`;
        })
        .join("; ");
      return {
        No: idx + 1,
        Tanggal: j.date,
        Guru: j.teacher_name,
        Kelas: j.class_name,
        "Mata Pelajaran": j.subject_name,
        "Pertemuan Ke": j.meeting_number,
        "TP / ATP": j.tp_labels.join(" | ") || "-",
        "Prinsip Pembelajaran": j.learning_principles.join(", ") || "-",
        "Pengalaman Belajar": j.learning_phases.join(", ") || "-",
        "Ringkasan Materi": j.material_summary,
        "Kegiatan Pembelajaran": j.activity_summary,
        Keterlaksanaan: j.outcome_status,
        "Kendala / Situasi": j.obstacle_tags.join(", ") || "-",
        Refleksi: j.reflection_note || "-",
        "Dokumentasi (URL)": j.photo_urls.join(" | ") || "-",
        Status: JOURNAL_STATUS_LABELS[j.status],
        Hadir: presentCount,
        "Alpa (A)": countBy("alpa"),
        "Izin (I)": countBy("izin"),
        "Sakit (S)": countBy("sakit"),
        "Dispensasi (D)": countBy("dispensasi"),
        "Kehadiran (%)": `${presentPct}%`,
        "Keterangan Ketidakhadiran": absenceNotes || "-",
      };
    });

    const absenceRows = filtered.flatMap((j) =>
      j.attendances.map((a) => ({
        Tanggal: j.date,
        Kelas: j.class_name,
        "Mata Pelajaran": j.subject_name,
        Guru: j.teacher_name,
        NIS: a.nis ?? "-",
        "Nama Siswa": a.student_name,
        Status:
          ATTENDANCE_STATUS_OPTIONS.find((o) => o.value === a.status)?.label ??
          a.status,
        Catatan: a.note ?? "",
      }))
    );

    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet(
      journalSheetData.length > 0
        ? journalSheetData
        : [{ Keterangan: "Tidak ada data jurnal pada periode ini" }]
    );
    const ws2 = XLSX.utils.json_to_sheet(
      absenceRows.length > 0
        ? absenceRows
        : [{ Keterangan: "Seluruh siswa hadir (nihil ketidakhadiran)" }]
    );
    XLSX.utils.book_append_sheet(wb, ws1, "Rekap Jurnal");
    XLSX.utils.book_append_sheet(wb, ws2, "Rekap Ketidakhadiran");
    XLSX.writeFile(wb, `laporan-jurnal-${month || "semua"}.xlsx`);
  };

  return (
    <div className="space-y-5">
      {/* Filter & Tombol Aksi (disembunyikan saat print/PDF) */}
      <Card className="no-print">
        <CardContent className="flex flex-wrap items-end justify-between gap-3 p-4">
          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">Periode Bulan</label>
              <Input
                type="month"
                value={month}
                onChange={(e) => handleMonthChange(e.target.value)}
              />
            </div>
            {isLeadership && (
              <div className="space-y-1">
                <label className="text-xs font-medium">Filter Guru</label>
                <Select
                  value={teacherFilter}
                  onChange={(e) => setTeacherFilter(e.target.value)}
                >
                  <option value="all">Semua Guru</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs font-medium">Filter Kelas</label>
              <Select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
              >
                <option value="all">Semua Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={handleExportExcel}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>Ekspor Excel (.xlsx)</span>
            </Button>
            <Button type="button" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              <span>Cetak / Simpan PDF</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Area Dokumen Resmi Ber-Kop Surat */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xs print:border-0 print:p-0 print:shadow-none">
        {/* Kop Surat Resmi */}
        <div className="flex items-center justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div className="flex items-center gap-4">
            {school?.logo_url ? (
              <img
                src={school.logo_url}
                alt="Logo Sekolah"
                loading="lazy"
                decoding="async"
                className="h-16 w-16 object-contain"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-slate-300 text-xs font-bold text-slate-500">
                LOGO
              </div>
            )}
            <div className="whitespace-pre-line text-sm leading-snug">
              <p className="font-bold uppercase">
                {school?.letterhead_text ||
                  `PEMERINTAH PROVINSI JAWA TIMUR\nDINAS PENDIDIKAN\n${
                    school?.name ?? "SMA NEGERI 1 SUMBERASIH"
                  }`}
              </p>
              <p className="text-xs text-slate-600">
                {school?.address ?? "Kecamatan Sumberasih, Kabupaten Probolinggo"}{" "}
                • NPSN: {school?.npsn ?? "20546500"}
              </p>
            </div>
          </div>
          {qrDataUrl && (
            <div className="text-center">
              <img
                src={qrDataUrl}
                alt="QR Verifikasi Dokumen"
                loading="lazy"
                decoding="async"
                className="h-16 w-16"
              />
              <p className="mt-0.5 font-mono text-[9px] text-slate-500">
                {verifyCode}
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 mb-2 text-center">
          <h2 className="text-base font-bold uppercase tracking-wide">
            LAPORAN JURNAL MENGAJAR ELEKTRONIK
          </h2>
        </div>

        <div className="mb-3 space-y-0.5 text-left text-xs text-slate-800">
          <div className="flex">
            <span className="w-24 shrink-0 font-medium">Periode</span>
            <span>: {month ? formatIndonesianMonth(month) : "Semua Periode"}</span>
          </div>
          {selectedTeacher && (
            <>
              <div className="flex">
                <span className="w-24 shrink-0 font-medium">Nama Guru</span>
                <span>: {selectedTeacher.full_name}</span>
              </div>
              <div className="flex">
                <span className="w-24 shrink-0 font-medium">NIP.</span>
                <span>: {selectedTeacher.nip_nuptk || "-"}</span>
              </div>
            </>
          )}
        </div>

        {/* Tabel Jurnal Terstruktur */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="border border-slate-300 px-2 py-1.5">No</th>
                <th className="border border-slate-300 px-2 py-1.5">Tanggal</th>
                <th className="border border-slate-300 px-2 py-1.5">Kelas / Mapel</th>
                <th className="border border-slate-300 px-2 py-1.5">
                  Ringkasan Materi & Kegiatan
                </th>
                <th className="border border-slate-300 px-2 py-1.5">Kehadiran</th>
                <th className="border border-slate-300 px-2 py-1.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="border border-slate-300 px-3 py-6 text-center text-slate-500"
                  >
                    Tidak ada data jurnal pada periode dan filter yang dipilih.
                  </td>
                </tr>
              ) : (
                filtered.map((j, idx) => {
                  const absent = j.attendances.length;
                  const pct =
                    j.student_total > 0
                      ? (
                          ((j.student_total - absent) / j.student_total) *
                          100
                        ).toFixed(0)
                      : "100";
                  return (
                    <tr key={j.id} className="align-top">
                      <td className="border border-slate-300 px-2 py-1.5">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 whitespace-nowrap">
                        {formatShortIndonesianDate(j.date)}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5">
                        <p className="font-semibold">
                          {j.class_name} • {j.subject_name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {j.teacher_name} (Pert. {j.meeting_number})
                        </p>
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5">
                        <p className="font-medium">{j.material_summary}</p>
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          {j.activity_summary}
                        </p>
                        {(j.tp_labels.length > 0 ||
                          j.learning_principles.length > 0 ||
                          j.learning_phases.length > 0) && (
                          <div className="mt-1 space-y-0.5 border-t border-slate-200 pt-1 text-[10px] text-slate-600">
                            {j.tp_labels.length > 0 && (
                              <p>
                                <strong>TP/ATP:</strong> {j.tp_labels.join("; ")}
                              </p>
                            )}
                            {j.learning_principles.length > 0 && (
                              <p>
                                <strong>Prinsip:</strong>{" "}
                                {j.learning_principles.join(", ")}
                              </p>
                            )}
                            {j.learning_phases.length > 0 && (
                              <p>
                                <strong>Pengalaman:</strong>{" "}
                                {j.learning_phases.join(", ")}
                              </p>
                            )}
                          </div>
                        )}
                        {j.reflection_note && (
                          <p className="mt-0.5 text-[10px] italic text-slate-500">
                            Refleksi: {j.reflection_note}
                          </p>
                        )}
                        {j.photo_urls.length > 0 && (
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            Dokumentasi: {j.photo_urls.length} foto terlampir
                          </p>
                        )}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5">
                        <p className="font-semibold">{pct}% Hadir</p>
                        {absent > 0 ? (
                          <ul className="mt-0.5 space-y-0.5 text-[10px] text-slate-700">
                            {j.attendances.map((a, aIdx) => {
                              const opt = ATTENDANCE_STATUS_OPTIONS.find(
                                (o) => o.value === a.status
                              );
                              return (
                                <li key={`${j.id}-${aIdx}`}>
                                  <span className="font-semibold">
                                    [{opt?.shortLabel ?? a.status.toUpperCase()}]
                                  </span>{" "}
                                  {a.student_name}
                                  {a.note ? ` — ${a.note}` : ""}
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="text-[10px] text-emerald-700">
                            Hadir semua
                          </p>
                        )}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5">
                        {JOURNAL_STATUS_LABELS[j.status]}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Spesimen Tanda Tangan / Pengesahan */}
        {selectedTeacher ? (
          <div className="mt-8 grid grid-cols-2 gap-8 text-xs">
            <div className="text-center">
              <p>Mengetahui,</p>
              <p className="font-semibold">Kepala Sekolah</p>
              <div className="my-2 flex h-20 flex-col items-center justify-center gap-1">
                {headmasterSignatureUrl ? (
                  <img
                    src={headmasterSignatureUrl}
                    alt="TTD / Barcode Pengesahan Kepala Sekolah"
                    loading="lazy"
                    decoding="async"
                    className="max-h-16 object-contain"
                  />
                ) : qrDataUrl && hasValidatedJournal ? (
                  <>
                    <img
                      src={qrDataUrl}
                      alt="QR Pengesahan Kepala Sekolah"
                      loading="lazy"
                      decoding="async"
                      className="h-16 w-16"
                    />
                    <span className="text-[9px] font-medium text-emerald-700">
                      Disahkan Secara Digital
                    </span>
                  </>
                ) : (
                  <span className="text-[10px] italic text-slate-400">
                    {hasValidatedJournal
                      ? "Disahkan Secara Digital"
                      : "(Menunggu Pengesahan Kepala Sekolah)"}
                  </span>
                )}
              </div>
              <p className="font-semibold underline">{headmasterName}</p>
              <p className="text-[11px] text-slate-600">NIP. {headmasterNip}</p>
            </div>

            <div className="text-center">
              <p>Sumberasih, {formatEndOfMonthIndonesianDate(month)}</p>
              <p className="font-semibold">Guru Mata Pelajaran</p>
              <div className="my-2 flex h-20 items-center justify-center">
                {selectedTeacher.signature_url ? (
                  <img
                    src={selectedTeacher.signature_url}
                    alt="TTD Guru"
                    loading="lazy"
                    decoding="async"
                    className="max-h-16 object-contain"
                  />
                ) : (
                  <span className="text-[10px] italic text-slate-400">
                    (Belum unggah TTD)
                  </span>
                )}
              </div>
              <p className="font-semibold underline">
                {selectedTeacher.full_name}
              </p>
              <p className="text-[11px] text-slate-600">
                NIP. {selectedTeacher.nip_nuptk || "-"}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-8 flex justify-end text-xs">
            <div className="w-72 text-center">
              <p>Sumberasih, {formatEndOfMonthIndonesianDate(month)}</p>
              <p className="font-semibold">Mengetahui Kepala Sekolah</p>
              <div className="my-2 flex h-20 flex-col items-center justify-center gap-1">
                {headmasterSignatureUrl ? (
                  <img
                    src={headmasterSignatureUrl}
                    alt="TTD / Barcode Pengesahan Kepala Sekolah"
                    loading="lazy"
                    decoding="async"
                    className="max-h-16 object-contain"
                  />
                ) : qrDataUrl ? (
                  <>
                    <img
                      src={qrDataUrl}
                      alt="QR Pengesahan Kepala Sekolah"
                      loading="lazy"
                      decoding="async"
                      className="h-16 w-16"
                    />
                    <span className="text-[9px] font-medium text-emerald-700">
                      {hasValidatedJournal
                        ? "Disahkan Secara Digital"
                        : "Terverifikasi Digital"}
                    </span>
                  </>
                ) : null}
              </div>
              <p className="font-semibold underline">{headmasterName}</p>
              <p className="text-[11px] text-slate-600">NIP. {headmasterNip}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
