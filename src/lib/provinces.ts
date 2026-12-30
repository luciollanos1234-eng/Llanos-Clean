import type { ProvinceContact } from '../types';
import type { GeoPoint } from './shipping';

/** Capital de cada provincia: ahí se abre el mapa y se busca la dirección de un local. */
export const CAPITALS: Record<string, GeoPoint> = {
  'Buenos Aires': { lat: -34.9205, lon: -57.9536 },
  Catamarca: { lat: -28.4696, lon: -65.7795 },
  Chaco: { lat: -27.4512, lon: -58.9866 },
  Chubut: { lat: -43.3002, lon: -65.1023 },
  'Ciudad Autónoma de Buenos Aires': { lat: -34.6037, lon: -58.3816 },
  Córdoba: { lat: -31.4167, lon: -64.1833 },
  Corrientes: { lat: -27.4692, lon: -58.8306 },
  'Entre Ríos': { lat: -31.7333, lon: -60.5297 },
  Formosa: { lat: -26.1775, lon: -58.1781 },
  Jujuy: { lat: -24.1858, lon: -65.2995 },
  'La Pampa': { lat: -36.6167, lon: -64.2833 },
  'La Rioja': { lat: -29.4131, lon: -66.8558 },
  Mendoza: { lat: -32.8895, lon: -68.8458 },
  Misiones: { lat: -27.3671, lon: -55.8961 },
  Neuquén: { lat: -38.9516, lon: -68.0591 },
  'Río Negro': { lat: -40.8135, lon: -62.9967 },
  Salta: { lat: -24.7821, lon: -65.4232 },
  'San Juan': { lat: -31.5375, lon: -68.5364 },
  'San Luis': { lat: -33.295, lon: -66.3356 },
  'Santa Cruz': { lat: -51.623, lon: -69.2168 },
  'Santa Fe': { lat: -31.6333, lon: -60.7 },
  'Santiago del Estero': { lat: -27.7951, lon: -64.2615 },
  'Tierra del Fuego': { lat: -54.8019, lon: -68.303 },
  Tucumán: { lat: -26.8304, lon: -65.2038 },
};

export const PROVINCES = Object.keys(CAPITALS);

export const isProvince = (value: unknown): value is string => PROVINCES.some((province) => province === value);

/** Número y local propios de una provincia; undefined si la atienden los principales. */
export const contactFor = (contacts: ProvinceContact[], province: string | undefined): ProvinceContact | undefined =>
  contacts.find((contact) => contact.province === province);

/** Dirección completa en una línea. */
export const fullAddress = (customer: { address: string; city: string; province?: string }): string =>
  [...new Set([customer.address, customer.city, customer.province].filter(Boolean))].join(', ');

/** Dónde se entrega el pedido, para el panel y el email. */
export function deliveryPlace(
  customer: { address: string; city: string; province?: string },
  delivery: { method: string; originAddress?: string } | undefined,
): string {
  if (delivery?.method !== 'pickup') return fullAddress(customer);
  const place = delivery.originAddress ? `Retira en el local de ${delivery.originAddress}` : 'Retira en el local';
  return `${place}${customer.province ? ` (cliente de ${customer.province})` : ''}`;
}
