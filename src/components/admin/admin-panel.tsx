"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Building2,
  CalendarCog,
  Copy,
  Download,
  GraduationCap,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";

const ClassQrModal = dynamic(
  () => import("./class-qr-modal").then((mod) => mod.ClassQrModal),
  { ssr: false }
);
import { createClient } from "@/lib/supabase/client";
import { compressImageToWebP } from "@/lib/utils/image-compress";
import {
  classifySubjectGroup,
  DAY_OF_WEEK_LABELS,
  ROLE_LABELS,
  sortSubjectsByRaporOrder,
  type SubjectGroupCategory,
} from "@/lib/constants/curriculum";
import { getTpTemplatesForSubject } from "@/lib/constants/tp-templates";
import type {
  AcademicYear,
  Profile,
  School,
  SchoolClass,
  Subject,
  UserRole,
} from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { useToast } from "@/components/ui/toast";

export type AdminTab = "sekolah" | "akademik" | "jadwal" | "akun";

export interface AdminStudentItem {
  id: string;
  class_id: string;
  nis: string | null;
  nisn: string | null;
  full_name: string;
  gender: "L" | "P";
  is_active: boolean;
  classes: { name: string } | null;
}

export interface AdminScheduleItem {
  id: string;
  academic_year_id: string;
  teacher_id: string;
  subject_id: string;
  class_id: string;
  day_of_week: number;
  lesson_hour_start: number;
  lesson_hour_end: number;
  is_active: boolean;
  profiles: { full_name: string; email: string } | null;
  subjects: { code: string; name: string } | null;
  classes: { name: string } | null;
}

export function AdminPanel({
  currentUserId,
  school,
  academicYears,
  classes,
  subjects,
  profiles,
  schedules,
  schedulesCount,
  students,
  initialTab = "sekolah",
}: {
  currentUserId: string;
  school: School | null;
  academicYears: AcademicYear[];
  classes: SchoolClass[];
  subjects: Subject[];
  profiles: Profile[];
  schedules: AdminScheduleItem[];
  schedulesCount: number;
  students: AdminStudentItem[];
  initialTab?: AdminTab;
}) {
  const [removedUserIds, setRemovedUserIds] = useState<string[]>([]);
  const [removedStudentIds, setRemovedStudentIds] = useState<string[]>([]);

  const getClassRank = (name: string): number => {
    const upper = name.trim().toUpperCase();
    if (upper.startsWith("XII")) return 3;
    if (upper.startsWith("XI")) return 2;
    if (upper.startsWith("X")) return 1;
    return 99;
  };

  // Tahun ajaran
  const activeAy = academicYears.find((a) => a.is_active) ?? academicYears[0];
  const activeClasses = activeAy
    ? classes.filter((c) => c.academic_year_id === activeAy.id)
    : classes;

  const uniqueClasses = Array.from(
    new Map(activeClasses.map((c) => [c.name.trim().toUpperCase(), c])).values()
  );

  const sortedClasses = [...uniqueClasses].sort((a, b) => {
    const rankDiff = getClassRank(a.name) - getClassRank(b.name);
    if (rankDiff !== 0) return rankDiff;
    return a.name.localeCompare(b.name, "id");
  });

  const activeStudents = students.filter(
    (s) => !removedStudentIds.includes(s.id)
  );
  const studentsCount = activeStudents.length;
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<AdminTab>(initialTab);

  // 1. Profil Sekolah
  const [schoolName, setSchoolName] = useState(
    school?.name ?? "SMA Negeri 1 Sumberasih"
  );
  const [npsn, setNpsn] = useState(school?.npsn ?? "20546500");
  const [address, setAddress] = useState(school?.address ?? "");
  const [headmasterName, setHeadmasterName] = useState(
    school?.headmaster_name ?? ""
  );
  const [headmasterNip, setHeadmasterNip] = useState(
    school?.headmaster_nip ?? ""
  );
  const [letterheadText, setLetterheadText] = useState(
    school?.letterhead_text ?? ""
  );
  const [logoUrl, setLogoUrl] = useState(school?.logo_url ?? "");
  const [savingSchool, setSavingSchool] = useState(false);

  // Lock day
  const [lockDay, setLockDay] = useState(activeAy?.lock_day_of_month ?? 3);

  // Tambah Kelas & Mapel cepat
  const [newClassName, setNewClassName] = useState("");
  const [newClassGrade, setNewClassGrade] = useState("X");
  const [qrModalClass, setQrModalClass] = useState<SchoolClass | null>(null);
  const [resettingQrClassId, setResettingQrClassId] = useState<string | null>(
    null
  );
  const [classQrOverrides, setClassQrOverrides] = useState<
    Record<string, { qr_token: string; qr_updated_at: string }>
  >({});
  const [newSubCode, setNewSubCode] = useState("");
  const [newSubName, setNewSubName] = useState("");
  const [newSubGroup, setNewSubGroup] = useState("Wajib");

  // Import Pengguna
  const [headmasterDefaultPass, setHeadmasterDefaultPass] = useState("");
  const [teacherDefaultPass, setTeacherDefaultPass] = useState("");
  const [importingUsers, setImportingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [subjectModalUser, setSubjectModalUser] = useState<Profile | null>(null);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [savingSubjects, setSavingSubjects] = useState(false);
  const [studentClassFilter, setStudentClassFilter] = useState("all");
  const [studentSearch, setStudentSearch] = useState("");
  const [tpSubjectTarget, setTpSubjectTarget] = useState("all");
  const [tpGradeTarget, setTpGradeTarget] = useState("all");
  const [loadingAdminTp, setLoadingAdminTp] = useState(false);
  const [switchingSemester, setSwitchingSemester] = useState(false);

  // Edit & Hapus Siswa
  const [editStudentTarget, setEditStudentTarget] =
    useState<AdminStudentItem | null>(null);
  const [editStudentForm, setEditStudentForm] = useState({
    full_name: "",
    nis: "",
    nisn: "",
    gender: "L" as "L" | "P",
    class_id: "",
  });
  const [savingStudent, setSavingStudent] = useState(false);
  const [deleteStudentTarget, setDeleteStudentTarget] =
    useState<AdminStudentItem | null>(null);
  const [deletingStudent, setDeletingStudent] = useState(false);

  // Tambah Siswa Manual
  const [newStudentForm, setNewStudentForm] = useState({
    full_name: "",
    nis: "",
    nisn: "",
    gender: "L" as "L" | "P",
    class_id: sortedClasses[0]?.id ?? classes[0]?.id ?? "",
  });
  const [addingStudent, setAddingStudent] = useState(false);

  // Tambah Akun / Guru Manual
  const [newUserForm, setNewUserForm] = useState({
    full_name: "",
    identifier: "",
    nip_nuptk: "",
    role: "guru" as UserRole,
    password: "",
  });
  const [addingUser, setAddingUser] = useState(false);

  // Edit & Hapus Guru / Pengguna
  const [editUserTarget, setEditUserTarget] = useState<Profile | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    full_name: "",
    nip_nuptk: "",
    role: "guru" as UserRole,
    is_active: true,
    password: "",
  });
  const [savingUserEdit, setSavingUserEdit] = useState(false);
  const [deleteUserTarget, setDeleteUserTarget] = useState<Profile | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);

  // Daftar guru untuk dropdown jadwal (kecualikan akun admin agar tidak salah pilih)
  const teacherOptions = profiles.filter(
    (p) => p.is_active && p.role !== "admin"
  );
  const previousAcademicYears = activeAy
    ? academicYears.filter((a) => a.id !== activeAy.id)
    : [];

  // Tambah Jadwal cepat & daftar jadwal default semester
  const [schTeacherId, setSchTeacherId] = useState(
    teacherOptions[0]?.id ?? profiles[0]?.id ?? ""
  );
  const [schSubjectId, setSchSubjectId] = useState(subjects[0]?.id ?? "");
  const [schClassId, setSchClassId] = useState(
    sortedClasses[0]?.id ?? classes[0]?.id ?? ""
  );
  const [schDow, setSchDow] = useState(1);
  const [schStart, setSchStart] = useState(1);
  const [schEnd, setSchEnd] = useState(2);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [copyingStudents, setCopyingStudents] = useState(false);
  const [schFilterDay, setSchFilterDay] = useState<string>("all");
  const [schSearch, setSchSearch] = useState("");
  const debouncedSchSearch = useDebounce(schSearch, 300);

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSchool(true);
    try {
      const supabase = createClient();
      if (school) {
        const { error } = await supabase
          .from("schools")
          .update({
            name: schoolName.trim(),
            npsn: npsn.trim(),
            address: address.trim(),
            headmaster_name: headmasterName.trim(),
            headmaster_nip: headmasterNip.trim(),
            letterhead_text: letterheadText,
            logo_url: logoUrl || null,
          })
          .eq("id", school.id);
        if (error) throw error;
      }
      if (activeAy) {
        await supabase
          .from("academic_years")
          .update({ lock_day_of_month: lockDay })
          .eq("id", activeAy.id);
      }
      toast({ type: "success", title: "Konfigurasi sekolah disimpan" });
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal menyimpan konfigurasi" });
    } finally {
      setSavingSchool(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToWebP(file);
      const supabase = createClient();
      const uniqueId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const path = `logo-${uniqueId}.webp`;
      const { error } = await supabase.storage
        .from("school-assets")
        .upload(path, compressed.blob, {
          contentType: "image/webp",
          cacheControl: "31536000",
          upsert: true,
        });
      if (error) throw error;
      const {
        data: { publicUrl },
      } = supabase.storage.from("school-assets").getPublicUrl(path);
      setLogoUrl(publicUrl);
      toast({ type: "success", title: "Logo sekolah dikompresi (WebP) & diunggah" });
    } catch {
      toast({ type: "error", title: "Gagal mengunggah logo" });
    }
  };

  const handleActivateAcademicYear = async (targetId: string) => {
    setSwitchingSemester(true);
    try {
      const supabase = createClient();
      await supabase
        .from("academic_years")
        .update({ is_active: false })
        .neq("id", targetId);
      const { error } = await supabase
        .from("academic_years")
        .update({ is_active: true })
        .eq("id", targetId);
      if (error) throw error;
      toast({
        type: "success",
        title: "Semester aktif berhasil diubah",
        description: "Seluruh jadwal, jurnal, dan TP mengikuti semester aktif.",
      });
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal mengaktifkan semester" });
    } finally {
      setSwitchingSemester(false);
    }
  };

  const handleAdvanceToGenap = async () => {
    if (!activeAy) return;
    setSwitchingSemester(true);
    try {
      const supabase = createClient();
      const existingGenap = academicYears.find(
        (a) => a.name === activeAy.name && a.semester === "genap"
      );

      let targetAyId = existingGenap?.id;

      if (!targetAyId) {
        const endYearMatch = activeAy.name.match(/(\d{4})\s*\/\s*(\d{4})/);
        const genapYear = endYearMatch
          ? Number(endYearMatch[2])
          : new Date().getFullYear() + 1;

        await supabase
          .from("academic_years")
          .update({ is_active: false })
          .eq("is_active", true);

        const { data: insertedAy, error: insertErr } = await supabase
          .from("academic_years")
          .insert({
            name: activeAy.name,
            semester: "genap",
            start_date: `${genapYear}-01-04`,
            end_date: `${genapYear}-06-26`,
            lock_day_of_month: activeAy.lock_day_of_month ?? 3,
            is_active: true,
          })
          .select("id")
          .single();

        if (insertErr || !insertedAy) throw insertErr;
        targetAyId = insertedAy.id;

        // Salin kelas, siswa aktif & jam pelajaran dari semester sebelumnya
        const [{ data: prevClasses }, { data: prevHours }] = await Promise.all([
          supabase
            .from("classes")
            .select("id, name, grade_level, homeroom_teacher_id")
            .eq("academic_year_id", activeAy.id),
          supabase
            .from("lesson_hours")
            .select("slot_number, label, start_time, end_time, is_break")
            .eq("academic_year_id", activeAy.id),
        ]);

        if (prevClasses && prevClasses.length > 0) {
          const { data: insertedClasses, error: classInsertErr } = await supabase
            .from("classes")
            .insert(
              prevClasses.map((c) => ({
                academic_year_id: targetAyId,
                name: c.name,
                grade_level: c.grade_level,
                homeroom_teacher_id: c.homeroom_teacher_id,
              }))
            )
            .select("id, name");

          if (classInsertErr) throw classInsertErr;

          // Petakan class_id lama -> class_id baru berdasarkan nama kelas,
          // lalu salin siswa aktif agar riwayat absensi semester lama tetap utuh
          const newClassByName = new Map(
            (insertedClasses ?? []).map((c) => [
              c.name.trim().toUpperCase(),
              c.id,
            ])
          );
          const classIdMap = new Map<string, string>();
          for (const oldCls of prevClasses) {
            const newId = newClassByName.get(oldCls.name.trim().toUpperCase());
            if (newId) classIdMap.set(oldCls.id, newId);
          }

          const oldClassIds = prevClasses.map((c) => c.id);
          const { data: prevStudents, error: prevStudentsErr } = await supabase
            .from("students")
            .select("class_id, nis, nisn, full_name, gender")
            .in("class_id", oldClassIds)
            .eq("is_active", true);

          if (prevStudentsErr) throw prevStudentsErr;

          const studentPayload = (prevStudents ?? [])
            .map((st) => {
              const targetClassId = classIdMap.get(st.class_id);
              if (!targetClassId) return null;
              return {
                class_id: targetClassId,
                nis: st.nis,
                nisn: st.nisn,
                full_name: st.full_name,
                gender: st.gender,
                is_active: true,
              };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null);

          if (studentPayload.length > 0) {
            const { error: stuInsertErr } = await supabase
              .from("students")
              .insert(studentPayload);
            if (stuInsertErr) throw stuInsertErr;
          }
        }

        if (prevHours && prevHours.length > 0) {
          await supabase.from("lesson_hours").insert(
            prevHours.map((h) => ({
              academic_year_id: targetAyId,
              slot_number: h.slot_number,
              label: h.label,
              start_time: h.start_time,
              end_time: h.end_time,
              is_break: h.is_break,
            }))
          );
        }
      } else {
        await handleActivateAcademicYear(targetAyId);
        return;
      }

      toast({
        type: "success",
        title: `Berhasil beralih ke TA ${activeAy.name} Semester Genap`,
        description:
          "Kelas, siswa aktif, dan jam pelajaran otomatis disalin. Data Semester Ganjil tetap tersimpan aman.",
      });
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal membuat Semester Genap",
        description: "Periksa koneksi dan coba kembali.",
      });
    } finally {
      setSwitchingSemester(false);
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newClassName.trim();
    if (!activeAy || !trimmed) return;
    const exists = activeClasses.some(
      (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      toast({
        type: "error",
        title: "Kelas sudah ada",
        description: `Kelas "${trimmed}" sudah terdaftar pada semester aktif.`,
      });
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from("classes").insert({
      academic_year_id: activeAy.id,
      name: trimmed,
      grade_level: newClassGrade,
    });
    if (error) {
      toast({ type: "error", title: "Gagal menambah kelas" });
      return;
    }
    setNewClassName("");
    toast({ type: "success", title: "Kelas ditambahkan" });
    router.refresh();
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubCode.trim() || !newSubName.trim()) return;
    const supabase = createClient();
    const { error } = await supabase.from("subjects").insert({
      code: newSubCode.trim().toUpperCase(),
      name: newSubName.trim(),
      group_name: newSubGroup,
    });
    if (error) {
      toast({ type: "error", title: "Gagal menambah mata pelajaran" });
      return;
    }
    setNewSubCode("");
    setNewSubName("");
    toast({ type: "success", title: "Mata pelajaran ditambahkan" });
    router.refresh();
  };

  const handleLoadAdminTpTemplates = async () => {
    if (!activeAy) {
      toast({ type: "error", title: "Tahun ajaran belum aktif" });
      return;
    }
    const targetSubjects =
      tpSubjectTarget === "all"
        ? subjects
        : subjects.filter((s) => s.id === tpSubjectTarget);
    const targetGrades =
      tpGradeTarget === "all" ? ["X", "XI", "XII"] : [tpGradeTarget];

    if (targetSubjects.length === 0) return;

    setLoadingAdminTp(true);
    try {
      const supabase = createClient();
      const { data: existingRows } = await supabase
        .from("learning_objectives")
        .select("subject_id, grade_level, code")
        .eq("academic_year_id", activeAy.id)
        .eq("teacher_id", currentUserId);

      const existingSet = new Set(
        (existingRows ?? []).map(
          (r) => `${r.subject_id}_${r.grade_level}_${String(r.code).toUpperCase()}`
        )
      );

      const payload: {
        academic_year_id: string;
        teacher_id: string;
        subject_id: string;
        grade_level: string;
        code: string;
        description: string;
        atp_order: number;
        atp_title: string;
        is_active: boolean;
      }[] = [];

      for (const sub of targetSubjects) {
        for (const grade of targetGrades) {
          const items = getTpTemplatesForSubject(
            sub.code,
            sub.name,
            grade,
            activeAy.semester
          );
          for (const item of items) {
            const key = `${sub.id}_${grade}_${item.code.toUpperCase()}`;
            if (!existingSet.has(key)) {
              existingSet.add(key);
              payload.push({
                academic_year_id: activeAy.id,
                teacher_id: currentUserId,
                subject_id: sub.id,
                grade_level: grade,
                code: item.code,
                description: item.description,
                atp_order: item.atp_order ?? 1,
                atp_title: item.atp_title ?? "",
                is_active: true,
              });
            }
          }
        }
      }

      if (payload.length === 0) {
        toast({
          type: "info",
          title: "Template TP sudah tersedia",
          description: `Semua template untuk Semester ${
            activeAy.semester === "genap" ? "Genap" : "Ganjil"
          } sudah disiapkan.`,
        });
        return;
      }

      const { error } = await supabase.from("learning_objectives").insert(payload);
      if (error) throw error;

      toast({
        type: "success",
        title: `${payload.length} Template TP Sekolah disiapkan`,
        description: "Guru kini dapat langsung memakai atau menambah TP sendiri.",
      });
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal menyiapkan template TP sekolah" });
    } finally {
      setLoadingAdminTp(false);
    }
  };

  const downloadStudentTemplate = async () => {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.json_to_sheet([
      {
        kelas: classes[0]?.name ?? "X-1",
        nis: "26001",
        nisn: "0091234567",
        nama_lengkap: "Contoh Siswa 1",
        jenis_kelamin: "L",
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Siswa");
    XLSX.writeFile(wb, "template-import-siswa.xlsx");
  };

  const handleCopyStudentsFromPreviousSemester = async () => {
    if (!activeAy || previousAcademicYears.length === 0) return;
    setCopyingStudents(true);
    try {
      const supabase = createClient();
      const currentClassByName = new Map(
        sortedClasses.map((c) => [c.name.trim().toUpperCase(), c.id])
      );
      if (currentClassByName.size === 0) {
        toast({
          type: "error",
          title: "Belum ada kelas di semester aktif",
          description: "Tambahkan kelas terlebih dahulu sebelum menyalin siswa.",
        });
        return;
      }

      // Cari semester sebelumnya yang memiliki data siswa aktif
      let sourceAy: AcademicYear | null = null;
      let sourceClasses: { id: string; name: string }[] = [];
      let sourceStudents: {
        class_id: string;
        nis: string | null;
        nisn: string | null;
        full_name: string;
        gender: string;
      }[] = [];

      for (const candidate of previousAcademicYears) {
        const { data: clsRows } = await supabase
          .from("classes")
          .select("id, name")
          .eq("academic_year_id", candidate.id);
        if (!clsRows || clsRows.length === 0) continue;

        const { data: stuRows } = await supabase
          .from("students")
          .select("class_id, nis, nisn, full_name, gender")
          .in(
            "class_id",
            clsRows.map((c) => c.id)
          )
          .eq("is_active", true);

        if (stuRows && stuRows.length > 0) {
          sourceAy = candidate;
          sourceClasses = clsRows;
          sourceStudents = stuRows;
          break;
        }
      }

      if (!sourceAy || sourceStudents.length === 0) {
        toast({
          type: "error",
          title: "Tidak ada siswa ditemukan di semester sebelumnya",
          description: "Gunakan tombol Import Siswa untuk memasukkan data siswa baru.",
        });
        return;
      }

      const oldToNewClassId = new Map<string, string>();
      for (const oldCls of sourceClasses) {
        const newId = currentClassByName.get(oldCls.name.trim().toUpperCase());
        if (newId) oldToNewClassId.set(oldCls.id, newId);
      }

      const existingKeys = new Set(
        activeStudents.map(
          (s) => `${s.class_id}::${s.full_name.trim().toLowerCase()}`
        )
      );

      const payload = sourceStudents
        .map((st) => {
          const targetClassId = oldToNewClassId.get(st.class_id);
          if (!targetClassId) return null;
          const dedupeKey = `${targetClassId}::${st.full_name.trim().toLowerCase()}`;
          if (existingKeys.has(dedupeKey)) return null;
          existingKeys.add(dedupeKey);
          return {
            class_id: targetClassId,
            nis: st.nis,
            nisn: st.nisn,
            full_name: st.full_name,
            gender: st.gender === "P" ? "P" : "L",
            is_active: true,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (payload.length === 0) {
        toast({
          type: "info",
          title: "Tidak ada siswa baru untuk disalin",
          description:
            "Seluruh siswa dengan nama kelas yang cocok sudah ada di semester aktif.",
        });
        return;
      }

      const { error } = await supabase.from("students").insert(payload);
      if (error) throw error;

      toast({
        type: "success",
        title: `${payload.length} siswa berhasil disalin`,
        description: `Disalin dari TA ${sourceAy.name} (${sourceAy.semester === "ganjil" ? "Ganjil" : "Genap"}) ke semester aktif.`,
      });
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal menyalin siswa dari semester sebelumnya",
      });
    } finally {
      setCopyingStudents(false);
    }
  };

  const handleImportStudents = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const XLSX = await import("xlsx");
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<{
        kelas?: string;
        nis?: string | number;
        nisn?: string | number;
        nama_lengkap?: string;
        jenis_kelamin?: string;
      }>(sheet);

      const classMap = new Map(
        classes.map((c) => [c.name.trim().toLowerCase(), c.id])
      );
      const payload = rows
        .map((r) => {
          const cid = r.kelas
            ? classMap.get(String(r.kelas).trim().toLowerCase())
            : undefined;
          if (!cid || !r.nama_lengkap) return null;
          return {
            class_id: cid,
            nis: r.nis ? String(r.nis).trim() : null,
            nisn: r.nisn ? String(r.nisn).trim() : null,
            full_name: String(r.nama_lengkap).trim(),
            gender:
              String(r.jenis_kelamin ?? "L").toUpperCase() === "P" ? "P" : "L",
            is_active: true,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (payload.length === 0) {
        toast({
          type: "error",
          title: "Tidak ada baris valid",
          description: "Pastikan kolom 'kelas' sesuai dengan nama kelas terdaftar.",
        });
        return;
      }

      const supabase = createClient();
      const { error } = await supabase.from("students").insert(payload);
      if (error) throw error;
      toast({
        type: "success",
        title: `${payload.length} siswa berhasil diimpor`,
      });
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal mengimpor file siswa" });
    } finally {
      e.target.value = "";
    }
  };

  const downloadScheduleTemplate = async () => {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.json_to_sheet([
      {
        email_guru: profiles[0]?.email ?? "guru@smansasihsmart.online",
        kode_mapel: subjects[0]?.code ?? "MAT",
        kelas: classes[0]?.name ?? "X-1",
        hari_angka_1_sd_6: 1,
        jam_mulai: 1,
        jam_selesai: 2,
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Jadwal");
    XLSX.writeFile(wb, "template-import-jadwal.xlsx");
  };

  const handleImportSchedules = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !activeAy) return;
    try {
      const XLSX = await import("xlsx");
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<{
        email_guru?: string;
        kode_mapel?: string;
        kelas?: string;
        hari_angka_1_sd_6?: number;
        jam_mulai?: number;
        jam_selesai?: number;
      }>(sheet);

      const teacherMap = new Map(
        profiles.map((p) => [p.email.trim().toLowerCase(), p.id])
      );
      const subjectMap = new Map(
        subjects.map((s) => [s.code.trim().toLowerCase(), s.id])
      );
      const classMap = new Map(
        classes.map((c) => [c.name.trim().toLowerCase(), c.id])
      );

      const payload = rows
        .map((r) => {
          const tid = r.email_guru
            ? teacherMap.get(String(r.email_guru).trim().toLowerCase())
            : undefined;
          const sid = r.kode_mapel
            ? subjectMap.get(String(r.kode_mapel).trim().toLowerCase())
            : undefined;
          const cid = r.kelas
            ? classMap.get(String(r.kelas).trim().toLowerCase())
            : undefined;
          if (!tid || !sid || !cid) return null;
          return {
            academic_year_id: activeAy.id,
            teacher_id: tid,
            subject_id: sid,
            class_id: cid,
            day_of_week: Math.min(6, Math.max(1, Number(r.hari_angka_1_sd_6) || 1)),
            lesson_hour_start: Number(r.jam_mulai) || 1,
            lesson_hour_end: Number(r.jam_selesai) || 1,
            is_active: true,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (payload.length === 0) {
        toast({
          type: "error",
          title: "Tidak ada baris jadwal valid",
          description: "Periksa kecocokan email_guru, kode_mapel, dan nama kelas.",
        });
        return;
      }

      const supabase = createClient();
      const { error } = await supabase.from("schedules").insert(payload);
      if (error) throw error;
      toast({
        type: "success",
        title: `${payload.length} jadwal berhasil disimpan`,
        description: `Aktif sebagai jadwal default selama 1 semester (${activeAy.name} • ${activeAy.semester === "ganjil" ? "Ganjil" : "Genap"}).`,
      });
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal mengimpor jadwal" });
    } finally {
      e.target.value = "";
    }
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAy || !schTeacherId || !schSubjectId || !schClassId) return;
    setSavingSchedule(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("schedules").insert({
        academic_year_id: activeAy.id,
        teacher_id: schTeacherId,
        subject_id: schSubjectId,
        class_id: schClassId,
        day_of_week: schDow,
        lesson_hour_start: schStart,
        lesson_hour_end: Math.max(schStart, schEnd),
        is_active: true,
      });
      if (error) {
        toast({ type: "error", title: "Gagal menambah jadwal" });
        return;
      }
      toast({
        type: "success",
        title: "Jadwal tersimpan sebagai default 1 semester",
        description: `Berlaku mingguan selama ${activeAy.name} • Semester ${activeAy.semester === "ganjil" ? "Ganjil" : "Genap"}.`,
      });
      router.refresh();
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleDeleteSchedule = async (scheduleId: string) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("schedules")
      .delete()
      .eq("id", scheduleId);
    if (error) {
      toast({ type: "error", title: "Gagal menghapus jadwal" });
      return;
    }
    toast({ type: "success", title: "Jadwal dihapus" });
    router.refresh();
  };

  const activeSemesterSchedules = activeAy
    ? schedules.filter((s) => s.academic_year_id === activeAy.id)
    : schedules;

  const filteredSchedules = activeSemesterSchedules.filter((s) => {
    if (schFilterDay !== "all" && String(s.day_of_week) !== schFilterDay) {
      return false;
    }
    const q = debouncedSchSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (s.profiles?.full_name ?? "").toLowerCase().includes(q) ||
      (s.profiles?.email ?? "").toLowerCase().includes(q) ||
      (s.subjects?.name ?? "").toLowerCase().includes(q) ||
      (s.subjects?.code ?? "").toLowerCase().includes(q) ||
      (s.classes?.name ?? "").toLowerCase().includes(q)
    );
  });

  const openEditStudentModal = (st: AdminStudentItem) => {
    setEditStudentTarget(st);
    setEditStudentForm({
      full_name: st.full_name,
      nis: st.nis ?? "",
      nisn: st.nisn ?? "",
      gender: st.gender,
      class_id: st.class_id,
    });
  };

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudentTarget || !editStudentForm.full_name.trim()) return;
    setSavingStudent(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("students")
        .update({
          full_name: editStudentForm.full_name.trim(),
          nis: editStudentForm.nis.trim() || null,
          nisn: editStudentForm.nisn.trim() || null,
          gender: editStudentForm.gender,
          class_id: editStudentForm.class_id,
        })
        .eq("id", editStudentTarget.id);
      if (error) throw error;
      toast({ type: "success", title: "Data siswa diperbarui" });
      setEditStudentTarget(null);
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal memperbarui data siswa" });
    } finally {
      setSavingStudent(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!deleteStudentTarget) return;
    setDeletingStudent(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("students")
        .delete()
        .eq("id", deleteStudentTarget.id);
      if (error) throw error;
      setRemovedStudentIds((prev) => [...prev, deleteStudentTarget.id]);
      toast({ type: "success", title: "Data siswa dihapus" });
      setDeleteStudentTarget(null);
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal menghapus data siswa" });
    } finally {
      setDeletingStudent(false);
    }
  };

  const openEditUserModal = (p: Profile) => {
    setEditUserTarget(p);
    setEditUserForm({
      full_name: p.full_name,
      nip_nuptk: p.nip_nuptk ?? "",
      role: p.role,
      is_active: p.is_active,
      password: "",
    });
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUserTarget || !editUserForm.full_name.trim()) return;
    setSavingUserEdit(true);
    try {
      const res = await fetch("/api/admin/manage-user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editUserTarget.id,
          full_name: editUserForm.full_name.trim(),
          nip_nuptk: editUserForm.nip_nuptk.trim() || null,
          role: editUserForm.role,
          is_active: editUserForm.is_active,
          password: editUserForm.password.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Gagal memperbarui akun");
      toast({ type: "success", title: "Data pengguna diperbarui" });
      setEditUserTarget(null);
      router.refresh();
    } catch (err) {
      toast({
        type: "error",
        title: "Gagal memperbarui pengguna",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSavingUserEdit(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setDeletingUser(true);
    try {
      const res = await fetch("/api/admin/manage-user", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteUserTarget.id }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Gagal menghapus akun");
      setRemovedUserIds((prev) => [...prev, deleteUserTarget.id]);
      toast({ type: "success", title: "Akun pengguna berhasil dihapus" });
      setDeleteUserTarget(null);
      router.refresh();
    } catch (err) {
      toast({
        type: "error",
        title: "Gagal menghapus pengguna",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setDeletingUser(false);
    }
  };

  const handleUpdateUser = async (
    userId: string,
    updates: { role?: UserRole; is_active?: boolean }
  ) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", userId);
    if (error) {
      toast({ type: "error", title: "Gagal memperbarui akun" });
      return;
    }
    toast({ type: "success", title: "Akun diperbarui" });
    router.refresh();
  };

  const openSubjectModal = (p: Profile) => {
    setSubjectModalUser(p);
    setSelectedSubjectIds(p.subject_ids ?? []);
  };

  const handleSaveUserSubjects = async () => {
    if (!subjectModalUser) return;
    setSavingSubjects(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ subject_ids: selectedSubjectIds })
        .eq("id", subjectModalUser.id);
      if (error) throw error;
      toast({
        type: "success",
        title: "Mapel guru disimpan",
        description:
          selectedSubjectIds.length > 0
            ? `${selectedSubjectIds.length} mata pelajaran ditetapkan.`
            : "Dikosongkan (tampil semua mapel).",
      });
      setSubjectModalUser(null);
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal menyimpan mapel",
        description: "Pastikan migrasi 003_teacher_subjects.sql sudah dijalankan.",
      });
    } finally {
      setSavingSubjects(false);
    }
  };

  const downloadUserTemplate = async () => {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.json_to_sheet([
      {
        nama_lengkap: "Drs. H. Ahmad Fauzi, M.Pd.",
        nip_nuptk: "196805121994031008",
        email_atau_username: "kepsek",
        role: "kepala_sekolah",
        password: "",
      },
      {
        nama_lengkap: "Budi Santoso, S.Pd.",
        nip_nuptk: "198501012010011001",
        email_atau_username: "198501012010011001",
        role: "guru",
        password: "",
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Pengguna");
    XLSX.writeFile(wb, "template-import-pengguna.xlsx");
  };

  const handleAddStudentManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClassId =
      newStudentForm.class_id || sortedClasses[0]?.id || classes[0]?.id;
    if (!newStudentForm.full_name.trim() || !targetClassId) {
      toast({
        type: "error",
        title: "Nama siswa dan kelas wajib diisi",
      });
      return;
    }
    setAddingStudent(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("students").insert({
        class_id: targetClassId,
        full_name: newStudentForm.full_name.trim(),
        nis: newStudentForm.nis.trim() || null,
        nisn: newStudentForm.nisn.trim() || null,
        gender: newStudentForm.gender,
        is_active: true,
      });
      if (error) throw error;
      toast({
        type: "success",
        title: "Siswa berhasil ditambahkan",
        description: newStudentForm.full_name.trim(),
      });
      setNewStudentForm((prev) => ({
        ...prev,
        full_name: "",
        nis: "",
        nisn: "",
      }));
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal menambah siswa",
        description: "Periksa data atau coba lagi.",
      });
    } finally {
      setAddingStudent(false);
    }
  };

  const handleAddUserManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const password = newUserForm.password.trim();
    if (
      !newUserForm.full_name.trim() ||
      !newUserForm.identifier.trim() ||
      password.length < 6
    ) {
      toast({
        type: "error",
        title: "Lengkapi data akun",
        description: "Nama, email/username, dan password minimal 6 karakter.",
      });
      return;
    }
    setAddingUser(true);
    try {
      const res = await fetch("/api/admin/import-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          users: [
            {
              full_name: newUserForm.full_name.trim(),
              identifier: newUserForm.identifier.trim(),
              nip_nuptk: newUserForm.nip_nuptk.trim() || null,
              role: newUserForm.role,
              password,
            },
          ],
        }),
      });
      const json = (await res.json()) as {
        created?: number;
        errors?: string[];
        error?: string;
      };
      if (!res.ok || (json.created ?? 0) === 0) {
        toast({
          type: "error",
          title: "Gagal menambah akun",
          description:
            json.errors?.[0] ?? json.error ?? "Periksa email/username.",
        });
        return;
      }
      toast({
        type: "success",
        title: "Akun berhasil ditambahkan",
        description: `${newUserForm.full_name.trim()} (${newUserForm.role})`,
      });
      setNewUserForm({
        full_name: "",
        identifier: "",
        nip_nuptk: "",
        role: "guru",
        password: "",
      });
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal menghubungi server" });
    } finally {
      setAddingUser(false);
    }
  };

  const handleImportUsers = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingUsers(true);
    try {
      const XLSX = await import("xlsx");
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<{
        nama_lengkap?: string;
        nip_nuptk?: string | number;
        email_atau_username?: string | number;
        role?: string;
        password?: string;
      }>(sheet);

      const validRoles = new Set<UserRole>([
        "guru",
        "guru_piket",
        "waka_kurikulum",
        "kepala_sekolah",
        "admin",
      ]);

      const users = rows
        .map((r) => {
          const fullName = String(r.nama_lengkap ?? "").trim();
          const identifier = String(
            r.email_atau_username ?? r.nip_nuptk ?? ""
          ).trim();
          const rawRole = String(r.role ?? "guru").trim().toLowerCase() as UserRole;
          const role: UserRole = validRoles.has(rawRole) ? rawRole : "guru";
          const rowPass = String(r.password ?? "").trim();
          const fallbackPass =
            role === "kepala_sekolah"
              ? headmasterDefaultPass.trim()
              : teacherDefaultPass.trim();
          const password = rowPass || fallbackPass;

          if (!fullName || !identifier || password.length < 6) return null;
          return {
            full_name: fullName,
            nip_nuptk: r.nip_nuptk ? String(r.nip_nuptk).trim() : null,
            identifier,
            role,
            password,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (users.length === 0) {
        toast({
          type: "error",
          title: "Tidak ada baris valid",
          description:
            "Pastikan nama, email/username (atau NIP), dan password (min. 6 karakter) sudah terisi.",
        });
        return;
      }

      const res = await fetch("/api/admin/import-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ users }),
      });
      const json = (await res.json()) as {
        created?: number;
        errors?: string[];
        error?: string;
      };

      if (!res.ok) {
        toast({
          type: "error",
          title: "Import pengguna gagal",
          description: json.error ?? "Terjadi kesalahan server.",
        });
        return;
      }

      toast({
        type: json.errors && json.errors.length > 0 ? "info" : "success",
        title: `${json.created ?? 0} akun berhasil dibuat`,
        description:
          json.errors && json.errors.length > 0
            ? `${json.errors.length} baris dilewati (${json.errors[0]})`
            : "Semua akun siap digunakan untuk login.",
      });
      router.refresh();
    } catch {
      toast({ type: "error", title: "Gagal membaca file import pengguna" });
    } finally {
      setImportingUsers(false);
      e.target.value = "";
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "sekolah", label: "Sekolah & Periode", icon: Building2 },
    { id: "akademik", label: "Kelas & Mapel", icon: GraduationCap },
    { id: "jadwal", label: "Jadwal Pelajaran", icon: CalendarCog },
    { id: "akun", label: "Akun, Role & Siswa", icon: Users },
  ];

  return (
    <div className="space-y-5">
      {/* Tab Selector */}
      {/* Tab bar hanya tampil di mobile; di desktop sudah dipecah ke sidebar */}
      <div className="flex flex-wrap gap-2 md:hidden">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors ${
                active
                  ? "border-[#297bbf] bg-[#297bbf] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SEKOLAH & PERIODE */}
      {tab === "sekolah" && (
        <Card>
          <CardHeader>
            <CardTitle>Profil Sekolah & Pengaturan Tutup Buku</CardTitle>
            <CardDescription>
              Identitas ini tampil pada kop surat laporan PDF resmi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSchool} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Nama Sekolah</label>
                <Input
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">NPSN</label>
                <Input value={npsn} onChange={(e) => setNpsn(e.target.value)} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-medium">Alamat Sekolah</label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Nama Kepala Sekolah</label>
                <Input
                  value={headmasterName}
                  onChange={(e) => setHeadmasterName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">NIP Kepala Sekolah</label>
                <Input
                  value={headmasterNip}
                  onChange={(e) => setHeadmasterNip(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-medium">Teks Kop Surat PDF</label>
                <Textarea
                  value={letterheadText}
                  onChange={(e) => setLetterheadText(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">
                  Tanggal Tutup Buku Otomatis (Setiap Bulan Berikutnya)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={28}
                  value={lockDay}
                  onChange={(e) => setLockDay(Number(e.target.value) || 3)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Logo Sekolah</label>
                <div className="flex items-center gap-3">
                  {logoUrl && (
                    <img
                      src={logoUrl}
                      alt="Logo sekolah"
                      loading="lazy"
                      decoding="async"
                      className="h-10 w-10 rounded object-contain"
                    />
                  )}
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-medium hover:bg-slate-50 dark:border-zinc-700">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Unggah Logo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                  </label>
                </div>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={savingSchool}>
                  <Save className="h-4 w-4" />
                  <span>{savingSchool ? "Menyimpan..." : "Simpan Pengaturan"}</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: KELAS, MAPEL & SISWA */}
      {tab === "akademik" && (
        <div className="space-y-4">
          <Card className="border-[#b9d9f3] bg-[#eff6fc]/40 dark:border-[#297bbf]/40 dark:bg-[#297bbf]/10">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Tahun Ajaran &amp; Semester Aktif</CardTitle>
                  <CardDescription>
                    Beralih ke Semester Genap tanpa menghapus arsip Semester Ganjil.
                  </CardDescription>
                </div>
                {activeAy?.semester === "ganjil" && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={switchingSemester}
                    onClick={handleAdvanceToGenap}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {switchingSemester
                        ? "Memproses..."
                        : "Lanjutkan ke Semester Genap"}
                    </span>
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {academicYears.map((ay) => (
                <div
                  key={ay.id}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                    ay.is_active
                      ? "border-[#297bbf] bg-white font-semibold text-[#1a4f7d] dark:bg-zinc-900 dark:text-[#93c5fd]"
                      : "border-slate-200 bg-white text-slate-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  }`}
                >
                  <span>
                    TA {ay.name} •{" "}
                    {ay.semester === "ganjil" ? "Ganjil" : "Genap"}
                  </span>
                  {ay.is_active ? (
                    <Badge variant="default">Aktif</Badge>
                  ) : (
                    <button
                      type="button"
                      disabled={switchingSemester}
                      onClick={() => handleActivateAcademicYear(ay.id)}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-200"
                    >
                      Aktifkan
                    </button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Kelas / Rombel ({sortedClasses.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleAddClass} className="flex max-w-md gap-2">
                <Input
                  placeholder="Nama kelas (mis. XI-1)"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  className="h-9 min-h-[36px] text-xs"
                  required
                />
                <Select
                  value={newClassGrade}
                  onChange={(e) => setNewClassGrade(e.target.value)}
                  className="h-9 min-h-[36px] w-24 text-xs"
                >
                  <option value="X">X</option>
                  <option value="XI">XI</option>
                  <option value="XII">XII</option>
                </Select>
                <Button type="submit" size="sm">
                  <Plus className="h-4 w-4" />
                </Button>
              </form>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {sortedClasses.map((c) => {
                  const qrOverride = classQrOverrides[c.id];
                  const effectiveClass: SchoolClass = qrOverride
                    ? { ...c, ...qrOverride }
                    : c;
                  const hasToken = Boolean(effectiveClass.qr_token);
                  return (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
                          {c.name}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {hasToken ? "QR aktif" : "Belum ada QR"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setQrModalClass(effectiveClass)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-[#b9d9f3] bg-[#eff6fc] px-2 text-[11px] font-medium text-[#1a4f7d] hover:bg-[#e0effb] dark:border-[#297bbf]/40 dark:bg-[#297bbf]/20 dark:text-[#93c5fd]"
                          title={`Lihat / Cetak QR ${c.name}`}
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          <span>QR</span>
                        </button>
                        <button
                          type="button"
                          disabled={resettingQrClassId === c.id}
                          onClick={async () => {
                            setResettingQrClassId(c.id);
                            try {
                              const { generateQrToken } = await import(
                                "./class-qr-modal"
                              );
                              const nextToken = generateQrToken();
                              const nowIso = new Date().toISOString();
                              const supabase = createClient();
                              const { error } = await supabase
                                .from("classes")
                                .update({
                                  qr_token: nextToken,
                                  qr_updated_at: nowIso,
                                })
                                .eq("id", c.id);
                              if (error) throw error;
                              setClassQrOverrides((prev) => ({
                                ...prev,
                                [c.id]: {
                                  qr_token: nextToken,
                                  qr_updated_at: nowIso,
                                },
                              }));
                              toast({
                                type: "success",
                                title: `Token QR ${c.name} di-reset`,
                                description: "Cetak ulang stiker QR baru kelas ini.",
                              });
                            } catch {
                              toast({
                                type: "error",
                                title: "Gagal reset token QR",
                                description:
                                  "Pastikan migrasi add_class_qr_validation.sql sudah dijalankan.",
                              });
                            } finally {
                              setResettingQrClassId(null);
                            }
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                          title={`Reset Token QR ${c.name}`}
                          aria-label={`Reset Token QR ${c.name}`}
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${
                              resettingQrClassId === c.id ? "animate-spin" : ""
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {qrModalClass && (
                <ClassQrModal
                  schoolClass={qrModalClass}
                  schoolName={schoolName}
                  schoolLogoUrl={logoUrl || null}
                  onClose={() => setQrModalClass(null)}
                  onTokenUpdated={(classId, qr_token, qr_updated_at) => {
                    setClassQrOverrides((prev) => ({
                      ...prev,
                      [classId]: { qr_token, qr_updated_at },
                    }));
                  }}
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Mata Pelajaran ({subjects.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleAddSubject} className="flex flex-wrap gap-2">
                <Input
                  placeholder="Kode (SEJ)"
                  value={newSubCode}
                  onChange={(e) => setNewSubCode(e.target.value)}
                  className="h-9 min-h-[36px] w-28 text-xs"
                  required
                />
                <Input
                  placeholder="Nama Mata Pelajaran"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  className="h-9 min-h-[36px] min-w-[200px] flex-1 text-xs"
                  required
                />
                <Select
                  value={newSubGroup}
                  onChange={(e) => setNewSubGroup(e.target.value)}
                  className="h-9 min-h-[36px] w-40 text-xs"
                >
                  <option value="Wajib">Mapel Wajib</option>
                  <option value="Peminatan">Mapel Peminatan</option>
                  <option value="Tingkat Lanjut">Mapel Tingkat Lanjut</option>
                </Select>
                <Button type="submit" size="sm">
                  <Plus className="h-4 w-4" />
                </Button>
              </form>

              {(() => {
                const orderedSubjects = sortSubjectsByRaporOrder(subjects);
                const groups: {
                  key: SubjectGroupCategory;
                  label: string;
                  variant: "default" | "info" | "warning";
                }[] = [
                  { key: "Wajib", label: "Mapel Wajib", variant: "default" },
                  {
                    key: "Peminatan",
                    label: "Mapel Peminatan (IPA → IPS)",
                    variant: "info",
                  },
                  {
                    key: "Tingkat Lanjut",
                    label: "Mapel Tingkat Lanjut (IPA → IPS)",
                    variant: "warning",
                  },
                ];

                return (
                  <div className="space-y-3 pt-1">
                    {groups.map((grp) => {
                      const list = orderedSubjects.filter(
                        (s) => classifySubjectGroup(s) === grp.key
                      );
                      return (
                        <div key={grp.key} className="space-y-1.5">
                          <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                            {grp.label} ({list.length})
                          </p>
                          {list.length === 0 ? (
                            <p className="text-[11px] italic text-slate-400">
                              Belum ada mata pelajaran di kelompok ini.
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {list.map((s) => (
                                <Badge key={s.id} variant={grp.variant}>
                                  {s.code}: {s.name}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-zinc-800">
                <div className="text-xs text-slate-600 dark:text-zinc-400">
                  <p className="font-semibold text-slate-800 dark:text-zinc-200">
                    Siapkan Template TP/ATP Sekolah (Semester{" "}
                    {activeAy?.semester === "genap" ? "Genap" : "Ganjil"})
                  </p>
                  <p>
                    Template yang disiapkan Admin otomatis tersedia bagi seluruh guru saat mengisi jurnal.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={tpSubjectTarget}
                    onChange={(e) => setTpSubjectTarget(e.target.value)}
                    className="h-9 min-h-[36px] w-44 text-xs"
                  >
                    <option value="all">Semua Mapel ({subjects.length})</option>
                    {sortSubjectsByRaporOrder(subjects).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={tpGradeTarget}
                    onChange={(e) => setTpGradeTarget(e.target.value)}
                    className="h-9 min-h-[36px] w-32 text-xs"
                  >
                    <option value="all">Kelas X–XII</option>
                    <option value="X">Kelas X</option>
                    <option value="XI">Kelas XI</option>
                    <option value="XII">Kelas XII</option>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    disabled={loadingAdminTp}
                    onClick={handleLoadAdminTpTemplates}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {loadingAdminTp
                        ? "Menyiapkan..."
                        : `Muat Template Smt ${activeAy?.semester === "genap" ? "Genap" : "Ganjil"}`}
                    </span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* DATA SISWA (dipindah ke tab Akun, Role & Siswa) */}
      {tab === "akun" && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Data Siswa ({studentsCount} Siswa Aktif)</CardTitle>
                <CardDescription>
                  Tambah manual, import massal, filter per kelas, atau cari berdasarkan nama, NIS, atau NISN.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {previousAcademicYears.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={copyingStudents}
                    onClick={handleCopyStudentsFromPreviousSemester}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>
                      {copyingStudents
                        ? "Menyalin..."
                        : "Salin dari Semester Lalu"}
                    </span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={downloadStudentTemplate}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Template</span>
                </Button>
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#297bbf] px-3 text-xs font-medium text-white hover:bg-[#21649c]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import Siswa</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={handleImportStudents}
                  />
                </label>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <form
                onSubmit={handleAddStudentManual}
                className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-zinc-800 dark:bg-zinc-900/50 sm:grid-cols-6"
              >
                <Input
                  required
                  placeholder="Nama Lengkap Siswa"
                  value={newStudentForm.full_name}
                  onChange={(e) =>
                    setNewStudentForm((prev) => ({
                      ...prev,
                      full_name: e.target.value,
                    }))
                  }
                  className="h-9 min-h-[36px] text-xs sm:col-span-2"
                />
                <Select
                  value={
                    newStudentForm.class_id ||
                    sortedClasses[0]?.id ||
                    classes[0]?.id ||
                    ""
                  }
                  onChange={(e) =>
                    setNewStudentForm((prev) => ({
                      ...prev,
                      class_id: e.target.value,
                    }))
                  }
                  className="h-9 min-h-[36px] text-xs"
                >
                  {sortedClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={newStudentForm.gender}
                  onChange={(e) =>
                    setNewStudentForm((prev) => ({
                      ...prev,
                      gender: e.target.value as "L" | "P",
                    }))
                  }
                  className="h-9 min-h-[36px] text-xs"
                >
                  <option value="L">L</option>
                  <option value="P">P</option>
                </Select>
                <Input
                  placeholder="NIS / NISN (opsional)"
                  value={newStudentForm.nis}
                  onChange={(e) =>
                    setNewStudentForm((prev) => ({
                      ...prev,
                      nis: e.target.value,
                    }))
                  }
                  className="h-9 min-h-[36px] text-xs"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={addingStudent}
                  className="h-9 min-h-[36px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{addingStudent ? "Menyimpan..." : "Tambah Siswa"}</span>
                </Button>
              </form>
              <div className="grid gap-2 sm:grid-cols-2">
                <Select
                  value={studentClassFilter}
                  onChange={(e) => setStudentClassFilter(e.target.value)}
                  className="h-9 min-h-[36px] text-xs"
                >
                  <option value="all">Semua Kelas ({studentsCount})</option>
                  <option value="grade:X">
                    Semua Kelas X (
                    {
                      activeStudents.filter((s) =>
                        (s.classes?.name ?? "").toUpperCase().startsWith("X") &&
                        !(s.classes?.name ?? "").toUpperCase().startsWith("XI")
                      ).length
                    }{" "}
                    siswa)
                  </option>
                  <option value="grade:XI">
                    Semua Kelas XI (
                    {
                      activeStudents.filter((s) =>
                        (s.classes?.name ?? "").toUpperCase().startsWith("XI") &&
                        !(s.classes?.name ?? "").toUpperCase().startsWith("XII")
                      ).length
                    }{" "}
                    siswa)
                  </option>
                  <option value="grade:XII">
                    Semua Kelas XII (
                    {
                      activeStudents.filter((s) =>
                        (s.classes?.name ?? "").toUpperCase().startsWith("XII")
                      ).length
                    }{" "}
                    siswa)
                  </option>
                  {sortedClasses.map((c) => {
                    const count = activeStudents.filter(
                      (s) => s.class_id === c.id
                    ).length;
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} ({count} siswa)
                      </option>
                    );
                  })}
                </Select>
                <Input
                  placeholder="Cari nama, NIS, atau NISN siswa..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="h-9 min-h-[36px] text-xs"
                />
              </div>

              {(() => {
                const filteredStudents = activeStudents
                  .filter((s) => {
                    const clsName = (s.classes?.name ?? "").toUpperCase();
                    if (studentClassFilter === "grade:X") {
                      if (!clsName.startsWith("X") || clsName.startsWith("XI")) {
                        return false;
                      }
                    } else if (studentClassFilter === "grade:XI") {
                      if (
                        !clsName.startsWith("XI") ||
                        clsName.startsWith("XII")
                      ) {
                        return false;
                      }
                    } else if (studentClassFilter === "grade:XII") {
                      if (!clsName.startsWith("XII")) return false;
                    } else if (
                      studentClassFilter !== "all" &&
                      s.class_id !== studentClassFilter
                    ) {
                      return false;
                    }
                    const q = studentSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      s.full_name.toLowerCase().includes(q) ||
                      (s.nis ?? "").toLowerCase().includes(q) ||
                      (s.nisn ?? "").toLowerCase().includes(q)
                    );
                  })
                  .sort((a, b) => {
                    const classA = a.classes?.name ?? "";
                    const classB = b.classes?.name ?? "";
                    const rankDiff = getClassRank(classA) - getClassRank(classB);
                    if (rankDiff !== 0) return rankDiff;
                    const clsNameDiff = classA.localeCompare(classB, "id");
                    if (clsNameDiff !== 0) return clsNameDiff;
                    return a.full_name.localeCompare(b.full_name, "id");
                  });

                return filteredStudents.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                    Tidak ada data siswa yang sesuai filter.
                  </p>
                ) : (
                  <div className="max-h-[420px] overflow-auto rounded-lg border border-slate-200 dark:border-zinc-800">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-zinc-900 dark:text-zinc-400">
                        <tr className="border-b border-slate-200 dark:border-zinc-800">
                          <th className="px-3 py-2 w-10">No</th>
                          <th className="px-3 py-2">Nama Siswa</th>
                          <th className="px-3 py-2">NIS / NISN</th>
                          <th className="px-3 py-2">Kelas</th>
                          <th className="px-3 py-2">L/P</th>
                          <th className="w-24 px-3 py-2 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                        {filteredStudents.map((st, idx) => (
                          <tr
                            key={st.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40"
                          >
                            <td className="px-3 py-1.5 text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-1.5 font-medium text-slate-900 dark:text-zinc-100">
                              {st.full_name}
                            </td>
                            <td className="px-3 py-1.5 text-slate-500">
                              {st.nis || "-"}
                              {st.nisn ? ` / ${st.nisn}` : ""}
                            </td>
                            <td className="px-3 py-1.5">
                              <Badge variant="secondary">
                                {st.classes?.name ?? "-"}
                              </Badge>
                            </td>
                            <td className="px-3 py-1.5 text-slate-600 dark:text-zinc-300">
                              {st.gender}
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditStudentModal(st)}
                                  aria-label={`Edit ${st.full_name}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteStudentTarget(st)}
                                  aria-label={`Hapus ${st.full_name}`}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: JADWAL PELAJARAN */}
      {tab === "jadwal" && (
        <div className="space-y-5">
          {activeAy && (
            <div className="rounded-xl border border-[#b9d9f3] bg-[#eff6fc] p-3.5 text-xs text-[#1a4f7d] dark:border-[#297bbf]/40 dark:bg-[#297bbf]/15 dark:text-[#93c5fd]">
              <p className="font-semibold">
                Jadwal Default 1 Semester — TA {activeAy.name} (Semester{" "}
                {activeAy.semester === "ganjil" ? "Ganjil" : "Genap"})
              </p>
              <p className="mt-0.5 opacity-90">
                Setiap jadwal yang ditambahkan atau diimpor di sini otomatis tersimpan di sistem dan menjadi jadwal mengajar mingguan default bagi seluruh guru, piket, dan monitoring selama 1 semester aktif.
              </p>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>
                Tambah Jadwal Default Semester ({activeSemesterSchedules.length}{" "}
                Jadwal Aktif)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleAddSchedule}
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
              >
                <Select
                  value={schTeacherId}
                  onChange={(e) => setSchTeacherId(e.target.value)}
                >
                  {(teacherOptions.length > 0 ? teacherOptions : profiles).map(
                    (p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name || p.email}
                      </option>
                    )
                  )}
                </Select>
                <Select
                  value={schSubjectId}
                  onChange={(e) => setSchSubjectId(e.target.value)}
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={schClassId}
                  onChange={(e) => setSchClassId(e.target.value)}
                >
                  {sortedClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={schDow}
                  onChange={(e) => setSchDow(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <option key={d} value={d}>
                      {DAY_OF_WEEK_LABELS[d]}
                    </option>
                  ))}
                </Select>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    min={1}
                    max={12}
                    value={schStart}
                    onChange={(e) => setSchStart(Number(e.target.value) || 1)}
                    title="Jam mulai"
                  />
                  <span>–</span>
                  <Input
                    type="number"
                    min={1}
                    max={12}
                    value={schEnd}
                    onChange={(e) => setSchEnd(Number(e.target.value) || 1)}
                    title="Jam selesai"
                  />
                </div>
                <Button type="submit" disabled={savingSchedule}>
                  <Plus className="h-4 w-4" />
                  <span>{savingSchedule ? "Menyimpan..." : "Simpan"}</span>
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>
                    Daftar Jadwal Tersimpan ({filteredSchedules.length} /{" "}
                    {schedulesCount})
                  </CardTitle>
                  <CardDescription>
                    Jadwal mingguan aktif yang berlaku otomatis sepanjang semester ini.
                  </CardDescription>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    placeholder="Cari guru / mapel / kelas..."
                    value={schSearch}
                    onChange={(e) => setSchSearch(e.target.value)}
                    className="sm:w-56"
                  />
                  <Select
                    value={schFilterDay}
                    onChange={(e) => setSchFilterDay(e.target.value)}
                    className="sm:w-36"
                  >
                    <option value="all">Semua Hari</option>
                    {[1, 2, 3, 4, 5, 6].map((d) => (
                      <option key={d} value={String(d)}>
                        {DAY_OF_WEEK_LABELS[d]}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredSchedules.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-zinc-700">
                  Belum ada jadwal yang cocok untuk semester aktif ini.
                </p>
              ) : (
                <>
                  {/* Tampilan Mobile */}
                  <div className="space-y-2 md:hidden">
                    {filteredSchedules.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-zinc-800"
                      >
                        <div className="min-w-0 space-y-0.5 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="default">
                              {DAY_OF_WEEK_LABELS[s.day_of_week]}
                            </Badge>
                            <span className="font-semibold text-slate-600 dark:text-zinc-300">
                              Jam {s.lesson_hour_start}
                              {s.lesson_hour_end > s.lesson_hour_start
                                ? `–${s.lesson_hour_end}`
                                : ""}
                            </span>
                            <Badge variant="secondary">
                              {s.classes?.name ?? "-"}
                            </Badge>
                          </div>
                          <p className="pt-0.5 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                            {s.subjects?.name ?? "-"}
                          </p>
                          <p className="text-slate-500 dark:text-zinc-400">
                            {s.profiles?.full_name || s.profiles?.email || "-"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteSchedule(s.id)}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/40"
                          aria-label="Hapus jadwal"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Tampilan Desktop */}
                  <div className="hidden overflow-hidden rounded-xl border border-slate-200 dark:border-zinc-800 md:block">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-800/70 dark:text-zinc-400">
                            <th className="px-3 py-2.5">Hari</th>
                            <th className="px-3 py-2.5">Jam Ke-</th>
                            <th className="px-3 py-2.5">Kelas</th>
                            <th className="px-3 py-2.5">Mata Pelajaran</th>
                            <th className="px-3 py-2.5">Guru Pengampu</th>
                            <th className="w-16 px-3 py-2.5 text-center">
                              Aksi
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                          {filteredSchedules.map((s) => (
                            <tr
                              key={s.id}
                              className="bg-white hover:bg-slate-50/70 dark:bg-zinc-900 dark:hover:bg-zinc-800/40"
                            >
                              <td className="px-3 py-2.5 font-medium">
                                {DAY_OF_WEEK_LABELS[s.day_of_week]}
                              </td>
                              <td className="px-3 py-2.5">
                                {s.lesson_hour_start}
                                {s.lesson_hour_end > s.lesson_hour_start
                                  ? `–${s.lesson_hour_end}`
                                  : ""}
                              </td>
                              <td className="px-3 py-2.5 font-semibold">
                                {s.classes?.name ?? "-"}
                              </td>
                              <td className="px-3 py-2.5">
                                {s.subjects?.name ?? "-"}
                              </td>
                              <td className="px-3 py-2.5 text-slate-600 dark:text-zinc-300">
                                {s.profiles?.full_name ||
                                  s.profiles?.email ||
                                  "-"}
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSchedule(s.id)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                  aria-label="Hapus jadwal"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Import Massal Jadwal Pelajaran</CardTitle>
              <CardDescription>
                Cocokkan kolom <code>email_guru</code>, <code>kode_mapel</code>, dan{" "}
                <code>kelas</code> dengan data master.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={downloadScheduleTemplate}
              >
                <Download className="h-4 w-4" />
                <span>Unduh Template Jadwal (.xlsx)</span>
              </Button>
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#297bbf] px-4 text-sm font-medium text-white hover:bg-[#21649c]">
                <Upload className="h-4 w-4" />
                <span>Import Excel / CSV Jadwal</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={handleImportSchedules}
                />
              </label>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: AKUN & ROLE */}
      {tab === "akun" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-2.5 p-4">
              <div>
                <p className="text-sm font-semibold">
                  Tambah Akun Guru / Pengguna Manual
                </p>
                <p className="text-xs text-slate-500">
                  Tambahkan satu akun baru tanpa perlu import Excel (password minimal 6 karakter).
                </p>
              </div>
              <form
                onSubmit={handleAddUserManual}
                className="grid gap-2 sm:grid-cols-6"
              >
                <Input
                  required
                  placeholder="Nama Lengkap & Gelar"
                  value={newUserForm.full_name}
                  onChange={(e) =>
                    setNewUserForm((prev) => ({
                      ...prev,
                      full_name: e.target.value,
                    }))
                  }
                  className="h-9 min-h-[36px] text-xs sm:col-span-2"
                />
                <Input
                  required
                  placeholder="Email atau Username"
                  value={newUserForm.identifier}
                  onChange={(e) =>
                    setNewUserForm((prev) => ({
                      ...prev,
                      identifier: e.target.value,
                    }))
                  }
                  className="h-9 min-h-[36px] text-xs"
                />
                <Input
                  placeholder="NIP/NUPTK (opsional)"
                  value={newUserForm.nip_nuptk}
                  onChange={(e) =>
                    setNewUserForm((prev) => ({
                      ...prev,
                      nip_nuptk: e.target.value,
                    }))
                  }
                  className="h-9 min-h-[36px] text-xs"
                />
                <Select
                  value={newUserForm.role}
                  onChange={(e) =>
                    setNewUserForm((prev) => ({
                      ...prev,
                      role: e.target.value as UserRole,
                    }))
                  }
                  className="h-9 min-h-[36px] text-xs"
                >
                  <option value="guru">Guru</option>
                  <option value="guru_piket">Guru Piket</option>
                  <option value="waka_kurikulum">Waka Kurikulum</option>
                  <option value="kepala_sekolah">Kepala Sekolah</option>
                  <option value="admin">Admin</option>
                </Select>
                <Input
                  required
                  type="password"
                  placeholder="Password (min. 6)"
                  value={newUserForm.password}
                  onChange={(e) =>
                    setNewUserForm((prev) => ({
                      ...prev,
                      password: e.target.value,
                    }))
                  }
                  className="h-9 min-h-[36px] text-xs"
                />
                <div className="sm:col-span-6 flex justify-end">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={addingUser}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{addingUser ? "Menyimpan..." : "Tambah Akun"}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-2.5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">
                    Import Akun Kepsek, Waka, Guru Piket &amp; Guru
                  </p>
                  <p className="text-xs text-slate-500">
                    Password default dipakai jika kolom <code>password</code> di Excel kosong.
                  </p>
                </div>
                {/* Tombol Import Pengguna */}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={downloadUserTemplate}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Template Pengguna (.xlsx)</span>
                  </Button>
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#297bbf] px-3 text-xs font-medium text-white hover:bg-[#21649c]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {importingUsers ? "Mengimpor..." : "Import Pengguna"}
                    </span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      disabled={importingUsers}
                      onChange={handleImportUsers}
                    />
                  </label>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  type="text"
                  placeholder="Password default Kepala Sekolah"
                  value={headmasterDefaultPass}
                  onChange={(e) => setHeadmasterDefaultPass(e.target.value)}
                  className="h-9 min-h-[36px] text-xs"
                />
                <Input
                  type="text"
                  placeholder="Password default Guru / Piket / Waka"
                  value={teacherDefaultPass}
                  onChange={(e) => setTeacherDefaultPass(e.target.value)}
                  className="h-9 min-h-[36px] text-xs"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Pengaturan Akun & Role ({profiles.length} Pengguna)</CardTitle>
              <Input
                placeholder="Cari nama, email, atau NIP..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="h-9 min-h-[36px] text-xs sm:w-64"
              />
            </CardHeader>
            <CardContent className="p-0">
              <div className="max-h-[480px] overflow-auto border-t border-slate-200 dark:border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase text-slate-500 dark:bg-zinc-900 dark:text-zinc-400">
                    <tr className="border-b border-slate-200 dark:border-zinc-800">
                      <th className="px-3 py-2">Nama</th>
                      <th className="hidden px-3 py-2 sm:table-cell">NIP / Email</th>
                      <th className="px-3 py-2">Mapel</th>
                      <th className="px-3 py-2">Role</th>
                      <th className="px-3 py-2 text-right">Status</th>
                      <th className="w-24 px-3 py-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {profiles
                      .filter((p) => {
                        if (removedUserIds.includes(p.id)) return false;
                        const q = userSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          p.full_name.toLowerCase().includes(q) ||
                          p.email.toLowerCase().includes(q) ||
                          (p.nip_nuptk ?? "").toLowerCase().includes(q)
                        );
                      })
                      .map((p) => {
                        const isSelfAccount = p.id === currentUserId;
                        return (
                          <tr
                            key={p.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40"
                          >
                            <td className="px-3 py-2 font-medium text-slate-900 dark:text-zinc-100">
                              <div className="truncate max-w-[200px]">
                                {p.full_name || "(Belum ada nama)"}
                              </div>
                              <div className="truncate text-[11px] text-slate-500 sm:hidden">
                                {p.nip_nuptk || p.email}
                              </div>
                            </td>
                            <td className="hidden px-3 py-2 text-slate-500 sm:table-cell">
                              <div className="truncate max-w-[240px]">
                                {p.nip_nuptk ? `NIP ${p.nip_nuptk}` : p.email}
                              </div>
                            </td>
                            <td className="px-3 py-1.5">
                              {p.role === "admin" || p.role === "kepala_sekolah" ? (
                                <span className="text-slate-400">-</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openSubjectModal(p)}
                                  className="inline-flex min-h-[30px] max-w-[180px] items-center gap-1 truncate rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                                >
                                  {(p.subject_ids?.length ?? 0) > 0
                                    ? (p.subject_ids ?? [])
                                        .map(
                                          (sid) =>
                                            subjects.find((s) => s.id === sid)
                                              ?.code ?? "?"
                                        )
                                        .join(", ")
                                    : "+ Atur Mapel"}
                                </button>
                              )}
                            </td>
                            <td className="px-3 py-1.5">
                              <Select
                                value={p.role}
                                disabled={isSelfAccount}
                                onChange={(e) =>
                                  handleUpdateUser(p.id, {
                                    role: e.target.value as UserRole,
                                  })
                                }
                                className="h-8 min-h-[32px] w-36 py-1 text-xs"
                              >
                                {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                                  <option key={r} value={r}>
                                    {ROLE_LABELS[r]}
                                  </option>
                                ))}
                              </Select>
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              <Button
                                type="button"
                                size="sm"
                                disabled={isSelfAccount}
                                title={
                                  isSelfAccount
                                    ? "Akun yang sedang digunakan login"
                                    : undefined
                                }
                                variant={p.is_active ? "outline" : "destructive"}
                                className="min-h-[32px] px-2.5 py-1 text-xs"
                                onClick={() =>
                                  handleUpdateUser(p.id, { is_active: !p.is_active })
                                }
                              >
                                {isSelfAccount
                                  ? "Sedang Login"
                                  : p.is_active
                                    ? "Aktif"
                                    : "Nonaktif"}
                              </Button>
                            </td>
                            <td className="px-3 py-1.5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditUserModal(p)}
                                  aria-label={`Edit ${p.full_name || p.email}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                {!isSelfAccount && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteUserTarget(p)}
                                    aria-label={`Hapus ${p.full_name || p.email}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      {/* Modal Edit Siswa */}
      {editStudentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-base font-semibold">Edit Data Siswa</h3>
            <form onSubmit={handleSaveStudentEdit} className="mt-4 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Nama Lengkap *</label>
                <Input
                  required
                  value={editStudentForm.full_name}
                  onChange={(e) =>
                    setEditStudentForm((f) => ({
                      ...f,
                      full_name: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium">NIS</label>
                  <Input
                    value={editStudentForm.nis}
                    onChange={(e) =>
                      setEditStudentForm((f) => ({ ...f, nis: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">NISN</label>
                  <Input
                    value={editStudentForm.nisn}
                    onChange={(e) =>
                      setEditStudentForm((f) => ({ ...f, nisn: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Kelas</label>
                  <Select
                    value={editStudentForm.class_id}
                    onChange={(e) =>
                      setEditStudentForm((f) => ({
                        ...f,
                        class_id: e.target.value,
                      }))
                    }
                  >
                    {sortedClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Jenis Kelamin</label>
                  <Select
                    value={editStudentForm.gender}
                    onChange={(e) =>
                      setEditStudentForm((f) => ({
                        ...f,
                        gender: e.target.value as "L" | "P",
                      }))
                    }
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingStudent}
                  onClick={() => setEditStudentTarget(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={savingStudent}>
                  {savingStudent ? "Menyimpan..." : "Simpan"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Hapus Siswa */}
      {deleteStudentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-base font-semibold text-rose-600 dark:text-rose-400">
              Hapus Data Siswa?
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-zinc-400">
              Hapus <strong>{deleteStudentTarget.full_name}</strong> (
              {deleteStudentTarget.classes?.name ?? "-"}) beserta riwayat
              ketidakhadirannya? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={deletingStudent}
                onClick={() => setDeleteStudentTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deletingStudent}
                onClick={handleDeleteStudent}
              >
                {deletingStudent ? "Menghapus..." : "Ya, Hapus"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Guru / Pengguna */}
      {editUserTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-base font-semibold">Edit Akun Pengguna</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {editUserTarget.email}
            </p>
            <form onSubmit={handleSaveUserEdit} className="mt-4 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Nama Lengkap *</label>
                <Input
                  required
                  value={editUserForm.full_name}
                  onChange={(e) =>
                    setEditUserForm((f) => ({
                      ...f,
                      full_name: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">NIP / NUPTK</label>
                <Input
                  value={editUserForm.nip_nuptk}
                  onChange={(e) =>
                    setEditUserForm((f) => ({
                      ...f,
                      nip_nuptk: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Role</label>
                  <Select
                    value={editUserForm.role}
                    disabled={
                      editUserTarget.role === "admin" ||
                      editUserTarget.id === currentUserId
                    }
                    onChange={(e) =>
                      setEditUserForm((f) => ({
                        ...f,
                        role: e.target.value as UserRole,
                      }))
                    }
                  >
                    {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Status</label>
                  <Select
                    value={editUserForm.is_active ? "active" : "inactive"}
                    disabled={
                      editUserTarget.role === "admin" ||
                      editUserTarget.id === currentUserId
                    }
                    onChange={(e) =>
                      setEditUserForm((f) => ({
                        ...f,
                        is_active: e.target.value === "active",
                      }))
                    }
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </Select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">
                  Password Baru (opsional, min. 6 karakter)
                </label>
                <Input
                  type="password"
                  placeholder="Kosongkan jika tidak ingin mengubah"
                  value={editUserForm.password}
                  onChange={(e) =>
                    setEditUserForm((f) => ({
                      ...f,
                      password: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingUserEdit}
                  onClick={() => setEditUserTarget(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={savingUserEdit}>
                  {savingUserEdit ? "Menyimpan..." : "Simpan"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Hapus Guru / Pengguna */}
      {deleteUserTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-base font-semibold text-rose-600 dark:text-rose-400">
              Hapus Akun Pengguna?
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-zinc-400">
              Hapus akun{" "}
              <strong>
                {deleteUserTarget.full_name || deleteUserTarget.email}
              </strong>{" "}
              ({deleteUserTarget.email}) dari sistem? Tindakan ini permanen dan
              tidak dapat dibatalkan.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={deletingUser}
                onClick={() => setDeleteUserTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deletingUser}
                onClick={handleDeleteUser}
              >
                {deletingUser ? "Menghapus..." : "Ya, Hapus"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Atur Mapel Guru */}
      {subjectModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="text-base font-semibold">
              Atur Mata Pelajaran Diampu
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {subjectModalUser.full_name} — Hanya mapel yang dicentang yang akan tampil di akun guru ini.
            </p>
            <div className="mt-3 max-h-64 space-y-1.5 overflow-auto rounded-lg border border-slate-200 p-2.5 dark:border-zinc-800">
              {sortSubjectsByRaporOrder(subjects).map((s) => {
                const checked = selectedSubjectIds.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-zinc-800"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedSubjectIds((prev) =>
                          checked
                            ? prev.filter((id) => id !== s.id)
                            : [...prev, s.id]
                        )
                      }
                      className="h-4 w-4 accent-[#297bbf]"
                    />
                    <span>
                      <strong>{s.code}</strong> — {s.name}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSubjectModalUser(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                disabled={savingSubjects}
                onClick={handleSaveUserSubjects}
              >
                {savingSubjects ? "Menyimpan..." : "Simpan Mapel"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
