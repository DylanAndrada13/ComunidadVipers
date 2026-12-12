import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Crown,
  History,
  Pencil,
  Percent,
  RefreshCw,
  Shield,
  Swords,
  Trophy,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAsync } from '../hooks/useAsync';
import {
  getPointMovements,
  getTeamProfile,
  updateMyTeam,
  uploadTeamLogo,
} from '../lib/api';
import { cn, formatDate, formatDateTime, formatNumber } from '../lib/format';
import type { Match, PointMovement } from '../types';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  EmptyState,
  Input,
  Modal,
  PageLoading,
  Panel,
  SectionHeader,
  StatCard,
  TeamLogo,
  Textarea,
} from '../components/ui';

function MatchRow({ match, teamId }: { match: Match; teamId: string }) {
  const isTeamA = match.team_a_id === teamId;
  const opponent = isTeamA ? match.team_b : match.team_a;
  const myScore = isTeamA ? match.score_a : match.score_b;
  const rivalScore = isTeamA ? match.score_b : match.score_a;
  const finished = match.status === 'finished';
  const won = finished && match.winner_team_id === teamId;

  return (
    <article className={cn('match-row', finished && (won ? 'is-win' : 'is-loss'))}>
      <div className="match-row__result">
        {finished ? (
          <span className={cn('match-result', won ? 'is-win' : 'is-loss')}>
            {won ? 'V' : 'D'}
          </span>
        ) : (
          <Badge variant={match.status === 'live' ? 'live' : 'scheduled'}>
            {match.status === 'live' ? 'En vivo' : 'Programado'}
          </Badge>
        )}
      </div>
      <div className="match-row__opponent">
        <span className="match-row__label">
          {match.round_name}
          {match.tournament?.name ? ` · ${match.tournament.name}` : ''}
        </span>
        <div className="match-row__team">
          <TeamLogo team={opponent ?? { name: 'A definir' }} size="sm" />
          <span>{opponent?.name ?? 'A definir'}</span>
        </div>
      </div>
      <div className="match-row__score">
        {finished ? (
          <>
            <strong>{myScore ?? 0}</strong>
            <span>—</span>
            <strong>{rivalScore ?? 0}</strong>
          </>
        ) : (
          <span className="match-row__date">{formatDateTime(match.scheduled_at)}</span>
        )}
      </div>
      <div className="match-row__meta">
        {match.tournament?.slug && (
          <Link to={`/torneos/${match.tournament.slug}`} className="text-link">
            Ver torneo
          </Link>
        )}
        <span>{formatDate(match.scheduled_at, { day: '2-digit', month: 'short' })}</span>
      </div>
    </article>
  );
}

function PointsList({ movements }: { movements: PointMovement[] }) {
  if (movements.length === 0) {
    return (
      <EmptyState
        icon={<History size={24} />}
        title="Sin movimientos todavía"
        description="Los ajustes de puntos del equipo van a quedar registrados acá."
      />
    );
  }

  return (
    <div className="points-list">
      {movements.map((movement) => (
        <div className="points-row" key={movement.id}>
          <span className={cn('points-row__delta', movement.delta > 0 ? 'is-positive' : 'is-negative')}>
            {movement.delta > 0 ? '+' : ''}
            {formatNumber(movement.delta)}
          </span>
          <div>
            <strong>{movement.reason}</strong>
            <span>{formatDateTime(movement.created_at)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function TeamProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, team: myTeam, isAdmin, refresh } = useAuth();
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsync(async () => {
    if (!slug) return null;
    const profile = await getTeamProfile(slug);
    if (!profile) return null;
    const canSeePoints = isAdmin || myTeam?.id === profile.team.id;
    const points = canSeePoints ? await getPointMovements(profile.team.id) : [];
    return { ...profile, points, canSeePoints };
  }, [slug, myTeam?.id, isAdmin]);

  if (loading && !data) return <PageLoading label="Cargando equipo..." />;

  if (error) {
    return (
      <div className="page-container">
        <Alert variant="error" title="No se pudo cargar el equipo">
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
          icon={<Shield size={28} />}
          title="Equipo no encontrado"
          description="El equipo que buscás no existe o cambió de nombre."
          action={
            <ButtonLink to="/ranking" variant="outline" size="sm">
              Volver al ranking
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const { team, ranking, matches, champions, registrations, points, canSeePoints } = data;
  const canEdit = Boolean(user && (isAdmin || myTeam?.id === team.id));
  const approvedRegistrations = registrations.filter(
    (registration) => registration.status === 'approved',
  );

  function openEdit() {
    setName(team.name);
    setDescription(team.description ?? '');
    setLogoFile(null);
    setFormError(null);
    setEditOpen(true);
  }

  async function handleSave(event?: React.FormEvent) {
    event?.preventDefault();
    setFormError(null);
    if (name.trim().length < 3 || name.trim().length > 40) {
      setFormError('El nombre debe tener entre 3 y 40 caracteres.');
      return;
    }
    if (!user) {
      setFormError('Tenés que iniciar sesión para editar el equipo.');
      return;
    }
    setSaving(true);
    try {
      let logoUrl = team.logo_url;
      if (logoFile) {
        logoUrl = await uploadTeamLogo(logoFile, user.id);
      }
      const updated = await updateMyTeam(team.id, {
        name: name.trim(),
        description: description.trim() || null,
        logo_url: logoUrl,
      });
      await refresh();
      setEditOpen(false);
      setSuccess('Equipo actualizado correctamente.');
      if (updated.slug !== team.slug) {
        navigate(`/ranking/${updated.slug}`);
      } else {
        reload();
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo actualizar el equipo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="team-page">
      <div className="page-container">
        <section className="team-hero">
          <div className="team-hero__art" aria-hidden>
            <img src="/brand/hero-snake.png" alt="" />
          </div>
          <div className="team-hero__main">
            <TeamLogo team={team} size="xl" />
            <div className="team-hero__identity">
              <span className="eyebrow">
                <Shield size={13} aria-hidden />
                Perfil de equipo
              </span>
              <h1>{team.name}</h1>
              <p>{team.description || 'Equipo competitivo de Comunidad Vipers.'}</p>
              <div className="team-hero__actions">
                {canEdit && (
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<Pencil size={15} />}
                    onClick={openEdit}
                  >
                    Editar equipo
                  </Button>
                )}
                <ButtonLink to="/torneos" variant="ghost" size="sm" icon={<Swords size={15} />}>
                  Ver torneos
                </ButtonLink>
              </div>
            </div>
          </div>
          <div className="team-rank-card">
            <span className="team-rank-card__label">Posición actual</span>
            <strong className="team-rank-card__position">#{ranking?.position ?? '—'}</strong>
            <div className="team-rank-card__meta">
              <span>
                <b>{formatNumber(ranking?.points ?? team.points)}</b> pts
              </span>
              <span>
                <b>{ranking?.win_rate ?? 0}%</b> winrate
              </span>
            </div>
          </div>
        </section>

        {success && (
          <Alert variant="success" className="team-alert" title="Cambios guardados">
            {success}
          </Alert>
        )}

        <section className="team-stats" aria-label="Estadísticas del equipo">
          <StatCard
            icon={<Trophy size={22} />}
            value={ranking?.tournaments_played ?? 0}
            label="Torneos disputados"
          />
          <StatCard
            icon={<CheckCircle2 size={22} />}
            value={ranking?.wins ?? 0}
            label="Victorias"
          />
          <StatCard
            icon={<XCircle size={22} />}
            value={ranking?.losses ?? 0}
            label="Derrotas"
            tone="silver"
          />
          <StatCard
            icon={<Percent size={22} />}
            value={`${ranking?.win_rate ?? 0}%`}
            label="Winrate"
            tone="gold"
          />
        </section>

        <div className="team-grid">
          <Panel className="team-panel team-panel--wide">
            <SectionHeader
              title="Historial competitivo"
              icon={<History size={17} />}
            />
            {matches.length > 0 ? (
              <div className="matches-list">
                {matches.map((match) => (
                  <MatchRow key={match.id} match={match} teamId={team.id} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Swords size={24} />}
                title="Todavía no hay partidos"
                description="El historial aparecerá cuando el equipo dispute su primer enfrentamiento."
              />
            )}
          </Panel>

          <Panel className="team-panel">
            <SectionHeader title="Títulos" icon={<Crown size={17} />} />
            {champions.length > 0 ? (
              <div className="titles-list">
                {champions.map((champion) => (
                  <article className="title-row" key={champion.id}>
                    <span className="title-row__icon">
                      <Trophy size={18} />
                    </span>
                    <div>
                      <strong>{champion.title}</strong>
                      {champion.tournament?.slug ? (
                        <Link to={`/torneos/${champion.tournament.slug}`} className="text-link">
                          {champion.tournament.name}
                        </Link>
                      ) : (
                        <span>Torneo de la comunidad</span>
                      )}
                      <small>{formatDate(champion.created_at)}</small>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Crown size={24} />}
                title="Sin títulos por ahora"
                description="Cada torneo es una nueva oportunidad."
              />
            )}
          </Panel>

          <Panel className="team-panel">
            <SectionHeader title="Torneos disputados" icon={<Trophy size={17} />} />
            {approvedRegistrations.length > 0 ? (
              <div className="registration-list">
                {approvedRegistrations.map((registration) => (
                  <div className="registration-row" key={registration.id}>
                    <div>
                      {registration.tournament?.slug ? (
                        <Link
                          to={`/torneos/${registration.tournament.slug}`}
                          className="registration-row__name"
                        >
                          {registration.tournament.name}
                        </Link>
                      ) : (
                        <span className="registration-row__name">Torneo</span>
                      )}
                      <span>
                        {registration.tournament
                          ? formatDate(registration.tournament.start_at)
                          : formatDate(registration.registered_at)}
                      </span>
                    </div>
                    <Badge
                      variant={
                        registration.tournament?.status === 'finished'
                          ? 'finished'
                          : registration.tournament?.status === 'ongoing'
                            ? 'ongoing'
                            : 'upcoming'
                      }
                    >
                      {registration.tournament?.status === 'finished'
                        ? 'Finalizado'
                        : registration.tournament?.status === 'ongoing'
                          ? 'En curso'
                          : 'Próximo'}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Trophy size={24} />}
                title="Sin torneos disputados"
                description="Las inscripciones aprobadas se van a listar acá."
              />
            )}
          </Panel>

          {canSeePoints && (
            <Panel className="team-panel team-panel--wide">
              <SectionHeader title="Movimientos de puntos" icon={<History size={17} />} />
              <PointsList movements={points} />
            </Panel>
          )}
        </div>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Editar equipo"
        description="Actualizá la identidad de tu equipo. Los puntos y estadísticas solo los modifica el staff."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                void handleSave();
              }}
              loading={saving}
              icon={<Upload size={16} />}
            >
              Guardar cambios
            </Button>
          </>
        }
      >
        <form className="form-stack" onSubmit={handleSave}>
          {formError && <Alert variant="error">{formError}</Alert>}
          <Input
            label="Nombre del equipo"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={40}
            required
          />
          <Textarea
            label="Descripción"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={280}
            placeholder="Contá quién es tu equipo."
          />
          <div className="field">
            <span className="field__label">Escudo del equipo</span>
            <label className="file-input">
              <Upload size={17} />
              <span>{logoFile ? logoFile.name : 'Seleccionar imagen (PNG, JPG o WEBP)'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(event) => setLogoFile(event.target.files?.[0] ?? null)}
              />
            </label>
            <span className="field__message">PNG, JPG o WEBP. Se optimiza automáticamente al subirla.</span>
          </div>
          {team.logo_url && !logoFile && (
            <div className="current-logo">
              <span>Escudo actual</span>
              <TeamLogo team={team} size="md" />
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
