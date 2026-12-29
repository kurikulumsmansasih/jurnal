"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Printer, RefreshCw, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { SchoolClass } from "@/types/database";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function generateQrToken(): string {
  const randomPart =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
          .toUpperCase()
          .slice(0, 12);
  return `JRN-${randomPart}`;
}

export function ClassQrModal({
  schoolClass,
  schoolName,
  schoolLogoUrl,
  onClose,
  onTokenUpdated,
}: {
  schoolClass: SchoolClass;
  schoolName: string;
  schoolLogoUrl: string | null;
  onClose: () => void;
  onTokenUpdated: (classId: string, token: string, updatedAt: string) => void;
}) {
  const { toast } = useToast();
  const [token, setToken] = useState(schoolClass.qr_token ?? "");
  const [updatedAt, setUpdatedAt] = useState(
    schoolClass.qr_updated_at ?? null
  );
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) {
      Promise.resolve().then(() => {
        if (active) setDataUrl(null);
      });
      return () => {
        active = false;
      };
    }
    QRCode.toDataURL(token, {
      width: 480,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleGenerateOrReset = async () => {
    setResetting(true);
    try {
      const nextToken = generateQrToken();
      const nowIso = new Date().toISOString();
      const supabase = createClient();
      const { error } = await supabase
        .from("classes")
        .update({
          qr_token: nextToken,
          qr_updated_at: nowIso,
        })
        .eq("id", schoolClass.id);

      if (error) throw error;

      setToken(nextToken);
      setUpdatedAt(nowIso);
      onTokenUpdated(schoolClass.id, nextToken, nowIso);
      toast({
        type: "success",
        title: "Token QR berhasil diperbarui",
        description: `Token lama untuk kelas ${schoolClass.name} sudah tidak berlaku.`,
      });
    } catch {
      toast({
        type: "error",
        title: "Gagal memperbarui token QR",
        description:
          "Pastikan migrasi SQL add_class_qr_validation.sql sudah dijalankan di Supabase.",
      });
    } finally {
      setResetting(false);
    }
  };

  const handlePrint = () => {
    if (typeof window === "undefined" || !dataUrl) return;
    const printWin = window.open("", "_blank", "width=700,height=900");
    if (!printWin) {
      toast({
        type: "error",
        title: "Popup cetak diblokir",
        description: "Izinkan popup di browser untuk mencetak kartu QR kelas.",
      });
      return;
    }
    const safeClassName = escapeHtml(schoolClass.name);
    const safeSchoolName = escapeHtml(schoolName);
    const safeLogoSrc = escapeHtml(
      schoolLogoUrl || `${window.location.origin}/icons/logo_jurnal.webp`
    );
    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>QR Kelas ${safeClassName}</title>
  <style>
    @page { size: A5 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      margin: 0;
      padding: 0;
      color: #0f172a;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
    }
    .card {
      width: 100%;
      max-width: 126mm;
      border: 2px solid #0f172a;
      border-radius: 16px;
      padding: 20px;
      text-align: center;
    }
    .logo {
      width: 56px;
      height: 56px;
      object-fit: contain;
      margin: 0 auto 8px;
    }
    .school {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin: 0;
    }
    .subtitle {
      font-size: 11px;
      color: #475569;
      margin: 2px 0 14px;
    }
    .class-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #475569;
      margin: 0;
    }
    .class-name {
      font-size: 34px;
      font-weight: 800;
      margin: 2px 0 14px;
      color: #1a4f7d;
    }
    .qr {
      width: 220px;
      height: 220px;
      margin: 0 auto 14px;
      display: block;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 8px;
    }
    .instructions {
      font-size: 12px;
      line-height: 1.5;
      color: #334155;
      margin: 0 auto 10px;
      max-width: 280px;
    }
    .footer {
      font-size: 10px;
      color: #64748b;
      border-top: 1px dashed #cbd5e1;
      padding-top: 8px;
      margin-top: 10px;
    }
    @media print {
      body { min-height: auto; }
    }
  </style>
</head>
<body>
  <div class="card">
    <img class="logo" src="${safeLogoSrc}" alt="Logo" />
    <p class="school">${safeSchoolName}</p>
    <p class="subtitle">Validasi Kehadiran &amp; Jurnal Mengajar</p>
    <p class="class-label">QR Code Ruang Kelas</p>
    <p class="class-name">${safeClassName}</p>
    <img class="qr" src="${dataUrl}" alt="QR ${safeClassName}" />
    <p class="instructions">
      Buka aplikasi <strong>JURNAL</strong>, tekan <strong>Isi Jurnal</strong>,
      lalu arahkan kamera ke QR Code ini untuk memvalidasi kelas.
    </p>
    <div class="footer">
      jurnal.smansasihsmart.online • Tempel di area yang mudah dipindai
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100">
              QR Code Kelas {schoolClass.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {updatedAt
                ? `Diperbarui: ${new Date(updatedAt).toLocaleString("id-ID")}`
                : "Token QR belum dibuat"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-4 flex flex-col items-center rounded-xl border border-slate-200 bg-white p-4 text-center">
          <img
            src={schoolLogoUrl || "/icons/logo_jurnal.webp"}
            alt="Logo Sekolah"
            className="mb-1.5 h-10 w-10 object-contain"
          />
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-800">
            {schoolName}
          </p>
          <p className="mb-3 text-xl font-extrabold text-[#1a4f7d]">
            {schoolClass.name}
          </p>

          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR Code Kelas ${schoolClass.name}`}
              className="h-48 w-48 rounded-lg border border-slate-200 p-1.5"
            />
          ) : (
            <div className="flex h-48 w-48 items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-400">
              {token ? "Menyiapkan QR..." : "Belum ada token QR"}
            </div>
          )}

          <p className="mt-2.5 text-[11px] text-slate-600">
            Pindai QR ini saat menekan <strong>Isi Jurnal</strong> di kelas{" "}
            <strong>{schoolClass.name}</strong>.
          </p>
          {token && (
            <p className="mt-1 font-mono text-[10px] text-slate-400">{token}</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            disabled={!dataUrl}
            onClick={handlePrint}
            className="w-full"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak QR (A5 / A4)</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={resetting}
            onClick={handleGenerateOrReset}
            className="w-full border-amber-300 text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
          >
            <RefreshCw
              className={`h-4 w-4 ${resetting ? "animate-spin" : ""}`}
            />
            <span>
              {resetting
                ? "Memperbarui..."
                : token
                  ? "Reset Token QR"
                  : "Buat Token QR"}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
