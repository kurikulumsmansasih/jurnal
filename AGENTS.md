# AGENTS.md — JURNAL

- **Proyek:** `jurnal-app` — Aplikasi jurnal mengajar, absensi siswa, & administrasi kurikulum.
- **Stack:** Next.js 16.5.3 (App Router, `src/`), React 19, TypeScript 5, Tailwind CSS 4, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), RHF + Zod, Recharts, `@react-pdf/renderer`, `xlsx`, `qrcode`, Lucide.
- **Struktur:** `src/` (app & komponen), `supabase/` (skema/migrasi), `public/` (aset), `vercel.json` (deploy).
- **Skrip:** `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`.
- **Aturan teknis:** Cek `node_modules/next/dist/docs/` untuk API Next.js 16; pakai Bahasa Indonesia untuk UI/commit; jaga hemat kuota Vercel/Supabase free tier (minimalkan query, payload kecil, hindari aset besar di repo).
- **Gaya desain:** Responsif mobile & desktop, padat/ringkas (daftar absensi tanpa NIS, tombol kirim statis di mobile, kolom materi & refleksi luas), title halaman seragam `JURNAL`.

## Status Terakhir
- (2026-12-28) Membuat/memperbarui `AGENTS.md` ringkas (15 baris) untuk konteks proyek.
- `7be296d` Hapus aset logo dan template import di root.
- `ae1a813` Ubah title semua halaman menjadi `JURNAL`.
- `558f902` Buat tombol kirim jurnal statis di mobile & perluas kolom materi/refleksi.
- `adafaa2` Hapus NIS & padatkan daftar absensi siswa untuk mobile/desktop.
