"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { CloudOff, RefreshCw, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  deleteOfflineDraft,
  listPendingSyncDrafts,
  type OfflineJournalDraft,
} from "@/lib/utils/offline-drafts";
import { useToast } from "@/components/ui/toast";

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function OfflineSyncBanner() {
  const { toast } = useToast();
  const online = useSyncExternalStore(
    subscribeOnlineStatus,
    () => navigator.onLine,
    () => true
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const syncPending = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const pending = await listPendingSyncDrafts();
    setPendingCount(pending.length);
    if (pending.length === 0) return;

    setSyncing(true);
    const supabase = createClient();
    let synced = 0;

    for (const draft of pending) {
      try {
        const ok = await pushDraftToSupabase(supabase, draft);
        if (ok) {
          await deleteOfflineDraft(draft.key);
          synced++;
        }
      } catch {
        // Biarkan tetap di antrean untuk dicoba lagi
      }
    }

    const remaining = await listPendingSyncDrafts();
    setPendingCount(remaining.length);
    setSyncing(false);

    if (synced > 0) {
      toast({
        type: "success",
        title: `${synced} jurnal tersinkronisasi`,
        description: "Draft offline berhasil dikirim ke server.",
      });
    }
  }, [toast]);

  useEffect(() => {
    listPendingSyncDrafts().then((list) => setPendingCount(list.length));
    const handleOnline = () => {
      syncPending();
    };
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, [syncPending]);

  if (online && pendingCount === 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-xs ${
        !online
          ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
          : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
      }`}
    >
      <div className="flex items-center gap-2">
        {!online ? (
          <CloudOff className="h-4 w-4 shrink-0 text-amber-600" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
        )}
        <span>
          {!online
            ? "Mode Offline: isian jurnal disimpan otomatis di perangkat Anda."
            : `${pendingCount} jurnal offline siap disinkronkan ke server.`}
        </span>
      </div>
      {online && pendingCount > 0 && (
        <button
          type="button"
          onClick={syncPending}
          disabled={syncing}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          <span>{syncing ? "Menyinkronkan..." : "Sinkronkan Sekarang"}</span>
        </button>
      )}
    </div>
  );
}

async function pushDraftToSupabase(
  supabase: ReturnType<typeof createClient>,
  draft: OfflineJournalDraft
): Promise<boolean> {
  const qrPayload = {
    qr_verified: draft.qr_verified ?? false,
    qr_status: draft.qr_status ?? "tanpa_qr",
    qr_override_reason: draft.qr_override_reason ?? null,
    is_outside_schedule: draft.is_outside_schedule ?? false,
    outside_schedule_reason: draft.is_outside_schedule
      ? (draft.outside_schedule_reason ?? null)
      : null,
  };

  // Gunakan RPC transaksi atomik bila migrasi 008/010 sudah diterapkan
  const { data: rpcJournalId, error: rpcError } = await supabase.rpc(
    "upsert_journal_with_attendance",
    {
      p_schedule_id: draft.schedule_id,
      p_substitution_id: draft.substitution_id,
      p_academic_year_id: draft.academic_year_id,
      p_date: draft.date,
      p_meeting_number: draft.meeting_number,
      p_teacher_id: draft.teacher_id,
      p_class_id: draft.class_id,
      p_subject_id: draft.subject_id,
      p_tp_ids: draft.tp_ids,
      p_learning_principles: draft.learning_principles,
      p_learning_phases: draft.learning_phases,
      p_material_summary: draft.material_summary,
      p_activity_summary: draft.activity_summary,
      p_outcome_status: draft.outcome_status,
      p_next_meeting_note: draft.next_meeting_note,
      p_obstacle_tags: draft.obstacle_tags,
      p_reflection_note: draft.reflection_note,
      p_photo_urls: draft.photo_urls,
      p_status: draft.target_status,
      p_attendance: draft.attendance.map((a) => ({
        student_id: a.student_id,
        status: a.status,
        note: a.note,
      })),
      p_qr_verified: qrPayload.qr_verified,
      p_qr_status: qrPayload.qr_status,
      p_qr_override_reason: qrPayload.qr_override_reason,
      p_is_outside_schedule: qrPayload.is_outside_schedule,
      p_outside_schedule_reason: qrPayload.outside_schedule_reason,
    }
  );

  if (!rpcError) {
    if (draft.substitution_id && draft.target_status === "submitted") {
      await supabase
        .from("journal_substitutions")
        .update({ status: "completed" })
        .eq("id", draft.substitution_id);
    }
    return Boolean(rpcJournalId ?? true);
  }

  // Fallback jika fungsi RPC versi baru belum tersedia di database
  const rpcMissing =
    rpcError.code === "PGRST202" ||
    rpcError.message.toLowerCase().includes("upsert_journal_with_attendance");
  if (!rpcMissing) return false;

  const existingQuery = supabase
    .from("journals")
    .select("id")
    .eq("date", draft.date)
    .eq("teacher_id", draft.teacher_id);

  if (draft.schedule_id) {
    existingQuery.eq("schedule_id", draft.schedule_id);
  } else {
    existingQuery
      .is("schedule_id", null)
      .eq("class_id", draft.class_id)
      .eq("subject_id", draft.subject_id);
  }

  const { data: existing, error: lookupError } =
    await existingQuery.maybeSingle();
  if (lookupError) return false;

  const payload = {
    schedule_id: draft.schedule_id,
    substitution_id: draft.substitution_id,
    academic_year_id: draft.academic_year_id,
    date: draft.date,
    meeting_number: draft.meeting_number,
    teacher_id: draft.teacher_id,
    class_id: draft.class_id,
    subject_id: draft.subject_id,
    tp_ids: draft.tp_ids,
    learning_principles: draft.learning_principles,
    learning_phases: draft.learning_phases,
    material_summary: draft.material_summary,
    activity_summary: draft.activity_summary,
    outcome_status: draft.outcome_status,
    next_meeting_note: draft.next_meeting_note,
    obstacle_tags: draft.obstacle_tags,
    reflection_note: draft.reflection_note,
    photo_urls: draft.photo_urls,
    status: draft.target_status,
    ...qrPayload,
  };

  let journalId = existing?.id as string | undefined;

  if (journalId) {
    const { error } = await supabase
      .from("journals")
      .update(payload)
      .eq("id", journalId);
    if (error) return false;
  } else {
    const { data: inserted, error } = await supabase
      .from("journals")
      .insert(payload)
      .select("id")
      .single();
    if (error || !inserted) return false;
    journalId = inserted.id;
  }

  // Sparse attendance sync
  const { error: deleteErr } = await supabase
    .from("journal_attendance")
    .delete()
    .eq("journal_id", journalId);
  if (deleteErr) return false;

  if (draft.attendance.length > 0) {
    const { error: insertErr } = await supabase
      .from("journal_attendance")
      .insert(
        draft.attendance.map((a) => ({
          journal_id: journalId,
          student_id: a.student_id,
          status: a.status,
          note: a.note,
        }))
      );
    if (insertErr) return false;
  }

  if (draft.substitution_id && draft.target_status === "submitted") {
    await supabase
      .from("journal_substitutions")
      .update({ status: "completed" })
      .eq("id", draft.substitution_id);
  }
  return true;
}
