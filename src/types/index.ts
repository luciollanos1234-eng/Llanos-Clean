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
}

export type ProductDraft = Omit<Product, 'id'>;
export type CategoryDraft = Omit<Category, 'id'>;

export interface ProductCatalog {
  categories: Category[];
  products: Product[];
}

export interface StoreProfile {
  name: string;
  tagline: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  email: string;
  hours: string;
  address: string;
  paymentMethods: string;
  heroTitle: string;
  heroSubtitle: string;
  logoUrl: string;
}

export interface ShippingSettings {
  tiers: { upToKm: number; price: number }[];
  freeShippingFrom: number | null;
  maxShippingKm: number;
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
  address: string;
  city: string;
  notes: string;
}
