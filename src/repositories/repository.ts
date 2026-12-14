import type {
  Audit, Catalog, ContributionInput, ContributionRequest, Discovery, DiscoveryResult, Establishment, EstablishmentInput, Profile,
  Promotion, Publication, Report, Role, Session, Suggestion,
} from '../types/domain';

export interface Repository {
  readonly mode: 'demo' | 'live';
  catalog(): Promise<Catalog>;
  search(discovery: Discovery): Promise<DiscoveryResult>;
  detail(slug: string): Promise<Establishment | null>;
  profile(): Promise<Profile | null>;
  currentUserId(): Promise<string | undefined>;
  watchAuth(callback: () => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  updateProfile(name: string): Promise<void>;
  favorites(): Promise<Establishment[]>;
  setFavorite(id: string, saved: boolean): Promise<void>;
  review(id: string, rating: number, text: string): Promise<void>;
  submitContribution(input: ContributionInput): Promise<void>;
  contributionRequests(): Promise<ContributionRequest[]>;
  reviewContribution(id: string): Promise<void>;
  report(id: string, reason: string): Promise<void>;
  managed(): Promise<Establishment[]>;
  save(id: string | null, input: EstablishmentInput): Promise<void>;
  session(id: string, session: Session | null): Promise<void>;
  savePromotion(id: string, promo: Promotion): Promise<void>;
  removePromotion(id: string, promoId: string): Promise<void>;
  uploadImage(id: string, image: File): Promise<void>;
  removeImage(id: string, image: string): Promise<void>;
  suggestions(): Promise<Suggestion[]>;
  moderateSuggestion(id: string, approve: boolean): Promise<void>;
  setPublication(id: string, publication: Publication): Promise<void>;
  setVerified(id: string, verified: boolean): Promise<void>;
  setReviewHidden(id: string, reviewId: string, hidden: boolean): Promise<void>;
  saveCategory(id: string, name: string): Promise<void>;
  authorizeOwner(id: string, email: string): Promise<void>;
  reports(): Promise<Report[]>;
  resolveReport(id: string): Promise<void>;
  audit(): Promise<Audit[]>;
  simulateRole?(role: Role): Promise<void>;
  reset?(): Promise<void>;
}
