import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStoreSettings } from './StoreSettingsProvider';
import { finalPrice } from '@/lib/pricing';
import type { CartItem, CartLine, Product } from '@/types';

const CART_STORAGE_KEY = 'llanos-clean-cart';
/** El servidor rechaza cantidades mayores: se limita acá para no perder el pedido. */
const MAX_QUANTITY = 999;

const clampQuantity = (quantity: number): number => Math.min(MAX_QUANTITY, Math.max(0, Math.floor(quantity)));

function loadCartItems(): CartItem[] {
  try {
    const storedItems = localStorage.getItem(CART_STORAGE_KEY);
    if (!storedItems) return [];

    const parsedItems: unknown = JSON.parse(storedItems);
    if (!Array.isArray(parsedItems)) return [];

    return parsedItems
      .filter(
        (item): item is CartItem =>
          typeof item === 'object'
          && item !== null
          && typeof (item as CartItem).productId === 'string'
          && typeof (item as CartItem).quantity === 'number'
          && Number.isFinite((item as CartItem).quantity),
      )
      .map((item) => ({ productId: item.productId, quantity: clampQuantity(item.quantity) }))
      .filter((item) => item.quantity > 0);
  } catch {
    return [];
  }
}

export function useCart(products: Product[]) {
  const { stockLeft } = useStoreSettings();
  const [items, setItems] = useState<CartItem[]>(loadCartItems);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Navegación privada o almacenamiento lleno: el carrito sigue funcionando sin guardarse.
    }
  }, [items]);

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  const limitOf = useCallback((productId: string) => Math.min(MAX_QUANTITY, stockLeft.get(productId) ?? MAX_QUANTITY), [stockLeft]);

  /** Suma una unidad. Devuelve false si ya está en el carrito todo lo que queda. */
  const add = useCallback((productId: string): boolean => {
    const current = items.find((item) => item.productId === productId)?.quantity ?? 0;
    if (current >= limitOf(productId)) return false;
    setItems((prev) =>
      prev.some((item) => item.productId === productId)
        ? prev.map((item) =>
            item.productId === productId ? { ...item, quantity: Math.min(limitOf(productId), item.quantity + 1) } : item,
          )
        : [...prev, { productId, quantity: 1 }],
    );
    return true;
  }, [items, limitOf]);

  /** Carga un pedido anterior: respeta lo que ya estaba en el carrito y el stock que queda. */
  const repeat = useCallback((previous: CartItem[]) => {
    setItems((prev) => {
      const next = new Map(prev.map((item) => [item.productId, item.quantity]));
      for (const { productId, quantity } of previous) {
        next.set(productId, Math.min(limitOf(productId), Math.max(next.get(productId) ?? 0, clampQuantity(quantity))));
      }
      return [...next].map(([productId, quantity]) => ({ productId, quantity }));
    });
  }, [limitOf]);

  /** Una cantidad menor o igual a 0 quita el producto del carrito. */
  const setQuantity = useCallback((productId: string, quantity: number) => {
    const safe = clampQuantity(quantity);
    setItems((prev) =>
      safe <= 0
        ? prev.filter((item) => item.productId !== productId)
        : prev.map((item) => (item.productId === productId ? { ...item, quantity: safe } : item)),
    );
  }, []);

  const remove = useCallback((productId: string) => setQuantity(productId, 0), [setQuantity]);

  const clear = useCallback(() => setItems([]), []);

  const lines = useMemo<CartLine[]>(
    () =>
      items.flatMap(({ productId, quantity }) => {
        const product = productById.get(productId);
        if (!product) return [];
        const unitPrice = finalPrice(product);
        return [{ product, quantity, unitPrice, subtotal: unitPrice * quantity }];
      }),
    [items, productById],
  );

  const totalUnits = useMemo(() => lines.reduce((sum, line) => sum + line.quantity, 0), [lines]);
  const total = useMemo(() => lines.reduce((sum, line) => sum + line.subtotal, 0), [lines]);

  return { lines, totalUnits, total, add, repeat, setQuantity, remove, clear };
}
