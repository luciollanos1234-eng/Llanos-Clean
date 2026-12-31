import type { Category, Product, Tip } from '@/types';
import type { ShippingSettings, StoreProfile } from '@/types';
import type { DeliveryInfo } from '@/lib/shipping';

export type MovementType = 'purchase' | 'sale' | 'loss' | 'expense' | 'contribution';

interface BaseMovement {
  id: string;
  /** Fecha del movimiento, YYYY-MM-DD. */
  date: string;
  createdAt: number;
  /** Motivo (mermas), descripción (gastos) u observaciones. */
  note: string;
}

/** Ingreso de mercadería: suma stock y actualiza el costo promedio. */
export interface PurchaseMovement extends BaseMovement {
  type: 'purchase';
  productId: string;
  quantity: number;
  unitCost: number;
}

export interface SaleMovement extends BaseMovement {
  type: 'sale';
  productId: string;
  quantity: number;
  unitPrice: number;
  /** Presente cuando la venta salió de concretar un pedido de la tienda. */
  orderId?: string;
}

/** Merma, rotura o vencimiento: baja stock y es una pérdida valuada al costo promedio. */
export interface LossMovement extends BaseMovement {
  type: 'loss';
  productId: string;
  quantity: number;
}

/** Gasto operativo: envíos, alquiler, publicidad, etc. */
export interface ExpenseMovement extends BaseMovement {
  type: 'expense';
  amount: number;
  /** Categoría ausente en gastos históricos creados antes de esta función. */
  expenseCategory?: ExpenseCategory;
}

export type ExpenseCategory =
  | 'rent'
  | 'utilities'
  | 'shipping'
  | 'advertising'
  | 'supplies'
  | 'taxes'
  | 'maintenance'
  | 'other';

/** Aporte de capital posterior a la inversión inicial. */
export interface ContributionMovement extends BaseMovement {
  type: 'contribution';
  amount: number;
}

export type Movement =
  | PurchaseMovement
  | SaleMovement
  | LossMovement
  | ExpenseMovement
  | ContributionMovement;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export type NewMovement = DistributiveOmit<Movement, 'id' | 'createdAt'>;

/** Compra de stock con varios productos. */
export interface PurchaseBatch {
  date: string;
  note: string;
  items: { productId: string; quantity: number; unitCost: number }[];
}

export interface AdminSettings {
  initialInvestment: number;
  /** Fecha de la inversión inicial, YYYY-MM-DD. */
  investmentDate: string;
  /** Stock mínimo por producto; al llegar a ese valor se muestra una alerta. */
  minStock: Record<string, number>;
  store: StoreProfile;
  shipping: ShippingSettings;
}

export interface AdminData {
  version: 1;
  settings: AdminSettings;
  movements: Movement[];
}

export type OrderStatus = 'pending' | 'completed' | 'cancelled';

/** Avance de un pedido pendiente. Sin valor: recién llegado. */
export type OrderStage = 'preparing' | 'shipped';

export interface OrderCustomer {
  name: string;
  /** Los pedidos anteriores a esta función no lo tienen. */
  phone?: string;
  address: string;
  city: string;
  province?: string;
  notes: string;
}

export interface OrderItem {
  productId: string;
  productName?: string;
  model?: string;
  quantity: number;
  /** Precio unitario vigente cuando el cliente armó el pedido. */
  unitPrice: number;
}

/** Pedido enviado desde la tienda. Pendiente no mueve stock; concretado genera las ventas. */
export interface Order {
  id: string;
  number: number;
  createdAt: number;
  status: OrderStatus;
  customer: OrderCustomer;
  items: OrderItem[];
  /** Total de productos (sin envío): es lo que cuenta para la contabilidad. */
  total: number;
  /** Los pedidos históricos no tienen datos de entrega. */
  delivery?: DeliveryInfo;
  completedAt?: number;
  stage?: OrderStage;
  /** Cobrado. Los pedidos viejos no tienen el dato. */
  paid?: boolean;
}

/** Todo lo que guarda el servidor. */
export interface ServerData extends AdminData {
  orders: Order[];
  nextOrderNumber: number;
}

export interface AdminSnapshot extends ServerData {
  categories: Category[];
  products: Product[];
  tips: Tip[];
}
