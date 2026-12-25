import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { formatEndOfMonthIndonesianDate } from "@/lib/utils/date";

const VerifyRequestSchema = z.object({
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/),
  teacherId: z.string().uuid().optional().nullable(),
  classId: z.string().uuid().optional().nullable(),
});

function buildRefCode(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return `JRN-${hash.toString(16).toUpperCase().padStart(8, "0")}`;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = VerifyRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parameter laporan tidak valid." },
        { status: 400 }
      );
    }

    const { periodMonth, teacherId, classId } = parsed.data;
    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role, is_active, full_name")
      .eq("id", user.id)
      .single();

    if (!callerProfile || !callerProfile.is_active) {
      return NextResponse.json({ error: "Akun tidak aktif" }, { status: 403 });
    }

    const isLeadership =
      callerProfile.role === "kepala_sekolah" ||
      callerProfile.role === "waka_kurikulum" ||
      callerProfile.role === "admin";

    // Guru biasa hanya boleh mendaftarkan verifikasi untuk dirinya sendiri
    const effectiveTeacherId = isLeadership ? teacherId || null : user.id;

    const [yearStr, monthStr] = periodMonth.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const startDate = `${periodMonth}-01`;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const endDate = `${periodMonth}-${String(lastDay).padStart(2, "0")}`;

    let journalsQuery = supabase
      .from("journals")
      .select("id, status")
      .gte("date", startDate)
      .lte("date", endDate);

    if (effectiveTeacherId) {
      journalsQuery = journalsQuery.eq("teacher_id", effectiveTeacherId);
    }
    if (classId) {
      journalsQuery = journalsQuery.eq("class_id", classId);
    }

    const [
      { data: matchedJournals },
      { data: school },
      { data: teacherProfile },
      { data: headmasterProfile },
    ] = await Promise.all([
      journalsQuery,
      supabase
        .from("schools")
        .select("headmaster_name, headmaster_nip")
        .limit(1)
        .maybeSingle(),
      effectiveTeacherId
        ? supabase
            .from("profiles")
            .select("full_name")
            .eq("id", effectiveTeacherId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("profiles")
        .select("full_name, nip_nuptk")
        .eq("role", "kepala_sekolah")
        .eq("is_active", true)
        .limit(1)
        .maybeSingle(),
    ]);

    const journalCount = matchedJournals?.length ?? 0;
    const isEndorsed = (matchedJournals ?? []).some(
      (j) => j.status === "validated"
    );
    const scopeLabel = teacherProfile?.full_name ?? "Seluruh Guru";
    const headmasterName =
      school?.headmaster_name || headmasterProfile?.full_name || "Kepala Sekolah";
    const headmasterNip =
      school?.headmaster_nip || headmasterProfile?.nip_nuptk || "-";
    const endorsedDateLabel = formatEndOfMonthIndonesianDate(periodMonth);

    const refCode = buildRefCode(
      `${periodMonth}-${effectiveTeacherId ?? "all"}-${classId ?? "all"}-${journalCount}`
    );

    const { error: upsertError } = await supabase
      .from("report_verifications")
      .upsert(
        {
          ref_code: refCode,
          period_month: periodMonth,
          scope_label: scopeLabel,
          teacher_id: effectiveTeacherId,
          class_id: classId ?? null,
          journal_count: journalCount,
          is_endorsed: isEndorsed,
          headmaster_name: headmasterName,
          headmaster_nip: headmasterNip,
          endorsed_date_label: endorsedDateLabel,
          created_by: user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "ref_code" }
      );

    if (upsertError) {
      // Jika migrasi 008 belum dijalankan di Supabase, jangan blokir cetak laporan
      return NextResponse.json({
        refCode,
        saved: false,
        warning: upsertError.message,
      });
    }

    return NextResponse.json({
      refCode,
      saved: true,
      journalCount,
      isEndorsed,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mendaftarkan kode verifikasi.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
