import type { CartLine, CustomerData } from '@/types';
import type { StoreProfile } from '@/types';
import { formatMoney } from './format';
import { feeText, type DeliveryInfo } from './shipping';

interface OrderSummary {
  customer: CustomerData;
  lines: CartLine[];
  totalUnits: number;
  total: number;
  /** Número asignado por el servidor; null si el pedido no pudo registrarse. */
  orderNumber?: number | null;
  delivery: DeliveryInfo;
  store: StoreProfile;
}

/** Arma el texto del pedido que se envía por WhatsApp. */
export function buildOrderMessage({
  customer,
  lines,
  totalUnits,
  total,
  orderNumber,
  delivery,
  store,
}: OrderSummary): string {
  const deliveryRows =
    delivery.method === 'pickup'
      ? [`Entrega: retiro en el local (${store.address})`]
      : [
          `Dirección de envío: ${[customer.address.trim(), customer.city.trim()].filter(Boolean).join(', ')}`,
          ...(delivery.resolvedAddress ? [`Ubicación detectada: ${delivery.resolvedAddress}`] : []),
          ...(delivery.km !== null ? [`Distancia: ${delivery.km} km`] : []),
          ...(delivery.routeUrl ? [`Ruta: ${delivery.routeUrl}`] : []),
        ];
  const rows = [
    orderNumber ? `*Nuevo pedido N° ${orderNumber}*` : '*Nuevo pedido*',
    `Cliente: ${customer.name.trim()}`,
    ...deliveryRows,
    '',
    'Productos:',
    ...lines.map(
      ({ product, quantity, unitPrice, subtotal }) =>
        `- ${quantity} x ${product.name} (Modelo ${product.model}, Cód. ${product.code}, ${product.size}) a ${formatMoney(unitPrice)} c/u = ${formatMoney(subtotal)}`,
    ),
    '',
    `Cantidad total: ${totalUnits} unidades`,
    `Productos: ${formatMoney(total)}`,
    feeText(delivery),
    delivery.fee === null
      ? `Total a cobrar: ${formatMoney(total)} + envío a coordinar`
      : `Total a cobrar: ${formatMoney(total + delivery.fee)}`,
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
