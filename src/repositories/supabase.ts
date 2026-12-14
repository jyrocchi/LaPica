import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AccountPlan, Audit, Catalog, ContributionInput, ContributionRequest, Discovery, DiscoveryResult, Establishment, EstablishmentInput, Profile, Promotion, Publication, Report, Session, Suggestion } from '../types/domain';
import { slugify } from '../utils/discovery';
import { contributionSchema, establishmentSchema, plainText, promotionSchema, reportSchema, reviewSchema, sessionSchema, validateImage } from '../utils/forms';
import type { Repository } from './repository';

const imageBucket = 'establishment-images';
const pagedSize = 25;
const imageExtensions: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif',
};

export class SupabaseRepository implements Repository {
  readonly mode = 'live';
  private readonly client: SupabaseClient;
  private readonly signed = new Map<string, { url: string; expires: number }>();

  constructor(url: string, key: string) {
    this.client = createClient(url, key);
  }

  private async rpc<T>(name: string, args?: Record<string, unknown>) {
    const { data, error } = await this.client.rpc(name, args);
    if (error) throw new Error(error.message);
    return data as T;
  }

  private async uid() {
    const { data, error } = await this.client.auth.getSession();
    if (error || !data.session) throw new Error('Inicia sesión para continuar.');
    return data.session.user.id;
  }

  private async signedImages(items: Establishment[]) {
    const now = Date.now();
    for (const [path, value] of this.signed) if (value.expires <= now) this.signed.delete(path);
    const missing = [...new Set(items.flatMap((item) => item.images))].filter((path) => !path.startsWith('/images/') && !this.signed.has(path));
    for (let offset = 0; offset < missing.length; offset += 100) {
      const { data } = await this.client.storage.from(imageBucket).createSignedUrls(missing.slice(offset, offset + 100), 3600);
      for (const entry of data ?? []) {
        if (entry.path && entry.signedUrl) this.signed.set(entry.path, { url: entry.signedUrl, expires: now + 3_500_000 });
      }
    }
    return items.map((item) => ({
      ...item,
      images: item.images.map((path) => path.startsWith('/images/') ? path : this.signed.get(path)?.url ?? '').filter(Boolean),
    }));
  }

  private async pages<T>(name: string) {
    const items: T[] = [];
    for (let offset = 0; ; offset += pagedSize) {
      const page = await this.rpc<T[]>(name, { page_offset: offset });
      items.push(...page);
      if (page.length < pagedSize) return items;
    }
  }

  async catalog() { return this.rpc<Catalog>('catalog_data'); }
  async currentUserId() {
    const { data, error } = await this.client.auth.getSession();
    return error ? undefined : data.session?.user.id;
  }
  async search({ filters, center, bounds, offset = 0, limit = 24 }: Discovery) {
    const items: Establishment[] = [];
    let total = 0;
    while (items.length < limit) {
      const args = { filters, page_offset: offset + items.length, page_limit: Math.min(limit - items.length, 100) };
      const page: DiscoveryResult = bounds
        ? await this.rpc('places_in_bounds', { ...args, bounds, center: center ?? null })
        : center && filters.radius
          ? await this.rpc('places_in_radius', { ...args, center, km: filters.radius })
          : await this.rpc('search_places', { ...args, center: center ?? null });
      total = page.total;
      items.push(...page.items);
      if (!page.items.length || offset + items.length >= total) break;
    }
    return { total, items: await this.signedImages(items) };
  }
  async detail(slug: string) {
    const item = await this.rpc<Establishment | null>('public_detail', { local_slug: slug });
    return item ? (await this.signedImages([item]))[0] : null;
  }
  async profile() {
    const { data, error } = await this.client.auth.getSession();
    if (error) throw new Error(error.message);
    if (!data.session) return null;
    const user = data.session.user;
    const [{ data: profile, error: failure }, plan] = await Promise.all([
      this.client.from('profiles').select('id,name,role').eq('id', user.id).single(),
      this.rpc<AccountPlan>('account_plan'),
    ]);
    if (failure) throw new Error(failure.message);
    return { ...profile, email: user.email ?? '', plan } as Profile;
  }
  watchAuth(callback: () => void) {
    const { data } = this.client.auth.onAuthStateChange((event) => {
      if (event !== 'TOKEN_REFRESHED') queueMicrotask(callback);
    });
    return () => data.subscription.unsubscribe();
  }
  async signIn(email: string, password: string) {
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  }
  async signOut() {
    const { error } = await this.client.auth.signOut({ scope: 'local' });
    if (error) throw new Error(error.message);
    this.signed.clear();
  }
  async updateProfile(name: string) {
    const user = await this.uid();
    const { error } = await this.client.from('profiles').update({ name: plainText(2, 80).parse(name) }).eq('id', user);
    if (error) throw new Error(error.message);
  }
  async favorites() { return this.signedImages(await this.pages<Establishment>('favorite_places')); }
  async setFavorite(id: string, saved: boolean) {
    const user_id = await this.uid();
    const { error } = saved
      ? await this.client.from('favorites').upsert({ establishment_id: id, user_id }, { ignoreDuplicates: true })
      : await this.client.from('favorites').delete().eq('establishment_id', id).eq('user_id', user_id);
    if (error) throw new Error(error.message);
  }
  async review(id: string, rating: number, text: string) {
    const entry = reviewSchema.parse({ rating, text });
    await this.rpc('submit_review', { local_id: id, score: entry.rating, body: entry.text });
  }
  async submitContribution(input: ContributionInput) {
    const { rut, name, company, reason } = contributionSchema.parse(input);
    await this.rpc('submit_contribution_request', { applicant_rut: rut, applicant_name: name, company_name: company, applicant_reason: reason });
  }
  async contributionRequests() { return this.pages<ContributionRequest>('list_contribution_requests'); }
  async reviewContribution(id: string) { await this.rpc('review_contribution_request', { request_id: id }); }
  async report(id: string, reason: string) {
    await this.rpc('submit_report', { local_id: id, body: reportSchema.parse({ reason }).reason });
  }
  async managed() { return this.signedImages(await this.pages<Establishment>('managed_places')); }
  async save(id: string | null, input: EstablishmentInput) {
    await this.rpc('update_place', { local_id: id, payload: establishmentSchema.parse(input) });
  }
  async session(id: string, session: Session | null) {
    await this.rpc('set_session', { local_id: id, payload: session ? sessionSchema.parse(session) : null });
  }
  async savePromotion(id: string, promotion: Promotion) {
    await this.rpc('save_promotion', { local_id: id, payload: promotionSchema.parse(promotion) });
  }
  async removePromotion(id: string, promoId: string) {
    await this.rpc('remove_promotion', { local_id: id, promotion_id: promoId });
  }
  async uploadImage(id: string, image: File) {
    validateImage(image);
    const path = `${id}/${crypto.randomUUID()}.${imageExtensions[image.type]}`;
    const bucket = this.client.storage.from(imageBucket);
    const { error } = await bucket.upload(path, image, { contentType: image.type });
    if (error) throw new Error(error.message);
    try { await this.rpc('link_image', { local_id: id, object_path: path }); }
    catch (failure) {
      await bucket.remove([path]);
      throw failure;
    }
  }
  async removeImage(id: string, image: string) {
    const marker = `/object/sign/${imageBucket}/`;
    const pathname = image.startsWith('/images/') ? image : new URL(image).pathname;
    const index = pathname.indexOf(marker);
    const path = index === -1 ? pathname : decodeURIComponent(pathname.slice(index + marker.length));
    if (!path.startsWith('/images/') && !path.startsWith(`${id}/`)) throw new Error('La imagen no pertenece a este local.');
    await this.rpc('unlink_image', { local_id: id, object_path: path });
    this.signed.delete(path);
    if (!path.startsWith('/images/')) {
      const { error } = await this.client.storage.from(imageBucket).remove([path]);
      if (error) throw new Error('Se retiró la imagen de la ficha, pero no se pudo borrar el archivo.');
    }
  }
  async suggestions() { return this.pages<Suggestion>('list_suggestions'); }
  async moderateSuggestion(id: string, approve: boolean) {
    await this.rpc('moderate_suggestion', { suggestion_id: id, approve });
  }
  async setPublication(id: string, publication: Publication) {
    await this.rpc('set_publication', { local_id: id, status: publication });
  }
  async setVerified(id: string, verified: boolean) {
    await this.rpc('set_verified', { local_id: id, verified });
  }
  async setReviewHidden(id: string, reviewId: string, hidden: boolean) {
    await this.rpc('moderate_review', { local_id: id, review_id: reviewId, conceal: hidden });
  }
  async saveCategory(id: string, name: string) {
    const label = plainText(2, 80).parse(name);
    await this.rpc('save_category', { category_id: id || slugify(label), category_name: label });
  }
  async authorizeOwner(id: string, email: string) {
    await this.rpc('authorize_owner', { local_id: id, account_email: email });
  }
  async reports() {
    const { data, error } = await this.client.from('reports')
      .select('id, establishmentId:establishment_id, reason, status, createdAt:created_at').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data as Report[];
  }
  async resolveReport(id: string) {
    await this.rpc('resolve_report', { report_id: id });
  }
  async audit() {
    const { data, error } = await this.client.from('audit_logs').select('id, action, createdAt:created_at')
      .order('created_at', { ascending: false }).limit(50);
    if (error) throw new Error(error.message);
    return data as Audit[];
  }
}
