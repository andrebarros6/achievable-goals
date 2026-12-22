-- Goal app schema. Every table has row-level security; see docs/PLAN.md, "Privacy rules".
-- Ids are text and made by the client, so the app can create rows offline.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  created_at timestamptz not null default now()
);

-- Private settings, never visible to a partner.
create table public.settings (
  id uuid primary key references auth.users on delete cascade,
  timezone text not null default 'UTC',
  couple_mode boolean not null default false,
  review_day smallint not null default 0 check (review_day in (0, 1)),
  journey_emails boolean not null default true,
  reminder_emails boolean not null default true,
  emails_paused_until date,
  updated_at timestamptz not null default now()
);

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  member_a uuid not null unique references auth.users on delete cascade,
  member_b uuid not null unique references auth.users on delete cascade,
  shared_vision text not null default '' check (char_length(shared_vision) <= 2000),
  created_at timestamptz not null default now(),
  check (member_a <> member_b)
);

create table public.couple_invites (
  code text primary key,
  created_by uuid not null unique references auth.users on delete cascade,
  expires_at timestamptz not null default now() + interval '30 days'
);

create table public.journeys (
  id uuid primary key references auth.users on delete cascade,
  pace text not null default 'deep' check (pace in ('deep', 'small')),
  days_done jsonb not null default '{}',      -- {"1": "2026-12-28", ...}
  parked jsonb not null default '[]',         -- days the user chose to sleep on
  reflect_anchor text not null default 'my morning coffee' check (char_length(reflect_anchor) <= 120),
  reflect_time time not null default '08:00',
  commitment text not null default '' check (char_length(commitment) <= 4000),
  because text not null default '' check (char_length(because) <= 4000),
  committed_at date,
  started_on date not null default current_date,
  updated_at timestamptz not null default now()
);

create table public.life_designs (
  id uuid primary key references auth.users on delete cascade,
  method text not null default 'eighty' check (method in ('ikigai', 'odyssey', 'eighty')),
  answers jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.lifetime_goals (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  text text not null check (char_length(text) <= 500),
  area_keys text[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'resting', 'achieved', 'retired')),
  shown_to_partner boolean not null default false,
  ours boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table public.plans (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  year int not null,
  vision text not null default '' check (char_length(vision) <= 4000),
  why text not null default '' check (char_length(why) <= 4000),
  unique (owner_id, year)
);

create table public.areas (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  year int not null,
  name text not null check (char_length(name) between 1 and 60),
  identity text not null default '' check (char_length(identity) <= 500),
  sharing text not null default 'private' check (sharing in ('private', 'cheer', 'ours')),
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Ratings are personal, also in shared areas.
create table public.ratings (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  area_id text not null references public.areas on delete cascade,
  rating smallint not null check (rating between 1 and 10),
  date date not null
);

create table public.wigs (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  area_id text not null references public.areas on delete cascade,
  lifetime_goal_id text references public.lifetime_goals on delete set null,
  partner_goal_id text references public.lifetime_goals on delete set null,
  title text not null check (char_length(title) <= 300),
  from_value numeric not null default 0,
  to_value numeric not null,
  unit text not null default '' check (char_length(unit) <= 20),
  lag_type text not null default 'sum' check (lag_type in ('sum', 'latest', 'yesno')),
  start_date date not null,
  deadline date not null,
  obstacle text not null default '' check (char_length(obstacle) <= 1000),
  if_then text not null default '' check (char_length(if_then) <= 1000),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.leads (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  wig_id text references public.wigs on delete cascade,  -- null only for the reflection habit
  assignee uuid references auth.users on delete set null, -- null with everyone = true means both
  everyone boolean not null default false,
  kind text not null default 'step' check (kind in ('step', 'reflect')),
  anchor text not null default '' check (char_length(anchor) <= 200),
  action text not null check (char_length(action) <= 300),
  floor text not null default '' check (char_length(floor) <= 300),
  part text not null default 'morning' check (part in ('morning', 'afternoon', 'evening')),
  remind_at time not null default '08:00',
  days smallint[] not null default '{0,1,2,3,4,5,6}',
  increment numeric,
  floor_increment numeric,
  status text not null default 'active' check (status in ('draft', 'active', 'archived')),
  pauses jsonb not null default '[]',   -- [{"from": "2027-01-04", "to": "2027-01-10"}], both inclusive
  start_date date not null,
  grown_at date,
  grow_asked_at date,
  created_at timestamptz not null default now(),
  check (kind = 'reflect' or wig_id is not null)
);

create table public.checkins (
  id text primary key,
  lead_id text not null references public.leads on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  result text not null check (result in ('full', 'floor', 'skipped')),
  done_at timestamptz not null default now(),
  -- One check-in per step, person and day, with the same id on every device.
  check (id = lead_id || ':' || user_id::text || ':' || date::text)
);

create table public.lag_entries (
  id text primary key,
  wig_id text not null references public.wigs on delete cascade,
  user_id uuid default auth.uid() references auth.users on delete set null,
  date date not null,
  value numeric not null,
  note text not null default '' check (char_length(note) <= 300),
  checkin_id text references public.checkins on delete cascade
);

create table public.cheers (
  id text primary key,
  checkin_id text not null references public.checkins on delete cascade,
  from_user uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  check (id = checkin_id || ':' || from_user::text)
);

create table public.reviews (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  win text not null default '' check (char_length(win) <= 1000),
  change text not null default '' check (char_length(change) <= 1000),
  share_win boolean not null default false
);

-- Written by the email job only.
create table public.email_log (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null,
  date date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, date)
);

create table public.email_tokens (
  user_id uuid primary key references auth.users on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex')
);

create index on public.lifetime_goals (owner_id);
create index on public.areas (owner_id);
create index on public.ratings (owner_id);
create index on public.ratings (area_id);
create index on public.wigs (area_id);
create index on public.leads (wig_id);
create index on public.leads (owner_id);
create index on public.leads (assignee);
create index on public.checkins (lead_id, date);
create index on public.checkins (user_id, date);
create index on public.lag_entries (wig_id);
create index on public.lag_entries (checkin_id);
create index on public.cheers (checkin_id);
create index on public.reviews (owner_id);

-- New account: create the one-per-user rows.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.settings (id) values (new.id);
  insert into public.email_tokens (user_id) values (new.id);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
