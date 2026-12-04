import { BlobPreconditionFailedError, get, put } from '@vercel/blob';
import { HttpError } from './errors.js';

export interface PrivateJsonSnapshot<T> {
  data: T;
  etag: string | null;
}

export async function readPrivateJson<T>(
  pathname: string,
  seed: T,
  validate: (raw: unknown) => T,
): Promise<PrivateJsonSnapshot<T>> {
  const blob = await get(pathname, { access: 'private', useCache: false });
  if (!blob) return { data: structuredClone(seed), etag: null };
  if (blob.statusCode !== 200 || !blob.stream) {
    throw new Error(`No se pudo leer el archivo ${pathname} de Vercel Blob.`);
  }
  const raw: unknown = JSON.parse(await new Response(blob.stream).text());
  return { data: validate(raw), etag: blob.blob.etag };
}

export async function writePrivateJson<T>(pathname: string, data: T, etag: string | null): Promise<string> {
  try {
    const result = await put(pathname, JSON.stringify(data), {
      access: 'private',
      addRandomSuffix: false,
      contentType: 'application/json',
      ...(etag ? { ifMatch: etag } : { allowOverwrite: false }),
    });
    return result.etag;
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError) {
      throw new HttpError(409, 'Los datos cambiaron en otra sesión. Actualizá el panel e intentá de nuevo.');
    }
    throw error;
  }
}
