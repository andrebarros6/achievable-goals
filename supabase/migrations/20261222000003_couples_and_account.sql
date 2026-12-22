-- Inviting, joining and leaving a partner, and deleting an account.

create function public.create_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare c text; me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.couples where me in (member_a, member_b)) then raise exception 'already_linked'; end if;
  select code into c from public.couple_invites where created_by = me and expires_at > now();
  if c is not null then return c; end if;
  delete from public.couple_invites where created_by = me;
  c := encode(extensions.gen_random_bytes(12), 'hex');
  insert into public.couple_invites (code, created_by) values (c, me);
  update public.settings set couple_mode = true where id = me;
  return c;
end $$;

-- Who is inviting? Works before signing in, and only with a valid code.
create function public.invite_from(invite text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(p.name, ''), 'Your partner') from public.couple_invites i
  join public.profiles p on p.id = i.created_by where i.code = invite and i.expires_at > now()
$$;

create function public.accept_invite(invite text) returns void
language plpgsql security definer set search_path = '' as $$
declare other uuid; me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  delete from public.couple_invites where code = invite and expires_at > now() returning created_by into other;
  if other is null then raise exception 'invite_not_found'; end if;
  if other = me then raise exception 'own_invite'; end if;
  if exists (select 1 from public.couples where me in (member_a, member_b) or other in (member_a, member_b)) then
    raise exception 'already_linked';
  end if;
  insert into public.couples (member_a, member_b) values (other, me);
  delete from public.couple_invites where created_by = me;
  update public.settings set couple_mode = true where id in (me, other);
end $$;

-- Gives "receiver" their own private copy of a shared area owned by "giver".
create function private.copy_area(aid text, giver uuid, receiver uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s text := '~' || left(replace(gen_random_uuid()::text, '-', ''), 8);
begin
  insert into public.areas (id, owner_id, year, name, identity, sharing, active, position)
    select id || s, receiver, year, name, identity, 'private', active, position from public.areas where id = aid;
  insert into public.wigs (id, owner_id, area_id, lifetime_goal_id, title, from_value, to_value, unit, lag_type, start_date, deadline, obstacle, if_then, archived)
    select id || s, receiver, area_id || s, partner_goal_id, title, from_value, to_value, unit, lag_type, start_date, deadline, obstacle, if_then, archived
    from public.wigs where area_id = aid;
  insert into public.leads (id, owner_id, wig_id, assignee, everyone, kind, anchor, action, floor, part, remind_at, days, increment, floor_increment, status, pauses, start_date, grown_at, grow_asked_at)
    select l.id || s, receiver, l.wig_id || s, receiver, false, l.kind, l.anchor, l.action, l.floor, l.part, l.remind_at, l.days, l.increment, l.floor_increment, l.status, l.pauses, l.start_date, l.grown_at, l.grow_asked_at
    from public.leads l join public.wigs w on w.id = l.wig_id
    where w.area_id = aid and (l.everyone or l.assignee = receiver);
  insert into public.checkins (id, lead_id, user_id, date, result, done_at)
    select c.lead_id || s || ':' || receiver::text || ':' || c.date::text, c.lead_id || s, receiver, c.date, c.result, c.done_at
    from public.checkins c join public.leads l on l.id = c.lead_id join public.wigs w on w.id = l.wig_id
    where w.area_id = aid and c.user_id = receiver and (l.everyone or l.assignee = receiver);
  -- Every entry comes along, so both bars keep their total. Entries stay marked with who added them.
  insert into public.lag_entries (id, wig_id, user_id, date, value, note, checkin_id)
    select e.id || s, e.wig_id || s, e.user_id, e.date, e.value, e.note,
      case when c.id is not null and (l.everyone or l.assignee = receiver) then c.lead_id || s || ':' || receiver::text || ':' || c.date::text end
    from public.lag_entries e join public.wigs w on w.id = e.wig_id
    left join public.checkins c on c.id = e.checkin_id and c.user_id = receiver
    left join public.leads l on l.id = c.lead_id
    where w.area_id = aid;
  insert into public.ratings (id, owner_id, area_id, rating, date)
    select id || s, receiver, aid || s, rating, date from public.ratings where area_id = aid and owner_id = receiver;

  -- The giver keeps the original. Entries that came from the receiver's check-ins stay, unlinked from them.
  update public.lag_entries set checkin_id = null
    where wig_id in (select id from public.wigs where area_id = aid) and user_id = receiver;
  update public.leads set assignee = giver, everyone = false
    where everyone and wig_id in (select id from public.wigs where area_id = aid);
  update public.leads set assignee = giver, status = 'archived'
    where assignee = receiver and wig_id in (select id from public.wigs where area_id = aid);
  delete from public.ratings where area_id = aid and owner_id = receiver;
  update public.wigs set partner_goal_id = null, owner_id = giver where area_id = aid;
  update public.leads set owner_id = giver where wig_id in (select id from public.wigs where area_id = aid);
  update public.areas set sharing = 'private' where id = aid;
end $$;

create function private.unlink_couple(who uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.couples; a record;
begin
  delete from public.couples where who in (member_a, member_b) returning * into c;
  if c.id is null then return; end if;
  for a in select id, owner_id from public.areas where sharing = 'ours' and owner_id in (c.member_a, c.member_b) loop
    perform private.copy_area(a.id, a.owner_id, case when a.owner_id = c.member_a then c.member_b else c.member_a end);
  end loop;
  update public.areas set sharing = 'private' where owner_id in (c.member_a, c.member_b);
  update public.lifetime_goals set shown_to_partner = false, ours = false where owner_id in (c.member_a, c.member_b);
  update public.reviews set share_win = false where owner_id in (c.member_a, c.member_b);
  update public.settings set couple_mode = false where id in (c.member_a, c.member_b);
end $$;

create function public.leave_couple() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  perform private.unlink_couple(auth.uid());
end $$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  perform private.unlink_couple(auth.uid());
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function private.copy_area(text, uuid, uuid), private.unlink_couple(uuid) from public, anon, authenticated;
revoke execute on function public.create_invite(), public.accept_invite(text), public.leave_couple(), public.delete_my_account() from public, anon;
grant execute on function public.create_invite(), public.accept_invite(text), public.leave_couple(), public.delete_my_account() to authenticated;
revoke execute on function public.invite_from(text) from public;
grant execute on function public.invite_from(text) to anon, authenticated;
