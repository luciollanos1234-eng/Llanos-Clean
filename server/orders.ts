import { randomUUID } from 'node:crypto';
import { computeAccounting } from '../src/features/admin/lib/accounting.js';
import { isIsoDate } from '../src/features/admin/lib/validation.js';
import type { Product } from '../src/types';
import type { Movement, Order, OrderCustomer, OrderStage, OrderStatus, ServerData } from '../src/features/admin/types';
import { isProvince } from '../src/lib/provinces.js';
import { finalPrice } from '../src/lib/pricing.js';
import type { DeliveryInfo, DeliveryMethod, GeoPoint } from '../src/lib/shipping.js';
import { isValidPhone } from '../src/lib/whatsapp.js';
import { HttpError } from './errors.js';
import { readPoint } from './shipping.js';

export interface OrderInput {
  customer: OrderCustomer;
  items: { productId: string; quantity: number }[];
  /** Lo que eligió el cliente; el servidor completa km y precio. */
  method: DeliveryMethod;
  /** Firma del cálculo de envío hecho en el checkout (opcional). */
  quoteToken?: string;
  /** Punto que el cliente marcó en el mapa (opcional). */
  point?: GeoPoint;
  delivery?: DeliveryInfo;
}

export const ORDER_STAGES: readonly OrderStage[] = ['preparing', 'shipped'];
export const ORDER_STATUSES: readonly OrderStatus[] = ['pending', 'completed', 'cancelled'];

function readText(value: unknown, field: string, max: number, required: boolean): string {
  const text = value === undefined || value === null ? '' : value;
  if (typeof text !== 'string') throw new HttpError(400, `Campo inválido: ${field}.`);
  const trimmed = text.trim();
  if (required && !trimmed) throw new HttpError(400, `Falta completar: ${field}.`);
  if (trimmed.length > max) throw new HttpError(400, `El campo ${field} es demasiado largo.`);
  return trimmed;
}

/** Valida el pedido que llega de la tienda (dato no confiable). */
export function parseOrderInput(raw: unknown, products: Product[]): OrderInput {
  if (typeof raw !== 'object' || raw === null) throw new HttpError(400, 'Pedido inválido.');
  const body = raw as Record<string, unknown>;

  const rawCustomer = (typeof body.customer === 'object' && body.customer !== null ? body.customer : {}) as Record<
    string,
    unknown
  >;
  const rawDelivery = (typeof body.delivery === 'object' && body.delivery !== null ? body.delivery : {}) as Record<
    string,
    unknown
  >;
  if (rawDelivery.method !== undefined && rawDelivery.method !== 'pickup' && rawDelivery.method !== 'shipping') {
    throw new HttpError(400, 'Forma de entrega inválida.');
  }
  const method: DeliveryMethod = rawDelivery.method === 'pickup' ? 'pickup' : 'shipping';
  const needsAddress = method === 'shipping';
  const province = readText(rawCustomer.province, 'provincia', 60, false);
  if (province && !isProvince(province)) throw new HttpError(400, 'Provincia inválida.');
  // Opcional acá: una tienda abierta desde antes de esta función todavía no lo manda.
  const phone = readText(rawCustomer.phone, 'celular', 30, false);
  if (phone && !isValidPhone(phone)) throw new HttpError(400, 'Revisá el celular: característica y número, sin 0 ni 15.');
  const customer: OrderCustomer = {
    name: readText(rawCustomer.name, 'nombre', 100, true),
    ...(phone ? { phone } : {}),
    address: readText(rawCustomer.address, 'dirección', 200, needsAddress),
    city: readText(rawCustomer.city, 'localidad', 100, false),
    ...(province ? { province } : {}),
    notes: readText(rawCustomer.notes, 'notas', 500, false),
  };

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) {
    throw new HttpError(400, 'El pedido no tiene productos.');
  }

  const productById = new Map(products.map((product) => [product.id, product]));
  const quantities = new Map<string, number>();
  for (const rawItem of body.items as unknown[]) {
    const item = (typeof rawItem === 'object' && rawItem !== null ? rawItem : {}) as Record<string, unknown>;
    const { productId, quantity } = item;
    if (typeof productId !== 'string' || !productById.get(productId)?.active) {
      throw new HttpError(400, 'El pedido incluye un producto inexistente.');
    }
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
      throw new HttpError(400, 'Cantidad inválida en el pedido.');
    }
    const merged = (quantities.get(productId) ?? 0) + quantity;
    if (merged > 999) throw new HttpError(400, 'Cantidad inválida en el pedido.');
    quantities.set(productId, merged);
  }

  return {
    customer,
    method,
    quoteToken: typeof rawDelivery.quoteToken === 'string' ? rawDelivery.quoteToken.slice(0, 2000) : undefined,
    point: readPoint(rawDelivery.point) ?? undefined,
    items: [...quantities].map(([productId, quantity]) => ({ productId, quantity })),
  };
}

/** Total de los productos con los precios vigentes, para saber si corresponde envío gratis. */
export function productsTotal(items: OrderInput['items'], products: Product[]): number {
  const productById = new Map(products.map((product) => [product.id, product]));
  return items.reduce((sum, { productId, quantity }) => {
    const product = productById.get(productId);
    return product ? sum + quantity * finalPrice(product) : sum;
  }, 0);
}

/** Crea el pedido pendiente con los precios vigentes del servidor. */
export function createOrder(data: ServerData, input: OrderInput, products: Product[]): Order {
  const productById = new Map(products.map((product) => [product.id, product]));
  const items = input.items.map(({ productId, quantity }) => {
    const product = productById.get(productId);
    if (!product?.active) throw new HttpError(400, 'El producto ya no está disponible para pedidos.');
    return {
      productId,
      productName: product.name,
      model: product.model,
      quantity,
      unitPrice: finalPrice(product),
    };
  });

  // Sin stock cargado no se vende. No es 409: ese código se reintenta.
  const { positions } = computeAccounting(data);
  const shortages = items.flatMap((item) => {
    const stock = positions.get(item.productId)?.stock ?? 0;
    if (stock >= item.quantity) return [];
    return [stock > 0 ? `${item.productName} (quedan ${stock})` : `${item.productName} (sin stock)`];
  });
  if (shortages.length > 0) {
    throw new HttpError(422, `No hay stock suficiente de ${shortages.join('; ')}. Ajustá las cantidades y volvé a enviar.`);
  }

  const order: Order = {
    id: randomUUID(),
    number: data.nextOrderNumber,
    createdAt: Date.now(),
    status: 'pending',
    customer: input.customer,
    items,
    total: items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    delivery: input.delivery ?? { method: input.method, km: null, fee: null },
  };

  data.nextOrderNumber += 1;
  data.orders.push(order);
  return order;
}

/**
 * Cambia el estado de un pedido.
 * - Al concretarlo se registran las ventas (descuentan stock y suman a ingresos y ganancias).
 * - Al cancelarlo o volverlo a pendiente se quitan esas ventas y todo se recalcula.
 */
export function changeOrderStatus(
  data: ServerData,
  orderId: string,
  status: OrderStatus,
  date: string | undefined,
  products: Product[],
): void {
  const order = data.orders.find((candidate) => candidate.id === orderId);
  if (!order) throw new HttpError(404, 'Pedido no encontrado.');
  if (order.status === status) return;

  data.movements = data.movements.filter((movement) => !(movement.type === 'sale' && movement.orderId === order.id));

  if (status === 'completed') {
    if (!isIsoDate(date)) throw new HttpError(400, 'Indicá la fecha de la venta.');

    const productById = new Map(products.map((product) => [product.id, product]));
    const { positions } = computeAccounting(data);
    const shortages = order.items.flatMap((item) => {
      const stock = positions.get(item.productId)?.stock ?? 0;
      if (stock >= item.quantity) return [];
      const name = item.productName ?? productById.get(item.productId)?.name ?? item.productId;
      return [`${name} (hay ${stock}, el pedido pide ${item.quantity})`];
    });
    if (shortages.length > 0) {
      throw new HttpError(
        409,
        `No se puede concretar: falta stock de ${shortages.join('; ')}. Registrá una compra de stock primero.`,
      );
    }

    for (const item of order.items) {
      data.movements.push({
        id: randomUUID(),
        createdAt: Date.now(),
        type: 'sale',
        date,
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        note: `Pedido #${order.number} · ${order.customer.name}`,
        orderId: order.id,
      } satisfies Movement);
    }
    order.completedAt = Date.now();
    order.paid ??= false;
  } else {
    delete order.completedAt;
  }

  if (status !== 'completed') delete order.stage;
  order.status = status;
}

/** Avance y cobro de un pedido. No mueven stock ni resultados. */
export function updateOrderDetails(data: ServerData, orderId: string, raw: unknown): void {
  const order = data.orders.find((candidate) => candidate.id === orderId);
  if (!order) throw new HttpError(404, 'Pedido no encontrado.');
  const { stage, paid } = (raw ?? {}) as { stage?: unknown; paid?: unknown };
  if (stage !== undefined) {
    if (stage !== null && !ORDER_STAGES.includes(stage as OrderStage)) throw new HttpError(400, 'Avance inválido.');
    if (order.status !== 'pending') throw new HttpError(409, 'Solo se cambia el avance de los pedidos pendientes.');
    if (stage === null) delete order.stage;
    else order.stage = stage as OrderStage;
  }
  if (paid !== undefined) {
    if (typeof paid !== 'boolean') throw new HttpError(400, 'Dato de cobro inválido.');
    order.paid = paid;
  }
}
