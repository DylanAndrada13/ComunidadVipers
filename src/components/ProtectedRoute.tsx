import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ShieldX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Alert, ButtonLink, EmptyState, PageLoading, Panel } from './ui';

export function AccessDenied() {
  return (
    <div className="page-container">
      <Panel className="access-panel">
        <EmptyState
          icon={<ShieldX size={30} />}
          title="Acceso restringido"
          description="Esta sección es exclusiva para administradores de Comunidad Vipers. Tu cuenta no tiene permisos suficientes."
          action={
            <ButtonLink to="/" variant="outline" size="sm" icon={<ArrowLeft size={15} />}>
              Volver al inicio
            </ButtonLink>
          }
        />
      </Panel>
    </div>
  );
}

export function ProtectedRoute({
  adminOnly = false,
  children,
}: {
  adminOnly?: boolean;
  children: ReactNode;
}) {
  const { session, loading, isAdmin, isConfigured } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoading label="Verificando permisos..." />;

  if (!isConfigured) {
    return (
      <div className="page-container">
        <Alert variant="warning" title="Base de datos no conectada">
          El panel administrativo necesita la base de datos. Cargá <code>DATABASE_URL</code> y{' '}
          <code>AUTH_SECRET</code> y ejecutá <code>npm run db:setup</code> antes de ingresar.
        </Alert>
      </div>
    );
  }


  if (!session) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/ingresar?redirect=${redirect}`} replace />;
  }

  if (adminOnly && !isAdmin) {
    return <AccessDenied />;
  }

  return <>{children}</>;
}
