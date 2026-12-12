import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import {
  canPromptInstall,
  isIosSafari,
  isStandalone,
  onInstallChange,
  promptInstall,
} from '../lib/pwa';

/** Botón "Instalar la app" del footer. Solo aparece donde se puede instalar. */
export function InstallApp() {
  const [available, setAvailable] = useState(canPromptInstall);
  const [installed, setInstalled] = useState(isStandalone);
  const [iosHelp, setIosHelp] = useState(false);
  const ios = isIosSafari();

  useEffect(
    () =>
      onInstallChange(() => {
        setAvailable(canPromptInstall());
        setInstalled(isStandalone());
      }),
    [],
  );

  if (installed || (!available && !ios)) return null;

  return (
    <div className="install-app">
      <div className="install-app__text">
        <strong>Tené Vipers en tu celular</strong>
        <span>Instalala como app para entrar más rápido al ranking y a los torneos.</span>
      </div>
      {ios ? (
        <button
          type="button"
          className="install-app__button"
          onClick={() => setIosHelp((open) => !open)}
          aria-expanded={iosHelp}
        >
          <Download size={17} aria-hidden />
          Instalar la app
        </button>
      ) : (
        <button
          type="button"
          className="install-app__button"
          onClick={async () => {
            const accepted = await promptInstall();
            if (accepted) setInstalled(true);
          }}
        >
          <Download size={17} aria-hidden />
          Instalar la app
        </button>
      )}
      {ios && iosHelp && (
        <p className="install-app__ios" role="status">
          Tocá <Share size={15} aria-label="Compartir" /> <b>Compartir</b> en la barra de Safari y después{' '}
          <b>Agregar a inicio</b>.
          <button
            type="button"
            className="install-app__close"
            onClick={() => setIosHelp(false)}
            aria-label="Cerrar instrucciones"
          >
            <X size={15} />
          </button>
        </p>
      )}
    </div>
  );
}
