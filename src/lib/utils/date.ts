import { DAY_OF_WEEK_LABELS } from "@/lib/constants/curriculum";

/**
 * Mengembalikan tanggal hari ini dalam format YYYY-MM-DD sesuai zona waktu Asia/Jakarta (WIB)
 */
export function getTodayWibDate(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

export function getIsoDayOfWeekWib(date: Date = new Date()): number {
  const wibStr = getTodayWibDate(date);
  const [y, m, d] = wibStr.split("-").map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

export function formatIndonesianDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

/**
 * Format tanggal ringkas dengan hari, contoh: "Jumat, 25/12/2026"
 */
export function formatShortIndonesianDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(Date.UTC(y, m - 1, d));
  const weekday = new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    weekday: "long",
  }).format(date);
  return `${weekday}, ${String(d).padStart(2, "0")}/${String(m).padStart(
    2,
    "0"
  )}/${y}`;
}

/**
 * Format bulan YYYY-MM menjadi tanggal akhir bulan, contoh: "31 Desember 2026"
 */
export function formatEndOfMonthIndonesianDate(monthStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  if (!y || !m) {
    const today = getTodayWibDate();
    return formatIndonesianDate(today).replace(/^[^,]+,\s*/, "");
  }
  const lastDay = new Date(Date.UTC(y, m, 0));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(lastDay);
}

/**
 * Format bulan YYYY-MM menjadi "Bulan Desember 2026"
 */
export function formatIndonesianMonth(monthStr: string): string {
  const [y, m] = monthStr.split("-").map(Number);
  if (!y || !m) return monthStr || "Semua Periode";
  const date = new Date(Date.UTC(y, m - 1, 1));
  const label = new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(date);
  return `Bulan ${label}`;
}

export function getDayLabelFromDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return "";
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const iso = utcDay === 0 ? 7 : utcDay;
  return DAY_OF_WEEK_LABELS[iso] || "";
}

export function getPreviousWorkdayDate(todayStr: string): string {
  const [y, m, d] = todayStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  // Mundur 1 hari; jika Minggu, mundur ke Sabtu
  dt.setUTCDate(dt.getUTCDate() - 1);
  if (dt.getUTCDay() === 0) {
    dt.setUTCDate(dt.getUTCDate() - 1);
  }
  return dt.toISOString().slice(0, 10);
}
