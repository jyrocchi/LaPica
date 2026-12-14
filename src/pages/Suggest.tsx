import { zodResolver } from '@hookform/resolvers/zod';
import { Send } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useAction, useCanWrite, useRepository } from '../app/context';
import { ErrorText, Page } from '../components/ui/Page';
import type { ContributionInput } from '../types/domain';
import { contributionSchema } from '../utils/forms';

export default function Suggest() {
  const repository = useRepository();
  const canWrite = useCanWrite();
  const form = useForm({ resolver: zodResolver(contributionSchema) });
  const errors = form.formState.errors;
  const submit = useAction(async (data: ContributionInput) => {
    await repository.submitContribution(data);
    form.reset();
  });

  return <Page title="Envía una solicitud" eyebrow="APORTA AL MAPA"
    description="Cuéntanos qué empresa o picá quieres incorporar y por qué. No necesitas una cuenta." className="narrow">
    {submit.isSuccess ? <div className="surface settings-box" role="status">
      <h2>Solicitud recibida</h2><p>Tu solicitud quedó pendiente de revisión.</p>
      <div className="actions">
        <Link className="button primary" to="/explorar">Volver a explorar</Link>
        <button className="button secondary" type="button" onClick={() => submit.reset()}>Enviar otra solicitud</button>
      </div>
    </div> : <form className="surface form-panel form-stack" onSubmit={form.handleSubmit((data) => submit.mutate(data))} noValidate>
      <label>RUT<input placeholder="12.345.678-5" maxLength={20} {...form.register('rut')} /><ErrorText message={errors.rut?.message} /></label>
      <label>Nombre<input autoComplete="name" maxLength={80} {...form.register('name')} /><ErrorText message={errors.name?.message} /></label>
      <label>Empresa<input autoComplete="organization" maxLength={120} {...form.register('company')} /><ErrorText message={errors.company?.message} /></label>
      <label>¿Por qué?<textarea rows={4} maxLength={1200} {...form.register('reason')} /><ErrorText message={errors.reason?.message} /></label>
      <p className="hint">El equipo de LaPicá usa estos datos para revisar tu solicitud. No se publican en el mapa. <Link className="text-button" to="/privacidad">Privacidad</Link></p>
      {!canWrite && <p className="notice">Necesitas conexión para enviar tu solicitud.</p>}
      <button type="submit" className="button primary" disabled={!canWrite || submit.isPending}><Send size={17} /> Enviar solicitud</button>
    </form>}
  </Page>;
}
