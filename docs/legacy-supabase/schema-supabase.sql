-- ============================================================================
-- COMUNIDAD VIPERS · Esquema completo de base de datos (Supabase / PostgreSQL)
-- Ejecutar en el SQL Editor de un proyecto Supabase NUEVO.
-- Documentación paso a paso: SUPABASE_SETUP.md
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABLAS
-- ============================================================================

-- Perfiles: 1 fila por usuario de Supabase Auth.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  captain_name text not null default '',
  role text not null default 'team' check (role in ('admin', 'team')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Equipos: 1 equipo por cuenta (owner_id es único).
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null unique,
  slug text not null unique,
  description text,
  logo_url text,
  points integer not null default 0 check (points >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teams_name_length check (char_length(name) between 3 and 40)
);

-- Torneos.
create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  rules text,
  image_url text,
  game text not null default 'Free Fire',
  format text not null default '5v5 - Eliminación Directa',
  status text not null default 'upcoming' check (status in ('upcoming', 'ongoing', 'finished')),
  max_teams integer not null default 16 check (max_teams between 2 and 256),
  start_at timestamptz not null,
  end_at timestamptz,
  registration_open boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournaments_dates_check check (end_at is null or end_at >= start_at)
);

-- Inscripciones de equipos a torneos.
create table public.tournament_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  status text not null default 'approved'
    check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  registered_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  unique (tournament_id, team_id)
);

-- Enfrentamientos y resultados.
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round_name text not null default 'Ronda 1',
  match_order integer not null default 1,
  team_a_id uuid references public.teams(id) on delete set null,
  team_b_id uuid references public.teams(id) on delete set null,
  score_a integer check (score_a >= 0),
  score_b integer check (score_b >= 0),
  winner_team_id uuid references public.teams(id) on delete set null,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'finished')),
  scheduled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint matches_teams_diff check (
    team_a_id is null or team_b_id is null or team_a_id <> team_b_id
  ),
  constraint matches_winner_check check (
    winner_team_id is null
    or winner_team_id = team_a_id
    or winner_team_id = team_b_id
  ),
  constraint matches_finished_scores_check check (
    status <> 'finished' or (score_a is not null and score_b is not null)
  )
);

-- Movimientos de puntos: libro mayor inmutable.
create table public.point_movements (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null,
  admin_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Campeones destacados (1 por torneo).
create table public.champions (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null unique references public.tournaments(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  title text not null default 'Campeón',
  highlighted boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Historial de modificaciones administrativas.
create table public.admin_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  description text,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

-- Configuración general de la comunidad (fila única).
create table public.community_settings (
  id smallint primary key default 1 check (id = 1),
  community_name text not null default 'Comunidad Vipers',
  tagline text not null default 'Competí, mejorá y formá parte',
  description text not null default '',
  about_text text not null default '',
  whatsapp_url text,
  instagram_url text,
  tiktok_url text,
  contact_email text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.community_settings (id)
values (1)
on conflict (id) do nothing;

-- ============================================================================
-- 2. ÍNDICES
-- ============================================================================

create index teams_points_idx on public.teams (points desc, name asc);
create index tournaments_status_start_idx on public.tournaments (status, start_at asc);
create index registrations_tournament_idx on public.tournament_registrations (tournament_id);
create index registrations_team_idx on public.tournament_registrations (team_id);
create index matches_tournament_idx on public.matches (tournament_id, match_order);
create index matches_teams_idx on public.matches (team_a_id, team_b_id);
create index point_movements_team_idx on public.point_movements (team_id, created_at desc);
create index champions_highlighted_idx on public.champions (highlighted, created_at desc);
create index admin_logs_created_idx on public.admin_logs (created_at desc);
create index admin_logs_admin_idx on public.admin_logs (admin_id);
create index profiles_role_idx on public.profiles (role);

-- ============================================================================
-- 3. FUNCIONES AUXILIARES
-- ============================================================================

-- Comprueba si el usuario autenticado es administrador (evita recursión RLS).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Slug compatible con español.
create or replace function public.slugify(value text)
returns text
language sql
immutable
as $$
  select trim(both '-' from regexp_replace(
    translate(lower(coalesce(value, '')), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN'),
    '[^a-z0-9]+', '-', 'g'
  ));
$$;

-- Timestamp de actualización.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Crea el perfil automáticamente al registrarse en Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, captain_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'captain_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Slug automático de equipos.
create or replace function public.set_team_slug()
returns trigger
language plpgsql
as $$
declare
  v_base text;
  v_slug text;
  v_needs_slug boolean;
begin
  if tg_op = 'INSERT' then
    v_needs_slug := true;
  else
    v_needs_slug := new.name is distinct from old.name or new.slug is null or new.slug = '';
  end if;

  if v_needs_slug then
    v_base := public.slugify(new.name);
    if v_base = '' then
      v_base := 'equipo';
    end if;
    v_slug := v_base;
    while exists (
      select 1 from public.teams
      where slug = v_slug and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
    ) loop
      v_slug := v_base || '-' || substr(md5(random()::text), 1, 5);
    end loop;
    new.slug := v_slug;
  end if;
  return new;
end;
$$;

-- Slug automático de torneos.
create or replace function public.set_tournament_slug()
returns trigger
language plpgsql
as $$
declare
  v_base text;
  v_slug text;
  v_needs_slug boolean;
begin
  if tg_op = 'INSERT' then
    v_needs_slug := true;
  else
    v_needs_slug := new.name is distinct from old.name or new.slug is null or new.slug = '';
  end if;

  if v_needs_slug then
    v_base := public.slugify(new.name);
    if v_base = '' then
      v_base := 'torneo';
    end if;
    v_slug := v_base;
    while exists (
      select 1 from public.tournaments
      where slug = v_slug and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
    ) loop
      v_slug := v_base || '-' || substr(md5(random()::text), 1, 5);
    end loop;
    new.slug := v_slug;
  end if;
  return new;
end;
$$;

-- Protege campos sensibles de equipos. Los puntos solo cambian por el libro mayor.
create or replace function public.protect_team_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'No se puede cambiar el propietario de un equipo.';
  end if;

  if new.points is distinct from old.points then
    if coalesce(current_setting('vipers.points_update', true), '') <> 'on'
       or not public.is_admin() then
      raise exception 'Los puntos solo se modifican desde el panel administrativo.';
    end if;
  end if;

  return new;
end;
$$;

-- Protege el rol de los perfiles (evita escalada de privilegios).
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'No tenés permiso para cambiar tu rol.';
  end if;
  new.email := old.email;
  return new;
end;
$$;

-- Aplica un movimiento de puntos al total del equipo.
create or replace function public.apply_point_movement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('vipers.points_update', 'on', true);

  update public.teams
  set points = points + new.delta
  where id = new.team_id;

  if not found then
    raise exception 'El equipo indicado no existe.';
  end if;

  perform set_config('vipers.points_update', 'off', true);
  return new;
end;
$$;

-- Audita automáticamente los cambios realizados por administradores.
create or replace function public.audit_admin_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_entity_id text;
  v_old jsonb;
  v_new jsonb;
begin
  if v_admin is null or not public.is_admin() then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'DELETE' then
    v_old := to_jsonb(old);
    v_entity_id := old.id::text;
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_entity_id := new.id::text;
  else
    v_new := to_jsonb(new);
    v_entity_id := new.id::text;
  end if;

  insert into public.admin_logs (admin_id, action, entity_type, entity_id, old_values, new_values)
  values (v_admin, lower(tg_op), tg_table_name, v_entity_id, v_old, v_new);

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

-- Valida campeones: solo torneos finalizados y equipos inscriptos.
create or replace function public.validate_champion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.tournaments
    where id = new.tournament_id and status = 'finished'
  ) then
    raise exception 'Solo se puede coronar un campeón en un torneo finalizado.';
  end if;
  if not exists (
    select 1 from public.tournament_registrations
    where tournament_id = new.tournament_id
      and team_id = new.team_id
      and status = 'approved'
  ) then
    raise exception 'El campeón debe ser un equipo inscripto en el torneo.';
  end if;
  return new;
end;
$$;

-- Completa el ganador de un partido finalizado a partir del marcador.
create or replace function public.validate_match_result()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'finished' then
    if new.team_a_id is null or new.team_b_id is null then
      raise exception 'Un partido finalizado debe tener dos equipos.';
    end if;
    if new.score_a is null or new.score_b is null then
      raise exception 'Un partido finalizado debe tener marcador.';
    end if;
    if new.score_a = new.score_b then
      raise exception 'Un partido finalizado no puede terminar empatado.';
    end if;
    new.winner_team_id := case when new.score_a > new.score_b then new.team_a_id else new.team_b_id end;
  end if;
  return new;
end;
$$;

-- ============================================================================
-- 4. TRIGGERS
-- ============================================================================

create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_role();

create trigger trg_teams_slug before insert or update on public.teams
  for each row execute function public.set_team_slug();
create trigger trg_teams_protect before update on public.teams
  for each row execute function public.protect_team_fields();
create trigger trg_teams_updated before update on public.teams
  for each row execute function public.set_updated_at();
create trigger trg_teams_audit after insert or update or delete on public.teams
  for each row execute function public.audit_admin_change();

create trigger trg_tournaments_slug before insert or update on public.tournaments
  for each row execute function public.set_tournament_slug();
create trigger trg_tournaments_updated before update on public.tournaments
  for each row execute function public.set_updated_at();
create trigger trg_tournaments_audit after insert or update or delete on public.tournaments
  for each row execute function public.audit_admin_change();

create trigger trg_registrations_audit after insert or update or delete on public.tournament_registrations
  for each row execute function public.audit_admin_change();

create trigger trg_matches_updated before update on public.matches
  for each row execute function public.set_updated_at();
create trigger trg_matches_result before insert or update on public.matches
  for each row execute function public.validate_match_result();
create trigger trg_matches_audit after insert or update or delete on public.matches
  for each row execute function public.audit_admin_change();

create trigger trg_points_apply after insert on public.point_movements
  for each row execute function public.apply_point_movement();

create trigger trg_champions_validate before insert or update on public.champions
  for each row execute function public.validate_champion();
create trigger trg_champions_audit after insert or update or delete on public.champions
  for each row execute function public.audit_admin_change();

create trigger trg_settings_updated before update on public.community_settings
  for each row execute function public.set_updated_at();
create trigger trg_settings_audit after update on public.community_settings
  for each row execute function public.audit_admin_change();

-- ============================================================================
-- 5. FUNCIONES RPC SEGURAS
-- ============================================================================

-- Crea el equipo del usuario actual a partir de los metadatos del registro.
create or replace function public.ensure_my_team(
  p_team_name text default null,
  p_description text default null
)
returns public.teams
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_meta jsonb;
  v_name text;
  v_desc text;
  v_team public.teams;
begin
  if v_uid is null then
    raise exception 'Tenés que iniciar sesión.';
  end if;

  select * into v_team from public.teams where owner_id = v_uid;
  if found then
    return v_team;
  end if;

  select raw_user_meta_data into v_meta from auth.users where id = v_uid;

  v_name := coalesce(nullif(trim(p_team_name), ''), nullif(trim(v_meta ->> 'team_name'), ''));
  v_desc := coalesce(nullif(trim(p_description), ''), nullif(trim(v_meta ->> 'description'), ''));

  if v_name is null then
    raise exception 'Falta el nombre del equipo.';
  end if;
  if char_length(v_name) < 3 then
    raise exception 'El nombre del equipo debe tener al menos 3 caracteres.';
  end if;

  insert into public.teams (owner_id, name, description)
  values (v_uid, v_name, v_desc)
  returning * into v_team;

  return v_team;
exception
  when unique_violation then
    raise exception 'Ya existe un equipo con ese nombre.';
end;
$$;

-- Inscribe al equipo del usuario en un torneo.
create or replace function public.register_my_team(p_tournament_id uuid)
returns public.tournament_registrations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_team_id uuid;
  v_tournament public.tournaments;
  v_count integer;
  v_reg public.tournament_registrations;
begin
  if v_uid is null then
    raise exception 'Tenés que iniciar sesión.';
  end if;

  select id into v_team_id from public.teams where owner_id = v_uid;
  if v_team_id is null then
    raise exception 'Primero tenés que registrar tu equipo.';
  end if;

  select * into v_tournament from public.tournaments
  where id = p_tournament_id
  for update;

  if not found then
    raise exception 'El torneo no existe.';
  end if;
  if v_tournament.status <> 'upcoming' or not v_tournament.registration_open then
    raise exception 'Las inscripciones están cerradas.';
  end if;
  if v_tournament.start_at <= now() then
    raise exception 'El torneo ya comenzó.';
  end if;

  select count(*) into v_count
  from public.tournament_registrations
  where tournament_id = p_tournament_id
    and status in ('pending', 'approved');

  select * into v_reg from public.tournament_registrations
  where tournament_id = p_tournament_id and team_id = v_team_id;

  if found then
    if v_reg.status in ('pending', 'approved') then
      raise exception 'Tu equipo ya está inscripto en este torneo.';
    end if;
    if v_count >= v_tournament.max_teams then
      raise exception 'El torneo ya alcanzó el cupo máximo.';
    end if;
    update public.tournament_registrations
    set status = 'approved', registered_at = now(), reviewed_at = now(), reviewed_by = v_uid
    where id = v_reg.id
    returning * into v_reg;
    return v_reg;
  end if;

  if v_count >= v_tournament.max_teams then
    raise exception 'El torneo ya alcanzó el cupo máximo.';
  end if;

  insert into public.tournament_registrations (tournament_id, team_id, status, reviewed_at, reviewed_by)
  values (p_tournament_id, v_team_id, 'approved', now(), v_uid)
  returning * into v_reg;

  return v_reg;
end;
$$;

-- Retira la inscripción del equipo del usuario (solo torneos próximos).
create or replace function public.withdraw_my_registration(p_tournament_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_team_id uuid;
  v_status text;
begin
  if v_uid is null then
    raise exception 'Tenés que iniciar sesión.';
  end if;

  select id into v_team_id from public.teams where owner_id = v_uid;
  if v_team_id is null then
    raise exception 'No tenés un equipo registrado.';
  end if;

  select status into v_status from public.tournaments where id = p_tournament_id;
  if v_status is distinct from 'upcoming' then
    raise exception 'Solo podés retirarte de torneos próximos.';
  end if;

  update public.tournament_registrations
  set status = 'withdrawn', reviewed_at = now(), reviewed_by = v_uid
  where tournament_id = p_tournament_id and team_id = v_team_id;

  if not found then
    raise exception 'No estás inscripto en este torneo.';
  end if;
end;
$$;

-- Ajusta puntos con registro auditable. Solo administradores.
create or replace function public.admin_adjust_points(
  p_team_id uuid,
  p_delta integer,
  p_reason text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_team public.teams;
  v_new_points integer;
begin
  if not public.is_admin() then
    raise exception 'Acceso denegado: se requieren permisos de administrador.';
  end if;
  if p_delta = 0 then
    raise exception 'El ajuste de puntos no puede ser cero.';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Indicá un motivo para el ajuste.';
  end if;

  select * into v_team from public.teams where id = p_team_id for update;
  if not found then
    raise exception 'El equipo no existe.';
  end if;
  if v_team.points + p_delta < 0 then
    raise exception 'El equipo no tiene puntos suficientes para ese ajuste.';
  end if;

  insert into public.point_movements (team_id, delta, reason, admin_id)
  values (p_team_id, p_delta, trim(p_reason), v_admin);

  select points into v_new_points from public.teams where id = p_team_id;

  insert into public.admin_logs (admin_id, action, entity_type, entity_id, description, old_values, new_values)
  values (
    v_admin,
    'points_adjust',
    'team',
    p_team_id::text,
    'Ajuste manual de puntos',
    jsonb_build_object('points', v_team.points),
    jsonb_build_object('points', v_new_points, 'delta', p_delta, 'reason', trim(p_reason))
  );

  return v_new_points;
end;
$$;

-- Elimina todos los torneos con confirmación explícita. Solo administradores.
create or replace function public.admin_delete_all_tournaments(p_confirmation text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin uuid := auth.uid();
  v_count integer;
begin
  if not public.is_admin() then
    raise exception 'Acceso denegado: se requieren permisos de administrador.';
  end if;
  if p_confirmation <> 'ELIMINAR TODO' then
    raise exception 'Confirmación incorrecta. Escribí ELIMINAR TODO.';
  end if;

  select count(*) into v_count from public.tournaments;
  delete from public.tournaments;

  insert into public.admin_logs (admin_id, action, entity_type, description, old_values)
  values (
    v_admin,
    'delete_all',
    'tournament',
    'Se eliminaron todos los torneos',
    jsonb_build_object('deleted_count', v_count)
  );

  return v_count;
end;
$$;

-- ============================================================================
-- 6. VISTAS
-- ============================================================================

-- Ranking público con estadísticas calculadas en tiempo real.
create or replace view public.ranking
with (security_invoker = true)
as
with registration_stats as (
  select team_id, count(*)::integer as tournaments_played
  from public.tournament_registrations
  where status = 'approved'
  group by team_id
),
match_stats as (
  select
    team_id,
    count(*) filter (where is_winner)::integer as wins,
    count(*) filter (where not is_winner)::integer as losses
  from (
    select
      team_a_id as team_id,
      winner_team_id = team_a_id as is_winner
    from public.matches
    where status = 'finished' and team_a_id is not null and team_b_id is not null
    union all
    select
      team_b_id as team_id,
      winner_team_id = team_b_id as is_winner
    from public.matches
    where status = 'finished' and team_a_id is not null and team_b_id is not null
  ) played
  group by team_id
)
select
  t.id,
  t.name,
  t.slug,
  t.description,
  t.logo_url,
  t.points,
  coalesce(r.tournaments_played, 0) as tournaments_played,
  coalesce(m.wins, 0) as wins,
  coalesce(m.losses, 0) as losses,
  case
    when coalesce(m.wins, 0) + coalesce(m.losses, 0) > 0
      then round(100.0 * coalesce(m.wins, 0) / (coalesce(m.wins, 0) + coalesce(m.losses, 0)), 1)
    else 0
  end as win_rate,
  row_number() over (
    order by t.points desc, coalesce(m.wins, 0) desc, t.name asc
  ) as position
from public.teams t
left join registration_stats r on r.team_id = t.id
left join match_stats m on m.team_id = t.id;

-- Historial competitivo público por equipo.
create or replace view public.team_competitive_history
with (security_invoker = true)
as
select
  m.id,
  m.tournament_id,
  tr.name as tournament_name,
  tr.slug as tournament_slug,
  tr.status as tournament_status,
  m.round_name,
  m.match_order,
  m.team_a_id,
  ta.name as team_a_name,
  m.team_b_id,
  tb.name as team_b_name,
  m.score_a,
  m.score_b,
  m.winner_team_id,
  m.status,
  m.scheduled_at
from public.matches m
join public.tournaments tr on tr.id = m.tournament_id
left join public.teams ta on ta.id = m.team_a_id
left join public.teams tb on tb.id = m.team_b_id;

grant select on public.ranking to anon, authenticated;
grant select on public.team_competitive_history to anon, authenticated;

-- ============================================================================
-- 7. ROW LEVEL SECURITY
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_registrations enable row level security;
alter table public.matches enable row level security;
alter table public.point_movements enable row level security;
alter table public.champions enable row level security;
alter table public.admin_logs enable row level security;
alter table public.community_settings enable row level security;

-- PROFILES
create policy "profiles_select_own_or_admin"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "profiles_update_admin"
  on public.profiles for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- TEAMS
create policy "teams_select_public"
  on public.teams for select to anon, authenticated
  using (true);

create policy "teams_insert_admin"
  on public.teams for insert to authenticated
  with check (public.is_admin());

create policy "teams_update_own"
  on public.teams for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "teams_update_admin"
  on public.teams for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "teams_delete_admin"
  on public.teams for delete to authenticated
  using (public.is_admin());

-- TOURNAMENTS
create policy "tournaments_select_public"
  on public.tournaments for select to anon, authenticated
  using (true);

create policy "tournaments_insert_admin"
  on public.tournaments for insert to authenticated
  with check (public.is_admin());

create policy "tournaments_update_admin"
  on public.tournaments for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "tournaments_delete_admin"
  on public.tournaments for delete to authenticated
  using (public.is_admin());

-- REGISTRATIONS
create policy "registrations_select_public"
  on public.tournament_registrations for select to anon, authenticated
  using (true);

create policy "registrations_insert_admin"
  on public.tournament_registrations for insert to authenticated
  with check (public.is_admin());

create policy "registrations_update_admin"
  on public.tournament_registrations for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "registrations_delete_admin"
  on public.tournament_registrations for delete to authenticated
  using (public.is_admin());

-- MATCHES
create policy "matches_select_public"
  on public.matches for select to anon, authenticated
  using (true);

create policy "matches_insert_admin"
  on public.matches for insert to authenticated
  with check (public.is_admin());

create policy "matches_update_admin"
  on public.matches for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "matches_delete_admin"
  on public.matches for delete to authenticated
  using (public.is_admin());

-- POINT MOVEMENTS (lectura para admin y dueño; escritura solo por RPC)
create policy "points_select_admin_or_owner"
  on public.point_movements for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.teams t
      where t.id = team_id and t.owner_id = auth.uid()
    )
  );

-- CHAMPIONS
create policy "champions_select_public"
  on public.champions for select to anon, authenticated
  using (true);

create policy "champions_insert_admin"
  on public.champions for insert to authenticated
  with check (public.is_admin());

create policy "champions_update_admin"
  on public.champions for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "champions_delete_admin"
  on public.champions for delete to authenticated
  using (public.is_admin());

-- ADMIN LOGS (solo lectura para administradores)
create policy "admin_logs_select_admin"
  on public.admin_logs for select to authenticated
  using (public.is_admin());

-- COMMUNITY SETTINGS
create policy "settings_select_public"
  on public.community_settings for select to anon, authenticated
  using (true);

create policy "settings_update_admin"
  on public.community_settings for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================================
-- 8. PERMISOS DE FUNCIONES
-- ============================================================================

revoke all on function public.ensure_my_team(text, text) from public;
revoke all on function public.register_my_team(uuid) from public;
revoke all on function public.withdraw_my_registration(uuid) from public;
revoke all on function public.admin_adjust_points(uuid, integer, text) from public;
revoke all on function public.admin_delete_all_tournaments(text) from public;

grant execute on function public.ensure_my_team(text, text) to authenticated;
grant execute on function public.register_my_team(uuid) to authenticated;
grant execute on function public.withdraw_my_registration(uuid) to authenticated;
grant execute on function public.admin_adjust_points(uuid, integer, text) to authenticated;
grant execute on function public.admin_delete_all_tournaments(text) to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.slugify(text) to anon, authenticated;

-- ============================================================================
-- 9. STORAGE
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('team-logos', 'team-logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('tournament-images', 'tournament-images', true, 5242880, array['image/png', 'image/jpeg', 'image/webp']),
  ('champion-images', 'champion-images', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "vipers_public_read_images" on storage.objects;
create policy "vipers_public_read_images"
  on storage.objects for select to anon, authenticated
  using (bucket_id in ('team-logos', 'tournament-images', 'champion-images'));

drop policy if exists "vipers_team_logo_insert" on storage.objects;
create policy "vipers_team_logo_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'team-logos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "vipers_team_logo_update" on storage.objects;
create policy "vipers_team_logo_update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'team-logos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  )
  with check (
    bucket_id = 'team-logos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "vipers_team_logo_delete" on storage.objects;
create policy "vipers_team_logo_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'team-logos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

drop policy if exists "vipers_tournament_images_admin" on storage.objects;
create policy "vipers_tournament_images_admin"
  on storage.objects for insert to authenticated
  with check (bucket_id in ('tournament-images', 'champion-images') and public.is_admin());

drop policy if exists "vipers_tournament_images_admin_update" on storage.objects;
create policy "vipers_tournament_images_admin_update"
  on storage.objects for update to authenticated
  using (bucket_id in ('tournament-images', 'champion-images') and public.is_admin())
  with check (bucket_id in ('tournament-images', 'champion-images') and public.is_admin());

drop policy if exists "vipers_tournament_images_admin_delete" on storage.objects;
create policy "vipers_tournament_images_admin_delete"
  on storage.objects for delete to authenticated
  using (bucket_id in ('tournament-images', 'champion-images') and public.is_admin());

-- ============================================================================
-- 10. PRIMER ADMINISTRADOR
-- Después de crear al usuario y su perfil, usar SQL Editor. El trigger de rol
-- rechaza cambios sin un JWT admin; desactivarlo solo dentro de una transacción,
-- actualizar el rol y reactivarlo antes del COMMIT. Ver SUPABASE_SETUP.md.
-- ============================================================================
