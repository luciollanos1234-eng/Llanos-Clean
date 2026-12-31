import type { CategoryDraft, ProductCatalog, ProductDraft, TipDraft } from '@/types';
import type { AdminSnapshot, ServerData, NewMovement, OrderStage, OrderStatus, PurchaseBatch } from '../types';
import type { ShippingSettings, StoreProfile } from '@/types';
import type { ShippingQuote } from '@/lib/ordersApi';

export const UNAUTHORIZED_EVENT = 'admin:unauthorized';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(method: string, url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const file = body instanceof Blob;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': file ? body.type : 'application/json' },
      body: body === undefined ? undefined : file ? body : JSON.stringify(body),
      signal,
    });
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor.');
  }

  const payload = (await response.json().catch(() => null)) as { error?: string } | null;

  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError(response.status, payload?.error ?? 'Error inesperado del servidor.');
  }
  return payload as T;
}

export interface SettingsPatch {
  initialInvestment?: number;
  investmentDate?: string;
  minStock?: Record<string, number>;
  store?: StoreProfile;
  shipping?: ShippingSettings;
}

export interface OrderDetailsPatch {
  /** null: vuelve a recién llegado. */
  stage?: OrderStage | null;
  paid?: boolean;
}

export const catalogApi = {
  getProducts: () => request<ProductCatalog>('GET', '/api/products'),
};

export const adminApi = {
  me: () => request<{ authenticated: boolean }>('GET', '/api/auth/me'),
  login: (user: string, password: string) => request<{ ok: true }>('POST', '/api/auth/login', { user, password }),
  logout: () => request<{ ok: true }>('POST', '/api/auth/logout'),

  getData: () => request<AdminSnapshot>('GET', '/api/admin/data'),
  getLive: () => request<ServerData>('GET', '/api/admin/live'),
  createMedia: (type: string, size: number) =>
    request<{ name: string; mode: 'blob' | 'server' }>('POST', '/api/admin/media', { type, size }),
  saveMedia: (name: string, content: Blob, signal: AbortSignal) =>
    request<{ ok: true }>('PUT', `/api/admin/media-file?name=${encodeURIComponent(name)}`, content, signal),
  restoreBackup: (backup: unknown) => request<AdminSnapshot>('POST', '/api/admin/backup/restore', backup),
  addCategory: (category: CategoryDraft) => request<AdminSnapshot>('POST', '/api/admin/categories', category),
  editCategory: (id: string, category: CategoryDraft) =>
    request<AdminSnapshot>('PUT', `/api/admin/categories/${encodeURIComponent(id)}`, category),
  deleteCategory: (id: string) =>
    request<AdminSnapshot>('DELETE', `/api/admin/categories/${encodeURIComponent(id)}`),
  addProduct: (product: ProductDraft) => request<AdminSnapshot>('POST', '/api/admin/products', product),
  editProduct: (id: string, product: ProductDraft) =>
    request<AdminSnapshot>('PUT', `/api/admin/products/${encodeURIComponent(id)}`, product),
  addTip: (tip: TipDraft) => request<AdminSnapshot>('POST', '/api/admin/tips', tip),
  editTip: (id: string, tip: TipDraft) => request<AdminSnapshot>('PUT', `/api/admin/tips/${encodeURIComponent(id)}`, tip),
  deleteTip: (id: string) => request<AdminSnapshot>('DELETE', `/api/admin/tips/${encodeURIComponent(id)}`),
  addMovement: (movement: NewMovement) => request<AdminSnapshot>('POST', '/api/admin/movements', movement),
  addPurchase: (purchase: PurchaseBatch) => request<AdminSnapshot>('POST', '/api/admin/purchases', purchase),
  updateMovement: (id: string, movement: NewMovement) =>
    request<AdminSnapshot>('PUT', `/api/admin/movements/${encodeURIComponent(id)}`, movement),
  deleteMovement: (id: string) => request<AdminSnapshot>('DELETE', `/api/admin/movements/${encodeURIComponent(id)}`),
  updateSettings: (patch: SettingsPatch) => request<AdminSnapshot>('PATCH', '/api/admin/settings', patch),
  getOrderRoute: (id: string) => request<ShippingQuote>('GET', `/api/admin/orders/${encodeURIComponent(id)}/route`),
  setOrderStatus: (id: string, status: OrderStatus, date?: string) =>
    request<AdminSnapshot>('POST', `/api/admin/orders/${encodeURIComponent(id)}/status`, { status, date }),
  setOrderDetails: (id: string, patch: OrderDetailsPatch) =>
    request<AdminSnapshot>('POST', `/api/admin/orders/${encodeURIComponent(id)}/details`, patch),
};
