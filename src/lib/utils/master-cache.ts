const CACHE_PREFIX = "jurnal_master_";
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam (harian)

interface CachedEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Simpan data master non-sensitif (misal daftar mapel/kelas/pengaturan umum)
 * ke localStorage dengan TTL harian. JANGAN pernah menyimpan token/kredensial/PII.
 */
export function setMasterCache<T>(
  key: string,
  value: T,
  ttlMs: number = DEFAULT_TTL_MS
): void {
  if (typeof window === "undefined") return;
  try {
    const entry: CachedEntry<T> = {
      value,
      expiresAt: Date.now() + ttlMs,
    };
    window.localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Abaikan jika storage penuh atau diblokir di mode privat
  }
}

/**
 * Ambil data master dari localStorage jika belum kedaluwarsa.
 */
export function getMasterCache<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEntry<T>;
    if (!parsed || typeof parsed.expiresAt !== "number") return null;
    if (Date.now() > parsed.expiresAt) {
      window.localStorage.removeItem(`${CACHE_PREFIX}${key}`);
      return null;
    }
    return parsed.value;
  } catch {
    return null;
  }
}

/**
 * Bersihkan seluruh cache data master (dipanggil saat logout).
 */
export function clearMasterCache(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Abaikan error storage
  }
}
