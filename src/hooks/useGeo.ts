import { useState } from 'react';
import { useAppStore } from '../stores/app';
import type { Point } from '../types/domain';

export function getLocation(): Promise<Point> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Este navegador no ofrece ubicación. Elige una comuna manualmente.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve([coords.longitude, coords.latitude]),
      ({ code }) => reject(new Error(code === 1 ? 'No autorizaste la ubicación. Puedes elegir una comuna manualmente.' : 'No pudimos obtener tu ubicación. Puedes elegirla manualmente.')),
      { maximumAge: 30_000, timeout: 10_000, enableHighAccuracy: false },
    );
  });
}

export function useGeo() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const setGps = useAppStore((state) => state.setGps);
  async function locate() {
    setBusy(true);
    setError('');
    try {
      const position = await getLocation();
      setGps(position);
      return position;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No pudimos obtener tu ubicación.');
      return undefined;
    } finally { setBusy(false); }
  }
  return { locate, busy, error };
}
