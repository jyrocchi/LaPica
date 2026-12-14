import { LogOut, Shield, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAction, useCanWrite, useRepository } from '../../app/context';
import { clearOfflineFavorites } from '../../features/discovery/queries';
import type { Profile } from '../../types/domain';

export function ProfileActions({ profile, compact = false, onClose }: {
  profile: Profile; compact?: boolean; onClose?: () => void;
}) {
  const repository = useRepository();
  const canWrite = useCanWrite();
  const signOut = useAction(async () => {
    await repository.signOut();
    if (repository.mode === 'live') clearOfflineFavorites(profile.id);
    onClose?.();
  }, 'Sesión cerrada.');
  const className = compact ? 'profile-menu-action' : 'button secondary';
  return <>
    {profile.role !== 'usuario' && <Link className={className} to="/negocio" onClick={onClose}><Store size={17} /> Mi negocio</Link>}
    {profile.role === 'administrador' && <Link className={className} to="/admin" onClick={onClose}><Shield size={17} /> Administración</Link>}
    <button type="button" className={className} disabled={!canWrite || signOut.isPending} onClick={() => signOut.mutate()}>
      <LogOut size={17} /> Cerrar sesión
    </button>
  </>;
}
