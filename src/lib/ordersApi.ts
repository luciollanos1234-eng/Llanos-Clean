import type { CartLine, CustomerData } from '@/types';
import type { DeliveryInfo, DeliveryMethod } from './shipping';

export interface ShippingQuote {
  status: 'ok' | 'not_found' | 'out_of_range' | 'unavailable';
  km?: number;
  label?: string;
}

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
  delivery: DeliveryInfo | null;
}

export async function submitOrder(
  customer: CustomerData,
  lines: CartLine[],
  method: DeliveryMethod,
): Promise<SubmittedOrder> {
  try {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer,
        delivery: { method },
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
