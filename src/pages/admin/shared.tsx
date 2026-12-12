import { useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Wand2 } from 'lucide-react';
import type { Team } from '../../types';
import { adjustTeamPoints } from '../../lib/admin';
import { formatNumber } from '../../lib/format';
import {
  Alert,
  Button,
  Input,
  Modal,
  Select,
} from '../../components/ui';

export function AdminSection({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="admin-section">
      <div className="admin-section__head">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="admin-section__actions">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmar',
  loading,
  variant = 'danger',
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  loading?: boolean;
  variant?: 'danger' | 'primary';
  children?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button variant={variant} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="confirm-body">
        <span className="confirm-body__icon">
          <AlertTriangle size={24} />
        </span>
        {children ?? <p>Esta acción no se puede deshacer.</p>}
      </div>
    </Modal>
  );
}

export function PointsForm({
  teams,
  onAdjusted,
}: {
  teams: Team[];
  onAdjusted?: () => void;
}) {
  const [teamId, setTeamId] = useState(teams[0]?.id ?? '');
  const [direction, setDirection] = useState<'add' | 'subtract'>('add');
  const [amount, setAmount] = useState('100');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId && teams[0]?.id) setTeamId(teams[0].id);
  }, [teams, teamId]);

  const selectedTeam = teams.find((team) => team.id === teamId);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const numericAmount = Number(amount);
    if (!teamId) {
      setError('Seleccioná un equipo.');
      return;
    }
    if (!Number.isInteger(numericAmount) || numericAmount <= 0) {
      setError('Ingresá una cantidad de puntos mayor a cero.');
      return;
    }
    if (reason.trim().length < 3) {
      setError('Indicá un motivo para el ajuste.');
      return;
    }
    setLoading(true);
    try {
      const delta = direction === 'add' ? numericAmount : -numericAmount;
      const newPoints = await adjustTeamPoints(teamId, delta, reason.trim());
      setSuccess(
        `${selectedTeam?.name ?? 'Equipo'}: ${delta > 0 ? '+' : ''}${formatNumber(
          delta,
        )} puntos. Total actual: ${formatNumber(newPoints)}.`,
      );
      setAmount('100');
      setReason('');
      onAdjusted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo ajustar el puntaje.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="points-form" onSubmit={handleSubmit}>
      {error && <Alert variant="error">{error}</Alert>}
      {success && (
        <Alert variant="success" title="Puntos actualizados">
          {success}
        </Alert>
      )}
      {teams.length === 0 ? (
        <p className="muted">Todavía no hay equipos registrados.</p>
      ) : (
        <>
          <div className="points-form__grid">
            <Select
              label="Equipo"
              value={teamId}
              onChange={(event) => setTeamId(event.target.value)}
              options={teams.map((team) => ({
                value: team.id,
                label: `${team.name} · ${formatNumber(team.points)} pts`,
              }))}
            />
            <Input
              label="Cantidad"
              type="number"
              min={1}
              step={1}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
            <Select
              label="Acción"
              value={direction}
              onChange={(event) => setDirection(event.target.value as 'add' | 'subtract')}
              options={[
                { value: 'add', label: 'Sumar puntos' },
                { value: 'subtract', label: 'Restar puntos' },
              ]}
            />
            <Input
              label="Motivo"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Ej. Campeón del torneo #14"
              maxLength={160}
              required
            />
          </div>
          <div className="points-form__actions">
            <span className="points-form__hint">
              <Wand2 size={14} /> Cada movimiento queda auditado con tu usuario.
            </span>
            <Button type="submit" loading={loading} icon={<CheckCircle2 size={16} />}>
              Aplicar cambios
            </Button>
          </div>
        </>
      )}
    </form>
  );
}

export function toLocalInput(value?: string | null): string {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function formatJson(value: unknown): string {
  if (value === null || value === undefined) return '—';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function AddButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <Button onClick={onClick} icon={<Plus size={16} />}>
      {children}
    </Button>
  );
}
