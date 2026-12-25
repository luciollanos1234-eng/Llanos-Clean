import type { GeoPoint } from './shipping';

export type LocationResult =
  | { ok: true; point: GeoPoint; /** Margen de error en metros. */ accuracy: number }
  | { ok: false; message: string };

/** Con más error que esto (típico de una computadora sin GPS) hay que confirmar el punto en el mapa. */
export const PRECISE_METERS = 100;

const MESSAGES: Record<number, string> = {
  1: 'No diste permiso para usar tu ubicación. Activalo en el navegador o marcá tu casa en el mapa.',
  2: 'No pudimos obtener tu ubicación. Revisá que el GPS esté prendido o marcá tu casa en el mapa.',
  3: 'Tu ubicación tardó demasiado. Probá de nuevo o marcá tu casa en el mapa.',
};

/** Pide la ubicación actual al navegador. Nunca lanza. */
export function getCurrentLocation(): Promise<LocationResult> {
  if (!('geolocation' in navigator)) return Promise.resolve({ ok: false, message: MESSAGES[2] });
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({ ok: true, point: { lat: coords.latitude, lon: coords.longitude }, accuracy: coords.accuracy }),
      (error) => resolve({ ok: false, message: MESSAGES[error.code] ?? MESSAGES[2] }),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
    );
  });
}
