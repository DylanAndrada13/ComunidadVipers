import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Crown, Gift, RefreshCw, Swords, Trophy, Users } from 'lucide-react';
import { useAsync } from '../hooks/useAsync';
import { getHomeData } from '../lib/api';
import { formatDayAndTime } from '../lib/format';
import { Countdown, isChristmasSeason } from '../components/Seasonal';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  EmptyState,
  PageLoading,
  Panel,
  SectionHeader,
} from '../components/ui';
import { RankingTable } from '../components/RankingTable';
import { TournamentCard } from '../components/TournamentCard';

export function HomePage() {
  const { data, loading, error, reload } = useAsync(getHomeData, []);

  if (loading && !data) {
    return <PageLoading label="Cargando la comunidad..." />;
  }

  if (error) {
    return (
      <div className="page-container">
        <Alert variant="error" title="No se pudo cargar la información">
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

  if (!data) return null;

  const next = data.nextTournament;
  const latestChampion = data.champions[0] ?? null;

  return (
    <div className="home-page">
      <div className="page-container">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero__art" aria-hidden>
            <img src="/brand/hero-snake.png" alt="" />
          </div>

          <div className="home-hero__copy">
            <span className="eyebrow">
              {isChristmasSeason() ? `Temporada navideña ${new Date().getFullYear()}` : 'Comunidad Vipers'}
            </span>
            <h1 id="home-title" className="home-hero__title">
              Competí, mejorá
              <span>y formá parte.</span>
            </h1>
            <p className="home-hero__lead">
              Torneos de Free Fire con ranking propio, campeones y una comunidad que juega en
              equipo todo el año.
            </p>
            <div className="hero-actions">
              <ButtonLink to="/torneos" size="lg" icon={<Trophy size={19} />}>
                Ver torneos
              </ButtonLink>
              <ButtonLink to="/ingresar?modo=registro" size="lg" variant="outline" icon={<Users size={19} />}>
                Registrar mi equipo
              </ButtonLink>
            </div>

            <dl className="home-hero__stats" aria-label="La comunidad en números">
              <div>
                <dt>Torneos jugados</dt>
                <dd>{data.stats.tournaments}</dd>
              </div>
              <div>
                <dt>Equipos</dt>
                <dd>{data.stats.teams}</dd>
              </div>
              <div>
                <dt>Campeones</dt>
                <dd>{data.stats.champions}</dd>
              </div>
            </dl>
          </div>

          <aside className="event-ticket snowcap" aria-label="Próximo torneo">
            {next ? (
              <>
                <div className="event-ticket__head">
                  <Badge variant="upcoming" dot>
                    Próximo torneo
                  </Badge>
                  <span className="event-ticket__date">
                    <CalendarDays size={15} aria-hidden />
                    {formatDayAndTime(next.start_at)}
                  </span>
                </div>
                <h2 className="event-ticket__name">{next.name}</h2>
                <p className="event-ticket__format">
                  {next.game}, {next.format}
                </p>
                <Countdown target={next.start_at} label={`Tiempo hasta ${next.name}`} doneLabel="Ya empezó" />
                <div className="event-ticket__slots">
                  <span>
                    {next.registration_count} de {next.max_teams} equipos inscriptos
                  </span>
                  <span className="capacity__bar" aria-hidden>
                    <span style={{ width: `${Math.min(100, (next.registration_count / Math.max(1, next.max_teams)) * 100)}%` }} />
                  </span>
                </div>
                <ButtonLink to={`/torneos/${next.slug}`} block variant="gold" icon={<Gift size={18} />}>
                  Ver torneo e inscribirme
                </ButtonLink>
              </>
            ) : (
              <>
                <div className="event-ticket__head">
                  <Badge variant="gold">Nochebuena</Badge>
                </div>
                <h2 className="event-ticket__name">Cuenta regresiva navideña</h2>
                <p className="event-ticket__format">
                  Todavía no hay torneo anunciado. Mientras tanto, preparate con tu equipo.
                </p>
                <Countdown label="Tiempo hasta Nochebuena" doneLabel="¡Feliz Navidad!" />
                <ButtonLink to="/comunidad" block variant="outline" icon={<Users size={18} />}>
                  Sumarme a la comunidad
                </ButtonLink>
              </>
            )}
          </aside>
        </section>

        <div className="home-grid">
          <Panel className="home-panel">
            <SectionHeader
              title="Próximos torneos"
              action={
                <Link className="text-link" to="/torneos">
                  Ver todos <ArrowRight size={14} />
                </Link>
              }
            />
            {next ? (
              <TournamentCard tournament={next} compact />
            ) : (
              <EmptyState
                icon={<Swords size={26} />}
                title="No hay torneos próximos"
                description="Cuando el staff publique una nueva competencia, va a aparecer acá."
                action={
                  <ButtonLink to="/torneos?tab=finalizados" variant="outline" size="sm">
                    Ver historial
                  </ButtonLink>
                }
              />
            )}
          </Panel>

          <Panel className="home-panel">
            <SectionHeader
              title="Ranking general"
              action={
                <Link className="text-link" to="/ranking">
                  Ver ranking <ArrowRight size={14} />
                </Link>
              }
            />
            {data.topTeams.length > 0 ? (
              <RankingTable rows={data.topTeams} compact />
            ) : (
              <EmptyState
                icon={<Trophy size={26} />}
                title="El ranking está por comenzar"
                description="Los equipos aparecerán acá a medida que se registren resultados."
              />
            )}
          </Panel>
        </div>

        {latestChampion ? (
          <section className="champions-banner">
            <Crown className="champions-banner__crown" size={22} aria-hidden />
            <div className="champions-banner__art" aria-hidden>
              <img src="/brand/trophy.png" alt="" />
            </div>
            <div className="champions-banner__content">
              <span className="eyebrow">Último campeón</span>
              <h2>{latestChampion.team?.name ?? 'Comunidad Vipers'}</h2>
              <p>
                {latestChampion.title}
                {latestChampion.tournament?.name &&
                !latestChampion.title
                  .toLowerCase()
                  .includes(latestChampion.tournament.name.toLowerCase())
                  ? `, ${latestChampion.tournament.name}`
                  : ''}
              </p>
            </div>
            <ButtonLink to="/torneos?tab=historial" variant="outline">
              Ver historial
            </ButtonLink>
          </section>
        ) : (
          <section className="champions-banner champions-banner--cta">
            <div className="champions-banner__art" aria-hidden>
              <img src="/brand/trophy.png" alt="" />
            </div>
            <div className="champions-banner__content">
              <span className="eyebrow">Próximo desafío</span>
              <h2>¿Listo para competir?</h2>
              <p>Registrá tu equipo y sé parte de la próxima edición.</p>
            </div>
            <ButtonLink to="/ingresar?modo=registro" variant="outline">
              Inscribirme
            </ButtonLink>
          </section>
        )}
      </div>
    </div>
  );
}
