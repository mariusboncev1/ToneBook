create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 120),
  artist text not null default '',
  amp_brand text not null default '',
  amp_model text not null default '',
  voice text not null default '',
  efx text not null default '',
  tone_settings jsonb not null default '{}'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.songs
  add column if not exists voice tex0t not null default '',
  add column if not exists efx text not null default '';

create index if not exists songs_user_updated_idx
  on public.songs (user_id, updated_at desc);

alter table public.songs enable row level security;

drop policy if exists "Users can read their own song tones" on public.songs;
create policy "Users can read their own song tones"
  on public.songs for select
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own song tones" on public.songs;
create policy "Users can create their own song tones"
  on public.songs for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own song tones" on public.songs;
create policy "Users can update their own song tones"
  on public.songs for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own song tones" on public.songs;
create policy "Users can delete their own song tones"
  on public.songs for delete
  using ((select auth.uid()) = user_id);

create or replace function public.set_song_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists songs_updated_at on public.songs;
create trigger songs_updated_at
  before update on public.songs
  for each row execute function public.set_song_updated_at();

create table if not exists public.artists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 120),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 120),
  artist_id uuid references public.artists (id) on delete set null,
  artist text not null default '',
  cover_url text not null default '',
  year integer check (year is null or year between 1000 and 9999),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.albums
  add column if not exists artist_id uuid references public.artists (id) on delete set null;

create table if not exists public.gear (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 120),
  type text not null check (type in ('amp', 'guitar', 'pedal', 'other')),
  brand text not null default '',
  model text not null default '',
  notes text not null default '',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.songs
  add column if not exists artist_id uuid references public.artists (id) on delete set null,
  add column if not exists album_id uuid references public.albums (id) on delete set null,
  add column if not exists gear_id uuid references public.gear (id) on delete set null,
  add column if not exists guitar_name text not null default '',
  add column if not exists guitar_type text not null default '';

create unique index if not exists artists_user_name_idx
  on public.artists (user_id, lower(name));
create index if not exists albums_user_title_idx
  on public.albums (user_id, title);
create index if not exists gear_user_name_idx
  on public.gear (user_id, name);

alter table public.albums enable row level security;
alter table public.gear enable row level security;
alter table public.artists enable row level security;

drop policy if exists "Users can manage their own artists" on public.artists;
create policy "Users can manage their own artists"
  on public.artists for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can manage their own albums" on public.albums;
create policy "Users can manage their own albums"
  on public.albums for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can manage their own gear" on public.gear;
create policy "Users can manage their own gear"
  on public.gear for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop trigger if exists albums_updated_at on public.albums;
create trigger albums_updated_at
  before update on public.albums
  for each row execute function public.set_song_updated_at();

drop trigger if exists gear_updated_at on public.gear;
create trigger gear_updated_at
  before update on public.gear
  for each row execute function public.set_song_updated_at();

drop trigger if exists artists_updated_at on public.artists;
create trigger artists_updated_at
  before update on public.artists
  for each row execute function public.set_song_updated_at();

create or replace function public.sync_artist_names()
returns trigger
language plpgsql
as $$
begin
  update public.songs set artist = new.name where artist_id = new.id;
  update public.albums set artist = new.name where artist_id = new.id;
  return new;
end;
$$;

drop trigger if exists artists_sync_name on public.artists;
create trigger artists_sync_name
  after update of name on public.artists
  for each row execute function public.sync_artist_names();

insert into public.artists (user_id, name)
select distinct on (source.user_id, lower(btrim(source.artist)))
  source.user_id, btrim(source.artist)
from (
  select user_id, artist from public.songs where btrim(artist) <> ''
  union
  select user_id, artist from public.albums where btrim(artist) <> ''
) as source
where not exists (
  select 1 from public.artists existing
  where existing.user_id = source.user_id
    and lower(existing.name) = lower(btrim(source.artist))
)
order by source.user_id, lower(btrim(source.artist)), btrim(source.artist)
;

-- Fill artist links for existing tones and albums without changing their saved names.
update public.songs as song
set artist_id = artist.id
from public.artists as artist
where song.artist_id is null
  and song.user_id = artist.user_id
  and lower(btrim(song.artist)) = lower(artist.name);

update public.albums as album
set artist_id = artist.id
from public.artists as artist
where album.artist_id is null
  and album.user_id = artist.user_id
  and lower(btrim(album.artist)) = lower(artist.name);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('album-covers', 'album-covers', true, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload their own album covers" on storage.objects;
create policy "Users can upload their own album covers"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'album-covers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update their own album covers" on storage.objects;
create policy "Users can update their own album covers"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'album-covers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'album-covers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete their own album covers" on storage.objects;
create policy "Users can delete their own album covers"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'album-covers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
