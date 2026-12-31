import type { AdminSettings, Movement, Order, ServerData } from '../src/features/admin/types';
import { isIsoDate, parseNewMovement } from '../src/features/admin/lib/validation.js';
import { DEFAULT_SHIPPING_SETTINGS, DEFAULT_STORE_PROFILE } from '../src/defaults.js';
import type { ProductCatalog } from '../src/types';
import { parseCatalog } from './catalog.js';
import { parseServerData } from './db.js';
import { parseShippingSettings, parseStoreProfile } from './settings.js';
import { isProvince } from '../src/lib/provinces.js';
import { HttpError } from './errors.js';
import { readPoint } from './shipping.js';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length <= max;
const isMoney = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10_000_000_000;

function parseOrder(raw: unknown, productIds: ReadonlySet<string>): Order {
  if (!isRecord(raw) || !isRecord(raw.customer) || !Array.isArray(raw.items)) {
    throw new HttpError(400, 'El respaldo contiene un pedido inválido.');
  }
  const { customer } = raw;
  if (
    typeof raw.id !== 'string' ||
    !raw.id ||
    typeof raw.number !== 'number' ||
    !Number.isInteger(raw.number) ||
    raw.number < 1 ||
    typeof raw.createdAt !== 'number' ||
    !Number.isFinite(raw.createdAt) ||
    !['pending', 'completed', 'cancelled'].includes(String(raw.status)) ||
    !isText(customer.name, 100) ||
    (customer.phone !== undefined && !isText(customer.phone, 30)) ||
    (raw.stage !== undefined && !['preparing', 'shipped'].includes(String(raw.stage))) ||
    (raw.paid !== undefined && typeof raw.paid !== 'boolean') ||
    !isText(customer.address, 200) ||
    !isText(customer.city, 100) ||
    (customer.province !== undefined && !isProvince(customer.province)) ||
    !isText(customer.notes, 500) ||
    raw.items.length < 1 ||
    raw.items.length > 100 ||
    !isMoney(raw.total)
  ) {
    throw new HttpError(400, 'El respaldo contiene un pedido inválido.');
  }
  const items = raw.items.map((rawItem) => {
    if (
      !isRecord(rawItem) ||
      typeof rawItem.productId !== 'string' ||
      !productIds.has(rawItem.productId) ||
      typeof rawItem.quantity !== 'number' ||
      !Number.isInteger(rawItem.quantity) ||
      rawItem.quantity < 1 ||
      rawItem.quantity > 999 ||
      !isMoney(rawItem.unitPrice) ||
      rawItem.unitPrice <= 0 ||
      (rawItem.productName !== undefined && !isText(rawItem.productName, 120)) ||
      (rawItem.model !== undefined && !isText(rawItem.model, 80))
    ) {
      throw new HttpError(400, 'El respaldo contiene un producto de pedido inválido.');
    }
    return {
      productId: rawItem.productId,
      ...(typeof rawItem.productName === 'string' ? { productName: rawItem.productName } : {}),
      ...(typeof rawItem.model === 'string' ? { model: rawItem.model } : {}),
      quantity: rawItem.quantity,
      unitPrice: rawItem.unitPrice,
    };
  });
  const expectedTotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  if (Math.abs(expectedTotal - raw.total) > 0.01) throw new HttpError(400, 'El total de un pedido no coincide con sus productos.');

  if (raw.delivery !== undefined) {
    if (
      !isRecord(raw.delivery) ||
      !['pickup', 'shipping'].includes(String(raw.delivery.method)) ||
      (raw.delivery.km !== null && (typeof raw.delivery.km !== 'number' || !Number.isFinite(raw.delivery.km) || raw.delivery.km < 0)) ||
      (raw.delivery.fee !== null && !isMoney(raw.delivery.fee)) ||
      (raw.delivery.originAddress !== undefined && !isText(raw.delivery.originAddress, 200)) ||
      (raw.delivery.resolvedAddress !== undefined && !isText(raw.delivery.resolvedAddress, 300)) ||
      (raw.delivery.routeUrl !== undefined &&
        (!isText(raw.delivery.routeUrl, 500) || !raw.delivery.routeUrl.startsWith('https://www.google.com/maps/'))) ||
      (raw.delivery.point !== undefined && !readPoint(raw.delivery.point))
    ) {
      throw new HttpError(400, 'El respaldo contiene datos de entrega inválidos.');
    }
  }
  if (raw.completedAt !== undefined && (typeof raw.completedAt !== 'number' || !Number.isFinite(raw.completedAt))) {
    throw new HttpError(400, 'El respaldo contiene una fecha de venta inválida.');
  }
  return raw as unknown as Order;
}

function parseSettings(raw: unknown, productIds: ReadonlySet<string>): AdminSettings {
  if (!isRecord(raw) || !isMoney(raw.initialInvestment) || !isIsoDate(raw.investmentDate) || !isRecord(raw.minStock)) {
    throw new HttpError(400, 'El respaldo contiene una configuración inválida.');
  }
  for (const [productId, value] of Object.entries(raw.minStock)) {
    if (!productIds.has(productId) || typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new HttpError(400, 'El respaldo contiene niveles de stock mínimo inválidos.');
    }
  }
  return {
    initialInvestment: raw.initialInvestment,
    investmentDate: raw.investmentDate,
    minStock: raw.minStock as Record<string, number>,
    store: parseStoreProfile(raw.store ?? DEFAULT_STORE_PROFILE),
    shipping: parseShippingSettings(raw.shipping ?? DEFAULT_SHIPPING_SETTINGS),
  };
}

export function parseAdminBackup(raw: unknown): { data: ServerData; catalog: ProductCatalog } {
  if (!isRecord(raw)) throw new HttpError(400, 'El archivo no es un respaldo válido.');
  let catalog: ProductCatalog;
  try {
    catalog = parseCatalog({ categories: raw.categories, products: raw.products, tips: raw.tips });
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : 'El catálogo del respaldo es inválido.');
  }
  const productIds = new Set(catalog.products.map((product) => product.id));
  let parsedData: ServerData;
  try {
    parsedData = parseServerData(raw);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : 'Los datos del respaldo son inválidos.');
  }
  parsedData.settings = parseSettings(parsedData.settings, productIds);

  const orderIds = new Set<string>();
  const orderNumbers = new Set<number>();
  parsedData.orders = parsedData.orders.map((order) => {
    const valid = parseOrder(order, productIds);
    if (orderIds.has(valid.id) || orderNumbers.has(valid.number)) {
      throw new HttpError(400, 'El respaldo contiene pedidos duplicados.');
    }
    orderIds.add(valid.id);
    orderNumbers.add(valid.number);
    return valid;
  });
  if (
    parsedData.nextOrderNumber < 1 ||
    !Number.isInteger(parsedData.nextOrderNumber) ||
    parsedData.nextOrderNumber <= Math.max(0, ...orderNumbers)
  ) {
    throw new HttpError(400, 'El siguiente número de pedido del respaldo es inválido.');
  }

  const movementIds = new Set<string>();
  parsedData.movements = parsedData.movements.map((rawMovement) => {
    if (
      !isRecord(rawMovement) ||
      typeof rawMovement.id !== 'string' ||
      !rawMovement.id ||
      typeof rawMovement.createdAt !== 'number' ||
      !Number.isFinite(rawMovement.createdAt)
    ) {
      throw new HttpError(400, 'El respaldo contiene un movimiento inválido.');
    }
    if (movementIds.has(rawMovement.id)) throw new HttpError(400, 'El respaldo contiene movimientos duplicados.');
    movementIds.add(rawMovement.id);
    const compatible = rawMovement.type === 'expense' && rawMovement.expenseCategory === undefined
      ? { ...rawMovement, expenseCategory: 'other' }
      : rawMovement;
    const movement = parseNewMovement(compatible, productIds);
    if (!movement) throw new HttpError(400, 'El respaldo contiene un movimiento inválido.');
    if (
      movement.type === 'sale' &&
      'orderId' in rawMovement &&
      (typeof rawMovement.orderId !== 'string' || !orderIds.has(rawMovement.orderId))
    ) {
      throw new HttpError(400, 'El respaldo contiene una venta vinculada a un pedido inexistente.');
    }
    return {
      ...movement,
      id: rawMovement.id,
      createdAt: rawMovement.createdAt,
      ...(movement.type === 'sale' && typeof rawMovement.orderId === 'string' ? { orderId: rawMovement.orderId } : {}),
    } as Movement;
  });
  return { data: parsedData, catalog };
}
