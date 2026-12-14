import type { FeatureCollection, LineString, Point } from 'geojson';
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';
import { pilotPlaces } from '../../data/catalog';
import type { Theme } from '../../stores/theme';

export function schematicColors(theme: Theme) {
  const dark = theme === 'dark';
  return {
    background: dark ? '#24251f' : '#eeeade',
    parks: dark ? '#303b2b' : '#dbe4cb',
    outline: dark ? '#33312b' : '#dcd1c1',
    streets: ['case', ['get', 'main'], dark ? '#71604a' : '#fff5dd', dark ? '#51483b' : '#fffaf1'] satisfies ExpressionSpecification,
  };
}

export function schematicStyle(theme: Theme): StyleSpecification {
  const colors = schematicColors(theme);
  const streets: FeatureCollection<LineString> = { type: 'FeatureCollection', features: [] };
  const places: FeatureCollection<Point> = { type: 'FeatureCollection', features: [] };
  for (const place of pilotPlaces) {
    const [lng, lat] = place.center;
    for (let line = -11; line <= 11; line++) {
      const offset = line * .00175;
      streets.features.push(
        { type: 'Feature', properties: { main: line % 5 === 0 }, geometry: { type: 'LineString', coordinates: [[lng - .021, lat + offset - .004], [lng + .021, lat + offset + .004]] } },
        { type: 'Feature', properties: { main: line % 5 === 0 }, geometry: { type: 'LineString', coordinates: [[lng + offset + .004, lat - .021], [lng + offset - .004, lat + .021]] } },
      );
    }
    places.features.push({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: place.center } });
  }
  return {
    version: 8,
    sources: { schematic: { type: 'geojson', data: streets, attribution: '© LaPicá · Esquema de referencia' }, places: { type: 'geojson', data: places } },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': colors.background } },
      { id: 'parks', type: 'circle', source: 'places', paint: { 'circle-color': colors.parks, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 9, 15, 220], 'circle-opacity': .75 } },
      { id: 'schematic-outline', type: 'line', source: 'schematic', minzoom: 10, paint: { 'line-color': colors.outline, 'line-width': ['case', ['get', 'main'], 7, 3.5] } },
      { id: 'schematic-lines', type: 'line', source: 'schematic', minzoom: 10, paint: { 'line-color': colors.streets, 'line-width': ['case', ['get', 'main'], 5.5, 2.25] } },
    ],
  };
}
