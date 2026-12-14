import { ArrowRight, ArrowUpRight, Coffee, Compass, CookingPot, Croissant, Flame, Hamburger, IceCreamCone, Leaf, Map, MapPin, Pizza, Plus, Search, Sparkles, Store, Tag, Truck, Utensils } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCatalog } from '../app/context';
import { EstablishmentCard } from '../components/establishments/Card';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { useDiscovery } from '../features/discovery/queries';
import { placeLabel, useAppStore } from '../stores/app';
import type { Establishment } from '../types/domain';
import { emptyFilters, initialBudget, initialRadius, isOpen, isPromotionActive, writeFilters } from '../utils/discovery';

const categoryArt = {
  completos: Utensils, hamburguesas: Hamburger, pizzas: Pizza, sushi: CookingPot,
  papas: CookingPot, empanadas: Croissant, cafeteria: Coffee, chilena: CookingPot,
  pasteleria: Croissant, helados: IceCreamCone, vegetariana: Leaf, vegana: Leaf,
};
const featuredOrder = ['completos', 'hamburguesas', 'pizzas', 'sushi', 'empanadas', 'cafeteria', 'chilena', 'papas'];

function Strip({ title, eyebrow, items, to, icon: Icon = Flame }: {
  title: string; eyebrow: string; items: Establishment[]; to: string; icon?: typeof Flame;
}) {
  if (!items.length) return null;
  return <section className="home-section">
    <div className="section-heading">
      <div><p className="eyebrow"><Icon size={15} /> {eyebrow}</p><h2>{title}</h2></div>
      <Link to={to} className="text-button">Ver todos <ArrowRight size={17} /></Link>
    </div>
    <div className="food-grid">{items.slice(0, 3).map((item) => <EstablishmentCard key={item.id} item={item} />)}</div>
  </section>;
}

export default function Home() {
  const navigate = useNavigate();
  const catalog = useCatalog();
  const { place, gps } = useAppStore();
  const filters = { ...emptyFilters, region: gps ? '' : place.region, commune: gps ? '' : place.commune };
  const center = gps ?? place.center;
  const nearby = useDiscovery({ filters, center, limit: 12 });
  const recommended = useDiscovery({ filters: { ...filters, sort: 'rating' }, center, limit: 6 });
  const carts = useDiscovery({ filters: { ...filters, type: 'carrito', open: true }, center, limit: 3 });
  const trucks = useDiscovery({ filters: { ...filters, type: 'food-truck', open: true }, center, limit: 3 });
  const promos = useDiscovery({ filters: { ...filters, promotion: true }, center, limit: 3 });
  const recent = useDiscovery({ filters: { ...filters, sort: 'recent' }, center, limit: 3 });
  const categories = [...catalog.categories].sort((a, b) => {
    const rank = (id: string) => featuredOrder.includes(id) ? featuredOrder.indexOf(id) : featuredOrder.length;
    return rank(a.id) - rank(b.id);
  });
  const explore = `/explorar?${writeFilters(filters)}`;
  const nearbyMap = `/explorar?${writeFilters(gps || place.commune ? { ...filters, budget: initialBudget, radius: initialRadius } : filters)}`;
  const label = gps ? 'tu ubicación' : placeLabel(place, catalog);
  return <div className="home">
    <section className="hero" aria-labelledby="hero-title">
      <picture>
        <source media="(max-width: 759px)" srcSet="/images/hero-mobile.webp" />
        <img className="hero-photo" src="/images/hero.webp" alt="" fetchPriority="high" width="1250" height="680" />
      </picture>
      <div className="hero-wash" />
      <div className="hero-content">
        <div className="hero-kicker"><span /> SABORES DE BARRIO, DE ARICA A MAGALLANES</div>
        <h1 id="hero-title">¿Qué se te<br className="hero-break" /> <em>antoja</em> hoy?</h1>
        <p>El hambre tiene mapa. Descubre las picadas, carritos y sabores que tienes a la vuelta de la esquina.</p>
        <form className="hero-search" role="search" onSubmit={(event) => {
          event.preventDefault();
          const query = String(new FormData(event.currentTarget).get('q') ?? '').trim();
          navigate(`/explorar?${writeFilters({ ...emptyFilters, query, ...(!query ? filters : {}) })}`);
        }}>
          <Search size={21} /><input name="q" aria-label="Busca una picá" placeholder="Ej. completos, sushi, Curicó..." maxLength={150} />
          <button className="button primary" type="submit">Buscar <ArrowRight size={17} /></button>
        </form>
        <Link className="hero-map" to={nearbyMap}><Compass size={17} /> Explorar en el mapa <ArrowUpRight size={14} /></Link>
      </div>
      <div className="hero-stamp" aria-hidden="true"><MapPin size={24} /><span>EL HAMBRE<br />TIENE MAPA</span></div>
    </section>

    <section className="home-section categories-section" aria-labelledby="categories-title">
      <div className="section-heading">
        <div><p className="eyebrow"><Utensils size={15} /> ENCUENTRA TU ANTOJO</p><h2 id="categories-title">Explora por categoría</h2></div>
        <Link className="text-button" to={explore}>Ver mapa <ArrowRight size={17} /></Link>
      </div>
      <div className="category-scroll" aria-label="Categorías gastronómicas">
        {categories.map((category, index) => {
          const Icon = categoryArt[category.id as keyof typeof categoryArt] ?? Utensils;
          return <Link className="category-card" key={category.id}
            data-tint={index % 6} to={`/explorar?${writeFilters({ ...filters, category: category.id })}`}>
            <span className="category-icon"><Icon size={25} strokeWidth={1.8} /></span><span>{category.name}</span>
          </Link>;
        })}
      </div>
    </section>

    {nearby.isPending && <Skeleton />}
    {nearby.isError && <Empty error title="No pudimos cargar las picadas" text="Revisa tu conexión o vuelve a intentarlo." />}
    {nearby.data && !nearby.data.total && <Empty title={`Aún no hay picadas en ${label}`} text="Puedes explorar otra zona o sugerir un lugar que te guste." to="/aportar" action="Sugerir una picá" />}
    <Strip title={`Picadas cerca de ${label}`} eyebrow="A LA VUELTA DE LA ESQUINA" items={nearby.data?.items ?? []} to={explore} icon={MapPin} />
    <Strip title="Picadas recomendadas" eyebrow="FAVORITAS DEL BARRIO" items={recommended.data?.items ?? []} to={`${explore}&orden=rating`} />
    <Strip title="Carritos atendiendo ahora" eyebrow="EL SABOR ANDA SOBRE RUEDAS" items={[...(carts.data?.items ?? []), ...(trucks.data?.items ?? [])].filter((item) => isOpen(item))} to={`${explore}&abierto=1`} icon={Truck} />
    <Strip title="Promociones para aprovechar" eyebrow="PARA COMER RICO POR MENOS" items={(promos.data?.items ?? []).filter((item) => item.promotions.some((promo) => isPromotionActive(promo)))} to="/promociones" icon={Tag} />
    <Strip title="Recién llegados al mapa" eyebrow="NUEVOS SABORES" items={recent.data?.items ?? []} to={`${explore}&orden=recent`} icon={Sparkles} />
    <div className="home-cta">
      <Link to="/aportar"><span className="cta-icon"><Plus size={24} /></span><div><h2>¿Falta tu picá favorita?</h2><p>Ayuda a que más personas la encuentren.</p></div><ArrowUpRight size={22} /></Link>
      <Link to="/planes"><span className="cta-icon"><Store size={24} /></span><div><h2>¿Tienes un negocio?</h2><p>Contáctanos para promocionar tu Negocio!</p></div><ArrowUpRight size={22} /></Link>
    </div>
    <Link to={explore} className="sr-only"><Map size={16} /> Ver todas las picadas en el mapa</Link>
  </div>;
}
