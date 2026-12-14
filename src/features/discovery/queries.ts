import { useQuery } from '@tanstack/react-query';
import { useRepository } from '../../app/context';
import { useMinute } from '../../hooks/useMinute';
import { useOnline } from '../../hooks/useOnline';
import type { Discovery, Establishment } from '../../types/domain';
import { readLocal, writeLocal } from '../../utils/storage';
import { withoutExpiredBenefits } from '../../utils/plans';

type Snapshot = { items: Establishment[]; syncedAt: string };
const favoriteKey = (id: string) => `lapica:offline:favorites:${id}`;
const detailKey = (slug: string) => `lapica:offline:detail:${slug}`;
const snapshotOf = (items: Establishment[]): Snapshot => ({
  items: items.map((item) => ({
    ...item, ownerIds: [], reviews: item.reviews.filter((review) => !review.hidden).map((review) => ({ ...review, userId: '' })),
  })),
  syncedAt: new Date().toISOString(),
});
function cache(key: string, snapshot: Snapshot) {
  try { writeLocal(key, snapshot); } catch { /* Storage may be full or unavailable. */ }
}
export function useDiscovery(input: Discovery, enabled = true) {
  const repository = useRepository();
  const minute = useMinute();
  return useQuery({
    queryKey: ['discovery', input, minute], queryFn: () => repository.search(input),
    enabled, placeholderData: (previous) => previous, gcTime: 90_000,
  });
}
export function useDetail(slug: string) {
  const repository = useRepository();
  const online = useOnline();
  return useQuery({
    queryKey: ['detail', slug, online],
    queryFn: async () => {
      if (repository.mode === 'live' && !online) {
        const snapshot = readLocal<Snapshot | null>(detailKey(slug), null);
        const item = snapshot?.items[0];
        return { item: item ? withoutExpiredBenefits(item) : null, syncedAt: snapshot?.syncedAt };
      }
      const item = await repository.detail(slug);
      if (repository.mode === 'live' && item) cache(detailKey(slug), snapshotOf([item]));
      return { item, syncedAt: undefined };
    },
    enabled: Boolean(slug), networkMode: 'always',
  });
}
export function useFavorites(userId?: string) {
  const repository = useRepository();
  const online = useOnline();
  return useQuery({
    queryKey: ['favorites', userId, online],
    queryFn: async () => {
      if (repository.mode === 'live' && !online) {
        const id = userId ?? await repository.currentUserId();
        const snapshot = id ? readLocal<Snapshot | null>(favoriteKey(id), null) : null;
        return { items: snapshot?.items.map(withoutExpiredBenefits) ?? [], syncedAt: snapshot?.syncedAt };
      }
      const items = userId ? await repository.favorites() : [];
      if (repository.mode === 'live' && userId) {
        const snapshot = snapshotOf(items);
        cache(favoriteKey(userId), snapshot);
        for (const item of items) cache(detailKey(item.slug), { ...snapshot, items: [item] });
      }
      return { items, syncedAt: undefined };
    },
    enabled: Boolean(userId) || repository.mode === 'live' && !online,
    networkMode: 'always',
  });
}
export function clearOfflineFavorites(id: string) {
  try { localStorage.removeItem(favoriteKey(id)); } catch { /* Storage may be unavailable. */ }
}
