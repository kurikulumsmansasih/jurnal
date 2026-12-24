export interface CompressedImageResult {
  blob: Blob;
  previewUrl: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
  hasLocation: boolean;
}

export interface WatermarkOptions {
  /** Teks konteks opsional, misalnya "X-1 • Geografi" */
  contextLabel?: string;
  /** Jika true, mencoba mengambil koordinat GPS jika fitur lokasi HP aktif */
  includeLocation?: boolean;
  /** Paksa tampilkan watermark waktu (default: true jika options dikirim) */
  enabled?: boolean;
}

const MAX_DIMENSION = 960;
const TARGET_MAX_BYTES = 120 * 1024; // 120 KB agar hemat kuota storage & memori

function formatWibTimestamp(date: Date = new Date()): string {
  const datePart = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
  const timePart = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${datePart} • ${timePart.replace(":", ".")} WIB`;
}

function getOptionalLocation(): Promise<string | null> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const fallbackTimer = setTimeout(() => resolve(null), 4500);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(fallbackTimer);
        const lat = pos.coords.latitude.toFixed(5);
        const lon = pos.coords.longitude.toFixed(5);
        resolve(`Lokasi: ${lat}, ${lon}`);
      },
      () => {
        clearTimeout(fallbackTimer);
        resolve(null);
      },
      {
        enableHighAccuracy: true,
        timeout: 4000,
        maximumAge: 60000,
      }
    );
  });
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  lines: string[]
) {
  if (lines.length === 0) return;

  const fontSize = Math.max(12, Math.min(20, Math.round(width * 0.022)));
  const lineHeight = Math.round(fontSize * 1.38);
  const padX = Math.round(fontSize * 0.85);
  const padY = Math.round(fontSize * 0.65);
  const stripHeight = lines.length * lineHeight + padY * 2;
  const startY = Math.max(0, height - stripHeight);

  // Lapisan gradasi gelap transparan agar teks watermark selalu jelas terbaca
  const gradient = ctx.createLinearGradient(0, startY - 12, 0, height);
  gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
  gradient.addColorStop(0.28, "rgba(0, 0, 0, 0.62)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0.78)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, Math.max(0, startY - 12), width, stripHeight + 12);

  ctx.textBaseline = "top";
  ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
  ctx.shadowBlur = 3;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;

  lines.forEach((line, idx) => {
    const isPrimary = idx === 0;
    ctx.font = `${isPrimary ? "600" : "500"} ${
      isPrimary ? fontSize : Math.max(11, fontSize - 2)
    }px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = isPrimary
      ? "rgba(255, 255, 255, 0.96)"
      : "rgba(241, 245, 249, 0.92)";
    ctx.fillText(line, padX, startY + padY + idx * lineHeight, width - padX * 2);
  });

  // Reset shadow
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
}

/**
 * Kompresi gambar sisi klien menggunakan HTML Canvas -> WebP
 * Maksimal lebar/tinggi 960px, target ukuran <= 120 KB.
 * Opsional menambahkan tanda air (watermark) waktu & lokasi GPS jika aktif.
 */
export async function compressImageToWebP(
  file: File,
  watermark?: WatermarkOptions
): Promise<CompressedImageResult> {
  const originalSize = file.size;

  // Ambil lokasi secara paralel saat membaca file gambar (tidak memperlambat proses)
  const locationPromise =
    watermark?.enabled !== false && watermark?.includeLocation
      ? getOptionalLocation()
      : Promise.resolve(null);

  const [img, locationText] = await Promise.all([
    new Promise<HTMLImageElement>((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Gagal membaca file gambar"));
      };
      image.src = objectUrl;
    }),
    locationPromise,
  ]);

  let width = img.width;
  let height = img.height;

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    if (width >= height) {
      height = Math.round((height * MAX_DIMENSION) / width);
      width = MAX_DIMENSION;
    } else {
      width = Math.round((width * MAX_DIMENSION) / height);
      height = MAX_DIMENSION;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D tidak tersedia");
  }
  ctx.drawImage(img, 0, 0, width, height);

  if (watermark && watermark.enabled !== false) {
    const lines: string[] = [formatWibTimestamp()];
    if (locationText) lines.push(locationText);
    if (watermark.contextLabel) lines.push(watermark.contextLabel);
    drawWatermark(ctx, width, height, lines);
  }

  const toWebPBlob = (quality: number) =>
    new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Gagal mengonversi ke WebP"));
        },
        "image/webp",
        quality
      );
    });

  let quality = 0.72;
  let blob = await toWebPBlob(quality);

  while (blob.size > TARGET_MAX_BYTES && quality > 0.34) {
    quality -= 0.1;
    blob = await toWebPBlob(quality);
  }

  const previewUrl = URL.createObjectURL(blob);
  return {
    blob,
    previewUrl,
    originalSize,
    compressedSize: blob.size,
    width,
    height,
    hasLocation: Boolean(locationText),
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
