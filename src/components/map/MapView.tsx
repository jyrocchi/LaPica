import { useEffect, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource, type Map as MapInstance } from 'maplibre-gl';
import type { FeatureCollection, Point as GeoPoint } from 'geojson';
import { MapPin, Minus, Plus, ScanSearch } from 'lucide-react';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Bounds, Establishment, Point } from '../../types/domain';
import { effectivePoint } from '../../utils/discovery';
import { live } from '../../repositories';
import { useTheme, type Theme } from '../../stores/theme';
import { schematicColors, schematicStyle } from './schematic';

type View = { center: Point; zoom: number };
type Props = {
  items: Establishment[]; initial: View; focus: View; user?: Point; selected?: Establishment;
  onSelect: (id: string) => void; onMove: (view: View, bounds: Bounds) => void; onSearch: (bounds: Bounds, center: Point) => void;
};
const sourceId = 'establishments';
const empty: FeatureCollection<GeoPoint> = { type: 'FeatureCollection', features: [] };
const customStyle = import.meta.env.VITE_MAP_STYLE_URL?.trim();
const customDarkStyle = import.meta.env.VITE_MAP_DARK_STYLE_URL?.trim();
const defaultProvider = live && !customStyle;
const lightStyle = customStyle || (defaultProvider ? 'https://tiles.openfreemap.org/styles/positron' : '');
const darkStyle = customDarkStyle || (defaultProvider ? 'https://tiles.openfreemap.org/styles/dark' : lightStyle);
const styleFor = (theme: Theme) => theme === 'dark' ? darkStyle : lightStyle;
const typeColors: Record<string, string> = { carrito: '#ab3920', 'food-truck': '#874968', cafeteria: '#795031', restaurante: '#d54219', feria: '#317157', mercado: '#356583', patio: '#9b5621', rapida: '#b23d4c', emprendimiento: '#63548f' };

function getBounds(map: MapInstance): Bounds {
  const bounds = map.getBounds();
  const wrap = (longitude: number) => ((longitude + 180) % 360 + 360) % 360 - 180;
  const world = bounds.getEast() - bounds.getWest() >= 360;
  return [world ? -180 : wrap(bounds.getWest()), bounds.getSouth(), world ? 180 : wrap(bounds.getEast()), bounds.getNorth()];
}
function mapFeatures(items: Establishment[]): FeatureCollection<GeoPoint> {
  const now = Date.now();
  return { type: 'FeatureCollection', features: items.map((item) => ({
    type: 'Feature', id: item.id, geometry: { type: 'Point', coordinates: effectivePoint(item, now) },
    properties: { id: item.id, color: typeColors[item.type] ?? '#b33918' },
  })) };
}

function icon() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 42;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = 'black';
  ctx.beginPath(); ctx.arc(21, 17, 15, Math.PI * .75, Math.PI * 2.25);
  ctx.lineTo(21, 39); ctx.closePath(); ctx.fill();
  const image = ctx.getImageData(0, 0, 42, 42);
  // Encode a signed distance field so MapLibre can tint the marker by type.
  for (let y = 0; y < 42; y++) for (let x = 0; x < 42; x++) {
    const index = (y * 42 + x) * 4 + 3;
    const inside = image.data[index] >= 128;
    let distance = 7;
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
      const px = x + dx;
      const py = y + dy;
      const opposite = px >= 0 && px < 42 && py >= 0 && py < 42 && image.data[(py * 42 + px) * 4 + 3] >= 128;
      if (opposite !== inside) distance = Math.min(distance, Math.hypot(dx, dy));
    }
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, Math.min(1, .75 + (inside ? distance : -distance) / 8))})`;
    ctx.clearRect(x, y, 1, 1);
    ctx.fillRect(x, y, 1, 1);
  }
  return ctx.getImageData(0, 0, 42, 42);
}

function addLayers(map: MapInstance) {
  map.addSource(sourceId, { type: 'geojson', data: empty, cluster: true, clusterMaxZoom: 16, clusterRadius: 42 });
  map.addSource('lapica-user', { type: 'geojson', data: empty });
  map.addImage('lapica-pin', icon(), { sdf: true });
  map.addLayer({ id: 'lapica-clusters', type: 'circle', source: sourceId, filter: ['has', 'point_count'],
    paint: { 'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 30, 27], 'circle-color': '#b33918', 'circle-stroke-width': 3, 'circle-stroke-color': '#fff8f0' } });
  for (const count of '0123456789') {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'white';
    context.font = 'bold 24px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(count, 16, 17);
    map.addImage(`lapica-digit-${count}`, context.getImageData(0, 0, 32, 32), { pixelRatio: 2 });
  }
  for (let place = 0; place < 3; place++) {
    const power = 10 ** place;
    map.addLayer({ id: `lapica-count-${place}`, type: 'symbol', source: sourceId,
      filter: ['all', ['has', 'point_count'], ['>=', ['get', 'point_count'], power]],
      layout: {
        'icon-image': ['concat', 'lapica-digit-', ['to-string', ['%', ['floor', ['/', ['get', 'point_count'], power]], 10]]],
        'icon-offset': ['case', ['>=', ['get', 'point_count'], 100], ['literal', [(1 - place) * 8, 0]],
          ['>=', ['get', 'point_count'], 10], ['literal', [(0.5 - place) * 8, 0]], ['literal', [0, 0]]],
        'icon-allow-overlap': true, 'icon-ignore-placement': true,
      },
    });
  }
  map.addLayer({ id: 'lapica-pins', type: 'symbol', source: sourceId, filter: ['!', ['has', 'point_count']],
    layout: { 'icon-image': 'lapica-pin', 'icon-size': .82, 'icon-anchor': 'bottom', 'icon-allow-overlap': true },
    paint: { 'icon-color': ['get', 'color'], 'icon-halo-color': '#fff8f0', 'icon-halo-width': 1.5 },
  });
  map.addLayer({ id: 'lapica-pin-dot', type: 'circle', source: sourceId, filter: ['!', ['has', 'point_count']],
    paint: { 'circle-radius': 3, 'circle-color': '#fff8f0', 'circle-translate': [0, -18] },
  });
  map.addLayer({ id: 'lapica-user', type: 'circle', source: 'lapica-user',
    paint: { 'circle-color': '#2876d2', 'circle-radius': 8, 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
}

export default function MapView(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapInstance>(null);
  const latest = useRef(props);
  latest.current = props;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [schematic, setSchematic] = useState(!lightStyle);
  const theme = useTheme((state) => state.resolved);
  const previousFocus = useRef(props.focus);
  const fallbackView = useRef<View | undefined>(undefined);
  const changeBasemap = useRef<((style: string) => void) | undefined>(undefined);
  const { focus, items, user, selected, onSearch } = props;
  useEffect(() => {
    let map: MapInstance | undefined;
    let loadTimer: number | undefined;
    let moveTimer: number | undefined;
    let stopped = false;
    let idle = false;
    const fail = () => {
      if (stopped) return;
      if (schematic) {
        setFailed(true);
        return;
      }
      if (map) {
        const center = map.getCenter().wrap();
        fallbackView.current = { center: [center.lng, center.lat], zoom: map.getZoom() };
      }
      setSchematic(true);
    };
    setReady(false);
    setFailed(false);
    try {
      const initialTheme = useTheme.getState().resolved;
      let currentStyle = styleFor(initialTheme);
      const instance = new maplibregl.Map({
        container: host.current!, style: schematic ? schematicStyle(initialTheme) : currentStyle,
        ...(fallbackView.current ?? latest.current.initial), minZoom: 3, maxZoom: 19, attributionControl: { compact: true },
        dragRotate: false, pitchWithRotate: false, touchPitch: false,
      });
      map = instance;
      mapRef.current = instance;
      map.getCanvas().setAttribute('aria-label', 'Mapa interactivo de picadas');
      map.keyboard.disableRotation();
      function publishViewport() {
        const current = instance.getCenter().wrap();
        latest.current.onMove({ center: [current.lng, current.lat], zoom: instance.getZoom() }, getBounds(instance));
      }
      loadTimer = window.setTimeout(fail, 9000);
      changeBasemap.current = (style) => {
        if (schematic || style === currentStyle) return;
        currentStyle = style;
        idle = false;
        setReady(false);
        window.clearTimeout(loadTimer);
        loadTimer = window.setTimeout(fail, 9000);
        instance.setStyle(style, { diff: false });
      };
      map.on('style.load', () => {
        try {
          addLayers(instance);
          (instance.getSource(sourceId) as GeoJSONSource).setData(mapFeatures(latest.current.items));
          publishViewport();
          if (schematic) { window.clearTimeout(loadTimer); setReady(true); }
        } catch { fail(); }
      });
      map.on('idle', () => {
        if (!schematic && !idle && instance.getLayer('lapica-pins')) {
          idle = true;
          window.clearTimeout(loadTimer);
          setReady(true);
        }
      });
      map.on('error', ({ error }) => { if (error.name !== 'AbortError' && (!idle || !schematic)) fail(); });
      map.on('webglcontextlost', fail);
      map.on('moveend', () => {
        window.clearTimeout(moveTimer);
        moveTimer = window.setTimeout(publishViewport, 280);
      });
      map.on('click', 'lapica-pins', (event) => {
        const id = event.features?.[0]?.properties.id;
        if (typeof id === 'string') latest.current.onSelect(id);
      });
      map.on('click', 'lapica-clusters', (event) => {
        const cluster = event.features?.[0];
        if (cluster?.geometry.type !== 'Point') return;
        const center = cluster.geometry.coordinates as Point;
        void (instance.getSource(sourceId) as GeoJSONSource).getClusterExpansionZoom(cluster.properties.cluster_id as number)
          .then((zoom) => { if (!stopped) instance.easeTo({ center, zoom, duration: 280 }); }).catch(() => {});
      });
      for (const layer of ['lapica-pins', 'lapica-clusters']) {
        map.on('mouseenter', layer, () => { instance.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', layer, () => { instance.getCanvas().style.cursor = ''; });
      }
    } catch {
      fail();
      return;
    }
    return () => {
      stopped = true;
      window.clearTimeout(loadTimer);
      window.clearTimeout(moveTimer);
      map?.remove();
      mapRef.current = null;
      changeBasemap.current = undefined;
    };
  }, [schematic]);
  useEffect(() => {
    if (!schematic) {
      changeBasemap.current?.(styleFor(theme));
      return;
    }
    const map = mapRef.current;
    if (!ready || !map?.getLayer('schematic-lines')) return;
    const colors = schematicColors(theme);
    map.setPaintProperty('background', 'background-color', colors.background);
    map.setPaintProperty('parks', 'circle-color', colors.parks);
    map.setPaintProperty('schematic-outline', 'line-color', colors.outline);
    map.setPaintProperty('schematic-lines', 'line-color', colors.streets);
  }, [ready, schematic, theme]);
  useEffect(() => {
    const map = mapRef.current;
    const source = map?.getSource(sourceId) as GeoJSONSource | undefined;
    if (!ready || !source || !map) return;
    source.setData(mapFeatures(items));
    (map.getSource('lapica-user') as GeoJSONSource).setData(user ? {
      type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: user } }],
    } : empty);
  }, [items, ready, user]);
  useEffect(() => {
    if (!ready || previousFocus.current === focus) return;
    previousFocus.current = focus;
    mapRef.current?.easeTo({ ...focus, duration: 280 });
  }, [focus, ready]);
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !selected) return;
    const element = document.createElement('div');
    element.className = 'selected-map-pin';
    element.setAttribute('aria-hidden', 'true');
    const marker = new maplibregl.Marker({ element, anchor: 'bottom' }).setLngLat(effectivePoint(selected)).addTo(map);
    return () => { marker.remove(); };
  }, [ready, selected]);

  function searchArea() {
    const map = mapRef.current;
    if (!map || !ready) return;
    onSearch(getBounds(map), [map.getCenter().wrap().lng, map.getCenter().lat]);
  }
  return <div className="map-view">
    <div ref={host} className="map-host" />
    {failed ? <div className="map-offline"><MapPin size={35} /><h2>El mapa no está disponible</h2>
      <p>Puedes seguir explorando desde el listado.</p></div> : <>
      {!ready && <div className="map-loading" role="status">Cargando mapa…</div>}
      {schematic && <span className="map-label">Mapa esquemático · Sin calles reales</span>}
      <button type="button" className="button map-search" disabled={!ready} onClick={searchArea}><ScanSearch size={17} /> Buscar en esta zona</button>
      <div className="map-zoom">
        <button type="button" className="icon-button" aria-label="Acercar mapa" disabled={!ready} onClick={() => mapRef.current?.zoomIn({ duration: 240 })}><Plus size={19} /></button>
        <button type="button" className="icon-button" aria-label="Alejar mapa" disabled={!ready} onClick={() => mapRef.current?.zoomOut({ duration: 240 })}><Minus size={19} /></button>
      </div>
    </>}
  </div>;
}
