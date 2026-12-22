-- Which emails are due right now. The send-emails function calls claim_emails() every 15 minutes.

-- How many scheduled days in a row, ending on "upto", were missed. The start day never counts as a miss.
create function private.miss_run(l public.leads, who uuid, upto date) returns int
language plpgsql stable security definer set search_path = '' as $$
declare d date := upto; n int := 0; r text;
begin
  while d > l.start_date and d > upto - 60 loop
    if extract(dow from d)::int = any (l.days) and not exists (
      select 1 from jsonb_array_elements(l.pauses) p where d between (p->>'from')::date and (p->>'to')::date
    ) then
      r := null;
      select result into r from public.checkins where lead_id = l.id and user_id = who and date = d;
      if r in ('full', 'floor') then return n; end if;
      if r is null then n := n + 1; end if;  -- a planned rest day is neither a miss nor a comeback
    end if;
    d := d - 1;
  end loop;
  return n;
end $$;

create function private.is_planned(l public.leads, d date) returns boolean
language sql stable set search_path = '' as $$
  select l.status = 'active' and d >= l.start_date and extract(dow from d)::int = any (l.days)
    and not exists (select 1 from jsonb_array_elements(l.pauses) p where d between (p->>'from')::date and (p->>'to')::date)
$$;

create function private.due_emails(at timestamptz)
returns table (user_id uuid, kind text, local_date date, data jsonb)
language sql stable security definer set search_path = '' as $$
  with people as (
    select s.*, (at at time zone s.timezone)::date as today, (at at time zone s.timezone)::time as clock
    from public.settings s
    where s.emails_paused_until is null or (at at time zone s.timezone)::date >= s.emails_paused_until
  ),
  journey as (
    select p.id, p.today, j.pace,
      (select min(n) from generate_series(1, 7) n where not j.days_done ? n::text) as stage,
      greatest(j.started_on, (select max(v::date) from jsonb_each_text(j.days_done) e(k, v))) as last_day,
      exists (select 1 from public.leads l join public.checkins c on c.lead_id = l.id
        where l.owner_id = p.id and l.kind = 'reflect' and c.date = p.today - 1 and c.result <> 'skipped') as came_yesterday
    from people p join public.journeys j on j.id = p.id
    where p.journey_emails and j.pace = 'deep' and j.committed_at is null
      and p.clock - j.reflect_time between interval '0' and interval '2 hours'
  ),
  steps as (
    select p.id, p.today, p.clock, l.remind_at, l.anchor, l.action, l.floor, private.miss_run(l, p.id, p.today - 1) as run
    from people p
    join public.areas a on a.owner_id = p.id
      or (a.sharing = 'ours' and a.owner_id = (select case when c.member_a = p.id then c.member_b else c.member_a end
        from public.couples c where p.id in (c.member_a, c.member_b)))
    join public.wigs w on w.area_id = a.id and not w.archived
    join public.leads l on l.wig_id = w.id and l.kind = 'step' and (l.everyone or l.assignee = p.id)
    where p.reminder_emails and a.active and private.is_planned(l, p.today)
      and not exists (select 1 from public.checkins c where c.lead_id = l.id and c.user_id = p.id and c.date = p.today)
  )
  select id, 'journey', today, jsonb_build_object('stage', stage, 'idle', today - last_day, 'floor', not came_yesterday and today - last_day > 1)
    from journey where stage is not null and last_day < today and today - last_day <= 14
  union all
  select id, 'missed', today, jsonb_build_object('steps',
      jsonb_agg(jsonb_build_object('anchor', anchor, 'action', action, 'floor', floor, 'run', run) order by remind_at))
    from steps where run in (1, 2) group by id, today, clock
    having clock - min(remind_at) between interval '0' and interval '2 hours'
  union all
  select p.id, 'review', p.today, '{}'::jsonb from people p
    where p.reminder_emails and extract(dow from p.today)::int = p.review_day
      and p.clock between '17:00' and '19:00'
      and exists (select 1 from public.leads l where l.kind = 'step' and l.status = 'active' and l.start_date < p.today and (l.owner_id = p.id or l.assignee = p.id))
      and not exists (select 1 from public.reviews r where r.owner_id = p.id and r.date = p.today)
$$;

-- Claims due emails so two runs never send the same one twice.
create function public.claim_emails(at timestamptz default now(), max_rows int default 100)
returns table (user_id uuid, kind text, local_date date, data jsonb, email text, name text, token text)
language sql volatile security definer set search_path = '' as $$
  with claimed as (
    insert into public.email_log (user_id, kind, date)
      select d.user_id, d.kind, d.local_date from private.due_emails(at) d
      where not exists (select 1 from public.email_log g where g.user_id = d.user_id and g.kind = d.kind and g.date = d.local_date)
      limit max_rows
    on conflict do nothing returning email_log.user_id, email_log.kind, email_log.date
  )
  select c.user_id, c.kind, c.date, d.data, u.email::text, p.name, t.token
  from claimed c
  join private.due_emails(at) d on d.user_id = c.user_id and d.kind = c.kind
  join auth.users u on u.id = c.user_id
  join public.profiles p on p.id = c.user_id
  join public.email_tokens t on t.user_id = c.user_id
$$;

create function public.release_email(who uuid, what text, day date) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.email_log where user_id = who and kind = what and date = day
$$;

-- The links at the bottom of every email. They work without signing in.
create function public.email_action(link_token text, what text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare who uuid;
begin
  select user_id into who from public.email_tokens where token = link_token;
  if who is null then return false; end if;
  if what = 'pause' then
    update public.settings set emails_paused_until = (now() at time zone timezone)::date + 3 where id = who;
  elsif what = 'stop' then
    update public.settings set journey_emails = false, reminder_emails = false where id = who;
  else return false;
  end if;
  return true;
end $$;

-- A wrong timezone would break the whole run, so refuse it here.
create function private.check_timezone() returns trigger language plpgsql set search_path = '' as $$
begin
  perform now() at time zone new.timezone;
  return new;
exception when invalid_parameter_value then
  new.timezone := 'UTC';
  return new;
end $$;
create trigger timezone before insert or update of timezone on public.settings
  for each row execute function private.check_timezone();

revoke execute on all functions in schema private from public, anon;
revoke execute on function private.miss_run(public.leads, uuid, date), private.is_planned(public.leads, date), private.due_emails(timestamptz) from authenticated;
revoke execute on function public.claim_emails(timestamptz, int), public.release_email(uuid, text, date) from public, anon, authenticated;
grant execute on function public.claim_emails(timestamptz, int), public.release_email(uuid, text, date) to service_role;
revoke execute on function public.email_action(text, text) from public;
grant execute on function public.email_action(text, text) to anon, authenticated;
