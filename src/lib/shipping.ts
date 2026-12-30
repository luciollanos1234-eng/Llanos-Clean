import { formatMoney } from './format.js';
import { DEFAULT_SHIPPING_SETTINGS } from '../defaults.js';
import type { ShippingSettings } from '../types';

export type DeliveryMethod = 'pickup' | 'shipping';

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface DeliveryInfo {
  method: DeliveryMethod;
  km: number | null;
  fee: number | null;
  /** Dirección tal como la entendió el mapa, para que el cliente la confirme. */
  resolvedAddress?: string;
  /** Link de Google Maps con la ruta local → dirección (solo envíos calculados). */
  routeUrl?: string;
  /** Punto de entrega usado para medir la distancia. */
  point?: GeoPoint;
  /** Local de la provincia que atiende el pedido (vacío: el principal). */
  originAddress?: string;
  /** El cliente marcó el punto en el mapa: el precio depende de esa marca, no de la dirección escrita. */
  pinned?: boolean;
  /** Se encontró la calle pero no la altura exacta. */
  approximate?: boolean;
}

/** Vista satelital y viaje en auto. Los links documentados de Google (api=1) no permiten elegir satélite en rutas. */
const GOOGLE_SATELLITE = 'data=!3m1!1e3!4m2!4m1!3e0';
const asText = (place: GeoPoint | string): string =>
  typeof place === 'string' ? encodeURIComponent(place) : `${Number(place.lat.toFixed(6))},${Number(place.lon.toFixed(6))}`;

/** Link de Google Maps, en vista satelital, con la ruta en auto. Sin origen, Google usa la ubicación actual. */
export function buildRouteUrl(origin: GeoPoint | string, dest: GeoPoint | string): string {
  return `https://www.google.com/maps/dir/${asText(origin)}/${asText(dest)}/${GOOGLE_SATELLITE}`;
}

/** Los pedidos viejos guardaron el link en formato mapa: se convierte a satélite al mostrarlo. */
export function toSatelliteUrl(url: string): string {
  try {
    const params = new URL(url).searchParams;
    const destination = params.get('destination');
    return destination ? buildRouteUrl(params.get('origin') ?? '', destination) : url;
  } catch {
    return url;
  }
}

/** Un paso de la hoja de ruta. */
export interface RouteStep {
  instruction: string;
  /** Distancia del tramo en metros. */
  meters: number;
}

/** Hoja de ruta desde el local hasta la dirección de entrega. */
export interface RouteSheet {
  steps: RouteStep[];
  /** Trazado simplificado [lon, lat] para dibujarlo. */
  path: [number, number][];
  minutes: number | null;
  routeUrl: string;
}

/** Cuánto falta comprar para el envío gratis: 0 si ya se alcanzó, null si la promoción está desactivada. */
export function missingForFreeShipping(productsTotal: number, settings: ShippingSettings): number | null {
  if (!(settings.freeFromAmount > 0)) return null;
  // Los descuentos dejan decimales mínimos: se compara el total redondeado, como lo ve el cliente.
  return Math.max(0, settings.freeFromAmount - Math.round(productsTotal));
}

export function shippingFee(
  km: number | null,
  settings: ShippingSettings = DEFAULT_SHIPPING_SETTINGS,
  productsTotal = 0,
): number | null {
  if (missingForFreeShipping(productsTotal, settings) === 0) return 0;
  if (km === null || !Number.isFinite(km) || km < 0) return null;
  if (km < settings.chargeFromKm) return 0;
  return Math.round(km * settings.pricePerKm);
}

export function feeText(delivery: DeliveryInfo | undefined): string {
  if (!delivery) return 'Envío: a coordinar';
  if (delivery.method === 'pickup') return 'Retiro en el local (sin costo)';
  if (delivery.fee === null) return 'Envío: a coordinar';
  return delivery.fee === 0 ? 'Envío: gratis' : `Envío: ${formatMoney(delivery.fee)}`;
}
