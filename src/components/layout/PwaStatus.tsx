import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useOnline } from '../../hooks/useOnline';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const standalone = () => window.matchMedia('(display-mode: standalone)').matches ||
  Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
const Installation = createContext<{ installed: boolean; install?: InstallEvent; accept: () => Promise<void> }>({
  installed: false, accept: async () => {},
});

export function PwaProvider({ children }: { children: ReactNode }) {
  const [appInstalled, setAppInstalled] = useState(false);
  const [appMode, setAppMode] = useState(standalone);
  const [install, setInstall] = useState<InstallEvent>();
  useEffect(() => {
    const mode = window.matchMedia('(display-mode: standalone)');
    const syncMode = () => setAppMode(standalone());
    const capture = (event: Event) => { event.preventDefault(); setInstall(event as InstallEvent); };
    const accept = () => { setAppInstalled(true); setInstall(undefined); };
    mode.addEventListener('change', syncMode);
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', accept);
    return () => {
      mode.removeEventListener('change', syncMode);
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('appinstalled', accept);
    };
  }, []);
  async function accept() {
    if (!install) return;
    try {
      await install.prompt();
      if ((await install.userChoice).outcome === 'accepted') setAppInstalled(true);
    } finally { setInstall(undefined); }
  }
  return <Installation.Provider value={{ installed: appMode || appInstalled, install, accept }}>{children}</Installation.Provider>;
}

export function PwaStatus() {
  const online = useOnline();
  const [update, setUpdate] = useState('');
  const { needRefresh: [refresh, setRefresh], updateServiceWorker } = useRegisterSW();
  return <>
    {!online && <div className="connection" role="status"><WifiOff size={15} /> Sin conexión · Algunos datos pueden estar desactualizados.</div>}
    {refresh && <div className="connection update" role="status">
      <RefreshCw size={15} /><span>{update || 'Hay una nueva versión de LaPicá.'}</span>
      <button type="button" onClick={() => { void updateServiceWorker(true).catch(() => setUpdate('No pudimos actualizar. Intenta nuevamente.')); }}>Actualizar</button>
      <button type="button" aria-label="Cerrar aviso de actualización" onClick={() => setRefresh(false)}><X size={15} /></button>
    </div>}
  </>;
}

export function PwaInstall({ compact = false }: { compact?: boolean }) {
  const { installed, install, accept } = useContext(Installation);
  const [showHelp, setShowHelp] = useState(false);
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (installed) return compact ? null : <p>Estás usando LaPicá en modo aplicación.</p>;
  return <>
    {(install || compact) && <button className={compact ? 'profile-menu-action' : 'button primary'} type="button"
      aria-expanded={compact && !install ? showHelp : undefined} onClick={() => {
        if (install) void accept().catch(() => setShowHelp(true));
        else setShowHelp(!showHelp);
      }}><Download size={17} /> Instalar LaPicá</button>}
    {(!install && (!compact || showHelp)) && <p className={compact ? 'profile-install-help' : undefined}>
      {ios ? 'En Safari, toca Compartir → Agregar a inicio → Agregar.' :
        'En el menú del navegador, elige «Instalar aplicación» o «Agregar a pantalla principal», si está disponible.'}
    </p>}
  </>;
}

export function PwaSettings() {
  return <div className="surface settings-box">
    <h2>LaPicá en tu pantalla</h2>
    <PwaInstall />
  </div>;
}
