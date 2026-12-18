-- Power of Audience MVP schema and access controls.
-- Run once in Supabase SQL Editor. Review before applying to an existing production project.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  avatar_url text,
  bio text,
  created_at timestamptz not null default now()
);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  description text not null default '' check (char_length(description) <= 2000),
  storage_path text not null,
  thumbnail_url text,
  status text not null default 'pending' check (status in ('pending','published','rejected')),
  views_count bigint not null default 0 check (views_count >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(video_id,user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(follower_id,following_id),
  check (follower_id <> following_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 500),
  status text not null default 'open' check (status in ('open','reviewed','dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists videos_status_created_idx on public.videos(status,created_at desc);
create index if not exists videos_user_idx on public.videos(user_id,created_at desc);
create index if not exists comments_video_created_idx on public.comments(video_id,created_at desc);
create index if not exists likes_video_idx on public.likes(video_id);
create index if not exists follows_following_idx on public.follows(following_id);

alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.reports enable row level security;

-- Admin is assigned by the project owner in trusted Supabase app_metadata only.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin' $$;

-- Profiles
drop policy if exists "Profiles are publicly readable" on public.profiles;
drop policy if exists "Users insert own profile" on public.profiles;
drop policy if exists "Users update own profile" on public.profiles;
create policy "Profiles are publicly readable" on public.profiles for select using (true);
create policy "Users insert own profile" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Create a basic profile automatically after signup.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email,'@',1)),
    new.raw_user_meta_data ->> 'avatar_url'
  ) on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Videos: user submissions are pending. Only admins can change moderation status.
drop policy if exists "Published videos and own submissions are readable" on public.videos;
drop policy if exists "Users submit own videos" on public.videos;
drop policy if exists "Admins moderate videos" on public.videos;
create policy "Published videos and own submissions are readable" on public.videos
for select using (status = 'published' or auth.uid() = user_id or public.is_admin());
create policy "Users submit own videos" on public.videos
for insert to authenticated with check (auth.uid() = user_id and status = 'pending');
create policy "Admins moderate videos" on public.videos
for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Likes
drop policy if exists "Likes visible on published videos" on public.likes;
drop policy if exists "Users like as themselves" on public.likes;
drop policy if exists "Users remove own likes" on public.likes;
create policy "Likes visible on published videos" on public.likes for select
using (exists(select 1 from public.videos v where v.id = video_id and v.status = 'published'));
create policy "Users like as themselves" on public.likes for insert to authenticated
with check (auth.uid() = user_id and exists(select 1 from public.videos v where v.id = video_id and v.status = 'published'));
create policy "Users remove own likes" on public.likes for delete to authenticated using (auth.uid() = user_id);

-- Comments
drop policy if exists "Comments on published videos are readable" on public.comments;
drop policy if exists "Users comment as themselves" on public.comments;
drop policy if exists "Users or admins delete comments" on public.comments;
create policy "Comments on published videos are readable" on public.comments for select
using (exists(select 1 from public.videos v where v.id = video_id and v.status = 'published') or auth.uid() = user_id or public.is_admin());
create policy "Users comment as themselves" on public.comments for insert to authenticated
with check (auth.uid() = user_id and exists(select 1 from public.videos v where v.id = video_id and v.status = 'published'));
create policy "Users or admins delete comments" on public.comments for delete to authenticated
using (auth.uid() = user_id or public.is_admin());

-- Follows
drop policy if exists "Follows are readable" on public.follows;
drop policy if exists "Users follow as themselves" on public.follows;
drop policy if exists "Users unfollow as themselves" on public.follows;
create policy "Follows are readable" on public.follows for select using (true);
create policy "Users follow as themselves" on public.follows for insert to authenticated
with check (auth.uid() = follower_id and follower_id <> following_id);
create policy "Users unfollow as themselves" on public.follows for delete to authenticated using (auth.uid() = follower_id);

-- Reports: users can submit; admins can review in database.
drop policy if exists "Users submit reports" on public.reports;
drop policy if exists "Admins read reports" on public.reports;
drop policy if exists "Admins update reports" on public.reports;
create policy "Users submit reports" on public.reports for insert to authenticated with check (auth.uid() = reporter_id);
create policy "Admins read reports" on public.reports for select to authenticated using (public.is_admin());
create policy "Admins update reports" on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Private video bucket: signed URLs are issued only for published videos, owner's own submissions, or admins.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('videos','videos',false,209715200,array['video/mp4','video/webm','video/quicktime','video/x-m4v'])
on conflict (id) do update set public = false, file_size_limit = 209715200, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Allowed users can read video objects" on storage.objects;
drop policy if exists "Users upload to own video folder" on storage.objects;
drop policy if exists "Users delete own video files" on storage.objects;
create policy "Allowed users can read video objects" on storage.objects for select to anon, authenticated
using (
  bucket_id = 'videos' and exists (
    select 1 from public.videos v
    where v.storage_path = name
      and (v.status = 'published' or v.user_id = auth.uid() or public.is_admin())
  )
);
create policy "Users upload to own video folder" on storage.objects for insert to authenticated
with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users delete own video files" on storage.objects for delete to authenticated
using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Note: this starter uses signed playback URLs. Do not switch this bucket to public.


-- Authenticated unique views: each account contributes at most one view per video.
create table if not exists public.video_views (
  video_id uuid not null references public.videos(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key(video_id, viewer_id)
);
alter table public.video_views enable row level security;
drop policy if exists "Admins can read video views" on public.video_views;
create policy "Admins can read video views" on public.video_views for select to authenticated using (public.is_admin());

create or replace function public.record_video_view(p_video_id uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count bigint;
begin
  if auth.uid() is null then
    raise exception 'Sign in required';
  end if;
  insert into public.video_views(video_id, viewer_id)
  select p_video_id, auth.uid()
  where exists(select 1 from public.videos where id = p_video_id and status = 'published')
  on conflict (video_id, viewer_id) do nothing;

  if found then
    update public.videos set views_count = views_count + 1
    where id = p_video_id and status = 'published';
  end if;
  select views_count into v_count from public.videos where id = p_video_id and status = 'published';
  return coalesce(v_count, 0);
end;
$$;
revoke all on function public.record_video_view(uuid) from public;
grant execute on function public.record_video_view(uuid) to authenticated;

-- Keep engagement rows tied to public creator profiles so PostgREST can join profile details.
