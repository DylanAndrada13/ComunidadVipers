import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Crown,
  ListOrdered,
  Pencil,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAsync } from '../hooks/useAsync';
import {
  getTournamentDetail,
  registerForTournament,
  withdrawFromTournament,
} from '../lib/api';
import { TOURNAMENT_STATUS_LABEL } from '../lib/constants';
import {
  cn,
  formatDateTime,
  formatNumber,
  formatRelative,
} from '../lib/format';
import type { Match, Registration } from '../types';
import { Countdown } from '../components/Seasonal';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  EmptyState,
  Modal,
  PageLoading,
  Panel,
  SectionHeader,
  TeamLogo,
} from '../components/ui';

function MatchCard({ match }: { match: Match }) {
  const finished = match.status === 'finished';
  return (
    <article className={cn('bracket-match', `bracket-match--${match.status}`)}>
      <div className="bracket-match__head">
        <span>{match.round_name}</span>
        <Badge
          variant={match.status === 'live' ? 'live' : finished ? 'finished' : 'scheduled'}
          dot={match.status !== 'scheduled'}
        >
          {match.status === 'live'
            ? 'En vivo'
            : finished
              ? 'Finalizado'
              : 'Programado'}
        </Badge>
      </div>
      <div
        className={cn(
          'bracket-team',
          finished && match.winner_team_id === match.team_a_id && 'is-winner',
        )}
      >
        <TeamLogo team={match.team_a ?? { name: 'A definir' }} size="xs" />
        <span>{match.team_a?.name ?? 'A definir'}</span>
        <strong>{match.score_a ?? '—'}</strong>
      </div>
      <div
        className={cn(
          'bracket-team',
          finished && match.winner_team_id === match.team_b_id && 'is-winner',
        )}
      >
        <TeamLogo team={match.team_b ?? { name: 'A definir' }} size="xs" />
        <span>{match.team_b?.name ?? 'A definir'}</span>
        <strong>{match.score_b ?? '—'}</strong>
      </div>
      <div className="bracket-match__foot">
        <Clock3 size={13} aria-hidden />
        {formatDateTime(match.scheduled_at)}
      </div>
    </article>
  );
}

function ParticipantCard({ registration }: { registration: Registration }) {
  const team = registration.team;
  if (!team) return null;
  return (
    <Link to={`/ranking/${team.slug}`} className="participant-card">
      <TeamLogo team={team} size="sm" />
      <div>
        <strong>{team.name}</strong>
        <span>{formatNumber(team.points ?? 0)} pts</span>
      </div>
    </Link>
  );
}

export function TournamentDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { session, team: myTeam, isAdmin } = useAuth();
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const { data, loading, error, reload } = useAsync(async () => {
    if (!slug) return null;
    return getTournamentDetail(slug);
  }, [slug]);

  const approvedRegistrations = useMemo(
    () => (data?.registrations ?? []).filter((registration) => registration.status === 'approved'),
    [data],
  );

  const rounds = useMemo(() => {
    const map = new Map<string, Match[]>();
    (data?.matches ?? []).forEach((match) => {
      const current = map.get(match.round_name) ?? [];
      current.push(match);
      map.set(match.round_name, current);
    });
    return Array.from(map.entries()).map(([name, matches]) => ({
      name,
      matches: [...matches].sort((a, b) => a.match_order - b.match_order),
    }));
  }, [data]);

  if (loading && !data) return <PageLoading label="Cargando torneo..." />;

  if (error) {
    return (
      <div className="page-container">
        <Alert variant="error" title="No se pudo cargar el torneo">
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

  if (!data) {
    return (
      <div className="page-container">
        <EmptyState
          icon={<Swords size={28} />}
          title="Torneo no encontrado"
          description="El torneo que buscás no existe o fue eliminado."
          action={
            <ButtonLink to="/torneos" variant="outline" size="sm">
              Volver a torneos
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const { tournament, champion, matches } = data;
  const ownRegistration = myTeam
    ? approvedRegistrations.find((registration) => registration.team_id === myTeam.id)
    : undefined;
  const isUpcoming = tournament.status === 'upcoming';
  const registrationOpen =
    isUpcoming && tournament.registration_open && new Date(tournament.start_at).getTime() > Date.now();
  const isFull = approvedRegistrations.length >= tournament.max_teams;
  const canRegister = Boolean(myTeam && registrationOpen && !isFull && !ownRegistration);
  const canWithdraw = Boolean(ownRegistration && isUpcoming);

  async function handleRegister() {
    setActionError(null);
    setActionSuccess(null);
    setActionLoading(true);
    try {
      await registerForTournament(tournament.id);
      setActionSuccess('¡Inscripción confirmada! Tu equipo ya participa en este torneo.');
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo completar la inscripción.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleWithdraw() {
    setActionError(null);
    setActionSuccess(null);
    setActionLoading(true);
    try {
      await withdrawFromTournament(tournament.id);
      setWithdrawOpen(false);
      setActionSuccess('La inscripción fue retirada correctamente.');
      reload();
    } catch (err) {
      setWithdrawOpen(false);
      setActionError(err instanceof Error ? err.message : 'No se pudo retirar la inscripción.');
    } finally {
      setActionLoading(false);
    }
  }

  function renderRegistrationAction() {
    if (!session) {
      return (
        <ButtonLink
          to={`/ingresar?redirect=${encodeURIComponent(`/torneos/${tournament.slug}`)}`}
          icon={<ShieldCheck size={17} />}
        >
          Ingresar para inscribirme
        </ButtonLink>
      );
    }
    if (isAdmin) {
      return (
        <ButtonLink
          to={`/admin?tab=torneos&edit=${tournament.id}`}
          variant="outline"
          icon={<ShieldCheck size={17} />}
        >
          Gestionar en el panel
        </ButtonLink>
      );
    }
    if (!myTeam) {
      return (
        <ButtonLink to="/completar-equipo" icon={<ShieldCheck size={17} />}>
          Completar registro de equipo
        </ButtonLink>
      );
    }
    if (ownRegistration) {
      return (
        <div className="registration-state">
          <span className="registration-state__ok">
            <CheckCircle2 size={17} />
            Equipo inscripto
          </span>
          {canWithdraw && (
            <Button variant="ghost" size="sm" onClick={() => setWithdrawOpen(true)}>
              Retirar inscripción
            </Button>
          )}
        </div>
      );
    }
    if (!registrationOpen) {
      return (
        <Button variant="outline" disabled icon={<XCircle size={17} />}>
          {isUpcoming ? 'Inscripciones cerradas' : 'Inscripciones finalizadas'}
        </Button>
      );
    }
    if (isFull) {
      return (
        <Button variant="outline" disabled icon={<Users size={17} />}>
          Cupo completo
        </Button>
      );
    }
    return (
      <Button onClick={handleRegister} loading={actionLoading} icon={<Swords size={17} />}>
        Inscribirme
      </Button>
    );
  }

  return (
    <div className="tournament-detail-page">
      <div className="page-container">
        <section className={cn('tournament-hero', tournament.status === 'upcoming' && 'tournament-hero--with-timer')}>
          <div className="tournament-hero__bg" aria-hidden>
            <img src={tournament.image_url ?? '/brand/hero-snake.png'} alt="" />
          </div>
          <div className="tournament-hero__content">
            <div className="tournament-hero__badges">
              <Badge
                variant={
                  tournament.status === 'upcoming'
                    ? 'upcoming'
                    : tournament.status === 'ongoing'
                      ? 'ongoing'
                      : 'finished'
                }
              >
                {TOURNAMENT_STATUS_LABEL[tournament.status]}
              </Badge>
              <Badge variant="neutral">{tournament.game}</Badge>
            </div>
            <h1>{tournament.name}</h1>
            <p>{tournament.description || 'Competencia oficial de Comunidad Vipers.'}</p>
            <div className="tournament-hero__meta">
              <span>
                <CalendarDays size={15} aria-hidden />
                {formatDateTime(tournament.start_at)}
              </span>
              <span>
                <Swords size={15} aria-hidden />
                {tournament.format}
              </span>
              <span>
                <Users size={15} aria-hidden />
                {approvedRegistrations.length} / {tournament.max_teams} equipos
              </span>
              {tournament.status === 'ongoing' && tournament.end_at && (
                <span>
                  <Clock3 size={15} aria-hidden />
                  Finaliza {formatRelative(tournament.end_at)}
                </span>
              )}
            </div>
            <div className="tournament-hero__actions">
              {renderRegistrationAction()}
              {isAdmin && (
                <ButtonLink
                  to={`/admin?tab=torneos&edit=${tournament.id}`}
                  variant="outline"
                  size="sm"
                  icon={<Pencil size={15} />}
                >
                  Editar en panel
                </ButtonLink>
              )}
            </div>
          </div>
          {tournament.status === 'upcoming' && (
            <div className="tournament-hero__timer snowcap">
              <span>Empieza en</span>
              <Countdown
                target={tournament.start_at}
                label={`Tiempo hasta ${tournament.name}`}
                doneLabel="Ya empezó"
              />
            </div>
          )}
        </section>

        {actionError && (
          <Alert variant="error" className="detail-alert">
            {actionError}
          </Alert>
        )}
        {actionSuccess && (
          <Alert variant="success" className="detail-alert">
            {actionSuccess}
          </Alert>
        )}

        {champion?.team && (
          <section className="tournament-champion">
            <div className="tournament-champion__trophy" aria-hidden>
              <img src="/brand/trophy.png" alt="" />
            </div>
            <div>
              <span className="eyebrow">
                <Crown size={13} aria-hidden />
                Campeón del torneo
              </span>
              <h2>{champion.team.name}</h2>
              <p>{champion.title}</p>
            </div>
            <TeamLogo team={champion.team} size="lg" />
          </section>
        )}

        <div className="tournament-detail-grid">
          <div className="tournament-detail-main">
            <Panel>
              <SectionHeader title="Información del torneo" icon={<ScrollText size={17} />} />
              <p className="prose">
                {tournament.description || 'La información del torneo se publicará próximamente.'}
              </p>
              <div className="detail-list">
                <div>
                  <span>Modalidad</span>
                  <strong>{tournament.format}</strong>
                </div>
                <div>
                  <span>Juego</span>
                  <strong>{tournament.game}</strong>
                </div>
                <div>
                  <span>Inicio</span>
                  <strong>{formatDateTime(tournament.start_at)}</strong>
                </div>
                <div>
                  <span>Fin</span>
                  <strong>{formatDateTime(tournament.end_at)}</strong>
                </div>
              </div>
            </Panel>

            <Panel>
              <SectionHeader title="Reglamento" icon={<ScrollText size={17} />} />
              <p className="prose prose--rules">
                {tournament.rules ||
                  'El reglamento completo se publicará antes del inicio del torneo.'}
              </p>
            </Panel>

            <Panel>
              <SectionHeader
                title="Equipos participantes"
                icon={<Users size={17} />}
                action={<span className="muted">{approvedRegistrations.length} equipos</span>}
              />
              {approvedRegistrations.length > 0 ? (
                <div className="participants-grid">
                  {approvedRegistrations.map((registration) => (
                    <ParticipantCard key={registration.id} registration={registration} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<Users size={24} />}
                  title="Todavía no hay equipos inscriptos"
                  description="Las inscripciones aprobadas van a aparecer en esta sección."
                />
              )}
            </Panel>

            <Panel>
              <SectionHeader
                title="Enfrentamientos y resultados"
                icon={<ListOrdered size={17} />}
                action={<span className="muted">{matches.length} partidos</span>}
              />
              {rounds.length > 0 ? (
                <div className="bracket">
                  {rounds.map((round) => (
                    <div className="bracket-round" key={round.name}>
                      <h3>{round.name}</h3>
                      <div className="bracket-round__matches">
                        {round.matches.map((match) => (
                          <MatchCard key={match.id} match={match} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<Swords size={24} />}
                  title="Los cruces aún no están definidos"
                  description="Cuando el staff cargue los enfrentamientos, van a aparecer acá."
                />
              )}
            </Panel>
          </div>

          <aside className="tournament-detail-aside">
            <Panel className="detail-sidebar">
              <SectionHeader title="Detalles" icon={<Trophy size={17} />} />
              <div className="detail-list detail-list--stack">
                <div>
                  <span>Estado</span>
                  <Badge
                    variant={
                      tournament.status === 'upcoming'
                        ? 'upcoming'
                        : tournament.status === 'ongoing'
                          ? 'ongoing'
                          : 'finished'
                    }
                  >
                    {TOURNAMENT_STATUS_LABEL[tournament.status]}
                  </Badge>
                </div>
                <div>
                  <span>Inscripciones</span>
                  <strong>
                    {tournament.registration_open && isUpcoming ? 'Abiertas' : 'Cerradas'}
                  </strong>
                </div>
                <div>
                  <span>Cupo</span>
                  <strong>
                    {approvedRegistrations.length} / {tournament.max_teams}
                  </strong>
                </div>
                <div>
                  <span>Formato</span>
                  <strong>{tournament.format}</strong>
                </div>
                <div>
                  <span>Juego</span>
                  <strong>{tournament.game}</strong>
                </div>
              </div>
              <div className="capacity">
                <div className="capacity__bar">
                  <span
                    style={{
                      width: `${Math.min(
                        100,
                        (approvedRegistrations.length / tournament.max_teams) * 100,
                      )}%`,
                    }}
                  />
                </div>
                <span>
                  {Math.min(
                    100,
                    Math.round((approvedRegistrations.length / tournament.max_teams) * 100),
                  )}
                  % del cupo ocupado
                </span>
              </div>
              {ownRegistration && (
                <Alert variant="success" className="sidebar-alert">
                  Tu equipo está inscripto en este torneo.
                </Alert>
              )}
            </Panel>

            <Panel className="detail-sidebar detail-sidebar--cta">
              <Trophy size={24} />
              <h3>¿Querés competir?</h3>
              <p>Registrá tu equipo y postulate para las próximas competencias.</p>
              <ButtonLink to="/ingresar?modo=registro" size="sm" block>
                Registrar equipo
              </ButtonLink>
            </Panel>
          </aside>
        </div>
      </div>

      <Modal
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        title="Retirar inscripción"
        description="El equipo dejará de participar en este torneo. Podés volver a inscribirte mientras las inscripciones estén abiertas."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setWithdrawOpen(false)} disabled={actionLoading}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleWithdraw}
              loading={actionLoading}
              icon={<XCircle size={16} />}
            >
              Retirar inscripción
            </Button>
          </>
        }
      >
        <p className="modal-text">
          ¿Confirmás que querés retirar a <strong>{myTeam?.name}</strong> de{' '}
          <strong>{tournament.name}</strong>?
        </p>
      </Modal>
    </div>
  );
}
