"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eraser, PenTool, Save, Upload, CheckCircle2, Trash2, Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";
import { ROLE_LABELS } from "@/lib/constants/curriculum";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

export function ProfileForm({ initialProfile }: { initialProfile: Profile }) {
  const router = useRouter();
  const { toast } = useToast();
  const [fullName, setFullName] = useState(initialProfile.full_name);
  const [nipNuptk, setNipNuptk] = useState(initialProfile.nip_nuptk ?? "");
  const [signatureUrl, setSignatureUrl] = useState<string | null>(
    initialProfile.signature_url
  );
  const [saving, setSaving] = useState(false);
  const [uploadingSig, setUploadingSig] = useState(false);
  const [deletingSig, setDeletingSig] = useState(false);
  const editSectionRef = useRef<HTMLDivElement | null>(null);

  // Canvas tanda tangan langsung
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          nip_nuptk: nipNuptk.trim() || null,
        })
        .eq("id", initialProfile.id);

      if (error) throw error;
      toast({
        type: "success",
        title: "Profil diperbarui",
        description: "Data diri Anda telah disimpan.",
      });
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal menyimpan profil",
        description: "Periksa koneksi atau coba beberapa saat lagi.",
      });
    } finally {
      setSaving(false);
    }
  };

  const uploadSignatureBlob = async (blob: Blob) => {
    setUploadingSig(true);
    try {
      const supabase = createClient();
      const uniqueId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const path = `${initialProfile.id}/signature-${uniqueId}.png`;
      const { error: uploadError } = await supabase.storage
        .from("signatures")
        .upload(path, blob, {
          contentType: "image/png",
          cacheControl: "31536000",
          upsert: true,
        });
      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("signatures").getPublicUrl(path);

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ signature_url: publicUrl })
        .eq("id", initialProfile.id);

      if (updateError) throw updateError;
      setSignatureUrl(publicUrl);
      toast({
        type: "success",
        title: "Tanda tangan tersimpan",
        description: "Spesimen PNG siap digunakan pada cetak laporan PDF.",
      });
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal mengunggah tanda tangan",
        description: "Pastikan bucket 'signatures' sudah tersedia di Supabase.",
      });
    } finally {
      setUploadingSig(false);
    }
  };

  const handleDeleteSignature = async () => {
    if (!signatureUrl) return;
    setDeletingSig(true);
    try {
      const supabase = createClient();
      const marker = "/storage/v1/object/public/signatures/";
      const idx = signatureUrl.indexOf(marker);
      if (idx !== -1) {
        const storagePath = decodeURIComponent(
          signatureUrl.slice(idx + marker.length).split("?")[0]
        );
        if (storagePath) {
          await supabase.storage.from("signatures").remove([storagePath]);
        }
      }

      const { error } = await supabase
        .from("profiles")
        .update({ signature_url: null })
        .eq("id", initialProfile.id);

      if (error) throw error;
      setSignatureUrl(null);
      clearCanvas();
      toast({
        type: "success",
        title: "Spesimen tanda tangan dihapus",
        description: "Anda dapat menggambar ulang atau mengunggah file PNG baru.",
      });
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Gagal menghapus tanda tangan",
        description: "Periksa koneksi atau coba beberapa saat lagi.",
      });
    } finally {
      setDeletingSig(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "image/png") {
      toast({
        type: "error",
        title: "Format harus PNG",
        description: "Gunakan gambar PNG transparan agar rapi di laporan PDF.",
      });
      return;
    }
    await uploadSignatureBlob(file);
  };

  const getPointerPos = (
    e: React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pos = getPointerPos(e, canvas);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pos = getPointerPos(e, canvas);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const endDraw = () => setIsDrawing(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const saveCanvasSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawn) return;
    canvas.toBlob(async (blob) => {
      if (blob) await uploadSignatureBlob(blob);
    }, "image/png");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Informasi Akun</CardTitle>
              <CardDescription>
                Nama dan NIP akan tampil di jurnal dan laporan PDF.
              </CardDescription>
            </div>
            <Badge>{ROLE_LABELS[initialProfile.role]}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                Nama Lengkap & Gelar
              </label>
              <Input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Budi Santoso, S.Pd."
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                NIP / NUPTK
              </label>
              <Input
                value={nipNuptk}
                onChange={(e) => setNipNuptk(e.target.value)}
                placeholder="198501012010011001"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                Email Terdaftar
              </label>
              <Input value={initialProfile.email} disabled />
            </div>

            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Spesimen Tanda Tangan Digital</CardTitle>
          <CardDescription>
            Unggah file PNG transparan atau gambar langsung pada kanvas di bawah.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {signatureUrl && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-800 dark:bg-emerald-950/30">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Tanda tangan aktif saat ini</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={deletingSig || uploadingSig}
                    onClick={() =>
                      editSectionRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      })
                    }
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit / Ganti</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={deletingSig || uploadingSig}
                    onClick={handleDeleteSignature}
                    className="border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{deletingSig ? "Menghapus..." : "Hapus"}</span>
                  </Button>
                </div>
              </div>
              <div className="flex h-24 items-center justify-center rounded-lg bg-white p-2">
                <img
                  src={signatureUrl}
                  alt="Spesimen tanda tangan"
                  loading="lazy"
                  decoding="async"
                  className="max-h-20 object-contain"
                />
              </div>
            </div>
          )}

          <div ref={editSectionRef}>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Gambar Langsung (Transparan PNG)
            </label>
            <canvas
              ref={canvasRef}
              width={480}
              height={160}
              onPointerDown={startDraw}
              onPointerMove={moveDraw}
              onPointerUp={endDraw}
              onPointerLeave={endDraw}
              className="w-full touch-none rounded-xl border border-dashed border-slate-300 bg-white dark:border-zinc-700"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearCanvas}
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Bersihkan</span>
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!hasDrawn || uploadingSig}
                onClick={saveCanvasSignature}
              >
                <PenTool className="h-3.5 w-3.5" />
                <span>{uploadingSig ? "Mengunggah..." : "Simpan dari Kanvas"}</span>
              </Button>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3 dark:border-zinc-800">
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Atau Unggah File PNG Transparan
            </label>
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800">
              <Upload className="h-4 w-4" />
              <span>Pilih File PNG</span>
              <input
                type="file"
                accept="image/png"
                className="hidden"
                onChange={handleFileChange}
                disabled={uploadingSig}
              />
            </label>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
