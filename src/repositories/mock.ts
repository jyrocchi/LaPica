import { catalog } from '../data/catalog';
import { demoProfiles, seedEstablishments, seedSuggestions } from '../data/demo';
import type { Audit, Catalog, ContributionInput, ContributionRequest, Discovery, Establishment, EstablishmentInput, Profile, Promotion, Publication, Report, Role, Session, Suggestion, SuggestionInput } from '../types/domain';
import { discover, slugify } from '../utils/discovery';
import { hasBusinessPlan, withoutExpiredBenefits } from '../utils/plans';
import { readLocal, writeLocal } from '../utils/storage';
import type { Repository } from './repository';

const key = 'lapica:demo:v1';
type DemoState = {
  items: Establishment[]; suggestions: Suggestion[]; reports: Report[]; audit: Audit[];
  favorites: Record<string, string[]>; profile: Profile | null; profiles: Profile[]; catalog: Catalog;
};
const iso = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const seed = (): DemoState => ({
  items: seedEstablishments(), suggestions: structuredClone(seedSuggestions), reports: [], audit: [],
  favorites: {}, profile: null, profiles: Object.values(demoProfiles), catalog: structuredClone(catalog),
});

function newEstablishment(input: SuggestionInput, publication: Publication): Establishment {
  const uid = id();
  return {
    ...input, id: uid, slug: `${slugify(input.name)}-${uid.slice(0, 8)}`, timezone: 'America/Santiago',
    minimumPrice: null, maximumPrice: null, hours: [], menu: [], images: [], phone: '', whatsapp: '', website: '', instagram: '',
    payments: [], services: [], keywords: [], promotions: [], reviews: [], mobile: ['carrito', 'food-truck'].includes(input.type),
    verified: false, publication, ownerIds: [], businessUntil: null, createdAt: iso(), updatedAt: iso(),
  };
}

export class MockRepository implements Repository {
  readonly mode = 'demo';
  private listeners = new Set<() => void>();
  private requests: ContributionRequest[] = [];
  private fallback: DemoState;

  constructor() {
    const existing = readLocal<DemoState | null>(key, null);
    this.fallback = existing ?? seed();
    const needsPlanMigration = existing?.items.some((item) => item.businessUntil === undefined);
    if (needsPlanMigration) {
      const samplePlans = new Map(seedEstablishments().map((item) => [item.id, item.businessUntil]));
      this.fallback.items = this.fallback.items.map((item) => item.businessUntil === undefined
        ? { ...item, businessUntil: samplePlans.get(item.id) ?? null } : item);
    }
    if (!existing || needsPlanMigration) {
      try { writeLocal(key, this.fallback); } catch { /* Allow read-only exploration when browser storage is blocked. */ }
    }
  }

  private read() { return readLocal(key, this.fallback); }
  private commit(change: (state: DemoState) => void, authChanged = false) {
    const next = structuredClone(this.read());
    change(next);
    try { writeLocal(key, next); } catch {
      throw new Error('El navegador no pudo guardar el cambio. Revisa el espacio disponible o los permisos de almacenamiento.');
    }
    if (authChanged) this.listeners.forEach((listener) => listener());
  }
  private user(state: DemoState, role?: Role) {
    if (!state.profile || (role && state.profile.role !== role)) throw new Error('No tienes permiso para esta acción.');
    return state.profile;
  }
  private item(state: DemoState, id: string) {
    const item = state.items.find((entry) => entry.id === id);
    if (!item) throw new Error('No encontramos el local.');
    return item;
  }
  private edit(state: DemoState, id: string) {
    const user = this.user(state);
    const item = this.item(state, id);
    if (user.role !== 'administrador' && !item.ownerIds.includes(user.id)) throw new Error('No tienes permiso para editar este local.');
    item.updatedAt = iso();
    return item;
  }
  private log(state: DemoState, action: string) { state.audit.unshift({ id: id(), action, createdAt: iso() }); }
  private publicItem(state: DemoState, id: string) {
    const item = this.item(state, id);
    if (item.publication !== 'published') throw new Error('Este local no está publicado.');
    return item;
  }

  async catalog() { return this.read().catalog; }
  async search(input: Discovery) {
    const state = this.read();
    return discover(state.items.map(withoutExpiredBenefits), input, Date.now(), state.catalog);
  }
  async detail(slug: string) {
    const item = this.read().items.find((entry) => entry.slug === slug && entry.publication === 'published');
    return item ? withoutExpiredBenefits(item) : null;
  }
  async profile() {
    const state = this.read();
    const profile = state.profile;
    if (!profile) return null;
    const premium = state.items.some((item) => item.ownerIds.includes(profile.id) && hasBusinessPlan(item));
    return { ...profile, plan: premium ? 'premium' as const : 'gratis' as const };
  }
  async currentUserId() { return this.read().profile?.id; }
  watchAuth(callback: () => void) {
    this.listeners.add(callback);
    const handleStorage = (event: StorageEvent) => { if (event.key === key) callback(); };
    window.addEventListener('storage', handleStorage);
    return () => { this.listeners.delete(callback); window.removeEventListener('storage', handleStorage); };
  }
  async signIn(email: string) {
    this.commit((state) => {
      const address = email.trim().toLowerCase();
      const profile = state.profiles.find((entry) => entry.id === `demo:${address}`);
      if (!profile) throw new Error('No encontramos esa cuenta DEMO.');
      state.profile = profile;
    }, true);
  }
  async signOut() { this.commit((state) => { state.profile = null; }, true); }
  async updateProfile(name: string) {
    const { plainText } = await import('../utils/forms');
    this.commit((state) => {
      const user = this.user(state);
      user.name = plainText(2, 80).parse(name);
      state.profiles = state.profiles.map((profile) => profile.id === user.id ? user : profile);
    }, true);
  }
  async simulateRole(role: Role) {
    this.commit((state) => {
      const profile = state.profiles.find((entry) => entry.id === demoProfiles[role].id);
      state.profile = { ...(profile ?? demoProfiles[role]), role };
    }, true);
  }
  async reset() {
    this.requests = [];
    this.fallback = seed();
    writeLocal(key, this.fallback);
    this.listeners.forEach((listener) => listener());
  }
  async favorites() {
    const state = this.read();
    const ids = state.profile ? state.favorites[state.profile.id] ?? [] : [];
    return state.items.filter((item) => item.publication === 'published' && ids.includes(item.id)).map(withoutExpiredBenefits);
  }
  async setFavorite(itemId: string, saved: boolean) {
    this.commit((state) => {
      const user = this.user(state);
      this.publicItem(state, itemId);
      const ids = new Set(state.favorites[user.id]);
      if (saved) ids.add(itemId); else ids.delete(itemId);
      state.favorites[user.id] = [...ids];
    });
  }
  async review(itemId: string, rating: number, text: string) {
    const { reviewSchema } = await import('../utils/forms');
    const validated = reviewSchema.parse({ rating, text });
    this.commit((state) => {
      const user = this.user(state);
      const item = this.publicItem(state, itemId);
      if (item.reviews.some((review) => review.userId === user.id)) throw new Error('Ya publicaste una reseña de este local.');
      item.reviews.push({ ...validated, userId: user.id, author: user.name, id: id(), createdAt: iso() });
    });
  }
  async submitContribution(input: ContributionInput) {
    const { contributionSchema } = await import('../utils/forms');
    const data = contributionSchema.parse(input);
    if (this.requests.some((request) => request.rut === data.rut && !request.reviewedAt)) return;
    this.requests.unshift({ ...data, id: id(), createdAt: iso(), reviewedAt: null });
  }
  async contributionRequests() {
    this.user(this.read(), 'administrador');
    return structuredClone(this.requests);
  }
  async reviewContribution(requestId: string) {
    this.user(this.read(), 'administrador');
    const request = this.requests.find((entry) => entry.id === requestId);
    if (request && !request.reviewedAt) request.reviewedAt = iso();
  }
  async report(itemId: string, reason: string) {
    const { reportSchema } = await import('../utils/forms');
    this.commit((state) => {
      this.user(state);
      this.publicItem(state, itemId);
      state.reports.unshift({ ...reportSchema.parse({ reason }), id: id(), establishmentId: itemId, status: 'pending', createdAt: iso() });
    });
  }
  async managed() {
    const state = this.read();
    const user = this.user(state);
    return state.items.filter((item) => user.role === 'administrador' || item.ownerIds.includes(user.id)).map(withoutExpiredBenefits);
  }
  async save(itemId: string | null, input: EstablishmentInput) {
    const { establishmentSchema } = await import('../utils/forms');
    const validated = establishmentSchema.parse(input);
    this.commit((state) => {
      if (!itemId) {
        this.user(state, 'administrador');
        if (validated.hours.length || validated.phone || validated.whatsapp || validated.instagram || validated.website) {
          throw new Error('Los horarios y el contacto requieren el Plan Negocio.');
        }
        state.items.push({ ...newEstablishment(validated, 'published'), ...validated });
        this.log(state, `Local creado: ${input.name}`);
        return;
      }
      const item = this.edit(state, itemId);
      const mobile = ['carrito', 'food-truck'].includes(validated.type);
      if (!hasBusinessPlan(item)) {
        if (validated.hours.length || validated.phone || validated.whatsapp || validated.instagram || validated.website) {
          throw new Error('Los horarios y el contacto requieren el Plan Negocio.');
        }
        const { hours, phone, whatsapp, instagram, website } = item;
        Object.assign(validated, { hours, phone, whatsapp, instagram, website });
      }
      Object.assign(item, validated, { mobile, session: mobile ? item.session : undefined });
      if (state.profile?.role === 'administrador') this.log(state, `Local editado: ${item.name}`);
    });
  }
  async session(itemId: string, session: Session | null) {
    const { sessionSchema } = await import('../utils/forms');
    this.commit((state) => {
      const item = this.edit(state, itemId);
      if (!item.mobile) throw new Error('Solo los locales móviles pueden publicar jornadas.');
      if (session) item.session = sessionSchema.parse(session);
      else if (item.session) item.session.endedAt = iso();
    });
  }
  async savePromotion(itemId: string, promotion: Promotion) {
    const { promotionSchema } = await import('../utils/forms');
    this.commit((state) => {
      const item = this.edit(state, itemId);
      if (!hasBusinessPlan(item)) throw new Error('Las promociones requieren el Plan Negocio.');
      const validated = promotionSchema.parse(promotion);
      item.promotions = [...item.promotions.filter((entry) => entry.id !== validated.id), validated];
    });
  }
  async removePromotion(itemId: string, promoId: string) {
    this.commit((state) => {
      const item = this.edit(state, itemId);
      item.promotions = item.promotions.filter((promo) => promo.id !== promoId);
    });
  }
  async uploadImage(itemId: string, image: File) {
    const { validateImage } = await import('../utils/forms');
    validateImage(image);
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('No pudimos leer la imagen.'));
      reader.readAsDataURL(image);
    });
    this.commit((state) => {
      const item = this.edit(state, itemId);
      if (!hasBusinessPlan(item)) throw new Error('Las fotografías requieren el Plan Negocio.');
      item.images.push(data);
    });
  }
  async removeImage(itemId: string, image: string) {
    this.commit((state) => {
      const item = this.edit(state, itemId);
      item.images = item.images.filter((url) => url !== image);
    });
  }
  async suggestions() { const state = this.read(); this.user(state, 'administrador'); return state.suggestions; }
  async moderateSuggestion(suggestionId: string, approve: boolean) {
    this.commit((state) => {
      this.user(state, 'administrador');
      const suggestion = state.suggestions.find((entry) => entry.id === suggestionId && entry.status === 'pending');
      if (!suggestion) throw new Error('La sugerencia ya fue revisada.');
      suggestion.status = approve ? 'approved' : 'rejected';
      if (approve) {
        const { name, description, type, categories, region, commune, position, address } = suggestion;
        state.items.push(newEstablishment({ name, description, type, categories, region, commune, position, address }, 'published'));
      }
      this.log(state, `Sugerencia ${approve ? 'aprobada' : 'rechazada'}: ${suggestion.name}`);
    });
  }
  async setPublication(itemId: string, publication: Publication) {
    this.commit((state) => {
      this.user(state, 'administrador');
      const item = this.edit(state, itemId);
      item.publication = publication;
      this.log(state, `Publicación (${publication}): ${item.name}`);
    });
  }
  async setVerified(itemId: string, verified: boolean) {
    this.commit((state) => {
      this.user(state, 'administrador');
      const item = this.edit(state, itemId);
      item.verified = verified;
      this.log(state, `Verificación ${verified ? 'activada' : 'retirada'}: ${item.name}`);
    });
  }
  async setReviewHidden(itemId: string, reviewId: string, hidden: boolean) {
    this.commit((state) => {
      this.user(state, 'administrador');
      const item = this.edit(state, itemId);
      const review = item.reviews.find((entry) => entry.id === reviewId);
      if (!review) throw new Error('No encontramos la reseña.');
      review.hidden = hidden;
      this.log(state, `Reseña ${hidden ? 'ocultada' : 'restaurada'}: ${item.name}`);
    });
  }
  async saveCategory(categoryId: string, name: string) {
    const { plainText } = await import('../utils/forms');
    this.commit((state) => {
      this.user(state, 'administrador');
      const label = plainText(2, 80).parse(name);
      const key = categoryId || slugify(label);
      if (!key) throw new Error('La categoría necesita un identificador válido.');
      const existing = state.catalog.categories.find((item) => item.id === key);
      if (existing) existing.name = label;
      else state.catalog.categories.push({ id: key, name: label });
      this.log(state, `Categoría guardada: ${label}`);
    });
  }
  async authorizeOwner(itemId: string, email: string) {
    this.commit((state) => {
      this.user(state, 'administrador');
      const profile = state.profiles.find((entry) => entry.email.toLowerCase() === email.toLowerCase());
      if (!profile || profile.role === 'administrador') throw new Error('Ingresa el correo de un usuario registrado.');
      profile.role = 'propietario';
      const item = this.edit(state, itemId);
      item.ownerIds = [...new Set([...item.ownerIds, profile.id])];
      this.log(state, `Propietario autorizado: ${item.name}`);
    });
  }
  async reports() { const state = this.read(); this.user(state, 'administrador'); return state.reports; }
  async resolveReport(reportId: string) {
    this.commit((state) => {
      this.user(state, 'administrador');
      const report = state.reports.find((entry) => entry.id === reportId && entry.status === 'pending');
      if (!report) throw new Error('El reporte ya fue revisado.');
      report.status = 'resolved';
      this.log(state, 'Reporte resuelto');
    });
  }
  async audit() { const state = this.read(); this.user(state, 'administrador'); return state.audit; }
}
