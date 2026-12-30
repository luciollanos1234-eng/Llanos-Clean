import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createAuth } from './auth.js';
import type { Config } from './config';
import type { DataStore } from './db';
import type { CatalogRepository } from './catalog';
import { HttpError } from './errors.js';
import { localMedia, type MediaStorage } from './media.js';
import { createRouter } from './routes.js';

export function createApp(
  config: Config,
  store: DataStore,
  catalog: CatalogRepository,
  serveFrontend = true,
  media: MediaStorage = localMedia(join(dirname(config.dataFile), 'uploads')),
) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy ? 1 : false);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Restaurar un respaldo manda todos los datos juntos; el resto de las solicitudes son chicas.
  app.use('/api/admin/backup/restore', express.json({ limit: '4mb' }));
  app.use(express.json({ limit: '50kb' }));

  // Defensa extra contra CSRF: los cambios solo se aceptan desde el mismo origen del sitio.
  app.use('/api', (req: Request, _res: Response, next: NextFunction) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
    const { origin } = req.headers;
    if (origin) {
      let host = '';
      try {
        host = new URL(origin).host;
      } catch {
        // Origin ilegible: se rechaza abajo.
      }
      const forwardedHost = req.headers['x-forwarded-host'];
      const allowedHosts = new Set([
        req.headers.host,
        typeof forwardedHost === 'string' ? forwardedHost.split(',')[0].trim() : undefined,
      ]);
      const originHostname = (() => {
        try {
          return new URL(origin).hostname;
        } catch {
          return '';
        }
      })();
      const allowedHostnames = Array.from(allowedHosts).flatMap((allowedHost) => {
        if (!allowedHost) return [];
        try {
          return [new URL(`http://${allowedHost}`).hostname];
        } catch {
          return [];
        }
      });
      if (!allowedHosts.has(host) && !allowedHostnames.includes(originHostname)) {
        return next(new HttpError(403, 'Origen no permitido.'));
      }
    }
    return next();
  });

  app.use('/api', createRouter(store, catalog, createAuth(config), media));
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Ruta no encontrada.')));

  // En producción el mismo servidor entrega la tienda compilada (npm run build).
  const indexFile = join(config.distDir, 'index.html');
  if (serveFrontend && existsSync(indexFile)) {
    app.use(express.static(config.distDir));
    app.get('*', (_req, res) => {
      res.sendFile(indexFile);
    });
  }

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    if (typeof error === 'object' && error !== null && (error as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Solicitud inválida.' });
      return;
    }
    if (typeof error === 'object' && error !== null && (error as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'La solicitud es demasiado grande.' });
      return;
    }
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor.' });
  });

  return app;
}
