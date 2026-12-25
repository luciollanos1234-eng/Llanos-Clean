import { lazy, Suspense, useState } from 'react';
import type { GeoPoint } from '@/lib/shipping';

const SatelliteMap = lazy(() => import('./SatelliteMap'));

interface LocationPickerProps {
  origin: GeoPoint | null;
  /** Dónde aparece el marcador al abrir (la calle encontrada, si la hay). */
  initial: GeoPoint | null;
  busy: boolean;
  onConfirm: (point: GeoPoint) => void;
  onClose: () => void;
}

/** Mapa satelital para que el cliente marque dónde quiere recibir el pedido. */
export function LocationPicker({ origin, initial, busy, onConfirm, onClose }: LocationPickerProps) {
  const [point, setPoint] = useState<GeoPoint | null>(initial);
  /** Cambia para volver a centrar el mapa en la ubicación del teléfono. */
  const [locatedAt, setLocatedAt] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  const locate = () => {
    if (!navigator.geolocation) {
      setMessage('Tu navegador no permite obtener la ubicación. Marcala en el mapa.');
      return;
    }
    setMessage('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPoint({ lat: coords.latitude, lon: coords.longitude });
        setLocatedAt(Date.now());
        setMessage('Revisá que el marcador rojo esté sobre tu casa y ajustalo si hace falta.');
      },
      () => setMessage('No pudimos obtener tu ubicación. Marcala en el mapa.'),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <section aria-label="Marcar ubicación en el mapa" className="flex flex-col gap-3 rounded-[10px] bg-white p-3 text-sm dark:bg-slate-900">
      <p>
        <strong>Tocá el mapa donde está tu casa.</strong> Podés acercar con + y arrastrar el marcador rojo para ajustarlo.
      </p>
      <Suspense fallback={<p role="status" className="grid h-72 place-items-center text-muted sm:h-80">Cargando mapa…</p>}>
        <SatelliteMap
          key={locatedAt}
          origin={origin}
          destination={point}
          onPick={setPoint}
          label="Mapa satelital para marcar la dirección de entrega"
        />
      </Suspense>
      {message && <p role="status" className="text-muted">{message}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!point || busy}
          onClick={() => point && onConfirm(point)}
          className="min-h-11 rounded-[10px] bg-brand px-4 font-semibold text-white hover:bg-brand-dark disabled:bg-wa-off"
        >
          {busy ? 'Calculando…' : 'Confirmar ubicación'}
        </button>
        <button type="button" onClick={locate} className="min-h-11 rounded-[10px] border border-field px-3 font-semibold hover:bg-brand-soft">
          Usar mi ubicación actual
        </button>
        <button type="button" onClick={onClose} className="min-h-11 rounded-[10px] px-3 font-semibold text-muted underline">
          Cerrar mapa
        </button>
      </div>
    </section>
  );
}
