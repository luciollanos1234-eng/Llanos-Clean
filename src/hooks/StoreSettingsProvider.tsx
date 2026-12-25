import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { STORE } from '@/config';
import { DEFAULT_SHIPPING_SETTINGS } from '@/defaults';
import type { ShippingSettings, StoreProfile } from '@/types';

interface StoreSettingsValue {
  store: StoreProfile;
  shipping: ShippingSettings;
  refresh: () => Promise<void>;
}

const StoreSettingsContext = createContext<StoreSettingsValue | null>(null);

/** Sin número cargado se usa el visible: si no, el pedido se abriría en WhatsApp sin destinatario. */
const withWhatsApp = (store: StoreProfile): StoreProfile => ({
  ...store,
  whatsappNumber: store.whatsappNumber || STORE.whatsappNumber || store.whatsappDisplay.replace(/\D/g, ''),
});

export function StoreSettingsProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<StoreProfile>(() => withWhatsApp(STORE));
  const [shipping, setShipping] = useState<ShippingSettings>(DEFAULT_SHIPPING_SETTINGS);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/store-settings', { cache: 'no-store' });
      if (!response.ok) throw new Error(`No se pudo cargar la configuración de tienda (${response.status}).`);
      const body = (await response.json()) as { store: StoreProfile; shipping: ShippingSettings };
      setStore(withWhatsApp(body.store));
      setShipping(body.shipping);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <StoreSettingsContext.Provider value={{ store, shipping, refresh }}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings(): StoreSettingsValue {
  const context = useContext(StoreSettingsContext);
  if (!context) throw new Error('useStoreSettings debe usarse dentro de StoreSettingsProvider.');
  return context;
}
