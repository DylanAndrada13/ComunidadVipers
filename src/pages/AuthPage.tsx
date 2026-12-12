import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MessageSquare,
  Shield,
  User,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isTeamNameTaken } from '../lib/api';
import {
  Alert,
  BrandLogo,
  Button,
  Input,
  PageLoading,
  Textarea,
} from '../components/ui';

type AuthMode = 'login' | 'register';

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { session, loading, isConfigured, signIn, signUp } = useAuth();
  const requestedMode = searchParams.get('modo') === 'registro' ? 'register' : 'login';
  const [mode, setMode] = useState<AuthMode>(requestedMode);
  const [pageNotice, setPageNotice] = useState<string | null>(null);

  const redirectParam = searchParams.get('redirect');
  const redirectTo =
    redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? redirectParam
      : '/';

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const [captainName, setCaptainName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [description, setDescription] = useState('');
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registerLoading, setRegisterLoading] = useState(false);

  useEffect(() => {
    setMode(requestedMode);
  }, [requestedMode]);

  if (loading) return <PageLoading label="Verificando sesión..." />;
  if (session) return <Navigate to={redirectTo} replace />;

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault();
    setLoginError(null);
    if (!isValidEmail(loginEmail)) {
      setLoginError('Ingresá un correo electrónico válido.');
      return;
    }
    if (loginPassword.length < 8) {
      setLoginError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    setLoginLoading(true);
    try {
      await signIn(loginEmail, loginPassword);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'No se pudo iniciar sesión.');
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault();
    setRegisterError(null);
    setPageNotice(null);

    if (captainName.trim().length < 2) {
      setRegisterError('Ingresá el nombre del capitán.');
      return;
    }
    if (!isValidEmail(registerEmail)) {
      setRegisterError('Ingresá un correo electrónico válido.');
      return;
    }
    if (registerPassword.length < 8) {
      setRegisterError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (teamName.trim().length < 3) {
      setRegisterError('El nombre del equipo debe tener al menos 3 caracteres.');
      return;
    }
    if (description.length > 280) {
      setRegisterError('La descripción no puede superar los 280 caracteres.');
      return;
    }

    setRegisterLoading(true);
    try {
      if (isConfigured) {
        const taken = await isTeamNameTaken(teamName);
        if (taken) {
          setRegisterError('Ya existe un equipo con ese nombre. Elegí otro.');
          setRegisterLoading(false);
          return;
        }
      }
      const result = await signUp({
        email: registerEmail,
        password: registerPassword,
        captainName,
        teamName,
        description,
      });
      if (result.needsConfirmation) {
        setPageNotice(
          'Cuenta creada. Revisá tu correo electrónico para confirmarla y después iniciá sesión.',
        );
        setMode('login');
      } else {
        navigate('/', { replace: true });
      }
    } catch (error) {
      setRegisterError(error instanceof Error ? error.message : 'No se pudo crear la cuenta.');
    } finally {
      setRegisterLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="page-container auth-layout">
        <section className="auth-brand">
          <div className="auth-brand__art" aria-hidden>
            <img src="/brand/hero-snake.png" alt="" />
          </div>
          <BrandLogo size="lg" />
          <span className="eyebrow">Tu equipo, tu temporada</span>
          <h1>Entrá a la arena</h1>
          <p className="auth-brand__tagline">Competí, mejorá y formá parte</p>
          <p className="auth-brand__description">
            Una comunidad competitiva, unida por la pasión del juego y el espíritu de equipo.
          </p>
          <div className="auth-brand__features">
            <span>
              <Shield size={16} /> Torneos oficiales
            </span>
            <span>
              <Users size={16} /> Ranking competitivo
            </span>
            <span>
              <User size={16} /> Comunidad activa
            </span>
          </div>
        </section>

        <section className="auth-forms">
          {!loading && !isConfigured && (
            <Alert variant="warning" title="Modo demostración" className="auth-notice">
              El ingreso y el registro se habilitan cuando la base de datos está conectada
              (<code>DATABASE_URL</code> en las variables de entorno).
            </Alert>
          )}
          {pageNotice && (
            <Alert variant="success" className="auth-notice">
              {pageNotice}
            </Alert>
          )}

          <div className="auth-tabs" role="tablist" aria-label="Acceso">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'is-active' : undefined}
              onClick={() => setMode('login')}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={mode === 'register' ? 'is-active' : undefined}
              onClick={() => setMode('register')}
            >
              Registrar team
            </button>
          </div>

          <div className="auth-cards">
            <article className={`auth-card ${mode !== 'login' ? 'auth-card--mobile-hidden' : ''}`}>
              <header className="auth-card__head">
                <span className="auth-card__icon">
                  <User size={26} />
                </span>
                <h2>
                  Iniciar sesión
                </h2>
                <p>Accedé a tu cuenta de equipo</p>
              </header>

              <form className="form-stack" onSubmit={handleLogin} noValidate>
                {loginError && <Alert variant="error">{loginError}</Alert>}
                <Input
                  label="Correo electrónico"
                  type="email"
                  icon={<Mail size={17} />}
                  placeholder="Correo electrónico"
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(event) => setLoginEmail(event.target.value)}
                  required
                />
                <Input
                  label="Contraseña"
                  type={showLoginPassword ? 'text' : 'password'}
                  icon={<Lock size={17} />}
                  placeholder="Contraseña"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(event) => setLoginPassword(event.target.value)}
                  trailing={
                    <button
                      type="button"
                      className="field__toggle"
                      onClick={() => setShowLoginPassword((value) => !value)}
                      aria-label={showLoginPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showLoginPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  }
                  required
                />
                <Button
                  type="submit"
                  size="lg"
                  block
                  loading={loginLoading}
                  disabled={!isConfigured}
                  iconRight={<ArrowRight size={18} />}
                >
                  Ingresar
                </Button>
              </form>

              <div className="auth-card__divider">
                <span>o</span>
              </div>
              <p className="auth-card__switch">
                ¿No tenés un equipo?{' '}
                <button type="button" onClick={() => setMode('register')}>
                  Registrate
                </button>
              </p>
            </article>

            <article className={`auth-card ${mode !== 'register' ? 'auth-card--mobile-hidden' : ''}`}>
              <header className="auth-card__head">
                <span className="auth-card__icon">
                  <Users size={26} />
                </span>
                <h2>
                  Registrar equipo
                </h2>
                <p>Creá tu equipo y sumate a la comunidad</p>
              </header>

              <form className="form-stack" onSubmit={handleRegister} noValidate>
                {registerError && <Alert variant="error">{registerError}</Alert>}
                <Input
                  label="Nombre del capitán"
                  icon={<User size={17} />}
                  placeholder="Cómo te llamamos"
                  autoComplete="name"
                  value={captainName}
                  onChange={(event) => setCaptainName(event.target.value)}
                  required
                />
                <Input
                  label="Correo electrónico"
                  type="email"
                  icon={<Mail size={17} />}
                  placeholder="tu@correo.com"
                  autoComplete="email"
                  value={registerEmail}
                  onChange={(event) => setRegisterEmail(event.target.value)}
                  required
                />
                <Input
                  label="Contraseña"
                  type={showRegisterPassword ? 'text' : 'password'}
                  icon={<Lock size={17} />}
                  placeholder="Contraseña (mínimo 8 caracteres)"
                  autoComplete="new-password"
                  value={registerPassword}
                  onChange={(event) => setRegisterPassword(event.target.value)}
                  trailing={
                    <button
                      type="button"
                      className="field__toggle"
                      onClick={() => setShowRegisterPassword((value) => !value)}
                      aria-label={
                        showRegisterPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                      }
                    >
                      {showRegisterPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  }
                  required
                />
                <Input
                  label="Nombre del equipo"
                  icon={<Shield size={17} />}
                  placeholder="Ej: Vipers Elite"
                  value={teamName}
                  onChange={(event) => setTeamName(event.target.value)}
                  maxLength={40}
                  required
                />
                <Textarea
                  label="Descripción del Equipo (opcional)"
                  placeholder="Descripción del Equipo (opcional)"
                  rows={2}
                  maxLength={280}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
                <Button
                  type="submit"
                  size="lg"
                  block
                  loading={registerLoading}
                  disabled={!isConfigured}
                  icon={<Users size={17} />}
                >
                  Registrar equipo
                </Button>
              </form>

              <div className="auth-card__divider">
                <span>o</span>
              </div>
              <p className="auth-card__switch">
                ¿Ya tenés cuenta?{' '}
                <button type="button" onClick={() => setMode('login')}>
                  Iniciá sesión
                </button>
              </p>
            </article>
          </div>

          <p className="auth-footnote">
            <MessageSquare size={14} />
            Tu cuenta queda asociada a un único equipo. Podés actualizar su identidad desde el
            perfil.
          </p>
        </section>
      </div>
    </div>
  );
}
