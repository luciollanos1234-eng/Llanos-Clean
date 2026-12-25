// api.openrouteservice.org se apagó el 24/11/2026; HeiGIT unificó sus servicios en este dominio.
const HEIGIT = 'https://api.heigit.org';
const TIMEOUT_MS = 3500;

/** Error con el código HTTP del mapa; nunca incluye la URL porque lleva la clave. */
export class MapError extends Error {
  constructor(readonly status: number) {
    super(`respuesta ${status}`);
  }
}

/** Un reintento ante demoras, cortes o errores del servicio; los 4xx (clave, cuota) no se repiten. */
async function requestJson(path: string, init: RequestInit): Promise<unknown> {
  try {
    return await requestOnce(path, init);
  } catch (error) {
    if (error instanceof MapError && error.status < 500) throw error;
    return requestOnce(path, init);
  }
}

async function requestOnce(path: string, init: RequestInit): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${HEIGIT}${path}`, { ...init, signal: controller.signal });
    if (!response.ok) throw new MapError(response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Sin reintento: la búsqueda consulta dos servicios a la vez y uno cubre al otro. */
export const getJson = (path: string, params: Record<string, string>, key: string): Promise<unknown> =>
  requestOnce(`${path}?${new URLSearchParams(params).toString()}`, { headers: { Authorization: key } });

export const postJson = (path: string, body: unknown, key: string): Promise<unknown> =>
  requestJson(path, {
    method: 'POST',
    headers: { Authorization: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
