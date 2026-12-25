import { BlobPreconditionFailedError, get, head, put } from '@vercel/blob';
import { HttpError } from './errors.js';

/** Funciones de Vercel Blob en un objeto para poder simularlas en las pruebas. */
export const blobClient = { get, head, put };

export interface PrivateJsonSnapshot<T> {
  data: T;
  etag: string | null;
  /** Texto exacto que se leyó o guardó: permite saber si el archivo cambió de verdad. */
  text: string | null;
}

/**
 * Si la descarga viene comprimida (pasa cuando el archivo supera 1 KB), el ETag llega "débil": W/"abc".
 * Al guardar, Vercel compara contra "abc" y rechazaría todas las escrituras.
 */
const strongEtag = (etag: string): string => etag.replace(/^W\//, '');

async function download(pathname: string): Promise<{ text: string; etag: string } | null> {
  const blob = await blobClient.get(pathname, {
    access: 'private',
    useCache: false,
    headers: { 'accept-encoding': 'identity' },
  });
  if (!blob) return null;
  if (blob.statusCode !== 200 || !blob.stream) {
    throw new Error(`No se pudo leer el archivo ${pathname} de Vercel Blob.`);
  }
  return { text: await new Response(blob.stream).text(), etag: strongEtag(blob.blob.etag) };
}

export async function readPrivateJson<T>(
  pathname: string,
  seed: T,
  validate: (raw: unknown) => T,
): Promise<PrivateJsonSnapshot<T>> {
  const file = await download(pathname);
  if (!file) return { data: structuredClone(seed), etag: null, text: null };
  return { data: validate(JSON.parse(file.text)), etag: file.etag, text: file.text };
}

/** Guarda solo si nadie cambió el archivo desde `base`; si cambió, lanza un 409. */
export async function writePrivateJson<T>(
  pathname: string,
  data: T,
  base: { etag: string | null; text: string | null },
): Promise<{ etag: string; text: string }> {
  const text = JSON.stringify(data);
  const save = async (etag: string | null) => {
    const result = await blobClient.put(pathname, text, {
      access: 'private',
      addRandomSuffix: false,
      contentType: 'application/json',
      ...(etag ? { ifMatch: etag } : { allowOverwrite: false }),
    });
    return { etag: result.etag, text };
  };

  try {
    try {
      return await save(base.etag);
    } catch (error) {
      if (!(error instanceof BlobPreconditionFailedError) || base.text === null) throw error;
      // ¿Cambió el archivo o solo el formato del ETag? Se pide el ETag oficial y después se compara el
      // contenido: si es el mismo, se guarda con ese ETag (si alguien escribe en el medio, vuelve a fallar).
      const official = await blobClient.head(pathname);
      const current = await download(pathname);
      if (current?.text !== base.text) throw error;
      console.warn(`El ETag leído de ${pathname} no coincidía con el oficial; se guarda con el oficial.`);
      return await save(official.etag);
    }
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError) {
      console.error(`No se guardó ${pathname}: el archivo cambió en otra sesión.`);
      throw new HttpError(409, 'Los datos cambiaron en otra sesión. Actualizá el panel e intentá de nuevo.');
    }
    throw error;
  }
}
