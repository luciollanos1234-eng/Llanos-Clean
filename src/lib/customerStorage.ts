import type { CartItem } from '@/types';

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

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Navegación privada o almacenamiento lleno: solo se pierde la comodidad de recordar.
  }
}

export function loadCustomer(): SavedCustomer | null {
  const raw = read(CUSTOMER_KEY);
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

export const saveCustomer = (customer: SavedCustomer): void => write(CUSTOMER_KEY, customer);

export function loadLastOrder(): CartItem[] {
  const raw = read(LAST_ORDER_KEY);
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is CartItem =>
      typeof item === 'object' && item !== null && typeof item.productId === 'string' && Number.isInteger(item.quantity) && item.quantity > 0,
  );
}

export const saveLastOrder = (items: CartItem[]): void => write(LAST_ORDER_KEY, items);

/** Borra de este dispositivo los datos del cliente y su último pedido. */
export function forgetCustomer(): void {
  try {
    localStorage.removeItem(CUSTOMER_KEY);
    localStorage.removeItem(LAST_ORDER_KEY);
  } catch {
    // Sin acceso al almacenamiento no hay nada guardado.
  }
}
