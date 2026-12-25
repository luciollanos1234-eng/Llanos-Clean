import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Config } from './config';
import { HttpError } from './errors.js';
import { isValidAdminPasswordHash, verifyAdminPassword } from './password.js';

const COOKIE_NAME = 'admin_session';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/** Comparación en tiempo constante (se comparan hashes para que el largo no filtre información). */
const safeEqual = (a: string, b: string): boolean => timingSafeEqual(digest(a), digest(b));

/** Limitador simple en memoria: permite `max` eventos por ventana de `windowMs` por clave. */
export function createLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  const recent = (key: string): number[] => {
    const now = Date.now();
    const list = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
    if (list.length > 0) hits.set(key, list);
    else hits.delete(key);
    return list;
  };

  return {
    tooMany: (key: string): boolean => recent(key).length >= max,
    record: (key: string): void => {
      hits.set(key, [...recent(key), Date.now()]);
    },
    reset: (key: string): void => {
      hits.delete(key);
    },
  };
}

export const clientIp = (req: Request): string => req.ip ?? req.socket.remoteAddress ?? 'unknown';

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

export function createAuth(config: Config) {
  const sign = (payload: string): string =>
    createHmac('sha256', config.sessionSecret).update(payload).digest('base64url');

  /** Token firmado "payload.firma" con vencimiento. No se puede falsificar sin SESSION_SECRET. */
  const issueToken = (): string => {
    const payload = Buffer.from(
      JSON.stringify({ user: config.adminUser, exp: Date.now() + config.sessionHours * 3_600_000 }),
    ).toString('base64url');
    return `${payload}.${sign(payload)}`;
  };

  const verifyToken = (token: string | undefined): boolean => {
    if (!token) return false;
    const [payload, signature] = token.split('.');
    if (!payload || !signature) return false;
    const expected = sign(payload);
    if (signature.length !== expected.length) return false;
    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return false;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        user?: string;
        exp?: number;
      };
      return data.user === config.adminUser && typeof data.exp === 'number' && data.exp > Date.now();
    } catch {
      return false;
    }
  };

  const setSessionCookie = (req: Request, res: Response, token: string, maxAgeSeconds: number): void => {
    const flags = ['Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${maxAgeSeconds}`];
    const forwardedProto = req.headers['x-forwarded-proto'];
    const isHttps =
      req.secure ||
      (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim().toLowerCase() === 'https');
    if (isHttps) flags.push('Secure');
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; ${flags.join('; ')}`);
  };

  const loginLimiter = createLimiter(5, 60_000);

  /** Firma un objeto con vencimiento (para el cálculo de envío). */
  const signData = (data: Record<string, unknown>, ttlMs: number): string => {
    const payload = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + ttlMs })).toString('base64url');
    return `q.${payload}.${sign(`q.${payload}`)}`;
  };

  const readSignedData = (token: unknown): Record<string, unknown> | null => {
    if (typeof token !== 'string') return null;
    const [prefix, payload, signature] = token.split('.');
    if (prefix !== 'q' || !payload || !signature) return null;
    const received = Buffer.from(signature);
    const expected = Buffer.from(sign(`q.${payload}`));
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      return null;
    }
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
      return typeof data.exp === 'number' && data.exp > Date.now() ? data : null;
    } catch {
      return null;
    }
  };

  return {
    signData,
    readSignedData,
    isAuthenticated: (req: Request): boolean => verifyToken(readCookie(req, COOKIE_NAME)),

    requireAdmin: (req: Request, _res: Response, next: NextFunction): void => {
      if (verifyToken(readCookie(req, COOKIE_NAME))) next();
      else next(new HttpError(401, 'Sesión no válida. Volvé a ingresar.'));
    },

    login: async (req: Request, res: Response): Promise<void> => {
      if (!isValidAdminPasswordHash(config.adminPasswordHash)) {
        throw new HttpError(503, 'El acceso administrativo no está configurado correctamente.');
      }
      const ip = clientIp(req);
      if (loginLimiter.tooMany(ip)) {
        throw new HttpError(429, 'Demasiados intentos fallidos. Esperá un minuto.');
      }
      const body = (req.body ?? {}) as { user?: unknown; password?: unknown };
      const userOk = typeof body.user === 'string' && safeEqual(body.user, config.adminUser);
      const passwordOk =
        typeof body.password === 'string' &&
        (await verifyAdminPassword(body.password, config.adminPasswordHash));
      if (!userOk || !passwordOk) {
        loginLimiter.record(ip);
        throw new HttpError(401, 'Usuario o contraseña incorrectos.');
      }
      loginLimiter.reset(ip);
      setSessionCookie(req, res, issueToken(), Math.round(config.sessionHours * 3600));
      res.json({ ok: true });
    },

    logout: (req: Request, res: Response): void => {
      setSessionCookie(req, res, '', 0);
      res.json({ ok: true });
    },
  };
}

export type Auth = ReturnType<typeof createAuth>;
