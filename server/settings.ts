import { DEFAULT_SHIPPING_SETTINGS, DEFAULT_STORE_PROFILE } from '../src/defaults.js';
import type { ShippingSettings, StoreProfile } from '../src/types';
import { isValidImageUrl } from '../src/lib/imageUrl.js';
import { HttpError } from './errors.js';

const MAX_MONEY = 10_000_000_000;

function readText(value: unknown, current: string, field: string, maxLength: number, allowEmpty = false): string {
  if (value === undefined) return current;
  if (typeof value !== 'string') throw new HttpError(400, `${field} inválido.`);
  const normalized = value.trim();
  if ((!allowEmpty && !normalized) || normalized.length > maxLength) {
    throw new HttpError(400, `${field} inválido.`);
  }
  return normalized;
}

export function parseStoreProfile(raw: unknown, current: StoreProfile = DEFAULT_STORE_PROFILE): StoreProfile {
  if (typeof raw !== 'object' || raw === null) throw new HttpError(400, 'Datos de la tienda inválidos.');
  const body = raw as Record<string, unknown>;
  const profile: StoreProfile = {
    name: readText(body.name, current.name, 'Nombre', 80),
    tagline: readText(body.tagline, current.tagline, 'Descripción breve', 120),
    whatsappNumber: readText(body.whatsappNumber, current.whatsappNumber, 'WhatsApp', 30, true).replace(/\D/g, ''),
    whatsappDisplay: readText(body.whatsappDisplay, current.whatsappDisplay, 'WhatsApp visible', 40, true),
    email: readText(body.email, current.email, 'Email', 120, true),
    hours: readText(body.hours, current.hours, 'Horario', 160, true),
    address: readText(body.address, current.address, 'Dirección', 200, true),
    paymentMethods: readText(body.paymentMethods, current.paymentMethods, 'Medios de pago', 240, true),
    heroTitle: readText(body.heroTitle, current.heroTitle, 'Título de portada', 160),
    heroSubtitle: readText(body.heroSubtitle, current.heroSubtitle, 'Texto de portada', 320),
    logoUrl: readText(body.logoUrl, current.logoUrl, 'Logo', 500, true),
  };
  if (profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
    throw new HttpError(400, 'El email no tiene un formato válido.');
  }
  if (profile.logoUrl && !isValidImageUrl(profile.logoUrl)) {
    throw new HttpError(400, 'El logo debe ser una ruta local o una URL https.');
  }
  return profile;
}

export function parseShippingSettings(raw: unknown, current: ShippingSettings = DEFAULT_SHIPPING_SETTINGS): ShippingSettings {
  if (typeof raw !== 'object' || raw === null) throw new HttpError(400, 'Configuración de envío inválida.');
  const body = raw as Record<string, unknown>;
  const tiersRaw = body.tiers === undefined ? current.tiers : body.tiers;
  if (!Array.isArray(tiersRaw) || tiersRaw.length > 50) throw new HttpError(400, 'Tramos de envío inválidos.');

  const tiers = tiersRaw.map((rawTier) => {
    if (typeof rawTier !== 'object' || rawTier === null) throw new HttpError(400, 'Tramo de envío inválido.');
    const tier = rawTier as Record<string, unknown>;
    if (
      typeof tier.upToKm !== 'number' ||
      !Number.isFinite(tier.upToKm) ||
      tier.upToKm <= 0 ||
      tier.upToKm > 1000 ||
      typeof tier.price !== 'number' ||
      !Number.isFinite(tier.price) ||
      tier.price < 0 ||
      tier.price > MAX_MONEY
    ) {
      throw new HttpError(400, 'Cada tramo debe tener una distancia y un precio válidos.');
    }
    return { upToKm: tier.upToKm, price: tier.price };
  });
  tiers.sort((a, b) => a.upToKm - b.upToKm);
  if (tiers.some((tier, index) => index > 0 && tier.upToKm === tiers[index - 1].upToKm)) {
    throw new HttpError(400, 'No puede haber dos tramos con la misma distancia.');
  }

  const freeShippingFrom = body.freeShippingFrom === undefined ? current.freeShippingFrom : body.freeShippingFrom;
  if (
    freeShippingFrom !== null &&
    (typeof freeShippingFrom !== 'number' ||
      !Number.isFinite(freeShippingFrom) ||
      freeShippingFrom < 0 ||
      freeShippingFrom > MAX_MONEY)
  ) {
    throw new HttpError(400, 'El monto mínimo para envío gratis es inválido.');
  }
  const maxShippingKm = body.maxShippingKm === undefined ? current.maxShippingKm : body.maxShippingKm;
  if (typeof maxShippingKm !== 'number' || !Number.isFinite(maxShippingKm) || maxShippingKm <= 0 || maxShippingKm > 1000) {
    throw new HttpError(400, 'La distancia máxima de envío debe ser mayor a 0 y no superar 1000 km.');
  }

  return { tiers, freeShippingFrom, maxShippingKm };
}
