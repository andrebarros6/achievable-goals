-- Who can read and write what. Helpers live in a schema the API does not expose.
create schema private;
grant usage on schema private to authenticated;

create function private.partner() returns uuid
language sql stable security definer set search_path = '' as $$
  select case when member_a = (select auth.uid()) then member_b else member_a end
  from public.couples where (select auth.uid()) in (member_a, member_b)
$$;

create function private.can_see_area(aid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.areas a where a.id = aid and (
    a.owner_id = (select auth.uid())
    or (a.sharing in ('cheer', 'ours') and a.owner_id = private.partner())))
$$;

create function private.can_edit_area(aid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.areas a where a.id = aid and (
    a.owner_id = (select auth.uid())
    or (a.sharing = 'ours' and a.owner_id = private.partner())))
$$;

create function private.can_see_wig(wid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.wigs w where w.id = wid and private.can_see_area(w.area_id))
$$;

create function private.can_edit_wig(wid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.wigs w where w.id = wid and private.can_edit_area(w.area_id))
$$;

create function private.can_see_lead(lid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.leads l where l.id = lid and (
    (l.wig_id is null and l.owner_id = (select auth.uid()))
    or private.can_see_wig(l.wig_id)))
$$;

-- May the signed-in user check this step in? Only their own steps, or steps for both.
create function private.can_do_lead(lid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.leads l where l.id = lid and (
    (l.wig_id is null and l.owner_id = (select auth.uid()))
    or (private.can_edit_wig(l.wig_id) and (l.everyone or l.assignee = (select auth.uid())))))
$$;

create function private.can_see_checkin(cid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.checkins c where c.id = cid and (
    c.user_id = (select auth.uid()) or private.can_see_lead(c.lead_id)))
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- A partner can edit a shared goal, but never take it over, move it or change who sees it.
-- This guards direct edits only: trusted functions such as leave_couple() run as the database owner.
create function private.guard_ownership() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if new.owner_id is distinct from old.owner_id then
    raise exception 'owner_id cannot change' using errcode = '42501';
  end if;
  if tg_table_name = 'areas' then
    if old.owner_id <> auth.uid() and (new.sharing <> old.sharing or new.active <> old.active or new.year <> old.year) then
      raise exception 'only the owner can change this' using errcode = '42501';
    end if;
  elsif tg_table_name = 'wigs' then
    if new.area_id <> old.area_id then
      raise exception 'a goal cannot move to another area' using errcode = '42501';
    end if;
    if old.owner_id <> auth.uid() and new.lifetime_goal_id is distinct from old.lifetime_goal_id then
      raise exception 'only the owner can change this' using errcode = '42501';
    end if;
  elsif tg_table_name = 'leads' then
    if new.wig_id is distinct from old.wig_id then
      raise exception 'a step cannot move to another goal' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger guard_ownership before update on public.areas for each row execute function private.guard_ownership();
create trigger guard_ownership before update on public.wigs for each row execute function private.guard_ownership();
create trigger guard_ownership before update on public.leads for each row execute function private.guard_ownership();

do $$
declare t text;
begin
  foreach t in array array['profiles','settings','couples','couple_invites','journeys','life_designs','lifetime_goals','plans',
    'areas','ratings','wigs','leads','checkins','lag_entries','cheers','reviews','email_log','email_tokens'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['journeys','life_designs','lifetime_goals','plans',
    'areas','ratings','wigs','leads','checkins','lag_entries','cheers','reviews'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant select, insert, update on public.profiles, public.settings to authenticated;
grant select, update (shared_vision) on public.couples to authenticated;
grant select on public.couple_invites to authenticated;

-- Rows only their owner can touch.
create policy own on public.settings for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own on public.journeys for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own on public.life_designs for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own on public.plans for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own on public.couple_invites for select to authenticated using (created_by = (select auth.uid()));
create policy own on public.ratings for all to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and private.can_see_area(area_id));

create policy see on public.profiles for select to authenticated using (id = (select auth.uid()) or id = (select private.partner()));
create policy ins on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy upd on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy members on public.couples for select to authenticated using ((select auth.uid()) in (member_a, member_b));
create policy vision on public.couples for update to authenticated using ((select auth.uid()) in (member_a, member_b));

create policy own on public.lifetime_goals for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy partner on public.lifetime_goals for select to authenticated using (shown_to_partner and owner_id = (select private.partner()));

create policy own on public.reviews for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy partner on public.reviews for select to authenticated using (share_win and owner_id = (select private.partner()));

-- Areas and everything under them follow the area's sharing level.
create policy see on public.areas for select to authenticated using (
  owner_id = (select auth.uid()) or (sharing in ('cheer', 'ours') and owner_id = (select private.partner())));
create policy ins on public.areas for insert to authenticated with check (owner_id = (select auth.uid()));
create policy upd on public.areas for update to authenticated using (
  owner_id = (select auth.uid()) or (sharing = 'ours' and owner_id = (select private.partner())));
create policy del on public.areas for delete to authenticated using (owner_id = (select auth.uid()));

create policy see on public.wigs for select to authenticated using (private.can_see_area(area_id));
create policy ins on public.wigs for insert to authenticated with check (owner_id = (select auth.uid()) and private.can_edit_area(area_id));
create policy upd on public.wigs for update to authenticated using (private.can_edit_area(area_id)) with check (private.can_edit_area(area_id));
create policy del on public.wigs for delete to authenticated using (private.can_edit_area(area_id));

create policy see on public.leads for select to authenticated using (
  case when wig_id is null then owner_id = (select auth.uid()) else private.can_see_wig(wig_id) end);
create policy ins on public.leads for insert to authenticated with check (
  owner_id = (select auth.uid()) and (wig_id is null or private.can_edit_wig(wig_id))
  and (assignee is null or assignee = (select auth.uid()) or assignee = (select private.partner())));
create policy upd on public.leads for update to authenticated using (
  case when wig_id is null then owner_id = (select auth.uid()) else private.can_edit_wig(wig_id) end)
  with check (
  (case when wig_id is null then owner_id = (select auth.uid()) else private.can_edit_wig(wig_id) end)
  and (assignee is null or assignee = (select auth.uid()) or assignee = (select private.partner())));
create policy del on public.leads for delete to authenticated using (
  case when wig_id is null then owner_id = (select auth.uid()) else private.can_edit_wig(wig_id) end);

create policy see on public.checkins for select to authenticated using (user_id = (select auth.uid()) or private.can_see_lead(lead_id));
create policy ins on public.checkins for insert to authenticated with check (user_id = (select auth.uid()) and private.can_do_lead(lead_id));
create policy upd on public.checkins for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.can_do_lead(lead_id));
create policy del on public.checkins for delete to authenticated using (user_id = (select auth.uid()));

create policy see on public.lag_entries for select to authenticated using (private.can_see_wig(wig_id));
create policy ins on public.lag_entries for insert to authenticated with check (user_id = (select auth.uid()) and private.can_edit_wig(wig_id));
create policy upd on public.lag_entries for update to authenticated using (user_id = (select auth.uid()) and private.can_edit_wig(wig_id))
  with check (user_id = (select auth.uid()) and private.can_edit_wig(wig_id));
create policy del on public.lag_entries for delete to authenticated using (user_id = (select auth.uid()));

create policy see on public.cheers for select to authenticated using (from_user = (select auth.uid()) or private.can_see_checkin(checkin_id));
create policy ins on public.cheers for insert to authenticated with check (from_user = (select auth.uid()) and private.can_see_checkin(checkin_id));
create policy upd on public.cheers for update to authenticated using (from_user = (select auth.uid())) with check (from_user = (select auth.uid()));
create policy del on public.cheers for delete to authenticated using (from_user = (select auth.uid()));
