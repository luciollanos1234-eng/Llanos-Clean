import type { Request, Response } from 'express';
import { HttpError } from '../../server/errors.js';
import { blobMedia } from '../../server/media.js';

/** Fotos y videos subidos desde el panel. Va aparte para no leer catálogo y pedidos en cada imagen. */
export default async function handler(req: Request, res: Response): Promise<void> {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Método no permitido.');
    await blobMedia.serve(res, req.query.name);
  } catch (error) {
    if (!(error instanceof HttpError)) console.error('No se pudo entregar un archivo del Blob.', error);
    const known = error instanceof HttpError;
    res.setHeader('Cache-Control', 'no-store');
    res.status(known ? error.status : 503).json({ error: known ? error.message : 'Archivo no disponible por ahora.' });
  }
}
