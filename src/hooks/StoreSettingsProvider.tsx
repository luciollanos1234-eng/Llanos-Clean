import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { STORE } from '@/config';
import { DEFAULT_SHIPPING_SETTINGS } from '@/defaults';
import type { GeoPoint } from '@/lib/shipping';
import { normalizeWhatsAppNumber } from '@/lib/whatsapp';
import type { ShippingSettings, StoreProfile } from '@/types';

interface StoreSettingsValue {
  store: StoreProfile;
  shipping: ShippingSettings;
  /** Ubicación del local, para centrar los mapas. */
  origin: GeoPoint | null;
  refresh: () => Promise<void>;
}

const StoreSettingsContext = createContext<StoreSettingsValue | null>(null);

/** Sin número cargado se usa el visible: si no, el pedido se abriría en WhatsApp sin destinatario. */
const withWhatsApp = (store: StoreProfile): StoreProfile => ({
  ...store,
  whatsappNumber: normalizeWhatsAppNumber(store.whatsappNumber || STORE.whatsappNumber || store.whatsappDisplay),
});

export function StoreSettingsProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<StoreProfile>(() => withWhatsApp(STORE));
  const [shipping, setShipping] = useState<ShippingSettings>(DEFAULT_SHIPPING_SETTINGS);
  const [origin, setOrigin] = useState<GeoPoint | null>(null);

  /** Después de guardar se pide una copia nueva, no la que la red guarda por 30 s. */
  const load = useCallback(async (afterSave: boolean) => {
    try {
      const response = await fetch(`/api/store-settings${afterSave ? `?v=${Date.now()}` : ''}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`No se pudo cargar la configuración de tienda (${response.status}).`);
      const body = (await response.json()) as { store: StoreProfile; shipping: ShippingSettings; origin?: GeoPoint | null };
      setStore(withWhatsApp(body.store));
      setShipping(body.shipping);
      setOrigin(body.origin ?? null);
    } catch (error) {
      console.error(error);
    }
  }, []);

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    void load(false);
  }, [load]);

  return (
    <StoreSettingsContext.Provider value={{ store, shipping, origin, refresh }}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings(): StoreSettingsValue {
  const context = useContext(StoreSettingsContext);
  if (!context) throw new Error('useStoreSettings debe usarse dentro de StoreSettingsProvider.');
  return context;
}
