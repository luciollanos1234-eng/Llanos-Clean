export const isVideoFile = (value: string): boolean => /\.(mp4|webm|ogg)(\?.*)?$/i.test(value);

/** Id de un video de YouTube (link común, corto, Shorts o embebido), o null si es otro sitio. */
export function youtubeId(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^(www|m)\./, '');
    let id: string | null | undefined = null;
    if (host === 'youtu.be') id = url.pathname.split('/')[1];
    else if (host === 'youtube.com') id = url.searchParams.get('v') ?? /^\/(?:shorts|embed|live)\/([^/]+)/.exec(url.pathname)?.[1];
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Miniatura de un video cuando no se cargó una foto propia (solo YouTube la ofrece). */
export function videoThumbnail(value: string | undefined): string | undefined {
  const id = value ? youtubeId(value) : null;
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : undefined;
}
