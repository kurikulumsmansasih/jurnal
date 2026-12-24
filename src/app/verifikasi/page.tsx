import { CheckCircle2, ShieldCheck } from "lucide-react";
import { formatIndonesianMonth } from "@/lib/utils/date";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Verifikasi Keaslian Dokumen Jurnal",
};

export default async function VerifikasiPage({
  searchParams,
}: {
  searchParams: Promise<{
    ref?: string;
    guru?: string;
    periode?: string;
    jumlah?: string;
    kepsek?: string;
    nip_kepsek?: string;
    disahkan?: string;
    status?: string;
  }>;
}) {
  const params = await searchParams;
  const valid = Boolean(params.ref && params.periode);
  const isEndorsed = params.status === "sah";

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-zinc-950">
      <Card className="w-full max-w-md shadow-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <CardTitle>Verifikasi Dokumen JURNAL</CardTitle>
          <p className="text-xs text-slate-500">
            SMA Negeri 1 Sumberasih • Kabupaten Probolinggo
          </p>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {valid ? (
            <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {isEndorsed
                    ? "Dokumen Sah & Disahkan Kepala Sekolah"
                    : "Dokumen Terdaftar Resmi"}
                </span>
              </div>

              <div className="space-y-1.5 border-t border-emerald-200/70 pt-2 text-xs">
                <p>
                  <strong>Kode Verifikasi:</strong>{" "}
                  <span className="font-mono">{params.ref}</span>
                </p>
                {params.periode && (
                  <p>
                    <strong>Periode Laporan:</strong>{" "}
                    {formatIndonesianMonth(params.periode)}
                  </p>
                )}
                {params.guru && (
                  <p>
                    <strong>Cakupan / Pendidik:</strong> {params.guru}
                  </p>
                )}
                {params.jumlah && (
                  <p>
                    <strong>Total Sesi Tercatat:</strong> {params.jumlah} jurnal
                  </p>
                )}
                {params.kepsek && (
                  <div className="border-t border-emerald-200/70 pt-2">
                    <p>
                      <strong>Disahkan Oleh:</strong> {params.kepsek}
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      Kepala Sekolah • NIP. {params.nip_kepsek || "-"}
                    </p>
                    {params.disahkan && (
                      <p className="text-[11px] text-emerald-800">
                        Tanggal Pengesahan: {params.disahkan}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              Parameter verifikasi dokumen tidak lengkap. Pindai ulang QR Code
              pada halaman laporan PDF resmi.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
