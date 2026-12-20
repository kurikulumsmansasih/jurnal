# JURNAL — Sistem Jurnal Mengajar Elektronik & Aktivitas Kelas

Aplikasi jurnal mengajar elektronik untuk **SMA Negeri 1 Sumberasih** (Kecamatan Sumberasih, Kabupaten Probolinggo), selaras dengan **Permendikdasmen Nomor 1 Tahun 2026** tentang Standar Proses, mendukung PWA penuh serta embed `<iframe>` di dalam portal induk `https://smansasihsmart.online`.

## 1. Setup Supabase

1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** dan jalankan secara berurutan:
   - `supabase/migrations/001_initial_schema.sql` (skema tabel, trigger, fungsi RPC, kebijakan RLS, serta bucket Storage `journal-photos`, `signatures`, `school-assets`).
   - `supabase/migrations/002_lock_admin_account.sql` (proteksi akun admin utama agar role & status aktif tidak bisa diubah/dihapus).
   - `supabase/migrations/003_teacher_subjects.sql` (kolom `subject_ids` pada `profiles` untuk penugasan mapel guru).
   - `supabase/migrations/004_add_atp_fields.sql` (kolom `atp_order` & `atp_title` pada `learning_objectives`).
   - `supabase/seed.sql` (data contoh aman untuk SMA Negeri 1 Sumberasih, tahun ajaran aktif, jam pelajaran, mapel, kelas X-1 s.d. X-3, dan siswa dummy).
3. Daftarkan akun pertama melalui **Authentication > Users** di Supabase Dashboard (atau halaman `/login`), lalu jalankan perintah SQL berikut untuk menjadikannya Admin:
   ```sql
   update public.profiles
   set role = 'admin', full_name = 'Admin Kurikulum'
   where email = 'admin@smansasihsmart.online';
   ```

## 2. Pengembangan Lokal

```bash
cp .env.example .env.local
# Isi NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, dan SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev
```

## 3. Deploy ke GitHub & Vercel

1. Push repository ke GitHub.
2. Import project di [Vercel](https://vercel.com), lalu atur **Environment Variables** sesuai `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL=https://jurnal.smansasihsmart.online`
   - `NEXT_PUBLIC_PORTAL_PARENT_URL=https://smansasihsmart.online`
   - `SUPABASE_SERVICE_ROLE_KEY`
3. Tambahkan custom domain `jurnal.smansasihsmart.online` di Vercel Project Settings > Domains.
4. Di Supabase Dashboard > **Authentication > URL Configuration**, masukkan `https://jurnal.smansasihsmart.online` sebagai Site URL dan tambahkan `https://jurnal.smansasihsmart.online/**` ke Redirect URLs.

## 4. Embed `<iframe>` di Portal Induk (`smansasihsmart.online`)

Header `Content-Security-Policy: frame-ancestors 'self' https://smansasihsmart.online https://*.smansasihsmart.online;` sudah dikonfigurasi di `next.config.ts`. Gunakan snippet berikut di portal induk:

```html
<iframe
  src="https://jurnal.smansasihsmart.online"
  title="JURNAL SMA Negeri 1 Sumberasih"
  style="width: 100%; height: calc(100vh - 64px); border: 0; border-radius: 12px;"
  allow="camera; clipboard-write"
  loading="lazy"
></iframe>
```
