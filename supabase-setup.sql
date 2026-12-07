create table if not exists public.student_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (category in ('assignments', 'study', 'attendance', 'grades', 'reminders')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists student_records_user_created_idx
  on public.student_records (user_id, created_at);

alter table public.student_records enable row level security;

revoke all on public.student_records from anon, authenticated;
grant select, insert, delete on public.student_records to authenticated;

drop policy if exists "Students read their own records" on public.student_records;
create policy "Students read their own records"
  on public.student_records for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Students create their own records" on public.student_records;
create policy "Students create their own records"
  on public.student_records for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Students delete their own records" on public.student_records;
create policy "Students delete their own records"
  on public.student_records for delete
  to authenticated
  using ((select auth.uid()) = user_id);
