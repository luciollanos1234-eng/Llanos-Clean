import type { ShippingSettings, StoreProfile } from './types';

export const DEFAULT_STORE_PROFILE: StoreProfile = {
  name: 'LLANOS CLEAN',
  tagline: 'Artículos de limpieza',
  whatsappNumber: '',
  whatsappDisplay: '+54 381-304 2843',
  provinceContacts: [],
  email: 'llanosclean1512@gmail.com',
  hours: 'De Lunes a Viernes, de 8:00 a 17:00 hs',
  address: 'pje. ramon y cajal 143',
  paymentMethods: 'Transferencias y Efectivo',
  heroTitle: 'Todo lo que necesitás para dejar cada espacio impecable',
  heroSubtitle:
    'Explorá el catálogo, compará presentaciones y precios, y armá tu pedido en minutos.',
  logoUrl: '',
};

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettings = {
  chargeFromKm: 2,
  pricePerKm: 200,
  freeFromAmount: 30000,
};
