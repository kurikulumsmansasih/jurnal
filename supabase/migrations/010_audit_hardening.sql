-- ============================================================================
-- Migration 010: Audit Hardening (RLS & Atomic Upsert Metadata QR/Jadwal)
-- Idempoten & Non-Destruktif (aman dijalankan ulang di Supabase SQL Editor).
-- ============================================================================

-- 1. Pastikan hanya admin/waka yang AKTIF dapat mengelola jadwal piket
drop policy if exists "piket_schedules_manage_admin_waka" on public.piket_schedules;
create policy "piket_schedules_manage_admin_waka"
  on public.piket_schedules for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'waka_kurikulum')
        and p.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'waka_kurikulum')
        and p.is_active = true
    )
  );

-- 2. Ketatkan RLS report_verifications agar created_by sesuai auth.uid()
drop policy if exists "report_verifications_insert_auth" on public.report_verifications;
create policy "report_verifications_insert_auth"
  on public.report_verifications
  for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and (
      teacher_id = (select auth.uid())
      or exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.role in ('admin', 'kepala_sekolah', 'waka_kurikulum')
          and p.is_active = true
      )
    )
  );

drop policy if exists "report_verifications_update_auth" on public.report_verifications;
create policy "report_verifications_update_auth"
  on public.report_verifications
  for update
  to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'kepala_sekolah', 'waka_kurikulum')
        and p.is_active = true
    )
  )
  with check (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'kepala_sekolah', 'waka_kurikulum')
        and p.is_active = true
    )
  );

-- 3. Perluas RPC atomic upsert agar menyimpan metadata QR & status di luar jadwal
drop function if exists public.upsert_journal_with_attendance(
  uuid, uuid, uuid, date, integer, uuid, uuid, uuid, uuid[], text[], text[],
  text, text, text, text, text[], text, text[], text, jsonb
);

create or replace function public.upsert_journal_with_attendance(
  p_schedule_id uuid,
  p_substitution_id uuid,
  p_academic_year_id uuid,
  p_date date,
  p_meeting_number integer,
  p_teacher_id uuid,
  p_class_id uuid,
  p_subject_id uuid,
  p_tp_ids uuid[],
  p_learning_principles text[],
  p_learning_phases text[],
  p_material_summary text,
  p_activity_summary text,
  p_outcome_status text,
  p_next_meeting_note text,
  p_obstacle_tags text[],
  p_reflection_note text,
  p_photo_urls text[],
  p_status text,
  p_attendance jsonb default '[]'::jsonb,
  p_qr_verified boolean default false,
  p_qr_status text default 'tanpa_qr',
  p_qr_override_reason text default null,
  p_is_outside_schedule boolean default false,
  p_outside_schedule_reason text default null
)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_journal_id uuid;
begin
  if p_schedule_id is not null then
    select id into v_journal_id
    from public.journals
    where date = p_date
      and teacher_id = p_teacher_id
      and schedule_id = p_schedule_id
    limit 1;
  else
    select id into v_journal_id
    from public.journals
    where date = p_date
      and teacher_id = p_teacher_id
      and schedule_id is null
      and class_id = p_class_id
      and subject_id = p_subject_id
    limit 1;
  end if;

  if v_journal_id is not null then
    update public.journals
    set
      substitution_id = p_substitution_id,
      academic_year_id = p_academic_year_id,
      meeting_number = p_meeting_number,
      class_id = p_class_id,
      subject_id = p_subject_id,
      tp_ids = coalesce(p_tp_ids, '{}'),
      learning_principles = coalesce(p_learning_principles, '{}'),
      learning_phases = coalesce(p_learning_phases, '{}'),
      material_summary = p_material_summary,
      activity_summary = p_activity_summary,
      outcome_status = p_outcome_status,
      next_meeting_note = p_next_meeting_note,
      obstacle_tags = coalesce(p_obstacle_tags, '{}'),
      reflection_note = p_reflection_note,
      photo_urls = coalesce(p_photo_urls, '{}'),
      status = p_status,
      qr_verified = coalesce(p_qr_verified, false),
      qr_status = coalesce(p_qr_status, 'tanpa_qr'),
      qr_override_reason = p_qr_override_reason,
      is_outside_schedule = coalesce(p_is_outside_schedule, false),
      outside_schedule_reason = case
        when coalesce(p_is_outside_schedule, false) then p_outside_schedule_reason
        else null
      end,
      updated_at = now()
    where id = v_journal_id;
  else
    insert into public.journals (
      schedule_id,
      substitution_id,
      academic_year_id,
      date,
      meeting_number,
      teacher_id,
      class_id,
      subject_id,
      tp_ids,
      learning_principles,
      learning_phases,
      material_summary,
      activity_summary,
      outcome_status,
      next_meeting_note,
      obstacle_tags,
      reflection_note,
      photo_urls,
      status,
      qr_verified,
      qr_status,
      qr_override_reason,
      is_outside_schedule,
      outside_schedule_reason
    )
    values (
      p_schedule_id,
      p_substitution_id,
      p_academic_year_id,
      p_date,
      p_meeting_number,
      p_teacher_id,
      p_class_id,
      p_subject_id,
      coalesce(p_tp_ids, '{}'),
      coalesce(p_learning_principles, '{}'),
      coalesce(p_learning_phases, '{}'),
      p_material_summary,
      p_activity_summary,
      p_outcome_status,
      p_next_meeting_note,
      coalesce(p_obstacle_tags, '{}'),
      p_reflection_note,
      coalesce(p_photo_urls, '{}'),
      p_status,
      coalesce(p_qr_verified, false),
      coalesce(p_qr_status, 'tanpa_qr'),
      p_qr_override_reason,
      coalesce(p_is_outside_schedule, false),
      case
        when coalesce(p_is_outside_schedule, false) then p_outside_schedule_reason
        else null
      end
    )
    returning id into v_journal_id;
  end if;

  delete from public.journal_attendance
  where journal_id = v_journal_id;

  if p_attendance is not null and jsonb_array_length(p_attendance) > 0 then
    insert into public.journal_attendance (journal_id, student_id, status, note)
    select
      v_journal_id,
      (item->>'student_id')::uuid,
      item->>'status',
      coalesce(item->>'note', '')
    from jsonb_array_elements(p_attendance) as item;
  end if;

  return v_journal_id;
end;
$$;
