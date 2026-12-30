import { lazy, Suspense, useRef, useState } from 'react';
import { getCurrentLocation } from '@/lib/geolocation';
import { fetchShippingQuote } from '@/lib/ordersApi';
import { CAPITALS } from '@/lib/provinces';
import type { ProvinceLocal } from '@/types';
import { inputClass, secondaryButton } from '../ui';

const SatelliteMap = lazy(() => import('@/components/SatelliteMap'));

interface ProvinceLocalFieldProps {
  province: string;
  value: ProvinceLocal | undefined;
  onChange: (value: ProvinceLocal | undefined) => void;
}

/** Local de una provincia: dirección y ubicación exacta, desde donde se miden los envíos. */
export function ProvinceLocalField({ province, value, onChange }: ProvinceLocalFieldProps) {
  const [mapOpen, setMapOpen] = useState(false);
  /** Cambia para centrar el mapa en la dirección encontrada. */
  const [foundAt, setFoundAt] = useState(0);
  const [pinned, setPinned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  /** La búsqueda tarda: al terminar se aplica sobre lo que haya en el formulario en ese momento. */
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };

  if (!value) {
    return (
      <button type="button" onClick={() => onChange({ address: '', point: null })} className={`${secondaryButton} self-start`}>
        Agregar local con ubicación
      </button>
    );
  }

  const search = async () => {
    setBusy(true);
    setMessage(null);
    // Se busca desde la capital, así no hace falta que el local esté cerca del principal.
    const result = await fetchShippingQuote({ address: value.address.trim(), city: '', province, origin: CAPITALS[province] });
    setBusy(false);
    setMapOpen(true);
    if (result.status === 'ok' && result.point) {
      const current = latest.current;
      current.onChange({ ...(current.value ?? value), point: result.point });
      setPinned(false);
      setFoundAt(Date.now());
      setMessage(
        `Encontramos: ${result.label}. ${result.approximate ? 'La altura no es exacta: mové' : 'Revisá el mapa y, si hace falta, mové'} el marcador rojo hasta el local.`,
      );
    } else {
      setMessage(
        result.status === 'not_found'
          ? 'No encontramos esa dirección. Agregale la localidad después de una coma, o tocá el mapa donde está el local.'
          : 'El buscador no está disponible ahora. Tocá el mapa donde está el local.',
      );
    }
  };

  const locate = async () => {
    setBusy(true);
    setMessage(null);
    const location = await getCurrentLocation();
    setBusy(false);
    setMapOpen(true);
    if (!location.ok) {
      setMessage('No se pudo obtener tu ubicación. Revisá el permiso del navegador o tocá el mapa donde está el local.');
      return;
    }
    const current = latest.current;
    current.onChange({ ...(current.value ?? value), point: location.point });
    setPinned(true);
    setFoundAt(Date.now());
    setMessage('Usamos tu ubicación actual. Revisá que el marcador rojo esté sobre el local.');
  };

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl bg-surface p-3">
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Dirección del local{province && ` en ${province}`} (calle, número, localidad)
        <input
          required
          maxLength={200}
          value={value.address}
          disabled={busy}
          // Una dirección nueva necesita ubicarse de nuevo, salvo que se haya marcado a mano.
          onChange={(event) => onChange({ address: event.target.value, point: pinned ? value.point : null })}
          className={inputClass}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !province || !value.address.trim()} onClick={() => void search()} className={secondaryButton}>
          {busy ? 'Buscando…' : 'Buscar en el mapa'}
        </button>
        <button type="button" disabled={busy || !province} onClick={() => void locate()} className={secondaryButton}>
          Usar mi ubicación actual
        </button>
        <button type="button" disabled={!province} aria-expanded={mapOpen} onClick={() => setMapOpen(!mapOpen)} className={secondaryButton}>
          {mapOpen ? 'Cerrar mapa' : value.point ? 'Ver en el mapa' : 'Marcar en el mapa'}
        </button>
        <button type="button" disabled={busy} onClick={() => onChange(undefined)} className="min-h-11 px-3 text-sm font-semibold text-danger underline">
          Quitar local
        </button>
      </div>
      <p role="status" className={`text-sm ${value.point ? 'text-muted' : 'font-medium text-strong'}`}>
        {!province ? 'Elegí primero la provincia para ubicar el local en el mapa.' : message ?? (value.point ? 'Local ubicado en el mapa.' : 'Falta ubicar el local en el mapa.')}
      </p>
      {mapOpen && (
        <Suspense fallback={<p role="status" className="grid h-80 place-items-center text-muted sm:h-96">Cargando mapa…</p>}>
          <SatelliteMap
            key={foundAt}
            origin={null}
            destination={value.point}
            start={CAPITALS[province]}
            pickName="Local"
            onPick={(point) => {
              setPinned(true);
              setMessage('Local ubicado en el mapa.');
              onChange({ ...value, point });
            }}
            label={`Mapa para ubicar el local de ${province}`}
          />
        </Suspense>
      )}
    </div>
  );
}
