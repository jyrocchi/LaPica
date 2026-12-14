import { ArrowLeft, BadgeCheck, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction, useCanWrite, useCatalog, useRepository } from '../app/context';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { Page } from '../components/ui/Page';
import { useManaged } from '../features/business/managed';
import type { Establishment, Publication } from '../types/domain';
import { normalize, taxonName } from '../utils/discovery';

const publicationLabels = { published: 'Publicado', disabled: 'Desactivado', pending: 'Pendiente' };
function ManagePlace({ item }: { item: Establishment }) {
  const repository = useRepository();
  const catalog = useCatalog();
  const canWrite = useCanWrite();
  const publish = useAction((status: Publication) => repository.setPublication(item.id, status), 'Estado de publicación actualizado.');
  const verify = useAction((status: boolean) => repository.setVerified(item.id, status), 'Verificación actualizada.');
  const review = useAction((entry: { id: string; hidden: boolean }) => repository.setReviewHidden(item.id, entry.id, entry.hidden), 'Reseña moderada.');
  const owner = useAction((email: string) => repository.authorizeOwner(item.id, email), 'Propietario autorizado.');
  return <details className="surface admin-place">
    <summary><span><strong>{item.name}</strong><small>{taxonName(item.commune, catalog.places)}</small></span><span className="chip">{publicationLabels[item.publication]}</span></summary>
    <div className="admin-place-body">
      <div className="actions">
        <Link className="button primary" to={`/negocio/editar?admin=1&id=${item.id}`}>Editar {item.name}</Link>
        <button type="button" className="button secondary" disabled={!canWrite || publish.isPending} onClick={() => publish.mutate(item.publication === 'published' ? 'disabled' : 'published')}>{item.publication === 'published' ? 'Desactivar local' : 'Publicar local'}</button>
        <button type="button" className="button secondary" disabled={!canWrite || verify.isPending} onClick={() => verify.mutate(!item.verified)}><BadgeCheck size={17} /> {item.verified ? 'Quitar verificación' : 'Verificar local'}</button>
      </div>
      <form className="form-stack inline-form" onSubmit={(event) => { event.preventDefault(); owner.mutate(String(new FormData(event.currentTarget).get('email'))); }}>
        <label>Correo del propietario registrado<input name="email" type="email" required /></label>
        <button type="submit" className="button secondary" disabled={!canWrite || owner.isPending}>Autorizar propietario</button>
      </form>
      <h3>Moderación de reseñas</h3>
      {!item.reviews.length && <p>No hay reseñas.</p>}
      {item.reviews.map((entry) => <article className="review" key={entry.id}>
        <b>{entry.author} · {entry.rating}/5</b><p>{entry.text}</p>
        <button type="button" className="text-button" disabled={!canWrite || review.isPending} onClick={() => review.mutate({ id: entry.id, hidden: !entry.hidden })}>{entry.hidden ? 'Restaurar reseña' : 'Ocultar reseña'}</button>
      </article>)}
    </div>
  </details>;
}
export default function AdminPlaces() {
  const query = useManaged();
  const catalog = useCatalog();
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(20);
  const items = (query.data ?? []).filter((item) => normalize(`${item.name} ${taxonName(item.commune, catalog.places)}`).includes(normalize(search.trim())));
  return <Page title="Gestionar establecimientos" eyebrow="ADMINISTRACIÓN">
    <div className="actions admin-actions"><Link className="button secondary" to="/admin"><ArrowLeft size={16} /> Administración</Link>
      <Link className="button primary" to="/negocio/editar?admin=1&nuevo=1"><Plus size={17} /> Crear establecimiento</Link></div>
    <div className="search-field admin-search"><Search size={19} /><input aria-label="Buscar en administración" placeholder="Busca por nombre o comuna" value={search} onChange={(event) => {
      setSearch(event.target.value); setLimit(20);
    }} /></div>
    {query.isPending ? <Skeleton /> : query.isError ? <Empty error title="No pudimos cargar los locales" text="Comprueba tu conexión y permisos." /> :
      !items.length ? <Empty title="No encontramos locales" text="Prueba con otro nombre o comuna." /> :
        <div className="admin-list">{items.slice(0, limit).map((item) => <ManagePlace key={item.id} item={item} />)}</div>}
    {items.length > limit && <button className="button secondary more-results" type="button" onClick={() => setLimit(limit + 20)}>Ver más establecimientos</button>}
  </Page>;
}
