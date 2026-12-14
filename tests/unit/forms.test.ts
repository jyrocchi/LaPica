import { expect, it } from 'vitest';
import { coordinate, establishmentSchema, loginSchema, promotionSchema, reviewSchema, sessionSchema, suggestionSchema, validateImage } from '../../src/utils/forms';

const suggestion = {
  name: 'Mi nueva picá', description: 'Local de comida casera del barrio.', type: 'restaurante',
  categories: ['casera'], region: 'maule', commune: 'molina', position: [-71.282, -35.115], address: 'Sector Centro',
};
it('valida credenciales, contribuciones sin etiquetas y sus mínimos', () => {
  expect(loginSchema.safeParse({ email: 'persona@example.invalid', password: 'cocina2026' }).success).toBe(true);
  expect(loginSchema.safeParse({ email: 'persona', password: '123' }).success).toBe(false);
  expect(suggestionSchema.safeParse(suggestion).success).toBe(true);
  expect(suggestionSchema.safeParse({ ...suggestion, name: '<b>local</b>' }).success).toBe(false);
  expect(suggestionSchema.safeParse({ ...suggestion, categories: [] }).success).toBe(false);
  expect(reviewSchema.safeParse({ rating: 6, text: 'Una reseña' }).success).toBe(false);
});
it('valida coordenadas sin invertir longitud y latitud', () => {
  expect(coordinate.safeParse([-109.35, -27.11]).success).toBe(true);
  expect(coordinate.safeParse([-27.11, -109.35]).success).toBe(false);
  expect(coordinate.safeParse([undefined, -30]).success).toBe(false);
});
it('rechaza precios cruzados y URL de contacto inválidas', () => {
  const input = { ...suggestion, minimumPrice: 5000, maximumPrice: 7000, timezone: 'America/Santiago', menu: [], hours: [],
    phone: '', whatsapp: '', instagram: '', website: '', payments: [], services: [] };
  expect(establishmentSchema.safeParse(input).success).toBe(true);
  expect(establishmentSchema.safeParse({ ...input, maximumPrice: 3000 }).success).toBe(false);
  expect(establishmentSchema.safeParse({ ...input, website: 'javascript:void(0)' }).success).toBe(false);
});
it('rechaza jornadas de más de 24 horas y promociones invertidas', () => {
  const start = '2026-02-01T13:00:00Z';
  expect(sessionSchema.safeParse({ position: suggestion.position, startedAt: start, expiresAt: '2026-02-02T13:01:00Z' }).success).toBe(false);
  expect(promotionSchema.safeParse({ id: 'promo', title: 'Oferta', description: 'Plato de temporada.', startsAt: start, expiresAt: start }).success).toBe(false);
});
it('rechaza formatos no permitidos y archivos demasiado grandes', () => {
  expect(() => validateImage(new File(['<svg/>'], 'image.svg', { type: 'image/svg+xml' }))).toThrow();
  expect(() => validateImage(new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'image.webp', { type: 'image/webp' }))).toThrow();
  expect(() => validateImage(new File(['test'], 'image.avif', { type: 'image/avif' }))).not.toThrow();
});
