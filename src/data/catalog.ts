import type { Catalog, Point } from '../types/domain';
import communes from './communes.json';

export const foodCategories = [
  ['completos', 'Completos', '🌭'], ['hamburguesas', 'Hamburguesas', '🍔'],
  ['pizzas', 'Pizzas', '🍕'], ['sushi', 'Sushi', '🍣'], ['papas', 'Papas fritas', '🍟'],
  ['empanadas', 'Empanadas', '🥟'], ['sandwiches', 'Sándwiches', '🥪'], ['pollos', 'Pollos', '🍗'],
  ['chilena', 'Comida chilena', '🍲'], ['casera', 'Comida casera', '🍛'], ['mexicana', 'Comida mexicana', '🌮'],
  ['asiatica', 'Comida asiática', '🍜'], ['vegetariana', 'Comida vegetariana', '🥗'], ['vegana', 'Comida vegana', '🌱'],
  ['cafeteria', 'Cafetería', '☕'], ['pasteleria', 'Pastelería', '🍰'], ['helados', 'Helados', '🍦'], ['otros', 'Otros', '🍴'],
];
const typeEntries = [
  ['restaurante', 'Restaurante'], ['carrito', 'Carrito de comida'], ['food-truck', 'Food truck'],
  ['cafeteria', 'Cafetería'], ['emprendimiento', 'Emprendimiento gastronómico'], ['feria', 'Feria gastronómica'],
  ['mercado', 'Mercado'], ['patio', 'Patio de comidas'], ['rapida', 'Local de comida rápida'],
];
const regionEntries: [string, string, Point][] = [
  ['arica', 'Arica y Parinacota', [-70.3126, -18.4783]], ['tarapaca', 'Tarapacá', [-70.1357, -20.2141]],
  ['antofagasta', 'Antofagasta', [-70.3975, -23.6509]], ['atacama', 'Atacama', [-70.3314, -27.3668]],
  ['coquimbo', 'Coquimbo', [-71.252, -29.9027]], ['valparaiso', 'Valparaíso', [-71.6127, -33.0472]],
  ['metropolitana', 'Metropolitana de Santiago', [-70.6483, -33.4489]], ['ohiggins', 'O’Higgins', [-70.7444, -34.1708]],
  ['maule', 'Maule', [-71.6554, -35.4264]], ['nuble', 'Ñuble', [-72.1034, -36.6066]],
  ['biobio', 'Biobío', [-73.0498, -36.8269]], ['araucania', 'La Araucanía', [-72.5984, -38.7359]],
  ['rios', 'Los Ríos', [-73.2459, -39.8142]], ['lagos', 'Los Lagos', [-72.9424, -41.4689]],
  ['aysen', 'Aysén', [-72.0662, -45.5752]], ['magallanes', 'Magallanes y la Antártica Chilena', [-70.9171, -53.1638]],
];
function envNumber(value: string | undefined, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  return value?.trim() && Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}
export const defaultCenter: Point = [
  envNumber(import.meta.env.VITE_DEFAULT_LNG, -71.282, -180, 180),
  envNumber(import.meta.env.VITE_DEFAULT_LAT, -35.115, -90, 90),
];
export const defaultZoom = envNumber(import.meta.env.VITE_DEFAULT_ZOOM, 13, 2, 20);
const places = communes.map(({ id, name, region, center }) => ({ id, name, region, center: [center[0], center[1]] as Point }));
export const pilotPlaces = ['molina', 'curico', 'talca'].map((id) => places.find((place) => place.id === id)!);
export const catalog: Catalog = {
  categories: foodCategories.map(([id, name]) => ({ id, name })),
  types: typeEntries.map(([id, name]) => ({ id, name })),
  regions: regionEntries.map(([id, name, center]) => ({ id, name, center })),
  places,
};
export const payments = ['Efectivo', 'Débito', 'Crédito', 'Transferencia'];
export const services = ['Consumo en local', 'Retiro'];
