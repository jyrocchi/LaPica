import { useState } from 'react';
import { Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { Page } from '../components/ui/Page';
import { FoodImage } from '../components/establishments/Card';
import { useDiscovery } from '../features/discovery/queries';
import { emptyFilters, isPromotionActive } from '../utils/discovery';

export default function Promotions() {
  const [limit, setLimit] = useState(12);
  const query = useDiscovery({ filters: { ...emptyFilters, promotion: true }, limit });
  const promos = (query.data?.items ?? []).flatMap((item) => item.promotions.filter((promo) => isPromotionActive(promo)).map((promo) => ({ item, promo })));
  return <Page title="Promociones" eyebrow="COMER RICO POR MENOS" description="Aprovecha las promos vigentes de las picadas del mapa.">
    {query.isPending && <Skeleton />}
    {query.isError && <Empty error title="No pudimos cargar las promociones" text="Revisa tu conexión y vuelve a intentarlo." />}
    {query.data && !promos.length && <Empty title="Por ahora no hay promociones" text="Mientras tanto, explora todas las picadas del mapa." to="/explorar" action="Explorar" />}
    <div className="food-grid">{promos.map(({ item, promo }) => <article className="food-card" key={promo.id}>
      <div className="food-image"><FoodImage src={item.images[0]} /><span className="promo-badge"><Tag size={13} /> Promoción</span></div>
      <div className="food-info"><p className="eyebrow">{item.name}</p><h3>{promo.title}</h3><p>{promo.description}</p>
        <p className="hint">Válida hasta {new Date(promo.expiresAt).toLocaleDateString('es-CL')}</p><Link className="text-button" to={`/local/${item.slug}`}>Ver local</Link></div>
    </article>)}</div>
    {(query.data?.total ?? 0) > limit && <button type="button" className="button secondary more-results" onClick={() => setLimit(limit + 12)}>Cargar más promociones</button>}
  </Page>;
}
