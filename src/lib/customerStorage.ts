import type { CartItem } from '@/types';
import { readStored, readStoredItems, removeStored, writeStored } from './storage';

const CUSTOMER_KEY = 'llanos-clean-customer';
const LAST_ORDER_KEY = 'llanos-clean-last-order';

/** Datos que se recuerdan en este dispositivo para no volver a escribirlos. Las notas son de cada pedido. */
export interface SavedCustomer {
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  city: string;
  province: string;
}

export function loadCustomer(): SavedCustomer | null {
  const raw = readStored(CUSTOMER_KEY);
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const text = (field: string): string => (typeof record[field] === 'string' ? (record[field] as string) : '');
  return {
    firstName: text('firstName'),
    lastName: text('lastName'),
    phone: text('phone'),
    address: text('address'),
    city: text('city'),
    province: text('province'),
  };
}

export const saveCustomer = (customer: SavedCustomer): void => writeStored(CUSTOMER_KEY, customer);

export const loadLastOrder = (): CartItem[] =>
  readStoredItems(LAST_ORDER_KEY).filter((item) => Number.isInteger(item.quantity) && item.quantity > 0);

export const saveLastOrder = (items: CartItem[]): void => writeStored(LAST_ORDER_KEY, items);

/** Borra de este dispositivo los datos del cliente y su último pedido. */
export function forgetCustomer(): void {
  removeStored(CUSTOMER_KEY);
  removeStored(LAST_ORDER_KEY);
}
