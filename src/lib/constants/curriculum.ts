import type {
  AttendanceStatus,
  JournalStatus,
  OutcomeStatus,
  Subject,
  UserRole,
} from "@/types/database";

/**
 * Landasan Kurikulum: Permendikdasmen Nomor 1 Tahun 2026 tentang Standar Proses
 */
export const LEARNING_PRINCIPLES = [
  { id: "berkesadaran", label: "Berkesadaran" },
  { id: "bermakna", label: "Bermakna" },
  { id: "menggembirakan", label: "Menggembirakan" },
] as const;

export const LEARNING_PHASES = [
  { id: "memahami", label: "Memahami" },
  { id: "mengaplikasi", label: "Mengaplikasi" },
  { id: "merefleksi", label: "Merefleksi" },
] as const;

export const OUTCOME_STATUS_OPTIONS: {
  value: OutcomeStatus;
  label: string;
  description: string;
}[] = [
  {
    value: "tercapai",
    label: "Tercapai",
    description: "Tujuan pembelajaran sesi ini terlaksana sesuai rencana",
  },
  {
    value: "sebagian",
    label: "Sebagian (Lanjut Pertemuan Berikut)",
    description: "Sebagian materi/aktivitas dilanjutkan pada pertemuan berikutnya",
  },
  {
    value: "perlu_penguatan",
    label: "Perlu Penguatan",
    description: "Memerlukan penguatan atau pendampingan tambahan",
  },
];

export const OBSTACLE_QUICK_TAGS = [
  "Kondusif",
  "Siswa sangat aktif",
  "Sarpras/Proyektor bermasalah",
  "Waktu refleksi kurang",
  "Beberapa siswa butuh pendampingan",
  "Kendala jaringan/listrik",
  "Kegiatan sekolah bersamaan",
] as const;

export const ATTENDANCE_STATUS_OPTIONS: {
  value: AttendanceStatus;
  label: string;
  shortLabel: string;
  badgeClass: string;
  activeClass: string;
  placeholder: string;
}[] = [
  {
    value: "alpa",
    label: "Alpa",
    shortLabel: "A",
    badgeClass:
      "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
    activeClass:
      "border-rose-600 bg-rose-600 text-white shadow-xs dark:border-rose-500 dark:bg-rose-600",
    placeholder: "Mis. tanpa keterangan / tidak ada kabar",
  },
  {
    value: "izin",
    label: "Izin",
    shortLabel: "I",
    badgeClass:
      "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    activeClass:
      "border-sky-600 bg-sky-600 text-white shadow-xs dark:border-sky-500 dark:bg-sky-600",
    placeholder: "Mis. surat izin acara keluarga",
  },
  {
    value: "sakit",
    label: "Sakit",
    shortLabel: "S",
    badgeClass:
      "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    activeClass:
      "border-amber-500 bg-amber-500 text-white shadow-xs dark:border-amber-500 dark:bg-amber-600",
    placeholder: "Mis. demam / surat keterangan dokter",
  },
  {
    value: "dispensasi",
    label: "Dispensasi",
    shortLabel: "D",
    badgeClass:
      "bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
    activeClass:
      "border-indigo-600 bg-indigo-600 text-white shadow-xs dark:border-indigo-500 dark:bg-indigo-600",
    placeholder: "Mis. lomba / kegiatan OSIS",
  },
];

export const JOURNAL_STATUS_LABELS: Record<JournalStatus, string> = {
  draft: "Draft",
  submitted: "Selesai",
  validated: "Tervalidasi",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  guru: "Guru",
  guru_piket: "Guru Piket",
  waka_kurikulum: "Waka Kurikulum",
  kepala_sekolah: "Kepala Sekolah",
  admin: "Admin / Operator",
};

export const DAY_OF_WEEK_LABELS: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
  7: "Minggu",
};

export type SubjectGroupCategory = "Wajib" | "Peminatan" | "Tingkat Lanjut";

export function classifySubjectGroup(s: Subject): SubjectGroupCategory {
  const g = (s.group_name || "").toLowerCase();
  const n = s.name.toLowerCase();
  const c = s.code.toUpperCase();

  if (g.includes("lanjut") || n.includes("tingkat lanjut") || c.endsWith("L")) {
    return "Tingkat Lanjut";
  }
  if (c === "INF") {
    return "Wajib";
  }
  if (["FIS", "KIM", "BIO", "EKO", "SOS", "GEO", "ANT"].includes(c)) {
    return "Peminatan";
  }
  if (
    g.includes("peminatan") ||
    g.includes("pilihan") ||
    g.includes("mipa") ||
    g.includes("ips")
  ) {
    return "Peminatan";
  }
  return "Wajib";
}

/**
 * Urutan standar rapor SMA pemerintah:
 * - Wajib: Agama -> Pancasila -> B. Indo -> Matematika -> Sejarah -> B. Inggris -> PJOK -> Informatika -> Seni Budaya -> PKWU -> Mulok
 * - Peminatan & Tingkat Lanjut: IPA (Matematika, Fisika, Kimia, Biologi, Informatika) lalu IPS (Ekonomi, Sosiologi, Geografi, Sejarah, Antropologi)
 */
const RAPOR_CODE_ORDER: Record<string, number> = {
  // Wajib
  PAI: 10,
  PAK: 11,
  PAKAT: 12,
  PAH: 13,
  PAB: 14,
  PAKH: 15,
  PANC: 20,
  PPKN: 20,
  BIN: 30,
  MAT: 40,
  SEJ: 50,
  BIG: 60,
  PJOK: 70,
  INF: 80,
  KKA: 82,
  SBD: 90,
  SRUP: 91,
  SMUS: 92,
  STAR: 93,
  STEA: 94,
  PKWU: 100,
  BJW: 110,
  BMD: 111,
  BK: 120,
  // Peminatan IPA -> IPS -> Bahasa
  FIS: 210,
  KIM: 220,
  BIO: 230,
  EKO: 250,
  SOS: 260,
  GEO: 270,
  ANT: 280,
  BAR: 290,
  BJP: 291,
  BJR: 292,
  BMN: 293,
  BPR: 294,
  BKR: 295,
  // Tingkat Lanjut IPA -> IPS -> Bahasa
  MATL: 305,
  BINL: 306,
  BIGL: 307,
  FISL: 310,
  KIML: 320,
  BIOL: 330,
  INFL: 340,
  EKOL: 350,
  SOSL: 360,
  GEOL: 370,
  SEJL: 380,
  ANTL: 390,
};

function getSubjectRaporRank(s: Subject): number {
  const code = s.code.toUpperCase();
  if (RAPOR_CODE_ORDER[code] !== undefined) {
    return RAPOR_CODE_ORDER[code];
  }
  const n = s.name.toLowerCase();
  if (n.includes("agama")) return 15;
  if (n.includes("pancasila") || n.includes("ppkn")) return 20;
  if (n.includes("indonesia")) return 30;
  if (n.includes("matematika") && n.includes("lanjut")) return 305;
  if (n.includes("matematika")) return 40;
  if (n.includes("fisika")) return n.includes("lanjut") ? 310 : 210;
  if (n.includes("kimia")) return n.includes("lanjut") ? 320 : 220;
  if (n.includes("biologi")) return n.includes("lanjut") ? 330 : 230;
  if (n.includes("informatika")) return n.includes("lanjut") ? 340 : 80;
  if (n.includes("ekonomi")) return n.includes("lanjut") ? 350 : 250;
  if (n.includes("sosiologi")) return n.includes("lanjut") ? 360 : 260;
  if (n.includes("geografi")) return n.includes("lanjut") ? 370 : 270;
  if (n.includes("sejarah")) return n.includes("lanjut") ? 380 : 50;
  if (n.includes("inggris")) return 60;
  if (n.includes("jasmani") || n.includes("pjok")) return 70;
  if (n.includes("seni")) return 90;
  if (n.includes("prakarya") || n.includes("pkwu")) return 100;
  return 999;
}

export function sortSubjectsByRaporOrder(subjects: Subject[]): Subject[] {
  return [...subjects].sort((a, b) => {
    const rankDiff = getSubjectRaporRank(a) - getSubjectRaporRank(b);
    if (rankDiff !== 0) return rankDiff;
    return a.name.localeCompare(b.name, "id");
  });
}
