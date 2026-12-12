import { useEffect, useState } from 'react';
import {
  AtSign,
  Globe,
  Instagram,
  MessageCircle,
  Music2,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { getCommunitySettings } from '../../lib/api';
import { updateCommunitySettings } from '../../lib/admin';
import { safeExternalUrl } from '../../lib/format';
import type { CommunitySettings } from '../../types';
import {
  Alert,
  Button,
  Input,
  PageLoading,
  Panel,
  SectionHeader,
  Textarea,
} from '../../components/ui';
import { AdminSection } from './shared';

interface SettingsForm {
  community_name: string;
  tagline: string;
  description: string;
  about_text: string;
  whatsapp_url: string;
  instagram_url: string;
  tiktok_url: string;
  contact_email: string;
}

const EMPTY_FORM: SettingsForm = {
  community_name: 'Comunidad Vipers',
  tagline: '',
  description: '',
  about_text: '',
  whatsapp_url: '',
  instagram_url: '',
  tiktok_url: '',
  contact_email: '',
};

function isValidUrl(value: string) {
  return /^https?:\/\/.+/i.test(value.trim());
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function SettingsTab() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync<CommunitySettings>(
    getCommunitySettings,
    [],
  );
  const [form, setForm] = useState<SettingsForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setForm({
      community_name: data.community_name ?? '',
      tagline: data.tagline ?? '',
      description: data.description ?? '',
      about_text: data.about_text ?? '',
      whatsapp_url: data.whatsapp_url ?? '',
      instagram_url: data.instagram_url ?? '',
      tiktok_url: data.tiktok_url ?? '',
      contact_email: data.contact_email ?? '',
    });
  }, [data]);

  function updateField<K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setSuccess(null);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSuccess(null);

    if (!user) {
      setFormError('Tenés que iniciar sesión como administrador.');
      return;
    }
    if (form.community_name.trim().length < 3) {
      setFormError('El nombre de la comunidad debe tener al menos 3 caracteres.');
      return;
    }
    if (form.tagline.length > 120) {
      setFormError('El eslogan no puede superar los 120 caracteres.');
      return;
    }
    if (form.description.length > 400) {
      setFormError('La descripción no puede superar los 400 caracteres.');
      return;
    }
    if (form.about_text.length > 2400) {
      setFormError('La sección “Quiénes somos” no puede superar los 2400 caracteres.');
      return;
    }
    for (const [label, value] of [
      ['WhatsApp', form.whatsapp_url],
      ['Instagram', form.instagram_url],
      ['TikTok', form.tiktok_url],
    ]) {
      if (value.trim() && !isValidUrl(value)) {
        setFormError(`El enlace de ${label} debe comenzar con http:// o https://.`);
        return;
      }
    }
    if (form.contact_email.trim() && !isValidEmail(form.contact_email)) {
      setFormError('Ingresá un correo de contacto válido.');
      return;
    }

    setSaving(true);
    try {
      await updateCommunitySettings(
        {
          community_name: form.community_name.trim(),
          tagline: form.tagline.trim(),
          description: form.description.trim(),
          about_text: form.about_text.trim(),
          whatsapp_url: form.whatsapp_url.trim() || null,
          instagram_url: form.instagram_url.trim() || null,
          tiktok_url: form.tiktok_url.trim() || null,
          contact_email: form.contact_email.trim() || null,
        },
        user.id,
      );
      setSuccess('Configuración guardada. La página de Comunidad ya muestra los cambios.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar la configuración.');
    } finally {
      setSaving(false);
    }
  }

  if (loading && !data) return <PageLoading label="Cargando configuración..." />;

  const previewWhatsapp = safeExternalUrl(form.whatsapp_url);
  const previewInstagram = safeExternalUrl(form.instagram_url);
  const previewTiktok = safeExternalUrl(form.tiktok_url);

  return (
    <div className="admin-tab">
      {error && (
        <Alert variant="error" title="No se pudo cargar la configuración">
          {error}
          <div className="alert__actions">
            <Button variant="outline" size="sm" icon={<RefreshCw size={15} />} onClick={reload}>
              Reintentar
            </Button>
          </div>
        </Alert>
      )}

      <AdminSection
        title="Configuración de la comunidad"
        description="Editá los textos y enlaces que se muestran en la página pública de Comunidad."
      >
        <div className="settings-grid">
          <Panel>
            <form className="settings-form" onSubmit={handleSave}>
              {formError && <Alert variant="error">{formError}</Alert>}
              {success && <Alert variant="success">{success}</Alert>}

              <div className="settings-block">
                <SectionHeader title="Identidad" icon={<Sparkles size={17} />} />
                <div className="form-grid form-grid--2">
                  <Input
                    label="Nombre de la comunidad"
                    value={form.community_name}
                    onChange={(event) => updateField('community_name', event.target.value)}
                    maxLength={80}
                    required
                  />
                  <Input
                    label="Eslogan"
                    value={form.tagline}
                    onChange={(event) => updateField('tagline', event.target.value)}
                    placeholder="Competí, mejorá y formá parte"
                    maxLength={120}
                  />
                </div>
                <Textarea
                  label="Descripción corta"
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                  rows={3}
                  maxLength={400}
                  hint="Se muestra debajo del título principal de la página Comunidad."
                />
                <Textarea
                  label="¿Quiénes somos?"
                  value={form.about_text}
                  onChange={(event) => updateField('about_text', event.target.value)}
                  rows={6}
                  maxLength={2400}
                  hint="Texto principal de la tarjeta de presentación."
                />
              </div>

              <div className="settings-block">
                <SectionHeader title="Enlaces y contacto" icon={<Globe size={17} />} />
                <div className="form-grid form-grid--2">
                  <Input
                    label="WhatsApp"
                    icon={<MessageCircle size={16} />}
                    value={form.whatsapp_url}
                    onChange={(event) => updateField('whatsapp_url', event.target.value)}
                    placeholder="https://chat.whatsapp.com/..."
                    type="url"
                  />
                  <Input
                    label="Instagram"
                    icon={<Instagram size={16} />}
                    value={form.instagram_url}
                    onChange={(event) => updateField('instagram_url', event.target.value)}
                    placeholder="https://instagram.com/..."
                    type="url"
                  />
                  <Input
                    label="TikTok"
                    icon={<Music2 size={16} />}
                    value={form.tiktok_url}
                    onChange={(event) => updateField('tiktok_url', event.target.value)}
                    placeholder="https://tiktok.com/@..."
                    type="url"
                  />
                  <Input
                    label="Correo de contacto"
                    icon={<AtSign size={16} />}
                    value={form.contact_email}
                    onChange={(event) => updateField('contact_email', event.target.value)}
                    placeholder="contacto@comunidadvipers.com"
                    type="email"
                  />
                </div>
                <p className="settings-hint">
                  <ShieldCheck size={14} /> Los enlaces vacíos se ocultan automáticamente en la
                  página pública.
                </p>
              </div>

              <div className="settings-actions">
                <Button type="submit" loading={saving} icon={<Save size={16} />}>
                  Guardar configuración
                </Button>
              </div>
            </form>
          </Panel>

          <aside className="settings-preview">
            <Panel className="settings-preview__card">
              <span className="eyebrow">
                <Users size={13} /> Vista previa
              </span>
              <h3>{form.community_name || 'Comunidad Vipers'}</h3>
              <p className="settings-preview__tagline">
                {form.tagline || 'Competí, mejorá y formá parte'}
              </p>
              <p>
                {form.description ||
                  'Una comunidad competitiva, unida por la pasión del juego y el espíritu de equipo.'}
              </p>
              <div className="settings-preview__links">
                {previewWhatsapp && (
                  <span>
                    <MessageCircle size={14} /> WhatsApp configurado
                  </span>
                )}
                {previewInstagram && (
                  <span>
                    <Instagram size={14} /> Instagram configurado
                  </span>
                )}
                {previewTiktok && (
                  <span>
                    <Music2 size={14} /> TikTok configurado
                  </span>
                )}
                {!previewWhatsapp && !previewInstagram && !previewTiktok && (
                  <span className="muted">Todavía no hay redes configuradas.</span>
                )}
              </div>
            </Panel>
            <Panel className="settings-preview__note">
              <Settings2 size={20} />
              <div>
                <strong>Publicación inmediata</strong>
                <p>
                  Los cambios se guardan en la base de datos y quedan visibles al instante. El historial
                  de auditoría registra quién los realizó.
                </p>
              </div>
            </Panel>
          </aside>
        </div>
      </AdminSection>
    </div>
  );
}
