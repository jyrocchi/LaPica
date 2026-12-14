import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, LocateFixed, MapPin, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCatalog } from '../app/context';
import { EstablishmentCard, FoodImage } from '../components/establishments/Card';
import { Filters, QuickSearch } from '../components/filters/Filters';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { useDiscovery } from '../features/discovery/queries';
import { useGeo } from '../hooks/useGeo';
import { mapHome, useAppStore } from '../stores/app';
import type { Bounds, Filters as Values, Point } from '../types/domain';
import { effectivePoint, emptyFilters, readFilters, writeFilters } from '../utils/discovery';

const MapView = lazy(() => import('../components/map/MapView'));
const pageSize = 12;
const noItems: NonNullable<ReturnType<typeof useDiscovery>['data']>['items'] = [];
const sheetNames = ['Contraído', 'Intermedio', 'Expandido'];

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);
  const catalog = useCatalog();
  const { place, gps, viewport, setViewport } = useAppStore();
  const geo = useGeo();
  const chosen = catalog.places.find((item) => item.id === filters.commune) ?? catalog.regions.find((item) => item.id === filters.region);
  const center = chosen?.center ?? gps ?? place.center;
  const anchor = center.join(',');
  const home = useMemo(() => mapHome(center, anchor), [center, anchor]);
  const [focus, setFocus] = useState(home);
  const [area, setArea] = useState<{ bounds: Bounds; center: Point; anchor: string }>();
  const [visible, setVisible] = useState<{ bounds: Bounds; anchor: string }>();
  const [selectedId, setSelectedId] = useState('');
  const [sheet, setSheet] = useState(1);
  const [limit, setLimit] = useState(pageSize);
  const dragStart = useRef<number | null>(null);
  const previousAnchor = useRef(anchor);
  const activeArea = area?.anchor === anchor ? area : undefined;
  const effectiveFilters = activeArea ? { ...filters, region: '', commune: '' } : filters;
  const data = useDiscovery({ filters: effectiveFilters, center: activeArea?.center ?? center, bounds: activeArea?.bounds, limit });
  const mapData = useDiscovery({ filters: effectiveFilters, center: activeArea?.center ?? center,
    bounds: visible?.anchor === anchor ? visible.bounds : activeArea?.bounds, limit: 100 });
  const mapItems = mapData.data?.items ?? data.data?.items ?? noItems;
  const selected = mapItems.find((item) => item.id === selectedId) ?? data.data?.items.find((item) => item.id === selectedId);
  const selectedCard = useRef<HTMLDivElement>(null);
  const resultsScroll = useRef<HTMLDivElement>(null);
  const update = useCallback((fields: Partial<Values>, replace = false) => {
    setLimit(pageSize);
    setSelectedId('');
    if ('commune' in fields || 'region' in fields) setArea(undefined);
    setParams((current) => writeFilters({ ...readFilters(current), ...fields }), { replace });
  }, [setParams]);
  const onSearch = useCallback((query: string) => update({ query }, true), [update]);
  useEffect(() => {
    if (previousAnchor.current !== anchor) {
      previousAnchor.current = anchor;
      setFocus(home);
      setSelectedId('');
    }
  }, [anchor, home]);
  useEffect(() => {
    const card = selectedCard.current;
    const scroll = resultsScroll.current;
    if (card && scroll && window.matchMedia('(min-width: 900px)').matches) {
      scroll.scrollTo({ top: card.offsetTop - scroll.offsetTop - 12, behavior: 'instant' });
    }
  }, [selectedId]);
  useEffect(() => {
    if (!selectedId || data.isPlaceholderData) return;
    if (selected && !data.data?.items.some((item) => item.id === selected.id) && (data.data?.total ?? 0) > limit) {
      setLimit((current) => current + pageSize);
    }
  }, [data.data, data.isPlaceholderData, limit, selected, selectedId]);
  function select(id: string, fromList = false) {
    const item = mapItems.find((entry) => entry.id === id) ?? data.data?.items.find((entry) => entry.id === id);
    setSelectedId(id);
    if (fromList && item) {
      setFocus({ ...home, center: effectivePoint(item), zoom: Math.max(viewport?.zoom ?? home.zoom, 16) });
      setSheet(0);
    }
  }
  function clear() { setParams(writeFilters(emptyFilters)); setArea(undefined); setLimit(pageSize); setSelectedId(''); }

  return <section className="explore" data-sheet={sheet} aria-label="Explorar picadas">
    <div className="explore-map">
      <ErrorBoundary fallback={<div className="map-offline"><MapPin size={32} /><h2>El mapa no está disponible</h2><p>Puedes seguir explorando desde el listado.</p></div>}>
        <Suspense fallback={<div className="map-offline" role="status">Cargando mapa…</div>}>
        <MapView items={mapItems} initial={viewport?.anchor === anchor ? viewport : home} focus={focus} user={gps} selected={selected}
          onSelect={(id) => { select(id); setSheet(0); }}
          onMove={(view, bounds) => {
            setViewport({ ...view, anchor });
            setVisible((current) => current?.anchor === anchor && current.bounds.every((value, index) => value === bounds[index]) ? current : { bounds, anchor });
          }}
          onSearch={(bounds, center) => { setArea({ bounds, center, anchor }); setLimit(pageSize); setSelectedId(''); }} />
        </Suspense>
      </ErrorBoundary>
      <button className="icon-button map-locate" type="button" disabled={geo.busy} aria-label="Centrar en mi ubicación"
        onClick={async () => {
          const point = await geo.locate();
          if (point) { setArea(undefined); update({ commune: '', region: '' }); setFocus({ ...home, center: point }); }
        }}><LocateFixed size={22} /></button>
      {geo.error && <div className="map-message" role="alert">{geo.error}</div>}
      {selected && <article className="map-preview" aria-label="Vista previa del local">
        <FoodImage src={selected.images[0]} /><div><small><MapPin size={12} /> {catalog.places.find((item) => item.id === selected.commune)?.name}</small>
          <h2>{selected.name}</h2><Link className="text-button" to={`/local/${selected.slug}`} state={{ backTo: `/explorar?${params}` }}>Ver ficha <ArrowRight size={16} /></Link></div>
        <button className="icon-button" type="button" aria-label="Cerrar vista previa" onClick={() => setSelectedId('')}><X size={18} /></button>
      </article>}
    </div>
    <div className="explore-results" data-sheet={sheet}>
      <div className="sheet-control">
        <button type="button" aria-label={`Cambiar altura de resultados. Estado: ${sheetNames[sheet]}`} className="sheet-grip"
          onPointerDown={(event) => { dragStart.current = event.clientY; event.currentTarget.setPointerCapture(event.pointerId); }}
          onPointerCancel={() => { dragStart.current = null; }}
          onPointerUp={(event) => {
            if (dragStart.current === null) return;
            const delta = event.clientY - dragStart.current;
            dragStart.current = null;
            if (Math.abs(delta) > 22) setSheet((value) => Math.max(0, Math.min(2, value + (delta < 0 ? 1 : -1))));
            else setSheet((value) => value === 2 ? 0 : value + 1);
          }}
          onClick={(event) => { if (!event.detail) setSheet((value) => value === 2 ? 0 : value + 1); }}><span /></button>
        <button className="icon-button" type="button" aria-label="Contraer resultados" disabled={sheet === 0} onClick={() => setSheet(sheet - 1)}><ChevronDown size={19} /></button>
        <span>{data.data?.total ?? 0} picadas</span>
        <button className="icon-button" type="button" aria-label="Expandir resultados" disabled={sheet === 2} onClick={() => setSheet(sheet + 1)}><ChevronUp size={19} /></button>
      </div>
      <div className="explore-scroll" ref={resultsScroll}>
        <div className="explore-controls">
          <p className="eyebrow"><MapPin size={15} /> EL HAMBRE TIENE MAPA</p>
          <h1>Explora las picadas</h1>
          <QuickSearch value={filters.query} onSearch={onSearch} />
          <Filters filters={filters} update={update} clear={clear} hasCenter={Boolean(center)} />
        </div>
        {data.isPending && <Skeleton />}
        {data.isError && <div><Empty error title="No pudimos cargar el listado" text="Revisa tu conexión y vuelve a intentarlo." /><button type="button" className="button secondary" onClick={() => void data.refetch()}>Volver a intentar</button></div>}
        {data.data && <>
          <p className="results-count" role="status">{data.data.total} {data.data.total === 1 ? 'establecimiento' : 'establecimientos'}{activeArea ? ' en esta zona' : ''}</p>
          {data.data.total === 0 && <Empty title="No hay picadas con esos filtros" text="Prueba con otra búsqueda o limpia los filtros." />}
          <div className="explore-list">{data.data.items.map((item) => <div key={item.id} ref={selectedId === item.id ? selectedCard : undefined}>
            <EstablishmentCard item={item} compact selected={selectedId === item.id} onSelect={() => select(item.id, true)} />
          </div>)}</div>
          {data.data.total > limit && <button type="button" className="button secondary more-results" onClick={() => setLimit(limit + pageSize)}>Cargar más picadas</button>}
          {!!data.data.total && <p className="hint">Las distancias son aproximadas y en línea recta.</p>}
        </>}
      </div>
    </div>
  </section>;
}
