import { z } from 'zod';
import { payments, services } from '../data/catalog';

const noMarkup = (value: string) => !/[<>]/.test(value);
export const plainText = (min: number, max: number) => z.string().trim()
  .min(min, `Escribe al menos ${min} caracteres.`)
  .max(max, `El máximo es de ${max} caracteres.`)
  .refine(noMarkup, 'Usa texto simple, sin etiquetas HTML.');
export const coordinate = z.tuple([
  z.number().min(-180, 'Longitud fuera de rango.').max(180, 'Longitud fuera de rango.'),
  z.number().min(-90, 'Latitud fuera de rango.').max(90, 'Latitud fuera de rango.'),
]);
export const loginSchema = z.object({
  email: z.email('Ingresa un correo válido.').max(254),
  password: z.string().min(8, 'Usa al menos 8 caracteres.').max(128),
});
export const contributionSchema = z.object({
  rut: z.string().trim().max(20, 'Ingresa un RUT válido.').transform((value) => value.replace(/[\s.-]/g, '').toUpperCase())
    .refine((value) => {
      if (!/^[1-9][0-9]{0,7}[0-9K]$/.test(value)) return false;
      const digits = [...value.slice(0, -1)].reverse();
      const sum = digits.reduce((total, digit, index) => total + Number(digit) * (2 + index % 6), 0);
      const check = (11 - sum % 11) % 11;
      return value.at(-1) === (check === 10 ? 'K' : String(check));
    }, 'Ingresa un RUT válido.'),
  name: plainText(2, 80),
  company: plainText(2, 120),
  reason: plainText(10, 1200),
});
export const suggestionSchema = z.object({
  name: plainText(3, 100), description: plainText(10, 1200),
  type: z.string().min(1, 'Elige un tipo de local.'),
  categories: z.array(z.string()).min(1, 'Elige al menos una categoría.').max(18),
  region: z.string().min(1, 'Elige una región.'), commune: z.string().min(1, 'Elige una comuna.'),
  address: plainText(0, 180), position: coordinate,
});
const price = z.number().int().min(0).max(1_000_000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Ingresa una hora válida.');
const phone = z.string().trim().regex(/^(?:\+?[0-9 ()-]{7,20})?$/, 'Ingresa un teléfono válido.');
const website = z.string().trim().max(300).refine((url) => !url || /^https:\/\/[^/\s.]+(?:\.[^/\s.]+)+(?:\/\S*)?$/i.test(url), 'Usa una URL https:// válida.');
export const establishmentSchema = suggestionSchema.extend({
  minimumPrice: price.nullable(), maximumPrice: price.nullable(),
  hours: z.array(z.object({ day: z.number().int().min(0).max(6), opens: time, closes: time })).max(35),
  menu: z.array(z.object({ name: plainText(2, 100), price })).max(50),
  phone, whatsapp: phone, instagram: website, website,
  payments: z.array(z.enum(payments as [string, ...string[]])).max(payments.length),
  services: z.array(z.enum(services as [string, ...string[]])).max(services.length),
  timezone: z.string().refine((zone) => {
    try { new Intl.DateTimeFormat('es-CL', { timeZone: zone }); return true; } catch { return false; }
  }, 'Elige una zona horaria válida.'),
}).refine((data) => data.maximumPrice === null || data.minimumPrice === null || data.maximumPrice >= data.minimumPrice, {
  path: ['maximumPrice'], message: 'El máximo debe ser mayor o igual al mínimo.',
});
export const reviewSchema = z.object({ rating: z.number().int().min(1).max(5), text: plainText(5, 1000) });
export const reportSchema = z.object({ reason: plainText(8, 700) });
export const sessionSchema = z.object({
  position: coordinate, startedAt: z.iso.datetime(), expiresAt: z.iso.datetime(), event: z.boolean().optional(),
}).refine((data) => Date.parse(data.expiresAt) > Date.parse(data.startedAt) &&
  Date.parse(data.expiresAt) - Date.parse(data.startedAt) <= 86_400_000, 'La jornada debe durar hasta 24 horas.');
export const promotionSchema = z.object({
  id: z.string(), title: plainText(3, 100), description: plainText(5, 500), startsAt: z.iso.datetime(), expiresAt: z.iso.datetime(),
}).refine((data) => Date.parse(data.expiresAt) > Date.parse(data.startsAt), { path: ['expiresAt'], message: 'El término debe ser posterior al inicio.' });
export const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
export function validateImage(image: File) {
  if (!imageTypes.includes(image.type) || image.size === 0 || image.size > 4 * 1024 * 1024) {
    throw new Error('Elige una imagen JPEG, PNG, WebP o AVIF de hasta 4 MB.');
  }
}
