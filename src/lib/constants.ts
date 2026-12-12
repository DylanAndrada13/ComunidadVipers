export const TOURNAMENT_STATUS_LABEL: Record<string, string> = {
  upcoming: 'Próximo',
  ongoing: 'En curso',
  finished: 'Finalizado',
};

export const MATCH_STATUS_LABEL: Record<string, string> = {
  scheduled: 'Programado',
  live: 'En vivo',
  finished: 'Finalizado',
};

export const REGISTRATION_STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente',
  approved: 'Aprobada',
  rejected: 'Rechazada',
  withdrawn: 'Retirada',
};

export const ADMIN_ACTION_LABEL: Record<string, string> = {
  insert: 'Creación',
  update: 'Edición',
  delete: 'Eliminación',
  points_adjust: 'Ajuste de puntos',
  delete_all: 'Eliminación masiva',
};

export const ADMIN_ENTITY_LABEL: Record<string, string> = {
  tournaments: 'Torneo',
  teams: 'Equipo',
  matches: 'Partido',
  champions: 'Campeón',
  tournament_registrations: 'Inscripción',
  community_settings: 'Configuración',
  team: 'Equipo',
  tournament: 'Torneo',
};

export const GAME_OPTIONS = ['Free Fire', 'Free Fire MAX', 'Call of Duty Mobile', 'Clash Royale'];

/**
 * Tema de temporada (Navidad).
 * 'auto': activo del 1 de diciembre al 6 de enero. 'on': siempre. 'off': nunca.
 */
export const SEASONAL_THEME: 'auto' | 'on' | 'off' = 'auto';
