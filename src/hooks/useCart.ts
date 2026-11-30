import { useCallback, useEffect, useMemo, useState } from 'react';
import { finalPrice } from '@/lib/pricing';
import type { CartItem, CartLine, Product } from '@/types';

const CART_STORAGE_KEY = 'llanos-clean-cart';

function loadCartItems(): CartItem[] {
  try {
    const storedItems = localStorage.getItem(CART_STORAGE_KEY);
    if (!storedItems) return [];

    const parsedItems: unknown = JSON.parse(storedItems);
    if (!Array.isArray(parsedItems)) return [];

    return parsedItems.filter(
      (item): item is CartItem =>
        typeof item === 'object'
        && item !== null
        && typeof (item as CartItem).productId === 'string'
        && typeof (item as CartItem).quantity === 'number'
        && (item as CartItem).quantity > 0,
    );
  } catch {
    return [];
  }
}

export function useCart(products: Product[]) {
  const [items, setItems] = useState<CartItem[]>(loadCartItems);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  const add = useCallback((productId: string) => {
    setItems((prev) =>
      prev.some((item) => item.productId === productId)
        ? prev.map((item) =>
            item.productId === productId ? { ...item, quantity: item.quantity + 1 } : item,
          )
        : [...prev, { productId, quantity: 1 }],
    );
  }, []);

  /** Una cantidad menor o igual a 0 quita el producto del carrito. */
  const setQuantity = useCallback((productId: string, quantity: number) => {
    setItems((prev) =>
      quantity <= 0
        ? prev.filter((item) => item.productId !== productId)
        : prev.map((item) => (item.productId === productId ? { ...item, quantity } : item)),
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

  return { lines, totalUnits, total, add, setQuantity, remove, clear };
}
