import { ArrowRight, UserRound } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAction, useCanWrite, useProfile, useRepository } from '../app/context';
import { PwaSettings } from '../components/layout/PwaStatus';
import { Appearance } from '../components/layout/Appearance';
import { ProfileActions } from '../components/layout/ProfileActions';
import { Skeleton } from '../components/ui/Feedback';
import { Page } from '../components/ui/Page';
import { DemoAccess } from './Auth';

export default function Profile() {
  const profile = useProfile();
  const repository = useRepository();
  const canWrite = useCanWrite();
  const location = useLocation();
  const save = useAction((name: string) => repository.updateProfile(name), 'Perfil actualizado.');
  const reset = useAction(() => repository.reset?.() ?? Promise.resolve(), 'Los datos de prueba se reiniciaron.');
  return <Page title="Tu perfil" eyebrow="MI LAPICÁ" description="Administra tu cuenta y lleva tus picadas contigo." className="narrow">
    {location.state?.forbidden && <p className="notice" role="alert">Tu perfil no tiene permiso para acceder a esa sección.</p>}
    {profile.isPending ? <Skeleton /> : profile.data ? <div className="surface settings-box">
      <div className="profile-identity"><span className="cta-icon"><UserRound size={22} /></span><div><h2>{profile.data.name}</h2>
        <p>{profile.data.email} · {profile.data.role}</p><Link className="text-button" to="/planes">{profile.data.plan === 'premium' ? 'Plan Negocio' : 'Plan gratuito'}</Link></div></div>
      <form className="form-stack" key={profile.data.id} onSubmit={(event) => {
        event.preventDefault();
        save.mutate(String(new FormData(event.currentTarget).get('name') ?? ''));
      }}>
        <label>Nombre visible<input name="name" minLength={2} maxLength={80} required defaultValue={profile.data.name} /></label>
        <button className="button primary" type="submit" disabled={!canWrite || save.isPending}>Guardar perfil</button>
      </form>
      <div className="actions">
        <ProfileActions profile={profile.data} />
      </div>
    </div> : <div className="surface settings-box">
      <h2>Tu próxima picá te espera</h2><p>Si ya tienes una cuenta, inicia sesión para guardar locales y dejar reseñas.</p>
      <div className="actions"><Link className="button primary" to="/login">Iniciar sesión <ArrowRight size={17} /></Link></div>
    </div>}
    <Appearance />
    <PwaSettings />
    <nav className="actions" aria-label="Información legal">
      <Link className="text-button" to="/privacidad">Privacidad</Link><Link className="text-button" to="/terminos">Términos</Link>
    </nav>
    <DemoAccess />
    {repository.reset && <div className="surface settings-box"><h2>Datos de prueba</h2><p>Restaura los locales, aportes, favoritos y perfiles de la demostración.</p>
      <button type="button" className="button danger" disabled={reset.isPending} onClick={() => {
        if (window.confirm('¿Reiniciar los datos de prueba de este navegador?')) reset.mutate();
      }}>Reiniciar datos DEMO</button>
    </div>}
  </Page>;
}
