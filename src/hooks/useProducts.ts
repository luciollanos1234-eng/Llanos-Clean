import { useCallback, useEffect, useState } from 'react';
import type { Product } from '@/types';
import { ApiError, catalogApi } from '@/features/admin/lib/api';

const REFRESH_MS = 30_000;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setProducts(await catalogApi.getProducts());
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

  return { products, loading, error, refresh };
}
