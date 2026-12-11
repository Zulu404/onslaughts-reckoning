-- Onslaught's Reckoning — guild registration schema
-- Run this once in the Supabase SQL editor (Dashboard -> SQL Editor -> New query).
-- Safe to re-run: every statement is idempotent.

-- ───────────────────────────────────────────────────────────────── tables ────

-- One row per Discord account that has ever signed in.
create table if not exists public.members (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null unique references auth.users (id) on delete cascade,
  discord_id       text not null unique,
  discord_username text,
  discord_avatar   text,
  -- Defaults to accepted: the guild is not vetting applications yet, so
  -- registering puts you straight on the roster. The column and the officer
  -- tooling remain so approval can be switched back on without a migration.
  status           text not null default 'accepted'
                     check (status in ('pending', 'accepted', 'rejected')),
  is_officer       boolean not null default false,
  officer_note     text,
  created_at       timestamptz not null default now(),
  last_seen_at     timestamptz not null default now()
);

-- Many characters per member. `planned` marks a character the player intends
-- to roll but has not created yet, so alts can be registered before launch.
create table if not exists public.characters (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references public.members (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 2 and 24),
  surname     text check (surname is null or char_length(btrim(surname)) <= 24),
  class       text not null check (class in (
                'Druid', 'Hunter', 'Mage', 'Paladin', 'Priest',
                'Rogue', 'Shaman', 'Warlock', 'Warrior')),
  role        text not null check (role in ('Tank', 'Heal', 'Damage')),
  professions text[] not null default '{}',
  is_main     boolean not null default false,
  planned     boolean not null default false,
  created_at  timestamptz not null default now()
);

-- A member can have at most one main. Enforced by the database rather than by
-- application code, so a double-submit cannot produce two mains.
create unique index if not exists characters_one_main_per_member
  on public.characters (member_id) where is_main;

create index if not exists characters_member_idx on public.characters (member_id);

-- ──────────────────────────────────────────────────────────────── helpers ────

-- The site calls these people admins; the column and function keep their
-- original officer name so no migration is needed.
--
-- SECURITY DEFINER so that policies on `members` can call it without
-- recursively triggering those same policies.
create or replace function public.is_officer()
  returns boolean
  language sql
  security definer
  stable
  set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.members
     where user_id = auth.uid() and is_officer
  );
$$;

-- ─────────────────────────────────────────────────────────────── triggers ────

-- Members may edit their own row, but not promote themselves to officer or
-- approve their own application. Silently restoring the old values keeps the
-- ordinary "update my profile" path working without special-casing it.
create or replace function public.guard_member_update()
  returns trigger
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  -- auth.uid() is NULL only on a trusted connection (the SQL editor or the
  -- service role). An end user always has one, and row level security already
  -- blocks anonymous updates, so gating on it keeps the first-officer
  -- bootstrap at the end of this file working. Checking unconditionally made
  -- that UPDATE silently revert, leaving the guild with no officers at all.
  if auth.uid() is not null and not public.is_officer() then
    new.is_officer   := old.is_officer;
    new.status       := old.status;
    new.officer_note := old.officer_note;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_member_update on public.members;
create trigger guard_member_update
  before update on public.members
  for each row execute function public.guard_member_update();

-- A brand new member is always pending and never an officer, whatever the
-- client sent. Promote the first officer by hand (see the end of this file).
create or replace function public.guard_member_insert()
  returns trigger
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  -- See guard_member_update: only constrain real end users.
  if auth.uid() is not null then
    new.is_officer   := false;
    new.status       := 'accepted';
    new.officer_note := null;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_member_insert on public.members;
create trigger guard_member_insert
  before insert on public.members
  for each row execute function public.guard_member_insert();

-- The first character a member registers becomes their main automatically.
create or replace function public.first_character_is_main()
  returns trigger
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.characters where member_id = new.member_id
  ) then
    new.is_main := true;
  else
    -- Changing main goes through set_main_character(), which clears the old
    -- one first. Forcing false here keeps the unique index from rejecting an
    -- otherwise valid insert.
    new.is_main := false;
  end if;
  return new;
end;
$$;

drop trigger if exists first_character_is_main on public.characters;
create trigger first_character_is_main
  before insert on public.characters
  for each row execute function public.first_character_is_main();

-- Deleting a main promotes the oldest remaining character, so a member is
-- never left with alts and no main.
create or replace function public.promote_after_main_delete()
  returns trigger
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if old.is_main then
    update public.characters
       set is_main = true
     where id = (
       select id from public.characters
        where member_id = old.member_id
        order by created_at
        limit 1
     );
  end if;
  return old;
end;
$$;

drop trigger if exists promote_after_main_delete on public.characters;
create trigger promote_after_main_delete
  after delete on public.characters
  for each row execute function public.promote_after_main_delete();

-- ──────────────────────────────────────────────────────────────────── rpc ────

-- Swapping main has to clear the previous main and set the new one in a single
-- transaction, or the unique index rejects the intermediate state.
create or replace function public.set_main_character(p_character_id uuid)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_member uuid;
begin
  -- Admins can set anyone's main, everyone else only their own.
  select m.id into v_member
    from public.members m
    join public.characters c on c.member_id = m.id
   where c.id = p_character_id
     and (m.user_id = auth.uid() or public.is_officer());

  if v_member is null then
    raise exception 'character not found or not yours';
  end if;

  update public.characters set is_main = false
   where member_id = v_member and is_main;

  update public.characters set is_main = true
   where id = p_character_id;
end;
$$;

-- Officers approve or reject. Kept as an RPC so the officer-only check lives
-- next to the write instead of relying on column grants.
create or replace function public.set_member_status(
    p_member_id uuid,
    p_status    text,
    p_note      text default null)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  if not public.is_officer() then
    raise exception 'officers only';
  end if;
  if p_status not in ('pending', 'accepted', 'rejected') then
    raise exception 'invalid status: %', p_status;
  end if;

  update public.members
     set status       = p_status,
         -- An empty string clears the note; only NULL leaves it untouched.
         officer_note = case
                          when p_note is null then officer_note
                          else nullif(btrim(p_note), '')
                        end
   where id = p_member_id;
end;
$$;

-- Any admin can grant or revoke admin, but never down to zero admins, or
-- the guild would need the SQL editor to get back in.
create or replace function public.set_admin(
    p_member_id uuid,
    p_is_admin  boolean)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  -- Locking every admin row first serialises concurrent changes: two admins
  -- demoting each other at the same moment cannot both pass the check below.
  -- The admin check comes after the lock so it sees the settled state.
  perform 1 from public.members where is_officer for update;

  if not public.is_officer() then
    raise exception 'admins only';
  end if;

  if not p_is_admin and not exists (
    select 1 from public.members where is_officer and id <> p_member_id
  ) then
    raise exception 'last admin';
  end if;

  update public.members set is_officer = p_is_admin where id = p_member_id;
  if not found then
    raise exception 'member not found';
  end if;
end;
$$;

-- Removes a player and, by cascade, all their characters. Their Discord
-- login is untouched, so they can sign in again and re-register.
create or replace function public.remove_member(p_member_id uuid)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_user uuid;
begin
  -- Same locking as set_admin, so this cannot race it to zero admins.
  perform 1 from public.members where is_officer for update;

  if not public.is_officer() then
    raise exception 'admins only';
  end if;

  select user_id into v_user from public.members where id = p_member_id;
  if v_user is null then
    raise exception 'member not found';
  end if;
  -- An admin removing themselves would be signed in with no profile and,
  -- if they were the last admin, leave nobody able to undo it.
  if v_user = auth.uid() then
    raise exception 'cannot remove yourself';
  end if;
  if not exists (
    select 1 from public.members where is_officer and id <> p_member_id
  ) then
    raise exception 'last admin';
  end if;

  delete from public.members where id = p_member_id;
end;
$$;

-- ──────────────────────────────────────────────────────────────────── rls ────

alter table public.members    enable row level security;
alter table public.characters enable row level security;

drop policy if exists members_select on public.members;
create policy members_select on public.members
  for select using (user_id = auth.uid() or public.is_officer());

drop policy if exists members_insert on public.members;
create policy members_insert on public.members
  for insert with check (user_id = auth.uid());

drop policy if exists members_update on public.members;
create policy members_update on public.members
  for update using (user_id = auth.uid() or public.is_officer());

drop policy if exists characters_select on public.characters;
create policy characters_select on public.characters
  for select using (
    member_id in (select id from public.members where user_id = auth.uid())
    or public.is_officer()
  );

drop policy if exists characters_insert on public.characters;
create policy characters_insert on public.characters
  for insert with check (
    member_id in (select id from public.members where user_id = auth.uid())
  );

drop policy if exists characters_update on public.characters;
create policy characters_update on public.characters
  for update using (
    member_id in (select id from public.members where user_id = auth.uid())
    or public.is_officer()
  );

drop policy if exists characters_delete on public.characters;
create policy characters_delete on public.characters
  for delete using (
    member_id in (select id from public.members where user_id = auth.uid())
    or public.is_officer()
  );

-- ─────────────────────────────────────────────────────────── public roster ────

-- The roster is public, but only for accepted members, and only the columns
-- below. This view is intentionally SECURITY DEFINER (the PostgreSQL default)
-- so it can read past the row level security above; that is what makes a
-- signed-out visitor able to see the roster and nothing else.
create or replace view public.roster as
  select c.id,
         c.member_id,
         c.name,
         c.surname,
         c.class,
         c.role,
         c.professions,
         c.is_main,
         c.planned,
         m.discord_username,
         m.discord_avatar
    from public.characters c
    join public.members m on m.id = c.member_id
   where m.status = 'accepted';

grant select on public.roster to anon, authenticated;

-- ──────────────────────────────────────────────────────────── recruitment ────

-- Open "jobs" shown on the home page. One listing per class and role, so the
-- same job cannot be posted twice. Public to read, admins only to change.
create table if not exists public.recruitment (
  id         uuid primary key default gen_random_uuid(),
  class      text not null check (class in (
               'Druid', 'Hunter', 'Mage', 'Paladin', 'Priest',
               'Rogue', 'Shaman', 'Warlock', 'Warrior')),
  role       text not null check (role in ('Tank', 'Heal', 'Damage')),
  priority   text not null default 'Medium'
               check (priority in ('High', 'Medium', 'Low')),
  note       text check (note is null or char_length(note) <= 140),
  created_at timestamptz not null default now(),
  unique (class, role)
);

alter table public.recruitment enable row level security;

drop policy if exists recruitment_select on public.recruitment;
create policy recruitment_select on public.recruitment
  for select using (true);

drop policy if exists recruitment_insert on public.recruitment;
create policy recruitment_insert on public.recruitment
  for insert with check (public.is_officer());

drop policy if exists recruitment_update on public.recruitment;
create policy recruitment_update on public.recruitment
  for update using (public.is_officer());

drop policy if exists recruitment_delete on public.recruitment;
create policy recruitment_delete on public.recruitment
  for delete using (public.is_officer());

grant select on public.recruitment to anon, authenticated;
grant insert, update, delete on public.recruitment to authenticated;

-- ────────────────────────────────────────────────────────────────── raids ────

-- A raid night. Admins create them; every signed-in member can read them.
-- Size decides how many parties the group builder offers: 10 = 2, 20 = 4,
-- 40 = 8, five players each, as in game.
create table if not exists public.raids (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(btrim(title)) between 2 and 60),
  size       smallint not null check (size in (10, 20, 40)),
  starts_at  timestamptz not null,
  note       text check (note is null or char_length(note) <= 280),
  created_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists raids_starts_at_idx on public.raids (starts_at);

-- One sign-up per player per raid, on one of their characters. `group_no` is
-- the party an admin put them in; null means not placed (the bench).
create table if not exists public.raid_signups (
  id           uuid primary key default gen_random_uuid(),
  raid_id      uuid not null references public.raids (id) on delete cascade,
  member_id    uuid not null references public.members (id) on delete cascade,
  character_id uuid not null references public.characters (id) on delete cascade,
  status       text not null check (status in ('Signed', 'Tentative', 'Absent')),
  group_no     smallint check (group_no between 1 and 8),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (raid_id, member_id)
);

create index if not exists raid_signups_raid_idx on public.raid_signups (raid_id);

alter table public.raids        enable row level security;
alter table public.raid_signups enable row level security;

-- Members only: a signed-out visitor sees nothing.
drop policy if exists raids_select on public.raids;
create policy raids_select on public.raids
  for select using (
    exists (select 1 from public.members where user_id = auth.uid())
  );

drop policy if exists raids_insert on public.raids;
create policy raids_insert on public.raids
  for insert with check (public.is_officer());

drop policy if exists raids_update on public.raids;
create policy raids_update on public.raids
  for update using (public.is_officer());

drop policy if exists raids_delete on public.raids;
create policy raids_delete on public.raids
  for delete using (public.is_officer());

drop policy if exists raid_signups_select on public.raid_signups;
create policy raid_signups_select on public.raid_signups
  for select using (
    exists (select 1 from public.members where user_id = auth.uid())
  );

grant select on public.raids, public.raid_signups to authenticated;
grant insert, update, delete on public.raids to authenticated;
-- No direct writes to sign-ups: they go through the functions below, so a
-- member cannot place themselves in a group or sign up someone else.

-- Everything the raid pages show about a sign-up, in one read. SECURITY
-- DEFINER (the view default) so members can see each other's characters here
-- without opening up the characters table; the where clause keeps it to
-- signed-in members, as the tables themselves are.
create or replace view public.raid_signup_details as
  select s.id,
         s.raid_id,
         s.member_id,
         s.character_id,
         s.status,
         s.group_no,
         s.created_at,
         c.name,
         c.class,
         c.role,
         m.discord_username
    from public.raid_signups s
    join public.characters c on c.id = s.character_id
    join public.members m on m.id = s.member_id
   where exists (select 1 from public.members where user_id = auth.uid());

revoke all on public.raid_signup_details from anon;
grant select on public.raid_signup_details to authenticated;

-- Sign up, or change an existing sign-up, for the calling player. Switching
-- character or answering Absent takes them out of their group, since the spot
-- was planned around the old answer.
create or replace function public.raid_sign_up(
  p_raid_id uuid, p_character_id uuid, p_status text
)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_member uuid;
begin
  select id into v_member from public.members where user_id = auth.uid();
  if v_member is null then
    raise exception 'not a member';
  end if;
  if p_status not in ('Signed', 'Tentative', 'Absent') then
    raise exception 'bad status';
  end if;
  if not exists (
    select 1 from public.characters
     where id = p_character_id and member_id = v_member
  ) then
    raise exception 'not your character';
  end if;
  -- An hour of grace so a late answer on the night still counts.
  if not exists (
    select 1 from public.raids
     where id = p_raid_id and starts_at > now() - interval '1 hour'
  ) then
    raise exception 'raid closed';
  end if;

  insert into public.raid_signups (raid_id, member_id, character_id, status)
  values (p_raid_id, v_member, p_character_id, p_status)
  on conflict (raid_id, member_id) do update
     set status       = excluded.status,
         character_id = excluded.character_id,
         group_no     = case
                          when excluded.status = 'Absent'
                            or excluded.character_id <> raid_signups.character_id
                          then null
                          else raid_signups.group_no
                        end,
         updated_at   = now();
end;
$$;

create or replace function public.raid_withdraw(p_raid_id uuid)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  delete from public.raid_signups
   where raid_id = p_raid_id
     and member_id = (select id from public.members where user_id = auth.uid());
end;
$$;

-- Admins only: replace every group placement for a raid in one go. Takes
-- {"<signup id>": <group number or null>}; anyone left out goes to the bench.
-- Checks each party holds at most five and fits the raid's size.
create or replace function public.set_raid_groups(p_raid_id uuid, p_groups jsonb)
  returns void
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
declare
  v_size  smallint;
  v_parties int;
begin
  if not public.is_officer() then
    raise exception 'admins only';
  end if;

  select size into v_size from public.raids where id = p_raid_id for update;
  if v_size is null then
    raise exception 'raid not found';
  end if;
  v_parties := v_size / 5;

  if exists (
    select 1 from jsonb_each(p_groups) e
     where jsonb_typeof(e.value) <> 'null'
       and (jsonb_typeof(e.value) <> 'number'
            or (e.value)::int not between 1 and v_parties)
  ) then
    raise exception 'bad group';
  end if;

  if exists (
    select 1 from jsonb_each(p_groups) e
     where jsonb_typeof(e.value) = 'number'
     group by (e.value)::int
    having count(*) > 5
  ) then
    raise exception 'group full';
  end if;

  update public.raid_signups s
     set group_no = case
                      when jsonb_typeof(p_groups -> s.id::text) = 'number'
                       and s.status <> 'Absent'
                      then (p_groups ->> s.id::text)::smallint
                      else null
                    end
   where s.raid_id = p_raid_id;
end;
$$;

-- Shrinking a raid (say 40 to 10) sends anyone in a party that no longer
-- exists back to the bench, so no one is left in an invisible group.
create or replace function public.bench_after_raid_resize()
  returns trigger
  language plpgsql
  security definer
  set search_path = public, pg_temp
as $$
begin
  update public.raid_signups
     set group_no = null
   where raid_id = new.id
     and group_no > new.size / 5;
  return new;
end;
$$;

drop trigger if exists raids_bench_after_resize on public.raids;
create trigger raids_bench_after_resize
  after update of size on public.raids
  for each row
  when (new.size < old.size)
  execute function public.bench_after_raid_resize();

revoke all on function public.raid_sign_up(uuid, uuid, text) from public, anon;
revoke all on function public.raid_withdraw(uuid) from public, anon;
revoke all on function public.set_raid_groups(uuid, jsonb) from public, anon;
grant execute on function public.raid_sign_up(uuid, uuid, text) to authenticated;
grant execute on function public.raid_withdraw(uuid) to authenticated;
grant execute on function public.set_raid_groups(uuid, jsonb) to authenticated;

-- ─────────────────────────────────────────────────────── first officer ────
-- Sign in through the site once, then run this with your own Discord username
-- to give yourself the officer view:
--
--   select id, discord_id, discord_username from public.members;
--
--   update public.members set is_officer = true, status = 'accepted'
--    where discord_id = '<your discord_id from that list>';
--
-- Keyed on discord_id because discord_username is nullable and not unique, so
-- it can silently match nobody, or two people at once.
--
-- The guard trigger above deliberately blocks this from the application, so
-- the SQL editor is the only way in. After that, officers accept everyone else
-- through the site.
