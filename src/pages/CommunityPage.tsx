import {
  ArrowRight,
  Instagram,
  MessageCircle,
  Music2,
  RefreshCw,
  Rocket,
  Share2,
  Trophy,
  Users,
} from 'lucide-react';
import { useAsync } from '../hooks/useAsync';
import { getCommunitySettings } from '../lib/api';
import { safeExternalUrl } from '../lib/format';
import {
  Alert,
  Button,
  ButtonLink,
  PageHero,
  PageLoading,
  Panel,
  SectionHeader,
} from '../components/ui';

export function CommunityPage() {
  const { data, loading, error, reload } = useAsync(getCommunitySettings, []);

  if (loading && !data) return <PageLoading label="Cargando comunidad..." />;

  if (error) {
    return (
      <div className="page-container">
        <Alert variant="error" title="No se pudo cargar la comunidad">
          {error}
          <div className="alert__actions">
            <Button variant="outline" size="sm" icon={<RefreshCw size={15} />} onClick={reload}>
              Reintentar
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  if (!data) return null;

  const whatsapp = safeExternalUrl(data.whatsapp_url);
  const instagram = safeExternalUrl(data.instagram_url);
  const tiktok = safeExternalUrl(data.tiktok_url);

  return (
    <div className="community-page">
      <div className="page-container">
        <PageHero
          eyebrow="Quiénes somos"
          title="Comunidad"
          description={
            data.description ||
            'Una comunidad nacida del juego, unida por la pasión y con el objetivo de crecer juntos en el mundo de los esports.'
          }
        />

        <div className="community-grid">
          <Panel className="community-card community-card--about">
            <SectionHeader title="¿Quiénes somos?" icon={<Users size={17} />} />
            <p className="prose">
              {data.about_text ||
                'Somos Comunidad Vipers, un espacio dedicado a los equipos competitivos, los torneos y la pasión por el gaming. Acá encontrás un lugar para competir, hacer amigos y ser parte de algo grande.'}
            </p>
            <div className="community-card__watermark" aria-hidden>
              <Users size={120} />
            </div>
          </Panel>

          <Panel className="community-card community-card--join">
            <SectionHeader title="¿Cómo entrar?" icon={<Rocket size={17} />} />
            <p className="prose">
              Es muy fácil. Solo tenés que unirte a nuestro grupo de WhatsApp, donde vas a recibir
              todas las novedades, torneos y anuncios de la comunidad.
            </p>
            <div className="community-card__actions">
              {whatsapp ? (
                <ButtonLink
                  href={whatsapp}
                  external
                  icon={<MessageCircle size={18} />}
                  iconRight={<ArrowRight size={16} />}
                >
                  Unirme al grupo
                </ButtonLink>
              ) : (
                <Button variant="outline" disabled icon={<MessageCircle size={18} />}>
                  Enlace próximamente
                </Button>
              )}
              {!whatsapp && (
                <span className="community-hint">
                  El staff todavía no configuró el enlace de WhatsApp.
                </span>
              )}
            </div>
            <div className="community-card__watermark community-card__watermark--whatsapp" aria-hidden>
              <MessageCircle size={120} />
            </div>
          </Panel>

          <Panel className="community-card community-card--social">
            <SectionHeader title="Nuestras redes" icon={<Share2 size={17} />} />
            <p className="prose">Seguinos en nuestras redes y no te pierdas nada.</p>
            <div className="social-links">
              {instagram ? (
                <a
                  className="social-link social-link--instagram"
                  href={instagram}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  <Instagram size={22} />
                  <span>Instagram</span>
                  <ArrowRight size={16} />
                </a>
              ) : (
                <span className="social-link social-link--disabled">
                  <Instagram size={22} />
                  <span>Instagram</span>
                  <small>Próximamente</small>
                </span>
              )}
              {tiktok ? (
                <a
                  className="social-link social-link--tiktok"
                  href={tiktok}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  <Music2 size={22} />
                  <span>TikTok</span>
                  <ArrowRight size={16} />
                </a>
              ) : (
                <span className="social-link social-link--disabled">
                  <Music2 size={22} />
                  <span>TikTok</span>
                  <small>Próximamente</small>
                </span>
              )}
            </div>
          </Panel>

          <Panel className="community-card community-card--cta">
            <div className="community-card__trophy" aria-hidden>
              <img src="/brand/trophy.png" alt="" />
            </div>
            <div>
              <span className="eyebrow">
                <Trophy size={13} aria-hidden />
                Comunidad Vipers
              </span>
              <h2>Juntos hacemos crecer la comunidad</h2>
              <p>¡Sumate a Vipers y competí con los mejores equipos!</p>
            </div>
            <ButtonLink to="/torneos" variant="outline" size="sm">
              Ver torneos
            </ButtonLink>
          </Panel>
        </div>

        {data.contact_email && (
          <p className="page-note">
            Contacto de la comunidad: <a href={`mailto:${data.contact_email}`}>{data.contact_email}</a>
          </p>
        )}
      </div>
    </div>
  );
}
