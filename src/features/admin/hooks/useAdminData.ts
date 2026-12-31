import { useCallback, useEffect, useRef, useState } from 'react';
import type { CategoryDraft, ProductDraft, TipDraft } from '@/types';
import { adminApi, ApiError, type OrderDetailsPatch, type SettingsPatch } from '../lib/api';
import type { AdminSnapshot, NewMovement, OrderStatus, PurchaseBatch } from '../types';

/**
 * Cada cuánto se buscan pedidos nuevos. Cada consulta lee Vercel Blob, que en el plan gratis tiene un
 * cupo mensual: con el panel en uso es seguido y, si quedó abierto sin usar, muy de vez en cuando.
 */
const ACTIVE_MS = 20_000;
const IDLE_MS = 10 * 60_000;
/** Sin tocar el panel por este tiempo se considera sin uso. */
const IDLE_AFTER_MS = 5 * 60_000;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

export function useAdminData() {
  const [data, setData] = useState<AdminSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [liveError, setLiveError] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  /** Cambia con cada acción: una consulta que empezó antes no puede pisar su resultado. */
  const version = useRef(0);
  const loaded = useRef(false);

  const adopt = useCallback((next: (previous: AdminSnapshot | null) => AdminSnapshot | null) => {
    setData(next);
    setLoadError(null);
    setLiveError(false);
    setUpdatedAt(Date.now());
  }, []);

  const refresh = useCallback(async () => {
    const started = version.current;
    try {
      if (loaded.current) {
        const live = await adminApi.getLive();
        if (started === version.current) adopt((previous) => previous && { ...previous, ...live });
      } else {
        const snapshot = await adminApi.getData();
        loaded.current = true;
        if (started === version.current) adopt(() => snapshot);
      }
    } catch (error) {
      // Un 401 ya lo maneja AuthProvider (vuelve al login).
      if (error instanceof ApiError && error.status === 401) return;
      setLoadError(messageOf(error));
      setLiveError(true);
    }
  }, [adopt]);

  useEffect(() => {
    let lastUse = Date.now();
    let lastRequest = 0;
    let pending = false;
    const update = async () => {
      if (pending) return;
      pending = true;
      lastRequest = Date.now();
      await refresh();
      pending = false;
    };
    const tick = () => {
      const active = !document.hidden && Date.now() - lastUse < IDLE_AFTER_MS;
      if (Date.now() - lastRequest >= (active ? ACTIVE_MS : IDLE_MS)) void update();
    };
    const onUse = () => {
      lastUse = Date.now();
      tick();
    };
    const onVisible = () => {
      if (!document.hidden) onUse();
    };
    void update();
    const timer = window.setInterval(tick, 1_000);
    const useEvents = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'focus'] as const;
    for (const name of useEvents) window.addEventListener(name, onUse, { passive: true });
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      for (const name of useEvents) window.removeEventListener(name, onUse);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  /** Ejecuta una acción y adopta el estado actualizado que devuelve el servidor. Devuelve el error o null. */
  const run = useCallback(async (action: () => Promise<AdminSnapshot>): Promise<string | null> => {
    version.current += 1;
    try {
      const snapshot = await action();
      version.current += 1;
      adopt(() => snapshot);
      return null;
    } catch (error) {
      return messageOf(error);
    }
  }, [adopt]);

  const addMovement = useCallback((movement: NewMovement) => run(() => adminApi.addMovement(movement)), [run]);
  const addPurchase = useCallback((purchase: PurchaseBatch) => run(() => adminApi.addPurchase(purchase)), [run]);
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
  const addTip = useCallback((tip: TipDraft) => run(() => adminApi.addTip(tip)), [run]);
  const editTip = useCallback((id: string, tip: TipDraft) => run(() => adminApi.editTip(id, tip)), [run]);
  const deleteTip = useCallback((id: string) => run(() => adminApi.deleteTip(id)), [run]);
  const deleteMovement = useCallback((id: string) => run(() => adminApi.deleteMovement(id)), [run]);
  const updateSettings = useCallback((patch: SettingsPatch) => run(() => adminApi.updateSettings(patch)), [run]);
  const restoreBackup = useCallback((backup: unknown) => run(() => adminApi.restoreBackup(backup)), [run]);
  const setOrderStatus = useCallback(
    (id: string, status: OrderStatus, date?: string) => run(() => adminApi.setOrderStatus(id, status, date)),
    [run],
  );
  const setOrderDetails = useCallback(
    (id: string, patch: OrderDetailsPatch) => run(() => adminApi.setOrderDetails(id, patch)),
    [run],
  );

  return {
    data,
    loadError,
    /** La última consulta falló: lo que se ve puede estar desactualizado. */
    liveError,
    updatedAt,
    refresh,
    addCategory,
    editCategory,
    deleteCategory,
    addProduct,
    editProduct,
    addTip,
    editTip,
    deleteTip,
    addMovement,
    addPurchase,
    updateMovement,
    deleteMovement,
    updateSettings,
    restoreBackup,
    setOrderStatus,
    setOrderDetails,
  };
}
