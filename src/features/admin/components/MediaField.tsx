import { useEffect, useRef, useState } from 'react';
import { TipVideo } from '@/components/TipVideo';
import { isValidImageUrl } from '@/lib/imageUrl';
import { uploadMedia, type MediaKind } from '../lib/media';
import { inputClass, labelClass, secondaryButton } from '../ui';

interface MediaFieldProps {
  id: string;
  kind: MediaKind;
  label: string;
  help: string;
  value: string;
  onChange: (value: string) => void;
  /** Avisa si hay una subida en curso, para no guardar antes de que termine. */
  onUploading: (uploading: boolean) => void;
}

/** Foto o video: se elige un archivo del equipo o se pega un link. */
export function MediaField({ id, kind, label, help, value, onChange, onUploading }: MediaFieldProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const upload = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = value.trim();
  const uploading = progress !== null;
  const image = kind === 'image';

  // Al pasar a otro producto la subida en curso se descarta: no debe terminar en el producto equivocado.
  useEffect(() => () => upload.current?.abort(), []);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    const controller = new AbortController();
    upload.current = controller;
    setError(null);
    setProgress(0);
    onUploading(true);
    try {
      const uploaded = await uploadMedia(file, kind, setProgress, controller.signal);
      if (controller.signal.aborted) return;
      onChange(uploaded);
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'No se pudo subir el archivo.');
    } finally {
      onUploading(false);
      setProgress(null);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className={labelClass}>{label}</label>
      <div className="flex flex-wrap gap-2">
        <input
          ref={fileInput}
          type="file"
          accept={image ? 'image/*' : 'video/mp4,video/webm,video/quicktime'}
          aria-label={image ? `Elegir foto: ${label}` : `Elegir video: ${label}`}
          className="hidden"
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            // Permite volver a elegir el mismo archivo.
            event.target.value = '';
          }}
        />
        <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()} className={secondaryButton}>
          {uploading ? `Subiendo…${progress ? ` ${progress}%` : ''}` : image ? 'Elegir foto' : 'Elegir video'}
        </button>
        {uploading && (
          <button type="button" onClick={() => upload.current?.abort()} className={secondaryButton}>Cancelar</button>
        )}
        {url && !uploading && (
          <button type="button" onClick={() => onChange('')} className="min-h-11 px-3 text-sm font-semibold text-danger underline">
            Quitar
          </button>
        )}
      </div>
      <input
        id={id}
        type="text"
        inputMode="url"
        value={value}
        disabled={uploading}
        onChange={(event) => onChange(event.target.value)}
        maxLength={400}
        placeholder="…o pegá un link https://"
        className={inputClass}
      />
      <span className="text-xs text-muted">{help}</span>
      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      {url && !isValidImageUrl(url) && (
        <p role="status" className="text-sm text-danger">Ingresá una ruta que empiece con / o una URL https válida.</p>
      )}
      {url && isValidImageUrl(url) && (
        <div className="w-full max-w-xs">
          {!image ? (
            <TipVideo key={url} url={url} title={`Vista previa: ${label}`} />
          ) : failedUrl === url ? (
            <p role="status" className="text-sm text-danger">No se pudo cargar la imagen. Revisá la ruta o la URL.</p>
          ) : (
            <img
              key={url}
              src={url}
              alt={`Vista previa: ${label}`}
              decoding="async"
              className="h-40 w-full rounded-lg border border-line bg-white object-contain p-2"
              onError={() => setFailedUrl(url)}
            />
          )}
        </div>
      )}
    </div>
  );
}
