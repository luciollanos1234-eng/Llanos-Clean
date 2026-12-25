import type { RouteSheet } from './shipping';

export interface RoutePrintData {
  route: RouteSheet;
  title: string;
  km: number;
  /** Filas "dato: valor" del encabezado. */
  details: [label: string, value: string][];
  /** Productos a entregar (solo en la hoja del panel). */
  items?: string[];
}

export const stepDistance = (meters: number): string =>
  meters >= 1000 ? `${(meters / 1000).toFixed(1).replace('.', ',')} km` : `${meters} m`;

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

const WIDTH = 1000;
const HEIGHT = 620;
const TILE = 256;
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';

/** Mapa satelital fijo con la ruta dibujada encima, para la versión impresa. */
function satelliteFigure(path: [number, number][]): string {
  if (path.length < 2) return '';
  // Posición de cada punto en un mapa del mundo de lado 1 (proyección de los mapas web).
  const world = path.map(([lon, lat]) => {
    const sin = Math.sin((lat * Math.PI) / 180);
    return [(lon + 180) / 360, 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)];
  });
  const xs = world.map(([x]) => x);
  const ys = world.map(([, y]) => y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // El mayor acercamiento con el que entra toda la ruta con margen.
  let zoom = 18;
  while (zoom > 2 && ((maxX - minX) * TILE * 2 ** zoom > WIDTH - 100 || (maxY - minY) * TILE * 2 ** zoom > HEIGHT - 100)) zoom -= 1;
  const size = TILE * 2 ** zoom;
  const left = ((minX + maxX) / 2) * size - WIDTH / 2;
  const top = ((minY + maxY) / 2) * size - HEIGHT / 2;

  const percent = (value: number, total: number): string => `${((value / total) * 100).toFixed(3)}%`;
  // Son <img> y no imágenes dentro del SVG para que el navegador las espere antes de imprimir.
  const tiles: string[] = [];
  for (const service of ['World_Imagery', 'Reference/World_Transportation']) {
    for (let y = Math.floor(top / TILE); y * TILE < top + HEIGHT; y += 1) {
      for (let x = Math.floor(left / TILE); x * TILE < left + WIDTH; x += 1) {
        tiles.push(
          `<img alt="" src="${ESRI}/${service}/MapServer/tile/${zoom}/${y}/${x}" style="left:${percent(x * TILE - left, WIDTH)};top:${percent(y * TILE - top, HEIGHT)};width:${percent(TILE + 0.5, WIDTH)};height:${percent(TILE + 0.5, HEIGHT)}">`,
        );
      }
    }
  }
  const pixels = world.map(([x, y]) => [(x * size - left).toFixed(1), (y * size - top).toFixed(1)]);
  const line = pixels.map((pixel) => pixel.join(',')).join(' ');
  const [start, end] = [pixels[0], pixels[pixels.length - 1]];
  return `<div class="map">${tiles.join('')}<svg viewBox="0 0 ${WIDTH} ${HEIGHT}"><g fill="none" stroke-linejoin="round" stroke-linecap="round"><polyline points="${line}" stroke="#fff" stroke-width="10"/><polyline points="${line}" stroke="#0ea5e9" stroke-width="6"/></g>
<circle cx="${start[0]}" cy="${start[1]}" r="11" fill="#0f766e" stroke="#fff" stroke-width="4"/><circle cx="${end[0]}" cy="${end[1]}" r="11" fill="#dc2626" stroke="#fff" stroke-width="4"/></svg></div>
<p><small>Verde: local · Rojo: entrega · Imágenes © Esri, Maxar, Earthstar Geographics</small></p>`;
}

/** En ventanas creadas por código, "load" no espera las imágenes: se espera a cada una (15 s como máximo). */
const PRINT_WHEN_READY = `Promise.race([
  Promise.all(Array.from(document.images, function (img) {
    return img.complete || new Promise(function (done) { img.onload = img.onerror = done; });
  })),
  new Promise(function (done) { setTimeout(done, 15000); })
]).then(function () { document.body.dataset.printed = 'si'; window.print(); });`;

/** Abre una página lista para imprimir o guardar como PDF. */
export function printRoute({ route, title, km, details, items }: RoutePrintData): void {
  const popup = window.open('', '_blank');
  if (!popup) return;
  popup.opener = null;
  const rows = route.steps
    .map((step) => `<li>${escapeHtml(step.instruction)} <small>(${stepDistance(step.meters)})</small></li>`)
    .join('');
  popup.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font:15px Arial,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0 0 8px}h2{font-size:16px;margin:14px 0 4px}li{margin:4px 0}small{color:#555}p{margin:4px 0}
.map{position:relative;overflow:hidden;aspect-ratio:${WIDTH}/${HEIGHT};max-width:820px;margin:12px 0 4px;-webkit-print-color-adjust:exact;print-color-adjust:exact}.map>*{position:absolute}.map svg{inset:0;width:100%;height:100%}</style></head><body>
<h1>${escapeHtml(title)}</h1>
${details.map(([label, value]) => `<p><b>${escapeHtml(label)}:</b> ${escapeHtml(value)}</p>`).join('\n')}
<p><b>Distancia:</b> ${km} km${route.minutes ? ` · <b>Tiempo estimado:</b> ${route.minutes} min` : ''}</p>
${items?.length ? `<h2>Productos</h2><ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
${satelliteFigure(route.path)}
<h2>Indicaciones</h2><ol>${rows}</ol>
<script>${PRINT_WHEN_READY}</script></body></html>`);
  popup.document.close();
}
