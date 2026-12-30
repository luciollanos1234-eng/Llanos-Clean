import { useState } from 'react';
import { buildRouteUrl, feeText, toSatelliteUrl } from '@/lib/shipping';
import { deliveryPlace, fullAddress } from '@/lib/provinces';
import { formatMoney, todayISO } from '@/lib/format';
import type { Product } from '@/types';
import type { Order, OrderStatus } from '../types';
import { cardClass, dangerButton, inputClass, primaryButton, secondaryButton } from '../ui';
import { OrderRoute } from './OrderRoute';

interface OrdersTabProps {
  orders: Order[];
  products: Product[];
  onSetStatus: (id: string, status: OrderStatus, date?: string) => Promise<string | null>;
}

type Filter = OrderStatus | 'all';

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pendiente',
  completed: 'Concretado',
  cancelled: 'Cancelado',
};

const STATUS_CLASS: Record<OrderStatus, string> = {
  pending: 'bg-[#fdeed9] text-[#6b4208] dark:bg-amber-950 dark:text-amber-200',
  completed: 'bg-brand-soft text-brand-dark',
  cancelled: 'bg-[#f5e3e0] text-danger dark:bg-red-950',
};

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'pending', label: 'Pendientes' },
  { id: 'completed', label: 'Concretados' },
  { id: 'cancelled', label: 'Cancelados' },
  { id: 'all', label: 'Todos' },
];

interface OrderCardProps {
  order: Order;
  productById: Map<string, Product>;
  onSetStatus: OrdersTabProps['onSetStatus'];
}

function OrderCard({ order, productById, onSetStatus }: OrderCardProps) {
  const [date, setDate] = useState(todayISO());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const change = async (status: OrderStatus, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setError(null);
    const failure = await onSetStatus(order.id, status, status === 'completed' ? date : undefined);
    setBusy(false);
    if (failure) setError(failure);
  };

  return (
    <article className={`${cardClass} flex flex-col gap-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="font-display text-lg font-semibold">
            Pedido N° {order.number} · {order.customer.name}
          </h3>
          <span className="text-sm text-muted">{new Date(order.createdAt).toLocaleString('es-AR')}</span>
          <span className="text-sm text-strong">
            {deliveryPlace(order.customer, order.delivery)}
          </span>
          <span className="text-sm text-muted">
            {feeText(order.delivery)}
            {order.delivery?.method === 'shipping' && order.delivery.originAddress && ` · Sale de ${order.delivery.originAddress}`}
            {order.delivery?.method === 'shipping' && order.delivery.km != null && ` · ${order.delivery.km} km`}
          </span>
          {order.delivery?.pinned && (
            <span className="text-sm font-semibold text-strong">
              Ubicación marcada por el cliente en el mapa: verificá que coincida con la dirección.
            </span>
          )}
          {order.delivery?.approximate && (
            <span className="text-sm font-semibold text-strong">
              Ubicación aproximada: el mapa encontró la calle, pero no la altura exacta.
            </span>
          )}
          {order.delivery?.method !== 'pickup' && (
            <a
              href={
                order.delivery?.routeUrl
                  ? toSatelliteUrl(order.delivery.routeUrl)
                  : buildRouteUrl('', fullAddress(order.customer))
              }
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-semibold text-brand-dark underline dark:text-teal-200"
            >
              Ver ruta en Google Maps
            </a>
          )}
          {order.customer.notes && <span className="text-sm text-muted">Notas: {order.customer.notes}</span>}
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_CLASS[order.status]}`}>
          {STATUS_LABEL[order.status]}
        </span>
      </div>

      <ul className="flex flex-col divide-y divide-line text-sm">
        {order.items.map((item) => {
          const product = productById.get(item.productId);
          return (
            <li key={item.productId} className="flex flex-wrap justify-between gap-2 py-2">
              <span>
                {item.quantity} × <strong>{item.productName ?? product?.name ?? item.productId}</strong>
                {(item.model ?? product?.model) && <span className="text-muted"> · {item.model ?? product?.model}</span>}
              </span>
              <span>
                {formatMoney(item.unitPrice)} c/u ={' '}
                <strong>{formatMoney(item.unitPrice * item.quantity)}</strong>
              </span>
            </li>
          );
        })}
      </ul>

      {order.delivery?.method !== 'pickup' && (
        <OrderRoute
          order={order}
          itemNames={order.items.map((item) => {
            const product = productById.get(item.productId);
            const model = item.model ?? product?.model;
            return `${item.quantity} × ${item.productName ?? product?.name ?? item.productId}${model ? ` · ${model}` : ''}`;
          })}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-display text-xl font-bold">
          Total productos: {formatMoney(order.total)}
          {order.delivery?.fee != null && order.delivery.fee > 0 && (
            <span className="block text-sm font-semibold text-muted">
              + envío {formatMoney(order.delivery.fee)} = {formatMoney(order.total + order.delivery.fee)} a cobrar
            </span>
          )}
        </span>

        <div className="flex flex-wrap items-end gap-3">
          {order.status === 'pending' && (
            <>
              <div className="flex flex-col gap-1">
                <label htmlFor={`date-${order.id}`} className="text-xs font-semibold">
                  Fecha de la venta
                </label>
                <input
                  id={`date-${order.id}`}
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className={`${inputClass} !w-auto`}
                />
              </div>
              <button type="button" disabled={busy} onClick={() => change('completed')} className={primaryButton}>
                Concretar venta
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => change('cancelled', '¿Cancelar este pedido?')}
                className={dangerButton}
              >
                Cancelar pedido
              </button>
            </>
          )}
          {order.status === 'completed' && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                change('pending', 'Se anula la venta: el stock vuelve y los resultados se recalculan. ¿Continuar?')
              }
              className={secondaryButton}
            >
              Anular venta (volver a pendiente)
            </button>
          )}
          {order.status === 'cancelled' && (
            <button type="button" disabled={busy} onClick={() => change('pending')} className={secondaryButton}>
              Reabrir como pendiente
            </button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </article>
  );
}

export function OrdersTab({ orders, products, onSetStatus }: OrdersTabProps) {
  const [filter, setFilter] = useState<Filter>('pending');
  const productById = new Map(products.map((product) => [product.id, product]));

  const count = (status: Filter) =>
    status === 'all' ? orders.length : orders.filter((order) => order.status === status).length;

  const visible = orders
    .filter((order) => filter === 'all' || order.status === filter)
    .sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted">
        Los pedidos llegan solos desde la tienda. Al <strong>concretar la venta</strong> se descuenta el stock y se
        actualizan las ventas, las ganancias y el retorno sobre la inversión.
      </p>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar pedidos">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
              filter === id ? 'border-brand bg-brand text-white' : 'border-field bg-white text-ink hover:bg-brand-soft dark:bg-slate-900'
            }`}
          >
            {label} ({count(id)})
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className={`${cardClass} text-sm text-muted`}>No hay pedidos en esta lista.</p>
      ) : (
        visible.map((order) => (
          <OrderCard key={order.id} order={order} productById={productById} onSetStatus={onSetStatus} />
        ))
      )}
    </div>
  );
}
