import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CalendarClock,
  History,
  RefreshCw,
  Star,
  Trophy,
} from 'lucide-react';
import { useAsync } from '../hooks/useAsync';
import { getChampionHistory, getRanking } from '../lib/api';
import type { Champion, RankingTeam } from '../types';
import { formatDateTime, formatShortDate } from '../lib/format';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  PageHero,
  PageLoading,
  Pagination,
  Panel,
  Tabs,
  TeamLogo,
  type TabItem,
} from '../components/ui';
import { RankingTable } from '../components/RankingTable';

type RankingTab = 'general' | 'torneos' | 'victorias' | 'historial';

const PAGE_SIZE = 8;

const TABS: TabItem[] = [
  { id: 'general', label: 'Ranking General', icon: <BarChart3 size={16} /> },
  { id: 'torneos', label: 'Torneos', icon: <Trophy size={16} /> },
  { id: 'victorias', label: 'Victorias', icon: <Star size={16} /> },
  { id: 'historial', label: 'Historial', icon: <History size={16} /> },
];

function sortRows(rows: RankingTeam[], tab: RankingTab): RankingTeam[] {
  const sorted = [...rows];
  if (tab === 'torneos') {
    sorted.sort(
      (a, b) => b.tournaments_played - a.tournaments_played || b.points - a.points,
    );
  } else if (tab === 'victorias') {
    sorted.sort((a, b) => b.wins - a.wins || b.points - a.points);
  } else {
    sorted.sort((a, b) => a.position - b.position);
  }
  return sorted.map((row, index) => ({ ...row, position: index + 1 }));
}

function ChampionHistory({ champions }: { champions: Champion[] }) {
  if (champions.length === 0) {
    return (
      <EmptyState
        icon={<Trophy size={26} />}
        title="Todavía no hay campeones"
        description="El historial se completará cuando finalicen los primeros torneos."
      />
    );
  }

  return (
    <div className="history-list">
      {champions.map((champion) => (
        <article className="history-row" key={champion.id}>
          <div className="history-row__date">
            <strong>{formatShortDate(champion.created_at)}</strong>
            <span>{new Date(champion.created_at).getFullYear()}</span>
          </div>
          <TeamLogo team={champion.team ?? { name: 'Equipo' }} size="md" />
          <div className="history-row__content">
            <Link to={`/ranking/${champion.team?.slug ?? ''}`} className="history-row__team">
              {champion.team?.name ?? 'Equipo'}
            </Link>
            <p>{champion.title}</p>
            {champion.tournament?.slug && (
              <Link to={`/torneos/${champion.tournament.slug}`} className="text-link">
                {champion.tournament.name}
              </Link>
            )}
          </div>
          <Badge variant="gold">Campeón</Badge>
        </article>
      ))}
    </div>
  );
}

export function RankingPage() {
  const [tab, setTab] = useState<RankingTab>('general');
  const [page, setPage] = useState(1);
  const [loadedAt, setLoadedAt] = useState(() => new Date().toISOString());

  const { data, loading, error, reload } = useAsync(async () => {
    const [ranking, champions] = await Promise.all([getRanking(), getChampionHistory()]);
    return { ranking, champions };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') reload();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [reload]);

  useEffect(() => {
    if (data) setLoadedAt(new Date().toISOString());
  }, [data]);

  const rows = useMemo(() => {
    if (!data) return [];
    return sortRows(data.ranking, tab);
  }, [data, tab]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function changeTab(nextTab: string) {
    setTab(nextTab as RankingTab);
    setPage(1);
  }

  if (loading && !data) return <PageLoading label="Cargando ranking..." />;

  if (error) {
    return (
      <div className="page-container">
        <Alert variant="error" title="No se pudo cargar el ranking">
          {error}
          <div className="alert__actions">
            <Button variant="outline" size="sm" icon={<RefreshCw size={15} />} onClick={reload}>
              Reintentar
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div className="ranking-page">
      <div className="page-container">
        <PageHero
          eyebrow="Tabla general"
          title="Ranking"
          description="Puntos acumulados por cada equipo en los torneos de la comunidad. Se actualiza solo."
        >
          <div className="ranking-toolbar">
            <Tabs
              items={TABS}
              value={tab}
              onChange={changeTab}
              ariaLabel="Vistas del ranking"
              className="ranking-tabs"
            />
            <span className="live-note">
              <span className="live-dot" />
              Actualización automática
            </span>
          </div>
        </PageHero>

        <Panel className="ranking-panel">
          {tab === 'historial' ? (
            <ChampionHistory champions={data?.champions ?? []} />
          ) : pageRows.length > 0 ? (
            <RankingTable rows={pageRows} />
          ) : (
            <EmptyState
              icon={<Trophy size={26} />}
              title="El ranking está vacío"
              description="Los equipos aparecerán cuando se registren y participen en torneos."
            />
          )}

          <div className="ranking-panel__footer">
            <span className="ranking-updated">
              <CalendarClock size={15} aria-hidden />
              Ranking actualizado: {formatDateTime(loadedAt)}
            </span>
            {tab !== 'historial' && (
              <Pagination page={page} totalPages={totalPages} onChange={setPage} />
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
