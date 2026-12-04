import { randomUUID } from 'node:crypto';
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { computeAccounting } from '../src/features/admin/lib/accounting.js';
import { isIsoDate, parseNewMovement } from '../src/features/admin/lib/validation.js';
import type { Movement, OrderStatus } from '../src/features/admin/types';
import { clientIp, createLimiter, type Auth } from './auth.js';
import { parseCategoryDraft, parseProductDraft } from './catalog.js';
import type { CatalogRepository } from './catalog';
import type { DataStore } from './db';
import { HttpError } from './errors.js';
import { changeOrderStatus, createOrder, ORDER_STATUSES, parseOrderInput } from './orders.js';

/** Permite handlers async: cualquier error pasa al manejador de errores de Express. */
const wrap =
  (handler: (req: Request, res: Response) => Promise<void> | void): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .catch(next);
  };

export function createRouter(store: DataStore, catalog: CatalogRepository, auth: Auth): Router {
  const router = Router();
  const orderLimiter = createLimiter(15, 60 * 60_000);
  const adminData = () => ({ ...store.get(), ...catalog.get() });

  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  router.get('/products', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const data = catalog.get();
    res.json({ categories: data.categories, products: data.products.filter((product) => product.active) });
  });

  // ---- Público: la tienda envía el pedido acá ----
  router.post(
    '/orders',
    wrap(async (req, res) => {
      const ip = clientIp(req);
      if (orderLimiter.tooMany(ip)) throw new HttpError(429, 'Demasiados pedidos. Probá de nuevo más tarde.');
      const input = parseOrderInput(req.body, catalog.get().products);
      orderLimiter.record(ip);
      const order = await store.update((data) => createOrder(data, input, catalog.get().products));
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
    res.json(adminData());
  });

  admin.post(
    '/categories',
    wrap(async (req, res) => {
      const draft = parseCategoryDraft(req.body, catalog.get().categories);
      await catalog.createCategory(draft);
      res.status(201).json(adminData());
    }),
  );

  admin.put(
    '/categories/:id',
    wrap(async (req, res) => {
      const id = String(req.params.id);
      const categories = catalog.get().categories;
      const draft = parseCategoryDraft(req.body, categories, id);
      await catalog.editCategory(id, draft);
      res.json(adminData());
    }),
  );

  admin.delete(
    '/categories/:id',
    wrap(async (req, res) => {
      await catalog.deleteCategory(String(req.params.id));
      res.json(adminData());
    }),
  );

  admin.post(
    '/products',
    wrap(async (req, res) => {
      const current = catalog.get();
      const draft = parseProductDraft(req.body, current.products, current.categories);
      await catalog.createProduct(draft);
      res.status(201).json(adminData());
    }),
  );

  admin.put(
    '/products/:id',
    wrap(async (req, res) => {
      const id = String(req.params.id);
      const current = catalog.get();
      const draft = parseProductDraft(req.body, current.products, current.categories, id);
      await catalog.editProduct(id, draft);
      res.json(adminData());
    }),
  );

  admin.post(
    '/movements',
    wrap(async (req, res) => {
      const productIds = new Set(catalog.get().products.map((product) => product.id));
      const parsed = parseNewMovement(req.body, productIds);
      if (!parsed) throw new HttpError(400, 'Movimiento inválido. Revisá los campos.');

      await store.update((data) => {
        if (parsed.type === 'sale' || parsed.type === 'loss') {
          const stock = computeAccounting(data).positions.get(parsed.productId)?.stock ?? 0;
          if (parsed.quantity > stock) throw new HttpError(409, `Stock insuficiente: hay ${stock} unidades.`);
        }
        data.movements.push({ ...parsed, id: randomUUID(), createdAt: Date.now() } as Movement);
      });
      res.status(201).json(adminData());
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
      res.json(adminData());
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
          const productIds = new Set(catalog.get().products.map((product) => product.id));
          for (const [productId, value] of Object.entries(body.minStock)) {
            if (!productIds.has(productId) || typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
              throw new HttpError(400, 'Stock mínimo inválido.');
            }
            data.settings.minStock[productId] = value;
          }
        }
      });
      res.json(adminData());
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
      await store.update((data) => changeOrderStatus(data, id, status, date, catalog.get().products));
      res.json(adminData());
    }),
  );

  router.use('/admin', admin);
  return router;
}
