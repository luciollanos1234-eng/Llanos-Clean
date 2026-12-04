import type { Request, Response } from 'express';
import { createApp } from '../server/app.js';
import { loadConfig } from '../server/config.js';
import { isValidAdminPasswordHash } from '../server/password.js';
import { openVercelCatalogStore, openVercelDataStore } from '../server/vercel-stores.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

const initialize = async () => {
  // Keep public catalog routes available while admin credentials are being repaired.
  const config = loadConfig({ allowInvalidAdminPasswordHash: true });
  if (!isValidAdminPasswordHash(config.adminPasswordHash)) {
    console.error('ADMIN_PASSWORD_HASH inválido; el acceso administrativo permanecerá deshabilitado.');
  }
  const [store, catalog] = await Promise.all([openVercelDataStore(), openVercelCatalogStore()]);
  const app = createApp(config, store, catalog, false);
  return { app, store, catalog };
};

let serverPromise: ReturnType<typeof initialize> | undefined;

export default async function handler(req: Request, res: Response): Promise<void> {
  try {
    if (!serverPromise) serverPromise = initialize();
    const server = await serverPromise;
    await Promise.all([server.store.refresh(), server.catalog.refresh()]);
    await new Promise<void>((resolve, reject) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      res.once('error', reject);
      server.app(req, res);
    });
  } catch (error) {
    console.error('No se pudo iniciar o atender la API de Vercel.', error);
    if (!res.headersSent) {
      res.status(503).json({ error: 'Servicio temporalmente no disponible. Revisá la configuración de Vercel y Blob.' });
    }
  }
}
