import { describe, expect, it } from 'vitest';
import { seedEstablishments } from '../../src/data/demo';
import { catalog } from '../../src/data/catalog';
import { discover, effectivePoint, emptyFilters, haversine, isOpen, isPromotionActive, money, readFilters, serviceStatus, writeFilters } from '../../src/utils/discovery';
import type { Filters } from '../../src/types/domain';

const now = Date.parse('2026-03-15T16:00:00Z');
const items = seedEstablishments(now);
const origin = items[0].position;
function search(fields: Partial<Filters>) {
  return discover(items, { filters: { ...emptyFilters, ...fields }, center: origin }, now);
}

describe('búsqueda y distancias', () => {
  it('usa longitud, latitud y devuelve kilómetros de línea recta', () => {
    expect(haversine([0, 0], [0, 0])).toBe(0);
    expect(haversine([0, 60], [1, 60])).toBeCloseTo(55.597, 2);
    expect(haversine(origin, items[20].position)).toBeGreaterThan(10);
  });
  it('filtra por categoría, presupuesto y ubicación de forma combinable', () => {
    const result = search({ category: 'completos', budget: 5000, radius: 5, commune: 'molina' });
    expect(result.total).toBe(1);
    expect(result.items[0].name).toBe('El Italiano del Maule');
    expect(search({ category: 'pasteleria', commune: 'molina' }).total).toBe(2);
  });
  it('ignora mayúsculas y acentos de nombres, ubicaciones y categorías', () => {
    expect(search({ query: 'CAFE cUrIcO' }).items[0].name).toBe('Café del Encuentro Curicó');
    expect(search({ query: 'COMIDA CHILENA talca' }).total).toBe(1);
  });
  it('ordena y mantiene una paginación estable', () => {
    const cheapest = search({ sort: 'price-asc' }).items;
    const priciest = search({ sort: 'price-desc' }).items;
    const recent = search({ sort: 'recent' }).items;
    expect(cheapest[0].minimumPrice).toBeLessThan(priciest[0].minimumPrice!);
    expect(recent[0].createdAt >= recent[1].createdAt).toBe(true);
    expect(search({ sort: 'near' }).items[0].id).toBe(items[0].id);
    expect(discover(items, { filters: { ...emptyFilters, sort: 'recent' }, offset: 1, limit: 1 }, now).items[0].id).toBe(recent[1].id);
  });
  it('aplica límites del área visible y descarta datos no publicados', () => {
    const nearby = discover(items, { filters: emptyFilters, bounds: [-71.3, -35.13, -71.27, -35.10] }, now);
    expect(nearby.total).toBe(19);
    expect(nearby.items.every((item) => item.commune === 'molina' && item.publication === 'published')).toBe(true);
    expect(discover(items, { filters: { ...emptyFilters, radius: 1 } }, now).total).toBe(57);
  });
  it('serializa los filtros y descarta valores inválidos', () => {
    const filters = { ...emptyFilters, query: 'sándwich', promotion: true, budget: 8000, radius: 5 };
    expect(readFilters(writeFilters(filters))).toEqual(filters);
    expect(readFilters(new URLSearchParams('distancia=1000&orden=constructor')).radius).toBeUndefined();
  });
  it('tiene 60 datos reproducibles y cobertura de las 16 regiones', () => {
    expect(items).toHaveLength(60);
    expect(seedEstablishments(now)).toEqual(items);
    expect(catalog.regions).toHaveLength(16);
    expect(catalog.places).toHaveLength(346);
  });
});

describe('vigencia, horarios y moneda', () => {
  const fixed = { ...items[1], hours: [{ day: 1, opens: '10:00', closes: '17:00' }] };
  it('calcula atención y próxima apertura en el horario del negocio', () => {
    expect(isOpen(fixed, Date.parse('2026-03-16T14:00:00Z'))).toBe(true);
    expect(serviceStatus(fixed, Date.parse('2026-03-16T12:30:00Z'))).toBe('Próxima apertura');
    expect(serviceStatus(fixed, Date.parse('2026-03-16T20:00:00Z'))).toBe('Cerrado');
    expect(serviceStatus({ ...fixed, hours: [] }, now)).toBe('Sin confirmar');
  });
  it('conserva una jornada fija después de medianoche en Santiago', () => {
    const night = { ...fixed, hours: [{ day: 1, opens: '18:00', closes: '02:00' }] };
    expect(isOpen(night, Date.parse('2026-03-17T04:59:00Z'))).toBe(true);
    expect(isOpen(night, Date.parse('2026-03-17T05:00:00Z'))).toBe(false);
  });
  it('deja de mostrar jornada y coordenadas activas al vencer o finalizar', () => {
    const active = items[0];
    const expired = items[7];
    expect(isOpen(active, now)).toBe(true);
    expect(effectivePoint(active, now)).toEqual(active.session?.position);
    expect(isOpen(active, Date.parse(active.session!.expiresAt))).toBe(false);
    expect(effectivePoint(expired, now)).toEqual(expired.position);
    expect(isOpen({ ...active, session: { ...active.session!, endedAt: new Date(now).toISOString() } }, now)).toBe(false);
  });
  it('valida la ventana de promociones con fin exclusivo', () => {
    expect(isPromotionActive(items[0].promotions[0], now)).toBe(true);
    expect(isPromotionActive(items[16].promotions[0], now)).toBe(false);
    expect(isPromotionActive(items[0].promotions[0], Date.parse(items[0].promotions[0].expiresAt))).toBe(false);
  });
  it('formatea CLP con miles por punto y sin decimales', () => {
    expect(money(12345)).toBe('$12.345');
    expect(money(8000)).toBe('$8.000');
  });
});
