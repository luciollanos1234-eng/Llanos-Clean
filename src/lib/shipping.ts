import { formatMoney } from './format.js';
import { DEFAULT_SHIPPING_SETTINGS } from '../defaults';
import type { ShippingSettings } from '../types';

export interface ShippingTier {
  upToKm: number;
  price: number;
}

export const SHIPPING_TIERS: ShippingTier[] = DEFAULT_SHIPPING_SETTINGS.tiers;
export const FREE_SHIPPING_FROM: number | null = DEFAULT_SHIPPING_SETTINGS.freeShippingFrom;
export const MAX_SHIPPING_KM = DEFAULT_SHIPPING_SETTINGS.maxShippingKm;

export type DeliveryMethod = 'pickup' | 'shipping';

export interface DeliveryInfo {
  method: DeliveryMethod;
  km: number | null;
  fee: number | null;
  resolvedAddress?: string;
}

export function shippingFee(
  km: number | null,
  subtotal: number,
  settings: ShippingSettings = DEFAULT_SHIPPING_SETTINGS,
): number | null {
  if (km === null || !Number.isFinite(km) || km > settings.maxShippingKm) return null;
  if (settings.freeShippingFrom !== null && subtotal >= settings.freeShippingFrom) return 0;
  const tier = [...settings.tiers]
    .sort((a, b) => a.upToKm - b.upToKm)
    .find((item) => km <= item.upToKm);
  return tier ? tier.price : null;
}

export function feeText(delivery: DeliveryInfo | undefined): string {
  if (!delivery) return 'Envío: a coordinar';
  if (delivery.method === 'pickup') return 'Retiro en el local (sin costo)';
  if (delivery.fee === null) return 'Envío: a coordinar';
  return delivery.fee === 0 ? 'Envío: gratis' : `Envío: ${formatMoney(delivery.fee)}`;
}
