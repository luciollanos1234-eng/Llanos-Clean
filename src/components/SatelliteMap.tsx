import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { GeoPoint } from '@/lib/shipping';

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const MAX_ZOOM = 20;
/** En pantallas de alta densidad se piden imágenes del nivel siguiente: se ven más nítidas. */
const EXTRA = L.Browser.retina ? 1 : 0;

type BaseLayer = 'satellite' | 'streets';

interface SatelliteMapProps {
  /** Local de la tienda. */
  origin: GeoPoint | null;
  /** Punto de entrega. */
  destination: GeoPoint | null;
  /** Trazado [lon, lat] de la ruta. */
  path?: [number, number][];
  /** Si está, el cliente puede tocar el mapa o arrastrar el marcador. */
  onPick?: (point: GeoPoint) => void;
  label: string;
  /** Dónde se abre si todavía no hay marcadores. */
  start?: GeoPoint;
  /** Nombre del marcador que se elige. */
  pickName?: string;
}

const pin = (color: string, size: number) =>
  L.divIcon({
    className: '',
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.6)"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size * 1.2],
  });

const tiles = (service: string, options: L.TileLayerOptions, query = '') =>
  L.tileLayer(`${ESRI}/${service}/MapServer/tile/{z}/{y}/{x}${query}`, { maxZoom: MAX_ZOOM, maxNativeZoom: 19, ...options });

function satelliteLayers(): L.TileLayer[] {
  return [
    // Fondo que existe en todos lados…
    tiles('World_Imagery', {
      attribution: '© Esri, Maxar, Earthstar Geographics',
      detectRetina: true,
      maxZoom: MAX_ZOOM + EXTRA,
      maxNativeZoom: 17 - EXTRA,
    }),
    // …y el detalle encima. Donde no hay, da error y se ve el fondo ampliado en vez de un cartel gris.
    tiles(
      'World_Imagery',
      { detectRetina: true, minZoom: 18 - EXTRA, maxZoom: MAX_ZOOM + EXTRA, maxNativeZoom: 19 - EXTRA },
      '?blankTile=false',
    ),
    tiles('Reference/World_Transportation', {}),
    tiles('Reference/World_Boundaries_and_Places', {}),
  ];
}

const streetLayers = (): L.TileLayer[] => [tiles('World_Street_Map', { attribution: '© Esri, HERE, OpenStreetMap' })];

const mapButton =
  'pointer-events-auto min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-900 shadow-md sm:px-3 sm:text-sm hover:bg-slate-100';

/** Mapa satelital con los nombres de las calles encima; se puede ver como mapa común y en pantalla completa. */
export default function SatelliteMap({ origin, destination, path, onPick, label, start, pickName = 'Entrega' }: SatelliteMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const editable = !!onPick;
  const [base, setBase] = useState<BaseLayer>('satellite');
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, { scrollWheelZoom: false, maxZoom: MAX_ZOOM, zoomControl: false });
    instance.attributionControl.setPrefix(false);
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(instance);
    // En pantallas angostas la escala se superpone con los créditos.
    if (container.current.clientWidth >= 360) L.control.scale({ imperial: false }).addTo(instance);
    instance.on('click', (event) => {
      pick.current?.({ lat: event.latlng.lat, lon: event.latlng.lng });
      // De lejos es fácil errarle a la casa: se acerca para poder ajustar.
      if (pick.current && instance.getZoom() < 17) instance.setView(event.latlng, 18);
    });
    markers.current = L.layerGroup().addTo(instance);
    map.current = instance;
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    setFailed(false);
    const layers = base === 'satellite' ? satelliteLayers() : streetLayers();
    layers[0].on('tileerror', () => setFailed(true));
    layers[0].on('tileload', () => setFailed(false));
    for (const layer of layers) layer.addTo(instance);
    return () => layers.forEach((layer) => layer.remove());
  }, [base]);

  useEffect(() => {
    const group = markers.current;
    if (!group || !map.current) return;
    group.clearLayers();
    if (path && path.length > 1) {
      const line = path.map(([lon, lat]): L.LatLngTuple => [lat, lon]);
      L.polyline(line, { color: '#fff', weight: 8, opacity: 0.9 }).addTo(group);
      L.polyline(line, { color: '#0ea5e9', weight: 5 }).addTo(group);
    }
    const addMarker = (point: GeoPoint, name: string, color: string, size: number, draggable = false) => {
      const marker = L.marker([point.lat, point.lon], { icon: pin(color, size), draggable, title: name, alt: name }).addTo(group);
      if (!editable) marker.bindTooltip(name, { permanent: true, direction: 'top', offset: [0, -size * 1.2] });
      return marker;
    };
    if (origin) addMarker(origin, 'Local', '#0f766e', 22);
    if (destination) {
      const marker = addMarker(destination, pickName, '#dc2626', 26, editable);
      marker.on('dragend', () => {
        const { lat, lng } = marker.getLatLng();
        pick.current?.({ lat, lon: lng });
      });
    }
  }, [origin, destination, path, editable, pickName]);

  const center = useCallback(() => {
    if (!map.current) return;
    map.current.invalidateSize({ animate: false });
    if (path && path.length > 1) {
      const bounds = L.latLngBounds(path.map(([lon, lat]): L.LatLngTuple => [lat, lon]));
      map.current.fitBounds(bounds, { paddingTopLeft: [36, 64], paddingBottomRight: [36, 36], maxZoom: 18 });
      return;
    }
    const target = destination ?? origin ?? start ?? { lat: -26.8304, lon: -65.2038 };
    map.current.setView([target.lat, target.lon], destination ? 18 : 14);
  }, [origin, destination, path, start]);

  // La vista se acomoda al abrir y cuando cambia la ruta, no cada vez que se mueve el marcador.
  const viewKey = editable ? 'pick' : JSON.stringify([origin, destination, path?.length]);
  useEffect(() => {
    center();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewKey]);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    // En el celular, un dedo sobre la hoja de ruta sigue desplazando la página; con dos se mueve el mapa.
    const touch = window.matchMedia('(pointer: coarse)').matches;
    if (expanded || editable || !touch) instance.dragging.enable();
    else instance.dragging.disable();
    if (!expanded) {
      instance.scrollWheelZoom.disable();
      return;
    }
    instance.scrollWheelZoom.enable();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [expanded, editable]);

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 isolate z-[70] bg-slate-900'
          : 'relative isolate h-80 w-full overflow-hidden rounded-[10px] sm:h-96'
      }
    >
      <div ref={container} role="application" aria-label={label} className="h-full w-full" />
      <div className="pointer-events-none absolute inset-x-2 top-2 z-[1000] flex flex-wrap justify-end gap-1.5 sm:gap-2">
        <button type="button" onClick={() => setBase(base === 'satellite' ? 'streets' : 'satellite')} className={mapButton}>
          {base === 'satellite' ? 'Mapa' : 'Satélite'}
        </button>
        <button type="button" onClick={center} className={mapButton}>Centrar</button>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className={mapButton}>
          {expanded ? (editable ? 'Listo' : 'Cerrar') : 'Ampliar'}
        </button>
      </div>
      {failed && (
        <p role="status" className="absolute inset-x-2 top-16 z-[1000] rounded-lg bg-white px-3 py-2 text-center text-sm text-slate-900 shadow-md">
          No se pudieron cargar las imágenes. Revisá tu conexión{base === 'satellite' ? ' o tocá “Mapa”' : ''}.
        </p>
      )}
    </div>
  );
}
