import { AlertTriangle, CheckCircle2, ShieldCheck, ShieldX } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatIndonesianMonth } from "@/lib/utils/date";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Verifikasi Keaslian Dokumen Jurnal",
};

interface VerificationRecord {
  ref_code: string;
  period_month: string;
  scope_label: string;
  journal_count: number;
  is_endorsed: boolean;
  headmaster_name: string | null;
  headmaster_nip: string | null;
  endorsed_date_label: string | null;
  updated_at: string;
}

export default async function VerifikasiPage({
  searchParams,
}: {
  searchParams: Promise<{
    ref?: string;
    periode?: string;
  }>;
}) {
  const params = await searchParams;
  const refCode = params.ref?.trim();

  let record: VerificationRecord | null = null;
  let dbUnavailable = false;

  if (refCode) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("report_verifications")
        .select(
          "ref_code, period_month, scope_label, journal_count, is_endorsed, headmaster_name, headmaster_nip, endorsed_date_label, updated_at"
        )
        .eq("ref_code", refCode)
        .maybeSingle();

      if (error) {
        dbUnavailable = true;
      } else {
        record = (data as VerificationRecord | null) ?? null;
      }
    } catch {
      dbUnavailable = true;
    }
  }

  const isFound = Boolean(record);
  const isEndorsed = Boolean(record?.is_endorsed);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-zinc-950">
      <Card className="w-full max-w-md shadow-md">
        <CardHeader className="text-center">
          <div
            className={`mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full ${
              isFound
                ? "bg-emerald-100 text-emerald-700"
                : dbUnavailable
                  ? "bg-amber-100 text-amber-700"
                  : "bg-red-100 text-red-700"
            }`}
          >
            {isFound ? (
              <ShieldCheck className="h-6 w-6" />
            ) : dbUnavailable ? (
              <AlertTriangle className="h-6 w-6" />
            ) : (
              <ShieldX className="h-6 w-6" />
            )}
          </div>
          <CardTitle>Verifikasi Dokumen JURNAL</CardTitle>
          <p className="text-xs text-slate-500">
            SMA Negeri 1 Sumberasih • Kabupaten Probolinggo
          </p>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {!refCode ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              Parameter verifikasi dokumen tidak lengkap. Pindai ulang QR Code
              pada halaman laporan PDF resmi.
            </p>
          ) : dbUnavailable ? (
            <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <p className="font-semibold">
                Layanan verifikasi database belum aktif.
              </p>
              <p>
                Pastikan migrasi{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                  008_report_verifications_and_upsert_rpc.sql
                </code>{" "}
                sudah dijalankan di Supabase.
              </p>
              <p className="pt-1">
                <strong>Kode yang dipindai:</strong>{" "}
                <span className="font-mono">{refCode}</span>
              </p>
            </div>
          ) : record ? (
            <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {isEndorsed
                    ? "Dokumen Sah & Disahkan Kepala Sekolah"
                    : "Dokumen Terdaftar Resmi di Database"}
                </span>
              </div>

              <div className="space-y-1.5 border-t border-emerald-200/70 pt-2 text-xs">
                <p>
                  <strong>Kode Verifikasi:</strong>{" "}
                  <span className="font-mono">{record.ref_code}</span>
                </p>
                <p>
                  <strong>Periode Laporan:</strong>{" "}
                  {formatIndonesianMonth(record.period_month)}
                </p>
                <p>
                  <strong>Cakupan / Pendidik:</strong> {record.scope_label}
                </p>
                <p>
                  <strong>Total Sesi Tercatat:</strong> {record.journal_count}{" "}
                  jurnal
                </p>
                {record.headmaster_name && (
                  <div className="border-t border-emerald-200/70 pt-2">
                    <p>
                      <strong>Disahkan Oleh:</strong> {record.headmaster_name}
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      Kepala Sekolah • NIP. {record.headmaster_nip || "-"}
                    </p>
                    {record.endorsed_date_label && (
                      <p className="text-[11px] text-emerald-800">
                        Tanggal Pengesahan: {record.endorsed_date_label}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
              <p className="font-semibold">
                Dokumen tidak ditemukan di database resmi.
              </p>
              <p>
                Kode <span className="font-mono font-semibold">{refCode}</span>{" "}
                tidak terdaftar atau belum disinkronkan dari halaman Laporan.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
