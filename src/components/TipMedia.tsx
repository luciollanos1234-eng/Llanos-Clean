import { CATEGORY_COLOR_STYLES } from '@/lib/categoryStyles';
import { videoThumbnail } from '@/lib/video';
import type { Tip } from '@/types';

interface TipMediaProps {
  tip: Tip;
  large?: boolean;
}

/** Portada de un tip: su foto o miniatura; sin imagen, un bloque con el color del tema. */
export function TipMedia({ tip, large = false }: TipMediaProps) {
  const image = tip.poster || videoThumbnail(tip.videoUrl);
  return (
    <span
      className={`relative flex aspect-video w-full items-center justify-center overflow-hidden ${
        image ? 'bg-slate-950' : CATEGORY_COLOR_STYLES[tip.color]
      }`}
    >
      {image ? (
        <img src={image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
      ) : (
        !tip.videoUrl && (
          <span className={`break-words px-4 text-center font-display font-bold tracking-tight ${large ? 'text-4xl sm:text-5xl' : 'text-3xl'}`}>
            {tip.topic}
          </span>
        )
      )}
      {tip.videoUrl && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className={`flex items-center justify-center rounded-full bg-brand text-white shadow-lg ring-2 ring-white/70 ${large ? 'h-16 w-16' : 'h-14 w-14'}`}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </span>
      )}
    </span>
  );
}
