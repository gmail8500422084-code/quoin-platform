-- =====================================================================
-- Quoin cloud schema (v2)  ·  run once in Supabase → SQL Editor
-- Safe to re-run: every statement is idempotent.
--
-- What this gives you
--   1. quoin_workspaces  one row per business (profile + records), synced from the app
--   2. quoin_members     who may open a business: owner / editor / viewer (team access)
--   3. quoin_shares      secure links so clients and vendors can open a quotation,
--                        invoice or purchase order WITHOUT creating an account
--   4. Row Level Security on all of it. Anonymous visitors can only call two
--      functions (quoin_get_share / quoin_respond_share) and only with a valid token.
-- =====================================================================

-- ---------- tables ----------------------------------------------------
create table if not exists public.quoin_workspaces (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null default 'My business',
  profile     jsonb not null default '{}'::jsonb,
  data        jsonb not null default '{}'::jsonb,
  rev         integer not null default 1,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.quoin_members (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.quoin_workspaces(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete cascade,
  email         text not null check (email = lower(email)),
  role          text not null,
  invited_by    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (workspace_id, email)
);
create index if not exists quoin_members_user_idx  on public.quoin_members(user_id);
create index if not exists quoin_members_email_idx on public.quoin_members(email);

create table if not exists public.quoin_shares (
  token         text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  workspace_id  uuid not null references public.quoin_workspaces(id) on delete cascade,
  kind          text not null check (kind in ('quote','invoice','purchase')),
  doc_id        text not null,
  snapshot      jsonb not null,
  status        text not null default 'sent',
  response      jsonb,
  responded_at  timestamptz,
  viewed_at     timestamptz,
  view_count    integer not null default 0,
  revoked       boolean not null default false,
  expires_at    timestamptz,
  recipient_email text,
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (workspace_id, kind, doc_id)
);
create index if not exists quoin_shares_ws_idx on public.quoin_shares(workspace_id);

-- v3 upgrades for projects that already ran the older schema (safe to repeat)
alter table public.quoin_shares add column if not exists recipient_email text;
create index if not exists quoin_shares_rcpt_idx on public.quoin_shares(recipient_email);
alter table public.quoin_members drop constraint if exists quoin_members_role_check;
alter table public.quoin_members add constraint quoin_members_role_check
  check (role in ('owner','editor','sales','accountant','viewer'));


-- ---------- v3 tables: activity history, suspension, platform admins ----
create table if not exists public.quoin_activity (
  id            bigint generated always as identity primary key,
  workspace_id  uuid not null references public.quoin_workspaces(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete set null,
  actor         text not null default '',
  action        text not null,
  entity        text not null default '',
  entity_id     text,
  label         text not null default '',
  detail        text,
  at            timestamptz not null default now()
);
create index if not exists quoin_activity_ws_idx on public.quoin_activity(workspace_id, at desc);

create table if not exists public.quoin_suspensions (
  workspace_id  uuid primary key references public.quoin_workspaces(id) on delete cascade,
  reason        text not null default '',
  by_email      text,
  at            timestamptz not null default now()
);
create table if not exists public.quoin_admins (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  created_at  timestamptz not null default now()
);
create table if not exists public.quoin_admin_log (
  id            bigint generated always as identity primary key,
  admin_id      uuid references auth.users(id) on delete set null,
  admin_email   text,
  action        text not null,
  workspace_id  uuid,
  detail        text,
  at            timestamptz not null default now()
);

-- ---------- helpers ---------------------------------------------------
-- SECURITY DEFINER so policies can ask "what is my role?" without recursion.
create or replace function public.quoin_role(ws uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from public.quoin_members
  where workspace_id = ws and user_id = auth.uid() limit 1
$$;

-- What each role may change. Mirrors the permission table in js/access.js.
create or replace function public.quoin_can_write(r text, k text)
returns boolean language sql immutable as $$
  select coalesce(case k
    when 'profile'   then r in ('owner','editor')
    when 'quotes'    then r in ('owner','editor','sales')
    when 'clients'   then r in ('owner','editor','sales')
    when 'catalog'   then r in ('owner','editor','sales')
    when 'invoices'  then r in ('owner','editor','accountant')
    when 'purchases' then r in ('owner','editor','accountant')
    when 'vendors'   then r in ('owner','editor','accountant')
    when 'gstFiled'  then r in ('owner','editor','accountant')
    else false end, false)
$$;
create or replace function public.quoin_can_share(ws uuid, k text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.quoin_can_write(public.quoin_role(ws),
    case k when 'quote' then 'quotes' when 'invoice' then 'invoices' when 'purchase' then 'purchases' else '-' end)
$$;
create or replace function public.quoin_is_suspended(ws uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.quoin_suspensions where workspace_id = ws)
$$;
create or replace function public.quoin_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.quoin_admins where user_id = auth.uid())
$$;

create or replace function public.quoin_touch()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists quoin_workspaces_touch on public.quoin_workspaces;
create trigger quoin_workspaces_touch before update on public.quoin_workspaces
  for each row execute function public.quoin_touch();
drop trigger if exists quoin_shares_touch on public.quoin_shares;
create trigger quoin_shares_touch before update on public.quoin_shares
  for each row execute function public.quoin_touch();

-- The creator automatically becomes the owner member.
create or replace function public.quoin_add_owner()
returns trigger language plpgsql security definer set search_path = public as $$
declare mail text;
begin
  select lower(email) into mail from auth.users where id = new.owner_id;
  insert into public.quoin_members(workspace_id, user_id, email, role, invited_by)
  values (new.id, new.owner_id, coalesce(mail, new.owner_id::text), 'owner', new.owner_id)
  on conflict (workspace_id, email) do nothing;
  return new;
end $$;
drop trigger if exists quoin_workspaces_owner on public.quoin_workspaces;
create trigger quoin_workspaces_owner after insert on public.quoin_workspaces
  for each row execute function public.quoin_add_owner();

-- Called by the app right after sign-in: links pending e-mail invitations to the user.
create or replace function public.quoin_claim_invites()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.quoin_members set user_id = auth.uid()
  where user_id is null and email = lower(coalesce(auth.jwt() ->> 'email', ''));
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- row level security ---------------------------------------
alter table public.quoin_workspaces enable row level security;
alter table public.quoin_members    enable row level security;
alter table public.quoin_shares     enable row level security;

drop policy if exists ws_select on public.quoin_workspaces;
create policy ws_select on public.quoin_workspaces for select to authenticated
  using (owner_id = auth.uid() or public.quoin_role(id) is not null);
drop policy if exists ws_insert on public.quoin_workspaces;
create policy ws_insert on public.quoin_workspaces for insert to authenticated
  with check (owner_id = auth.uid());
-- No UPDATE policy on purpose: every save goes through quoin_push_workspace(), which
-- applies the role rules (what each role may change) and writes the activity history.
drop policy if exists ws_update on public.quoin_workspaces;
drop policy if exists ws_delete on public.quoin_workspaces;
create policy ws_delete on public.quoin_workspaces for delete to authenticated
  using (public.quoin_role(id) = 'owner');

drop policy if exists mem_select on public.quoin_members;
create policy mem_select on public.quoin_members for select to authenticated
  using (public.quoin_role(workspace_id) is not null
         or email = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists mem_insert on public.quoin_members;
create policy mem_insert on public.quoin_members for insert to authenticated
  with check (public.quoin_role(workspace_id) = 'owner' and role in ('editor','sales','accountant','viewer'));
drop policy if exists mem_update on public.quoin_members;
create policy mem_update on public.quoin_members for update to authenticated
  using (public.quoin_role(workspace_id) = 'owner' and role <> 'owner')
  with check (public.quoin_role(workspace_id) = 'owner' and role in ('editor','sales','accountant','viewer'));
drop policy if exists mem_delete on public.quoin_members;
create policy mem_delete on public.quoin_members for delete to authenticated
  using (role <> 'owner' and (public.quoin_role(workspace_id) = 'owner' or user_id = auth.uid()));

drop policy if exists sh_select on public.quoin_shares;
create policy sh_select on public.quoin_shares for select to authenticated
  using (public.quoin_role(workspace_id) is not null);
drop policy if exists sh_insert on public.quoin_shares;
create policy sh_insert on public.quoin_shares for insert to authenticated
  with check (public.quoin_can_share(workspace_id, kind));
drop policy if exists sh_update on public.quoin_shares;
create policy sh_update on public.quoin_shares for update to authenticated
  using (public.quoin_can_share(workspace_id, kind))
  with check (public.quoin_can_share(workspace_id, kind));
drop policy if exists sh_delete on public.quoin_shares;
create policy sh_delete on public.quoin_shares for delete to authenticated
  using (public.quoin_can_share(workspace_id, kind));

-- Anonymous visitors get NO direct table access.
revoke all on public.quoin_workspaces, public.quoin_members, public.quoin_shares from anon;
grant select, insert, delete on public.quoin_workspaces to authenticated;
revoke update on public.quoin_workspaces from authenticated;
grant select, insert, update, delete on public.quoin_members, public.quoin_shares to authenticated;

-- ---------- public share portal (token = the key) ---------------------
create or replace function public.quoin_get_share(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.quoin_shares;
begin
  if p_token is null or length(p_token) < 32 then return null; end if;
  select * into s from public.quoin_shares where token = p_token;
  if not found or s.revoked or (s.expires_at is not null and s.expires_at < now())
     or public.quoin_is_suspended(s.workspace_id) then
    return null;
  end if;
  update public.quoin_shares set viewed_at = now(), view_count = view_count + 1
   where token = p_token;
  return jsonb_build_object(
    'kind', s.kind, 'status', s.status, 'snapshot', s.snapshot,
    'response', s.response, 'responded_at', s.responded_at, 'expires_at', s.expires_at);
end $$;

-- Actions allowed per document type:
--   quote    → accepted | declined | changes
--   invoice  → payment_reported
--   purchase → acknowledged | declined
create or replace function public.quoin_respond_share(
  p_token text, p_action text, p_note text default null, p_name text default null, p_extra jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.quoin_shares; ok boolean;
begin
  if p_token is null or length(p_token) < 32 then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  select * into s from public.quoin_shares where token = p_token for update;
  if not found or s.revoked or (s.expires_at is not null and s.expires_at < now())
     or public.quoin_is_suspended(s.workspace_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  ok := (s.kind = 'quote'    and p_action in ('accepted','declined','changes'))
     or (s.kind = 'invoice'  and p_action in ('payment_reported'))
     or (s.kind = 'purchase' and p_action in ('acknowledged','declined'));
  if not ok then return jsonb_build_object('ok', false, 'error', 'bad_action'); end if;
  if s.status = 'accepted' and s.kind = 'quote' and p_action <> 'accepted' then
    return jsonb_build_object('ok', false, 'error', 'already_final');
  end if;
  update public.quoin_shares set
    status = p_action,
    responded_at = now(),
    response = jsonb_build_object(
      'action', p_action,
      'note', left(coalesce(p_note, ''), 1000),
      'name', left(coalesce(p_name, ''), 120),
      'extra', case when jsonb_typeof(p_extra) = 'object' and length(p_extra::text) < 2000 then p_extra else '{}'::jsonb end,
      'at', now())
  where token = p_token;
  perform public.quoin_log(s.workspace_id, 'replied', s.kind, s.doc_id,
    public.quoin_label(s.snapshot->'doc', s.doc_id),
    p_action || case when coalesce(p_note,'') <> '' then ': ' || left(p_note, 120) else '' end,
    'Customer: ' || coalesce(nullif(left(p_name, 60), ''), 'no name given'));
  return jsonb_build_object('ok', true, 'status', p_action);
end $$;

revoke all on function public.quoin_get_share(text) from public;
revoke all on function public.quoin_respond_share(text, text, text, text, jsonb) from public;
grant execute on function public.quoin_get_share(text) to anon, authenticated;
grant execute on function public.quoin_respond_share(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.quoin_claim_invites() to authenticated;
grant execute on function public.quoin_role(uuid) to authenticated;


-- Delete my account (required by Google Play and the App Store).
-- Removes the signed-in user. Their businesses, members and share links go with them (ON DELETE CASCADE).
create or replace function public.quoin_delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.quoin_delete_my_account() from public, anon;
grant execute on function public.quoin_delete_my_account() to authenticated;


-- =====================================================================
-- v3: staff roles, activity history, client portal, Quoin Admin
-- =====================================================================

-- ---------- activity history (who changed what) ------------------------
alter table public.quoin_activity enable row level security;
drop policy if exists act_select on public.quoin_activity;
create policy act_select on public.quoin_activity for select to authenticated
  using (public.quoin_role(workspace_id) = 'owner');
revoke all on public.quoin_activity from anon;
revoke insert, update, delete on public.quoin_activity from authenticated;
grant select on public.quoin_activity to authenticated;

-- Tables the app never touches directly. Only the SECURITY DEFINER functions below read or write them.
alter table public.quoin_suspensions enable row level security;
alter table public.quoin_admins      enable row level security;
alter table public.quoin_admin_log   enable row level security;
revoke all on public.quoin_suspensions, public.quoin_admins, public.quoin_admin_log from anon, authenticated;

create or replace function public.quoin_log(
  ws uuid, p_action text, p_entity text, p_entity_id text, p_label text,
  p_detail text default null, p_actor text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.quoin_activity(workspace_id, user_id, actor, action, entity, entity_id, label, detail)
  values (ws, auth.uid(),
          coalesce(p_actor, nullif(lower(coalesce(auth.jwt() ->> 'email', '')), ''), 'system'),
          p_action, coalesce(p_entity, ''), p_entity_id, left(coalesce(p_label, ''), 200), left(p_detail, 300));
$$;
revoke all on function public.quoin_log(uuid, text, text, text, text, text, text) from public, anon, authenticated;

create or replace function public.quoin_label(e jsonb, fallback text)
returns text language sql immutable as $$
  select coalesce(nullif(concat_ws(' · ',
           nullif(e ->> 'no', ''),
           coalesce(nullif(e ->> 'name', ''), nullif(e ->> 'client', ''), nullif(e ->> 'v', ''),
                    nullif(e ->> 'cat', ''), nullif(e ->> 'desc', ''))), ''), fallback)
$$;

create or replace function public.quoin_log_diff(ws uuid, od jsonb, nd jsonb, op jsonb, np jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  k text; ent text; om jsonb; nm jsonb; oid text; e jsonb; o jsonb; act text; det text;
  n int := 0; total int := 0; cap constant int := 40;
  og jsonb; ng jsonb;
begin
  foreach k in array array['quotes','invoices','purchases','clients','vendors','catalog'] loop
    ent := case k when 'quotes' then 'quote' when 'invoices' then 'invoice' when 'purchases' then 'purchase'
                  when 'clients' then 'client' when 'vendors' then 'vendor' else 'item' end;
    select coalesce(jsonb_object_agg(x ->> 'id', x - 'share' - 'payReported'), '{}'::jsonb) into om
      from jsonb_array_elements(case when jsonb_typeof(od -> k) = 'array' then od -> k else '[]'::jsonb end) x
      where jsonb_typeof(x) = 'object' and x ? 'id';
    select coalesce(jsonb_object_agg(x ->> 'id', x - 'share' - 'payReported'), '{}'::jsonb) into nm
      from jsonb_array_elements(case when jsonb_typeof(nd -> k) = 'array' then nd -> k else '[]'::jsonb end) x
      where jsonb_typeof(x) = 'object' and x ? 'id';
    for oid, e in select key, value from jsonb_each(nm) loop
      o := om -> oid; act := null; det := null;
      if o is null then act := 'created';
      elsif o <> e then
        act := 'edited';
        if o ->> 'status' is distinct from e ->> 'status' then
          det := 'Status: ' || coalesce(o ->> 'status', 'none') || ' → ' || coalesce(e ->> 'status', 'none');
        elsif o -> 'pay' is distinct from e -> 'pay' then det := 'Payment details changed';
        end if;
      end if;
      if act is not null then
        total := total + 1;
        if n < cap then perform public.quoin_log(ws, act, ent, oid, public.quoin_label(e, oid), det); n := n + 1; end if;
      end if;
    end loop;
    for oid, o in select key, value from jsonb_each(om) loop
      if not (nm ? oid) then
        total := total + 1;
        if n < cap then perform public.quoin_log(ws, 'deleted', ent, oid, public.quoin_label(o, oid)); n := n + 1; end if;
      end if;
    end loop;
  end loop;

  og := case when jsonb_typeof(od -> 'gstFiled') = 'object' then od -> 'gstFiled' else '{}'::jsonb end;
  ng := case when jsonb_typeof(nd -> 'gstFiled') = 'object' then nd -> 'gstFiled' else '{}'::jsonb end;
  for oid in select jsonb_object_keys(ng) loop
    if not (og ? oid) then perform public.quoin_log(ws, 'filed', 'gst', oid, 'GST for ' || oid, 'Marked as filed'); end if;
  end loop;
  for oid in select jsonb_object_keys(og) loop
    if not (ng ? oid) then perform public.quoin_log(ws, 'edited', 'gst', oid, 'GST for ' || oid, 'Filed mark removed'); end if;
  end loop;

  if total > n then perform public.quoin_log(ws, 'edited', 'summary', null, '…and ' || (total - n) || ' more changes'); end if;
  if (op - 'logo') is distinct from (np - 'logo') then
    perform public.quoin_log(ws, 'edited', 'settings', null, 'Business settings');
  elsif op -> 'logo' is distinct from np -> 'logo' then
    perform public.quoin_log(ws, 'edited', 'settings', null, 'Business logo');
  end if;
end $$;
revoke all on function public.quoin_log_diff(uuid, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;

-- ---------- saving a business: role rules + history, one door -----------
create or replace function public.quoin_push_workspace(
  p_id uuid, p_rev integer, p_name text, p_profile jsonb, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  w public.quoin_workspaces; r text; nd jsonb; np jsonb; nn text; k text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into w from public.quoin_workspaces where id = p_id for update;
  if not found then return jsonb_build_object('gone', true); end if;
  r := public.quoin_role(p_id);
  if r is null or r = 'viewer' then raise exception 'Your role can only view this business.'; end if;
  if public.quoin_is_suspended(p_id) then
    raise exception 'This business is suspended. Please contact Quoin support.';
  end if;
  if w.rev <> p_rev then return jsonb_build_object('conflict', true); end if;
  if jsonb_typeof(p_data) is distinct from 'object' or jsonb_typeof(p_profile) is distinct from 'object' then
    raise exception 'Invalid data';
  end if;
  if length(p_data::text) > 15000000 then raise exception 'This business is too large to save. Export a backup and archive old records.'; end if;

  nd := w.data;
  foreach k in array array['quotes','invoices','purchases','clients','vendors','catalog','gstFiled'] loop
    if public.quoin_can_write(r, k) and p_data ? k then nd := jsonb_set(nd, array[k], p_data -> k, true); end if;
  end loop;
  if public.quoin_can_write(r, 'profile') then np := p_profile; nn := coalesce(nullif(p_name, ''), w.name);
  else np := w.profile; nn := w.name; end if;

  update public.quoin_workspaces set name = nn, profile = np, data = nd, rev = w.rev + 1 where id = p_id;
  perform public.quoin_log_diff(p_id, w.data, nd, w.profile, np);
  return jsonb_build_object('ok', true, 'rev', w.rev + 1);
end $$;
revoke all on function public.quoin_push_workspace(uuid, integer, text, jsonb, jsonb) from public, anon;
grant execute on function public.quoin_push_workspace(uuid, integer, text, jsonb, jsonb) to authenticated;

-- team and share-link events also go into the history
create or replace function public.quoin_members_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.role <> 'owner' then perform public.quoin_log(new.workspace_id, 'added', 'team', new.id::text, new.email, 'Role: ' || new.role); end if;
  elsif tg_op = 'UPDATE' then
    if new.role is distinct from old.role then perform public.quoin_log(new.workspace_id, 'changed', 'team', new.id::text, new.email, 'Role: ' || old.role || ' → ' || new.role); end if;
  elsif tg_op = 'DELETE' then
    if old.role <> 'owner' and exists (select 1 from public.quoin_workspaces where id = old.workspace_id) then
      perform public.quoin_log(old.workspace_id, 'removed', 'team', old.id::text, old.email, 'Was ' || old.role);
    end if;
  end if;
  return null;
end $$;
drop trigger if exists quoin_members_log_t on public.quoin_members;
create trigger quoin_members_log_t after insert or update or delete on public.quoin_members
  for each row execute function public.quoin_members_log();

create or replace function public.quoin_shares_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.quoin_log(new.workspace_id, 'shared', new.kind, new.doc_id, public.quoin_label(new.snapshot -> 'doc', new.doc_id), 'Link created');
  elsif new.revoked and not old.revoked then
    perform public.quoin_log(new.workspace_id, 'stopped', new.kind, new.doc_id, public.quoin_label(new.snapshot -> 'doc', new.doc_id), 'Link stopped');
  elsif new.snapshot is distinct from old.snapshot then
    perform public.quoin_log(new.workspace_id, 'shared', new.kind, new.doc_id, public.quoin_label(new.snapshot -> 'doc', new.doc_id), 'Link updated');
  end if;
  return null;
end $$;
drop trigger if exists quoin_shares_log_t on public.quoin_shares;
create trigger quoin_shares_log_t after insert or update of snapshot, revoked on public.quoin_shares
  for each row execute function public.quoin_shares_log();

-- ---------- client and vendor portal ----------------------------------
-- A signed-in client or vendor sees every document that was sent to their (confirmed) e-mail address.
create or replace function public.quoin_my_documents()
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare mail text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null or mail = '' then raise exception 'Sign in first'; end if;
  if not exists (select 1 from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null) then
    raise exception 'Please confirm your email address first.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'token', s.token, 'kind', s.kind, 'status', s.status, 'biz_id', s.workspace_id,
      'created_at', s.created_at, 'responded_at', s.responded_at,
      'doc', s.snapshot -> 'doc', 'biz', (s.snapshot -> 'biz') - 'logo') order by s.created_at desc)
    from public.quoin_shares s
    where s.recipient_email = mail and not s.revoked
      and (s.expires_at is null or s.expires_at > now())
      and not exists (select 1 from public.quoin_suspensions z where z.workspace_id = s.workspace_id)
  ), '[]'::jsonb);
end $$;
revoke all on function public.quoin_my_documents() from public, anon;
grant execute on function public.quoin_my_documents() to authenticated;

-- ---------- Quoin Admin (platform staff) -------------------------------
-- Admins are added ONLY from the Supabase SQL editor (see docs). They see counts and
-- business names, never quotations, invoices or customer details.
create or replace function public.quoin_len(j jsonb)
returns integer language sql immutable as $$
  select case when jsonb_typeof(j) = 'array' then jsonb_array_length(j) else 0 end
$$;

create or replace function public.quoin_admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.quoin_is_admin() then raise exception 'Not allowed'; end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'businesses', (select count(*) from public.quoin_workspaces),
    'new_businesses_30d', (select count(*) from public.quoin_workspaces where created_at > now() - interval '30 days'),
    'suspended', (select count(*) from public.quoin_suspensions),
    'members', (select count(*) from public.quoin_members where role <> 'owner'),
    'quotes', (select coalesce(sum(public.quoin_len(data -> 'quotes')), 0) from public.quoin_workspaces),
    'invoices', (select coalesce(sum(public.quoin_len(data -> 'invoices')), 0) from public.quoin_workspaces),
    'purchases', (select coalesce(sum(public.quoin_len(data -> 'purchases')), 0) from public.quoin_workspaces),
    'links', (select count(*) from public.quoin_shares),
    'replies', (select count(*) from public.quoin_shares where responded_at is not null));
end $$;

create or replace function public.quoin_admin_businesses(p_search text default '', p_limit integer default 50, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare q text := '%' || replace(replace(coalesce(p_search, ''), '%', ''), '_', '') || '%';
begin
  if not public.quoin_is_admin() then raise exception 'Not allowed'; end if;
  return coalesce((select jsonb_agg(t.x) from (
    select jsonb_build_object(
      'id', w.id, 'name', w.name,
      'owner_email', (select lower(u.email) from auth.users u where u.id = w.owner_id),
      'members', (select count(*) from public.quoin_members m where m.workspace_id = w.id),
      'quotes', public.quoin_len(w.data -> 'quotes'), 'invoices', public.quoin_len(w.data -> 'invoices'),
      'purchases', public.quoin_len(w.data -> 'purchases'), 'clients', public.quoin_len(w.data -> 'clients'),
      'vendors', public.quoin_len(w.data -> 'vendors'),
      'links', (select count(*) from public.quoin_shares s where s.workspace_id = w.id),
      'created_at', w.created_at, 'updated_at', w.updated_at,
      'suspended', exists (select 1 from public.quoin_suspensions z where z.workspace_id = w.id),
      'reason', (select z.reason from public.quoin_suspensions z where z.workspace_id = w.id)) as x
    from public.quoin_workspaces w
    where p_search is null or p_search = ''
       or w.name ilike q
       or exists (select 1 from auth.users u where u.id = w.owner_id and u.email ilike q)
    order by w.created_at desc
    limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0)) t), '[]'::jsonb);
end $$;

create or replace function public.quoin_admin_set_suspended(p_ws uuid, p_suspend boolean, p_reason text default '')
returns void language plpgsql security definer set search_path = public, auth as $$
declare me text;
begin
  if not public.quoin_is_admin() then raise exception 'Not allowed'; end if;
  if not exists (select 1 from public.quoin_workspaces where id = p_ws) then raise exception 'Business not found'; end if;
  select lower(email) into me from auth.users where id = auth.uid();
  if p_suspend then
    if coalesce(trim(p_reason), '') = '' then raise exception 'Give a reason. The owner will see it.'; end if;
    insert into public.quoin_suspensions(workspace_id, reason, by_email) values (p_ws, left(p_reason, 300), me)
      on conflict (workspace_id) do update set reason = excluded.reason, by_email = excluded.by_email, at = now();
  else
    delete from public.quoin_suspensions where workspace_id = p_ws;
  end if;
  insert into public.quoin_admin_log(admin_id, admin_email, action, workspace_id, detail)
    values (auth.uid(), me, case when p_suspend then 'suspend' else 'restore' end, p_ws, left(p_reason, 300));
  perform public.quoin_log(p_ws, case when p_suspend then 'suspended' else 'restored' end, 'business', p_ws::text,
    'Quoin support', left(p_reason, 300), 'Quoin support');
end $$;

create or replace function public.quoin_admin_log_list(p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.quoin_is_admin() then raise exception 'Not allowed'; end if;
  return coalesce((select jsonb_agg(to_jsonb(t)) from (
    select l.id, l.admin_email, l.action, l.workspace_id, l.detail, l.at,
           (select w.name from public.quoin_workspaces w where w.id = l.workspace_id) as business
    from public.quoin_admin_log l order by l.at desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) t), '[]'::jsonb);
end $$;

-- Owners can read why their business was suspended.
create or replace function public.quoin_suspension_of(p_ws uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(z) - 'by_email' from public.quoin_suspensions z
  where z.workspace_id = p_ws and public.quoin_role(p_ws) is not null
$$;

revoke all on function public.quoin_admin_overview(), public.quoin_admin_businesses(text, integer, integer),
  public.quoin_admin_set_suspended(uuid, boolean, text), public.quoin_admin_log_list(integer),
  public.quoin_suspension_of(uuid) from public, anon;
grant execute on function public.quoin_is_admin(), public.quoin_admin_overview(), public.quoin_admin_businesses(text, integer, integer),
  public.quoin_admin_set_suspended(uuid, boolean, text), public.quoin_admin_log_list(integer),
  public.quoin_suspension_of(uuid) to authenticated;
revoke all on function public.quoin_is_admin() from anon, public;
revoke all on function public.quoin_can_share(uuid, text), public.quoin_is_suspended(uuid) from public, anon;
grant execute on function public.quoin_can_share(uuid, text), public.quoin_is_suspended(uuid) to authenticated;
grant execute on function public.quoin_can_write(text, text), public.quoin_label(jsonb, text), public.quoin_len(jsonb) to authenticated;
