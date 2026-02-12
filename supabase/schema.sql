create extension if not exists pgcrypto;

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  url text not null,
  created_at timestamptz not null default now()
);

alter table public.bookmarks enable row level security;

drop policy if exists "Users can view own bookmarks" on public.bookmarks;
create policy "Users can view own bookmarks"
on public.bookmarks
for select
using ((select auth.uid()) = user_id);

drop policy if exists "Users can add own bookmarks" on public.bookmarks;
create policy "Users can add own bookmarks"
on public.bookmarks
for insert
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own bookmarks" on public.bookmarks;
create policy "Users can delete own bookmarks"
on public.bookmarks
for delete
using ((select auth.uid()) = user_id);

alter publication supabase_realtime add table public.bookmarks;
