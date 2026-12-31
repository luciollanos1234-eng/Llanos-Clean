import { useState } from 'react';
import { isVideoFile, youtubeId } from '@/lib/video';

interface TipVideoProps {
  url: string;
  title: string;
  poster?: string;
}

const isSafeUrl = (value: string) => /^(\/(?!\/)|https:\/\/)/.test(value);

export function TipVideo({ url, title, poster }: TipVideoProps) {
  /** Los videos verticales (reels) se verían diminutos en un cuadro horizontal. */
  const [portrait, setPortrait] = useState(false);
  if (!isSafeUrl(url)) return null;

  const youtube = youtubeId(url);
  if (youtube) {
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${youtube}`}
        title={title}
        loading="lazy"
        // YouTube rechaza la reproducción si no recibe el sitio de origen.
        referrerPolicy="strict-origin-when-cross-origin"
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        className="aspect-video w-full rounded-xl border-0 bg-slate-950"
      />
    );
  }

  if (isVideoFile(url)) {
    return (
      <video
        controls
        preload={poster ? 'none' : 'metadata'}
        playsInline
        poster={poster && isSafeUrl(poster) ? poster : undefined}
        aria-label={title}
        onLoadedMetadata={(event) => setPortrait(event.currentTarget.videoHeight > event.currentTarget.videoWidth)}
        className={`w-full rounded-xl bg-slate-950 object-contain ${portrait ? 'aspect-[9/16] max-h-[70vh]' : 'aspect-video'}`}
      >
        <source src={url} />
        Tu navegador no puede reproducir este video.
      </video>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`Ver video: ${title}`}
      className="flex aspect-video w-full items-center justify-center gap-3 rounded-xl bg-[#0e2a2b] text-white transition-colors hover:bg-brand-deeper"
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5v14l11-7z" />
        </svg>
      </span>
      <span className="text-base font-bold">Ver video</span>
    </a>
  );
}
