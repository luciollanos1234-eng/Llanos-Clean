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
  /** Productos agotados (ids). */
  outOfStock: ReadonlySet<string>;
  refresh: () => Promise<void>;
}

/** Al volver a la pestaña se actualizan stock y tarifas, sin repetir la consulta a cada rato. */
const MIN_FOCUS_MS = 5 * 60_000;

const StoreSettingsContext = createContext<StoreSettingsValue | null>(null);

/** Sin número cargado se usa el visible: si no, el pedido se abriría en WhatsApp sin destinatario. */
const withWhatsApp = (store: StoreProfile): StoreProfile => ({
  ...store,
  whatsappNumber: normalizeWhatsAppNumber(store.whatsappNumber || STORE.whatsappNumber || store.whatsappDisplay),
  provinceContacts: (store.provinceContacts ?? []).map((contact) => ({
    ...contact,
    whatsappNumber: normalizeWhatsAppNumber(contact.whatsappNumber),
  })),
});

export function StoreSettingsProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<StoreProfile>(() => withWhatsApp(STORE));
  const [shipping, setShipping] = useState<ShippingSettings>(DEFAULT_SHIPPING_SETTINGS);
  const [origin, setOrigin] = useState<GeoPoint | null>(null);
  const [outOfStock, setOutOfStock] = useState<ReadonlySet<string>>(new Set());

  /** Después de guardar se pide una copia nueva, no la que la red guarda por 30 s. */
  const load = useCallback(async (afterSave: boolean) => {
    try {
      const response = await fetch(`/api/store-settings${afterSave ? `?v=${Date.now()}` : ''}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`No se pudo cargar la configuración de tienda (${response.status}).`);
      const body = (await response.json()) as {
        store: StoreProfile;
        shipping: ShippingSettings;
        origin?: GeoPoint | null;
        outOfStock?: string[];
      };
      setStore(withWhatsApp(body.store));
      setShipping(body.shipping);
      setOrigin(body.origin ?? null);
      setOutOfStock(new Set(body.outOfStock ?? []));
    } catch (error) {
      console.error(error);
    }
  }, []);

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    let last = Date.now();
    void load(false);
    const onFocus = () => {
      if (Date.now() - last < MIN_FOCUS_MS) return;
      last = Date.now();
      void load(false);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  return (
    <StoreSettingsContext.Provider value={{ store, shipping, origin, outOfStock, refresh }}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings(): StoreSettingsValue {
  const context = useContext(StoreSettingsContext);
  if (!context) throw new Error('useStoreSettings debe usarse dentro de StoreSettingsProvider.');
  return context;
}
