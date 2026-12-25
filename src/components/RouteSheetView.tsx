import { formatMoney } from '@/lib/format';
import type { RouteSheet } from '@/lib/shipping';

interface RouteSheetViewProps {
  route: RouteSheet;
  km: number;
  storeName: string;
  originLabel: string;
  destinationLabel: string;
  feeLabel: string;
  /** Total de productos, solo para la versión impresa. */
  productsTotal: number;
}

const stepDistance = (meters: number): string =>
  meters >= 1000 ? `${(meters / 1000).toFixed(1).replace('.', ',')} km` : `${meters} m`;

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

/** Trazado de la ruta como línea SVG (sin mapa de fondo: no depende de servicios externos). */
function RouteLine({ path }: { path: [number, number][] }) {
  if (path.length < 2) return null;
  const lons = path.map((point) => point[0]);
  const lats = path.map((point) => point[1]);
  const minLon = Math.min(...lons);
  const minLat = Math.min(...lats);
  const spanLon = Math.max(...lons) - minLon || 1e-6;
  const spanLat = Math.max(...lats) - minLat || 1e-6;
  // Corrige la deformación: un grado de longitud mide menos que uno de latitud.
  const lonScale = Math.cos(((minLat + spanLat / 2) * Math.PI) / 180);
  const width = spanLon * lonScale;
  const height = spanLat;
  const scale = 260 / Math.max(width, height);
  const pad = 20;
  const w = width * scale + pad * 2;
  const h = height * scale + pad * 2;
  const points = path.map(([lon, lat]) => [
    pad + (lon - minLon) * lonScale * scale,
    pad + (spanLat - (lat - minLat)) * scale,
  ]);
  const start = points[0];
  const end = points[points.length - 1];

  return (
    <svg
      viewBox={`0 0 ${w.toFixed(0)} ${h.toFixed(0)}`}
      role="img"
      aria-label="Trazado de la ruta desde el local hasta la dirección de entrega"
      className="h-auto max-h-56 w-full rounded-[10px] bg-white dark:bg-slate-900"
    >
      <polyline
        points={points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
        fill="none"
        stroke="#0f766e"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={start[0]} cy={start[1]} r="7" fill="#0f766e" />
      <circle cx={end[0]} cy={end[1]} r="7" fill="#c0392b" />
    </svg>
  );
}

/** Abre una página lista para imprimir o guardar como PDF. */
function printSheet({ route, km, storeName, originLabel, destinationLabel, feeLabel, productsTotal }: RouteSheetViewProps) {
  const popup = window.open('', '_blank');
  if (!popup) return;
  popup.opener = null;
  const rows = route.steps
    .map((step) => `<li>${escapeHtml(step.instruction)} <small>(${stepDistance(step.meters)})</small></li>`)
    .join('');
  popup.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Hoja de ruta</title>
<style>body{font:15px Arial,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0 0 8px}li{margin:4px 0}small{color:#555}p{margin:4px 0}</style></head><body>
<h1>Hoja de ruta · ${escapeHtml(storeName)}</h1>
<p><b>Desde:</b> ${escapeHtml(originLabel)}</p>
<p><b>Hasta:</b> ${escapeHtml(destinationLabel)}</p>
<p><b>Distancia:</b> ${km} km${route.minutes ? ` · <b>Tiempo estimado:</b> ${route.minutes} min` : ''}</p>
<p>${escapeHtml(feeLabel)} · Productos: ${escapeHtml(formatMoney(productsTotal))}</p>
<ol>${rows}</ol>
<p><small>Mapa: ${escapeHtml(route.routeUrl)}</small></p>
<script>window.onload=function(){window.print()}</script></body></html>`);
  popup.document.close();
}

export function RouteSheetView(props: RouteSheetViewProps) {
  const { route, km, originLabel, destinationLabel } = props;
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
      <RouteLine path={route.path} />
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
          onClick={() => printSheet(props)}
          className="min-h-11 rounded-[10px] border border-field px-3 font-semibold hover:bg-brand-soft"
        >
          Imprimir / guardar PDF
        </button>
      </div>
    </section>
  );
}
