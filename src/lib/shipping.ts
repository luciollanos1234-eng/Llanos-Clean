import { formatMoney } from './format.js';
import { DEFAULT_SHIPPING_SETTINGS } from '../defaults.js';
import type { ShippingSettings } from '../types';

export type DeliveryMethod = 'pickup' | 'shipping';

export interface DeliveryInfo {
  method: DeliveryMethod;
  km: number | null;
  fee: number | null;
  resolvedAddress?: string;
}

export function shippingFee(
  km: number | null,
  settings: ShippingSettings = DEFAULT_SHIPPING_SETTINGS,
): number | null {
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
