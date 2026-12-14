import { Clock3, MapPin, Pencil, Power, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAction, useCanWrite, useRepository } from '../app/context';
import { Status } from '../components/establishments/Card';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { Page } from '../components/ui/Page';
import { ImagesEditor, PromotionsEditor, SelectBusiness } from '../features/business/BusinessForms';
import { useManagedSelection } from '../features/business/managed';
import { useMinute } from '../hooks/useMinute';
import { isSessionActive, visibleReviews } from '../utils/discovery';
import { hasBusinessPlan } from '../utils/plans';

export default function Business() {
  const { managed, items, item, select } = useManagedSelection();
  const repository = useRepository();
  const canWrite = useCanWrite();
  const end = useAction((id: string) => repository.session(id, null), 'Jornada finalizada.');
  useMinute();
  const premium = hasBusinessPlan(item);
  return <Page title="Mi negocio" eyebrow="PARA COMERCIANTES" description="Mantén tu picá al día y cuéntale al barrio cuándo estás atendiendo.">
    {managed.isPending ? <Skeleton /> : managed.isError || !item ? <Empty title="No encontramos un negocio autorizado" text="Selecciona un negocio disponible o consulta con administración." to="/perfil" action="Volver al perfil" /> : <>
      <SelectBusiness items={items} value={item.id} onChange={select} />
      <section className="surface detail-block">
        <p className="eyebrow"><Clock3 size={17} /> ESTADO DE ATENCIÓN</p><h2>{item.name}</h2><p>{item.address || 'Ubicación habitual no informada'}</p><Status item={item} />
        <div className="actions">
          {item.mobile && <Link className="button primary" to={`/negocio/ubicacion?id=${item.id}`}><MapPin size={17} />{isSessionActive(item) ? 'Actualizar ubicación' : 'Comenzar atención'}</Link>}
          {isSessionActive(item) && <button className="button danger" type="button" disabled={!canWrite || end.isPending} onClick={() => end.mutate(item.id)}><Power size={17} /> Finalizar jornada</button>}
          <Link className="button secondary" to={`/negocio/editar?id=${item.id}`}><Pencil size={17} /> Editar información, horarios y menú</Link>
        </div>
      </section>
      <div className="detail-columns">
        {premium ? <PromotionsEditor key={`promos-${item.id}`} item={item} /> :
          <section className="surface detail-block"><h2>Plan gratuito</h2><p>El Plan Negocio habilita fotografías, contacto, horarios y promociones.</p>
            <Link className="text-button" to="/planes">Comparar planes</Link></section>}
        <div>{premium && <ImagesEditor item={item} />}<section className="surface detail-block"><h2><Star size={20} /> Reseñas</h2>
          {visibleReviews(item.reviews).map((review) => <div className="review" key={review.id}><b>{review.author} · {review.rating}/5</b><p>{review.text}</p></div>)}
          {!visibleReviews(item.reviews).length && <p>Todavía no hay reseñas.</p>}
        </section></div>
      </div>
    </>}
  </Page>;
}
