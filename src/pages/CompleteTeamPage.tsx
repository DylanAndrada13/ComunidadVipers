import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Shield, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  Alert,
  BrandLogo,
  Button,
  Input,
  PageLoading,
  Panel,
  Textarea,
} from '../components/ui';

export function CompleteTeamPage() {
  const navigate = useNavigate();
  const { session, profile, team, loading, isConfigured, ensureTeam } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (loading) return <PageLoading label="Verificando cuenta..." />;
  if (!isConfigured) {
    return (
      <div className="page-container">
        <Alert variant="error" title="Base de datos no conectada">
          Conectá la base de datos para habilitar el registro de equipos.
        </Alert>
      </div>
    );
  }
  if (!session) {
    return <Navigate to="/ingresar?redirect=/completar-equipo" replace />;
  }
  if (team) {
    return <Navigate to={`/ranking/${team.slug}`} replace />;
  }
  if (profile?.role === 'admin') {
    return (
      <div className="page-container">
        <Panel className="simple-panel">
          <Shield size={30} />
          <h1>Cuenta administrativa</h1>
          <p>Las cuentas del staff no necesitan un equipo competitivo.</p>
          <Button onClick={() => navigate('/admin')}>Ir al panel administrativo</Button>
        </Panel>
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 3) {
      setError('El nombre del equipo debe tener al menos 3 caracteres.');
      return;
    }
    setSaving(true);
    try {
      const created = await ensureTeam(name.trim(), description.trim() || undefined);
      navigate(`/ranking/${created.slug}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el equipo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="complete-team-page">
      <div className="page-container complete-team-layout">
        <section className="complete-team-brand">
          <BrandLogo size="lg" linked={false} />
          <span className="eyebrow">Último paso</span>
          <h1>
            Completá tu equipo
          </h1>
          <p>
            Tu cuenta está lista. Solo falta registrar el equipo para poder inscribirte en los
            torneos y aparecer en el ranking.
          </p>
        </section>

        <Panel className="complete-team-card">
          <header>
            <span className="auth-card__icon">
              <Users size={25} />
            </span>
            <h2>Datos del equipo</h2>
            <p>Esta información será visible en el ranking público.</p>
          </header>
          <form className="form-stack" onSubmit={handleSubmit}>
            {error && <Alert variant="error">{error}</Alert>}
            <Input
              label="Nombre del equipo"
              icon={<Shield size={17} />}
              placeholder="Ej. Vipers Elite"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={40}
              required
            />
            <Textarea
              label="Descripción (opcional)"
              rows={3}
              maxLength={280}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Contá quién es tu equipo."
            />
            <Button
              type="submit"
              size="lg"
              block
              loading={saving}
              iconRight={<ArrowRight size={18} />}
            >
              Crear equipo
            </Button>
          </form>
        </Panel>
      </div>
    </div>
  );
}
