import type { CartLine, CustomerData } from '@/types';
import type { DeliveryInfo, DeliveryMethod, GeoPoint, RouteSheet } from './shipping';

export interface ShippingQuote {
  status: 'ok' | 'not_found' | 'unavailable';
  km?: number;
  label?: string;
  /** Hoja de ruta (solo cuando status es 'ok'). */
  route?: RouteSheet;
  point?: GeoPoint;
  /** El cliente marcó el punto en el mapa. */
  pinned?: boolean;
  /** Calle más cercana al punto marcado. */
  nearest?: { address: string; city: string };
  /** Se encontró la calle pero no la altura exacta. */
  approximate?: boolean;
  /** Firma del servidor; se manda con el pedido para no recalcular. */
  token?: string;
}

/** Pide al servidor la distancia por calle hasta la dirección o hasta un punto del mapa. Nunca lanza. */
export async function fetchShippingQuote(
  target: ({ address: string; city: string; province?: string } | { point: GeoPoint }) & {
    /** Local de salida; sin esto se usa el principal. */
    origin?: GeoPoint;
  },
): Promise<ShippingQuote> {
  try {
    const response = await fetch('/api/shipping/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(target),
    });
    if (!response.ok) return { status: 'unavailable' };
    return (await response.json()) as ShippingQuote;
  } catch {
    return { status: 'unavailable' };
  }
}

export interface SubmittedOrder {
  number: number | null;
  /** Entrega confirmada por el servidor (null si no respondió). */
  delivery: DeliveryInfo | null;
  /** El servidor revisó el pedido y pide corregirlo (por ejemplo, falta stock): no hay que mandarlo por WhatsApp. */
  rejected?: string;
}

/**
 * Registra el pedido en el servidor para que aparezca en el panel de administración.
 * Si el servidor no respondió, el cliente igual puede avisar por WhatsApp.
 */
export async function submitOrder(
  customer: CustomerData,
  lines: CartLine[],
  method: DeliveryMethod,
  quote?: { token?: string; point?: GeoPoint },
): Promise<SubmittedOrder> {
  try {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer,
        delivery: { method, quoteToken: quote?.token, point: quote?.point },
        items: lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
      }),
    });
    if (response.status === 400 || response.status === 422) {
      const failure = (await response.json().catch(() => null)) as { error?: string } | null;
      return { number: null, delivery: null, rejected: failure?.error ?? 'Revisá los datos del pedido.' };
    }
    if (!response.ok) return { number: null, delivery: null };
    const body = (await response.json()) as { number?: unknown; delivery?: DeliveryInfo };
    return {
      number: typeof body.number === 'number' ? body.number : null,
      delivery: body.delivery ?? null,
    };
  } catch {
    return { number: null, delivery: null };
  }
}
