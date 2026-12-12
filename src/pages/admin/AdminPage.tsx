import { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarClock,
  CircleHelp,
  Crown,
  ExternalLink,
  History,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings2,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { getAdminDashboard } from '../../lib/admin';
import { ADMIN_ACTION_LABEL } from '../../lib/constants';
import { formatDateTime, formatNumber, getInitials } from '../../lib/format';
import type { AdminDashboardData } from '../../types';
import {
  Alert,
  Badge,
  BrandLogo,
  Button,
  ButtonLink,
  EmptyState,
  PageLoading,
  Panel,
  SectionHeader,
  StatCard,
} from '../../components/ui';
import { MobileNav } from '../../components/layout';
import { AdminSection, PointsForm } from './shared';
import { TournamentsTab } from './TournamentsTab';
import { TeamsTab } from './TeamsTab';
import { ResultsTab } from './ResultsTab';
import { ChampionsTab } from './ChampionsTab';
import { HistoryTab } from './HistoryTab';
import { SettingsTab } from './SettingsTab';
import { HelpTab } from './HelpTab';

type AdminTab =
  | 'panel'
  | 'torneos'
  | 'equipos'
  | 'resultados'
  | 'campeones'
  | 'historial'
  | 'configuracion'
  | 'ayuda';

const ADMIN_TABS: {
  id: AdminTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  description: string;
}[] = [
  {
    id: 'panel',
    label: 'Panel Admin',
    shortLabel: 'Panel',
    icon: LayoutDashboard,
    description: 'Gestioná tu comunidad de forma rápida y sencilla.',
  },
  {
    id: 'torneos',
    label: 'Torneos',
    shortLabel: 'Torneos',
    icon: Trophy,
    description: 'Creá, editá y eliminá las competencias de la comunidad.',
  },
  {
    id: 'equipos',
    label: 'Equipos y Ranking',
    shortLabel: 'Equipos',
    icon: Users,
    description: 'Administrá los equipos y sus puntos competitivos.',
  },
  {
    id: 'resultados',
    label: 'Resultados',
    shortLabel: 'Resultados',
    icon: Swords,
    description: 'Cargá enfrentamientos y marcadores de cada torneo.',
  },
  {
    id: 'campeones',
    label: 'Campeones',
    shortLabel: 'Campeones',
    icon: Crown,
    description: 'Coroná y destacá a los ganadores de cada edición.',
  },
  {
    id: 'historial',
    label: 'Historial',
    shortLabel: 'Historial',
    icon: History,
    description: 'Auditoría completa de cada acción administrativa.',
  },
  {
    id: 'configuracion',
    label: 'Configuración',
    shortLabel: 'Config.',
    icon: Settings2,
    description: 'Textos, enlaces y datos públicos de la comunidad.',
  },
  {
    id: 'ayuda',
    label: 'Ayuda',
    shortLabel: 'Ayuda',
    icon: CircleHelp,
    description: 'Guías paso a paso para usar el panel.',
  },
];

const VALID_TABS = new Set<AdminTab>(ADMIN_TABS.map((tab) => tab.id));

function statusVariant(status: 'upcoming' | 'ongoing' | 'finished') {
  return status === 'upcoming' ? 'upcoming' : status === 'ongoing' ? 'ongoing' : 'finished';
}

function Dashboard({
  go,
}: {
  go: (tab: AdminTab, extra?: Record<string, string>) => void;
}) {
  const { data, loading, error, reload } = useAsync<AdminDashboardData>(
    getAdminDashboard,
    [],
  );

  const latest = data?.latestTournament ?? null;
  const quickActions = [
    {
      label: 'Nuevo torneo',
      hint: 'Publicá una competencia',
      icon: <Plus size={19} />,
      onClick: () => go('torneos', { new: '1' }),
    },
    {
      label: 'Gestionar equipos',
      hint: 'Puntos y escudos',
      icon: <Users size={19} />,
      onClick: () => go('equipos'),
    },
    {
      label: 'Cargar resultados',
      hint: 'Enfrentamientos y marcadores',
      icon: <Swords size={19} />,
      onClick: () => go('resultados'),
    },
    {
      label: 'Coronar campeón',
      hint: 'Destacar al ganador',
      icon: <Crown size={19} />,
      onClick: () => go('campeones'),
    },
  ];

  if (loading && !data) return <PageLoading label="Cargando panel..." />;

  if (error) {
    return (
      <Alert variant="error" title="No se pudo cargar el panel">
        {error}
        <div className="alert__actions">
          <Button variant="outline" size="sm" onClick={reload}>
            Reintentar
          </Button>
        </div>
      </Alert>
    );
  }

  if (!data) return null;

  return (
    <div className="admin-dashboard">
      <section className="admin-stats" aria-label="Resumen de la comunidad">
        <StatCard
          icon={<Trophy size={22} />}
          value={formatNumber(data.tournaments)}
          label="Torneos totales"
          hint="Creados en la plataforma"
        />
        <StatCard
          icon={<Users size={22} />}
          value={formatNumber(data.teams)}
          label="Equipos registrados"
          hint="Cuentas competitivas"
          tone="blue"
        />
        <StatCard
          icon={<Crown size={22} />}
          value={formatNumber(data.champions)}
          label="Campeones"
          hint="Títulos registrados"
          tone="gold"
        />
        <StatCard
          icon={<CalendarClock size={22} />}
          value={
            <span className="admin-stat-name">{latest?.name ?? 'Sin torneos'}</span>
          }
          label="Último torneo"
          hint={latest ? formatDateTime(latest.start_at) : 'Creá el primero'}
          tone="silver"
        />
      </section>

      <Panel className="admin-quick">
        <SectionHeader title="Acciones rápidas" icon={<ShieldCheck size={17} />} />
        <div className="admin-quick__grid">
          {quickActions.map((action) => (
            <button
              key={action.label}
              type="button"
              className="admin-quick__item"
              onClick={action.onClick}
            >
              <span className="admin-quick__icon">{action.icon}</span>
              <span>
                <strong>{action.label}</strong>
                <small>{action.hint}</small>
              </span>
              <ArrowUpRight size={16} className="admin-quick__arrow" />
            </button>
          ))}
        </div>
      </Panel>

      <div className="admin-grid admin-grid--2">
        <Panel>
          <SectionHeader
            title="Torneos recientes"
            icon={<Trophy size={17} />}
            action={
              <button type="button" className="text-link" onClick={() => go('torneos')}>
                Ver todos
              </button>
            }
          />
          {data.recentTournaments.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table admin-table--compact">
                <thead>
                  <tr>
                    <th>Torneo</th>
                    <th>Estado</th>
                    <th>Inicio</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.recentTournaments.map((tournament) => (
                    <tr key={tournament.id}>
                      <td>
                        <strong>{tournament.name}</strong>
                        <small className="table-sub">{tournament.format}</small>
                      </td>
                      <td>
                        <Badge variant={statusVariant(tournament.status)}>
                          {tournament.status === 'upcoming'
                            ? 'Próximo'
                            : tournament.status === 'ongoing'
                              ? 'En curso'
                              : 'Finalizado'}
                        </Badge>
                      </td>
                      <td>{formatDateTime(tournament.start_at)}</td>
                      <td>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Editar torneo"
                          aria-label={`Editar ${tournament.name}`}
                          onClick={() => go('torneos', { edit: tournament.id })}
                        >
                          <ArrowUpRight size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={<Trophy size={24} />}
              title="Todavía no hay torneos"
              description="Creá el primer torneo de la comunidad."
              action={
                <Button size="sm" onClick={() => go('torneos', { new: '1' })}>
                  Crear torneo
                </Button>
              }
            />
          )}
        </Panel>

        <Panel>
          <SectionHeader
            title="Actividad reciente"
            icon={<History size={17} />}
            action={
              <button type="button" className="text-link" onClick={() => go('historial')}>
                Ver historial
              </button>
            }
          />
          {data.logs.length > 0 ? (
            <div className="admin-activity">
              {data.logs.map((log) => (
                <div className="admin-activity__row" key={log.id}>
                  <span className="admin-activity__dot" />
                  <div>
                    <strong>
                      {log.description || ADMIN_ACTION_LABEL[log.action] || log.action}
                    </strong>
                    <span>
                      {log.admin?.captain_name || log.admin?.email || 'Sistema'} ·{' '}
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<History size={24} />}
              title="Sin actividad registrada"
              description="Las acciones del staff van a aparecer acá."
            />
          )}
        </Panel>
      </div>

      <AdminSection
        title="Gestión del Ranking"
        description="Modificá los puntos de un equipo. Cada movimiento queda auditado."
      >
        <Panel>
          <PointsForm teams={data.teamList} onAdjusted={reload} />
        </Panel>
      </AdminSection>
    </div>
  );
}

export function AdminPage() {
  const { profile, user, signOut } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const tabbarRef = useRef<HTMLDivElement>(null);

  const rawTab = searchParams.get('tab') as AdminTab | null;
  const tab: AdminTab = rawTab && VALID_TABS.has(rawTab) ? rawTab : 'panel';
  const current = useMemo(
    () => ADMIN_TABS.find((item) => item.id === tab) ?? ADMIN_TABS[0],
    [tab],
  );
  const editId = searchParams.get('edit');
  const initialCreate = searchParams.get('new') === '1';

  useEffect(() => {
    const tabbar = tabbarRef.current;
    const active = tabbar?.querySelector<HTMLElement>('.admin-tabbar__item.is-active');
    if (!tabbar || !active) return;
    tabbar.scrollTo({
      left: active.offsetLeft - tabbar.clientWidth / 2 + active.clientWidth / 2,
      behavior: 'smooth',
    });
  }, [tab]);

  function go(nextTab: AdminTab, extra: Record<string, string> = {}) {
    const next = new URLSearchParams();
    if (nextTab !== 'panel') next.set('tab', nextTab);
    Object.entries(extra).forEach(([key, value]) => next.set(key, value));
    setSearchParams(next, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function clearEntityParams() {
    const next = new URLSearchParams(searchParams);
    next.delete('edit');
    next.delete('new');
    setSearchParams(next, { replace: true });
  }

  async function handleSignOut() {
    try {
      await signOut();
      navigate('/', { replace: true });
    } catch (error) {
      console.error(error);
    }
  }

  const adminName =
    profile?.captain_name || user?.email?.split('@')[0] || 'Administrador';

  return (
    <div className="admin-shell">
      <div className="site-bg" aria-hidden />
      <aside className="admin-sidebar">
        <div className="admin-sidebar__brand">
          <BrandLogo size="md" />
          <span>Panel de control</span>
        </div>

        <nav className="admin-sidebar__nav" aria-label="Secciones del panel">
          {ADMIN_TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`admin-nav-item ${tab === id ? 'is-active' : ''}`}
              onClick={() => go(id)}
              aria-current={tab === id ? 'page' : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="admin-sidebar__foot">
          <Link to="/" className="admin-sidebar__link">
            <ExternalLink size={16} />
            Ver sitio público
          </Link>
          <button type="button" className="admin-sidebar__link" onClick={handleSignOut}>
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__brand">
            <BrandLogo size="sm" linked={false} />
          </div>
          <div className="admin-topbar__title">
            <span>Panel Administrativo</span>
            <strong>{current.label}</strong>
          </div>
          <div className="admin-topbar__actions">
            <ButtonLink
              to="/"
              variant="ghost"
              size="sm"
              icon={<ExternalLink size={15} />}
              className="admin-topbar__site"
            >
              Ver sitio
            </ButtonLink>
            <div className="admin-user">
              <span className="admin-user__avatar">{getInitials(adminName)}</span>
              <div className="admin-user__info">
                <strong>{adminName}</strong>
                <span>Administrador</span>
              </div>
            </div>
            <button
              type="button"
              className="icon-btn admin-topbar__logout"
              onClick={handleSignOut}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>

        <div
          className="admin-tabbar"
          role="tablist"
          aria-label="Secciones del panel"
          ref={tabbarRef}
        >
          {ADMIN_TABS.map(({ id, shortLabel, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`admin-tabbar__item ${tab === id ? 'is-active' : ''}`}
              onClick={() => go(id)}
            >
              <Icon size={16} />
              <span>{shortLabel}</span>
            </button>
          ))}
        </div>

        <main className="admin-content">
          {tab === 'panel' && (
            <>
              <div className="admin-page-head">
                <span className="eyebrow">
                  <ShieldCheck size={14} /> Comunidad Vipers
                </span>
                <h1>
                  Panel de control
                </h1>
                <p>
                  {current.description}{' '}
                  <button type="button" className="text-link" onClick={() => go('ayuda')}>
                    ¿Primera vez? Mirá la ayuda
                  </button>
                </p>
              </div>
              <Dashboard go={go} />
            </>
          )}

          {tab === 'torneos' && (
            <TournamentsTab
              initialEditId={editId}
              initialCreate={initialCreate}
              onParamsClear={clearEntityParams}
            />
          )}
          {tab === 'equipos' && <TeamsTab />}
          {tab === 'resultados' && <ResultsTab />}
          {tab === 'campeones' && <ChampionsTab />}
          {tab === 'historial' && <HistoryTab />}
          {tab === 'configuracion' && <SettingsTab />}
          {tab === 'ayuda' && <HelpTab go={(target) => go(target)} />}
        </main>
      </div>

      <MobileNav admin />
    </div>
  );
}
