import { create } from 'zustand';
import { readLocal, writeLocal } from '../utils/storage';

export type Theme = 'light' | 'dark';
type Preference = Theme | 'system';
const key = 'lapica:theme';
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');

function readPreference(): Preference {
  const preference = readLocal<unknown>(key, 'system');
  return preference === 'dark' || preference === 'light' ? preference : 'system';
}

function resolve(preference: Preference): Theme {
  return preference === 'system' ? (systemTheme.matches ? 'dark' : 'light') : preference;
}

const preference = readPreference();
export const useTheme = create<{
  preference: Preference;
  resolved: Theme;
  setPreference: (preference: Preference) => void;
}>((set) => ({
  preference,
  resolved: resolve(preference),
  setPreference: (preference) => {
    try { writeLocal(key, preference); } catch { /* Keep the choice in memory if storage is unavailable. */ }
    set({ preference, resolved: resolve(preference) });
  },
}));

export function syncTheme() {
  function apply(theme: Theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#211b18' : '#FF5722');
  }
  apply(useTheme.getState().resolved);
  const unsubscribe = useTheme.subscribe(({ resolved }, previous) => {
    if (resolved !== previous.resolved) apply(resolved);
  });
  function followSystem() {
    if (useTheme.getState().preference === 'system') useTheme.setState({ resolved: resolve('system') });
  }
  function followStorage(event: StorageEvent) {
    if (event.storageArea !== localStorage || (event.key !== key && event.key !== null)) return;
    const preference = readPreference();
    useTheme.setState({ preference, resolved: resolve(preference) });
  }
  systemTheme.addEventListener('change', followSystem);
  window.addEventListener('storage', followStorage);
  return () => {
    unsubscribe();
    systemTheme.removeEventListener('change', followSystem);
    window.removeEventListener('storage', followStorage);
  };
}
