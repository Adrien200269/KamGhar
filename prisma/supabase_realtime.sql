-- ============================================================================
-- KamGhar Supabase Realtime (postgres_changes) Setup
-- Run this once in the Supabase Dashboard -> SQL Editor.
-- All statements are idempotent and safe to re-run.
--
-- Note: Prisma connects with the database owner role and bypasses RLS.
-- Enabling RLS + SELECT-only policies below secures client-side Realtime
-- subscriptions (and PostgREST) while keeping all writes via Server Actions.
-- ============================================================================

-- 1. Helper function to check ADMIN role without recursive RLS evaluation
create or replace function public.is_kamghar_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users u
    where u.id = auth.uid()::text
      and u.role = 'ADMIN'
  );
$$;

-- 2. Add tables to the supabase_realtime publication
do $$
declare
  tbl text;
  tables text[] := array[
    'users',
    'worker_profiles',
    'recruiter_profiles',
    'jobs',
    'applications',
    'reviews',
    'transactions',
    'conversations',
    'messages',
    'notifications',
    'advertisements',
    'feedbacks'
  ];
begin
  foreach tbl in array tables loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception
      when duplicate_object then null;
      when undefined_object then null;
    end;
  end loop;
end $$;

-- 3. Enable Row Level Security (RLS) on Realtime-enabled tables
alter table public.users enable row level security;
alter table public.worker_profiles enable row level security;
alter table public.recruiter_profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.reviews enable row level security;
alter table public.transactions enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.advertisements enable row level security;
alter table public.feedbacks enable row level security;

-- 4. SELECT policies for Realtime postgres_changes authorization

-- users: self or admin
drop policy if exists "realtime_select_users" on public.users;
create policy "realtime_select_users"
  on public.users for select
  to authenticated
  using (auth.uid()::text = id or public.is_kamghar_admin());

-- worker_profiles: owner, recruiter with an application from this worker (for Live Route Tracker), or admin
drop policy if exists "realtime_select_worker_profiles" on public.worker_profiles;
create policy "realtime_select_worker_profiles"
  on public.worker_profiles for select
  to authenticated
  using (
    auth.uid()::text = "userId"
    or public.is_kamghar_admin()
    or exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a."jobId"
      where a."workerId" = worker_profiles."userId"
        and j."recruiterId" = auth.uid()::text
    )
  );

-- recruiter_profiles: owner or admin
drop policy if exists "realtime_select_recruiter_profiles" on public.recruiter_profiles;
create policy "realtime_select_recruiter_profiles"
  on public.recruiter_profiles for select
  to authenticated
  using (auth.uid()::text = "userId" or public.is_kamghar_admin());

-- jobs: public job feed + authenticated updates
drop policy if exists "realtime_select_jobs" on public.jobs;
create policy "realtime_select_jobs"
  on public.jobs for select
  to anon, authenticated
  using (true);

-- applications: applicant worker, job's recruiter, or admin
drop policy if exists "realtime_select_applications" on public.applications;
create policy "realtime_select_applications"
  on public.applications for select
  to authenticated
  using (
    auth.uid()::text = "workerId"
    or public.is_kamghar_admin()
    or exists (
      select 1
      from public.jobs j
      where j.id = applications."jobId"
        and j."recruiterId" = auth.uid()::text
    )
  );

-- reviews: public read
drop policy if exists "realtime_select_reviews" on public.reviews;
create policy "realtime_select_reviews"
  on public.reviews for select
  to anon, authenticated
  using (true);

-- transactions: owner or admin
drop policy if exists "realtime_select_transactions" on public.transactions;
create policy "realtime_select_transactions"
  on public.transactions for select
  to authenticated
  using (auth.uid()::text = "userId" or public.is_kamghar_admin());

-- conversations: participant or admin
drop policy if exists "realtime_select_conversations" on public.conversations;
create policy "realtime_select_conversations"
  on public.conversations for select
  to authenticated
  using (
    auth.uid()::text = "user1Id"
    or auth.uid()::text = "user2Id"
    or public.is_kamghar_admin()
  );

-- messages: sender, receiver, or admin
drop policy if exists "realtime_select_messages" on public.messages;
create policy "realtime_select_messages"
  on public.messages for select
  to authenticated
  using (
    auth.uid()::text = "senderId"
    or auth.uid()::text = "receiverId"
    or public.is_kamghar_admin()
  );

-- notifications: owner or admin
drop policy if exists "realtime_select_notifications" on public.notifications;
create policy "realtime_select_notifications"
  on public.notifications for select
  to authenticated
  using (auth.uid()::text = "userId" or public.is_kamghar_admin());

-- advertisements: active ads or admin
drop policy if exists "realtime_select_advertisements" on public.advertisements;
create policy "realtime_select_advertisements"
  on public.advertisements for select
  to anon, authenticated
  using ("isActive" = true or public.is_kamghar_admin());

-- feedbacks: owner or admin
drop policy if exists "realtime_select_feedbacks" on public.feedbacks;
create policy "realtime_select_feedbacks"
  on public.feedbacks for select
  to authenticated
  using (auth.uid()::text = "userId" or public.is_kamghar_admin());
