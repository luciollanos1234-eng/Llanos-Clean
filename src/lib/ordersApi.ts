import type { CartLine, CustomerData } from '@/types';
import type { DeliveryInfo, DeliveryMethod, RouteSheet } from './shipping';

export interface ShippingQuote {
  status: 'ok' | 'not_found' | 'unavailable';
  km?: number;
  label?: string;
  /** Hoja de ruta (solo cuando status es 'ok'). */
  route?: RouteSheet;
  /** Firma del servidor; se manda con el pedido para no recalcular. */
  token?: string;
}

/** Pide al servidor la distancia por calle hasta la dirección. Nunca lanza. */
export async function fetchShippingQuote(address: string, city: string): Promise<ShippingQuote> {
  try {
    const response = await fetch('/api/shipping/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address, city }),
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
}

/**
 * Registra el pedido en el servidor para que aparezca en el panel de administración.
 * Si el servidor no respondió, el cliente igual puede avisar por WhatsApp.
 */
export async function submitOrder(
  customer: CustomerData,
  lines: CartLine[],
  method: DeliveryMethod,
  quoteToken?: string,
): Promise<SubmittedOrder> {
  try {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer,
        delivery: { method, quoteToken },
        items: lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
      }),
    });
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
