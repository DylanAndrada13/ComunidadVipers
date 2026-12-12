import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Home,
  Instagram,
  LogOut,
  Menu,
  MessageCircle,
  Music2,
  Shield,
  Swords,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn, getInitials } from '../lib/format';
import { BrandLogo, ButtonLink, TeamLogo } from './ui';
import { Garland, SeasonGreeting, SnowToggle, Snowfall } from './Seasonal';
import { InstallApp } from './InstallApp';

const NAV_ITEMS = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/ranking', label: 'Ranking', icon: Trophy },
  { to: '/torneos', label: 'Torneos', icon: Swords },
  { to: '/comunidad', label: 'Comunidad', icon: Users },
];

function navClass({ isActive }: { isActive: boolean }) {
  return cn('main-nav__link', isActive && 'is-active');
}

function isActivePath(pathname: string, to: string, end?: boolean) {
  if (to === '/') return pathname === '/';
  return end ? pathname === to : pathname.startsWith(to);
}

function UserMenu() {
  const { profile, team, user, isAdmin, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const displayName =
    profile?.captain_name || team?.name || user?.email?.split('@')[0] || 'Mi cuenta';

  async function handleSignOut() {
    try {
      await signOut();
      setOpen(false);
      navigate('/');
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className={cn('user-menu__trigger', open && 'is-open')}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {team ? (
          <TeamLogo team={team} size="xs" />
        ) : (
          <span className="user-menu__avatar">{getInitials(displayName) || <User size={15} />}</span>
        )}
        <span className="user-menu__name">{displayName}</span>
        {isAdmin && <span className="user-menu__role">ADMIN</span>}
        <ChevronDown size={15} className={cn('user-menu__chevron', open && 'is-open')} />
      </button>
      {open && (
        <div className="user-menu__dropdown" role="menu">
          <div className="user-menu__head">
            <strong>{displayName}</strong>
            <span>{user?.email}</span>
          </div>
          {team && (
            <Link to={`/ranking/${team.slug}`} className="user-menu__item" role="menuitem">
              <Trophy size={16} />
              Mi equipo
            </Link>
          )}
          {!team && profile?.role === 'team' && (
            <Link to="/completar-equipo" className="user-menu__item" role="menuitem">
              <Shield size={16} />
              Completar equipo
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin" className="user-menu__item" role="menuitem">
              <Shield size={16} />
              Panel administrativo
            </Link>
          )}
          <button
            type="button"
            className="user-menu__item user-menu__item--danger"
            onClick={handleSignOut}
            role="menuitem"
          >
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}

function Header() {
  const { session, loading, isAdmin, isConfigured } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <div className="site-header__brand">
          <BrandLogo size="md" />
          {!loading && !isConfigured && (
            <span className="demo-pill" title="Datos de demostración: la base de datos no está conectada">
              DEMO
            </span>
          )}
        </div>

        <nav className="main-nav" aria-label="Navegación principal">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={navClass}>
              <Icon size={18} aria-hidden />
              <span>{label}</span>
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink to="/admin" className={navClass}>
              <Shield size={18} aria-hidden />
              <span>Admin</span>
            </NavLink>
          )}
        </nav>

        <div className="site-header__actions">
          <SnowToggle />
          {loading ? (
            <span className="header-loading" aria-label="Cargando sesión" />
          ) : session ? (
            <UserMenu />
          ) : (
            <ButtonLink
              to="/ingresar"
              variant="outline"
              size="sm"
              icon={<User size={16} />}
              className="header-login"
            >
              Ingresar
            </ButtonLink>
          )}
          <button
            type="button"
            className="mobile-toggle"
            aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((value) => !value)}
          >
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      <Garland />

      {mobileOpen && (
        <div className="mobile-menu">
          <nav className="mobile-menu__nav" aria-label="Menú móvil">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn('mobile-menu__link', isActive && 'is-active')
                }
              >
                <Icon size={19} />
                {label}
              </NavLink>
            ))}
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  cn('mobile-menu__link', isActive && 'is-active')
                }
              >
                <Shield size={19} />
                Panel Admin
              </NavLink>
            )}
          </nav>
          {!session ? (
            <div className="mobile-menu__actions">
              <ButtonLink to="/ingresar" icon={<User size={17} />} block>
                Ingresar
              </ButtonLink>
              <ButtonLink
                to="/ingresar?modo=registro"
                variant="outline"
                icon={<Users size={17} />}
                block
              >
                Registrar equipo
              </ButtonLink>
            </div>
          ) : (
            <div className="mobile-menu__actions">
              <UserMenu />
            </div>
          )}
        </div>
      )}
    </header>
  );
}

export function MobileNav({ admin = false }: { admin?: boolean } = {}) {
  const { isAdmin } = useAuth();
  const location = useLocation();

  if (location.pathname === '/ingresar' || location.pathname === '/completar-equipo') {
    return null;
  }

  const items = admin
    ? [
        { to: '/', label: 'Inicio', icon: Home, end: true },
        { to: '/ranking', label: 'Ranking', icon: Trophy },
        { to: '/torneos', label: 'Torneos', icon: Swords },
        { to: '/admin', label: 'Admin', icon: Shield },
      ]
    : isAdmin
      ? [...NAV_ITEMS, { to: '/admin', label: 'Admin', icon: Shield }]
      : NAV_ITEMS;

  return (
    <nav className="mobile-nav" aria-label="Navegación inferior">
      {items.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className={cn('mobile-nav__item', isActivePath(location.pathname, to) && 'is-active')}
        >
          <Icon size={21} aria-hidden />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

function Footer() {
  const { loading, isConfigured } = useAuth();
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <BrandLogo size="sm" />
          <div>
            <strong>Comunidad Vipers</strong>
            <span>Torneos, ranking y comunidad competitiva. © {new Date().getFullYear()}</span>
          </div>
        </div>
        <div className="site-footer__social">
          <span>Seguinos en nuestras redes</span>
          <Link to="/comunidad" aria-label="Instagram de Comunidad Vipers">
            <Instagram size={18} />
          </Link>
          <Link to="/comunidad" aria-label="TikTok de Comunidad Vipers">
            <Music2 size={18} />
          </Link>
          <Link to="/comunidad" aria-label="Comunidad de WhatsApp">
            <MessageCircle size={18} />
          </Link>
        </div>
      </div>
      <InstallApp />
      <SeasonGreeting />
      {!loading && !isConfigured && (
        <div className="site-footer__demo">
          Modo demostración activo · Conectá la base de datos (DATABASE_URL) para usar datos reales.
        </div>
      )}
    </footer>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export function Layout() {
  return (
    <div className="app-shell">
      <div className="site-bg" aria-hidden />
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <ScrollToTop />
      <Snowfall />
      <Header />
      <main id="contenido" className="site-main">
        <Outlet />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
