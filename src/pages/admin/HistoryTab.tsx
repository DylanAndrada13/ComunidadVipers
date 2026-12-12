import { useMemo, useState } from 'react';
import {
  ChevronDown,
  Filter,
  History,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useAsync } from '../../hooks/useAsync';
import { getAdminLogs } from '../../lib/admin';
import {
  ADMIN_ACTION_LABEL,
  ADMIN_ENTITY_LABEL,
} from '../../lib/constants';
import { cn, formatDateTime } from '../../lib/format';
import type { AdminLog } from '../../types';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  PageLoading,
  Panel,
  Select,
} from '../../components/ui';
import { AdminSection, formatJson } from './shared';

function actionVariant(action: string) {
  if (action === 'points_adjust') return 'gold' as const;
  if (action === 'delete' || action === 'delete_all') return 'danger' as const;
  if (action === 'insert') return 'upcoming' as const;
  if (action === 'update') return 'ongoing' as const;
  return 'neutral' as const;
}

function LogRow({ log }: { log: AdminLog }) {
  const [open, setOpen] = useState(false);
  const actionLabel = ADMIN_ACTION_LABEL[log.action] ?? log.action;
  const entityLabel = ADMIN_ENTITY_LABEL[log.entity_type] ?? log.entity_type;
  const adminName =
    log.admin?.captain_name || log.admin?.email || 'Sistema / cuenta eliminada';

  return (
    <article className={cn('audit-row', open && 'is-open')}>
      <button
        type="button"
        className="audit-row__head"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <Badge variant={actionVariant(log.action)} dot={false} className="audit-row__badge">
          {actionLabel}
        </Badge>
        <div className="audit-row__main">
          <strong>{log.description || `${actionLabel} de ${entityLabel.toLowerCase()}`}</strong>
          <span>
            {entityLabel}
            {log.entity_id ? ` · ${log.entity_id.slice(0, 8)}` : ''} · {adminName}
          </span>
        </div>
        <time dateTime={log.created_at}>{formatDateTime(log.created_at)}</time>
        <ChevronDown
          size={18}
          className={cn('audit-row__chevron', open && 'is-open')}
          aria-hidden
        />
      </button>
      {open && (
        <div className="audit-row__details">
          <div className="audit-row__meta">
            <span>
              <ShieldCheck size={14} /> Registro #{log.id}
            </span>
            <span>Acción: {log.action}</span>
            <span>Entidad: {log.entity_type}</span>
            {log.entity_id && <span>ID: {log.entity_id}</span>}
          </div>
          <div className="audit-json-grid">
            <div>
              <h4>Valores anteriores</h4>
              <pre className="json-block">{formatJson(log.old_values)}</pre>
            </div>
            <div>
              <h4>Valores nuevos</h4>
              <pre className="json-block">{formatJson(log.new_values)}</pre>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

export function HistoryTab() {
  const { data, loading, error, reload } = useAsync(() => getAdminLogs(200), []);
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');

  const actionOptions = useMemo(() => {
    const values = Array.from(new Set((data ?? []).map((log) => log.action)));
    return [
      { value: 'all', label: 'Todas las acciones' },
      ...values.map((value) => ({
        value,
        label: ADMIN_ACTION_LABEL[value] ?? value,
      })),
    ];
  }, [data]);

  const entityOptions = useMemo(() => {
    const values = Array.from(new Set((data ?? []).map((log) => log.entity_type)));
    return [
      { value: 'all', label: 'Todas las entidades' },
      ...values.map((value) => ({
        value,
        label: ADMIN_ENTITY_LABEL[value] ?? value,
      })),
    ];
  }, [data]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data ?? []).filter((log) => {
      if (actionFilter !== 'all' && log.action !== actionFilter) return false;
      if (entityFilter !== 'all' && log.entity_type !== entityFilter) return false;
      if (!needle) return true;
      const haystack = [
        log.description,
        log.action,
        log.entity_type,
        log.entity_id,
        log.admin?.captain_name,
        log.admin?.email,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [data, query, actionFilter, entityFilter]);

  if (loading && !data) return <PageLoading label="Cargando historial..." />;

  return (
    <div className="admin-tab">
      {error && (
        <Alert variant="error" title="No se pudo cargar el historial">
          {error}
          <div className="alert__actions">
            <Button variant="outline" size="sm" icon={<RefreshCw size={15} />} onClick={reload}>
              Reintentar
            </Button>
          </div>
        </Alert>
      )}

      <AdminSection
        title="Historial de auditoría"
        description="Cada cambio administrativo queda registrado con su autor, fecha y valores anteriores y nuevos."
        actions={
          <Button variant="outline" size="sm" icon={<RefreshCw size={15} />} onClick={reload}>
            Actualizar
          </Button>
        }
      >
        <Panel>
          <div className="audit-toolbar">
            <Input
              label="Buscar"
              icon={<Search size={16} />}
              placeholder="Descripción, equipo, administrador..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              containerClassName="audit-toolbar__search"
            />
            <Select
              label="Acción"
              value={actionFilter}
              onChange={(event) => setActionFilter(event.target.value)}
              options={actionOptions}
            />
            <Select
              label="Entidad"
              value={entityFilter}
              onChange={(event) => setEntityFilter(event.target.value)}
              options={entityOptions}
            />
            <span className="audit-toolbar__count">
              <Filter size={14} />
              {filtered.length} de {data?.length ?? 0} registros
            </span>
          </div>

          {filtered.length > 0 ? (
            <div className="audit-list">
              {filtered.map((log) => (
                <LogRow key={log.id} log={log} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<History size={26} />}
              title="No hay registros que coincidan"
              description="Probá con otro término de búsqueda o quitá los filtros."
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setQuery('');
                    setActionFilter('all');
                    setEntityFilter('all');
                  }}
                >
                  Limpiar filtros
                </Button>
              }
            />
          )}
        </Panel>
      </AdminSection>
    </div>
  );
}
