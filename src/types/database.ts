export type UserRole =
  | "guru"
  | "guru_piket"
  | "waka_kurikulum"
  | "kepala_sekolah"
  | "admin";

export type SemesterType = "ganjil" | "genap";
export type CalendarType = "efektif" | "libur" | "ujian" | "kegiatan";
export type GenderType = "L" | "P";
export type OutcomeStatus = "tercapai" | "sebagian" | "perlu_penguatan";
export type JournalStatus = "draft" | "submitted" | "validated";
export type AttendanceStatus = "sakit" | "izin" | "alpa" | "dispensasi";
export type SubstitutionStatus = "pending" | "assigned" | "completed" | "cancelled";
export type QrStatus = "valid" | "mismatch" | "tanpa_qr";

export interface School {
  id: string;
  name: string;
  npsn: string;
  address: string;
  district: string;
  regency: string;
  province: string;
  headmaster_name: string;
  headmaster_nip: string;
  logo_url: string | null;
  letterhead_text: string | null;
  updated_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  nip_nuptk: string | null;
  email: string;
  role: UserRole;
  subject_ids?: string[];
  avatar_url: string | null;
  signature_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AcademicYear {
  id: string;
  name: string;
  semester: SemesterType;
  start_date: string;
  end_date: string;
  lock_day_of_month: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LessonHour {
  id: string;
  academic_year_id: string;
  slot_number: number;
  label: string;
  start_time: string;
  end_time: string;
  is_break: boolean;
}

export interface AcademicCalendar {
  id: string;
  academic_year_id: string;
  date: string;
  type: CalendarType;
  description: string;
}

export interface SchoolClass {
  id: string;
  academic_year_id: string;
  name: string;
  grade_level: string;
  homeroom_teacher_id: string | null;
  qr_token?: string | null;
  qr_updated_at?: string | null;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  group_name: string;
}

export interface Student {
  id: string;
  class_id: string;
  nis: string | null;
  nisn: string | null;
  full_name: string;
  gender: GenderType;
  is_active: boolean;
  created_at: string;
}

export interface Schedule {
  id: string;
  academic_year_id: string;
  teacher_id: string;
  subject_id: string;
  class_id: string;
  day_of_week: number;
  lesson_hour_start: number;
  lesson_hour_end: number;
  is_active: boolean;
  created_at: string;
}

export interface LearningObjective {
  id: string;
  academic_year_id: string;
  teacher_id: string;
  subject_id: string;
  grade_level: string;
  code: string;
  description: string;
  atp_order?: number;
  atp_title?: string;
  is_active: boolean;
  created_at: string;
}

export interface JournalSubstitution {
  id: string;
  schedule_id: string;
  date: string;
  absent_teacher_id: string;
  substitute_teacher_id: string | null;
  reason: string;
  task_instruction: string;
  status: SubstitutionStatus;
  recorded_by: string | null;
  created_at: string;
}

export interface Journal {
  id: string;
  schedule_id: string | null;
  substitution_id: string | null;
  academic_year_id: string;
  date: string;
  meeting_number: number;
  teacher_id: string;
  class_id: string;
  subject_id: string;
  tp_ids: string[];
  learning_principles: string[];
  learning_phases: string[];
  material_summary: string;
  activity_summary: string;
  outcome_status: OutcomeStatus;
  next_meeting_note: string | null;
  obstacle_tags: string[];
  reflection_note: string | null;
  photo_urls: string[];
  status: JournalStatus;
  is_locked: boolean;
  qr_verified?: boolean;
  qr_verified_at?: string | null;
  qr_status?: QrStatus;
  qr_override_reason?: string | null;
  is_outside_schedule?: boolean;
  outside_schedule_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export interface JournalAttendance {
  id: string;
  journal_id: string;
  student_id: string;
  status: AttendanceStatus;
  note: string | null;
}

export interface JournalFeedback {
  id: string;
  journal_id: string | null;
  teacher_id: string | null;
  period_month: string | null;
  author_id: string;
  note: string;
  is_validation: boolean;
  signature_url: string | null;
  created_at: string;
}

export interface PiketSchedule {
  id: string;
  academic_year_id: string;
  day_of_week: number;
  teacher_id: string;
  is_active: boolean;
  created_at: string;
}
