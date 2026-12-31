import type { CartItem } from '@/types';

/** Lee un dato guardado en este dispositivo; null si no hay, está dañado o el navegador no deja leerlo. */
export function readStored(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Navegación privada o almacenamiento lleno: todo sigue funcionando, solo que no se recuerda.
  }
}

export function removeStored(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Sin acceso al almacenamiento no hay nada guardado.
  }
}

/** Lista de productos y cantidades guardada, sin las entradas dañadas. */
export function readStoredItems(key: string): CartItem[] {
  const raw = readStored(key);
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is CartItem =>
      typeof item === 'object' && item !== null && typeof item.productId === 'string' && Number.isFinite(item.quantity),
  );
}
