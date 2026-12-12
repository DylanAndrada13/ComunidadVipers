-- Datos iniciales opcionales: npm run db:seed
-- Crea el torneo navideño de ejemplo. Se puede editar o borrar desde el panel admin.
insert into tournaments (name, slug, description, rules, game, format, status, max_teams, start_at, registration_open)
values (
  'Copa Navideña Vipers 2026',
  'copa-navidena-vipers-2026',
  'El torneo de fin de año de la comunidad. Una noche, una copa y el último ranking del año.',
  E'Partidas al mejor de tres (BO3).\nCada equipo se presenta 15 minutos antes de su horario.\nNo se permiten cuentas compartidas.\nLas decisiones del staff son finales.',
  'Free Fire',
  '4v4 - Eliminación Directa',
  'upcoming',
  16,
  '2026-12-21T00:00:00Z',
  true
)
on conflict (slug) do nothing;

update community_settings
set tagline = 'Competí, mejorá y formá parte'
where id = 1 and tagline = '';
