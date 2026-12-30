import { DEFAULT_SHIPPING_SETTINGS, DEFAULT_STORE_PROFILE } from '../src/defaults.js';
import type { ProvinceContact, ProvinceLocal, ShippingSettings, StoreProfile } from '../src/types';
import { isValidImageUrl } from '../src/lib/imageUrl.js';
import { isProvince } from '../src/lib/provinces.js';
import { HttpError } from './errors.js';
import { readPoint } from './shipping.js';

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

function parseLocal(raw: unknown, province: string): ProvinceLocal {
  const { address, point: rawPoint } = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const text = typeof address === 'string' ? address.trim() : '';
  if (!text || text.length > 200) throw new HttpError(400, `Completá la dirección del local de ${province}.`);
  const point = readPoint(rawPoint);
  if (!point) throw new HttpError(400, `Ubicá en el mapa el local de ${province}.`);
  return { address: text, point };
}

function parseProvinceContacts(raw: unknown): ProvinceContact[] {
  if (!Array.isArray(raw)) throw new HttpError(400, 'Números por provincia inválidos.');
  const used = new Set<string>();
  return raw.map((item: unknown) => {
    const { province, whatsappNumber, local: rawLocal } = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
    if (!isProvince(province)) throw new HttpError(400, 'Elegí la provincia de cada número o local.');
    if (used.has(province)) throw new HttpError(400, `${province} está cargada más de una vez.`);
    used.add(province);
    const digits = typeof whatsappNumber === 'string' ? whatsappNumber.replace(/\D/g, '') : '';
    const local = rawLocal === undefined || rawLocal === null ? undefined : parseLocal(rawLocal, province);
    // Con local propio el número es opcional: los pedidos van al principal.
    if (!(local && !digits) && (digits.length < 10 || digits.length > 15)) {
      throw new HttpError(400, `El WhatsApp de ${province} debe tener entre 10 y 15 dígitos, con código de país y de área.`);
    }
    return { province, whatsappNumber: digits, ...(local ? { local } : {}) };
  });
}

export function parseStoreProfile(raw: unknown, current: StoreProfile = DEFAULT_STORE_PROFILE): StoreProfile {
  if (typeof raw !== 'object' || raw === null) throw new HttpError(400, 'Datos de la tienda inválidos.');
  const body = raw as Record<string, unknown>;
  const profile: StoreProfile = {
    name: readText(body.name, current.name, 'Nombre', 80),
    tagline: readText(body.tagline, current.tagline, 'Descripción breve', 120),
    whatsappNumber: readText(body.whatsappNumber, current.whatsappNumber, 'WhatsApp', 30, true).replace(/\D/g, ''),
    whatsappDisplay: readText(body.whatsappDisplay, current.whatsappDisplay, 'WhatsApp visible', 40, true),
    provinceContacts: parseProvinceContacts(body.provinceContacts ?? current.provinceContacts ?? []),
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
  const chargeFromKm = body.chargeFromKm === undefined ? current.chargeFromKm : body.chargeFromKm;
  if (
    typeof chargeFromKm !== 'number' ||
    !Number.isFinite(chargeFromKm) ||
    chargeFromKm < 0 ||
    chargeFromKm > 1000
  ) {
    throw new HttpError(400, 'La distancia desde la que se cobra debe estar entre 0 y 1000 km.');
  }
  const pricePerKm = body.pricePerKm === undefined ? current.pricePerKm : body.pricePerKm;
  if (
    typeof pricePerKm !== 'number' ||
    !Number.isFinite(pricePerKm) ||
    pricePerKm < 0 ||
    pricePerKm > MAX_MONEY
  ) {
    throw new HttpError(400, 'El precio por kilómetro debe ser un monto válido.');
  }

  const freeFromAmount = body.freeFromAmount === undefined ? current.freeFromAmount : body.freeFromAmount;
  if (
    typeof freeFromAmount !== 'number' ||
    !Number.isFinite(freeFromAmount) ||
    freeFromAmount < 0 ||
    freeFromAmount > MAX_MONEY
  ) {
    throw new HttpError(400, 'El monto para el envío gratis debe ser un monto válido.');
  }

  return { chargeFromKm, pricePerKm, freeFromAmount };
}
