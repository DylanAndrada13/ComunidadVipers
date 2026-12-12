import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock3,
  History,
  Play,
  RefreshCw,
  Swords,
  Trophy,
} from 'lucide-react';
import { useAsync } from '../hooks/useAsync';
import { getTournaments } from '../lib/api';
import { formatDate, formatShortDate } from '../lib/format';
import type { TournamentSummary } from '../types';
import {
  Alert,
  Button,
  ButtonLink,
  EmptyState,
  PageHero,
  PageLoading,
  Panel,
  Tabs,
  TeamLogo,
  type TabItem,
} from '../components/ui';
import { TournamentCard } from '../components/TournamentCard';

type TournamentTab = 'proximos' | 'en-curso' | 'finalizados' | 'historial';

const TABS: TabItem[] = [
  { id: 'proximos', label: 'Próximos', icon: <Clock3 size={16} /> },
  { id: 'en-curso', label: 'En Curso', icon: <Play size={16} /> },
  { id: 'finalizados', label: 'Finalizados', icon: <CheckCircle2 size={16} /> },
  { id: 'historial', label: 'Historial', icon: <History size={16} /> },
];

function HistoryList({ tournaments }: { tournaments: TournamentSummary[] }) {
  if (tournaments.length === 0) {
    return (
      <EmptyState
        icon={<History size={26} />}
        title="El historial está vacío"
        description="Los torneos finalizados y sus campeones van a quedar registrados acá."
      />
    );
  }

  return (
    <div className="tournament-history">
      {tournaments.map((tournament) => (
        <article className="history-tournament" key={tournament.id}>
          <div className="history-tournament__date">
            <strong>{formatShortDate(tournament.start_at)}</strong>
            <span>{new Date(tournament.start_at).getFullYear()}</span>
          </div>
          <div className="history-tournament__main">
            <Link to={`/torneos/${tournament.slug}`}>{tournament.name}</Link>
            <span>
              {tournament.format} · {tournament.registration_count} equipos
            </span>
          </div>
          <div className="history-tournament__champion">
            {tournament.champion?.team ? (
              <>
                <Trophy size={15} aria-hidden />
                <TeamLogo team={tournament.champion.team} size="xs" />
                <span>{tournament.champion.team.name}</span>
              </>
            ) : (
              <span className="muted">Sin campeón registrado</span>
            )}
          </div>
          <ButtonLink to={`/torneos/${tournament.slug}`} variant="ghost" size="sm">
            Ver detalles
          </ButtonLink>
        </article>
      ))}
    </div>
  );
}

export function TournamentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab') as TournamentTab | null;
  const initialTab: TournamentTab =
    requested && TABS.some((tab) => tab.id === requested) ? requested : 'proximos';
  const [tab, setTab] = useState<TournamentTab>(initialTab);
  const { data, loading, error, reload } = useAsync(getTournaments, []);

  const grouped = useMemo(() => {
    const tournaments = data ?? [];
    return {
      proximos: tournaments
        .filter((tournament) => tournament.status === 'upcoming')
        .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()),
      'en-curso': tournaments.filter((tournament) => tournament.status === 'ongoing'),
      finalizados: tournaments
        .filter((tournament) => tournament.status === 'finished')
        .sort((a, b) => new Date(b.start_at).getTime() - new Date(a.start_at).getTime()),
    };
  }, [data]);

  const counts = {
    proximos: grouped.proximos.length,
    'en-curso': grouped['en-curso'].length,
    finalizados: grouped.finalizados.length,
    historial: grouped.finalizados.length,
  };

  function changeTab(nextTab: string) {
    setTab(nextTab as TournamentTab);
    setSearchParams(nextTab === 'proximos' ? {} : { tab: nextTab }, { replace: true });
  }

  if (loading && !data) return <PageLoading label="Cargando torneos..." />;

  if (error) {
    return (
      <div className="page-container">
        <Alert variant="error" title="No se pudieron cargar los torneos">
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

  const current =
    tab === 'proximos'
      ? grouped.proximos
      : tab === 'en-curso'
        ? grouped['en-curso']
        : grouped.finalizados;

  return (
    <div className="tournaments-page">
      <div className="page-container">
        <PageHero
          eyebrow="Temporada de torneos"
          title="Torneos"
          description="Inscribí a tu equipo, seguí los resultados en vivo y mirá quién se llevó cada copa."
        >
          <Tabs
            items={TABS.map((item) => ({ ...item, count: counts[item.id as TournamentTab] }))}
            value={tab}
            onChange={changeTab}
            ariaLabel="Estados de torneos"
            className="tournaments-tabs"
          />
        </PageHero>

        {tab === 'historial' ? (
          <Panel className="tournaments-panel">
            <HistoryList tournaments={grouped.finalizados} />
          </Panel>
        ) : current.length === 0 ? (
          <Panel className="tournaments-panel">
            <EmptyState
              icon={<Swords size={28} />}
              title={
                tab === 'proximos'
                  ? 'No hay torneos próximos'
                  : tab === 'en-curso'
                    ? 'No hay torneos en curso'
                    : 'No hay torneos finalizados'
              }
              description={
                tab === 'proximos'
                  ? 'Cuando el staff publique una nueva competencia, va a aparecer acá.'
                  : 'Volvé a revisar pronto para ver las novedades de la comunidad.'
              }
              action={
                <ButtonLink to="/comunidad" variant="outline" size="sm">
                  Ir a la comunidad
                </ButtonLink>
              }
            />
          </Panel>
        ) : (
          <div className="tournaments-grid">
            {current.map((tournament) => (
              <TournamentCard key={tournament.id} tournament={tournament} />
            ))}
            {tab === 'proximos' && (
              <article className="tournament-cta">
                <div className="tournament-cta__art" aria-hidden>
                  <img src="/brand/trophy.png" alt="" />
                </div>
                <div>
                  <span className="eyebrow">Próximo desafío</span>
                  <h2>¿Listo para el próximo torneo?</h2>
                  <p>Registrá tu equipo y participá de la próxima competencia de la comunidad.</p>
                </div>
                <ButtonLink to="/ingresar?modo=registro" icon={<Swords size={17} />}>
                  Inscribirme ahora
                </ButtonLink>
              </article>
            )}
          </div>
        )}

        {tab === 'finalizados' && grouped.finalizados.length > 0 && (
          <p className="page-note">
            Última actualización: {formatDate(new Date().toISOString())}. Los resultados se
            actualizan automáticamente desde el panel administrativo.
          </p>
        )}
      </div>
    </div>
  );
}
