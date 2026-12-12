import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Eye,
  ImagePlus,
  Pencil,
  RefreshCw,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import {
  createTournament,
  deleteAllTournaments,
  deleteTournament,
  getTournamentSummariesForAdmin,
  updateTournament,
  uploadTournamentImage,
  type TournamentInput,
} from '../../lib/admin';
import { TOURNAMENT_STATUS_LABEL } from '../../lib/constants';
import { cn, formatDateTime } from '../../lib/format';
import type { TournamentSummary } from '../../types';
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
  Textarea,
} from '../../components/ui';
import { AddButton, AdminSection, ConfirmModal, fromLocalInput, toLocalInput } from './shared';

function defaultStart() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(21, 0, 0, 0);
  return toLocalInput(date.toISOString());
}

export function TournamentsTab({
  initialEditId,
  initialCreate,
  onParamsClear,
}: {
  initialEditId?: string | null;
  initialCreate?: boolean;
  onParamsClear: () => void;
}) {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(getTournamentSummariesForAdmin, []);
  const handledParams = useRef(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TournamentSummary | null>(null);
  const [name, setName] = useState('');
  const [game, setGame] = useState('Free Fire');
  const [format, setFormat] = useState('5v5 - Eliminación Directa');
  const [status, setStatus] = useState<TournamentInput['status']>('upcoming');
  const [maxTeams, setMaxTeams] = useState('16');
  const [startAt, setStartAt] = useState(defaultStart);
  const [endAt, setEndAt] = useState('');
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [deleting, setDeleting] = useState<TournamentSummary | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deleteAllText, setDeleteAllText] = useState('');
  const [deleteAllLoading, setDeleteAllLoading] = useState(false);
  const [deleteAllError, setDeleteAllError] = useState<string | null>(null);

  useEffect(() => {
    if (!data || handledParams.current) return;
    if (initialEditId) {
      const tournament = data.find((item) => item.id === initialEditId);
      if (tournament) openEdit(tournament);
      handledParams.current = true;
      onParamsClear();
    } else if (initialCreate) {
      openCreate();
      handledParams.current = true;
      onParamsClear();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, initialEditId, initialCreate]);

  function clearPreview() {
    if (imagePreview?.startsWith('blob:')) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
    setImageFile(null);
    setImageUrl(null);
  }

  function resetForm() {
    setName('');
    setGame('Free Fire');
    setFormat('5v5 - Eliminación Directa');
    setStatus('upcoming');
    setMaxTeams('16');
    setStartAt(defaultStart());
    setEndAt('');
    setRegistrationOpen(true);
    setDescription('');
    setRules('');
    setImageUrl(null);
    setImageFile(null);
    setImagePreview(null);
    setFormError(null);
  }

  function openCreate() {
    resetForm();
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(tournament: TournamentSummary) {
    setEditing(tournament);
    setName(tournament.name);
    setGame(tournament.game);
    setFormat(tournament.format);
    setStatus(tournament.status);
    setMaxTeams(String(tournament.max_teams));
    setStartAt(toLocalInput(tournament.start_at));
    setEndAt(tournament.end_at ? toLocalInput(tournament.end_at) : '');
    setRegistrationOpen(tournament.registration_open);
    setDescription(tournament.description ?? '');
    setRules(tournament.rules ?? '');
    setImageUrl(tournament.image_url);
    setImageFile(null);
    setImagePreview(tournament.image_url);
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    if (imagePreview?.startsWith('blob:')) URL.revokeObjectURL(imagePreview);
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  }

  async function saveTournament() {
    setFormError(null);
    if (!user) {
      setFormError('Tenés que iniciar sesión.');
      return;
    }
    if (name.trim().length < 3) {
      setFormError('El nombre debe tener al menos 3 caracteres.');
      return;
    }
    const teamsNumber = Number(maxTeams);
    if (!Number.isInteger(teamsNumber) || teamsNumber < 2 || teamsNumber > 256) {
      setFormError('El cupo debe ser un número entre 2 y 256.');
      return;
    }
    const startIso = fromLocalInput(startAt);
    const endIso = endAt ? fromLocalInput(endAt) : null;
    if (!startIso) {
      setFormError('Indicá una fecha de inicio válida.');
      return;
    }
    if (endIso && new Date(endIso).getTime() < new Date(startIso).getTime()) {
      setFormError('La fecha de fin no puede ser anterior al inicio.');
      return;
    }
    if (endAt && !endIso) {
      setFormError('La fecha de fin no es válida.');
      return;
    }

    setSaving(true);
    try {
      let finalImage = imageUrl;
      if (imageFile) {
        finalImage = await uploadTournamentImage(imageFile);
      }
      const input: TournamentInput = {
        name: name.trim(),
        description: description.trim() || null,
        rules: rules.trim() || null,
        image_url: finalImage,
        game: game.trim() || 'Free Fire',
        format: format.trim() || '5v5',
        status,
        max_teams: teamsNumber,
        start_at: startIso,
        end_at: endIso,
        registration_open: registrationOpen,
      };
      if (editing) {
        await updateTournament(editing.id, input);
        setSuccess('Torneo actualizado correctamente.');
      } else {
        await createTournament(input, user.id);
        setSuccess('Torneo creado correctamente.');
      }
      closeForm();
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el torneo.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeletingLoading(true);
    setDeleteError(null);
    try {
      await deleteTournament(deleting.id);
      setDeleting(null);
      setSuccess('Torneo eliminado.');
      reload();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar el torneo.');
    } finally {
      setDeletingLoading(false);
    }
  }

  async function handleDeleteAll() {
    setDeleteAllError(null);
    setDeleteAllLoading(true);
    try {
      const count = await deleteAllTournaments(deleteAllText);
      setDeleteAllOpen(false);
      setDeleteAllText('');
      setSuccess(`Se eliminaron ${count} torneos.`);
      reload();
    } catch (err) {
      setDeleteAllError(err instanceof Error ? err.message : 'No se pudieron eliminar los torneos.');
    } finally {
      setDeleteAllLoading(false);
    }
  }

  if (loading && !data) return <PageLoading label="Cargando torneos..." />;

  return (
    <div className="admin-tab">
      {error && (
        <Alert variant="error" title="No se pudieron cargar los torneos">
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
        title="Gestión de Torneos"
        description="Creá, editá y eliminá las competencias de la comunidad."
        actions={<AddButton onClick={openCreate}>Agregar Torneo</AddButton>}
      >
        <Panel>
          {data && data.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Torneo</th>
                    <th>Fecha</th>
                    <th>Estado</th>
                    <th>Equipos</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((tournament) => (
                    <tr key={tournament.id}>
                      <td>
                        <div className="admin-entity">
                          <img
                            src={tournament.image_url ?? '/brand/logo-vipers.png'}
                            alt=""
                            className="admin-entity__img"
                          />
                          <div>
                            <strong>{tournament.name}</strong>
                            <span>{tournament.format}</span>
                          </div>
                        </div>
                      </td>
                      <td>{formatDateTime(tournament.start_at)}</td>
                      <td>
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
                      </td>
                      <td>
                        {tournament.registration_count} / {tournament.max_teams}
                      </td>
                      <td>
                        <div className="admin-actions">
                          <Link
                            to={`/torneos/${tournament.slug}`}
                            className="icon-btn"
                            title="Ver torneo"
                            aria-label={`Ver ${tournament.name}`}
                          >
                            <Eye size={16} />
                          </Link>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Editar torneo"
                            aria-label={`Editar ${tournament.name}`}
                            onClick={() => openEdit(tournament)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            title="Eliminar torneo"
                            aria-label={`Eliminar ${tournament.name}`}
                            onClick={() => {
                              setDeleteError(null);
                              setDeleting(tournament);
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
              icon={<Trophy size={26} />}
              title="No hay torneos creados"
              description="Creá el primer torneo para comenzar a organizar la competencia."
              action={<AddButton onClick={openCreate}>Agregar Torneo</AddButton>}
            />
          )}
        </Panel>

        <Panel className="danger-zone">
          <div>
            <h3>Limpiar todos los torneos</h3>
            <p>Esta acción elimina todos los torneos, inscripciones, partidos y campeones asociados.</p>
          </div>
          <Button
            variant="danger"
            icon={<Trash2 size={16} />}
            onClick={() => {
              setDeleteAllText('');
              setDeleteAllError(null);
              setDeleteAllOpen(true);
            }}
          >
            Limpiar Todos los Torneos
          </Button>
        </Panel>
      </AdminSection>

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? 'Editar torneo' : 'Nuevo torneo'}
        description="La información se publica inmediatamente en la página de torneos."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={closeForm} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={saveTournament} loading={saving} icon={<Trophy size={16} />}>
              {editing ? 'Guardar cambios' : 'Crear torneo'}
            </Button>
          </>
        }
      >
        <form
          className="form-stack"
          onSubmit={(event) => {
            event.preventDefault();
            void saveTournament();
          }}
        >
          {formError && <Alert variant="error">{formError}</Alert>}
          <Input
            label="Nombre del torneo"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Torneo Vipers #15"
            maxLength={80}
            required
          />
          <div className="form-grid form-grid--2">
            <Input
              label="Juego"
              value={game}
              onChange={(event) => setGame(event.target.value)}
              placeholder="Free Fire"
              maxLength={60}
              required
            />
            <Input
              label="Formato"
              value={format}
              onChange={(event) => setFormat(event.target.value)}
              placeholder="5v5 - Eliminación Directa"
              maxLength={80}
              required
            />
          </div>
          <div className="form-grid form-grid--3">
            <Select
              label="Estado"
              value={status}
              onChange={(event) => setStatus(event.target.value as TournamentInput['status'])}
              options={[
                { value: 'upcoming', label: 'Próximo' },
                { value: 'ongoing', label: 'En curso' },
                { value: 'finished', label: 'Finalizado' },
              ]}
            />
            <Input
              label="Cupo de equipos"
              type="number"
              min={2}
              max={256}
              value={maxTeams}
              onChange={(event) => setMaxTeams(event.target.value)}
              required
            />
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={registrationOpen}
                onChange={(event) => setRegistrationOpen(event.target.checked)}
              />
              <span>Inscripciones abiertas</span>
            </label>
          </div>
          <div className="form-grid form-grid--2">
            <Input
              label="Inicio"
              type="datetime-local"
              value={startAt}
              onChange={(event) => setStartAt(event.target.value)}
              required
            />
            <Input
              label="Fin (opcional)"
              type="datetime-local"
              value={endAt}
              onChange={(event) => setEndAt(event.target.value)}
            />
          </div>
          <Textarea
            label="Descripción"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Presentación del torneo."
          />
          <Textarea
            label="Reglamento"
            value={rules}
            onChange={(event) => setRules(event.target.value)}
            rows={5}
            maxLength={4000}
            placeholder="Reglas, formato de partidos, puntajes y sanciones."
          />
          <div className="field">
            <span className="field__label">Imagen del torneo</span>
            {imagePreview ? (
              <div className="image-preview">
                <img src={imagePreview} alt="Vista previa del torneo" />
                <Button variant="ghost" size="sm" icon={<X size={14} />} onClick={clearPreview}>
                  Quitar imagen
                </Button>
              </div>
            ) : (
              <label className="file-input">
                <ImagePlus size={17} />
                <span>{imageFile ? imageFile.name : 'Seleccionar imagen (máx. 5 MB)'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    setImageFile(file);
                    if (file) setImagePreview(URL.createObjectURL(file));
                  }}
                />
              </label>
            )}
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Eliminar torneo"
        description="Se eliminarán también sus inscripciones, partidos y campeones."
        confirmLabel="Eliminar torneo"
        loading={deletingLoading}
      >
        {deleteError && <Alert variant="error">{deleteError}</Alert>}
        <p>
          ¿Confirmás la eliminación de <strong>{deleting?.name}</strong>?
        </p>
      </ConfirmModal>

      <Modal
        open={deleteAllOpen}
        onClose={() => setDeleteAllOpen(false)}
        title="Eliminar todos los torneos"
        description="Esta acción es irreversible y afecta a toda la comunidad."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteAllOpen(false)} disabled={deleteAllLoading}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteAll}
              loading={deleteAllLoading}
              disabled={deleteAllText !== 'ELIMINAR TODO'}
              icon={<Trash2 size={16} />}
            >
              Eliminar todo
            </Button>
          </>
        }
      >
        <div className="form-stack">
          {deleteAllError && <Alert variant="error">{deleteAllError}</Alert>}
          <p>
            Escribí <strong>ELIMINAR TODO</strong> para confirmar. Se borrarán todos los torneos,
            inscripciones, partidos y campeones.
          </p>
          <Input
            label="Confirmación"
            value={deleteAllText}
            onChange={(event) => setDeleteAllText(event.target.value)}
            placeholder="ELIMINAR TODO"
            autoComplete="off"
          />
        </div>
      </Modal>
    </div>
  );
}
