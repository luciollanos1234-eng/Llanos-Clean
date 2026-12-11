import type { NewMovement } from '../types';
import { EXPENSE_CATEGORIES } from '../expenseCategories.js';

/** Validación pura (sin DOM ni Node) usada por el servidor para aceptar movimientos. */
const MAX_NOTE = 200;
const MAX_MONEY = 10_000_000_000;
const MAX_QUANTITY = 100_000;

export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

const isMoney = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_MONEY;

const isQuantity = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= MAX_QUANTITY;

/** Convierte el cuerpo de una solicitud en un movimiento válido, o null. Ignora cualquier orderId enviado. */
export function parseNewMovement(raw: unknown, knownProductIds: ReadonlySet<string>): NewMovement | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!isIsoDate(r.date)) return null;

  const note = typeof r.note === 'string' ? r.note.trim().slice(0, MAX_NOTE) : '';
  const base = { date: r.date, note };
  const productId = typeof r.productId === 'string' && knownProductIds.has(r.productId) ? r.productId : null;

  switch (r.type) {
    case 'purchase':
      return productId && isQuantity(r.quantity) && isMoney(r.unitCost)
        ? { ...base, type: 'purchase', productId, quantity: r.quantity, unitCost: r.unitCost }
        : null;
    case 'sale':
      return productId && isQuantity(r.quantity) && isMoney(r.unitPrice)
        ? { ...base, type: 'sale', productId, quantity: r.quantity, unitPrice: r.unitPrice }
        : null;
    case 'loss':
      return productId && isQuantity(r.quantity) && note
        ? { ...base, type: 'loss', productId, quantity: r.quantity }
        : null;
    case 'expense':
      return isMoney(r.amount) &&
        note &&
        EXPENSE_CATEGORIES.some((category) => category.id === r.expenseCategory)
        ? {
            ...base,
            type: 'expense',
            amount: r.amount,
            expenseCategory: r.expenseCategory as (typeof EXPENSE_CATEGORIES)[number]['id'],
          }
        : null;
    case 'contribution':
      return isMoney(r.amount) ? { ...base, type: 'contribution', amount: r.amount } : null;
    default:
      return null;
  }
}
