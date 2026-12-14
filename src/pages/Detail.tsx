import { ArrowLeft, BadgeCheck, CalendarDays, Clock3, Flag, MapPin, Navigation, Share2, Star, Tag, Utensils } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAction, useCanWrite, useCatalog, useProfile, useRepository } from '../app/context';
import { FavoriteButton, FoodImage, Status } from '../components/establishments/Card';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { ErrorText } from '../components/ui/Page';
import { useDetail } from '../features/discovery/queries';
import { hasBusinessPlan, withoutExpiredBenefits } from '../utils/plans';
import { useMinute } from '../hooks/useMinute';
import { useAppStore } from '../stores/app';
import type { Establishment } from '../types/domain';
import { averageRating, effectivePoint, isPromotionActive, isSessionActive, money, taxonName, visibleReviews } from '../utils/discovery';
import { reportSchema, reviewSchema } from '../utils/forms';

const weekdays = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const phone = (number: string) => number.replace(/[^\d+]/g, '');

function Community({ item, offline }: { item: Establishment; offline: boolean }) {
  const profile = useProfile();
  const repository = useRepository();
  const canWrite = useCanWrite();
  const location = useLocation();
  const [reporting, setReporting] = useState(false);
  const reviews = visibleReviews(item.reviews);
  const reviewed = reviews.some((review) => review.userId === profile.data?.id);
  const review = useForm({ resolver: zodResolver(reviewSchema), defaultValues: { rating: 5, text: '' } });
  const report = useForm({ resolver: zodResolver(reportSchema), defaultValues: { reason: '' } });
  const saveReview = useAction(async (input: { rating: number; text: string }) => {
    await repository.review(item.id, input.rating, input.text);
    review.reset();
  }, 'Reseña publicada.');
  const saveReport = useAction(async (reason: string) => {
    await repository.report(item.id, reason);
    report.reset();
    setReporting(false);
  }, 'Reporte enviado a moderación.');
  return <>
    <section className="surface detail-block">
      <h2><Star size={19} /> Reseñas ({reviews.length})</h2>
      {reviews.length === 0 && <p>No hay reseñas todavía.</p>}
      {reviews.map((entry) => <article className="review" key={entry.id}>
        <div><strong>{entry.author}</strong> <span className="rating"><Star size={14} fill="currentColor" /> {entry.rating}/5</span></div>
        <p>{entry.text}</p><small>{new Date(entry.createdAt).toLocaleDateString('es-CL')}</small>
      </article>)}
      {!offline && profile.data && !reviewed ? <form className="form-stack inline-form" onSubmit={review.handleSubmit((data) => saveReview.mutate(data))}>
        <h3>Cuéntanos cómo te fue</h3>
        <label>Calificación<select {...review.register('rating', { valueAsNumber: true })}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} de 5</option>)}</select></label>
        <label>Tu reseña<textarea rows={3} {...review.register('text')} /><ErrorText message={review.formState.errors.text?.message} /></label>
        <button className="button primary" type="submit" disabled={!canWrite || saveReview.isPending}>Publicar reseña</button>
      </form> : !offline && !profile.data && <Link className="text-button" to="/login" state={{ from: location.pathname }}>Inicia sesión para escribir una reseña</Link>}
    </section>
    {!offline && <section className="surface detail-block">
      <h2><Flag size={19} /> ¿Hay algo incorrecto?</h2>
      {profile.data ? <button className="button secondary" type="button" aria-expanded={reporting} onClick={() => setReporting(!reporting)}>Reportar información incorrecta</button> :
        <Link className="button secondary" to="/login" state={{ from: location.pathname }}>Inicia sesión para reportar</Link>}
      {reporting && <form className="form-stack inline-form" onSubmit={report.handleSubmit(({ reason }) => saveReport.mutate(reason))}>
        <label>¿Qué información debemos revisar?<textarea rows={3} {...report.register('reason')} /><ErrorText message={report.formState.errors.reason?.message} /></label>
        <button className="button primary" type="submit" disabled={!canWrite || saveReport.isPending}>Enviar reporte</button>
      </form>}
    </section>}
  </>;
}

export default function Detail() {
  const { slug = '' } = useParams();
  const route = useLocation();
  const repository = useRepository();
  const catalog = useCatalog();
  const detail = useDetail(slug);
  const notify = useAppStore((state) => state.notify);
  const [photo, setPhoto] = useState(0);
  useMinute();
  const name = detail.data?.item?.name;
  useEffect(() => { document.title = name ? `${name} · LaPicá` : 'Ficha del local · LaPicá'; }, [name]);
  if (detail.isPending) return <Skeleton />;
  if (detail.isError) return <Empty error title="No pudimos cargar esta picá" text="Revisa tu conexión o vuelve al mapa." to="/explorar" action="Volver al mapa" />;
  if (!detail.data?.item) return <Empty title="No encontramos esa picá" text="Puede que la ficha no esté disponible en este momento." to="/explorar" action="Explorar picadas" />;
  const item = withoutExpiredBenefits(detail.data.item);
  const premium = hasBusinessPlan(item);
  const offline = Boolean(detail.data?.syncedAt);
  const rating = averageRating(item.reviews);
  const reviews = visibleReviews(item.reviews);
  const promotions = offline ? [] : item.promotions.filter((promo) => isPromotionActive(promo));
  const active = !offline && isSessionActive(item);
  const [lng, lat] = offline ? item.position : effectivePoint(item);
  const backTo = typeof route.state?.backTo === 'string' && route.state.backTo.startsWith('/explorar?') ? route.state.backTo : '/explorar';
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: item!.name, url: location.href });
      else { await navigator.clipboard.writeText(location.href); notify('Enlace copiado.'); }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) notify('No pudimos compartir el enlace.', 'error');
    }
  }
  return <div className="page-shell detail-page">
    <Link to={backTo} className="text-button back-link"><ArrowLeft size={17} /> Volver a explorar</Link>
    <div className="detail-hero">
      <div className="detail-media"><FoodImage src={item.images[photo] ?? item.images[0]} alt={item.images.length ? 'Imagen gastronómica de referencia' : ''} sizes="(max-width: 450px) 92vw, 620px" priority /></div>
      {item.images.length > 1 && <div className="photo-nav" aria-label="Galería de fotos">{item.images.map((image, index) => <button className="chip" key={`${image}-${index}`} aria-pressed={photo === index} onClick={() => setPhoto(index)} type="button">Foto {index + 1}</button>)}</div>}
    </div>
    {offline && <p className="notice">Ficha sin conexión · Última sincronización: {new Date(detail.data!.syncedAt!).toLocaleString('es-CL')}</p>}
    <div className="detail-header">
      <p className="eyebrow"><MapPin size={16} /> {taxonName(item.commune, catalog.places)} · {taxonName(item.region, catalog.regions)}</p>
      <h1>{item.name} {item.verified && <BadgeCheck aria-label="Local verificado" size={30} />}</h1>
      <p>{taxonName(item.type, catalog.types)} · {item.verified ? 'Local verificado' : 'Sin verificación'}</p>
      <div className="actions"><Status item={item} offline={offline} />{rating > 0 ? <span className="rating"><Star size={17} fill="currentColor" /> {rating.toFixed(1).replace('.', ',')} ({reviews.length} reseñas)</span> : <span className="hint">Sin calificación</span>}</div>
      <div className="actions">
        <button className="button primary" type="button" onClick={() => {
          if (repository.mode === 'demo' && !window.confirm('La ubicación de este local es ficticia (DEMO). ¿Abrir de todas formas la navegación externa?')) return;
          window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank', 'noopener,noreferrer');
        }}><Navigation size={18} /> Cómo llegar</button>
        <FavoriteButton item={item} labeled />
        <button className="button secondary" type="button" onClick={() => void share()}><Share2 size={18} /> Compartir</button>
      </div>
    </div>
    <div className="detail-columns">
      <div>
        <section className="surface detail-block"><h2><Utensils size={19} /> Sobre esta picá</h2><p>{item.description || 'No informado'}</p>
          <div className="actions">{item.categories.map((category) => <Link className="chip" key={category} to={`/explorar?comida=${encodeURIComponent(category)}`}>{taxonName(category, catalog.categories)}</Link>)}</div>
          <p><strong>Precios por persona:</strong> {item.minimumPrice === null ? 'No informado' : `${money(item.minimumPrice)}${item.maximumPrice === null ? '' : ` a ${money(item.maximumPrice)}`}`}</p>
          <h3>Menú destacado</h3>{item.menu.length ? <ul className="lined-list">{item.menu.map((product, index) => <li key={index}><span>{product.name}</span><b>{money(product.price)}</b></li>)}</ul> : <p>No informado</p>}
        </section>
        {promotions.length > 0 && <section className="surface detail-block"><h2><Tag size={19} /> Promociones</h2>{promotions.map((promo) => <div key={promo.id}><h3>{promo.title}</h3><p>{promo.description}</p>
          <small>Hasta {new Date(promo.expiresAt).toLocaleDateString('es-CL', { timeZone: item.timezone })}</small></div>)}</section>}
        <Community key={item.id} item={item} offline={offline} />
      </div>
      <aside>
        <section className="surface detail-block"><h2><MapPin size={19} /> {premium ? 'Ubicación y contacto' : 'Ubicación'}</h2>
          <p><b>{item.mobile ? 'Ubicación habitual' : 'Dirección'}:</b> {item.address || 'No informado'}</p>
          {item.mobile && <p><b>Ubicación activa:</b> {active ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'Sin jornada activa'}</p>}
          {item.session && <p><b>Última confirmación:</b> {new Date(item.session.startedAt).toLocaleString('es-CL', { timeZone: item.timezone })}</p>}
          {premium && <><p><b>Teléfono:</b> {item.phone ? <a href={`tel:${phone(item.phone)}`}>{item.phone}</a> : 'No informado'}</p>
          <p><b>WhatsApp:</b> {item.whatsapp ? <a href={`https://wa.me/${phone(item.whatsapp).replace('+', '')}`} target="_blank" rel="noreferrer">{item.whatsapp}</a> : 'No informado'}</p>
          <p><b>Instagram:</b> {item.instagram.startsWith('https://') ? <a href={item.instagram} target="_blank" rel="noreferrer">Ver Instagram</a> : 'No informado'}</p>
          <p><b>Sitio web:</b> {item.website.startsWith('https://') ? <a href={item.website} target="_blank" rel="noreferrer">Visitar sitio web</a> : 'No informado'}</p></>}
          <p><b>Medios de pago:</b> {item.payments.join(', ') || 'No informado'}</p>
          <p><b>Modalidad:</b> {item.services.join(', ') || 'No informado'}</p>
        </section>
        {premium && <section className="surface detail-block"><h2><Clock3 size={19} /> Horarios</h2>
          {offline && <p className="hint">Horarios registrados en la última sincronización.</p>}
          {item.hours.length ? <ul className="lined-list">{[...item.hours].sort((a, b) => (a.day + 6) % 7 - (b.day + 6) % 7).map((slot, index) =>
            <li key={index}><span>{weekdays[slot.day]}</span><span>{slot.opens}–{slot.closes}{slot.closes <= slot.opens ? ' (+1 día)' : ''}</span></li>)}</ul> : <p>No informado</p>}
        </section>}
        <p className="hint updated"><CalendarDays size={16} /> Actualizado el {new Date(item.updatedAt).toLocaleDateString('es-CL', { timeZone: item.timezone })}</p>
      </aside>
    </div>
  </div>;
}
