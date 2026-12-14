import { Suspense, useEffect, useRef } from 'react';
import { Compass, Heart, House, Plus, Tag, UserRound } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { appName } from '../../repositories';
import { useRepository } from '../../app/context';
import { LocationPicker } from './LocationPicker';
import { PwaProvider, PwaStatus } from './PwaStatus';
import { MobileProfile } from './MobileProfile';
import { Empty, Skeleton, Toast } from '../ui/Feedback';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { ThemeToggle } from './Appearance';
import { syncTheme } from '../../stores/theme';

const links = [
  ['/', 'Inicio', House], ['/explorar', 'Explorar', Compass], ['/aportar', 'Aportar', Plus],
  ['/guardados', 'Guardados', Heart],
] as const;

export function Logo() {
  return <Link to="/" className="logo" aria-label={`${appName}, inicio`}>
    <img src="/icons/mark.svg" alt="" width="40" height="40" /><span>La<span>Picá</span><i>.</i></span>
  </Link>;
}

export function Layout() {
  const { pathname, key } = useLocation();
  const main = useRef<HTMLElement>(null);
  const repository = useRepository();
  const isExplore = pathname === '/explorar';
  useEffect(syncTheme, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
    const names: Record<string, string> = {
      '/explorar': 'Explorar el mapa', '/guardados': 'Guardados', '/aportar': 'Envía una solicitud',
      '/perfil': 'Perfil', '/promociones': 'Promociones', '/planes': 'Planes para negocios', '/login': 'Iniciar sesión',
    };
    if (!pathname.startsWith('/local/')) document.title = names[pathname] ? `${names[pathname]} · LaPicá` : 'LaPicá — El hambre tiene mapa';
  }, [pathname]);
  return <PwaProvider><div className={`app-shell ${isExplore ? 'discovery-shell' : ''}`}>
    <a className="skip-link" href="#contenido">Ir al contenido</a>
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-location"><Logo /><span className="topbar-divider" /><LocationPicker /></div>
        <nav className="desktop-nav" aria-label="Navegación principal">
          {links.map(([path, label, Icon]) => <NavLink key={path} to={path} end={path === '/'}>
            <Icon size={17} />{label}
          </NavLink>)}
          <NavLink to="/promociones"><Tag size={16} /> Promos</NavLink>
        </nav>
        <div className="topbar-end">
          {repository.mode === 'demo' && <span className="demo-badge">DEMO</span>}
          <ThemeToggle />
          <NavLink to="/perfil" className="profile-link icon-button" aria-label="Perfil"><UserRound size={19} /></NavLink>
          <MobileProfile key={key} />
        </div>
      </div>
    </header>
    <PwaStatus />
    <main id="contenido" ref={main} tabIndex={-1}>
      <ErrorBoundary key={pathname} fallback={<div className="page-shell">
        <Empty error title="No pudimos abrir esta página" text="Revisa tu conexión o vuelve a cargar LaPicá." />
        <button type="button" className="button secondary" onClick={() => location.reload()}>Volver a cargar</button>
      </div>}>
        <Suspense fallback={<Skeleton />}><Outlet /></Suspense>
      </ErrorBoundary>
    </main>
    <nav className="mobile-nav" aria-label="Navegación móvil">{links.map(([path, label, Icon]) =>
      <NavLink key={path} to={path} end={path === '/'}><Icon size={21} /><span>{label}</span></NavLink>)}
    </nav>
    <Toast />
  </div></PwaProvider>;
}
