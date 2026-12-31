import type { CartLine, CustomerData } from '@/types';
import type { StoreProfile } from '@/types';
import { formatMoney } from './format.js';
import { feeText, type DeliveryInfo } from './shipping.js';

interface OrderSummary {
  customer: CustomerData;
  lines: CartLine[];
  totalUnits: number;
  total: number;
  /** Número asignado por el servidor; null si el pedido no pudo registrarse. */
  orderNumber?: number | null;
  delivery: DeliveryInfo;
  store: StoreProfile;
  /** Dirección de la tienda, para que el cliente pueda volver desde el chat. */
  storeUrl?: string;
}

/** El cliente escribe texto libre: sin saltos ni asteriscos que rompan el formato del mensaje. */
const clean = (value: string): string => value.replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim();

/** Arma el texto del pedido que se envía por WhatsApp (*negrita*). */
export function buildOrderMessage({
  customer,
  lines,
  totalUnits,
  total,
  orderNumber,
  delivery,
  store,
  storeUrl,
}: OrderSummary): string {
  const pickup = delivery.method === 'pickup';
  const deliveryRows = pickup
    ? ['*Entrega:* Retiro en el local', `*Local:* ${store.address}`, `*Horario:* ${store.hours}`]
    : [
        '*Entrega:* Envío a domicilio',
        `*Dirección:* ${[customer.address, customer.city].map(clean).filter(Boolean).join(', ')}`,
        ...(delivery.pinned ? [`*Ubicación en el mapa:* ${delivery.resolvedAddress ?? 'marcada por el cliente'}`] : []),
        ...(delivery.approximate ? ['*Atención:* ubicación aproximada, confirmar la altura'] : []),
        ...(delivery.km !== null ? [`*Distancia:* ${delivery.km.toLocaleString('es-AR')} km`] : []),
      ];
  const notes = clean(customer.notes);

  return [
    `¡Hola, ${store.name}! Quiero confirmar este pedido:`,
    '',
    orderNumber ? `*PEDIDO N° ${orderNumber}*` : '*PEDIDO*',
    `*Cliente:* ${clean(customer.name)}`,
    ...(customer.phone ? [`*Celular:* ${clean(customer.phone)}`] : []),
    ...(customer.province ? [`*Provincia:* ${clean(customer.province)}`] : []),
    ...deliveryRows,
    ...(notes ? [`*Notas:* ${notes}`] : []),
    '',
    `*PRODUCTOS* (${totalUnits} ${totalUnits === 1 ? 'unidad' : 'unidades'})`,
    ...lines.flatMap(({ product, quantity, unitPrice, subtotal }) => [
      `• ${quantity} x ${product.name} - ${product.size} (Cód. ${product.code})`,
      `   ${quantity > 1 ? `${formatMoney(unitPrice)} c/u = ` : ''}${formatMoney(subtotal)}`,
    ]),
    '',
    `Productos: ${formatMoney(total)}`,
    pickup ? 'Retiro: sin costo' : feeText(delivery),
    delivery.fee === null
      ? `*TOTAL: ${formatMoney(total)} + envío a coordinar*`
      : `*TOTAL A PAGAR: ${formatMoney(total + delivery.fee)}*`,
    ...(store.paymentMethods ? [`*Medios de pago:* ${store.paymentMethods}`] : []),
    ...(!pickup && delivery.routeUrl ? ['', '*Cómo llegar (satélite):*', delivery.routeUrl] : []),
    ...(storeUrl ? ['', `Volver a la tienda: ${storeUrl}`] : []),
  ].join('\n');
}

/** Deja el número como lo pide WhatsApp: solo dígitos y, si es argentino, con 549 adelante (aunque falte el 54). */
export function normalizeWhatsAppNumber(value: string): string {
  const digits = value.replace(/\D/g, '').replace(/^0+/, '');
  if (/^[1-3]\d{9}$/.test(digits)) return `549${digits}`;
  return /^54[1-8]\d{9}$/.test(digits) ? `549${digits.slice(2)}` : digits;
}

/** Número al que se puede escribir. Los argentinos van con característica, sin 0 ni 15. */
export function isValidPhone(value: string): boolean {
  if (!/^[\d\s()+.-]+$/.test(value.trim())) return false;
  const number = normalizeWhatsAppNumber(value);
  if (number.startsWith('54')) return number.length === 13;
  // Doce dígitos que empiezan como característica: es un número argentino con el 15 en el medio.
  return number.length >= 11 && number.length <= 15 && !/^[1-3]\d{11}$/.test(number);
}

/**
 * Link de WhatsApp con el mensaje precargado.
 * Si no hay número configurado, WhatsApp deja elegir el contacto.
 */
export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
}
