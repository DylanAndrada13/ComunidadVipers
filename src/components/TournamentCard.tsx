import { CalendarDays, Clock3, Trophy, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { TournamentSummary } from '../types';
import { TOURNAMENT_STATUS_LABEL } from '../lib/constants';
import { cn, formatDayAndTime, formatShortDate } from '../lib/format';
import { Badge, ButtonLink } from './ui';

export function TournamentCard({
  tournament,
  compact = false,
}: {
  tournament: TournamentSummary;
  compact?: boolean;
}) {
  const statusVariant =
    tournament.status === 'upcoming'
      ? 'upcoming'
      : tournament.status === 'ongoing'
        ? 'ongoing'
        : 'finished';
  const actionLabel =
    tournament.status === 'finished'
      ? 'Ver tabla final'
      : tournament.status === 'ongoing'
        ? 'Ver resultados'
        : 'Ver detalles';

  return (
    <article className={cn('tournament-card', `tournament-card--${tournament.status}`, compact && 'tournament-card--compact')}>
      <div className="tournament-card__top">
        <Badge variant={statusVariant}>{TOURNAMENT_STATUS_LABEL[tournament.status]}</Badge>
        <span className="tournament-card__date">
          <CalendarDays size={14} aria-hidden />
          {formatShortDate(tournament.start_at)}
        </span>
      </div>

      <div className="tournament-card__body">
        <Link
          to={`/torneos/${tournament.slug}`}
          className="tournament-card__art"
          aria-label={`Ver ${tournament.name}`}
        >
          {tournament.image_url ? (
            <img src={tournament.image_url} alt="" loading="lazy" />
          ) : (
            <img src="/brand/logo-vipers.png" alt="" loading="lazy" />
          )}
        </Link>

        <div className="tournament-card__content">
          <Link to={`/torneos/${tournament.slug}`} className="tournament-card__title">
            {tournament.name}
          </Link>
          <p className="tournament-card__format">{tournament.format}</p>

          <div className="tournament-card__meta">
            <span>
              <Clock3 size={14} aria-hidden />
              Inicio: {formatDayAndTime(tournament.start_at)}
            </span>
            <span>
              <Users size={14} aria-hidden />
              Equipos: {tournament.registration_count} / {tournament.max_teams}
            </span>
            {tournament.status === 'finished' && tournament.champion?.team && (
              <span className="tournament-card__champion">
                <Trophy size={14} aria-hidden />
                Campeón: {tournament.champion.team.name}
              </span>
            )}
          </div>

          <ButtonLink
            to={`/torneos/${tournament.slug}`}
            size={compact ? 'sm' : 'md'}
            variant={tournament.status === 'upcoming' ? 'primary' : 'outline'}
            block
          >
            {actionLabel}
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}
