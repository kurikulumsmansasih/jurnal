export interface CompressedImageResult {
  blob: Blob;
  previewUrl: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

const MAX_DIMENSION = 1000;
const TARGET_MAX_BYTES = 150 * 1024; // 150 KB

/**
 * Kompresi gambar sisi klien menggunakan HTML Canvas -> WebP
 * Maksimal lebar/tinggi 1000px, target ukuran < 150 KB.
 */
export async function compressImageToWebP(
  file: File
): Promise<CompressedImageResult> {
  const originalSize = file.size;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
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
  });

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

  let quality = 0.82;
  let blob = await toWebPBlob(quality);

  while (blob.size > TARGET_MAX_BYTES && quality > 0.35) {
    quality -= 0.12;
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
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
