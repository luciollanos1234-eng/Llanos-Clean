import { useState } from 'react';
import { contactFor, fullAddress } from '@/lib/provinces';
import { RouteSheetView } from '@/components/RouteSheetView';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';
import { formatMoney } from '@/lib/format';
import type { ShippingQuote } from '@/lib/ordersApi';
import { feeText } from '@/lib/shipping';
import { adminApi } from '../lib/api';
import type { Order } from '../types';
import { secondaryButton } from '../ui';

/** Hoja de ruta de un pedido con envío. Se pide al abrirla para no gastar consultas del mapa. */
export function OrderRoute({ order, itemNames }: { order: Order; itemNames: string[] }) {
  const { store } = useStoreSettings();
  const [quote, setQuote] = useState<ShippingQuote | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (quote) return;
    setBusy(true);
    setError(null);
    try {
      const result = await adminApi.getOrderRoute(order.id);
      if (result.status === 'ok') setQuote(result);
      else if (result.status === 'not_found') setError('El mapa no encuentra esta dirección. Coordiná la ubicación con el cliente.');
      else setError('No se pudo calcular la ruta ahora. Probá de nuevo en unos minutos.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo calcular la ruta.');
    } finally {
      setBusy(false);
    }
  };

  const { customer, delivery } = order;
  const address = fullAddress(customer);
  const fee = delivery?.fee ?? null;
  // El mismo local que usa el servidor para calcular esta ruta.
  const originAddress = contactFor(store.provinceContacts, customer.province)?.local?.address ?? store.address;

  return (
    <div className="flex flex-col items-start gap-3">
      <button type="button" aria-expanded={open} disabled={busy} onClick={() => void toggle()} className={secondaryButton}>
        {busy ? 'Calculando ruta…' : open ? 'Ocultar hoja de ruta' : 'Ver hoja de ruta'}
      </button>
      {open && error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      {open && quote?.route && quote.km !== undefined && (
        <div className="w-full rounded-xl border border-line">
          <RouteSheetView
            route={quote.route}
            km={quote.km}
            title={`Hoja de ruta · Pedido N° ${order.number} · ${store.name}`}
            originLabel={`${store.name} · ${originAddress}`}
            destinationLabel={quote.pinned ? `${address} (ubicación marcada por el cliente)` : address}
            printDetails={[
              ['Cliente', customer.name],
              ...(customer.notes ? [['Notas', customer.notes] as [string, string]] : []),
              ['Entrega', feeText(delivery)],
              ['Total a cobrar', fee === null ? `${formatMoney(order.total)} + envío a coordinar` : formatMoney(order.total + fee)],
            ]}
            printItems={itemNames}
          />
        </div>
      )}
    </div>
  );
}
