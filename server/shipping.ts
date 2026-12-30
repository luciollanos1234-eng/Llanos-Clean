/**
 * Distancia por calle y hoja de ruta entre el local y la dirección de entrega con OpenRouteService.
 * Variables de entorno: ORS_API_KEY y el origen (SHIPPING_ORIGIN_LAT + SHIPPING_ORIGIN_LNG,
 * o SHIPPING_ORIGIN_ADDRESS para buscarlo por dirección). Nunca lanza: ante cualquier falla
 * devuelve status 'unavailable' y la tienda muestra "envío a coordinar".
 */
import { buildRouteUrl, type GeoPoint, type RouteSheet } from '../src/lib/shipping.js';
import { geocode, nearestAddress } from './geocode.js';
import { MapError, postJson } from './heigit.js';

const MAX_PATH_POINTS = 120;

export type QuoteResult =
  | {
      status: 'ok';
      km: number;
      label: string;
      route: RouteSheet;
      /** Punto de entrega usado para medir. */
      point: GeoPoint;
      /** El cliente lo marcó en el mapa. */
      pinned?: boolean;
      /** Calle más cercana al punto marcado, para completar la dirección. */
      nearest?: { address: string; city: string };
      /** Se encontró la calle pero no la altura. */
      approximate?: boolean;
    }
  | { status: 'not_found' | 'unavailable'; km?: number };

const cache = new Map<string, QuoteResult>();
let originCache: GeoPoint | null = null;

/** Se usa POST porque el GET de ORS ignora el idioma y devuelve las indicaciones en inglés. */
const getRoute = (origin: GeoPoint, dest: GeoPoint, key: string): Promise<unknown> =>
  postJson(
    '/openrouteservice/v2/directions/driving-car/geojson',
    {
      coordinates: [
        [origin.lon, origin.lat],
        [dest.lon, dest.lat],
      ],
      language: 'es',
    },
    key,
  );

const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Ubicación del local según las variables de entorno, sin consultar el mapa. */
export function configuredOrigin(): GeoPoint | null {
  const { SHIPPING_ORIGIN_LAT: rawLat, SHIPPING_ORIGIN_LNG: rawLon } = process.env;
  const lat = Number(rawLat);
  const lon = Number(rawLon);
  return rawLat && rawLon && isNum(lat) && isNum(lon) ? { lat, lon } : null;
}

async function getOrigin(key: string): Promise<GeoPoint | null> {
  const configured = configuredOrigin();
  if (configured) return configured;
  if (originCache) return originCache;
  const address = process.env.SHIPPING_ORIGIN_ADDRESS?.trim();
  if (!address) return null;
  originCache = (await geocode(address, '', key))?.point ?? null;
  return originCache;
}

interface ParsedRoute {
  km: number;
  minutes: number | null;
  steps: { instruction: string; meters: number }[];
  path: [number, number][];
}

/** Lee la respuesta de ORS (GeoJSON o JSON). Devuelve null si no trae la distancia. */
export function parseRoute(data: unknown): ParsedRoute | null {
  const body = data as {
    features?: {
      geometry?: { coordinates?: unknown };
      properties?: { summary?: { distance?: unknown; duration?: unknown }; segments?: { steps?: unknown[] }[] };
    }[];
    routes?: { summary?: { distance?: unknown; duration?: unknown }; segments?: { steps?: unknown[] }[] }[];
  };
  const feature = body?.features?.[0];
  const route = body?.routes?.[0];
  const summary = feature?.properties?.summary ?? route?.summary;
  if (!isNum(summary?.distance)) return null;

  const segments = feature?.properties?.segments ?? route?.segments ?? [];
  const steps = segments
    .flatMap((segment) => segment.steps ?? [])
    .flatMap((raw) => {
      const step = raw as { instruction?: unknown; distance?: unknown };
      return typeof step.instruction === 'string' && isNum(step.distance)
        ? [{ instruction: step.instruction.slice(0, 200), meters: Math.round(step.distance) }]
        : [];
    })
    .slice(0, 60);

  const coords = feature?.geometry?.coordinates;
  let path: [number, number][] = [];
  if (Array.isArray(coords)) {
    const valid = coords.filter(
      (item): item is [number, number] => Array.isArray(item) && isNum(item[0]) && isNum(item[1]),
    );
    const stride = Math.max(1, Math.ceil(valid.length / MAX_PATH_POINTS));
    path = valid.filter((_, index) => index % stride === 0 || index === valid.length - 1);
  }

  return {
    km: Math.round(summary.distance / 100) / 10,
    minutes: isNum(summary?.duration) ? Math.max(1, Math.round(summary.duration / 60)) : null,
    steps,
    path,
  };
}

export function quoteKey(address: string, city: string, province = ''): string {
  return `${address} | ${city} | ${province}`.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** El mismo destino cuesta distinto según el local de salida. */
export const routeKey = (key: string, from: GeoPoint | undefined): string => (from ? `${key} < ${pointKey(from)}` : key);

export const pointKey = (point: GeoPoint): string => `@${point.lat.toFixed(5)},${point.lon.toFixed(5)}`;

/** Lee un punto que llega de afuera (dato no confiable). */
export function readPoint(raw: unknown): GeoPoint | null {
  const { lat, lon } = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return isNum(lat) && isNum(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

/** Calcula el envío buscando la dirección escrita. Sin `from` sale del local principal. */
export function quoteShipping(address: string, city = '', province = '', from?: GeoPoint): Promise<QuoteResult> {
  return quote(quoteKey(address, city, province), (key, origin) => geocode(address, city, key, origin, province), from);
}

/** Calcula el envío hasta un punto marcado en el mapa. */
export function quotePoint(point: GeoPoint, from?: GeoPoint): Promise<QuoteResult> {
  return quote(pointKey(point), async (key) => {
    const nearest = await nearestAddress(point, key);
    const place = nearest ? [nearest.address, nearest.city].filter(Boolean).join(', ') : '';
    return {
      point,
      label: place ? `Cerca de ${place}` : 'Ubicación marcada en el mapa',
      pinned: true,
      ...(nearest ? { nearest } : {}),
    };
  }, from);
}

type Target = { point: GeoPoint; label: string; pinned?: boolean; approximate?: boolean; nearest?: { address: string; city: string } };

async function quote(
  targetKey: string,
  findTarget: (key: string, origin: GeoPoint) => Promise<Target | null>,
  from?: GeoPoint,
): Promise<QuoteResult> {
  const cacheKey = routeKey(targetKey, from);
  const key = process.env.ORS_API_KEY;
  if (!key) return { status: 'unavailable' };
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const origin = from ?? (await getOrigin(key));
    if (!origin) return { status: 'unavailable' };
    const target = await findTarget(key, origin);
    if (!target) return remember(cacheKey, { status: 'not_found' });

    const parsed = parseRoute(await getRoute(origin, target.point, key));
    if (!parsed) return { status: 'unavailable' };
    return remember(cacheKey, {
      status: 'ok',
      km: parsed.km,
      label: target.label,
      point: target.point,
      ...(target.pinned ? { pinned: true } : {}),
      ...(target.nearest ? { nearest: target.nearest } : {}),
      ...(target.approximate ? { approximate: true } : {}),
      route: {
        steps: parsed.steps,
        path: parsed.path,
        minutes: parsed.minutes,
        routeUrl: buildRouteUrl(origin, target.point),
      },
    });
  } catch (error) {
    // El mapa responde 404 cuando no hay una calle cerca del punto.
    if (error instanceof MapError && error.status === 404) return { status: 'not_found' };
    const reason = error instanceof MapError ? error.message : error instanceof Error ? error.name : 'error desconocido';
    console.error(`No se pudo calcular el envío: ${reason}.`);
    return { status: 'unavailable' };
  }
}

function remember(key: string, result: QuoteResult): QuoteResult {
  if (cache.size > 500) cache.clear();
  cache.set(key, result);
  return result;
}
