import { MAX_SHIPPING_KM } from '../src/lib/shipping.js';

const ORS = 'https://api.openrouteservice.org';
const TIMEOUT_MS = 5000;

export type QuoteResult =
  | { status: 'ok'; km: number; label: string }
  | { status: 'not_found' | 'out_of_range' | 'unavailable'; km?: number };

interface Point {
  lon: number;
  lat: number;
}

const cache = new Map<string, QuoteResult>();
let originCache: Point | null = null;

async function getJson(path: string, params: Record<string, string>, key: string): Promise<unknown> {
  const url = `${ORS}${path}?${new URLSearchParams({ api_key: key, ...params }).toString()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`ORS ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

async function geocode(text: string, key: string, focus?: Point): Promise<{ point: Point; label: string } | null> {
  const params: Record<string, string> = { text, 'boundary.country': 'AR', size: '1' };
  if (focus) {
    params['focus.point.lon'] = String(focus.lon);
    params['focus.point.lat'] = String(focus.lat);
  }
  const data = (await getJson('/geocode/search', params, key)) as {
    features?: { geometry?: { coordinates?: unknown[] }; properties?: { label?: unknown } }[];
  };
  const feature = data.features?.[0];
  const [lon, lat] = feature?.geometry?.coordinates ?? [];
  if (!feature || !isNum(lon) || !isNum(lat)) return null;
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

export function parseDistanceKm(data: unknown): number | null {
  const body = data as {
    features?: { properties?: { summary?: { distance?: unknown } } }[];
    routes?: { summary?: { distance?: unknown } }[];
  };
  const meters = body?.features?.[0]?.properties?.summary?.distance ?? body?.routes?.[0]?.summary?.distance;
  return isNum(meters) ? Math.round(meters / 100) / 10 : null;
}

export async function quoteShipping(address: string, city: string, maxShippingKm = MAX_SHIPPING_KM): Promise<QuoteResult> {
  const key = process.env.ORS_API_KEY;
  if (!key) return { status: 'unavailable' };

  const cacheKey = `${address} | ${city} | ${maxShippingKm}`.toLowerCase().replace(/\s+/g, ' ').trim();
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const origin = await getOrigin(key);
    if (!origin) return { status: 'unavailable' };
    const target = await geocode(`${address}, ${city}, Argentina`, key, origin);
    if (!target) return remember(cacheKey, { status: 'not_found' });

    const route = await getJson(
      '/v2/directions/driving-car',
      { start: `${origin.lon},${origin.lat}`, end: `${target.point.lon},${target.point.lat}` },
      key,
    );
    const km = parseDistanceKm(route);
    if (km === null) return { status: 'unavailable' };
    if (km > maxShippingKm) return remember(cacheKey, { status: 'out_of_range', km });
    return remember(cacheKey, { status: 'ok', km, label: target.label });
  } catch {
    return { status: 'unavailable' };
  }
}

function remember(key: string, result: QuoteResult): QuoteResult {
  if (cache.size > 500) cache.clear();
  cache.set(key, result);
  return result;
}
