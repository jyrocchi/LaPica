import { ArrowLeft, Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAction, useCanWrite, useCatalog, useRepository } from '../app/context';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { Page } from '../components/ui/Page';
import { useAdmin } from '../features/admin/queries';
import { taxonName } from '../utils/discovery';

const statuses = { pending: 'Pendiente', approved: 'Aprobada', rejected: 'Rechazada' };
export default function AdminSuggestions() {
  const { suggestions } = useAdmin();
  const repository = useRepository();
  const catalog = useCatalog();
  const canWrite = useCanWrite();
  const moderate = useAction(({ id, approve }: { id: string; approve: boolean }) => repository.moderateSuggestion(id, approve), 'Sugerencia revisada.');
  return <Page title="Moderar sugerencias" description="Los aportes se publican en el mapa después de ser aprobados." eyebrow="ADMINISTRACIÓN">
    <Link className="button secondary admin-actions" to="/admin"><ArrowLeft size={17} /> Administración</Link>
    {suggestions.isPending ? <Skeleton /> : suggestions.isError ? <Empty error title="No pudimos cargar las sugerencias" text="Comprueba tu conexión y permisos." /> :
      !suggestions.data?.length ? <Empty title="No hay sugerencias" text="Los aportes de la comunidad aparecerán aquí." /> :
        <div className="admin-list">{suggestions.data.map((item) => <article key={item.id} className="surface detail-block">
          <span className="chip">{statuses[item.status]}</span><h2>{item.name}</h2>
          <p>{taxonName(item.type, catalog.types)} · {taxonName(item.commune, catalog.places)}</p>
          <p>{item.description}</p><p className="hint">{item.address || 'Sin dirección'} · {new Date(item.createdAt).toLocaleDateString('es-CL')}</p>
          {item.status === 'pending' && <div className="actions">
            <button className="button primary" type="button" disabled={!canWrite || moderate.isPending} onClick={() => moderate.mutate({ id: item.id, approve: true })}><Check size={17} /> Aprobar sugerencia</button>
            <button className="button secondary" type="button" disabled={!canWrite || moderate.isPending} onClick={() => moderate.mutate({ id: item.id, approve: false })}><X size={17} /> Rechazar sugerencia</button>
          </div>}
        </article>)}</div>}
  </Page>;
}
