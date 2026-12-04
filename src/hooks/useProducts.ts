import { useCallback, useEffect, useState } from 'react';
import type { Category, Product } from '@/types';
import { ApiError, catalogApi } from '@/features/admin/lib/api';

const REFRESH_MS = 30_000;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const catalog = await catalogApi.getProducts();
      setProducts(catalog.products);
      setCategories(catalog.categories);
      setError(null);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), REFRESH_MS);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  return { categories, products, loading, error, refresh };
}
