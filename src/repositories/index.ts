import { MockRepository } from './mock';
import type { Repository } from './repository';

export const live = import.meta.env.VITE_APP_MODE === 'live';
export const appName = import.meta.env.VITE_APP_NAME || 'LaPicá';

export async function createRepository(): Promise<Repository> {
  if (!live) return new MockRepository();
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Configura VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY para iniciar en modo LIVE.');
  const { SupabaseRepository } = await import('./supabase');
  return new SupabaseRepository(url, key);
}
