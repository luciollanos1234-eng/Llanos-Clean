import { randomUUID } from 'node:crypto';
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { computeAccounting } from '../src/features/admin/lib/accounting.js';
import { isIsoDate, parseNewMovement } from '../src/features/admin/lib/validation.js';
import type { Movement, Order, OrderStatus } from '../src/features/admin/types';
import { clientIp, createLimiter, type Auth } from './auth.js';
import { parseCategoryDraft, parseProductDraft } from './catalog.js';
import type { CatalogRepository } from './catalog';
import type { DataStore } from './db';
import { HttpError } from './errors.js';
import { changeOrderStatus, createOrder, ORDER_STATUSES, parseOrderInput } from './orders.js';
import { notifyNewOrder } from './notify.js';
import { shippingFee, type DeliveryInfo } from '../src/lib/shipping.js';
import { quoteKey, quoteShipping } from './shipping.js';
import { parseShippingSettings, parseStoreProfile } from './settings.js';
import { parseAdminBackup } from './backup.js';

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
  const quoteLimiter = createLimiter(30, 60 * 60_000);
  const adminData = () => ({ ...store.get(), ...catalog.get() });

  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  router.get('/products', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const data = catalog.get();
    res.json({ categories: data.categories, products: data.products.filter((product) => product.active) });
  });
  router.get('/store-settings', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const settings = store.get().settings;
    res.json({ store: settings.store, shipping: settings.shipping });
  });

  router.post(
    '/shipping/quote',
    wrap(async (req, res) => {
      const ip = clientIp(req);
      if (quoteLimiter.tooMany(ip)) throw new HttpError(429, 'Demasiados cálculos. Probá de nuevo más tarde.');
      const { address, city } = (req.body ?? {}) as Record<string, unknown>;
      if (typeof address !== 'string' || (city !== undefined && typeof city !== 'string') || !address.trim()) {
        throw new HttpError(400, 'Completá la dirección.');
      }
      const cityText = typeof city === 'string' ? city.trim() : '';
      if (address.length > 200 || cityText.length > 100) throw new HttpError(400, 'Dirección demasiado larga.');
      quoteLimiter.record(ip);
      const quote = await quoteShipping(address.trim(), cityText);
      if (quote.status !== 'ok') {
        res.json(quote);
        return;
      }
      // Firma el resultado: al enviar el pedido el servidor lo reutiliza sin volver a consultar el mapa.
      const token = auth.signData(
        { k: quoteKey(address.trim(), cityText), km: quote.km, label: quote.label, url: quote.route.routeUrl },
        60 * 60_000,
      );
      res.json({ ...quote, token });
    }),
  );

  // ---- Público: la tienda envía el pedido acá ----
  router.post(
    '/orders',
    wrap(async (req, res) => {
      const ip = clientIp(req);
      if (orderLimiter.tooMany(ip)) throw new HttpError(429, 'Demasiados pedidos. Probá de nuevo más tarde.');
      const input = parseOrderInput(req.body, catalog.get().products);
      orderLimiter.record(ip);
      if (input.method === 'shipping') {
        const shippingSettings = store.get().settings.shipping;
        const signed = auth.readSignedData(input.quoteToken);
        if (signed && signed.k === quoteKey(input.customer.address, input.customer.city) && typeof signed.km === 'number') {
          // Cálculo del checkout firmado por este servidor y todavía vigente: no hace falta repetirlo.
          input.delivery = {
            method: 'shipping',
            km: signed.km,
            fee: shippingFee(signed.km, shippingSettings),
            ...(typeof signed.label === 'string' ? { resolvedAddress: signed.label } : {}),
            ...(typeof signed.url === 'string' ? { routeUrl: signed.url } : {}),
          };
        } else {
          const quote = await quoteShipping(input.customer.address, input.customer.city);
          const km = quote.status === 'ok' ? quote.km : null;
          const delivery: DeliveryInfo = {
            method: 'shipping',
            km,
            fee: shippingFee(km, shippingSettings),
            ...(quote.status === 'ok' ? { resolvedAddress: quote.label, routeUrl: quote.route.routeUrl } : {}),
          };
          input.delivery = delivery;
        }
      } else {
        input.delivery = { method: 'pickup', km: null, fee: 0 };
      }
      // Si otro pedido o un cambio del panel se guardó al mismo tiempo, se reintenta con los datos frescos.
      let order: Order | undefined;
      for (let attempt = 0; !order; attempt += 1) {
        try {
          order = await store.update((data) => createOrder(data, input, catalog.get().products));
        } catch (error) {
          if (!(error instanceof HttpError && error.status === 409) || attempt >= 2) throw error;
          await store.refresh();
        }
      }
      // En Vercel la función se congela al responder, por eso se espera el aviso (máx. 4 s, nunca falla).
      await notifyNewOrder(order);
      res.status(201).json({ number: order.number, delivery: order.delivery });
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
    '/backup/restore',
    wrap(async (req, res) => {
      const backup = parseAdminBackup(req.body);
      const previousCatalog = catalog.get();
      await catalog.replace(backup.catalog);
      try {
        await store.update((data) => Object.assign(data, backup.data));
      } catch (error) {
        try {
          await catalog.replace(previousCatalog);
        } catch (rollbackError) {
          console.error('Falló la reversión del catálogo tras una restauración incompleta.', rollbackError);
          throw new Error('La restauración quedó incompleta; revisá el catálogo y los datos del panel.');
        }
        throw error;
      }
      res.json(adminData());
    }),
  );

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

  admin.put(
    '/movements/:id',
    wrap(async (req, res) => {
      const id = String(req.params.id);
      const productIds = new Set(catalog.get().products.map((product) => product.id));
      const parsed = parseNewMovement(req.body, productIds);
      if (!parsed) throw new HttpError(400, 'Movimiento inválido. Revisá los campos.');

      await store.update((data) => {
        const existing = data.movements.find((movement) => movement.id === id);
        if (!existing) throw new HttpError(404, 'Movimiento no encontrado.');
        if (existing.type === 'sale' && existing.orderId) {
          throw new HttpError(409, 'Esta venta viene de un pedido y no se puede editar desde Movimientos.');
        }
        if (parsed.type === 'sale' || parsed.type === 'loss') {
          const withoutCurrent = { ...data, movements: data.movements.filter((movement) => movement.id !== id) };
          const stock = computeAccounting(withoutCurrent).positions.get(parsed.productId)?.stock ?? 0;
          if (parsed.quantity > stock) throw new HttpError(409, `Stock insuficiente: hay ${stock} unidades.`);
        }
        data.movements = data.movements.map((movement) =>
          movement.id === id ? { ...parsed, id, createdAt: movement.createdAt } as Movement : movement,
        );
      });
      res.json(adminData());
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
        if (body.store !== undefined) data.settings.store = parseStoreProfile(body.store, data.settings.store);
        if (body.shipping !== undefined) data.settings.shipping = parseShippingSettings(body.shipping, data.settings.shipping);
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
