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
  role          text not null check (role in ('owner','editor','viewer')),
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
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (workspace_id, kind, doc_id)
);
create index if not exists quoin_shares_ws_idx on public.quoin_shares(workspace_id);

-- ---------- helpers ---------------------------------------------------
-- SECURITY DEFINER so policies can ask "what is my role?" without recursion.
create or replace function public.quoin_role(ws uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from public.quoin_members
  where workspace_id = ws and user_id = auth.uid() limit 1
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
drop policy if exists ws_update on public.quoin_workspaces;
create policy ws_update on public.quoin_workspaces for update to authenticated
  using (public.quoin_role(id) in ('owner','editor'))
  with check (public.quoin_role(id) in ('owner','editor'));
drop policy if exists ws_delete on public.quoin_workspaces;
create policy ws_delete on public.quoin_workspaces for delete to authenticated
  using (public.quoin_role(id) = 'owner');

drop policy if exists mem_select on public.quoin_members;
create policy mem_select on public.quoin_members for select to authenticated
  using (public.quoin_role(workspace_id) is not null
         or email = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists mem_insert on public.quoin_members;
create policy mem_insert on public.quoin_members for insert to authenticated
  with check (public.quoin_role(workspace_id) = 'owner' and role in ('editor','viewer'));
drop policy if exists mem_update on public.quoin_members;
create policy mem_update on public.quoin_members for update to authenticated
  using (public.quoin_role(workspace_id) = 'owner' and role <> 'owner')
  with check (public.quoin_role(workspace_id) = 'owner' and role in ('editor','viewer'));
drop policy if exists mem_delete on public.quoin_members;
create policy mem_delete on public.quoin_members for delete to authenticated
  using (role <> 'owner' and (public.quoin_role(workspace_id) = 'owner' or user_id = auth.uid()));

drop policy if exists sh_select on public.quoin_shares;
create policy sh_select on public.quoin_shares for select to authenticated
  using (public.quoin_role(workspace_id) is not null);
drop policy if exists sh_insert on public.quoin_shares;
create policy sh_insert on public.quoin_shares for insert to authenticated
  with check (public.quoin_role(workspace_id) in ('owner','editor'));
drop policy if exists sh_update on public.quoin_shares;
create policy sh_update on public.quoin_shares for update to authenticated
  using (public.quoin_role(workspace_id) in ('owner','editor'))
  with check (public.quoin_role(workspace_id) in ('owner','editor'));
drop policy if exists sh_delete on public.quoin_shares;
create policy sh_delete on public.quoin_shares for delete to authenticated
  using (public.quoin_role(workspace_id) in ('owner','editor'));

-- Anonymous visitors get NO direct table access.
revoke all on public.quoin_workspaces, public.quoin_members, public.quoin_shares from anon;
grant select, insert, update, delete on public.quoin_workspaces, public.quoin_members, public.quoin_shares to authenticated;

-- ---------- public share portal (token = the key) ---------------------
create or replace function public.quoin_get_share(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.quoin_shares;
begin
  if p_token is null or length(p_token) < 32 then return null; end if;
  select * into s from public.quoin_shares where token = p_token;
  if not found or s.revoked or (s.expires_at is not null and s.expires_at < now()) then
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
  if not found or s.revoked or (s.expires_at is not null and s.expires_at < now()) then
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
  return jsonb_build_object('ok', true, 'status', p_action);
end $$;

revoke all on function public.quoin_get_share(text) from public;
revoke all on function public.quoin_respond_share(text, text, text, text, jsonb) from public;
grant execute on function public.quoin_get_share(text) to anon, authenticated;
grant execute on function public.quoin_respond_share(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.quoin_claim_invites() to authenticated;
grant execute on function public.quoin_role(uuid) to authenticated;
