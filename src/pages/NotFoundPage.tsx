import { ArrowLeft, Home, Trophy } from 'lucide-react';
import { ButtonLink, Panel } from '../components/ui';

export function NotFoundPage() {
  return (
    <div className="not-found-page">
      <div className="page-container">
        <Panel className="not-found-panel">
          <div className="not-found-panel__art" aria-hidden>
            <img src="/brand/hero-snake.png" alt="" />
          </div>
          <div className="not-found-panel__content">
            <span className="eyebrow">Error 404</span>
            <h1>
              Te saliste del mapa
            </h1>
            <p>
              La página que buscás no existe, cambió de dirección o fue eliminada. Volvé al inicio
              para seguir explorando la comunidad.
            </p>
            <div className="hero-actions">
              <ButtonLink to="/" icon={<Home size={17} />}>
                Volver al inicio
              </ButtonLink>
              <ButtonLink to="/torneos" variant="outline" icon={<Trophy size={17} />}>
                Ver torneos
              </ButtonLink>
              <ButtonLink to="/ranking" variant="ghost" icon={<ArrowLeft size={16} />}>
                Ir al ranking
              </ButtonLink>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
