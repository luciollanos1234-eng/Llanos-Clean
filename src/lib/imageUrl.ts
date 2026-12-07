const MAX_IMAGE_LENGTH = 400;

/** Acepta una ruta propia (/img.jpg) o una URL https; nunca javascript:, data: ni //host. */
export function isValidImageUrl(value: string): boolean {
  if (value.length > MAX_IMAGE_LENGTH || /\s/.test(value)) return false;
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}
