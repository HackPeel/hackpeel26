-- Registrations and teams for hack::peel.
-- The tables are closed to the browser. Signed-in students go through the functions below,
-- which only ever touch the caller's own registration and team.

create extension if not exists pg_net;

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  code text not null unique,
  created_at timestamptz not null default now()
);

create table public.registrations (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null check (char_length(name) between 1 and 80),
  school text not null check (char_length(school) between 1 and 120),
  grade int not null check (grade between 9 and 12),
  experience text not null check (experience in ('first', 'some', 'many')),
  shirt text not null check (shirt in ('XS', 'S', 'M', 'L', 'XL', 'XXL')),
  dietary text not null default '' check (char_length(dietary) <= 300),
  contact_name text not null check (char_length(contact_name) between 1 and 80),
  contact_phone text not null check (char_length(contact_phone) <= 30),
  -- Organizers change this in the Supabase table editor.
  status text not null default 'registered' check (status in ('registered', 'confirmed', 'waitlisted')),
  team_id uuid references public.teams (id) on delete set null,
  agreed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.registrations (team_id);

alter table public.teams enable row level security;
alter table public.registrations enable row level security;
revoke all on public.teams, public.registrations from anon, authenticated;

-- Everything the dashboard shows. "registration" is null until the student registers.
create function public.my_dashboard() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'registration', (
      select to_jsonb(r) - 'user_id' - 'team_id' - 'agreed_at' - 'updated_at'
      from public.registrations r where r.user_id = auth.uid()
    ),
    'team', (
      select jsonb_build_object(
        'name', t.name,
        'code', t.code,
        'members', (
          select jsonb_agg(jsonb_build_object('name', m.name, 'you', m.user_id = auth.uid()) order by m.created_at)
          from public.registrations m where m.team_id = t.id
        )
      )
      from public.registrations r join public.teams t on t.id = r.team_id
      where r.user_id = auth.uid()
    )
  );
$$;

-- Register, or change details later. Email always comes from the account, never from the form.
create function public.save_registration(details jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  my_email text;
  d public.registrations;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select email into my_email from auth.users where id = me;

  d.name := btrim(coalesce(details->>'name', ''));
  d.school := btrim(coalesce(details->>'school', ''));
  d.dietary := btrim(coalesce(details->>'dietary', ''));
  d.contact_name := btrim(coalesce(details->>'contact_name', ''));
  d.contact_phone := btrim(coalesce(details->>'contact_phone', ''));
  d.experience := coalesce(details->>'experience', '');
  d.shirt := coalesce(details->>'shirt', '');

  if char_length(d.name) not between 1 and 80 then raise exception 'Enter your name, up to 80 characters.'; end if;
  if char_length(d.school) not between 1 and 120 then raise exception 'Enter your school, up to 120 characters.'; end if;
  if coalesce(details->>'grade', '') not in ('9', '10', '11', '12') then raise exception 'Choose your grade.'; end if;
  d.grade := (details->>'grade')::int;
  if d.experience not in ('first', 'some', 'many') then raise exception 'Choose how many hackathons you have been to.'; end if;
  if d.shirt not in ('XS', 'S', 'M', 'L', 'XL', 'XXL') then raise exception 'Choose a shirt size.'; end if;
  if char_length(d.dietary) > 300 then raise exception 'Keep dietary needs under 300 characters.'; end if;
  if char_length(d.contact_name) not between 1 and 80 then raise exception 'Enter your emergency contact''s name.'; end if;
  if char_length(d.contact_phone) > 30 or char_length(regexp_replace(d.contact_phone, '\D', '', 'g')) < 10 then
    raise exception 'Enter a phone number with its area code.';
  end if;
  if details->>'agreed' is distinct from 'true' and not exists (select 1 from public.registrations where user_id = me) then
    raise exception 'Agree to the code of conduct to register.';
  end if;

  insert into public.registrations as r
    (user_id, email, name, school, grade, experience, shirt, dietary, contact_name, contact_phone)
  values
    (me, my_email, d.name, d.school, d.grade, d.experience, d.shirt, d.dietary, d.contact_name, d.contact_phone)
  on conflict (user_id) do update set
    email = excluded.email, name = excluded.name, school = excluded.school, grade = excluded.grade,
    experience = excluded.experience, shirt = excluded.shirt, dietary = excluded.dietary,
    contact_name = excluded.contact_name, contact_phone = excluded.contact_phone, updated_at = now();
  return public.my_dashboard();
end;
$$;

-- Locks the caller's registration, so two quick clicks can't put them in two teams.
create function public.require_free_agent() returns void
language plpgsql security definer set search_path = '' as $$
declare r public.registrations;
begin
  select * into r from public.registrations where user_id = auth.uid() for update;
  if not found then raise exception 'Register first.'; end if;
  if r.team_id is not null then raise exception 'Leave your current team first.'; end if;
end;
$$;

create function public.create_team(team_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  label text := btrim(coalesce(team_name, ''));
  made uuid;
begin
  perform public.require_free_agent();
  if char_length(label) not between 1 and 40 then raise exception 'Enter a team name, up to 40 characters.'; end if;
  insert into public.teams (name, code)
  values (label, upper(left(gen_random_uuid()::text, 8)))
  returning id into made;
  update public.registrations set team_id = made, updated_at = now() where user_id = auth.uid();
  return public.my_dashboard();
end;
$$;

create function public.join_team(team_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare wanted uuid;
begin
  perform public.require_free_agent();
  -- Locking the team stops two people taking the last spot at once.
  select id into wanted from public.teams
  where code = upper(regexp_replace(coalesce(team_code, ''), '[^0-9A-Za-z]', '', 'g')) for update;
  if not found then raise exception 'No team has that code. Check it with your teammate.'; end if;
  if (select count(*) from public.registrations where team_id = wanted) >= 4 then
    raise exception 'That team already has 4 people.';
  end if;
  update public.registrations set team_id = wanted, updated_at = now() where user_id = auth.uid();
  return public.my_dashboard();
end;
$$;

create function public.leave_team() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update public.registrations set team_id = null, updated_at = now() where user_id = auth.uid();
  return public.my_dashboard();
end;
$$;

-- Deletes the student's details for good.
create function public.cancel_registration() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.registrations where user_id = auth.uid();
  return public.my_dashboard();
end;
$$;

-- A team disappears when its last member leaves.
create function public.drop_empty_team() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.team_id is not null and (tg_op = 'DELETE' or new.team_id is distinct from old.team_id) then
    perform 1 from public.teams where id = old.team_id for update;
    delete from public.teams t where t.id = old.team_id
      and not exists (select 1 from public.registrations where team_id = t.id);
  end if;
  return null;
end;
$$;
create trigger drop_empty_team after update of team_id or delete on public.registrations
  for each row execute function public.drop_empty_team();

-- Organizers' Google Sheet: rows in the order people registered
create function public.export_registrations() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'registered', to_char(r.created_at at time zone 'America/Toronto', 'YYYY-MM-DD HH24:MI'),
    'status', r.status, 'name', r.name, 'email', r.email, 'school', r.school, 'grade', r.grade,
    'experience', r.experience, 'shirt', r.shirt, 'dietary', r.dietary, 'team', coalesce(t.name, ''),
    'contact_name', r.contact_name, 'contact_phone', r.contact_phone
  ) order by r.created_at, r.user_id), '[]'::jsonb)
  from public.registrations r left join public.teams t on t.id = r.team_id;
$$;

-- Tells the sync-sheet function that something changed. Its address and secret live in Vault.
-- A sheet problem must never stop someone registering, so failures only leave a warning in the log.
create function public.sync_sheet() returns void
language plpgsql security definer set search_path = '' as $$
declare
  address text;
  secret text;
begin
  select decrypted_secret into address from vault.decrypted_secrets where name = 'sync_sheet_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'sync_sheet_secret';
  if address is null or secret is null then return; end if;
  perform net.http_post(
    url := address,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-sync-secret', secret),
    timeout_milliseconds := 20000
  );
exception when others then
  raise warning 'sync_sheet: %', sqlerrm;
end;
$$;
create function public.on_registration_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.sync_sheet();
  return null;
end;
$$;
create trigger sync_sheet after insert or update or delete on public.registrations
  for each statement execute function public.on_registration_change();

-- Functions are open to everyone by default, so close them all and open only what's needed.
revoke execute on function
  public.my_dashboard(), public.save_registration(jsonb), public.create_team(text), public.join_team(text),
  public.leave_team(), public.cancel_registration(), public.require_free_agent(), public.drop_empty_team(),
  public.export_registrations(), public.sync_sheet(), public.on_registration_change()
  from public, anon, authenticated;
grant execute on function
  public.my_dashboard(), public.save_registration(jsonb), public.create_team(text), public.join_team(text),
  public.leave_team(), public.cancel_registration()
  to authenticated;
grant execute on function public.export_registrations() to service_role;
