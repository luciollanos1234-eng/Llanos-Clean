/**
 * Distancia por calle y hoja de ruta entre el local y la dirección de entrega con OpenRouteService.
 * Variables de entorno: ORS_API_KEY y el origen (SHIPPING_ORIGIN_LAT + SHIPPING_ORIGIN_LNG,
 * o SHIPPING_ORIGIN_ADDRESS para buscarlo por dirección). Nunca lanza: ante cualquier falla
 * devuelve status 'unavailable' y la tienda muestra "envío a coordinar".
 */
import type { RouteSheet } from '../src/lib/shipping.js';

// api.openrouteservice.org se apagó el 24/11/2026; HeiGIT unificó sus servicios en este dominio.
const HEIGIT = 'https://api.heigit.org';
const TIMEOUT_MS = 3500;
const MAX_PATH_POINTS = 120;

export type QuoteResult =
  | { status: 'ok'; km: number; label: string; route: RouteSheet }
  | { status: 'not_found' | 'unavailable'; km?: number };

interface Point {
  lon: number;
  lat: number;
}

const cache = new Map<string, QuoteResult>();
let originCache: Point | null = null;

/** Error con el código HTTP del mapa; nunca incluye la URL porque lleva la clave. */
class MapError extends Error {
  constructor(readonly status: number) {
    super(`respuesta ${status}`);
  }
}

/** Un reintento ante demoras, cortes o errores del servicio; los 4xx (clave, cuota) no se repiten. */
async function requestJson(url: string, init: RequestInit = {}): Promise<unknown> {
  try {
    return await requestOnce(url, init);
  } catch (error) {
    if (error instanceof MapError && error.status < 500) throw error;
    return requestOnce(url, init);
  }
}

async function requestOnce(url: string, init: RequestInit): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.ok) throw new MapError(response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

const getJson = (path: string, params: Record<string, string>, key: string): Promise<unknown> =>
  requestJson(`${HEIGIT}${path}?${new URLSearchParams({ api_key: key, ...params }).toString()}`);

// TODO: HeiGIT retira Pelias (búsqueda de direcciones) el 31/03/2027; su reemplazo es Photon (/photon/v1).

/** Se usa POST porque el GET de ORS ignora el idioma y devuelve las indicaciones en inglés. */
const getRoute = (origin: Point, dest: Point, key: string): Promise<unknown> =>
  requestJson(`${HEIGIT}/openrouteservice/v2/directions/driving-car/geojson`, {
    method: 'POST',
    headers: { Authorization: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      coordinates: [
        [origin.lon, origin.lat],
        [dest.lon, dest.lat],
      ],
      language: 'es',
    }),
  });

const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Resultados que son una zona y no una calle: usarlos mediría la distancia hasta el centro de la ciudad. */
const AREA_LAYERS = new Set([
  'neighbourhood', 'borough', 'localadmin', 'locality', 'county', 'macrocounty', 'region', 'macroregion', 'country', 'coarse', 'postalcode',
]);

async function geocode(text: string, key: string, focus?: Point): Promise<{ point: Point; label: string } | null> {
  const params: Record<string, string> = { text, size: '1' };
  if (focus) {
    params['focus.point.lon'] = String(focus.lon);
    params['focus.point.lat'] = String(focus.lat);
  }
  const data = (await getJson('/pelias/v1/search', params, key)) as {
    features?: { geometry?: { coordinates?: unknown[] }; properties?: { label?: unknown; layer?: unknown } }[];
  };
  const feature = data.features?.[0];
  const [lon, lat] = feature?.geometry?.coordinates ?? [];
  if (!feature || !isNum(lon) || !isNum(lat)) return null;
  if (AREA_LAYERS.has(String(feature.properties?.layer))) return null;
  const label = typeof feature.properties?.label === 'string' ? feature.properties.label : text;
  return { point: { lon, lat }, label };
}

async function getOrigin(key: string): Promise<Point | null> {
  if (originCache) return originCache;
  const lat = Number(process.env.SHIPPING_ORIGIN_LAT);
  const lon = Number(process.env.SHIPPING_ORIGIN_LNG);
  if (process.env.SHIPPING_ORIGIN_LAT && process.env.SHIPPING_ORIGIN_LNG && isNum(lat) && isNum(lon)) {
    originCache = { lat, lon };
    return originCache;
  }
  const address = process.env.SHIPPING_ORIGIN_ADDRESS?.trim();
  if (!address) return null;
  const found = await geocode(address, key);
  if (found) originCache = found.point;
  return originCache;
}

/** Link de Google Maps con la ruta en auto entre dos puntos. */
export function buildRouteUrl(origin: Point, dest: Point): string {
  const params = new URLSearchParams({
    api: '1',
    origin: `${origin.lat},${origin.lon}`,
    destination: `${dest.lat},${dest.lon}`,
    travelmode: 'driving',
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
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

export function quoteKey(address: string, city: string): string {
  return `${address} | ${city}`.toLowerCase().replace(/\s+/g, ' ').trim();
}

export async function quoteShipping(address: string, city = ''): Promise<QuoteResult> {
  const key = process.env.ORS_API_KEY;
  if (!key) return { status: 'unavailable' };

  const cacheKey = quoteKey(address, city);
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const origin = await getOrigin(key);
    if (!origin) return { status: 'unavailable' };
    const target = await geocode([address, city].filter(Boolean).join(', '), key, origin);
    if (!target) return remember(cacheKey, { status: 'not_found' });

    const parsed = parseRoute(await getRoute(origin, target.point, key));
    if (!parsed) return { status: 'unavailable' };
    return remember(cacheKey, {
      status: 'ok',
      km: parsed.km,
      label: target.label,
      route: {
        steps: parsed.steps,
        path: parsed.path,
        minutes: parsed.minutes,
        routeUrl: buildRouteUrl(origin, target.point),
      },
    });
  } catch (error) {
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
