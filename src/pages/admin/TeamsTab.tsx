import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Eye,
  ImagePlus,
  Pencil,
  RefreshCw,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import {
  deleteTeam,
  getAdminTeams,
  updateTeamByAdmin,
  type AdminTeam,
} from '../../lib/admin';
import { uploadTeamLogo } from '../../lib/api';
import { formatNumber } from '../../lib/format';
import {
  Alert,
  Button,
  EmptyState,
  Input,
  Modal,
  PageLoading,
  Panel,
  TeamLogo,
  Textarea,
} from '../../components/ui';
import { AdminSection, ConfirmModal, PointsForm } from './shared';

export function TeamsTab() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(getAdminTeams, []);
  const [success, setSuccess] = useState<string | null>(null);

  const [editing, setEditing] = useState<AdminTeam | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleting, setDeleting] = useState<AdminTeam | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function openEdit(team: AdminTeam) {
    setEditing(team);
    setName(team.name);
    setDescription(team.description ?? '');
    setLogoFile(null);
    setLogoPreview(team.logo_url);
    setFormError(null);
  }

  function closeEdit() {
    if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview);
    setEditing(null);
    setLogoFile(null);
    setLogoPreview(null);
    setFormError(null);
  }

  async function handleSave() {
    if (!editing || !user) return;
    setFormError(null);
    if (name.trim().length < 3) {
      setFormError('El nombre debe tener al menos 3 caracteres.');
      return;
    }
    setSaving(true);
    try {
      let logoUrl = editing.logo_url;
      if (logoFile) {
        logoUrl = await uploadTeamLogo(logoFile, user.id);
      }
      await updateTeamByAdmin(editing.id, {
        name: name.trim(),
        description: description.trim() || null,
        logo_url: logoUrl,
      });
      setSuccess('Equipo actualizado correctamente.');
      closeEdit();
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo actualizar el equipo.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeletingLoading(true);
    setDeleteError(null);
    try {
      await deleteTeam(deleting.id);
      setDeleting(null);
      setSuccess('Equipo eliminado.');
      reload();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar el equipo.');
    } finally {
      setDeletingLoading(false);
    }
  }

  if (loading && !data) return <PageLoading label="Cargando equipos..." />;

  return (
    <div className="admin-tab">
      {error && (
        <Alert variant="error" title="No se pudieron cargar los equipos">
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
        title="Gestión del Ranking"
        description="Sumá o restá puntos. Cada movimiento queda registrado en el historial."
      >
        <Panel>
          <PointsForm teams={data ?? []} onAdjusted={reload} />
        </Panel>
      </AdminSection>

      <AdminSection
        title="Equipos registrados"
        description="Administrá la identidad de los equipos y su participación."
      >
        <Panel>
          {data && data.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Equipo</th>
                    <th>Capitán</th>
                    <th>Puntos</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((team) => (
                    <tr key={team.id}>
                      <td>
                        <div className="admin-entity">
                          <TeamLogo team={team} size="sm" />
                          <div>
                            <strong>{team.name}</strong>
                            <span>/{team.slug}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="admin-owner">
                          <span>{team.owner?.captain_name || '—'}</span>
                          <small>{team.owner?.email || 'Sin correo'}</small>
                        </div>
                      </td>
                      <td>
                        <strong className="neon-text">{formatNumber(team.points)}</strong>
                      </td>
                      <td>
                        <div className="admin-actions">
                          <Link
                            to={`/ranking/${team.slug}`}
                            className="icon-btn"
                            title="Ver perfil"
                            aria-label={`Ver perfil de ${team.name}`}
                          >
                            <Eye size={16} />
                          </Link>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Editar equipo"
                            aria-label={`Editar ${team.name}`}
                            onClick={() => openEdit(team)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            title="Eliminar equipo"
                            aria-label={`Eliminar ${team.name}`}
                            onClick={() => {
                              setDeleteError(null);
                              setDeleting(team);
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
              icon={<Users size={26} />}
              title="No hay equipos registrados"
              description="Los equipos aparecerán cuando creen su cuenta desde la página de registro."
            />
          )}
        </Panel>
      </AdminSection>

      <Modal
        open={Boolean(editing)}
        onClose={closeEdit}
        title="Editar equipo"
        description="Los puntos solo se modifican desde el formulario de ranking."
        footer={
          <>
            <Button variant="ghost" onClick={closeEdit} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={handleSave} loading={saving} icon={<Shield size={16} />}>
              Guardar cambios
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
          />
          <div className="field">
            <span className="field__label">Escudo del equipo</span>
            {logoPreview ? (
              <div className="image-preview image-preview--logo">
                <TeamLogo team={{ name: name || 'Equipo', logo_url: logoPreview }} size="lg" />
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<X size={14} />}
                  onClick={() => {
                    if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview);
                    setLogoPreview(null);
                    setLogoFile(null);
                  }}
                >
                  Quitar
                </Button>
              </div>
            ) : (
              <label className="file-input">
                <ImagePlus size={17} />
                <span>{logoFile ? logoFile.name : 'Seleccionar escudo (máx. 2 MB)'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    setLogoFile(file);
                    if (file) setLogoPreview(URL.createObjectURL(file));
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
        title="Eliminar equipo"
        description="Se eliminarán también sus inscripciones, movimientos de puntos y registros asociados."
        confirmLabel="Eliminar equipo"
        loading={deletingLoading}
      >
        {deleteError && <Alert variant="error">{deleteError}</Alert>}
        <p>
          ¿Confirmás la eliminación de <strong>{deleting?.name}</strong>? El equipo y su cuenta
          perderán acceso al ranking.
        </p>
      </ConfirmModal>
    </div>
  );
}
