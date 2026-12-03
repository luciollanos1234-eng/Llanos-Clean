import type { CartLine, CustomerData } from '@/types';
import { formatMoney } from './format';

interface OrderSummary {
  customer: CustomerData;
  lines: CartLine[];
  totalUnits: number;
  total: number;
  /** Número asignado por el servidor; null si el pedido no pudo registrarse. */
  orderNumber?: number | null;
}

/** Arma el texto del pedido que se envía por WhatsApp. */
export function buildOrderMessage({ customer, lines, totalUnits, total, orderNumber }: OrderSummary): string {
  const rows = [
    orderNumber ? `*Nuevo pedido N° ${orderNumber}*` : '*Nuevo pedido*',
    `Cliente: ${customer.name.trim()}`,
    `Dirección de envío: ${customer.address.trim()}, ${customer.city.trim()}`,
    '',
    'Productos:',
    ...lines.map(
      ({ product, quantity, unitPrice, subtotal }) =>
        `- ${quantity} x ${product.name} (Modelo ${product.model}, Cód. ${product.code}, ${product.size}) a ${formatMoney(unitPrice)} c/u = ${formatMoney(subtotal)}`,
    ),
    '',
    `Cantidad total: ${totalUnits} unidades`,
    `Total a cobrar: ${formatMoney(total)} (envío a coordinar)`,
    `Volvé a comprar: ${window.location.origin}`,
  ];

  if (customer.notes.trim()) {
    rows.push('', `Notas: ${customer.notes.trim()}`);
  }

  return rows.join('\n');
}

/**
 * Link de WhatsApp con el mensaje precargado.
 * Si no hay número configurado, WhatsApp deja elegir el contacto.
 */
export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
}
