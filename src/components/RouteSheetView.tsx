import { lazy, Suspense, useMemo } from 'react';
import { printRoute, stepDistance } from '@/lib/routePrint';
import type { GeoPoint, RouteSheet } from '@/lib/shipping';

const SatelliteMap = lazy(() => import('./SatelliteMap'));

interface RouteSheetViewProps {
  route: RouteSheet;
  km: number;
  /** Título de la versión impresa. */
  title: string;
  originLabel: string;
  destinationLabel: string;
  /** Datos extra para la versión impresa. */
  printDetails: [label: string, value: string][];
  printItems?: string[];
}

export function RouteSheetView({ route, km, title, originLabel, destinationLabel, printDetails, printItems }: RouteSheetViewProps) {
  const { origin, destination } = useMemo(() => {
    const toPoint = (pair?: [number, number]): GeoPoint | null => (pair ? { lon: pair[0], lat: pair[1] } : null);
    return { origin: toPoint(route.path[0]), destination: toPoint(route.path[route.path.length - 1]) };
  }, [route]);

  return (
    <section aria-label="Hoja de ruta" className="flex flex-col gap-3 rounded-[10px] bg-white p-3 text-sm dark:bg-slate-900">
      <h4 className="font-display text-base font-semibold">Hoja de ruta</h4>
      <p>
        <strong>Desde:</strong> {originLabel}
        <br />
        <strong>Hasta:</strong> {destinationLabel}
        <br />
        <strong>{km} km</strong>
        {route.minutes ? ` · unos ${route.minutes} min en auto` : ''}
      </p>
      {destination && (
        <Suspense fallback={<p role="status" className="grid h-72 place-items-center text-muted sm:h-80">Cargando mapa…</p>}>
          <SatelliteMap origin={origin} destination={destination} path={route.path} label="Mapa satelital con la ruta desde el local hasta la entrega" />
        </Suspense>
      )}
      {route.steps.length > 0 && (
        <ol className="flex list-decimal flex-col gap-1 pl-5">
          {route.steps.map((step, index) => (
            <li key={index}>
              {step.instruction} <span className="text-muted">({stepDistance(step.meters)})</span>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        <a
          href={route.routeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center rounded-[10px] border border-brand px-3 font-semibold text-brand-dark hover:bg-brand-soft dark:text-teal-200"
        >
          Abrir en Google Maps
        </a>
        <button
          type="button"
          onClick={() =>
            printRoute({
              route,
              title,
              km,
              details: [['Desde', originLabel], ['Hasta', destinationLabel], ...printDetails],
              items: printItems,
            })
          }
          className="min-h-11 rounded-[10px] border border-field px-3 font-semibold hover:bg-brand-soft"
        >
          Imprimir / guardar PDF
        </button>
      </div>
    </section>
  );
}
