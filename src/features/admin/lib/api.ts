import type { NewMovement, OrderStatus, ServerData } from '../types';

export const UNAUTHORIZED_EVENT = 'admin:unauthorized';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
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
}

export const adminApi = {
  me: () => request<{ authenticated: boolean }>('GET', '/api/auth/me'),
  login: (user: string, password: string) => request<{ ok: true }>('POST', '/api/auth/login', { user, password }),
  logout: () => request<{ ok: true }>('POST', '/api/auth/logout'),

  getData: () => request<ServerData>('GET', '/api/admin/data'),
  addMovement: (movement: NewMovement) => request<ServerData>('POST', '/api/admin/movements', movement),
  deleteMovement: (id: string) => request<ServerData>('DELETE', `/api/admin/movements/${encodeURIComponent(id)}`),
  updateSettings: (patch: SettingsPatch) => request<ServerData>('PATCH', '/api/admin/settings', patch),
  setOrderStatus: (id: string, status: OrderStatus, date?: string) =>
    request<ServerData>('POST', `/api/admin/orders/${encodeURIComponent(id)}/status`, { status, date }),
};
