import { ChevronRight, LogIn, Settings, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useProfile } from '../../app/context';
import { PwaInstall } from './PwaStatus';
import { ProfileActions } from './ProfileActions';

const roleLabels = { usuario: 'Usuario', propietario: 'Propietario', administrador: 'Administrador' };

export function MobileProfile() {
  const profile = useProfile();
  const account = profile.data;
  const initial = Array.from(account?.name.trim() || account?.email.trim() || '')[0]?.toLocaleUpperCase('es-CL');
  const avatar = initial || <UserRound size={18} />;
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const dismissKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', dismissKey);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', dismissKey);
    };
  }, [open]);

  return <div ref={root} className="mobile-profile">
    <button ref={trigger} type="button" className="profile-trigger icon-button" aria-label="Perfil"
      aria-expanded={open} aria-controls={open ? 'mobile-profile-panel' : undefined} onClick={() => setOpen(!open)}>
      <span className="profile-avatar" aria-hidden="true">{avatar}</span>
    </button>
    {open && <section id="mobile-profile-panel" className="profile-popover surface" aria-label="Opciones de perfil">
      {account ? <Link className="profile-popover-card profile-identity" to="/perfil" aria-label={`Ver perfil de ${account.name}`} onClick={close}>
        <span className="profile-avatar" aria-hidden="true">{avatar}</span>
        <div><strong>{account.name}</strong><p>{account.email}</p><span className="profile-role">{roleLabels[account.role]}</span>
          <p>{account.plan === 'premium' ? 'Plan Negocio' : 'Plan gratuito'}</p></div>
        <ChevronRight className="profile-card-arrow" size={16} />
      </Link> : <div className="profile-popover-card profile-identity">
        <span className="profile-avatar" aria-hidden="true">{avatar}</span>
        <div><strong>{profile.isPending ? 'Cargando perfil…' : 'Mi LaPicá'}</strong><p>Accede a tu cuenta y tus picadas.</p></div>
      </div>}
      <div className="profile-popover-actions">
        {account ? <ProfileActions profile={account} compact onClose={close} /> : !profile.isPending && <>
          <Link className="profile-menu-action" to="/login" onClick={close}><LogIn size={17} /> Iniciar sesión</Link>
          <Link className="profile-menu-action" to="/perfil" onClick={close}><Settings size={17} /> Ajustes</Link>
        </>}
        <PwaInstall compact />
      </div>
    </section>}
  </div>;
}
