import { useCallback, useEffect, useState } from 'react';
import type { CategoryDraft, ProductDraft } from '@/types';
import { adminApi, ApiError, type SettingsPatch } from '../lib/api';
import type { AdminSnapshot, NewMovement, OrderStatus } from '../types';

/** Cada cuánto se vuelve a pedir el estado al servidor (para ver pedidos nuevos sin recargar). */
const POLL_MS = 15_000;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

export function useAdminData() {
  const [data, setData] = useState<AdminSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await adminApi.getData());
      setLoadError(null);
    } catch (error) {
      // Un 401 ya lo maneja AuthProvider (vuelve al login).
      if (!(error instanceof ApiError && error.status === 401)) setLoadError(messageOf(error));
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), POLL_MS);
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  /** Ejecuta una acción y adopta el estado actualizado que devuelve el servidor. Devuelve el error o null. */
  const run = useCallback(async (action: () => Promise<AdminSnapshot>): Promise<string | null> => {
    try {
      setData(await action());
      setLoadError(null);
      return null;
    } catch (error) {
      return messageOf(error);
    }
  }, []);

  const addMovement = useCallback((movement: NewMovement) => run(() => adminApi.addMovement(movement)), [run]);
  const updateMovement = useCallback(
    (id: string, movement: NewMovement) => run(() => adminApi.updateMovement(id, movement)),
    [run],
  );
  const addCategory = useCallback((category: CategoryDraft) => run(() => adminApi.addCategory(category)), [run]);
  const editCategory = useCallback(
    (id: string, category: CategoryDraft) => run(() => adminApi.editCategory(id, category)),
    [run],
  );
  const deleteCategory = useCallback((id: string) => run(() => adminApi.deleteCategory(id)), [run]);
  const addProduct = useCallback((product: ProductDraft) => run(() => adminApi.addProduct(product)), [run]);
  const editProduct = useCallback(
    (id: string, product: ProductDraft) => run(() => adminApi.editProduct(id, product)),
    [run],
  );
  const deleteMovement = useCallback((id: string) => run(() => adminApi.deleteMovement(id)), [run]);
  const updateSettings = useCallback((patch: SettingsPatch) => run(() => adminApi.updateSettings(patch)), [run]);
  const restoreBackup = useCallback((backup: unknown) => run(() => adminApi.restoreBackup(backup)), [run]);
  const setOrderStatus = useCallback(
    (id: string, status: OrderStatus, date?: string) => run(() => adminApi.setOrderStatus(id, status, date)),
    [run],
  );

  return {
    data,
    loadError,
    refresh,
    addCategory,
    editCategory,
    deleteCategory,
    addProduct,
    editProduct,
    addMovement,
    updateMovement,
    deleteMovement,
    updateSettings,
    restoreBackup,
    setOrderStatus,
  };
}
