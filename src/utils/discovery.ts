import { catalog } from '../data/catalog';
import type { Bounds, Discovery, Establishment, Filters, Point, Promotion, Review, Sort } from '../types/domain';

export const initialBudget = 8000;
export const initialRadius = 5;
export const emptyFilters: Filters = {
  query: '', category: '', type: '', region: '', commune: '', open: false, promotion: false,
  diet: '', payment: '', service: '', sort: 'near',
};
export const sortLabels: Record<Sort, string> = {
  near: 'Más cercanos', rating: 'Mejor calificados', 'price-asc': 'Menor precio',
  'price-desc': 'Mayor precio', recent: 'Agregados recientemente',
};
export const money = (amount: number) => new Intl.NumberFormat('es-CL', {
  style: 'currency', currency: 'CLP', maximumFractionDigits: 0,
}).format(amount);
export const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
export const slugify = (text: string) => normalize(text).trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const taxonName = (id: string, items = [...catalog.categories, ...catalog.types]) =>
  items.find((item) => item.id === id)?.name ?? id;

export function haversine(from: Point, to: Point) {
  const rad = Math.PI / 180;
  const latitude = (to[1] - from[1]) * rad;
  const longitude = (to[0] - from[0]) * rad;
  const chord = Math.sin(latitude / 2) ** 2 +
    Math.cos(from[1] * rad) * Math.cos(to[1] * rad) * Math.sin(longitude / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, chord)));
}

export const isPromotionActive = (promotion: Promotion, now = Date.now()) =>
  Date.parse(promotion.startsAt) <= now && Date.parse(promotion.expiresAt) > now;
export const isSessionActive = (item: Establishment, now = Date.now()) =>
  Boolean(item.mobile && item.session && !item.session.endedAt &&
    Date.parse(item.session.startedAt) <= now && Date.parse(item.session.expiresAt) > now);
export const effectivePoint = (item: Establishment, now = Date.now()) =>
  item.session && isSessionActive(item, now) ? item.session.position : item.position;
export const visibleReviews = (reviews: Review[]) => reviews.filter((review) => !review.hidden);
export function averageRating(reviews: Review[]) {
  const visible = visibleReviews(reviews);
  return visible.length ? visible.reduce((total, review) => total + review.rating, 0) / visible.length : 0;
}

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const formatters = new Map<string, Intl.DateTimeFormat>();
export function businessClock(date: Date, zone: string) {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    formatters.set(zone, formatter);
  }
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return { day: weekdays.indexOf(parts.weekday), minute: Number(parts.hour) * 60 + Number(parts.minute) };
}
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export function serviceStatus(item: Establishment, now = Date.now()) {
  if (item.mobile) {
    if (isSessionActive(item, now)) return item.session?.event ? 'Evento temporal' : 'Atendiendo';
    return item.session ? 'Cerrado' : 'Sin confirmar';
  }
  if (!item.hours.length) return 'Sin confirmar';
  const { day, minute } = businessClock(new Date(now), item.timezone);
  let openingSoon = false;
  for (const slot of item.hours) {
    const start = minutes(slot.opens);
    const end = minutes(slot.closes);
    const elapsed = (day - slot.day + 7) % 7 * 1440 + minute;
    if (elapsed >= start && elapsed < end + (end <= start ? 1440 : 0)) return 'Atendiendo';
    const wait = ((slot.day - day + 7) % 7 * 1440 + start - minute + 10080) % 10080;
    if (wait > 0 && wait <= 60) openingSoon = true;
  }
  return openingSoon ? 'Próxima apertura' : 'Cerrado';
}
export const isOpen = (item: Establishment, now = Date.now()) =>
  ['Atendiendo', 'Evento temporal'].includes(serviceStatus(item, now));

export function inBounds([lng, lat]: Point, [west, south, east, north]: Bounds) {
  return (west <= east ? lng >= west && lng <= east : lng >= west || lng <= east) && lat >= south && lat <= north;
}

export function discover(items: Establishment[], { filters, center, bounds, offset = 0, limit = 24 }: Discovery, now = Date.now(), labels = catalog) {
  const terms = normalize(filters.query).trim().split(/\s+/).filter(Boolean);
  const matches = items.flatMap((item) => {
    if (item.publication !== 'published') return [];
    const position = effectivePoint(item, now);
    const distance = center ? haversine(center, position) : undefined;
    if (bounds && !inBounds(position, bounds)) return [];
    if (filters.category && !item.categories.includes(filters.category)) return [];
    if (filters.type && item.type !== filters.type) return [];
    if (filters.region && item.region !== filters.region) return [];
    if (filters.commune && item.commune !== filters.commune) return [];
    if (filters.diet && !item.categories.includes(filters.diet)) return [];
    if (filters.payment && !item.payments.includes(filters.payment)) return [];
    if (filters.service && !item.services.includes(filters.service)) return [];
    if (filters.budget !== undefined && (item.minimumPrice === null || item.minimumPrice > filters.budget)) return [];
    if (filters.radius !== undefined && distance !== undefined && distance > filters.radius) return [];
    if (filters.open && !isOpen(item, now)) return [];
    if (filters.promotion && !item.promotions.some((promo) => isPromotionActive(promo, now))) return [];
    if (filters.minimumRating && averageRating(item.reviews) < filters.minimumRating) return [];
    const haystack = normalize([
      item.name, item.description, item.address, taxonName(item.type, labels.types),
      taxonName(item.region, labels.regions), taxonName(item.commune, labels.places),
      ...item.categories.map((category) => taxonName(category, labels.categories)), ...item.keywords,
    ].join(' '));
    return terms.every((term) => haystack.includes(term)) ? [{ ...item, distance }] : [];
  });
  matches.sort((a, b) => {
    const rating = averageRating(b.reviews) - averageRating(a.reviews);
    switch (filters.sort) {
      case 'rating': return rating || a.slug.localeCompare(b.slug);
      case 'price-asc': return (a.minimumPrice ?? Infinity) - (b.minimumPrice ?? Infinity) || a.slug.localeCompare(b.slug);
      case 'price-desc': return (b.minimumPrice ?? -Infinity) - (a.minimumPrice ?? -Infinity) || a.slug.localeCompare(b.slug);
      case 'recent': return b.createdAt.localeCompare(a.createdAt) || a.slug.localeCompare(b.slug);
      default: return (a.distance ?? Infinity) - (b.distance ?? Infinity) || rating || a.slug.localeCompare(b.slug);
    }
  });
  return { total: matches.length, items: matches.slice(offset, offset + limit) };
}

function optionalNumber(params: URLSearchParams, key: string, max: number) {
  const raw = params.get(key);
  const value = Number(raw);
  return raw?.trim() && Number.isFinite(value) && value > 0 && value <= max ? value : undefined;
}

export function readFilters(params: URLSearchParams): Filters {
  const sort = params.get('orden');
  return {
    query: params.get('q') ?? '', category: params.get('comida') ?? '', type: params.get('tipo') ?? '',
    region: params.get('region') ?? '', commune: params.get('comuna') ?? '', budget: optionalNumber(params, 'presupuesto', 1_000_000),
    radius: optionalNumber(params, 'distancia', 200), minimumRating: optionalNumber(params, 'calificacion', 5),
    open: params.get('abierto') === '1', promotion: params.get('promo') === '1', diet: params.get('dieta') ?? '',
    payment: params.get('pago') ?? '', service: params.get('servicio') ?? '',
    sort: sort && Object.hasOwn(sortLabels, sort) ? sort as Sort : 'near',
  };
}

export function writeFilters(filters: Filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({
    q: filters.query, comida: filters.category, tipo: filters.type, region: filters.region, comuna: filters.commune,
    presupuesto: filters.budget, distancia: filters.radius, calificacion: filters.minimumRating,
    abierto: filters.open ? 1 : undefined, promo: filters.promotion ? 1 : undefined, dieta: filters.diet,
    pago: filters.payment, servicio: filters.service, orden: filters.sort === 'near' ? '' : filters.sort,
  })) {
    if (value) params.set(key, String(value));
  }
  return params;
}
