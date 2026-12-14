import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { LockKeyhole } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAction, useCanWrite, useRepository } from '../app/context';
import { ErrorText, Page } from '../components/ui/Page';
import type { Role } from '../types/domain';
import { loginSchema } from '../utils/forms';

const roles: [Role, string][] = [['usuario', 'Usuario'], ['propietario', 'Propietario'], ['administrador', 'Administrador']];

export function DemoAccess({ onAccess }: { onAccess?: () => void }) {
  const repository = useRepository();
  const queryClient = useQueryClient();
  const action = useAction(async (role: Role) => {
    await repository.simulateRole?.(role);
    queryClient.setQueryData(['profile'], await repository.profile());
  }, 'Sesión DEMO iniciada.');
  if (!repository.simulateRole) return null;
  return <div className="demo-access">
    <h2>Entra con un perfil DEMO</h2><p>Prueba la aplicación con distintos permisos.</p>
    <div className="actions">{roles.map(([role, label]) => <button type="button" key={role} className="button secondary"
      disabled={action.isPending} onClick={async () => { try { await action.mutateAsync(role); onAccess?.(); } catch { /* Toast describes the failure. */ } }}>{label} DEMO</button>)}</div>
  </div>;
}

type Fields = { email: string; password: string };
export default function Auth() {
  const repository = useRepository();
  const canWrite = useCanWrite();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();
  const target = location.state?.from;
  const after = typeof target === 'string' && /^\/(?![/\\])/.test(target) ? target : '/perfil';
  const form = useForm<Fields>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const action = useAction(async (input: Fields) => {
    await repository.signIn(input.email, input.password);
    queryClient.setQueryData(['profile'], await repository.profile());
    navigate(after, { replace: true });
  });
  return <Page eyebrow="QUÉ BUENO VERTE" title="Iniciar sesión"
    description="Guarda tus picadas favoritas y comparte tus descubrimientos." className="narrow">
    <div className="surface form-panel">
        <form className="form-stack" onSubmit={form.handleSubmit((input) => action.mutate(input))} noValidate>
          <label>Correo electrónico<input type="email" autoComplete="email" {...form.register('email')} /><ErrorText message={form.formState.errors.email?.message} /></label>
          <label>Contraseña<input type="password" autoComplete="current-password" {...form.register('password')} /><ErrorText message={form.formState.errors.password?.message} /></label>
          <button className="button primary" type="submit" disabled={!canWrite || action.isPending}><LockKeyhole size={17} /> Ingresar</button>
        </form>
    </div>
    <DemoAccess onAccess={() => navigate(after, { replace: true })} />
  </Page>;
}
