-- Touchline AI multi-team platform foundation. Run after the existing billing schema.
create extension if not exists pgcrypto;
create table if not exists public.teams (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(name) between 1 and 100),
 club_name text,
 created_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table if not exists public.team_members (
 team_id uuid not null references public.teams(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'coach' check(role in ('owner','admin','coach','analyst','player','parent')),
 created_at timestamptz not null default now(),
 primary key(team_id,user_id)
);
create table if not exists public.players (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams(id) on delete cascade,
 name text not null check(length(name) between 1 and 100),
 shirt_number int check(shirt_number between 1 and 99),
 position text,
 preferred_foot text check(preferred_foot in ('left','right','both')),
 availability text not null default 'available' check(availability in ('available','unavailable','injured')),
 created_at timestamptz not null default now(),
 unique(team_id,shirt_number)
);
create table if not exists public.matches (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams(id) on delete cascade,
 home_team text not null,
 away_team text not null,
 venue text,
 played_at timestamptz not null default now(),
 competition text,
 home_score int not null default 0 check(home_score>=0),
 away_score int not null default 0 check(away_score>=0),
 video_path text,
 status text not null default 'scheduled' check(status in ('scheduled','recorded','processing','analysed','archived')),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create table if not exists public.match_events (
 id uuid primary key default gen_random_uuid(),
 match_id uuid not null references public.matches(id) on delete cascade,
 player_id uuid references public.players(id) on delete set null,
 event_type text not null,
 team_side text not null default 'both' check(team_side in ('home','away','both')),
 period text not null default 'first' check(period in ('first','second','extra')),
 minute int not null default 0 check(minute between 0 and 150),
 second int not null default 0 check(second between 0 and 59),
 notes text,
 source text not null default 'manual' check(source in ('manual','ai','imported')),
 created_at timestamptz not null default now()
);
create table if not exists public.player_track_assignments (
 id uuid primary key default gen_random_uuid(),
 match_id uuid not null references public.matches(id) on delete cascade,
 player_id uuid not null references public.players(id) on delete cascade,
 track_key text not null,
 confidence numeric(5,4),
 confirmed_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 unique(match_id,track_key)
);
create index if not exists players_team_idx on public.players(team_id);
create index if not exists matches_team_played_idx on public.matches(team_id,played_at desc);
create index if not exists match_events_match_time_idx on public.match_events(match_id,period,minute,second);
create index if not exists track_assignments_match_idx on public.player_track_assignments(match_id);
create or replace function public.is_touchline_team_member(target_team uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.team_members where team_id=target_team and user_id=auth.uid()) $$;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.players enable row level security;
alter table public.matches enable row level security;
alter table public.match_events enable row level security;
alter table public.player_track_assignments enable row level security;
drop policy if exists team_member_read_teams on public.teams;
create policy team_member_read_teams on public.teams for select using(public.is_touchline_team_member(id));
drop policy if exists team_member_read_members on public.team_members;
create policy team_member_read_members on public.team_members for select using(public.is_touchline_team_member(team_id));
drop policy if exists team_member_read_players on public.players;
create policy team_member_read_players on public.players for select using(public.is_touchline_team_member(team_id));
drop policy if exists team_member_read_matches on public.matches;
create policy team_member_read_matches on public.matches for select using(public.is_touchline_team_member(team_id));
drop policy if exists team_member_read_events on public.match_events;
create policy team_member_read_events on public.match_events for select using(exists(select 1 from public.matches m where m.id=match_id and public.is_touchline_team_member(m.team_id)));
drop policy if exists team_member_read_track_assignments on public.player_track_assignments;
create policy team_member_read_track_assignments on public.player_track_assignments for select using(exists(select 1 from public.matches m where m.id=match_id and public.is_touchline_team_member(m.team_id)));
-- The Express API uses the service-role key and checks team membership on every write.
-- Do not expose SUPABASE_SERVICE_ROLE_KEY in website/config.js or client code.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('match-videos','match-videos',false,10737418240,array['video/mp4','video/quicktime','video/webm'])
on conflict(id) do nothing;
