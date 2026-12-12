import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  Pencil,
  Plus,
  RefreshCw,
  Swords,
  Trash2,
} from 'lucide-react';
import { useAsync } from '../../hooks/useAsync';
import {
  createMatch,
  deleteMatch,
  getAdminMatches,
  getTournamentRegistrations,
  getTournamentSummariesForAdmin,
  updateMatch,
  type MatchInput,
} from '../../lib/admin';
import { MATCH_STATUS_LABEL, TOURNAMENT_STATUS_LABEL } from '../../lib/constants';
import { formatDateTime } from '../../lib/format';
import type { Match, Registration } from '../../types';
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
  Select,
  TeamLogo,
} from '../../components/ui';
import {
  AdminSection,
  ConfirmModal,
  fromLocalInput,
  toLocalInput,
} from './shared';

function statusVariant(status: Match['status']) {
  return status === 'live' ? 'live' : status === 'finished' ? 'finished' : 'scheduled';
}

export function ResultsTab() {
  const tournaments = useAsync(getTournamentSummariesForAdmin, []);
  const [selectedId, setSelectedId] = useState('');
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId && tournaments.data && tournaments.data.length > 0) {
      setSelectedId(tournaments.data[0].id);
    }
  }, [tournaments.data, selectedId]);

  const detail = useAsync(async () => {
    if (!selectedId) return { matches: [] as Match[], registrations: [] as Registration[] };
    const [matches, registrations] = await Promise.all([
      getAdminMatches(selectedId),
      getTournamentRegistrations(selectedId),
    ]);
    return { matches, registrations };
  }, [selectedId]);

  const selectedTournament = useMemo(
    () => tournaments.data?.find((item) => item.id === selectedId) ?? null,
    [tournaments.data, selectedId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Match | null>(null);
  const [roundName, setRoundName] = useState('Ronda 1');
  const [matchOrder, setMatchOrder] = useState('1');
  const [teamA, setTeamA] = useState('');
  const [teamB, setTeamB] = useState('');
  const [status, setStatus] = useState<MatchInput['status']>('scheduled');
  const [scoreA, setScoreA] = useState('');
  const [scoreB, setScoreB] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleting, setDeleting] = useState<Match | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setRoundName('Ronda 1');
    setMatchOrder(String((detail.data?.matches.length ?? 0) + 1));
    setTeamA('');
    setTeamB('');
    setStatus('scheduled');
    setScoreA('');
    setScoreB('');
    setScheduledAt(toLocalInput(new Date().toISOString()));
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(match: Match) {
    setEditing(match);
    setRoundName(match.round_name);
    setMatchOrder(String(match.match_order));
    setTeamA(match.team_a_id ?? '');
    setTeamB(match.team_b_id ?? '');
    setStatus(match.status);
    setScoreA(match.score_a !== null ? String(match.score_a) : '');
    setScoreB(match.score_b !== null ? String(match.score_b) : '');
    setScheduledAt(match.scheduled_at ? toLocalInput(match.scheduled_at) : '');
    setFormError(null);
    setFormOpen(true);
  }

  const teamOptions = useMemo(() => {
    const base = [
      { value: '', label: 'A definir' },
      ...(detail.data?.registrations ?? [])
        .filter((registration) => registration.team)
        .map((registration) => ({
          value: registration.team_id,
          label: registration.team?.name ?? 'Equipo',
        })),
    ];
    if (editing?.team_a_id && !base.some((option) => option.value === editing.team_a_id)) {
      base.push({ value: editing.team_a_id, label: editing.team_a?.name ?? 'Equipo' });
    }
    if (editing?.team_b_id && !base.some((option) => option.value === editing.team_b_id)) {
      base.push({ value: editing.team_b_id, label: editing.team_b?.name ?? 'Equipo' });
    }
    return base;
  }, [detail.data, editing]);

  async function handleSave() {
    if (!selectedId) {
      setFormError('Seleccioná un torneo.');
      return;
    }
    if (!roundName.trim()) {
      setFormError('Indicá la ronda del partido.');
      return;
    }
    if (teamA && teamB && teamA === teamB) {
      setFormError('Un equipo no puede enfrentarse a sí mismo.');
      return;
    }
    const order = Number(matchOrder);
    if (!Number.isInteger(order) || order < 1) {
      setFormError('El orden debe ser un número mayor a cero.');
      return;
    }
    const numericA = scoreA === '' ? null : Number(scoreA);
    const numericB = scoreB === '' ? null : Number(scoreB);
    if (status === 'finished') {
      if (numericA === null || numericB === null) {
        setFormError('Para finalizar el partido tenés que cargar ambos marcadores.');
        return;
      }
      if (numericA === numericB) {
        setFormError('Un partido finalizado no puede terminar empatado.');
        return;
      }
      if (!teamA || !teamB) {
        setFormError('Un partido finalizado debe tener dos equipos.');
        return;
      }
    }

    setSaving(true);
    try {
      const input: MatchInput = {
        tournament_id: selectedId,
        round_name: roundName.trim(),
        match_order: order,
        team_a_id: teamA || null,
        team_b_id: teamB || null,
        score_a: numericA,
        score_b: numericB,
        status,
        scheduled_at: scheduledAt ? fromLocalInput(scheduledAt) : null,
      };
      if (editing) {
        await updateMatch(editing.id, input);
        setSuccess('Resultado actualizado. El ranking se recalcula automáticamente.');
      } else {
        await createMatch(input);
        setSuccess('Partido creado correctamente.');
      }
      setFormOpen(false);
      detail.reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el partido.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeletingLoading(true);
    setDeleteError(null);
    try {
      await deleteMatch(deleting.id);
      setDeleting(null);
      setSuccess('Partido eliminado.');
      detail.reload();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar el partido.');
    } finally {
      setDeletingLoading(false);
    }
  }

  if (tournaments.loading && !tournaments.data) {
    return <PageLoading label="Cargando resultados..." />;
  }

  return (
    <div className="admin-tab">
      {tournaments.error && (
        <Alert variant="error" title="No se pudieron cargar los torneos">
          {tournaments.error}
          <div className="alert__actions">
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={15} />}
              onClick={tournaments.reload}
            >
              Reintentar
            </Button>
          </div>
        </Alert>
      )}
      {success && (
        <Alert variant="success" className="admin-tab__alert">
          {success}
        </Alert>
      )}

      <AdminSection
        title="Resultados y enfrentamientos"
        description="Los partidos finalizados actualizan automáticamente las victorias, derrotas y el ranking."
        actions={
          selectedId ? (
            <Button onClick={openCreate} icon={<Plus size={16} />}>
              Agregar partido
            </Button>
          ) : undefined
        }
      >
        {tournaments.data && tournaments.data.length === 0 ? (
          <Panel>
            <EmptyState
              icon={<Swords size={26} />}
              title="Primero creá un torneo"
              description="Los resultados se cargan dentro de un torneo."
              action={
                <ButtonLink to="/admin?tab=torneos" size="sm" variant="outline">
                  Ir a torneos
                </ButtonLink>
              }
            />
          </Panel>
        ) : (
          <Panel>
            <div className="admin-toolbar">
              <Select
                label="Torneo"
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
                options={(tournaments.data ?? []).map((tournament) => ({
                  value: tournament.id,
                  label: `${tournament.name} · ${TOURNAMENT_STATUS_LABEL[tournament.status]}`,
                }))}
              />
              {selectedTournament && (
                <div className="admin-toolbar__meta">
                  <Badge
                    variant={
                      selectedTournament.status === 'upcoming'
                        ? 'upcoming'
                        : selectedTournament.status === 'ongoing'
                          ? 'ongoing'
                          : 'finished'
                    }
                  >
                    {TOURNAMENT_STATUS_LABEL[selectedTournament.status]}
                  </Badge>
                  <span>
                    <CalendarClock size={14} /> {formatDateTime(selectedTournament.start_at)}
                  </span>
                  <Link to={`/torneos/${selectedTournament.slug}`} className="text-link">
                    Ver página pública
                  </Link>
                </div>
              )}
            </div>

            {detail.loading && !detail.data ? (
              <PageLoading label="Cargando partidos..." />
            ) : detail.error ? (
              <Alert variant="error">{detail.error}</Alert>
            ) : detail.data && detail.data.matches.length > 0 ? (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Ronda</th>
                      <th>Enfrentamiento</th>
                      <th>Marcador</th>
                      <th>Estado</th>
                      <th>Programado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.data.matches.map((match) => (
                      <tr key={match.id}>
                        <td>
                          <strong>{match.round_name}</strong>
                          <small className="table-sub">Partido {match.match_order}</small>
                        </td>
                        <td>
                          <div className="match-pair">
                            <span>
                              <TeamLogo team={match.team_a ?? { name: 'A definir' }} size="xs" />
                              {match.team_a?.name ?? 'A definir'}
                            </span>
                            <em>vs</em>
                            <span>
                              <TeamLogo team={match.team_b ?? { name: 'A definir' }} size="xs" />
                              {match.team_b?.name ?? 'A definir'}
                            </span>
                          </div>
                        </td>
                        <td>
                          <strong>
                            {match.score_a ?? '—'} : {match.score_b ?? '—'}
                          </strong>
                        </td>
                        <td>
                          <Badge variant={statusVariant(match.status)}>
                            {MATCH_STATUS_LABEL[match.status]}
                          </Badge>
                        </td>
                        <td>{formatDateTime(match.scheduled_at)}</td>
                        <td>
                          <div className="admin-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              title="Editar partido"
                              aria-label="Editar partido"
                              onClick={() => openEdit(match)}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn--danger"
                              title="Eliminar partido"
                              aria-label="Eliminar partido"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleting(match);
                              }}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={<Swords size={26} />}
                title="No hay partidos cargados"
                description="Agregá el primer enfrentamiento para este torneo."
                action={
                  <Button onClick={openCreate} icon={<Plus size={16} />} size="sm">
                    Agregar partido
                  </Button>
                }
              />
            )}
          </Panel>
        )}
      </AdminSection>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Editar partido' : 'Nuevo partido'}
        description="El ganador se calcula automáticamente a partir del marcador cuando el partido finaliza."
        footer={
          <>
            <Button variant="ghost" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={handleSave} loading={saving} icon={<Swords size={16} />}>
              Guardar partido
            </Button>
          </>
        }
      >
        <form
          className="form-stack"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSave();
          }}
        >
          {formError && <Alert variant="error">{formError}</Alert>}
          <div className="form-grid form-grid--3">
            <Input
              label="Ronda"
              value={roundName}
              onChange={(event) => setRoundName(event.target.value)}
              placeholder="Cuartos de final"
              required
            />
            <Input
              label="Orden"
              type="number"
              min={1}
              value={matchOrder}
              onChange={(event) => setMatchOrder(event.target.value)}
              required
            />
            <Select
              label="Estado"
              value={status}
              onChange={(event) => setStatus(event.target.value as MatchInput['status'])}
              options={[
                { value: 'scheduled', label: 'Programado' },
                { value: 'live', label: 'En vivo' },
                { value: 'finished', label: 'Finalizado' },
              ]}
            />
          </div>
          <div className="form-grid form-grid--2">
            <Select
              label="Equipo A"
              value={teamA}
              onChange={(event) => setTeamA(event.target.value)}
              options={teamOptions}
            />
            <Select
              label="Equipo B"
              value={teamB}
              onChange={(event) => setTeamB(event.target.value)}
              options={teamOptions}
            />
          </div>
          <div className="form-grid form-grid--3">
            <Input
              label="Marcador A"
              type="number"
              min={0}
              value={scoreA}
              onChange={(event) => setScoreA(event.target.value)}
              placeholder="—"
            />
            <Input
              label="Marcador B"
              type="number"
              min={0}
              value={scoreB}
              onChange={(event) => setScoreB(event.target.value)}
              placeholder="—"
            />
            <Input
              label="Programado para"
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
            />
          </div>
          {detail.data && detail.data.registrations.length === 0 && (
            <Alert variant="warning">
              Este torneo no tiene equipos aprobados. Podés cargar equipos como “A definir” y
              completarlos más adelante.
            </Alert>
          )}
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Eliminar partido"
        description="El partido dejará de contar para las estadísticas del ranking."
        confirmLabel="Eliminar partido"
        loading={deletingLoading}
      >
        {deleteError && <Alert variant="error">{deleteError}</Alert>}
        <p>
          ¿Confirmás la eliminación del partido <strong>{deleting?.round_name}</strong>?
        </p>
      </ConfirmModal>
    </div>
  );
}
