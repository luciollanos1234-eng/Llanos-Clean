import type { CartLine, CustomerData } from '@/types';

/**
 * Registra el pedido en el servidor para que aparezca en el panel de administración.
 * Devuelve el número de pedido, o null si el servidor no respondió (el cliente igual puede avisar por WhatsApp).
 */
export async function submitOrder(customer: CustomerData, lines: CartLine[]): Promise<number | null> {
  try {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer,
        items: lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
      }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { number?: unknown };
    return typeof body.number === 'number' ? body.number : null;
  } catch {
    return null;
  }
}
