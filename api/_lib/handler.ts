import type { IncomingMessage, ServerResponse } from 'node:http';
import bcrypt from 'bcryptjs';
import { HttpError, db, isDatabaseConfigured, one, q } from './db.js';
import {
  adminEmails,
  clearSessionCookie,
  getSessionUser,
  setSessionCookie,
  type SessionUser,
} from './auth.js';

// ---------------------------------------------------------------------------
// Fragmentos SQL reutilizables
// ---------------------------------------------------------------------------

const teamRef = (alias: string) =>
  `json_build_object('id', ${alias}.id, 'name', ${alias}.name, 'slug', ${alias}.slug, 'logo_url', ${alias}.logo_url, 'points', ${alias}.points)`;

const nullableTeamRef = (alias: string) =>
  `case when ${alias}.id is null then null else ${teamRef(alias)} end`;

const CHAMPION_SELECT = `
  select c.id, c.tournament_id, c.team_id, c.title, c.highlighted, c.created_at,
         ${teamRef('t')} as team,
         json_build_object('name', tr.name, 'slug', tr.slug, 'start_at', tr.start_at, 'status', tr.status) as tournament
  from champions c
  join teams t on t.id = c.team_id
  join tournaments tr on tr.id = c.tournament_id`;

const TOURNAMENT_SUMMARY_SELECT = `
  select tr.*,
    (select count(*)::int from tournament_registrations r
       where r.tournament_id = tr.id and r.status in ('approved', 'pending')) as registration_count,
    (select json_build_object(
        'id', c.id, 'tournament_id', c.tournament_id, 'team_id', c.team_id, 'title', c.title,
        'highlighted', c.highlighted, 'created_at', c.created_at, 'team', ${teamRef('ct')})
       from champions c join teams ct on ct.id = c.team_id
       where c.tournament_id = tr.id) as champion
  from tournaments tr`;

const MATCH_SELECT = `
  select m.*,
    ${nullableTeamRef('ta')} as team_a,
    ${nullableTeamRef('tb')} as team_b,
    json_build_object('name', tr.name, 'slug', tr.slug, 'status', tr.status) as tournament
  from matches m
  join tournaments tr on tr.id = m.tournament_id
  left join teams ta on ta.id = m.team_a_id
  left join teams tb on tb.id = m.team_b_id`;

const REGISTRATION_WITH_TEAM = `
  select r.*, ${teamRef('t')} as team
  from tournament_registrations r
  join teams t on t.id = r.team_id`;

const LOG_SELECT = `
  select l.id::int as id, l.admin_id, l.action, l.entity_type, l.entity_id, l.description,
         l.old_values, l.new_values, l.created_at,
         case when u.id is null then null
              else json_build_object('email', u.email, 'captain_name', u.captain_name) end as admin
  from admin_logs l
  left join users u on u.id = l.admin_id`;

/** Los equipos de cuentas administradoras no se muestran en listas ni ranking. */
const visibleTeam = (alias: string) =>
  `not exists (select 1 from users au where au.id = ${alias}.owner_id and au.role = 'admin')`;

/** Ranking sin equipos de administradores (misma lógica que la vista `ranking`). */
const RANKING = `(
  with registration_stats as (
    select team_id, count(*)::integer as tournaments_played
    from tournament_registrations where status = 'approved' group by team_id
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
  select t.id, t.name, t.slug, t.description, t.logo_url, t.points,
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
  where ${visibleTeam('t')}
) ranking`;

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

type Params = Record<string, unknown>;
interface Ctx {
  req: IncomingMessage;
  res: ServerResponse;
  user: SessionUser | null;
  params: Params;
}

function str(value: unknown, field: string, { min = 0, max = 5000, optional = false } = {}): string | null {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) {
    if (optional) return null;
    throw new HttpError(400, `Falta el campo: ${field}.`);
  }
  if (typeof value !== 'string') throw new HttpError(400, `El campo ${field} no es válido.`);
  const trimmed = value.trim();
  if (trimmed.length < min) throw new HttpError(400, `${field}: mínimo ${min} caracteres.`);
  if (trimmed.length > max) throw new HttpError(400, `${field}: máximo ${max} caracteres.`);
  return trimmed;
}

function int(value: unknown, field: string, { min = -1e9, max = 1e9, optional = false } = {}): number | null {
  if (value === null || value === undefined || value === '') {
    if (optional) return null;
    throw new HttpError(400, `Falta el campo: ${field}.`);
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `El campo ${field} no es válido.`);
  return n;
}

function oneOf<T extends string>(value: unknown, field: string, options: readonly T[]): T {
  if (typeof value !== 'string' || !options.includes(value as T)) {
    throw new HttpError(400, `El campo ${field} no es válido.`);
  }
  return value as T;
}

function date(value: unknown, field: string, optional = false): string | null {
  if (value === null || value === undefined || value === '') {
    if (optional) return null;
    throw new HttpError(400, `Falta el campo: ${field}.`);
  }
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `La fecha ${field} no es válida.`);
  return d.toISOString();
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'item'
  );
}

async function uniqueSlug(table: 'teams' | 'tournaments', name: string, excludeId?: string) {
  const base = slugify(name);
  const rows = await q<{ slug: string }>(
    `select slug from ${table} where (slug = $1 or slug like $1 || '-%') and id is distinct from $2`,
    [base, excludeId ?? null],
  );
  const taken = new Set(rows.map((row) => row.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 10_000; i += 1) {
    if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function requireUser(ctx: Ctx): SessionUser {
  if (!ctx.user) throw new HttpError(401, 'Tenés que iniciar sesión.');
  return ctx.user;
}

function requireAdmin(ctx: Ctx): SessionUser {
  const user = requireUser(ctx);
  if (user.role !== 'admin') throw new HttpError(403, 'Acceso denegado: se requieren permisos de administrador.');
  return user;
}

async function audit(
  adminId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  description: string,
  oldValues: unknown = null,
  newValues: unknown = null,
) {
  await q(
    `insert into admin_logs (admin_id, action, entity_type, entity_id, description, old_values, new_values)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [
      adminId,
      action,
      entityType,
      entityId,
      description,
      oldValues === null ? null : JSON.stringify(oldValues),
      newValues === null ? null : JSON.stringify(newValues),
    ],
  );
}

async function teamOf(userId: string) {
  return one(`select * from teams where owner_id = $1`, [userId]);
}

function friendlyDbError(error: unknown): HttpError | null {
  if (!error || typeof error !== 'object') return null;
  const e = error as { code?: string; message?: string; constraint?: string };
  if (e.code === 'P0001' && e.message) return new HttpError(400, e.message);
  if (e.code === '23505') {
    const c = e.constraint ?? '';
    if (c.includes('users_email')) return new HttpError(409, 'Ya existe una cuenta registrada con ese correo.');
    if (c.includes('teams_name') || c.includes('teams_owner')) {
      return new HttpError(409, c.includes('owner') ? 'Tu cuenta ya tiene un equipo.' : 'Ya existe un equipo con ese nombre.');
    }
    if (c.includes('champions')) return new HttpError(409, 'Ese torneo ya tiene un campeón.');
    return new HttpError(409, 'Ya existe un registro con esos datos.');
  }
  if (e.code === '23514') return new HttpError(400, 'Algún dato no cumple las reglas (revisá fechas, cupos o puntos).');
  if (e.code === '23503') return new HttpError(400, 'Hay un dato relacionado que no existe.');
  return null;
}

// ---------------------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------------------

type Action = (ctx: Ctx) => Promise<unknown>;

async function getTournamentSummaries(order: 'asc' | 'desc') {
  return q(`${TOURNAMENT_SUMMARY_SELECT} order by tr.start_at ${order}`);
}

function teamInput(params: Params) {
  return {
    name: str(params.name, 'Nombre del equipo', { min: 3, max: 40 })!,
    description: str(params.description, 'Descripción', { max: 280, optional: true }),
    logo_url: str(params.logo_url, 'Escudo', { max: 500, optional: true }),
  };
}

function tournamentInput(params: Params) {
  return {
    name: str(params.name, 'Nombre', { min: 3, max: 80 })!,
    description: str(params.description, 'Descripción', { max: 2000, optional: true }),
    rules: str(params.rules, 'Reglas', { max: 8000, optional: true }),
    image_url: str(params.image_url, 'Imagen', { max: 500, optional: true }),
    game: str(params.game, 'Juego', { max: 60 })!,
    format: str(params.format, 'Formato', { max: 80 })!,
    status: oneOf(params.status, 'Estado', ['upcoming', 'ongoing', 'finished'] as const),
    max_teams: int(params.max_teams, 'Cupo', { min: 2, max: 256 })!,
    start_at: date(params.start_at, 'inicio')!,
    end_at: date(params.end_at, 'fin', true),
    registration_open: Boolean(params.registration_open),
  };
}

function matchInput(params: Params) {
  return {
    tournament_id: str(params.tournament_id, 'Torneo')!,
    round_name: str(params.round_name, 'Ronda', { min: 1, max: 60 })!,
    match_order: int(params.match_order, 'Orden', { min: 0, max: 10_000 })!,
    team_a_id: str(params.team_a_id, 'Equipo A', { optional: true }),
    team_b_id: str(params.team_b_id, 'Equipo B', { optional: true }),
    score_a: int(params.score_a, 'Marcador A', { min: 0, max: 999, optional: true }),
    score_b: int(params.score_b, 'Marcador B', { min: 0, max: 999, optional: true }),
    status: oneOf(params.status, 'Estado', ['scheduled', 'live', 'finished'] as const),
    scheduled_at: date(params.scheduled_at, 'fecha', true),
  };
}

const actions: Record<string, Action> = {
  // ----- Público ----------------------------------------------------------
  status: async () => ({ configured: isDatabaseConfigured() }),

  home: async () => {
    const [stats, next, topTeams, champions] = await Promise.all([
      one<{ tournaments: number; teams: number; champions: number }>(
        `select (select count(*)::int from tournaments where status = 'finished') as tournaments,
                (select count(*)::int from teams t where ${visibleTeam('t')}) as teams,
                (select count(*)::int from champions) as champions`,
      ),
      one(`${TOURNAMENT_SUMMARY_SELECT} where tr.status = 'upcoming' order by tr.start_at asc limit 1`),
      q(`select * from ${RANKING} order by position asc limit 3`),
      q(`${CHAMPION_SELECT} order by c.created_at desc limit 4`),
    ]);
    return {
      stats: stats ?? { tournaments: 0, teams: 0, champions: 0 },
      nextTournament: next,
      featuredTournament: next,
      topTeams,
      champions,
    };
  },

  ranking: async () => q(`select * from ${RANKING} order by position asc`),

  championHistory: async () => q(`${CHAMPION_SELECT} order by c.created_at desc`),

  teamProfile: async ({ params }) => {
    const slug = str(params.slug, 'slug')!;
    const team = await one<{ id: string }>(
      `select id, owner_id, name, slug, description, logo_url, points, created_at, updated_at
       from teams t where slug = $1 and ${visibleTeam('t')}`,
      [slug],
    );
    if (!team) return null;
    const [ranking, matches, champions, registrations] = await Promise.all([
      one(`select * from ${RANKING} where id = $1`, [team.id]),
      q(`${MATCH_SELECT} where m.team_a_id = $1 or m.team_b_id = $1 order by m.scheduled_at desc nulls last`, [team.id]),
      q(`${CHAMPION_SELECT} where c.team_id = $1 order by c.created_at desc`, [team.id]),
      q(
        `select r.*, to_json(tr) as tournament
         from tournament_registrations r join tournaments tr on tr.id = r.tournament_id
         where r.team_id = $1 order by tr.start_at desc`,
        [team.id],
      ),
    ]);
    return { team, ranking, matches, champions, registrations };
  },

  pointMovements: async (ctx) => {
    const user = requireUser(ctx);
    const teamId = str(ctx.params.teamId, 'equipo')!;
    const team = await one<{ owner_id: string | null }>(`select owner_id from teams where id = $1`, [teamId]);
    if (!team) return [];
    if (user.role !== 'admin' && team.owner_id !== user.id) throw new HttpError(403, 'No podés ver estos movimientos.');
    return q(`select * from point_movements where team_id = $1 order by created_at desc limit 30`, [teamId]);
  },

  tournaments: async () => getTournamentSummaries('asc'),

  tournamentDetail: async ({ params }) => {
    const slug = str(params.slug, 'slug')!;
    const tournament = await one<{ id: string }>(`select * from tournaments where slug = $1`, [slug]);
    if (!tournament) return null;
    const [registrations, matches, champion] = await Promise.all([
      q(`${REGISTRATION_WITH_TEAM} where r.tournament_id = $1 order by r.registered_at asc`, [tournament.id]),
      q(`${MATCH_SELECT} where m.tournament_id = $1 order by m.match_order asc`, [tournament.id]),
      one(`${CHAMPION_SELECT} where c.tournament_id = $1`, [tournament.id]),
    ]);
    return { tournament, registrations, matches, champion };
  },

  community: async () => one(`select * from community_settings where id = 1`),

  teamNameTaken: async ({ params }) => {
    const name = str(params.name, 'nombre')!;
    const row = await one(`select 1 from teams where lower(name) = lower($1)`, [name]);
    return Boolean(row);
  },

  // ----- Cuenta -----------------------------------------------------------
  me: async ({ user }) => {
    if (!user) return { user: null, team: null };
    return { user, team: user.role === 'admin' ? null : await teamOf(user.id) };
  },

  signUp: async (ctx) => {
    const email = str(ctx.params.email, 'Correo', { max: 200 })!.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Ingresá un correo válido.');
    const password = typeof ctx.params.password === 'string' ? ctx.params.password : '';
    if (password.length < 8) throw new HttpError(400, 'La contraseña debe tener al menos 8 caracteres.');
    if (password.length > 200) throw new HttpError(400, 'La contraseña es demasiado larga.');
    const captainName = str(ctx.params.captainName, 'Nombre del capitán', { min: 2, max: 60 })!;
    const team = teamInput({ name: ctx.params.teamName, description: ctx.params.description });

    if (await one(`select 1 from users where email = $1`, [email])) {
      throw new HttpError(409, 'Ya existe una cuenta registrada con ese correo.');
    }
    if (!adminEmails().includes(email) && (await one(`select 1 from teams where lower(name) = lower($1)`, [team.name]))) {
      throw new HttpError(409, 'Ya existe un equipo con ese nombre.');
    }

    const hash = await bcrypt.hash(password, 10);
    const role = adminEmails().includes(email) ? 'admin' : 'team';
    const sql = db();
    const insertUser = sql.query(
      `insert into users (email, password_hash, captain_name, role) values ($1, $2, $3, $4) returning id`,
      [email, hash, captainName, role],
    );
    // Las cuentas administradoras no tienen equipo público.
    const [users] =
      role === 'admin'
        ? await sql.transaction([insertUser])
        : await sql.transaction([
            insertUser,
            sql.query(
              `insert into teams (owner_id, name, slug, description) select id, $2, $3, $4 from users where email = $1`,
              [email, team.name, await uniqueSlug('teams', team.name), team.description],
            ),
          ]);
    const userId = (users as { id: string }[])[0].id;
    await setSessionCookie(ctx.req, ctx.res, userId);
    return { ok: true };
  },

  signIn: async (ctx) => {
    const email = str(ctx.params.email, 'Correo', { max: 200 })!.toLowerCase();
    const password = typeof ctx.params.password === 'string' ? ctx.params.password : '';
    const found = await one<{ id: string; password_hash: string; role: string }>(
      `select id, password_hash, role from users where email = $1`,
      [email],
    );
    if (!found) {
      // Mismo costo que una comparación real para no revelar qué correos existen.
      await bcrypt.hash(password || 'x', 10);
      throw new HttpError(401, 'Correo o contraseña incorrectos.');
    }
    if (!(await bcrypt.compare(password, found.password_hash))) {
      throw new HttpError(401, 'Correo o contraseña incorrectos.');
    }
    if (found.role !== 'admin' && adminEmails().includes(email)) {
      await q(`update users set role = 'admin' where id = $1`, [found.id]);
    }
    await setSessionCookie(ctx.req, ctx.res, found.id);
    return { ok: true };
  },

  signOut: async (ctx) => {
    clearSessionCookie(ctx.req, ctx.res);
    return { ok: true };
  },

  ensureTeam: async (ctx) => {
    const user = requireUser(ctx);
    if (user.role === 'admin') throw new HttpError(400, 'Las cuentas de administrador no tienen equipo.');
    const existing = await teamOf(user.id);
    if (existing) return existing;
    const input = teamInput({ name: ctx.params.teamName, description: ctx.params.description });
    const slug = await uniqueSlug('teams', input.name);
    return one(
      `insert into teams (owner_id, name, slug, description) values ($1, $2, $3, $4) returning *`,
      [user.id, input.name, slug, input.description],
    );
  },

  updateMyTeam: async (ctx) => {
    const user = requireUser(ctx);
    const teamId = str(ctx.params.teamId, 'equipo')!;
    const current = await one<{ owner_id: string | null; name: string }>(`select owner_id, name from teams where id = $1`, [teamId]);
    if (!current) throw new HttpError(404, 'El equipo no existe.');
    if (current.owner_id !== user.id && user.role !== 'admin') throw new HttpError(403, 'Solo el dueño puede editar el equipo.');
    const input = teamInput(ctx.params);
    const slug = input.name === current.name ? null : await uniqueSlug('teams', input.name, teamId);
    return one(
      `update teams set name = $2, description = $3, logo_url = $4, slug = coalesce($5, slug)
       where id = $1 returning *`,
      [teamId, input.name, input.description, input.logo_url, slug],
    );
  },

  register: async (ctx) => {
    const user = requireUser(ctx);
    const tournamentId = str(ctx.params.tournamentId, 'torneo')!;
    if (user.role === 'admin') throw new HttpError(400, 'Las cuentas de administrador no se inscriben en torneos.');
    const team = await teamOf(user.id);
    if (!team) throw new HttpError(400, 'Primero tenés que registrar tu equipo.');
    const tournament = await one<{ status: string; registration_open: boolean; start_at: string; max_teams: number }>(
      `select status, registration_open, start_at, max_teams from tournaments where id = $1`,
      [tournamentId],
    );
    if (!tournament) throw new HttpError(404, 'El torneo no existe.');
    if (tournament.status !== 'upcoming' || !tournament.registration_open) throw new HttpError(400, 'Las inscripciones están cerradas.');
    if (new Date(tournament.start_at).getTime() <= Date.now()) throw new HttpError(400, 'El torneo ya comenzó.');
    const reg = await one<{ status: string }>(
      `select status from tournament_registrations where tournament_id = $1 and team_id = $2`,
      [tournamentId, team.id],
    );
    if (reg && (reg.status === 'approved' || reg.status === 'pending')) throw new HttpError(409, 'Tu equipo ya está inscripto en este torneo.');
    const inserted = await q(
      `insert into tournament_registrations (tournament_id, team_id, status, reviewed_at, reviewed_by)
       select $1, $2, 'approved', now(), $3
       where (select count(*) from tournament_registrations
              where tournament_id = $1 and status in ('pending', 'approved')) < $4
       on conflict (tournament_id, team_id) do update
         set status = 'approved', registered_at = now(), reviewed_at = now(), reviewed_by = $3
       returning id`,
      [tournamentId, team.id, user.id, tournament.max_teams],
    );
    if (inserted.length === 0) throw new HttpError(409, 'El torneo ya alcanzó el cupo máximo.');
    return { ok: true };
  },

  withdraw: async (ctx) => {
    const user = requireUser(ctx);
    const tournamentId = str(ctx.params.tournamentId, 'torneo')!;
    const team = await teamOf(user.id);
    if (!team) throw new HttpError(400, 'No tenés un equipo registrado.');
    const t = await one<{ status: string }>(`select status from tournaments where id = $1`, [tournamentId]);
    if (t?.status !== 'upcoming') throw new HttpError(400, 'Solo podés retirarte de torneos próximos.');
    const rows = await q(
      `update tournament_registrations set status = 'withdrawn', reviewed_at = now(), reviewed_by = $3
       where tournament_id = $1 and team_id = $2 returning id`,
      [tournamentId, team.id, user.id],
    );
    if (rows.length === 0) throw new HttpError(400, 'No estás inscripto en este torneo.');
    return { ok: true };
  },

  uploadImage: async (ctx) => {
    const user = requireUser(ctx);
    const dataUrl = typeof ctx.params.dataUrl === 'string' ? ctx.params.dataUrl : '';
    const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) throw new HttpError(400, 'El archivo debe ser una imagen PNG, JPG, WEBP o GIF.');
    if (match[2].length > 1_500_000) throw new HttpError(413, 'La imagen es demasiado pesada (máx. ~1 MB después de comprimir).');
    const row = await one<{ id: string }>(
      `insert into images (content_type, data, uploaded_by) values ($1, $2, $3) returning id`,
      [match[1], match[2], user.id],
    );
    return { url: `/api?img=${row!.id}` };
  },

  // ----- Administración ---------------------------------------------------
  adminDashboard: async (ctx) => {
    requireAdmin(ctx);
    const [counts, recent, teamList, logs] = await Promise.all([
      one<{ tournaments: number; teams: number; champions: number }>(
        `select (select count(*)::int from tournaments) as tournaments,
                (select count(*)::int from teams t where ${visibleTeam('t')}) as teams,
                (select count(*)::int from champions) as champions`,
      ),
      q(`select * from tournaments order by created_at desc limit 5`),
      q(`select * from teams t where ${visibleTeam('t')} order by points desc, name asc`),
      q(`${LOG_SELECT} order by l.created_at desc limit 6`),
    ]);
    return {
      ...(counts ?? { tournaments: 0, teams: 0, champions: 0 }),
      latestTournament: recent[0] ?? null,
      recentTournaments: recent,
      teamList,
      logs,
    };
  },

  adminTeams: async (ctx) => {
    requireAdmin(ctx);
    return q(
      `select t.*, case when u.id is null then null
              else json_build_object('email', u.email, 'captain_name', u.captain_name) end as owner
       from teams t left join users u on u.id = t.owner_id
       where ${visibleTeam('t')}
       order by t.points desc, t.name asc`,
    );
  },

  createTournament: async (ctx) => {
    const admin = requireAdmin(ctx);
    const input = tournamentInput(ctx.params);
    const slug = await uniqueSlug('tournaments', input.name);
    const row = await one<{ id: string }>(
      `insert into tournaments (name, slug, description, rules, image_url, game, format, status, max_teams,
                                start_at, end_at, registration_open, created_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning *`,
      [input.name, slug, input.description, input.rules, input.image_url, input.game, input.format, input.status,
        input.max_teams, input.start_at, input.end_at, input.registration_open, admin.id],
    );
    await audit(admin.id, 'insert', 'tournaments', row!.id, `Torneo creado: ${input.name}`, null, input);
    return row;
  },

  updateTournament: async (ctx) => {
    const admin = requireAdmin(ctx);
    const id = str(ctx.params.id, 'id')!;
    const input = tournamentInput(ctx.params);
    const old = await one<{ name: string }>(`select * from tournaments where id = $1`, [id]);
    if (!old) throw new HttpError(404, 'El torneo no existe.');
    const slug = input.name === old.name ? null : await uniqueSlug('tournaments', input.name, id);
    const row = await one(
      `update tournaments set name=$2, description=$3, rules=$4, image_url=$5, game=$6, format=$7, status=$8,
              max_teams=$9, start_at=$10, end_at=$11, registration_open=$12, slug = coalesce($13, slug)
       where id = $1 returning *`,
      [id, input.name, input.description, input.rules, input.image_url, input.game, input.format, input.status,
        input.max_teams, input.start_at, input.end_at, input.registration_open, slug],
    );
    await audit(admin.id, 'update', 'tournaments', id, `Torneo editado: ${input.name}`, old, input);
    return row;
  },

  deleteTournament: async (ctx) => {
    const admin = requireAdmin(ctx);
    const id = str(ctx.params.id, 'id')!;
    const old = await one<{ name: string }>(`delete from tournaments where id = $1 returning *`, [id]);
    if (old) await audit(admin.id, 'delete', 'tournaments', id, `Torneo eliminado: ${old.name}`, old);
    return { ok: true };
  },

  deleteAllTournaments: async (ctx) => {
    const admin = requireAdmin(ctx);
    if (ctx.params.confirmation !== 'ELIMINAR TODO') throw new HttpError(400, 'Confirmación incorrecta. Escribí ELIMINAR TODO.');
    const rows = await q(`delete from tournaments returning id`);
    await audit(admin.id, 'delete_all', 'tournament', null, 'Se eliminaron todos los torneos', { deleted_count: rows.length });
    return rows.length;
  },

  updateTeamByAdmin: async (ctx) => {
    const admin = requireAdmin(ctx);
    const id = str(ctx.params.id, 'id')!;
    const input = teamInput(ctx.params);
    const old = await one<{ name: string }>(`select * from teams where id = $1`, [id]);
    if (!old) throw new HttpError(404, 'El equipo no existe.');
    const slug = input.name === old.name ? null : await uniqueSlug('teams', input.name, id);
    const row = await one(
      `update teams set name = $2, description = $3, logo_url = $4, slug = coalesce($5, slug) where id = $1 returning *`,
      [id, input.name, input.description, input.logo_url, slug],
    );
    await audit(admin.id, 'update', 'teams', id, `Equipo editado: ${input.name}`, old, input);
    return row;
  },

  deleteTeam: async (ctx) => {
    const admin = requireAdmin(ctx);
    const id = str(ctx.params.id, 'id')!;
    const old = await one<{ name: string }>(`delete from teams where id = $1 returning *`, [id]);
    if (old) await audit(admin.id, 'delete', 'teams', id, `Equipo eliminado: ${old.name}`, old);
    return { ok: true };
  },

  adjustPoints: async (ctx) => {
    const admin = requireAdmin(ctx);
    const teamId = str(ctx.params.teamId, 'equipo')!;
    const delta = int(ctx.params.delta, 'puntos', { min: -100_000, max: 100_000 })!;
    const reason = str(ctx.params.reason, 'Motivo', { min: 3, max: 200 })!;
    if (delta === 0) throw new HttpError(400, 'El ajuste de puntos no puede ser cero.');
    const row = await one<{ old_points: number; inserted: number }>(
      `with t as (select id, points from teams where id = $1 for update),
            mv as (insert into point_movements (team_id, delta, reason, admin_id)
                   select id, $2, $3, $4 from t where t.points + $2 >= 0 returning id)
       select t.points as old_points, (select count(*)::int from mv) as inserted from t`,
      [teamId, delta, reason, admin.id],
    );
    if (!row) throw new HttpError(404, 'El equipo no existe.');
    if (!row.inserted) throw new HttpError(400, 'El equipo no tiene puntos suficientes para ese ajuste.');
    const newPoints = row.old_points + delta;
    await audit(admin.id, 'points_adjust', 'team', teamId, 'Ajuste manual de puntos', { points: row.old_points }, { points: newPoints, delta, reason });
    return newPoints;
  },

  adminMatches: async (ctx) => {
    requireAdmin(ctx);
    const tournamentId = str(ctx.params.tournamentId, 'torneo')!;
    return q(`${MATCH_SELECT} where m.tournament_id = $1 order by m.match_order asc`, [tournamentId]);
  },

  tournamentRegistrations: async (ctx) => {
    requireAdmin(ctx);
    const tournamentId = str(ctx.params.tournamentId, 'torneo')!;
    return q(`${REGISTRATION_WITH_TEAM} where r.tournament_id = $1 and r.status = 'approved' order by r.registered_at asc`, [tournamentId]);
  },

  allApprovedRegistrations: async (ctx) => {
    requireAdmin(ctx);
    return q(`${REGISTRATION_WITH_TEAM} where r.status = 'approved'`);
  },

  createMatch: async (ctx) => {
    const admin = requireAdmin(ctx);
    const m = matchInput(ctx.params);
    const row = await one<{ id: string }>(
      `insert into matches (tournament_id, round_name, match_order, team_a_id, team_b_id, score_a, score_b, status, scheduled_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
      [m.tournament_id, m.round_name, m.match_order, m.team_a_id, m.team_b_id, m.score_a, m.score_b, m.status, m.scheduled_at],
    );
    await audit(admin.id, 'insert', 'matches', row!.id, `Partido creado: ${m.round_name}`, null, m);
    return row;
  },

  updateMatch: async (ctx) => {
    const admin = requireAdmin(ctx);
    const id = str(ctx.params.id, 'id')!;
    const m = matchInput(ctx.params);
    const old = await one(`select * from matches where id = $1`, [id]);
    if (!old) throw new HttpError(404, 'El partido no existe.');
    const row = await one(
      `update matches set tournament_id=$2, round_name=$3, match_order=$4, team_a_id=$5, team_b_id=$6,
              score_a=$7, score_b=$8, status=$9, scheduled_at=$10 where id = $1 returning *`,
      [id, m.tournament_id, m.round_name, m.match_order, m.team_a_id, m.team_b_id, m.score_a, m.score_b, m.status, m.scheduled_at],
    );
    await audit(admin.id, 'update', 'matches', id, `Partido editado: ${m.round_name}`, old, m);
    return row;
  },

  deleteMatch: async (ctx) => {
    const admin = requireAdmin(ctx);
    const id = str(ctx.params.id, 'id')!;
    const old = await one(`delete from matches where id = $1 returning *`, [id]);
    if (old) await audit(admin.id, 'delete', 'matches', id, 'Partido eliminado', old);
    return { ok: true };
  },

  adminChampions: async (ctx) => {
    requireAdmin(ctx);
    return q(`${CHAMPION_SELECT} order by c.created_at desc`);
  },

  saveChampion: async (ctx) => {
    const admin = requireAdmin(ctx);
    const tournamentId = str(ctx.params.tournament_id, 'Torneo')!;
    const teamId = str(ctx.params.team_id, 'Equipo')!;
    const title = str(ctx.params.title, 'Título', { min: 3, max: 80 })!;
    const highlighted = Boolean(ctx.params.highlighted);
    const row = await one<{ id: string }>(
      `insert into champions (tournament_id, team_id, title, highlighted, created_by)
       values ($1, $2, $3, $4, $5)
       on conflict (tournament_id) do update set team_id = excluded.team_id, title = excluded.title,
         highlighted = excluded.highlighted
       returning *`,
      [tournamentId, teamId, title, highlighted, admin.id],
    );
    await audit(admin.id, 'insert', 'champions', row!.id, `Campeón coronado: ${title}`, null, { tournamentId, teamId, title, highlighted });
    return row;
  },

  deleteChampion: async (ctx) => {
    const admin = requireAdmin(ctx);
    const id = str(ctx.params.id, 'id')!;
    const old = await one(`delete from champions where id = $1 returning *`, [id]);
    if (old) await audit(admin.id, 'delete', 'champions', id, 'Campeón eliminado', old);
    return { ok: true };
  },

  adminLogs: async (ctx) => {
    requireAdmin(ctx);
    const limit = int(ctx.params.limit ?? 100, 'límite', { min: 1, max: 500 })!;
    return q(`${LOG_SELECT} order by l.created_at desc limit $1`, [limit]);
  },

  updateCommunity: async (ctx) => {
    const admin = requireAdmin(ctx);
    const p = ctx.params;
    const values = {
      community_name: str(p.community_name, 'Nombre', { min: 3, max: 80 })!,
      tagline: str(p.tagline, 'Lema', { max: 120, optional: true }) ?? '',
      description: str(p.description, 'Descripción', { max: 400, optional: true }) ?? '',
      about_text: str(p.about_text, 'Sobre nosotros', { max: 2400, optional: true }) ?? '',
      whatsapp_url: str(p.whatsapp_url, 'WhatsApp', { max: 300, optional: true }),
      instagram_url: str(p.instagram_url, 'Instagram', { max: 300, optional: true }),
      tiktok_url: str(p.tiktok_url, 'TikTok', { max: 300, optional: true }),
      contact_email: str(p.contact_email, 'Email', { max: 200, optional: true }),
    };
    const old = await one(`select * from community_settings where id = 1`);
    const row = await one(
      `insert into community_settings (id, community_name, tagline, description, about_text, whatsapp_url,
                                       instagram_url, tiktok_url, contact_email, updated_by)
       values (1, $1, $2, $3, $4, $5, $6, $7, $8, $9)
       on conflict (id) do update set community_name = excluded.community_name, tagline = excluded.tagline,
         description = excluded.description, about_text = excluded.about_text, whatsapp_url = excluded.whatsapp_url,
         instagram_url = excluded.instagram_url, tiktok_url = excluded.tiktok_url,
         contact_email = excluded.contact_email, updated_by = excluded.updated_by
       returning *`,
      [values.community_name, values.tagline, values.description, values.about_text, values.whatsapp_url,
        values.instagram_url, values.tiktok_url, values.contact_email, admin.id],
    );
    await audit(admin.id, 'update', 'community_settings', '1', 'Configuración de la comunidad actualizada', old, values);
    return row;
  },

  tournamentSummariesForAdmin: async (ctx) => {
    requireAdmin(ctx);
    return getTournamentSummaries('desc');
  },

  rankingForAdmin: async (ctx) => {
    requireAdmin(ctx);
    return q(`select * from ${RANKING} order by position asc`);
  },
};

// ---------------------------------------------------------------------------
// Entrada HTTP
// ---------------------------------------------------------------------------

async function readBody(req: IncomingMessage): Promise<Params> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed && typeof preParsed === 'object') return preParsed as Params;
  if (typeof preParsed === 'string') return preParsed ? JSON.parse(preParsed) : {};
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > 4_000_000) throw new HttpError(413, 'La solicitud es demasiado grande.');
    chunks.push(chunk as Buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function serveImage(res: ServerResponse, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res, 400, { error: 'Imagen inválida.' });
  const row = await one<{ content_type: string; data: string }>(`select content_type, data from images where id = $1`, [id]);
  if (!row) return send(res, 404, { error: 'Imagen no encontrada.' });
  res.statusCode = 200;
  res.setHeader('Content-Type', row.content_type);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.end(Buffer.from(row.data, 'base64'));
}

export async function handle(req: IncomingMessage, res: ServerResponse) {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (req.method === 'GET') {
      const img = url.searchParams.get('img');
      if (img) return await serveImage(res, img);
      return send(res, 200, { configured: isDatabaseConfigured() });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'Método no permitido.' });

    const body = await readBody(req);
    const name = typeof body.action === 'string' ? body.action : '';
    const action = Object.prototype.hasOwnProperty.call(actions, name) ? actions[name] : undefined;
    if (!action) return send(res, 404, { error: `Acción desconocida: ${name}` });
    if (name !== 'status' && !isDatabaseConfigured()) {
      return send(res, 503, { error: 'La base de datos no está configurada (falta DATABASE_URL).', code: 'not_configured' });
    }

    const user = name === 'status' ? null : await getSessionUser(req);
    const params = (body.params && typeof body.params === 'object' ? body.params : {}) as Params;
    const data = await action({ req, res, user, params });
    return send(res, 200, { data: data ?? null });
  } catch (error) {
    if (error instanceof HttpError) return send(res, error.status, { error: error.message });
    const friendly = friendlyDbError(error);
    if (friendly) return send(res, friendly.status, { error: friendly.message });
    if (error instanceof SyntaxError) return send(res, 400, { error: 'JSON inválido.' });
    console.error('[api] error inesperado', error);
    return send(res, 500, { error: 'Error interno del servidor. Probá de nuevo en un momento.' });
  }
}
