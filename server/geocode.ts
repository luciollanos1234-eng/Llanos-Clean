/**
 * Búsqueda de direcciones. Consulta dos buscadores a la vez (Pelias y Photon, ambos de HeiGIT) porque
 * ninguno conoce todas las calles, y solo acepta resultados cuyo nombre de calle coincide con lo pedido.
 * HeiGIT retira Pelias el 31/03/2027: desde entonces alcanza con quitar `searchPelias`.
 */
import type { GeoPoint } from '../src/lib/shipping.js';
import { getJson } from './heigit.js';

/** Sin localidad que lo confirme, un resultado más lejano que esto se considera de otra ciudad. */
const MAX_UNCONFIRMED_KM = 60;

export interface GeocodeResult {
  point: GeoPoint;
  label: string;
  /** Se encontró la calle pero no la altura exacta: conviene que el cliente la confirme en el mapa. */
  approximate: boolean;
}

interface ParsedAddress {
  street: string;
  number: string;
  city: string;
  province?: string;
}

interface Candidate {
  point: GeoPoint;
  label: string;
  street: string;
  number: string;
  /** Nombre de un lugar (hospital, plaza…), si el resultado no es una calle. */
  place: string;
  /** Provincia, si el buscador la informa. */
  region?: string;
}

const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

const words = (value: string): string[] =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Palabras que la gente escribe u omite sin que cambie la calle. */
const OPTIONAL_WORDS = new Set([
  'avenida', 'calle', 'pasaje', 'boulevard', 'general', 'doctor', 'de', 'del', 'la', 'las', 'los', 'el', 'y',
]);

const UNIT_DETAILS =
  /^(.*?\d\S*)[\s,]+(?:piso|pb|planta baja|depto|dpto|dto|departamento|timbre|torre|block|bloque|local|oficina|of|casa|unidad)\b.*$/i;

/** Separa calle, altura y localidad, y saca lo que confunde a los buscadores (piso, depto, abreviaturas). */
export function parseAddress(address: string, city: string): ParsedAddress {
  const withoutUnit = address.replace(UNIT_DETAILS, '$1');
  const [first, ...rest] = withoutUnit.split(',').map((part) => part.trim()).filter(Boolean);
  const cleaned = (first ?? '')
    .replace(/\b(?:av|avda|avd)\b\.?/gi, 'avenida')
    .replace(/\b(?:pje|psje|pasaje|calle)\b\.?/gi, ' ')
    .replace(/\b(?:gral)\b\.?/gi, 'general')
    .replace(/\b(?:bv|bvd|blvd|bulevar)\b\.?/gi, 'boulevard')
    .replace(/(?:\b(?:nro|num|numero|número)\b\.?|n[°º])/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const match = /^(.*\D)\s+(\d{1,5})$/.exec(cleaned);
  return {
    street: match ? match[1].trim() : cleaned,
    number: match ? match[2] : '',
    city: city.trim() || rest.join(', '),
  };
}

/** Igualdad que tolera una letra de diferencia en palabras largas ("Araoz" / "Araos"). */
function similar(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const restA = a.slice(i);
  const restB = b.slice(i);
  return restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1);
}

function includesAll(wanted: string, found: string): boolean {
  const needed = words(wanted).filter((word) => !OPTIONAL_WORDS.has(word));
  const available = words(found);
  return needed.length > 0 && needed.every((word) => available.some((candidate) => similar(word, candidate)));
}

export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(h));
}

/** Los buscadores nombran a la Ciudad de Buenos Aires de varias formas: alcanza con "Buenos Aires". */
const sameProvince = (wanted: string, found: string): boolean =>
  includesAll(wanted.replace('Ciudad Autónoma de ', ''), found);

/** Elige el mejor resultado o null si ninguno corresponde a la dirección pedida. */
export function pickCandidate(
  wanted: ParsedAddress,
  candidates: Candidate[],
  origin?: GeoPoint,
): GeocodeResult | null {
  const ranked = candidates
    .flatMap((candidate) => {
      // La misma calle existe en muchas provincias.
      if (wanted.province && candidate.region && !sameProvince(wanted.province, candidate.region)) return [];
      const streetOk = includesAll(wanted.street, candidate.street);
      // Un comercio puede llamarse igual que una calle: solo vale si no se pidió una altura.
      const placeOk = !wanted.number && includesAll(wanted.street, candidate.place);
      if (!streetOk && !placeOk) return [];
      const cityOk = !!wanted.city && includesAll(wanted.city, candidate.label);
      const km = origin ? distanceKm(origin, candidate.point) : 0;
      if (!cityOk && km > MAX_UNCONFIRMED_KM) return [];
      const exact = placeOk || (!!wanted.number && candidate.number === wanted.number);
      const wrongCity = !!wanted.city && !cityOk;
      return [{ candidate, km, exact, wrongCity }];
    })
    .sort(
      (a, b) =>
        Number(a.wrongCity) - Number(b.wrongCity) || Number(b.exact) - Number(a.exact) || a.km - b.km,
    );
  const best = ranked[0];
  if (!best) return null;
  return {
    point: best.candidate.point,
    label: best.candidate.label,
    approximate: !best.exact || best.wrongCity,
  };
}

interface FeatureCollection {
  features?: { geometry?: { coordinates?: unknown[] }; properties?: Record<string, unknown> }[];
}

function readFeatures(data: unknown, read: (props: Record<string, unknown>) => Omit<Candidate, 'point'> | null): Candidate[] {
  return ((data as FeatureCollection | null)?.features ?? []).flatMap((feature) => {
    const [lon, lat] = feature.geometry?.coordinates ?? [];
    const candidate = read(feature.properties ?? {});
    return candidate && isNum(lon) && isNum(lat) ? [{ ...candidate, point: { lat, lon } }] : [];
  });
}

async function searchPelias(query: string, key: string, origin?: GeoPoint): Promise<Candidate[]> {
  const data = await getJson(
    '/pelias/v1/search',
    {
      api_key: key,
      text: query,
      size: '5',
      ...(origin ? { 'focus.point.lon': String(origin.lon), 'focus.point.lat': String(origin.lat) } : {}),
    },
    key,
  );
  return readFeatures(data, (props) => {
    const layer = text(props.layer);
    // Ciudades, barrios y provincias no sirven: medirían la distancia hasta su centro.
    if (!['address', 'street', 'venue', 'intersection'].includes(layer)) return null;
    const street = text(props.street) || (layer === 'venue' ? '' : text(props.name));
    const number = text(props.housenumber);
    const label = text(props.label).replace(/, TM, Argentina$/, ', Tucumán');
    return {
      // Pelias pone la altura adelante ("800 Lamadrid"); acá se escribe al revés.
      label: number && label.startsWith(`${number} ${street}`) ? label.replace(`${number} ${street}`, `${street} ${number}`) : label,
      street,
      number,
      place: layer === 'venue' ? text(props.name) : '',
      region: text(props.region),
    };
  });
}

async function searchPhoton(query: string, key: string, origin?: GeoPoint): Promise<Candidate[]> {
  const data = await getJson(
    '/photon/v1/api',
    { q: query, limit: '5', ...(origin ? { lon: String(origin.lon), lat: String(origin.lat) } : {}) },
    key,
  );
  return readFeatures(data, (props) => {
    const type = text(props.type);
    if (type !== 'house' && type !== 'street') return null;
    const name = text(props.name);
    const street = text(props.street) || (type === 'street' ? name : '');
    const number = text(props.housenumber);
    const place = type === 'house' ? name : '';
    const area = [text(props.district), text(props.city) || text(props.county), text(props.state)];
    return {
      label: [...new Set([place, [street, number].filter(Boolean).join(' '), ...area].filter(Boolean))].join(', '),
      street,
      number,
      place,
      region: text(props.state),
    };
  });
}

/** A más distancia que esto, la calle encontrada ya no describe dónde está el punto. */
const MAX_NEAREST_KM = 0.15;

/** Calle más cercana a un punto. Es solo una ayuda: ante cualquier falla devuelve null. */
export async function nearestAddress(point: GeoPoint, key: string): Promise<{ address: string; city: string } | null> {
  try {
    const data = (await getJson(
      '/photon/v1/reverse',
      { lat: String(point.lat), lon: String(point.lon), limit: '5' },
      key,
    )) as FeatureCollection | null;
    for (const { geometry, properties = {} } of data?.features ?? []) {
      const [lon, lat] = geometry?.coordinates ?? [];
      const street = text(properties.street) || (properties.type === 'street' ? text(properties.name) : '');
      if (!street || !isNum(lon) || !isNum(lat)) continue;
      // El punto de una calle es su centro y puede quedar lejos aunque pase por la puerta.
      if (properties.type !== 'street' && distanceKm(point, { lat, lon }) > MAX_NEAREST_KM) continue;
      return {
        address: [street, text(properties.housenumber)].filter(Boolean).join(' ').slice(0, 200),
        city: text(properties.city).slice(0, 100),
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** Busca una dirección. Devuelve null si no hay coincidencia y lanza si el servicio no respondió. */
export async function geocode(
  address: string,
  city: string,
  key: string,
  origin?: GeoPoint,
  province = '',
): Promise<GeocodeResult | null> {
  const wanted: ParsedAddress = { ...parseAddress(address, city), province };
  if (!wanted.street) return null;
  let failure: unknown;
  // Si con la altura no aparece, se prueba solo la calle.
  const attempts = wanted.number ? [`${wanted.street} ${wanted.number}`, wanted.street] : [wanted.street];
  for (const street of attempts) {
    const query = [street, wanted.city, province].filter(Boolean).join(', ');
    const searches = [searchPelias(query, key, origin), searchPhoton(query, key, origin)];
    // Si un buscador ya dio la dirección exacta, no se espera al más lento.
    const exact = searches.map(async (search) => {
      const found = pickCandidate(wanted, await search, origin);
      if (!found || found.approximate) throw new Error('sin coincidencia exacta');
      return found;
    });
    const quick = await Promise.any(exact).catch(() => null);
    if (quick) return quick;

    const results = await Promise.allSettled(searches);
    const found = pickCandidate(
      wanted,
      results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])),
      origin,
    );
    if (found) return found;
    failure ??= results.find((result) => result.status === 'rejected')?.reason;
  }
  if (failure) throw failure;
  return null;
}
