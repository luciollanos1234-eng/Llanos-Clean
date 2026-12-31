import type { GeoPoint } from '../lib/shipping';

export type CategoryId = string;
export const CATEGORY_COLORS = ['teal', 'blue', 'amber', 'purple', 'lime', 'rose', 'sky', 'gray', 'brown', 'pink', 'blue', 'red', 'yellow', 'green'] as const;
export type CategoryColor = (typeof CATEGORY_COLORS)[number];

export type CategoryFilter = CategoryId | 'all';

export interface Category {
  id: CategoryId;
  label: string;
  color: CategoryColor;
}

export interface Product {
  /** Identificador estable para conservar referencias de stock y pedidos. */
  id: string;
  category: CategoryId;
  name: string;
  model: string;
  code: string;
  size: string;
  active: boolean;
  /** Precio de lista en ARS, IVA incluido. */
  price: number;
  /** Porcentaje de descuento (0 = sin oferta). */
  discount: number;
  description: string;
  /** Foto opcional: ruta propia (/productos/x.jpg) o URL https. */
  image?: string;
  /** Video opcional: archivo subido desde el panel o URL https. */
  video?: string;
}

export type ProductDraft = Omit<Product, 'id'>;
export type CategoryDraft = Omit<Category, 'id'>;

export interface Tip {
  id: string;
  topic: string;
  color: CategoryColor;
  title: string;
  summary: string;
  steps: string[];
  /** Archivo subido desde el panel, link de YouTube u otra URL https. */
  videoUrl?: string;
  poster?: string;
  /** Producto recomendado, elegido en el panel. */
  productId?: string;
  /** Palabra clave de los tips originales, cuando no se eligió un producto. */
  relatedProduct?: string;
  featured?: boolean;
  active: boolean;
}

export type TipDraft = Omit<Tip, 'id'>;

export interface ProductCatalog {
  categories: Category[];
  products: Product[];
  tips: Tip[];
}

/** Local desde el que salen los envíos de una provincia. */
export interface ProvinceLocal {
  address: string;
  /** Ubicación exacta; null solo mientras se edita en el panel. */
  point: GeoPoint | null;
}

/** Cómo se atiende una provincia: WhatsApp propio, local propio o ambos. */
export interface ProvinceContact {
  province: string;
  /** Vacío: usa el número principal. */
  whatsappNumber: string;
  /** Sin local propio, los envíos se calculan desde el local principal. */
  local?: ProvinceLocal;
}

export interface StoreProfile {
  name: string;
  tagline: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  /** Provincias con número o local propio; las demás usan los principales. */
  provinceContacts: ProvinceContact[];
  email: string;
  hours: string;
  address: string;
  paymentMethods: string;
  heroTitle: string;
  heroSubtitle: string;
  logoUrl: string;
}

export interface ShippingSettings {
  chargeFromKm: number;
  pricePerKm: number;
  /** Compra desde la que el envío es gratis (0 = desactivado). */
  freeFromAmount: number;
}

export type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'name';

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface CartLine {
  product: Product;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface CustomerData {
  name: string;
  /** Celular de contacto, tal como lo escribió el cliente. */
  phone?: string;
  address: string;
  city: string;
  /** Solo se pide si la tienda tiene números por provincia. */
  province?: string;
  notes: string;
}
