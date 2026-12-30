import { useCallback, useEffect, useState } from 'react';
import type { Category, Product, Tip } from '@/types';
import { ApiError, catalogApi } from '@/features/admin/lib/api';

/** El servidor vuelve a validar precios y productos al enviar el pedido; acá alcanza con refrescar cada tanto. */
const REFRESH_MS = 5 * 60_000;
const MIN_FOCUS_MS = 60_000;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tips, setTips] = useState<Tip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const catalog = await catalogApi.getProducts();
      setProducts(catalog.products);
      setCategories(catalog.categories);
      setTips(catalog.tips ?? []);
      setError(null);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let last = 0;
    const update = (minAge: number) => {
      if (document.hidden && last > 0) return;
      if (Date.now() - last < minAge) return;
      last = Date.now();
      void refresh();
    };
    const onFocus = () => update(MIN_FOCUS_MS);
    update(0);
    const timer = window.setInterval(() => update(0), REFRESH_MS);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  return { categories, products, tips, loading, error, refresh };
}
