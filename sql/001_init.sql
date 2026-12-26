-- Year Jar: schema, row-level security and photo storage.
-- Run once in the Supabase SQL editor of the Year Jar project.
--
-- Who is who:
--   * Every phone signs in anonymously (no email, no password).
--   * A "person" is the profile friends see. A device row links a phone's
--     anonymous login to its person. The person's secret key (only its hash is
--     stored) links a new phone to the same person.
--   * A "group" is a jar: one crew, one year. Members see everything in it;
--     nobody else sees anything.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- People and devices
-- ---------------------------------------------------------------------------
create table public.people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 30),
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now()
);

create table public.person_keys (
  person_id uuid primary key references public.people(id) on delete cascade,
  key_hash text not null unique
);

create table public.devices (
  auth_uid uuid primary key references auth.users(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index devices_person_idx on public.devices(person_id);

-- One-time passes. iPhones keep Home Screen apps apart from Safari, so the app
-- hands a pass across when someone adds it to their Home Screen. Only a hash
-- is stored; each works once, for a day.
create table public.links (
  token_hash text primary key,
  person_id uuid not null references public.people(id) on delete cascade,
  expires_at timestamptz not null
);
create index links_person_idx on public.links(person_id);

-- ---------------------------------------------------------------------------
-- Jars (groups) and members
-- ---------------------------------------------------------------------------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  year int not null check (year between 2025 and 2100),
  invite_code text not null unique,
  reveal_at timestamptz not null,
  hide_until_posted boolean not null default true,
  created_by uuid references public.people(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.members (
  group_id uuid not null references public.groups(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, person_id)
);
create index members_person_idx on public.members(person_id);

-- ---------------------------------------------------------------------------
-- Helpers used by the policies. SECURITY DEFINER so they can look at devices
-- and members without tripping over those tables' own policies.
-- ---------------------------------------------------------------------------
create or replace function public.my_person() returns uuid
language sql stable security definer set search_path = '' as $$
  select d.person_id from public.devices d where d.auth_uid = auth.uid()
$$;

create or replace function public.is_member(p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    join public.devices d on d.person_id = m.person_id
    where m.group_id = p_group and d.auth_uid = auth.uid())
$$;

create or replace function public.is_owner(p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    join public.devices d on d.person_id = m.person_id
    where m.group_id = p_group and m.role = 'owner' and d.auth_uid = auth.uid())
$$;

create or replace function public.shares_group(p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members mine
    join public.devices d on d.person_id = mine.person_id
    join public.members theirs on theirs.group_id = mine.group_id
    where d.auth_uid = auth.uid() and theirs.person_id = p_person)
$$;

-- Storage paths start with the group id as text; compare as text so a bad
-- path can never raise a cast error inside a policy.
create or replace function public.is_member_folder(p_folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    join public.devices d on d.person_id = m.person_id
    where m.group_id::text = p_folder and d.auth_uid = auth.uid())
$$;

create or replace function public.is_owner_folder(p_folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    join public.devices d on d.person_id = m.person_id
    where m.group_id::text = p_folder and m.role = 'owner' and d.auth_uid = auth.uid())
$$;

-- ---------------------------------------------------------------------------
-- Moments: one per person per day per jar
-- ---------------------------------------------------------------------------
create table public.moments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  person_id uuid not null default public.my_person() references public.people(id) on delete cascade,
  day date not null,
  caption text not null default '' check (char_length(caption) <= 500),
  prompt text check (char_length(prompt) <= 200),
  vibe smallint check (vibe between 1 and 5),
  photo_path text,
  thumb_path text,
  photo_w int check (photo_w between 1 and 10000),
  photo_h int check (photo_h between 1 and 10000),
  bg smallint check (bg between 0 and 11),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, person_id, day),
  check (photo_path is not null or char_length(btrim(caption)) > 0)
);
create index moments_group_day_idx on public.moments(group_id, day);

create table public.reactions (
  moment_id uuid not null references public.moments(id) on delete cascade,
  person_id uuid not null default public.my_person() references public.people(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (moment_id, person_id)
);
create index reactions_group_idx on public.reactions(group_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references public.moments(id) on delete cascade,
  person_id uuid not null default public.my_person() references public.people(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index comments_moment_idx on public.comments(moment_id);
create index comments_group_idx on public.comments(group_id);

-- ---------------------------------------------------------------------------
-- The jar's extras: sealed notes and predictions, the bucket list, votes
-- ---------------------------------------------------------------------------
create table public.capsules (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  person_id uuid not null default public.my_person() references public.people(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note', 'prediction')),
  to_self boolean not null default false,
  question text check (char_length(question) <= 200),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  opens_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index capsules_group_idx on public.capsules(group_id);

create table public.bucket (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  added_by uuid default public.my_person() references public.people(id) on delete set null,
  done_at timestamptz,
  done_by uuid references public.people(id) on delete set null,
  moment_id uuid references public.moments(id) on delete set null,
  created_at timestamptz not null default now()
);
create index bucket_group_idx on public.bucket(group_id);

create table public.votes (
  group_id uuid not null references public.groups(id) on delete cascade,
  period text not null check (period ~ '^[0-9]{4}(-[0-9]{2})?$'),
  voter uuid not null default public.my_person() references public.people(id) on delete cascade,
  moment_id uuid not null references public.moments(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, period, voter)
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create or replace function public.moments_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  g_year int;
  prefix text;
begin
  if tg_op = 'UPDATE' then
    new.group_id := old.group_id;
    new.person_id := old.person_id;
    new.day := old.day;
    new.created_at := old.created_at;
  end if;
  select g.year into g_year from public.groups g where g.id = new.group_id;
  if g_year is null then
    raise exception 'That jar doesn''t exist';
  end if;
  if new.day < make_date(g_year - 1, 12, 1) or new.day > make_date(g_year, 12, 31) then
    raise exception 'That day is outside this jar''s year';
  end if;
  if new.day > (now() at time zone 'utc')::date + 1 then
    raise exception 'That day hasn''t happened yet';
  end if;
  prefix := new.group_id::text || '/' || new.person_id::text || '/';
  if new.photo_path is not null and left(new.photo_path, char_length(prefix)) <> prefix then
    raise exception 'Bad photo path';
  end if;
  if new.thumb_path is not null and left(new.thumb_path, char_length(prefix)) <> prefix then
    raise exception 'Bad photo path';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger moments_guard before insert or update on public.moments
for each row execute function public.moments_guard();

-- Reactions and comments copy their jar from the moment, so the client can't
-- file them under a different jar.
create or replace function public.take_group_from_moment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select m.group_id into new.group_id from public.moments m where m.id = new.moment_id;
  if new.group_id is null then
    raise exception 'That moment doesn''t exist';
  end if;
  return new;
end $$;

create trigger reactions_group before insert or update on public.reactions
for each row execute function public.take_group_from_moment();
create trigger comments_group before insert or update on public.comments
for each row execute function public.take_group_from_moment();

-- Ticking a bucket-list item stamps who did it; unticking clears it.
create or replace function public.bucket_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.group_id := old.group_id;
    new.added_by := old.added_by;
    new.created_at := old.created_at;
    if new.done_at is not null and old.done_at is null then
      new.done_by := public.my_person();
    elsif new.done_at is null then
      new.done_by := null;
      new.moment_id := null;
    end if;
  end if;
  return new;
end $$;

create trigger bucket_stamp before update on public.bucket
for each row execute function public.bucket_stamp();

-- Predictions open when the jar opens, even if the owner moves that date.
create or replace function public.groups_sync_reveal() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.reveal_at is distinct from old.reveal_at then
    update public.capsules c set opens_at = new.reveal_at
    where c.group_id = new.id and c.kind = 'prediction' and c.opens_at > now();
  end if;
  return new;
end $$;

create trigger groups_sync_reveal after update on public.groups
for each row execute function public.groups_sync_reveal();

-- ---------------------------------------------------------------------------
-- Functions the app calls
-- ---------------------------------------------------------------------------
create or replace function public.norm_key(p_key text) returns text
language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(p_key, ''), '[^A-Za-z0-9]', '', 'g'))
$$;

create or replace function public.hash_key(p_key text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(public.norm_key(p_key), 'sha256'), 'hex')
$$;

create or replace function public.gen_code(n int) returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  bytes bytea := extensions.gen_random_bytes(n);
  s text := '';
begin
  for i in 0..n - 1 loop
    s := s || substr(alphabet, 1 + (get_byte(bytes, i) % 31), 1);
  end loop;
  return s;
end $$;

create or replace function public.whoami() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('id', p.id, 'name', p.name, 'color', p.color,
                           'emoji', p.emoji, 'created_at', p.created_at)
  from public.people p
  join public.devices d on d.person_id = p.id
  where d.auth_uid = auth.uid()
$$;

create or replace function public.create_person(p_name text, p_color text, p_emoji text, p_key text)
returns json language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if exists (select 1 from public.devices where auth_uid = auth.uid()) then
    raise exception 'This phone already has a profile';
  end if;
  if char_length(public.norm_key(p_key)) < 16 then
    raise exception 'That key is too short';
  end if;
  insert into public.people (name, color, emoji)
  values (btrim(p_name), p_color, p_emoji) returning id into v_id;
  insert into public.person_keys (person_id, key_hash) values (v_id, public.hash_key(p_key));
  insert into public.devices (auth_uid, person_id) values (auth.uid(), v_id);
  return public.whoami();
end $$;

create or replace function public.restore_person(p_key text)
returns json language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  select k.person_id into v_id from public.person_keys k where k.key_hash = public.hash_key(p_key);
  if v_id is null then
    raise exception 'That key doesn''t match anyone. Check it and try again.';
  end if;
  insert into public.devices (auth_uid, person_id) values (auth.uid(), v_id)
  on conflict (auth_uid) do update set person_id = excluded.person_id;
  return public.whoami();
end $$;

-- New key; every other phone signed in as you is signed out.
create or replace function public.rotate_key(p_new_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.my_person();
begin
  if v_me is null then
    raise exception 'Make a profile first';
  end if;
  if char_length(public.norm_key(p_new_key)) < 16 then
    raise exception 'That key is too short';
  end if;
  update public.person_keys set key_hash = public.hash_key(p_new_key) where person_id = v_me;
  delete from public.devices where person_id = v_me and auth_uid <> auth.uid();
  delete from public.links where person_id = v_me;
end $$;

create or replace function public.make_link()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := public.my_person();
  v_token text;
begin
  if v_me is null then
    raise exception 'Make a profile first';
  end if;
  delete from public.links where person_id = v_me or expires_at < now();
  v_token := public.gen_code(24);
  insert into public.links (token_hash, person_id, expires_at)
  values (public.hash_key(v_token), v_me, now() + interval '1 day');
  return v_token;
end $$;

create or replace function public.use_link(p_token text)
returns json language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from public.links
  where token_hash = public.hash_key(p_token) and expires_at > now()
  returning person_id into v_id;
  if v_id is null then
    raise exception 'That sign-in pass was already used or ran out';
  end if;
  insert into public.devices (auth_uid, person_id) values (auth.uid(), v_id)
  on conflict (auth_uid) do update set person_id = excluded.person_id;
  return public.whoami();
end $$;

create or replace function public.create_group(p_name text, p_year int, p_reveal_at timestamptz)
returns public.groups language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := public.my_person();
  v_group public.groups;
  v_code text;
begin
  if v_me is null then
    raise exception 'Make a profile first';
  end if;
  if (select count(*) from public.members where person_id = v_me) >= 12 then
    raise exception 'You''re already in 12 jars';
  end if;
  if p_reveal_at < make_date(p_year, 1, 1) or p_reveal_at > make_date(p_year + 1, 2, 1) then
    raise exception 'The jar has to open near the end of its year';
  end if;
  loop
    v_code := public.gen_code(8);
    exit when not exists (select 1 from public.groups where invite_code = v_code);
  end loop;
  insert into public.groups (name, year, invite_code, reveal_at, created_by)
  values (btrim(p_name), p_year, v_code, p_reveal_at, v_me) returning * into v_group;
  insert into public.members (group_id, person_id, role) values (v_group.id, v_me, 'owner');
  return v_group;
end $$;

-- What an invite link shows before you join.
create or replace function public.peek_group(p_code text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'id', g.id, 'name', g.name, 'year', g.year,
    'already', public.is_member(g.id),
    'members', coalesce((
      select json_agg(json_build_object('name', p.name, 'emoji', p.emoji, 'color', p.color) order by m.joined_at)
      from public.members m join public.people p on p.id = m.person_id
      where m.group_id = g.id), '[]'::json))
  from public.groups g
  where g.invite_code = public.norm_key(p_code)
$$;

create or replace function public.join_group(p_code text)
returns public.groups language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := public.my_person();
  v_group public.groups;
begin
  if v_me is null then
    raise exception 'Make a profile first';
  end if;
  select * into v_group from public.groups where invite_code = public.norm_key(p_code);
  if v_group.id is null then
    raise exception 'That invite code didn''t work. Ask for a fresh one.';
  end if;
  if not exists (select 1 from public.members where group_id = v_group.id and person_id = v_me) then
    if (select count(*) from public.members where group_id = v_group.id) >= 30 then
      raise exception 'This jar is full (30 people)';
    end if;
    insert into public.members (group_id, person_id) values (v_group.id, v_me);
  end if;
  return v_group;
end $$;

-- Removes one person and everything they put in one jar.
create or replace function public.purge_member(p_group uuid, p_person uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.votes where group_id = p_group and voter = p_person;
  delete from public.reactions where group_id = p_group and person_id = p_person;
  delete from public.comments where group_id = p_group and person_id = p_person;
  delete from public.capsules where group_id = p_group and person_id = p_person;
  delete from public.moments where group_id = p_group and person_id = p_person;
  update public.bucket set added_by = null where group_id = p_group and added_by = p_person;
  update public.bucket set done_by = null where group_id = p_group and done_by = p_person;
  delete from public.members where group_id = p_group and person_id = p_person;
end $$;

create or replace function public.leave_group(p_group uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := public.my_person();
  v_role text;
  v_next uuid;
begin
  select role into v_role from public.members where group_id = p_group and person_id = v_me;
  if v_role is null then
    return;
  end if;
  perform public.purge_member(p_group, v_me);
  if v_role = 'owner' then
    select person_id into v_next from public.members
    where group_id = p_group order by joined_at limit 1;
    if v_next is null then
      delete from public.groups where id = p_group;
    else
      update public.members set role = 'owner' where group_id = p_group and person_id = v_next;
    end if;
  end if;
end $$;

create or replace function public.remove_member(p_group uuid, p_person uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner(p_group) then
    raise exception 'Only the jar''s owner can do that';
  end if;
  if p_person = public.my_person() then
    raise exception 'Use Leave this jar instead';
  end if;
  perform public.purge_member(p_group, p_person);
  update public.groups set invite_code = public.gen_code(8) where id = p_group;
end $$;

create or replace function public.new_invite_code(p_group uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not public.is_owner(p_group) then
    raise exception 'Only the jar''s owner can do that';
  end if;
  v_code := public.gen_code(8);
  update public.groups set invite_code = v_code where id = p_group;
  return v_code;
end $$;

-- Sealed notes others can see exist, without their words.
create or replace function public.sealed_capsules(p_group uuid)
returns table (id uuid, person_id uuid, kind text, to_self boolean, opens_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.person_id, c.kind, c.to_self, c.opens_at, c.created_at
  from public.capsules c
  where c.group_id = p_group
    and c.opens_at > now()
    and public.is_member(p_group)
    and (not c.to_self or c.person_id = public.my_person())
  order by c.opens_at, c.created_at
$$;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.people enable row level security;
alter table public.person_keys enable row level security;
alter table public.devices enable row level security;
alter table public.links enable row level security;
alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.moments enable row level security;
alter table public.reactions enable row level security;
alter table public.comments enable row level security;
alter table public.capsules enable row level security;
alter table public.bucket enable row level security;
alter table public.votes enable row level security;

create policy people_read on public.people for select to authenticated
  using (id = public.my_person() or public.shares_group(id));
create policy people_edit on public.people for update to authenticated
  using (id = public.my_person()) with check (id = public.my_person());

-- person_keys and links: no policies at all, so no client can ever read them.

create policy devices_read on public.devices for select to authenticated
  using (person_id = public.my_person());
create policy devices_drop on public.devices for delete to authenticated
  using (person_id = public.my_person() and auth_uid <> auth.uid());

create policy groups_read on public.groups for select to authenticated
  using (public.is_member(id));
create policy groups_edit on public.groups for update to authenticated
  using (public.is_owner(id)) with check (public.is_owner(id));

create policy members_read on public.members for select to authenticated
  using (public.is_member(group_id));

create policy moments_read on public.moments for select to authenticated
  using (public.is_member(group_id));
create policy moments_add on public.moments for insert to authenticated
  with check (person_id = public.my_person() and public.is_member(group_id));
create policy moments_edit on public.moments for update to authenticated
  using (person_id = public.my_person())
  with check (person_id = public.my_person() and public.is_member(group_id));
create policy moments_drop on public.moments for delete to authenticated
  using (person_id = public.my_person());

create policy reactions_read on public.reactions for select to authenticated
  using (public.is_member(group_id));
create policy reactions_add on public.reactions for insert to authenticated
  with check (person_id = public.my_person() and public.is_member(group_id));
create policy reactions_edit on public.reactions for update to authenticated
  using (person_id = public.my_person())
  with check (person_id = public.my_person() and public.is_member(group_id));
create policy reactions_drop on public.reactions for delete to authenticated
  using (person_id = public.my_person());

create policy comments_read on public.comments for select to authenticated
  using (public.is_member(group_id));
create policy comments_add on public.comments for insert to authenticated
  with check (person_id = public.my_person() and public.is_member(group_id));
create policy comments_drop on public.comments for delete to authenticated
  using (person_id = public.my_person()
         or exists (select 1 from public.moments m
                    where m.id = moment_id and m.person_id = public.my_person()));

create policy capsules_read on public.capsules for select to authenticated
  using (public.is_member(group_id)
         and (person_id = public.my_person() or (not to_self and opens_at <= now())));
create policy capsules_add on public.capsules for insert to authenticated
  with check (person_id = public.my_person() and public.is_member(group_id)
              and opens_at > now() and opens_at < now() + interval '3 years');
create policy capsules_edit on public.capsules for update to authenticated
  using (person_id = public.my_person() and opens_at > now())
  with check (person_id = public.my_person() and public.is_member(group_id)
              and opens_at > now() and opens_at < now() + interval '3 years');
create policy capsules_drop on public.capsules for delete to authenticated
  using (person_id = public.my_person() and opens_at > now());

create policy bucket_read on public.bucket for select to authenticated
  using (public.is_member(group_id));
create policy bucket_add on public.bucket for insert to authenticated
  with check (added_by = public.my_person() and public.is_member(group_id) and done_at is null);
create policy bucket_edit on public.bucket for update to authenticated
  using (public.is_member(group_id)) with check (public.is_member(group_id));
create policy bucket_drop on public.bucket for delete to authenticated
  using (public.is_member(group_id)
         and (added_by = public.my_person() or added_by is null or public.is_owner(group_id)));

create policy votes_read on public.votes for select to authenticated
  using (public.is_member(group_id));
create policy votes_add on public.votes for insert to authenticated
  with check (voter = public.my_person() and public.is_member(group_id)
              and exists (select 1 from public.moments m
                          where m.id = moment_id and m.group_id = votes.group_id));
create policy votes_edit on public.votes for update to authenticated
  using (voter = public.my_person())
  with check (voter = public.my_person() and public.is_member(group_id)
              and exists (select 1 from public.moments m
                          where m.id = moment_id and m.group_id = votes.group_id));
create policy votes_drop on public.votes for delete to authenticated
  using (voter = public.my_person());

-- ---------------------------------------------------------------------------
-- Privileges: nothing for signed-out visitors; signed-in phones get only
-- what the app uses. Every change still passes the policies above.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;

grant select on public.people, public.devices, public.groups, public.members, public.moments,
  public.reactions, public.comments, public.capsules, public.bucket, public.votes to authenticated;
grant update (name, color, emoji) on public.people to authenticated;
grant delete on public.devices to authenticated;
grant update (name, hide_until_posted, reveal_at) on public.groups to authenticated;
grant insert, update, delete on public.moments to authenticated;
grant insert, update, delete on public.reactions to authenticated;
grant insert, delete on public.comments to authenticated;
grant insert, update, delete on public.capsules to authenticated;
grant insert, delete on public.bucket to authenticated;
grant update (title, done_at, moment_id) on public.bucket to authenticated;
grant insert, update, delete on public.votes to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.my_person(), public.is_member(uuid), public.is_owner(uuid), public.shares_group(uuid),
  public.is_member_folder(text), public.is_owner_folder(text),
  public.whoami(), public.create_person(text, text, text, text), public.restore_person(text),
  public.rotate_key(text), public.make_link(), public.use_link(text),
  public.create_group(text, int, timestamptz), public.peek_group(text),
  public.join_group(text), public.leave_group(uuid), public.remove_member(uuid, uuid),
  public.new_invite_code(uuid), public.sealed_capsules(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Photo storage: private bucket, files at <group>/<person>/<file>.jpg
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('moments', 'moments', false, 6291456, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "jar members see jar photos" on storage.objects for select to authenticated
  using (bucket_id = 'moments' and public.is_member_folder((storage.foldername(name))[1]));

create policy "members add photos to their own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'moments'
              and public.is_member_folder((storage.foldername(name))[1])
              and (storage.foldername(name))[2] = public.my_person()::text);

create policy "people delete their photos, owners tidy up" on storage.objects for delete to authenticated
  using (bucket_id = 'moments'
         and ((storage.foldername(name))[2] = public.my_person()::text
              or public.is_owner_folder((storage.foldername(name))[1])));
