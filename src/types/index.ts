export type CategoryId =
  | 'pisos'
  | 'banos'
  | 'cocina'
  | 'ropa'
  | 'utensilios'
  | 'papel'
  | 'desinfeccion'
  | 'piscina'
  | 'venenos'
  



export type CategoryFilter = CategoryId | 'all';

export interface Category {
  id: CategoryId;
  label: string;
  /** Clases Tailwind del bloque de color de la tarjeta. */
  tile: string;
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
}

export type ProductDraft = Omit<Product, 'id'>;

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
