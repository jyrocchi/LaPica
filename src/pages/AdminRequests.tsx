import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAction, useCanWrite, useProfile, useRepository } from '../app/context';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { Page } from '../components/ui/Page';

export default function AdminRequests() {
  const repository = useRepository();
  const profile = useProfile();
  const canWrite = useCanWrite();
  const requests = useQuery({
    queryKey: ['admin', profile.data?.id, 'contribution-requests'],
    queryFn: () => repository.contributionRequests(),
    enabled: profile.data?.role === 'administrador',
  });
  const review = useAction((id: string) => repository.reviewContribution(id), 'Solicitud revisada.');

  return <Page title="Solicitudes de aporte" eyebrow="ADMINISTRACIÓN"
    description="Revisa las solicitudes recibidas. Marcar una como revisada no publica un local en el mapa.">
    <Link className="button secondary admin-actions" to="/admin"><ArrowLeft size={17} /> Administración</Link>
    {requests.isPending ? <Skeleton /> : requests.isError ? <Empty error title="No pudimos cargar las solicitudes" text="Comprueba tu conexión y permisos." /> :
      !requests.data.length ? <Empty title="No hay solicitudes" text="Las solicitudes de Aportar aparecerán aquí." /> :
        <div className="admin-list">{requests.data.map((request) => <article key={request.id} className="surface detail-block">
          <span className="chip">{request.reviewedAt ? 'Revisada' : 'Pendiente'}</span>
          <h2>{request.company}</h2>
          <p>{request.name} · RUT {request.rut.slice(0, -1)}-{request.rut.at(-1)}</p>
          <p>{request.reason}</p>
          <p className="hint">{new Date(request.createdAt).toLocaleDateString('es-CL')}</p>
          {!request.reviewedAt && <button className="button primary" type="button" disabled={!canWrite || review.isPending}
            onClick={() => review.mutate(request.id)}><Check size={17} /> Marcar como revisada</button>}
        </article>)}</div>}
  </Page>;
}
