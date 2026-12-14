import { create } from 'zustand';
import { catalog, defaultCenter, defaultZoom } from '../data/catalog';
import type { Point } from '../types/domain';
import { readLocal, writeLocal } from '../utils/storage';

export type SelectedPlace = { region: string; commune: string; center: Point };
type Viewport = { center: Point; zoom: number; anchor: string };
type Toast = { message: string; kind: 'ok' | 'error'; id: number };
type AppState = {
  place: SelectedPlace; gps?: Point; viewport?: Viewport; toast?: Toast;
  setPlace: (place: SelectedPlace) => void; setGps: (gps: Point) => void;
  setViewport: (viewport: Viewport) => void;
  notify: (message: string, kind?: Toast['kind']) => void; clearToast: () => void;
};
export const initialPlace: SelectedPlace = { region: 'maule', commune: 'molina', center: defaultCenter };
export const useAppStore = create<AppState>((set) => ({
  place: readLocal('lapica:place', initialPlace),
  setPlace: (place) => {
    try { writeLocal('lapica:place', place); } catch { /* Selection remains available in memory. */ }
    set({ place, gps: undefined, viewport: undefined });
  },
  setGps: (gps) => set({ gps, viewport: undefined }),
  setViewport: (viewport) => set({ viewport }),
  notify: (message, kind = 'ok') => set({ toast: { message, kind, id: Date.now() } }),
  clearToast: () => set({ toast: undefined }),
}));
export const placeLabel = (place: SelectedPlace, labels = catalog) =>
  labels.places.find((item) => item.id === place.commune)?.name ??
  labels.regions.find((item) => item.id === place.region)?.name ?? 'Chile';
export const mapHome = (center: Point, anchor: string): Viewport => ({ center, zoom: defaultZoom, anchor });
