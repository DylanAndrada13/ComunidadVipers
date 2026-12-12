import type {
  AdminLog,
  Champion,
  CommunitySettings,
  Match,
  RankingTeam,
  Registration,
  Team,
  Tournament,
  TournamentSummary,
} from '../types';

const day = 86_400_000;
const now = Date.now();
const iso = (days: number, hours = 0) => new Date(now + days * day + hours * 3_600_000).toISOString();

export const DEMO_TEAMS: Team[] = [
  {
    id: 'demo-team-1',
    name: 'Vipers Elite',
    slug: 'vipers-elite',
    description: 'El roster principal de Comunidad Vipers. Disciplina, estrategia y hambre de victoria.',
    logo_url: null,
    points: 2450,
  },
  {
    id: 'demo-team-2',
    name: 'Shadow Team',
    slug: 'shadow-team',
    description: 'Un equipo que crece partido a partido y nunca baja los brazos.',
    logo_url: null,
    points: 2180,
  },
  {
    id: 'demo-team-3',
    name: 'Venom Squad',
    slug: 'venom-squad',
    description: 'Velocidad, presión y coordinación. Un rival incómodo para cualquiera.',
    logo_url: null,
    points: 1950,
  },
  {
    id: 'demo-team-4',
    name: 'Dragon Force',
    slug: 'dragon-force',
    description: 'Experiencia competitiva y una identidad de juego agresiva.',
    logo_url: null,
    points: 1820,
  },
  {
    id: 'demo-team-5',
    name: 'Royal Team',
    slug: 'royal-team',
    description: 'Un proyecto joven con ambición de llegar a lo más alto.',
    logo_url: null,
    points: 1720,
  },
  {
    id: 'demo-team-6',
    name: 'Storm Gaming',
    slug: 'storm-gaming',
    description: 'Juego en equipo y lectura de mapa. Peligrosos en fases de grupos.',
    logo_url: null,
    points: 1680,
  },
  {
    id: 'demo-team-7',
    name: 'Phoenix Team',
    slug: 'phoenix-team',
    description: 'Renacen en cada torneo y compiten hasta la última ronda.',
    logo_url: null,
    points: 1600,
  },
  {
    id: 'demo-team-8',
    name: 'Infinity Esports',
    slug: 'infinity-esports',
    description: 'La nueva generación de la comunidad. Futuro y talento.',
    logo_url: null,
    points: 1520,
  },
];

const rankingBase = [
  { team: DEMO_TEAMS[0], tournaments: 12, wins: 10, losses: 2 },
  { team: DEMO_TEAMS[1], tournaments: 11, wins: 8, losses: 3 },
  { team: DEMO_TEAMS[2], tournaments: 10, wins: 7, losses: 3 },
  { team: DEMO_TEAMS[3], tournaments: 10, wins: 6, losses: 4 },
  { team: DEMO_TEAMS[4], tournaments: 9, wins: 6, losses: 3 },
  { team: DEMO_TEAMS[5], tournaments: 9, wins: 5, losses: 4 },
  { team: DEMO_TEAMS[6], tournaments: 8, wins: 5, losses: 3 },
  { team: DEMO_TEAMS[7], tournaments: 8, wins: 4, losses: 4 },
];

export const DEMO_RANKING: RankingTeam[] = rankingBase.map((row, index) => ({
  ...row.team,
  position: index + 1,
  tournaments_played: row.tournaments,
  wins: row.wins,
  losses: row.losses,
  win_rate: row.wins + row.losses > 0 ? Math.round((row.wins / (row.wins + row.losses)) * 1000) / 10 : 0,
}));

export const DEMO_TOURNAMENTS: Tournament[] = [
  {
    id: 'demo-tournament-1',
    name: 'Torneo Vipers #14',
    slug: 'torneo-vipers-14',
    description:
      'El próximo gran desafío de la comunidad. Ocho equipos, una sola copa y una noche de competencia al máximo nivel.',
    rules:
      'Formato 5v5 con eliminación directa. Los partidos se juegan al mejor de tres (BO3). Está prohibido el uso de cuentas compartidas. Cada equipo debe presentarse 15 minutos antes del horario oficial. Las decisiones del staff son finales.',
    image_url: null,
    game: 'Free Fire',
    format: '5v5 - Eliminación Directa',
    status: 'upcoming',
    max_teams: 32,
    start_at: iso(5, 21),
    end_at: iso(6, 1),
    registration_open: true,
    created_at: iso(-7),
    updated_at: iso(-1),
  },
  {
    id: 'demo-tournament-2',
    name: 'Copa Vipers Autumn',
    slug: 'copa-vipers-autumn',
    description:
      'La copa de mitad de temporada. Fase de grupos y playoffs para definir al equipo más regular de la comunidad.',
    rules:
      'Fase de grupos todos contra todos. Los dos mejores de cada grupo avanzan a semifinales. Partidos BO3. Puntaje: victoria 3 puntos, derrota 0. Desempate por diferencia de rondas.',
    image_url: null,
    game: 'Free Fire',
    format: '5v5 - Fase de grupos',
    status: 'ongoing',
    max_teams: 16,
    start_at: iso(-2, 20),
    end_at: iso(1, 23),
    registration_open: false,
    created_at: iso(-21),
    updated_at: iso(-2),
  },
  {
    id: 'demo-tournament-3',
    name: 'Torneo Vipers #13',
    slug: 'torneo-vipers-13',
    description: 'Una edición histórica que se definió en la última ronda de la gran final.',
    rules: 'Eliminación directa BO3. Gran final BO5.',
    image_url: null,
    game: 'Free Fire',
    format: '5v5 - Eliminación Directa',
    status: 'finished',
    max_teams: 16,
    start_at: iso(-20, 21),
    end_at: iso(-18, 23),
    registration_open: false,
    created_at: iso(-40),
    updated_at: iso(-18),
  },
  {
    id: 'demo-tournament-4',
    name: 'Torneo Vipers #12',
    slug: 'torneo-vipers-12',
    description: 'El torneo donde Vipers Elite comenzó su racha de campeonatos.',
    rules: 'Eliminación directa BO3. Gran final BO5.',
    image_url: null,
    game: 'Free Fire',
    format: '5v5 - Eliminación Directa',
    status: 'finished',
    max_teams: 16,
    start_at: iso(-50, 21),
    end_at: iso(-48, 23),
    registration_open: false,
    created_at: iso(-70),
    updated_at: iso(-48),
  },
  {
    id: 'demo-tournament-5',
    name: 'Copa Vipers Winter',
    slug: 'copa-vipers-winter',
    description: 'La copa de invierno coronó a Shadow Team en una final ajustada.',
    rules: 'Fase de grupos y playoffs. BO3.',
    image_url: null,
    game: 'Free Fire',
    format: '5v5 - Fase de grupos',
    status: 'finished',
    max_teams: 16,
    start_at: iso(-90, 20),
    end_at: iso(-88, 23),
    registration_open: false,
    created_at: iso(-110),
    updated_at: iso(-88),
  },
  {
    id: 'demo-tournament-6',
    name: 'Torneo Vipers #11',
    slug: 'torneo-vipers-11',
    description: 'Venom Squad se quedó con una edición muy disputada.',
    rules: 'Eliminación directa BO3.',
    image_url: null,
    game: 'Free Fire',
    format: '5v5 - Eliminación Directa',
    status: 'finished',
    max_teams: 16,
    start_at: iso(-120, 21),
    end_at: iso(-118, 23),
    registration_open: false,
    created_at: iso(-140),
    updated_at: iso(-118),
  },
];

const teamRef = (team: Team) => ({
  id: team.id,
  name: team.name,
  slug: team.slug,
  logo_url: team.logo_url,
  points: team.points,
});

export const DEMO_REGISTRATIONS: Registration[] = DEMO_TOURNAMENTS.flatMap((tournament) =>
  DEMO_TEAMS.map((team, index) => ({
    id: `demo-reg-${tournament.id}-${team.id}`,
    tournament_id: tournament.id,
    team_id: team.id,
    status: 'approved' as const,
    registered_at: iso(-Math.max(1, 6 - index), 12),
    team: teamRef(team),
  })),
);

export const DEMO_CHAMPIONS: Champion[] = [
  {
    id: 'demo-champion-1',
    tournament_id: DEMO_TOURNAMENTS[2].id,
    team_id: DEMO_TEAMS[0].id,
    title: 'Campeones del Torneo Vipers #13',
    highlighted: true,
    created_at: iso(-18, 23),
    team: teamRef(DEMO_TEAMS[0]),
    tournament: {
      name: DEMO_TOURNAMENTS[2].name,
      slug: DEMO_TOURNAMENTS[2].slug,
      start_at: DEMO_TOURNAMENTS[2].start_at,
      status: DEMO_TOURNAMENTS[2].status,
    },
  },
  {
    id: 'demo-champion-2',
    tournament_id: DEMO_TOURNAMENTS[3].id,
    team_id: DEMO_TEAMS[0].id,
    title: 'Campeones del Torneo Vipers #12',
    highlighted: true,
    created_at: iso(-48, 23),
    team: teamRef(DEMO_TEAMS[0]),
    tournament: {
      name: DEMO_TOURNAMENTS[3].name,
      slug: DEMO_TOURNAMENTS[3].slug,
      start_at: DEMO_TOURNAMENTS[3].start_at,
      status: DEMO_TOURNAMENTS[3].status,
    },
  },
  {
    id: 'demo-champion-3',
    tournament_id: DEMO_TOURNAMENTS[4].id,
    team_id: DEMO_TEAMS[1].id,
    title: 'Campeones de la Copa Vipers Winter',
    highlighted: true,
    created_at: iso(-88, 23),
    team: teamRef(DEMO_TEAMS[1]),
    tournament: {
      name: DEMO_TOURNAMENTS[4].name,
      slug: DEMO_TOURNAMENTS[4].slug,
      start_at: DEMO_TOURNAMENTS[4].start_at,
      status: DEMO_TOURNAMENTS[4].status,
    },
  },
  {
    id: 'demo-champion-4',
    tournament_id: DEMO_TOURNAMENTS[5].id,
    team_id: DEMO_TEAMS[2].id,
    title: 'Campeones del Torneo Vipers #11',
    highlighted: false,
    created_at: iso(-118, 23),
    team: teamRef(DEMO_TEAMS[2]),
    tournament: {
      name: DEMO_TOURNAMENTS[5].name,
      slug: DEMO_TOURNAMENTS[5].slug,
      start_at: DEMO_TOURNAMENTS[5].start_at,
      status: DEMO_TOURNAMENTS[5].status,
    },
  },
];

let matchSeq = 0;
function demoMatch(
  tournament: Tournament,
  round: string,
  order: number,
  teamA: Team,
  teamB: Team,
  scoreA: number | null,
  scoreB: number | null,
  status: Match['status'],
  days: number,
  hours = 0,
): Match {
  matchSeq += 1;
  return {
    id: `demo-match-${matchSeq}`,
    tournament_id: tournament.id,
    round_name: round,
    match_order: order,
    team_a_id: teamA.id,
    team_b_id: teamB.id,
    score_a: scoreA,
    score_b: scoreB,
    winner_team_id:
      status === 'finished' && scoreA !== null && scoreB !== null
        ? scoreA > scoreB
          ? teamA.id
          : teamB.id
        : null,
    status,
    scheduled_at: iso(days, hours),
    team_a: teamRef(teamA),
    team_b: teamRef(teamB),
  };
}

const [vipers, shadow, venom, dragon, royal, storm, phoenix, infinity] = DEMO_TEAMS;

export const DEMO_MATCHES: Match[] = [
  demoMatch(DEMO_TOURNAMENTS[2], 'Cuartos de final', 1, vipers, infinity, 13, 4, 'finished', -20, 21),
  demoMatch(DEMO_TOURNAMENTS[2], 'Cuartos de final', 2, shadow, phoenix, 10, 7, 'finished', -20, 21),
  demoMatch(DEMO_TOURNAMENTS[2], 'Cuartos de final', 3, venom, storm, 9, 8, 'finished', -19, 21),
  demoMatch(DEMO_TOURNAMENTS[2], 'Cuartos de final', 4, dragon, royal, 11, 6, 'finished', -19, 21),
  demoMatch(DEMO_TOURNAMENTS[2], 'Semifinales', 1, vipers, dragon, 12, 6, 'finished', -18, 20),
  demoMatch(DEMO_TOURNAMENTS[2], 'Semifinales', 2, shadow, venom, 8, 10, 'finished', -18, 20),
  demoMatch(DEMO_TOURNAMENTS[2], 'Gran final', 1, vipers, venom, 13, 7, 'finished', -18, 23),
  demoMatch(DEMO_TOURNAMENTS[3], 'Semifinales', 1, vipers, shadow, 11, 8, 'finished', -49, 21),
  demoMatch(DEMO_TOURNAMENTS[3], 'Semifinales', 2, venom, dragon, 7, 10, 'finished', -49, 21),
  demoMatch(DEMO_TOURNAMENTS[3], 'Gran final', 1, vipers, dragon, 12, 9, 'finished', -48, 23),
  demoMatch(DEMO_TOURNAMENTS[4], 'Gran final', 1, shadow, vipers, 11, 9, 'finished', -88, 23),
  demoMatch(DEMO_TOURNAMENTS[5], 'Gran final', 1, venom, dragon, 10, 8, 'finished', -118, 23),
  demoMatch(DEMO_TOURNAMENTS[1], 'Fase de grupos', 1, vipers, dragon, 5, 3, 'live', -2, 20),
  demoMatch(DEMO_TOURNAMENTS[1], 'Fase de grupos', 2, shadow, venom, 4, 4, 'live', -1, 20),
  demoMatch(DEMO_TOURNAMENTS[1], 'Fase de grupos', 3, royal, storm, null, null, 'scheduled', 1, 20),
  demoMatch(DEMO_TOURNAMENTS[1], 'Fase de grupos', 4, phoenix, infinity, null, null, 'scheduled', 1, 22),
];

export const DEMO_COMMUNITY: CommunitySettings = {
  id: 1,
  community_name: 'Comunidad Vipers',
  tagline: 'Competí, mejorá y formá parte',
  description:
    'Una comunidad competitiva, unida por la pasión del juego y el espíritu de equipo.',
  about_text:
    'Somos Comunidad Vipers, un espacio dedicado a los equipos competitivos, los torneos y la pasión por el gaming. Acá encontrás un lugar para competir, hacer amigos y ser parte de algo grande.',
  whatsapp_url: 'https://chat.whatsapp.com/',
  instagram_url: 'https://www.instagram.com/',
  tiktok_url: 'https://www.tiktok.com/',
  contact_email: null,
  updated_at: iso(-1),
};

export const DEMO_ADMIN_LOGS: AdminLog[] = [
  {
    id: 5,
    admin_id: 'demo-admin',
    action: 'update',
    entity_type: 'tournaments',
    entity_id: DEMO_TOURNAMENTS[0].id,
    description: 'Torneo actualizado',
    old_values: { status: 'upcoming', registration_open: false },
    new_values: { status: 'upcoming', registration_open: true },
    created_at: iso(0, -1),
    admin: { email: 'admin@comunidadvipers.com', captain_name: 'Admin Vipers' },
  },
  {
    id: 4,
    admin_id: 'demo-admin',
    action: 'points_adjust',
    entity_type: 'team',
    entity_id: DEMO_TEAMS[0].id,
    description: 'Ajuste manual de puntos',
    old_values: { points: 2200 },
    new_values: { points: 2450, delta: 250, reason: 'Campeón Torneo Vipers #13' },
    created_at: iso(-1, 22),
    admin: { email: 'admin@comunidadvipers.com', captain_name: 'Admin Vipers' },
  },
  {
    id: 3,
    admin_id: 'demo-admin',
    action: 'insert',
    entity_type: 'champions',
    entity_id: 'demo-champion-1',
    description: 'Campeón destacado creado',
    old_values: null,
    new_values: { tournament_id: DEMO_TOURNAMENTS[2].id, team_id: DEMO_TEAMS[0].id },
    created_at: iso(-18, 23),
    admin: { email: 'admin@comunidadvipers.com', captain_name: 'Admin Vipers' },
  },
  {
    id: 2,
    admin_id: 'demo-admin',
    action: 'update',
    entity_type: 'community_settings',
    entity_id: '1',
    description: 'Configuración de la comunidad actualizada',
    old_values: { whatsapp_url: null },
    new_values: { whatsapp_url: 'https://chat.whatsapp.com/' },
    created_at: iso(-30),
    admin: { email: 'admin@comunidadvipers.com', captain_name: 'Admin Vipers' },
  },
  {
    id: 1,
    admin_id: 'demo-admin',
    action: 'delete',
    entity_type: 'tournaments',
    entity_id: 'demo-old-tournament',
    description: 'Torneo eliminado',
    old_values: { name: 'Copa Vipers Old' },
    new_values: null,
    created_at: iso(-45),
    admin: { email: 'admin@comunidadvipers.com', captain_name: 'Admin Vipers' },
  },
];

export const DEMO_TOURNAMENT_SUMMARIES: TournamentSummary[] = DEMO_TOURNAMENTS.map((tournament) => ({
  ...tournament,
  registration_count: DEMO_REGISTRATIONS.filter(
    (registration) =>
      registration.tournament_id === tournament.id && registration.status === 'approved',
  ).length,
  champion: DEMO_CHAMPIONS.find((champion) => champion.tournament_id === tournament.id) ?? null,
}));
