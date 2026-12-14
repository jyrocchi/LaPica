import { pilotPlaces } from './catalog';
import { slugify } from '../utils/discovery';
import type { Establishment, Point, Profile, Role, Suggestion } from '../types/domain';

export const demoProfiles: Record<Role, Profile> = {
  usuario: { id: 'demo-user', name: 'Fran', email: 'fran@example.invalid', role: 'usuario', plan: 'gratis' },
  propietario: { id: 'demo-owner', name: 'Alex', email: 'alex@example.invalid', role: 'propietario', plan: 'premium' },
  administrador: { id: 'demo-admin', name: 'Dani', email: 'dani@example.invalid', role: 'administrador', plan: 'gratis' },
};
const concepts = [
  ['El Italiano del Maule', 'completos', 'carrito', 'completo'],
  ['La Esquina Burger', 'hamburguesas', 'rapida', 'burger'],
  ['Sushi del Valle', 'sushi', 'restaurante', 'sushi'],
  ['El Rincón de la Empanada', 'empanadas', 'emprendimiento', 'empanada'],
  ['Sabor Sobre Ruedas', 'hamburguesas', 'food-truck', 'burger'],
  ['Café del Encuentro', 'cafeteria', 'cafeteria', 'cafe'],
  ['La Picá Campesina', 'chilena', 'restaurante', 'chilena'],
  ['Papas al Paso', 'papas', 'carrito', 'fries'],
  ['Don Completo', 'completos', 'carrito', 'completo'],
  ['La Terraza del Sabor', 'pizzas', 'restaurante', 'pizza'],
  ['Pan y Cordillera', 'sandwiches', 'mercado', 'burger'],
  ['Brasas de la Plaza', 'pollos', 'rapida', 'chilena'],
  ['La Olla de la Abuela', 'casera', 'feria', 'chilena'],
  ['Taco de Barrio', 'mexicana', 'food-truck', 'chilena'],
  ['Wok del Maule', 'asiatica', 'patio', 'sushi'],
  ['Verde y Sabroso', 'vegetariana', 'restaurante', 'chilena'],
  ['Huerta al Paso', 'vegana', 'emprendimiento', 'chilena'],
  ['Miga y Canela', 'pasteleria', 'cafeteria', 'cafe'],
  ['Helado de Patio', 'helados', 'emprendimiento', ''],
  ['La Mesa Viajera', 'otros', 'feria', ''],
];
const sampleDescriptions: Record<string, string> = {
  completos: 'Completos bien cargados, con pan calentito, palta cremosa y el toque casero de siempre.',
  hamburguesas: 'Hamburguesas jugosas a la plancha, papas crujientes y salsas hechas en casa.',
  sushi: 'Rolls frescos, bocados calientes y combinaciones para compartir.',
  empanadas: 'Empanadas de masa dorada, con rellenos de temporada y el clásico pino chileno.',
  cafeteria: 'Café de especialidad, repostería casera y una pausa rica en el barrio.',
};
const relativeIso = (base: number, hours: number) => new Date(base + hours * 3_600_000).toISOString();
export function seedEstablishments(now = Date.now()): Establishment[] {
  return pilotPlaces.flatMap((place, city) => concepts.map(([concept, category, type, image], index) => {
    const id = `demo-${city}-${index}`;
    const name = city ? `${concept} ${place.name}` : concept;
    const mobile = ['carrito', 'food-truck'].includes(type);
    const position: Point = [
      place.center[0] + (index === 0 ? 0 : (index % 5 - 2) * .0034 + (index % 2) * .00008),
      place.center[1] + (index === 0 ? 0 : (Math.floor(index / 5) - 1) * .0035 + index % 3 * .00021),
    ];
    const minimumPrice = 3000 + (index % 9) * 750;
    return {
      id, name, slug: slugify(name), type, region: place.region, commune: place.id, position,
      businessUntil: index === 18 ? null : '2099-01-01T00:00:00Z',
      timezone: 'America/Santiago', address: `Sector ${['Centro', 'Estación', 'Plaza', 'Barrio Norte'][index % 4]}, ${place.name} (referencia DEMO)`,
      description: sampleDescriptions[category] ?? 'Sabores de barrio, preparaciones de temporada y porciones para disfrutar con calma.',
      categories: [category, ...(index === 5 ? ['pasteleria'] : index === 16 ? ['vegetariana'] : [])],
      minimumPrice, maximumPrice: minimumPrice + 3500, images: image ? [`/images/${image}.webp`] : [],
      hours: mobile || index === 18 ? [] : Array.from({ length: 7 }, (_, day) => ({
        day, opens: index === 9 ? '18:00' : index === 14 ? '02:00' : '08:00',
        closes: index === 9 ? '02:00' : index === 14 ? '03:00' : '23:30',
      })),
      mobile, verified: index % 3 === 0, publication: index === 19 ? 'pending' : 'published',
      phone: '', whatsapp: '', instagram: '', website: '',
      payments: index % 2 ? ['Efectivo', 'Débito', 'Crédito'] : ['Efectivo', 'Transferencia'],
      services: mobile ? ['Retiro'] : ['Consumo en local', 'Retiro'],
      keywords: ['picada', 'barrio', place.name],
      menu: [{ name: 'Especial de la casa', price: minimumPrice }, { name: 'Combo del barrio', price: minimumPrice + 2000 }],
      promotions: index % 4 === 0 ? [{
        id: `${id}-promo`, title: 'Combo a precio de picá', description: 'Pregunta por el combo del día en el local.',
        startsAt: relativeIso(now, -24), expiresAt: relativeIso(now, index === 16 ? -1 : 24 * 30),
      }] : [],
      reviews: index >= 17 ? [] : Array.from({ length: index % 4 + 2 }, (_, review) => ({
        id: `${id}-review-${review}`, userId: `seed-${review}`, author: ['Vale', 'Nico', 'Cami', 'Javi', 'Dani'][review],
        rating: (index + review) % 4 === 2 ? 4 : 5,
        text: ['¡Muy rico! Volvería por el especial de la casa.', 'Buena atención y porciones generosas.', 'Una buena picá para compartir.', 'Me gustó la atención.', 'Porciones bien generosas.'][review],
        createdAt: '2026-01-10T15:00:00Z',
      })),
      session: mobile ? {
        position: [position[0] + .0001, position[1]], startedAt: relativeIso(now, -2),
        expiresAt: relativeIso(now, index < 5 ? 6 : -1),
      } : undefined,
      ownerIds: city === 0 && [0, 1, 4].includes(index) ? [demoProfiles.propietario.id] : [],
      createdAt: new Date(Date.UTC(2026, 0, 1 + index + city)).toISOString(), updatedAt: '2026-02-01T16:00:00Z',
    };
  }));
}
export const seedSuggestions: Suggestion[] = [{
  id: 'demo-suggestion-1', name: 'La Mesa de Molina', type: 'restaurante', categories: ['casera'],
  description: 'Colaciones caseras para el almuerzo.', region: 'maule', commune: 'molina',
  address: 'Sector Centro, Molina (referencia DEMO)', position: [-71.286, -35.112],
  status: 'pending', createdAt: '2026-02-03T16:00:00Z',
}];
