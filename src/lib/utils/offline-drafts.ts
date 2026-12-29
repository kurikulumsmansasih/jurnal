import type { AttendanceStatus, OutcomeStatus, QrStatus } from "@/types/database";

export interface OfflineAttendanceEntry {
  student_id: string;
  status: AttendanceStatus;
  note: string;
}

export interface OfflineJournalDraft {
  key: string; // e.g. `${date}_${scheduleId || 'adhoc'}_${teacherId}`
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
  next_meeting_note: string;
  obstacle_tags: string[];
  reflection_note: string;
  photo_urls: string[];
  attendance: OfflineAttendanceEntry[];
  qr_verified?: boolean;
  qr_status?: QrStatus;
  qr_override_reason?: string | null;
  is_outside_schedule?: boolean;
  outside_schedule_reason?: string | null;
  pending_sync: boolean;
  target_status: "draft" | "submitted";
  updated_at: string;
}

const DB_NAME = "jurnal-smansasih-offline";
const STORE_NAME = "drafts";
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB tidak tersedia"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineDraft(draft: OfflineJournalDraft): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(draft);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    if (typeof window !== "undefined") {
      localStorage.setItem(`jurnal_draft_${draft.key}`, JSON.stringify(draft));
    }
  }
}

export async function getOfflineDraft(
  key: string
): Promise<OfflineJournalDraft | null> {
  try {
    const db = await openDb();
    return await new Promise<OfflineJournalDraft | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as OfflineJournalDraft) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    if (typeof window !== "undefined") {
      const raw = localStorage.getItem(`jurnal_draft_${key}`);
      return raw ? (JSON.parse(raw) as OfflineJournalDraft) : null;
    }
    return null;
  }
}

export async function deleteOfflineDraft(key: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    if (typeof window !== "undefined") {
      localStorage.removeItem(`jurnal_draft_${key}`);
    }
  }
}

export async function listPendingSyncDrafts(): Promise<OfflineJournalDraft[]> {
  try {
    const db = await openDb();
    return await new Promise<OfflineJournalDraft[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const all = (req.result as OfflineJournalDraft[]) ?? [];
        resolve(all.filter((d) => d.pending_sync));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    if (typeof window === "undefined") return [];
    const results: OfflineJournalDraft[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const storageKey = window.localStorage.key(i);
      if (!storageKey || !storageKey.startsWith("jurnal_draft_")) continue;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as OfflineJournalDraft;
        if (parsed.pending_sync) results.push(parsed);
      } catch {
        // Abaikan entri localStorage yang korup
      }
    }
    return results;
  }
}
