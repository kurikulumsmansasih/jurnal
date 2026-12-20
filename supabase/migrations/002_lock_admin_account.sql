-- ============================================================================
-- Migration: 002_lock_admin_account.sql
-- Mengunci akun admin utama agar role ('admin') dan status aktif (true)
-- tidak dapat diubah atau dinonaktifkan melalui aplikasi/API.
-- ============================================================================

-- 1. Pastikan akun admin utama aktif dengan role 'admin'
update public.profiles
set
  role = 'admin',
  is_active = true,
  full_name = coalesce(nullif(full_name, ''), 'Admin Kurikulum')
where email = 'admin@smansasihsmart.online';

-- 2. Trigger proteksi akun admin di level database
create or replace function public.protect_admin_profile()
returns trigger
language plpgsql
as $$
begin
  -- Jika ini adalah akun admin utama atau akun ber-role admin yang diubah dari sesi user (auth.uid() != null)
  if (old.email = 'admin@smansasihsmart.online' or old.role = 'admin') and auth.uid() is not null then
    if tg_op = 'DELETE' then
      raise exception 'Akun Admin tidak dapat dihapus.';
    end if;

    -- Paksa role tetap 'admin' dan is_active tetap true
    new.role := 'admin';
    new.is_active := true;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_admin_profile on public.profiles;
create trigger trg_protect_admin_profile
  before update or delete on public.profiles
  for each row execute function public.protect_admin_profile();
