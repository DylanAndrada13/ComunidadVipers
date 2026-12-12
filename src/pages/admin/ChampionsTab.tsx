import { useMemo, useState } from 'react';
import {
  Crown,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import {
  adjustTeamPoints,
  deleteChampion,
  getAllApprovedRegistrations,
  getAdminChampions,
  getTournamentSummariesForAdmin,
  saveChampion,
} from '../../lib/admin';
import { formatDate, formatNumber } from '../../lib/format';
import type { Champion, Registration, TournamentSummary } from '../../types';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  PageLoading,
  Panel,
  Select,
  TeamLogo,
} from '../../components/ui';
import { AdminSection, ConfirmModal } from './shared';

export function ChampionsTab() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(async () => {
    const [champions, tournaments, registrations] = await Promise.all([
      getAdminChampions(),
      getTournamentSummariesForAdmin(),
      getAllApprovedRegistrations(),
    ]);
    return { champions, tournaments, registrations };
  }, []);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Champion | null>(null);
  const [tournamentId, setTournamentId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [title, setTitle] = useState('');
  const [highlighted, setHighlighted] = useState(true);
  const [prizePoints, setPrizePoints] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [deleting, setDeleting] = useState<Champion | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const finishedTournaments = useMemo(
    () => (data?.tournaments ?? []).filter((tournament) => tournament.status === 'finished'),
    [data],
  );

  const teamOptions = useMemo(() => {
    if (!data) return [];
    return data.registrations
      .filter((registration) => registration.tournament_id === tournamentId)
      .map((registration) => ({
        value: registration.team_id,
        label: registration.team?.name ?? 'Equipo',
      }));
  }, [data, tournamentId]);

  function openCreate() {
    const available =
      finishedTournaments.find(
        (tournament) =>
          !(data?.champions ?? []).some(
            (champion) => champion.tournament_id === tournament.id,
          ),
      ) ?? finishedTournaments[0];
    const firstTournamentId = available?.id ?? '';
    const firstTeam = data?.registrations.find(
      (registration) => registration.tournament_id === firstTournamentId,
    );
    setEditing(null);
    setTournamentId(firstTournamentId);
    setTeamId(firstTeam?.team_id ?? '');
    setTitle(available ? `Campeones del ${available.name}` : 'Campeón');
    setHighlighted(true);
    setPrizePoints('');
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(champion: Champion) {
    setEditing(champion);
    setTournamentId(champion.tournament_id);
    setTeamId(champion.team_id);
    setTitle(champion.title);
    setHighlighted(champion.highlighted);
    setPrizePoints('');
    setFormError(null);
    setFormOpen(true);
  }

  function handleTournamentChange(nextId: string) {
    setTournamentId(nextId);
    const firstTeam = data?.registrations.find(
      (registration) => registration.tournament_id === nextId,
    );
    setTeamId(firstTeam?.team_id ?? '');
    if (!editing) {
      const tournament = finishedTournaments.find((item) => item.id === nextId);
      if (tournament) setTitle(`Campeones del ${tournament.name}`);
    }
  }

  async function handleSave() {
    if (!user) return;
    setFormError(null);
    if (!tournamentId) {
      setFormError('Seleccioná un torneo finalizado.');
      return;
    }
    if (!teamId) {
      setFormError('Seleccioná el equipo campeón.');
      return;
    }
    if (title.trim().length < 3) {
      setFormError('El título debe tener al menos 3 caracteres.');
      return;
    }
    const prize = prizePoints.trim() === '' ? 0 : Number(prizePoints);
    if (!Number.isInteger(prize) || prize < 0 || prize > 100000) {
      setFormError('Los puntos del premio tienen que ser un número entero entre 0 y 100.000.');
      return;
    }
    setSaving(true);
    try {
      await saveChampion(
        {
          tournament_id: tournamentId,
          team_id: teamId,
          title: title.trim(),
          highlighted,
        },
        user.id,
      );
      const tournamentName =
        finishedTournaments.find((tournament) => tournament.id === tournamentId)?.name ?? 'torneo';
      const teamName = teamOptions.find((option) => option.value === teamId)?.label ?? 'El equipo';
      if (prize > 0) {
        try {
          const total = await adjustTeamPoints(teamId, prize, `Campeón de ${tournamentName}`);
          setSuccess(
            `Campeón guardado. ${teamName} sumó ${formatNumber(prize)} puntos (total: ${formatNumber(total)}).`,
          );
        } catch (err) {
          setSuccess(
            `Campeón guardado, pero no se pudieron sumar los puntos: ${
              err instanceof Error ? err.message : 'error desconocido'
            }. Sumalos desde Equipos.`,
          );
        }
      } else {
        setSuccess(
          highlighted
            ? 'Campeón guardado y destacado en la página principal.'
            : 'Campeón guardado.',
        );
      }
      setFormOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el campeón.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeletingLoading(true);
    setDeleteError(null);
    try {
      await deleteChampion(deleting.id);
      setDeleting(null);
      setSuccess('Campeón eliminado.');
      reload();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar el campeón.');
    } finally {
      setDeletingLoading(false);
    }
  }

  if (loading && !data) return <PageLoading label="Cargando campeones..." />;

  return (
    <div className="admin-tab">
      {error && (
        <Alert variant="error" title="No se pudieron cargar los campeones">
          {error}
          <div className="alert__actions">
            <Button variant="outline" size="sm" icon={<RefreshCw size={15} />} onClick={reload}>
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
        title="Campeones destacados"
        description="El campeón más reciente se muestra en la página de inicio y en el historial."
        actions={
          <Button
            onClick={openCreate}
            icon={<Plus size={16} />}
            disabled={finishedTournaments.length === 0}
          >
            Agregar Campeón
          </Button>
        }
      >
        {finishedTournaments.length === 0 ? (
          <Panel>
            <EmptyState
              icon={<Trophy size={26} />}
              title="No hay torneos finalizados"
              description="Marcá un torneo como finalizado en la pestaña Torneos para poder coronar un campeón."
            />
          </Panel>
        ) : data && data.champions.length > 0 ? (
          <Panel>
            <div className="champions-admin-list">
              {data.champions.map((champion) => (
                <article className="champion-admin-row" key={champion.id}>
                  <div className="champion-admin-row__trophy">
                    <Crown size={20} />
                  </div>
                  <TeamLogo team={champion.team ?? { name: 'Equipo' }} size="md" />
                  <div className="champion-admin-row__main">
                    <strong>{champion.team?.name ?? 'Equipo'}</strong>
                    <span>{champion.title}</span>
                    <small>
                      {champion.tournament?.name ?? 'Torneo'} ·{' '}
                      {formatDate(champion.created_at)}
                    </small>
                  </div>
                  <Badge variant={champion.highlighted ? 'gold' : 'neutral'}>
                    {champion.highlighted ? 'Destacado' : 'Oculto'}
                  </Badge>
                  <div className="admin-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Editar campeón"
                      aria-label="Editar campeón"
                      onClick={() => openEdit(champion)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--danger"
                      title="Eliminar campeón"
                      aria-label="Eliminar campeón"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleting(champion);
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </Panel>
        ) : (
          <Panel>
            <EmptyState
              icon={<Crown size={26} />}
              title="Todavía no hay campeones"
              description="Coroná al primer campeón de la comunidad."
              action={
                <Button onClick={openCreate} icon={<Plus size={16} />} size="sm">
                  Agregar Campeón
                </Button>
              }
            />
          </Panel>
        )}
      </AdminSection>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Editar campeón' : 'Agregar campeón'}
        description="Solo los torneos finalizados pueden tener un campeón registrado."
        footer={
          <>
            <Button variant="ghost" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={handleSave} loading={saving} icon={<Crown size={16} />}>
              Guardar campeón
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
          <Select
            label="Torneo finalizado"
            value={tournamentId}
            onChange={(event) => handleTournamentChange(event.target.value)}
            options={finishedTournaments.map((tournament) => ({
              value: tournament.id,
              label: tournament.name,
            }))}
          />
          <Select
            label="Equipo campeón"
            value={teamId}
            onChange={(event) => setTeamId(event.target.value)}
            options={
              teamOptions.length > 0
                ? teamOptions
                : [{ value: '', label: 'El torneo no tiene equipos inscriptos' }]
            }
          />
          <Input
            label="Título destacado"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Campeones del Torneo Vipers #14"
            maxLength={120}
            required
          />
          <Input
            label="Puntos para el campeón (opcional)"
            type="number"
            min={0}
            step={1}
            value={prizePoints}
            onChange={(event) => setPrizePoints(event.target.value)}
            placeholder="Ej. 100"
            hint={
              editing
                ? 'Se suman de nuevo al guardar. Dejalo vacío si ya se los diste.'
                : 'Se suman al ranking del equipo y quedan registrados en el historial.'
            }
          />
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={highlighted}
              onChange={(event) => setHighlighted(event.target.checked)}
            />
            <span>Mostrar como campeón destacado</span>
          </label>
          <Alert variant="info">
            <span className="inline-icon">
              <Star size={14} /> Si el torneo ya tiene un campeón, se actualizará ese registro.
            </span>
          </Alert>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Eliminar campeón"
        description="El torneo seguirá existiendo, pero dejará de mostrar este campeón en el historial."
        confirmLabel="Eliminar campeón"
        loading={deletingLoading}
      >
        {deleteError && <Alert variant="error">{deleteError}</Alert>}
        <p>
          ¿Confirmás la eliminación de <strong>{deleting?.team?.name}</strong> como campeón?
        </p>
      </ConfirmModal>
    </div>
  );
}
