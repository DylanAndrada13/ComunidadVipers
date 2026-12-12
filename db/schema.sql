-- ============================================================================
-- COMUNIDAD VIPERS · Esquema de base de datos (PostgreSQL / Neon)
-- Se puede ejecutar varias veces: no borra datos existentes.
--   Opción A: npm run db:setup         (usa DATABASE_URL de .env.local)
--   Opción B: pegar este archivo en el SQL Editor de Neon y ejecutarlo.
-- La autorización (quién puede hacer qué) vive en la API: api/_lib/handler.ts
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------------------------

-- Usuarios (reemplaza a Supabase Auth + profiles).
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  captain_name text not null default '',
  role text not null default 'team' check (role in ('admin', 'team')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Equipos: 1 equipo por cuenta.
create table if not exists teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  description text,
  logo_url text,
  points integer not null default 0 check (points >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teams_name_length check (char_length(name) between 3 and 40)
);
create unique index if not exists teams_name_lower_idx on teams (lower(name));

create table if not exists tournaments (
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
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournaments_dates_check check (end_at is null or end_at >= start_at)
);

create table if not exists tournament_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  team_id uuid not null references teams(id) on delete cascade,
  status text not null default 'approved'
    check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  registered_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references users(id) on delete set null,
  unique (tournament_id, team_id)
);

create table if not exists matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  round_name text not null default 'Ronda 1',
  match_order integer not null default 1,
  team_a_id uuid references teams(id) on delete set null,
  team_b_id uuid references teams(id) on delete set null,
  score_a integer check (score_a >= 0),
  score_b integer check (score_b >= 0),
  winner_team_id uuid references teams(id) on delete set null,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'finished')),
  scheduled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint matches_teams_diff check (team_a_id is null or team_b_id is null or team_a_id <> team_b_id),
  constraint matches_winner_check check (
    winner_team_id is null or winner_team_id = team_a_id or winner_team_id = team_b_id
  )
);

-- Libro mayor de puntos (inmutable). Un trigger aplica cada movimiento al equipo.
create table if not exists point_movements (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null,
  admin_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists champions (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null unique references tournaments(id) on delete cascade,
  team_id uuid not null references teams(id) on delete cascade,
  title text not null default 'Campeón',
  highlighted boolean not null default true,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists admin_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  description text,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

create table if not exists community_settings (
  id smallint primary key default 1 check (id = 1),
  community_name text not null default 'Comunidad Vipers',
  tagline text not null default 'Competí, mejorá y formá parte',
  description text not null default 'Una comunidad competitiva, unida por la pasión del juego y el espíritu de equipo.',
  about_text text not null default 'Somos Comunidad Vipers, un espacio para equipos competitivos, torneos y amigos.',
  whatsapp_url text,
  instagram_url text,
  tiktok_url text,
  contact_email text,
  updated_by uuid references users(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into community_settings (id) values (1) on conflict (id) do nothing;

-- Imágenes subidas (escudos y portadas). Se guardan en base64 para no
-- depender de otro servicio de archivos. La app las comprime antes de subir.
create table if not exists images (
  id uuid primary key default gen_random_uuid(),
  content_type text not null,
  data text not null,
  uploaded_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. ÍNDICES
-- ---------------------------------------------------------------------------
create index if not exists teams_points_idx on teams (points desc, name asc);
create index if not exists tournaments_status_start_idx on tournaments (status, start_at);
create index if not exists registrations_tournament_idx on tournament_registrations (tournament_id);
create index if not exists registrations_team_idx on tournament_registrations (team_id);
create index if not exists matches_tournament_idx on matches (tournament_id, match_order);
create index if not exists matches_team_a_idx on matches (team_a_id);
create index if not exists matches_team_b_idx on matches (team_b_id);
create index if not exists point_movements_team_idx on point_movements (team_id, created_at desc);
create index if not exists champions_created_idx on champions (created_at desc);
create index if not exists admin_logs_created_idx on admin_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- 3. TRIGGERS DE INTEGRIDAD
-- ---------------------------------------------------------------------------
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function apply_point_movement() returns trigger language plpgsql as $$
begin
  update teams set points = points + new.delta where id = new.team_id;
  return new;
end;
$$;

create or replace function validate_match_result() returns trigger language plpgsql as $$
begin
  -- Si se elimina un equipo, el partido finalizado se conserva como historial.
  if tg_op = 'UPDATE' and old.status = 'finished' and new.status = 'finished' and (
       (old.team_a_id is not null and new.team_a_id is null and not exists (select 1 from teams where id = old.team_a_id))
    or (old.team_b_id is not null and new.team_b_id is null and not exists (select 1 from teams where id = old.team_b_id))
    or (old.winner_team_id is not null and new.winner_team_id is null and not exists (select 1 from teams where id = old.winner_team_id))
  ) then
    return new;
  end if;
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
  else
    new.winner_team_id := null;
  end if;
  return new;
end;
$$;

create or replace function validate_champion() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from tournaments where id = new.tournament_id and status = 'finished') then
    raise exception 'Solo se puede coronar un campeón en un torneo finalizado.';
  end if;
  if not exists (
    select 1 from tournament_registrations
    where tournament_id = new.tournament_id and team_id = new.team_id and status = 'approved'
  ) then
    raise exception 'El campeón debe ser un equipo inscripto en el torneo.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_users_updated on users;
create trigger trg_users_updated before update on users for each row execute function set_updated_at();
drop trigger if exists trg_teams_updated on teams;
create trigger trg_teams_updated before update on teams for each row execute function set_updated_at();
drop trigger if exists trg_tournaments_updated on tournaments;
create trigger trg_tournaments_updated before update on tournaments for each row execute function set_updated_at();
drop trigger if exists trg_matches_updated on matches;
create trigger trg_matches_updated before update on matches for each row execute function set_updated_at();
drop trigger if exists trg_settings_updated on community_settings;
create trigger trg_settings_updated before update on community_settings for each row execute function set_updated_at();
drop trigger if exists trg_matches_result on matches;
create trigger trg_matches_result before insert or update on matches for each row execute function validate_match_result();
drop trigger if exists trg_points_apply on point_movements;
create trigger trg_points_apply after insert on point_movements for each row execute function apply_point_movement();
drop trigger if exists trg_champions_validate on champions;
create trigger trg_champions_validate before insert or update on champions for each row execute function validate_champion();

-- Intentos de ingreso y registro (límite contra fuerza bruta).
-- La API también la crea sola si no existe.
create table if not exists auth_attempts (
  id bigserial primary key,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists auth_attempts_key_idx on auth_attempts (key, created_at desc);

-- ---------------------------------------------------------------------------
-- 4. VISTA DE RANKING (referencia; la API calcula la misma consulta)
-- ---------------------------------------------------------------------------
create or replace view ranking as
with registration_stats as (
  select team_id, count(*)::integer as tournaments_played
  from tournament_registrations
  where status = 'approved'
  group by team_id
),
match_stats as (
  select team_id,
         count(*) filter (where is_winner)::integer as wins,
         count(*) filter (where not is_winner)::integer as losses
  from (
    select team_a_id as team_id, winner_team_id = team_a_id as is_winner
    from matches where status = 'finished' and team_a_id is not null and team_b_id is not null
    union all
    select team_b_id as team_id, winner_team_id = team_b_id as is_winner
    from matches where status = 'finished' and team_a_id is not null and team_b_id is not null
  ) played
  group by team_id
)
select
  t.id, t.name, t.slug, t.description, t.logo_url, t.points,
  coalesce(r.tournaments_played, 0) as tournaments_played,
  coalesce(m.wins, 0) as wins,
  coalesce(m.losses, 0) as losses,
  (case when coalesce(m.wins, 0) + coalesce(m.losses, 0) > 0
        then round(100.0 * coalesce(m.wins, 0) / (coalesce(m.wins, 0) + coalesce(m.losses, 0)), 1)
        else 0 end)::float8 as win_rate,
  (row_number() over (order by t.points desc, coalesce(m.wins, 0) desc, t.name asc))::integer as position
from teams t
left join registration_stats r on r.team_id = t.id
left join match_stats m on m.team_id = t.id
-- Los equipos de cuentas administradoras no compiten.
where not exists (select 1 from users au where au.id = t.owner_id and au.role = 'admin');

-- ---------------------------------------------------------------------------
-- 5. PRIMER ADMINISTRADOR
-- Opción recomendada: poné tu correo en la variable ADMIN_EMAILS de Vercel
-- y la cuenta pasa a admin al iniciar sesión.
-- Alternativa manual (después de registrarte en la web):
--   update users set role = 'admin' where email = 'tu-correo@ejemplo.com';
-- ---------------------------------------------------------------------------
