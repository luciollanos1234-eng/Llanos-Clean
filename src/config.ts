/** Datos de la tienda. Reemplazá los marcadores [ENTRE CORCHETES] por los reales. */
export const STORE = {
  name: 'LLANOS CLEAN',
  tagline: 'Artículos de limpieza',
  /** Solo dígitos, con código de país. Se configura en .env (VITE_WHATSAPP_NUMBER). */
  whatsappNumber: (import.meta.env.VITE_WHATSAPP_NUMBER ?? '').replace(/\D/g, ''),
  whatsappDisplay: '+54 381-304 2843',
  email: 'luciollanos1234@gmail.com',
  freeShippingFrom: '[MONTO]',
  wholesaleFrom: '[CANTIDAD]',
  hours: '[DÍAS Y HORARIOS]',
  dispatchHours: '[X] hs',
  address: 'pje. ramon y cajal 143',
  wholesaleTerms: '[CONDICIONES]',
  paymentMethods: '[MEDIOS DE PAGO]',
} as const;
