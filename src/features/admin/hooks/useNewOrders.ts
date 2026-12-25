import { useCallback, useEffect, useRef, useState } from 'react';
import type { Order } from '../types';

/** Detecta los pedidos que llegaron con el panel abierto y los avisa también en el título de la pestaña. */
export function useNewOrders(orders: Order[] | undefined) {
  const known = useRef<Set<string> | null>(null);
  const [arrived, setArrived] = useState<string[]>([]);

  useEffect(() => {
    if (!orders) return;
    const previous = known.current;
    known.current = new Set(orders.map((order) => order.id));
    if (!previous) return;
    const fresh = orders.filter((order) => order.status === 'pending' && !previous.has(order.id)).map((order) => order.id);
    if (fresh.length > 0) setArrived((current) => [...current, ...fresh]);
  }, [orders]);

  const newOrders = (orders ?? []).filter((order) => order.status === 'pending' && arrived.includes(order.id));
  const count = newOrders.length;

  useEffect(() => {
    if (count === 0) return;
    const title = document.title;
    document.title = `(${count}) ${count === 1 ? 'Pedido nuevo' : 'Pedidos nuevos'} · ${title}`;
    return () => {
      document.title = title;
    };
  }, [count]);

  const dismiss = useCallback(() => setArrived([]), []);
  return { newOrders, dismiss };
}
