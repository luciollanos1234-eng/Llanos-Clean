import { adminApi } from './api';

export type MediaKind = 'image' | 'video';

const MB = 1024 * 1024;
const MAX_VIDEO_MB = 50;
const MAX_SIDE = 1600;

/** Achica la foto y la convierte: una de 5 MB del celular queda en unos 200 KB. */
async function prepareImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('No se pudo abrir la foto. Usá una imagen JPG, PNG o WebP.');
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('El navegador no pudo procesar la foto.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  const webp = await encode('image/webp');
  if (webp?.type === 'image/webp') return webp;
  // Safari no genera WebP: se usa JPG, con fondo blanco donde había transparencia.
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const jpeg = await encode('image/jpeg');
  if (!jpeg) throw new Error('El navegador no pudo procesar la foto.');
  return jpeg;
}

/** El video se sube tal cual; antes se comprueba que el navegador lo pueda reproducir. */
async function prepareVideo(file: File): Promise<Blob> {
  if (file.size > MAX_VIDEO_MB * MB) {
    throw new Error(`El video pesa ${Math.ceil(file.size / MB)} MB y el máximo es ${MAX_VIDEO_MB} MB. Acortalo o bajale la calidad.`);
  }
  const url = URL.createObjectURL(file);
  try {
    await new Promise<void>((resolve, reject) => {
      const video = document.createElement('video');
      const fail = () => reject(new Error('Este video no se puede reproducir en la web. Convertilo a MP4 (H.264).'));
      const timer = window.setTimeout(fail, 15_000);
      video.preload = 'metadata';
      video.muted = true;
      video.onloadedmetadata = () => {
        window.clearTimeout(timer);
        if (video.videoWidth > 0) resolve();
        else fail();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        fail();
      };
      video.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
  // Los .mov del iPhone usan el mismo contenido que un MP4.
  const type = file.type === 'video/webm' ? 'video/webm' : 'video/mp4';
  return file.slice(0, file.size, type);
}

/** Sube un archivo de la computadora o el celular y devuelve la ruta para guardarla en el producto. */
export async function uploadMedia(
  file: File,
  kind: MediaKind,
  onProgress: (percentage: number) => void,
  signal: AbortSignal,
): Promise<string> {
  const content = kind === 'image' ? await prepareImage(file) : await prepareVideo(file);
  signal.throwIfAborted();
  const { name, mode } = await adminApi.createMedia(content.type, content.size);
  signal.throwIfAborted();

  if (mode === 'server') {
    await adminApi.saveMedia(name, content, signal);
  } else {
    const { uploadPresigned } = await import('@vercel/blob/client');
    await uploadPresigned(`llanos-clean/media/${name}`, content, {
      access: 'private',
      handleUploadUrl: '/api/admin/media-sign',
      contentType: content.type,
      multipart: content.size > 20 * MB,
      abortSignal: signal,
      onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
    }).catch((error: unknown) => {
      if (signal.aborted) throw error;
      console.error(error);
      throw new Error('No se pudo subir el archivo. Revisá la conexión e intentá de nuevo.');
    });
  }
  return `/api/media/${name}`;
}
