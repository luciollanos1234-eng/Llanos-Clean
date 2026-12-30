import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { issueSignedToken, presignUrl } from '@vercel/blob';
import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client';
import type { Request, Response } from 'express';
import { HttpError } from './errors.js';

const MB = 1024 * 1024;
const HOUR_MS = 60 * 60_000;

/** Formatos que muestran todos los navegadores. El panel convierte las fotos antes de subirlas. */
const FORMATS: Record<string, { extension: string; maxBytes: number }> = {
  'image/webp': { extension: 'webp', maxBytes: 5 * MB },
  'image/jpeg': { extension: 'jpg', maxBytes: 5 * MB },
  'video/mp4': { extension: 'mp4', maxBytes: 50 * MB },
  'video/webm': { extension: 'webm', maxBytes: 50 * MB },
};

const NAME = /^[0-9a-f-]{36}\.(webp|jpg|mp4|webm)$/;
const BLOB_FOLDER = 'llanos-clean/media/';

/** Nombre al azar: nunca se usa el nombre del archivo original. */
export function newMediaName(type: unknown, size: unknown): string {
  const format = Object.entries(FORMATS).find(([known]) => known === type)?.[1];
  if (!format) throw new HttpError(400, 'Formato no admitido. Usá una foto, o un video MP4 o WebM.');
  if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0) throw new HttpError(400, 'El archivo está vacío.');
  if (size > format.maxBytes) throw new HttpError(413, `El archivo supera el máximo de ${format.maxBytes / MB} MB.`);
  return `${randomUUID()}.${format.extension}`;
}

function formatOf(name: unknown): { name: string; type: string; maxBytes: number } {
  const extension = typeof name === 'string' ? NAME.exec(name)?.[1] : undefined;
  const entry = Object.entries(FORMATS).find(([, format]) => format.extension === extension);
  if (!entry) throw new HttpError(404, 'Archivo no encontrado.');
  return { name: name as string, type: entry[0], maxBytes: entry[1].maxBytes };
}

export interface MediaStorage {
  /** 'blob': el navegador sube directo a Vercel Blob. 'server': lo recibe este servidor. */
  mode: 'blob' | 'server';
  sign(req: Request): Promise<unknown>;
  save(req: Request, name: unknown): Promise<void>;
  serve(res: Response, name: unknown): Promise<void>;
}

/** Funciones de Vercel Blob en un objeto para poder simularlas en las pruebas. */
export const mediaClient = { issueSignedToken };

/**
 * El almacén es privado y las funciones de Vercel no aceptan archivos de más de 4,5 MB: se firma un permiso
 * temporal para subir, y para ver el archivo se redirige a un link firmado (así el video permite adelantar).
 */
export const blobMedia: MediaStorage = {
  mode: 'blob',
  async sign(req) {
    const body = req.body as HandleUploadPresignedBody | undefined;
    if (body?.type !== 'blob.generate-presigned-url' || typeof body.payload?.pathname !== 'string') {
      throw new HttpError(400, 'Solicitud de subida inválida.');
    }
    if (!body.payload.pathname.startsWith(BLOB_FOLDER)) throw new HttpError(400, 'Destino inválido.');
    const { type, maxBytes } = formatOf(body.payload.pathname.slice(BLOB_FOLDER.length));
    return handleUploadPresigned({
      body,
      request: req,
      // Solo verifica avisos de subida terminada, que acá no se usan ni se aceptan.
      webhookPublicKey: 'sin-uso',
      getSignedToken: async (pathname) => {
        const limits = { allowedContentTypes: [type], maximumSizeInBytes: maxBytes };
        const token = await mediaClient.issueSignedToken({
          pathname,
          operations: ['put'],
          validUntil: Date.now() + HOUR_MS,
          ...limits,
        });
        return { token, urlOptions: limits };
      },
    });
  },
  async save() {
    throw new HttpError(404, 'Ruta no encontrada.');
  },
  async serve(res, rawName) {
    const pathname = BLOB_FOLDER + formatOf(rawName).name;
    const token = await mediaClient.issueSignedToken({
      pathname,
      operations: ['get'],
      validUntil: Date.now() + 48 * HOUR_MS,
    });
    const { presignedUrl } = await presignUrl(token, { operation: 'get', pathname, access: 'private' });
    // La red de Vercel recuerda el link un día (vale dos): no se firma uno nuevo en cada visita.
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    res.redirect(302, presignedUrl);
  },
};

/** Desarrollo local o servidor propio: los archivos quedan en una carpeta junto a los datos. */
export function localMedia(folder: string): MediaStorage {
  const root = resolve(folder);
  return {
    mode: 'server',
    async sign() {
      throw new HttpError(404, 'Ruta no encontrada.');
    },
    async save(req, rawName) {
      const { name, maxBytes } = formatOf(rawName);
      await mkdir(root, { recursive: true });
      const temp = join(root, `${name}.tmp`);
      let received = 0;
      const limit = new Transform({
        transform(chunk: Buffer, _encoding, done) {
          received += chunk.length;
          done(received > maxBytes ? new HttpError(413, 'El archivo es demasiado grande.') : null, chunk);
        },
      });
      try {
        await pipeline(req, limit, createWriteStream(temp));
        if (received === 0) throw new HttpError(400, 'El archivo está vacío.');
        await rename(temp, join(root, name));
      } catch (error) {
        await rm(temp, { force: true });
        throw error;
      }
    },
    async serve(res, rawName) {
      const { name } = formatOf(rawName);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      await new Promise<void>((done, fail) => {
        res.sendFile(name, { root }, (error) => {
          if (!error) return done();
          // El visitante cerró la página o adelantó el video: no es una falla.
          if (res.headersSent) return done();
          res.setHeader('Cache-Control', 'no-store');
          fail((error as { status?: number }).status === 404 ? new HttpError(404, 'Archivo no encontrado.') : error);
        });
      });
    },
  };
}
