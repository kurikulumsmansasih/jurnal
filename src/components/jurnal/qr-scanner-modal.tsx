"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  QrCode,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { QrStatus } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

export interface QrScanResult {
  qr_verified: boolean;
  qr_status: QrStatus;
  qr_override_reason: string | null;
  matched_class_id?: string;
  matched_class_name?: string;
}

interface QrScannerModalProps {
  expectedClassId: string | null;
  expectedClassName: string | null;
  onComplete: (result: QrScanResult) => void;
  onCancel: () => void;
}

export function QrScannerModal({
  expectedClassId,
  expectedClassName,
  onComplete,
  onCancel,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const scanningLockRef = useRef(false);

  const [cameraState, setCameraState] = useState<
    "starting" | "active" | "denied" | "error"
  >("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);

  const [mismatchClass, setMismatchClass] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const [showOverrideForm, setShowOverrideForm] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [overrideError, setOverrideError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const verifyToken = useCallback(
    async (rawToken: string) => {
      const token = rawToken.trim();
      if (!token) return;

      scanningLockRef.current = true;
      setValidating(true);
      setStatusMessage("Memverifikasi QR Code kelas...");
      setMismatchClass(null);

      try {
        const supabase = createClient();
        const { data: cls, error } = await supabase
          .from("classes")
          .select("id, name, qr_token")
          .eq("qr_token", token)
          .maybeSingle();

        if (error) {
          setStatusMessage(
            "Gagal memverifikasi QR ke server. Periksa koneksi internet atau gunakan opsi darurat."
          );
          scanningLockRef.current = false;
          return;
        }

        if (!cls) {
          setStatusMessage(
            "QR Code tidak dikenali atau sudah di-reset oleh Admin. Pastikan Anda memindai stiker QR kelas terbaru."
          );
          setTimeout(() => {
            scanningLockRef.current = false;
          }, 1500);
          return;
        }

        if (!expectedClassId || cls.id === expectedClassId) {
          stopCamera();
          onComplete({
            qr_verified: true,
            qr_status: "valid",
            qr_override_reason: null,
            matched_class_id: cls.id,
            matched_class_name: cls.name,
          });
          return;
        }

        // Valid token, tetapi berbeda kelas dari yang dipilih/dijadwalkan
        stopCamera();
        setMismatchClass({ id: cls.id, name: cls.name });
        setStatusMessage(null);
      } catch {
        setStatusMessage(
          "Terjadi gangguan saat memeriksa QR Code. Coba lagi."
        );
        scanningLockRef.current = false;
      } finally {
        setValidating(false);
      }
    },
    [expectedClassId, onComplete, stopCamera]
  );

  const scanFrame = useCallback(() => {
    const tick = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || !streamRef.current) return;

      if (
        video.readyState === video.HAVE_ENOUGH_DATA &&
        !scanningLockRef.current
      ) {
        const width = video.videoWidth;
        const height = video.videoHeight;
        if (width > 0 && height > 0) {
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, width, height);
            const imageData = ctx.getImageData(0, 0, width, height);
            const code = jsQR(
              imageData.data,
              imageData.width,
              imageData.height,
              {
                inversionAttempts: "dontInvert",
              }
            );
            if (code?.data) {
              void verifyToken(code.data);
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
  }, [verifyToken]);

  const startCamera = useCallback(async () => {
    stopCamera();
    scanningLockRef.current = false;
    setMismatchClass(null);
    setStatusMessage(null);
    setCameraError(null);
    setCameraState("starting");

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraState("error");
      setCameraError(
        "Perangkat atau browser ini tidak mendukung akses kamera langsung. Pastikan halaman dibuka lewat HTTPS atau PWA mandiri."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraState("active");
      scanFrame();
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setCameraState("denied");
        setCameraError(
          "Izin kamera ditolak. Aktifkan izin Kamera di pengaturan browser/HP untuk situs ini, lalu tekan Coba Lagi."
        );
      } else {
        setCameraState("error");
        setCameraError(
          "Kamera tidak dapat diakses. Pastikan tidak sedang dipakai aplikasi lain, atau gunakan opsi darurat di bawah."
        );
      }
    }
  }, [scanFrame, stopCamera]);

  useEffect(() => {
    if (showOverrideForm || mismatchClass) {
      return () => {
        stopCamera();
      };
    }
    const timer = window.setTimeout(() => {
      void startCamera();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      stopCamera();
    };
  }, [showOverrideForm, mismatchClass, startCamera, stopCamera]);

  const handleOverrideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = overrideReason.trim();
    if (trimmed.length < 5) {
      setOverrideError(
        "Mohon isi alasan singkat minimal 5 karakter (mis. kamera HP bermasalah / stiker QR rusak)."
      );
      return;
    }
    stopCamera();
    onComplete({
      qr_verified: false,
      qr_status: "tanpa_qr",
      qr_override_reason: trimmed,
    });
  };

  return (
    <div className="mx-auto w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eff6fc] text-[#297bbf] dark:bg-[#297bbf]/20 dark:text-[#60a5fa]">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              Validasi QR Code Kelas
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              {expectedClassName
                ? `Pindai QR yang tertempel di kelas ${expectedClassName}`
                : "Pindai QR kelas untuk memilih rombel secara otomatis"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onCancel();
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800"
          aria-label="Kembali"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Mode: Mismatch Class Warning */}
      {mismatchClass ? (
        <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs dark:border-amber-800 dark:bg-amber-950/40">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                QR Code Berbeda Kelas
              </p>
              <p className="text-amber-800 dark:text-amber-300">
                Anda memindai QR milik kelas{" "}
                <strong>{mismatchClass.name}</strong>, sedangkan sesi yang
                dibuka adalah{" "}
                <strong>{expectedClassName || "kelas lain"}</strong>.
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 pt-1">
            <Button
              type="button"
              onClick={() =>
                onComplete({
                  qr_verified: true,
                  qr_status: "valid",
                  qr_override_reason: null,
                  matched_class_id: mismatchClass.id,
                  matched_class_name: mismatchClass.name,
                })
              }
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Pindah ke Kelas {mismatchClass.name}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                onComplete({
                  qr_verified: false,
                  qr_status: "mismatch",
                  qr_override_reason: `QR yang dipindai milik kelas ${mismatchClass.name}`,
                })
              }
              className="border-amber-400 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-200"
            >
              <span>Tetap Lanjutkan (Tandai QR Tidak Sesuai)</span>
            </Button>
            <button
              type="button"
              onClick={() => void startCamera()}
              className="pt-1 text-center text-[11px] font-medium text-slate-600 underline hover:text-slate-900 dark:text-zinc-400"
            >
              Pindai ulang QR Code lain
            </button>
          </div>
        </div>
      ) : showOverrideForm ? (
        /* Mode: Emergency Override Form */
        <form onSubmit={handleOverrideSubmit} className="space-y-3">
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>
              Jurnal tetap dapat disimpan dan akan ditandai{" "}
              <strong>Tanpa QR</strong> untuk verifikasi pimpinan.
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Alasan Tanpa QR (Wajib) *
            </label>
            <Textarea
              rows={3}
              value={overrideReason}
              onChange={(e) => {
                setOverrideReason(e.target.value);
                setOverrideError(null);
              }}
              placeholder="Contoh: Kamera HP bermasalah / stiker QR di kelas rusak"
              className="min-h-[84px] text-xs"
            />
            {overrideError && (
              <p className="text-[11px] font-medium text-rose-600">
                {overrideError}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" className="flex-1">
              Lanjutkan Isi Jurnal
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowOverrideForm(false);
                setOverrideError(null);
              }}
            >
              Kembali ke Kamera
            </Button>
          </div>
        </form>
      ) : (
        /* Mode: Live Camera Scanner */
        <div className="space-y-3">
          <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-zinc-700">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`h-full w-full object-cover ${
                cameraState === "active" ? "opacity-100" : "opacity-0"
              }`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Frame Overlay */}
            {cameraState === "active" && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-52 w-52 rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
              </div>
            )}

            {cameraState === "starting" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-xs text-white/80">
                <Camera className="h-7 w-7 animate-pulse" />
                <span>Mengaktifkan kamera belakang...</span>
              </div>
            )}

            {(cameraState === "denied" || cameraState === "error") && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-5 text-center text-xs text-white">
                <CameraOff className="h-8 w-8 text-amber-400" />
                <p className="leading-relaxed text-white/90">{cameraError}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void startCamera()}
                  className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Coba Lagi</span>
                </Button>
              </div>
            )}
          </div>

          {statusMessage && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center text-xs text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
              {validating ? "Memverifikasi..." : statusMessage}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setShowOverrideForm(true);
              }}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Isi Tanpa QR (Alasan Wajib)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
