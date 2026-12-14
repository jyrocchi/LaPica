import { BadgeCheck, CircleAlert, Flag, ListFilter, MapPin, Plus, Store } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction, useCanWrite, useCatalog, useRepository } from '../app/context';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { Page } from '../components/ui/Page';
import { useAdmin } from '../features/admin/queries';
import { useManaged } from '../features/business/managed';
import { isOpen } from '../utils/discovery';

export default function Admin() {
  const managed = useManaged();
  const { suggestions, reports, audit } = useAdmin();
  const repository = useRepository();
  const catalog = useCatalog();
  const canWrite = useCanWrite();
  const [category, setCategory] = useState('');
  const categorySave = useAction(async (name: string) => {
    await repository.saveCategory(category, name);
    setCategory('');
  }, 'Categoría guardada.');
  const resolve = useAction((id: string) => repository.resolveReport(id), 'Reporte resuelto.');
  const items = managed.data ?? [];
  const pending = (reports.data ?? []).filter((item) => item.status === 'pending');
  const selectedCategory = catalog.categories.find((item) => item.id === category);
  const stats = [
    ['Total de locales', items.length, Store], ['Locales publicados', items.filter((item) => item.publication === 'published').length, MapPin],
    ['Atendiendo ahora', items.filter((item) => item.publication === 'published' && isOpen(item)).length, Store],
    ['Sugerencias pendientes', suggestions.data?.filter((item) => item.status === 'pending').length ?? 0, ListFilter],
    ['Locales verificados', items.filter((item) => item.verified).length, BadgeCheck], ['Reportes pendientes', pending.length, Flag],
  ] as const;
  return <Page title="Administración" eyebrow="MODERACIÓN DEL MAPA" description="Revisa los aportes del barrio y mantén la información al día.">
    <div className="actions admin-actions"><Link className="button primary" to="/admin/locales"><Store size={17} /> Gestionar establecimientos</Link>
      <Link className="button secondary" to="/admin/solicitudes"><ListFilter size={17} /> Revisar solicitudes de aporte</Link>
      <Link className="button secondary" to="/admin/sugerencias"><ListFilter size={17} /> Moderar sugerencias</Link></div>
    {managed.isPending || suggestions.isPending || reports.isPending ? <Skeleton /> : managed.isError || reports.isError || suggestions.isError ?
      <Empty error title="No pudimos cargar el panel" text="Comprueba tu conexión y permisos." /> : <>
        <div className="stats-grid">{stats.map(([label, count, Icon]) => <div className="surface stat" key={label}>
          <span className="cta-icon"><Icon size={19} /></span><div><strong>{count}</strong><p>{label}</p></div>
        </div>)}</div>
        <div className="detail-columns">
          <div>
            <section className="surface detail-block"><h2>Reportes pendientes</h2>
              {!pending.length && <p>No hay reportes por revisar.</p>}
              {pending.map((report) => <article className="review" key={report.id}>
                <b>{items.find((item) => item.id === report.establishmentId)?.name ?? 'Local'}</b><p>{report.reason}</p>
                <button className="button secondary" type="button" disabled={!canWrite || resolve.isPending} onClick={() => resolve.mutate(report.id)}>Marcar como resuelto</button>
              </article>)}
            </section>
            <section className="surface detail-block"><h2>Acciones recientes</h2>
              {audit.isError ? <p><CircleAlert size={16} /> No pudimos cargar el registro.</p> : !audit.data?.length ? <p>Aún no hay acciones registradas.</p> :
                <ul className="lined-list">{audit.data.slice(0, 20).map((entry) => <li key={entry.id}><span>{entry.action}</span><small>{new Date(entry.createdAt).toLocaleString('es-CL')}</small></li>)}</ul>}
            </section>
            <section className="surface detail-block"><h2>Categorías de comida</h2>
              <form className="form-stack" onSubmit={(event) => {
                event.preventDefault(); categorySave.mutate(String(new FormData(event.currentTarget).get('name')));
              }}>
                <label>Seleccionar categoría<select value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option value="">Nueva categoría</option>{catalog.categories.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
                </select></label>
                <label>Nombre de categoría<input key={category} name="name" required minLength={2} maxLength={80} defaultValue={selectedCategory?.name ?? ''} /></label>
                <button type="submit" className="button primary" disabled={!canWrite || categorySave.isPending}><Plus size={17} /> Guardar categoría</button>
              </form>
            </section>
          </div>
          <div>
            <section className="surface detail-block"><h2>Distribución por región</h2>
              <ul className="lined-list">{catalog.regions.map((region) => <li key={region.id}><span>{region.name}</span><b>{items.filter((item) => item.region === region.id).length}</b></li>)}</ul>
            </section>
            <section className="surface detail-block"><h2>Distribución por categoría</h2>
              <ul className="lined-list">{catalog.categories.map((category) => <li key={category.id}><span>{category.name}</span><b>{items.filter((item) => item.categories.includes(category.id)).length}</b></li>)}</ul>
            </section>
          </div>
        </div>
      </>}
  </Page>;
}
