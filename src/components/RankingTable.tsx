import { useNavigate } from 'react-router-dom';
import type { RankingTeam } from '../types';
import { cn, formatNumber } from '../lib/format';
import { PositionMedal, TeamLogo } from './ui';

export function RankingTable({
  rows,
  compact = false,
}: {
  rows: RankingTeam[];
  compact?: boolean;
}) {
  const navigate = useNavigate();

  function openTeam(slug: string) {
    navigate(`/ranking/${slug}`);
  }

  return (
    <div className={cn('ranking-table-wrap', compact && 'ranking-table-wrap--compact')}>
      <table className="ranking-table">
        <thead>
          <tr>
            <th className="ranking-table__pos">#</th>
            <th>Equipo</th>
            <th className="ranking-table__points">Puntos</th>
            {!compact && <th>Torneos</th>}
            {!compact && <th>Victorias</th>}
            {!compact && <th>Derrotas</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((team) => (
            <tr
              key={team.id}
              className={cn(team.position <= 3 && 'is-podium', `is-pos-${team.position}`)}
              onClick={() => openTeam(team.slug)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  openTeam(team.slug);
                }
              }}
              tabIndex={0}
              role="link"
              aria-label={`Ver perfil de ${team.name}`}
            >
              <td className="ranking-table__pos">
                <PositionMedal position={team.position} />
              </td>
              <td>
                <div className="ranking-team">
                  <TeamLogo team={team} size={compact ? 'sm' : 'md'} />
                  <div className="ranking-team__info">
                    <span className="ranking-team__name">{team.name}</span>
                    <span className="ranking-team__mobile-stats">
                      {team.wins}V · {team.losses}D
                    </span>
                  </div>
                </div>
              </td>
              <td className="ranking-table__points">{formatNumber(team.points)}</td>
              {!compact && <td>{team.tournaments_played}</td>}
              {!compact && <td>{team.wins}</td>}
              {!compact && <td>{team.losses}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
