import { DEFAULT_STORE_PROFILE } from './defaults';

/** Valores iniciales; el panel puede reemplazarlos desde la configuración persistida. */
export const STORE = {
  ...DEFAULT_STORE_PROFILE,
  whatsappNumber: (import.meta.env.VITE_WHATSAPP_NUMBER ?? DEFAULT_STORE_PROFILE.whatsappNumber).replace(/\D/g, ''),
};
