import { randomUUID } from 'node:crypto';
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { computeAccounting } from '../src/features/admin/lib/accounting';
import { isIsoDate, parseNewMovement } from '../src/features/admin/lib/validation';
import type { Movement, OrderStatus } from '../src/features/admin/types';
import { clientIp, createLimiter, type Auth } from './auth';
import { PRODUCT_IDS } from './catalog';
import type { Store } from './db';
import { HttpError } from './errors';
import { changeOrderStatus, createOrder, ORDER_STATUSES, parseOrderInput } from './orders';

/** Permite handlers async: cualquier error pasa al manejador de errores de Express. */
const wrap =
  (handler: (req: Request, res: Response) => Promise<void> | void): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .catch(next);
  };

export function createRouter(store: Store, auth: Auth): Router {
  const router = Router();
  const orderLimiter = createLimiter(15, 60 * 60_000);

  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  // ---- Público: la tienda envía el pedido acá ----
  router.post(
    '/orders',
    wrap(async (req, res) => {
      const ip = clientIp(req);
      if (orderLimiter.tooMany(ip)) throw new HttpError(429, 'Demasiados pedidos. Probá de nuevo más tarde.');
      const input = parseOrderInput(req.body);
      orderLimiter.record(ip);
      const order = await store.update((data) => createOrder(data, input));
      res.status(201).json({ number: order.number });
    }),
  );

  // ---- Sesión ----
  router.post('/auth/login', wrap((req, res) => auth.login(req, res)));
  router.post('/auth/logout', (req, res) => auth.logout(req, res));
  router.get('/auth/me', (req, res) => {
    res.json({ authenticated: auth.isAuthenticated(req) });
  });

  // ---- Solo administrador ----
  const admin = Router();
  admin.use(auth.requireAdmin);

  admin.get('/data', (_req, res) => {
    res.json(store.get());
  });

  admin.post(
    '/movements',
    wrap(async (req, res) => {
      const parsed = parseNewMovement(req.body, PRODUCT_IDS);
      if (!parsed) throw new HttpError(400, 'Movimiento inválido. Revisá los campos.');

      await store.update((data) => {
        if (parsed.type === 'sale' || parsed.type === 'loss') {
          const stock = computeAccounting(data).positions.get(parsed.productId)?.stock ?? 0;
          if (parsed.quantity > stock) throw new HttpError(409, `Stock insuficiente: hay ${stock} unidades.`);
        }
        data.movements.push({ ...parsed, id: randomUUID(), createdAt: Date.now() } as Movement);
      });
      res.status(201).json(store.get());
    }),
  );

  admin.delete(
    '/movements/:id',
    wrap(async (req, res) => {
      const id = String(req.params.id);
      await store.update((data) => {
        const movement = data.movements.find((candidate) => candidate.id === id);
        if (!movement) throw new HttpError(404, 'Movimiento no encontrado.');
        if (movement.type === 'sale' && movement.orderId) {
          throw new HttpError(409, 'Esta venta viene de un pedido. Cambiá el estado del pedido para anularla.');
        }
        data.movements = data.movements.filter((candidate) => candidate.id !== id);
      });
      res.json(store.get());
    }),
  );

  admin.patch(
    '/settings',
    wrap(async (req, res) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      await store.update((data) => {
        if (body.initialInvestment !== undefined) {
          const amount = body.initialInvestment;
          if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 || amount > 10_000_000_000) {
            throw new HttpError(400, 'Monto de inversión inválido.');
          }
          data.settings.initialInvestment = amount;
        }
        if (body.investmentDate !== undefined) {
          if (!isIsoDate(body.investmentDate)) throw new HttpError(400, 'Fecha de inversión inválida.');
          data.settings.investmentDate = body.investmentDate;
        }
        if (body.minStock !== undefined) {
          if (typeof body.minStock !== 'object' || body.minStock === null) {
            throw new HttpError(400, 'Stock mínimo inválido.');
          }
          for (const [productId, value] of Object.entries(body.minStock)) {
            if (!PRODUCT_IDS.has(productId) || typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
              throw new HttpError(400, 'Stock mínimo inválido.');
            }
            data.settings.minStock[productId] = value;
          }
        }
      });
      res.json(store.get());
    }),
  );

  admin.post(
    '/orders/:id/status',
    wrap(async (req, res) => {
      const id = String(req.params.id);
      const body = (req.body ?? {}) as { status?: unknown; date?: unknown };
      const status = body.status as OrderStatus;
      if (!ORDER_STATUSES.includes(status)) throw new HttpError(400, 'Estado inválido.');
      const date = typeof body.date === 'string' ? body.date : undefined;
      await store.update((data) => changeOrderStatus(data, id, status, date));
      res.json(store.get());
    }),
  );

  router.use('/admin', admin);
  return router;
}
