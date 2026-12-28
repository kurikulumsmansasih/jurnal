-- Tabel jadwal guru piket per hari (terpisah dari jadwal guru mapel)
create table if not exists public.piket_schedules (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (academic_year_id, day_of_week, teacher_id)
);

create index if not exists idx_piket_schedules_year_day
  on public.piket_schedules (academic_year_id, day_of_week)
  where is_active = true;

alter table public.piket_schedules enable row level security;

drop policy if exists "piket_schedules_select_authenticated" on public.piket_schedules;
create policy "piket_schedules_select_authenticated"
  on public.piket_schedules for select
  to authenticated
  using (true);

drop policy if exists "piket_schedules_manage_admin_waka" on public.piket_schedules;
create policy "piket_schedules_manage_admin_waka"
  on public.piket_schedules for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role in ('admin', 'waka_kurikulum')
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role in ('admin', 'waka_kurikulum')
    )
  );
