import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { GeoPoint } from '@/lib/shipping';

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const ATTRIBUTION = 'Imágenes © Esri, Maxar, Earthstar Geographics';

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
}

const pin = (color: string, size: number) =>
  L.divIcon({
    className: '',
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.6)"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size * 1.2],
  });

/** Mapa satelital con los nombres de las calles encima. */
export default function SatelliteMap({ origin, destination, path, onPick, label }: SatelliteMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<L.LayerGroup | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const editable = !!onPick;

  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, { scrollWheelZoom: false, maxZoom: 19 });
    instance.attributionControl.setPrefix(false);
    L.tileLayer(`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(instance);
    for (const reference of ['World_Transportation', 'World_Boundaries_and_Places']) {
      L.tileLayer(`${ESRI}/Reference/${reference}/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19 }).addTo(instance);
    }
    instance.on('click', (event) => pick.current?.({ lat: event.latlng.lat, lon: event.latlng.lng }));
    layers.current = L.layerGroup().addTo(instance);
    map.current = instance;
    return () => {
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layers.current;
    if (!group || !map.current) return;
    group.clearLayers();
    if (path && path.length > 1) {
      const line = path.map(([lon, lat]): L.LatLngTuple => [lat, lon]);
      L.polyline(line, { color: '#fff', weight: 8, opacity: 0.9 }).addTo(group);
      L.polyline(line, { color: '#0ea5e9', weight: 5 }).addTo(group);
    }
    if (origin) L.marker([origin.lat, origin.lon], { icon: pin('#0f766e', 22), title: 'Local', alt: 'Local' }).addTo(group);
    if (destination) {
      const marker = L.marker([destination.lat, destination.lon], {
        icon: pin('#dc2626', 26),
        draggable: editable,
        title: 'Entrega',
        alt: 'Entrega',
      }).addTo(group);
      marker.on('dragend', () => {
        const { lat, lng } = marker.getLatLng();
        pick.current?.({ lat, lon: lng });
      });
    }
  }, [origin, destination, path, editable]);

  // La vista se acomoda al abrir y cuando cambia la ruta, no cada vez que se mueve el marcador.
  const viewKey = editable ? 'pick' : JSON.stringify([origin, destination, path?.length]);
  useEffect(() => {
    if (!map.current) return;
    if (path && path.length > 1) {
      map.current.fitBounds(L.latLngBounds(path.map(([lon, lat]): L.LatLngTuple => [lat, lon])), { padding: [28, 28] });
      return;
    }
    const center = destination ?? origin ?? { lat: -26.8304, lon: -65.2038 };
    map.current.setView([center.lat, center.lon], destination ? 18 : 14);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewKey]);

  return <div ref={container} role="application" aria-label={label} className="isolate h-72 w-full overflow-hidden rounded-[10px] sm:h-80" />;
}
