import { BadgeCheck, Heart, MapPin, Star, Tag } from 'lucide-react';
import { m } from 'motion/react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAction, useCanWrite, useCatalog, useProfile, useRepository } from '../../app/context';
import { useFavorites } from '../../features/discovery/queries';
import { useMinute } from '../../hooks/useMinute';
import type { Establishment } from '../../types/domain';
import { averageRating, isOpen, isPromotionActive, money, serviceStatus, taxonName } from '../../utils/discovery';

export function FoodImage({ src, alt = '', className, sizes, priority = false }: {
  src?: string; alt?: string; className?: string; sizes?: string; priority?: boolean;
}) {
  const match = sizes && src?.match(/^\/images\/(burger|cafe|chilena|completo|empanada|fries|pizza|sushi)\.webp(?:#.+)?$/);
  return <img loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async" className={className}
    src={src || '/illustrations/food.svg'} sizes={match ? sizes : undefined} alt={alt}
    srcSet={match ? `/images/${match[1]}-360.webp 360w, ${src} 620w` : undefined}
    onError={(event) => {
      const image = event.currentTarget;
      if (image.src.endsWith('/illustrations/food.svg')) return;
      image.removeAttribute('srcset');
      image.src = '/illustrations/food.svg';
    }} />;
}

export function FavoriteButton({ item, labeled = false }: { item: Establishment; labeled?: boolean }) {
  const profile = useProfile();
  const repository = useRepository();
  const location = useLocation();
  const navigate = useNavigate();
  const favorites = useFavorites(profile.data?.id);
  const canWrite = useCanWrite();
  const saved = favorites.data?.items.some((entry) => entry.id === item.id) ?? false;
  const action = useAction((next: boolean) => repository.setFavorite(item.id, next), saved ? 'Eliminado de tus guardados.' : 'Agregado a tus guardados.');
  const label = saved ? 'Quitar de guardados' : 'Guardar local';
  return <m.button whileTap={{ scale: .92 }} type="button" className={`${labeled ? 'button secondary' : 'favorite icon-button'} ${saved ? 'saved' : ''}`}
    aria-label={`${label}: ${item.name}`} title={label} aria-pressed={saved} disabled={!canWrite || action.isPending || profile.isPending}
    onClick={() => {
      if (!profile.data) navigate('/login', { state: { from: location.pathname + location.search } });
      else action.mutate(!saved);
    }}><Heart size={19} fill={saved ? 'currentColor' : 'none'} />{labeled && label}</m.button>;
}

export function Status({ item, offline = false }: { item: Establishment; offline?: boolean }) {
  useMinute();
  const status = serviceStatus(item);
  return <span className={`status ${!offline && isOpen(item) ? 'open' : ''}`}><i />{offline ? 'Atención sin actualizar' : status}</span>;
}

export function EstablishmentCard({ item, onSelect, selected = false, compact = false, offline = false }: {
  item: Establishment; onSelect?: () => void; selected?: boolean; compact?: boolean; offline?: boolean;
}) {
  const catalog = useCatalog();
  const location = useLocation();
  const linkState = location.pathname === '/explorar' ? { backTo: location.pathname + location.search } : undefined;
  const rating = item.rating ?? averageRating(item.reviews);
  const promo = !offline && item.promotions.some((promotion) => isPromotionActive(promotion));
  return <article className={`food-card ${compact ? 'compact' : ''} ${selected ? 'selected' : ''}`}>
    <div className="food-image">
      <Link to={`/local/${item.slug}`} state={linkState} tabIndex={-1} aria-hidden="true">
        <FoodImage src={item.images[0]} sizes={compact ? '145px' : '(min-width: 760px) 410px, (min-width: 550px) 45vw, 94vw'} />
      </Link>
      {promo && <span className="promo-badge"><Tag size={12} /> Promo</span>}
      <FavoriteButton item={item} />
    </div>
    <div className="food-info">
      <div className="food-meta">
        <span>{taxonName(item.categories[0] ?? item.type, [...catalog.categories, ...catalog.types])}</span>
        {rating > 0 && <span className="rating"><Star size={14} fill="currentColor" /><b>{rating.toFixed(1).replace('.', ',')}</b></span>}
      </div>
      <h3><Link to={`/local/${item.slug}`} state={linkState}>{item.name}</Link>{item.verified && <BadgeCheck size={17} aria-label="Verificado" />}</h3>
      <p className="food-location"><MapPin size={14} /> {taxonName(item.commune, catalog.places)}
        {item.distance !== undefined && <span>· {item.distance.toFixed(1).replace('.', ',')} km <span className="sr-only">en línea recta</span></span>}
      </p>
      <div className="food-bottom"><Status item={item} offline={offline} /><strong>{item.minimumPrice === null ? 'No informado' : `Desde ${money(item.minimumPrice)}`}</strong></div>
      {onSelect && <button className="text-button" type="button" aria-pressed={selected} onClick={onSelect}><MapPin size={15} /> {selected ? 'Seleccionado en el mapa' : 'Ver en el mapa'}</button>}
    </div>
  </article>;
}
