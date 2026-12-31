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
import { changeOrderStatus, createOrder, ORDER_STATUSES, parseOrderInput, productsTotal, updateOrderDetails } from './orders.js';
import { newMediaName, type MediaStorage } from './media.js';
import { notifyNewOrder } from './notify.js';
import { shippingFee, type DeliveryInfo } from '../src/lib/shipping.js';
import { contactFor, isProvince } from '../src/lib/provinces.js';
import { configuredOrigin, pointKey, quoteKey, quotePoint, quoteShipping, readPoint, routeKey, type QuoteResult } from './shipping.js';
import { parseShippingSettings, parseStoreProfile } from './settings.js';
import { parseAdminBackup } from './backup.js';
import { parseTipDraft } from './tips.js';

/** Permite handlers async: cualquier error pasa al manejador de errores de Express. */
const wrap =
  (handler: (req: Request, res: Response) => Promise<void> | void): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .catch(next);
  };

type QuotedDelivery = Omit<DeliveryInfo, 'method' | 'fee'>;

/** Lo que se guarda en el pedido a partir de un cálculo de envío. */
function quotedDelivery(quote: QuoteResult): QuotedDelivery | null {
  if (quote.status !== 'ok') return null;
  return {
    km: quote.km,
    resolvedAddress: quote.label.slice(0, 300),
    routeUrl: quote.route.routeUrl,
    point: quote.point,
    ...(quote.pinned ? { pinned: true } : {}),
    ...(quote.approximate ? { approximate: true } : {}),
  };
}

/** Catálogo y datos de la tienda: la red de Vercel los guarda 30 s para no leer el almacenamiento en cada visita. */
const PUBLIC_CACHE = 'public, max-age=0, s-maxage=30';

export function createRouter(store: DataStore, catalog: CatalogRepository, auth: Auth, media: MediaStorage): Router {
  const router = Router();
  const orderLimiter = createLimiter(15, 60 * 60_000);
  const quoteLimiter = createLimiter(30, 60 * 60_000);
  /** Firma el resultado: al enviar el pedido el servidor lo reutiliza sin volver a consultar el mapa. */
  const signQuote = (quote: QuoteResult, key: string) => {
    const delivery = quotedDelivery(quote);
    return delivery ? { ...quote, token: auth.signData({ k: key, d: delivery }, 60 * 60_000) } : quote;
  };
  /** Local propio de la provincia del cliente; undefined si lo atiende el principal. */
  const localFor = (province: string | undefined) => {
    const local = contactFor(store.get().settings.store.provinceContacts, province)?.local;
    return local?.point ? { address: local.address, point: local.point } : undefined;
  };
  const adminData = () => ({ ...store.get(), ...catalog.get() });

  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  router.get('/products', (_req, res) => {
    res.setHeader('Cache-Control', PUBLIC_CACHE);
    const data = catalog.get();
    res.json({
      categories: data.categories,
      products: data.products.filter((product) => product.active),
      tips: data.tips.filter((tip) => tip.active),
    });
  });
  // En Vercel la atiende api/media/[name].ts, sin leer catálogo ni pedidos.
  router.get('/media/:name', wrap((req, res) => media.serve(res, req.params.name)));
  router.get('/store-settings', (_req, res) => {
    res.setHeader('Cache-Control', PUBLIC_CACHE);
    const data = store.get();
    // Lo usan las tiendas abiertas desde antes de publicar todo el stock; las nuevas miran stockLeft.
    const positions = [...computeAccounting(data).positions];
    const outOfStock = positions
      .filter(([, position]) => position.stock <= 0)
      .map(([productId]) => productId);
    // Unidades disponibles. Un producto que no figura acá no tiene stock y no se puede pedir.
    const stockLeft = Object.fromEntries(
      positions.filter(([, { stock }]) => stock > 0).map(([productId, { stock }]) => [productId, stock]),
    );
    res.json({ store: data.settings.store, shipping: data.settings.shipping, origin: configuredOrigin(), outOfStock, stockLeft });
  });

  router.post(
    '/shipping/quote',
    wrap(async (req, res) => {
      const ip = clientIp(req);
      if (quoteLimiter.tooMany(ip)) throw new HttpError(429, 'Demasiados cálculos. Probá de nuevo más tarde.');
      const { address, city, province: rawProvince, point: rawPoint, origin } = (req.body ?? {}) as Record<string, unknown>;
      // El local lo indica la tienda para no leer el almacenamiento en cada cálculo. No hay riesgo: la firma
      // incluye el origen y al registrar el pedido se compara con el local guardado.
      const from = readPoint(origin) ?? undefined;
      if (rawPoint !== undefined) {
        const point = readPoint(rawPoint);
        if (!point) throw new HttpError(400, 'La ubicación marcada no es válida.');
        quoteLimiter.record(ip);
        res.json(signQuote(await quotePoint(point, from), routeKey(pointKey(point), from)));
        return;
      }
      if (typeof address !== 'string' || (city !== undefined && typeof city !== 'string') || !address.trim()) {
        throw new HttpError(400, 'Completá la dirección.');
      }
      const cityText = typeof city === 'string' ? city.trim() : '';
      if (address.length > 200 || cityText.length > 100) throw new HttpError(400, 'Dirección demasiado larga.');
      const province = isProvince(rawProvince) ? rawProvince : '';
      quoteLimiter.record(ip);
      const quote = await quoteShipping(address.trim(), cityText, province, from);
      res.json(signQuote(quote, routeKey(quoteKey(address.trim(), cityText, province), from)));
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
      const local = localFor(input.customer.province);
      const from = local?.point;
      if (input.method === 'shipping') {
        const shippingSettings = store.get().settings.shipping;
        const { point, customer } = input;
        const signed = auth.readSignedData(input.quoteToken);
        const key = routeKey(point ? pointKey(point) : quoteKey(customer.address, customer.city, customer.province), from);
        // Un cálculo firmado por este servidor y todavía vigente no hace falta repetirlo.
        const quoted =
          signed && signed.k === key
            ? (signed.d as QuotedDelivery)
            : quotedDelivery(await (point ? quotePoint(point, from) : quoteShipping(customer.address, customer.city, customer.province, from)));
        const fee = shippingFee(quoted?.km ?? null, shippingSettings, productsTotal(input.items, catalog.get().products));
        input.delivery = quoted
          ? { method: 'shipping', ...quoted, fee }
          : { method: 'shipping', km: null, fee, ...(point ? { point, pinned: true } : {}) };
      } else {
        input.delivery = { method: 'pickup', km: null, fee: 0 };
      }
      if (local) input.delivery.originAddress = local.address;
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

  /** Consulta periódica del panel: solo pedidos, movimientos y configuración (sin releer el catálogo). */
  admin.get('/live', (_req, res) => {
    res.json(store.get());
  });

  // ---- Fotos y videos: primero se pide un nombre y después se sube el archivo ----
  admin.post(
    '/media',
    wrap((req, res) => {
      const { type, size } = (req.body ?? {}) as Record<string, unknown>;
      res.status(201).json({ name: newMediaName(type, size), mode: media.mode });
    }),
  );
  admin.post('/media-sign', wrap(async (req, res) => void res.json(await media.sign(req))));
  admin.put(
    '/media-file',
    wrap(async (req, res) => {
      await media.save(req, req.query.name);
      res.status(201).json({ ok: true });
    }),
  );

  admin.post(
    '/backup/restore',
    wrap(async (req, res) => {
      const backup = parseAdminBackup(req.body);
      const previousCatalog = catalog.get();
      // Los respaldos viejos no incluyen tips: se conservan los actuales.
      if ((req.body as { tips?: unknown }).tips === undefined) backup.catalog.tips = previousCatalog.tips;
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
    '/tips',
    wrap(async (req, res) => {
      await catalog.createTip(parseTipDraft(req.body));
      res.status(201).json(adminData());
    }),
  );

  admin.put(
    '/tips/:id',
    wrap(async (req, res) => {
      await catalog.editTip(String(req.params.id), parseTipDraft(req.body));
      res.json(adminData());
    }),
  );

  admin.delete(
    '/tips/:id',
    wrap(async (req, res) => {
      await catalog.deleteTip(String(req.params.id));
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

  /** Compra con varios productos: entra completa o no entra nada. */
  admin.post(
    '/purchases',
    wrap(async (req, res) => {
      const { date, note, items } = (req.body ?? {}) as Record<string, unknown>;
      if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
        throw new HttpError(400, 'La compra debe tener entre 1 y 100 productos.');
      }
      const productIds = new Set(catalog.get().products.map((product) => product.id));
      const purchases = items.map((item, index) => {
        const fields = typeof item === 'object' && item !== null ? item : {};
        const parsed = parseNewMovement({ ...fields, date, note, type: 'purchase' }, productIds);
        if (!parsed) throw new HttpError(400, `Revisá la fecha y los datos del producto ${index + 1}.`);
        return parsed;
      });
      await store.update((data) => {
        const createdAt = Date.now();
        for (const purchase of purchases) data.movements.push({ ...purchase, id: randomUUID(), createdAt } as Movement);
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

  /** Hoja de ruta de un pedido: se calcula al abrirla y no modifica el pedido. */
  admin.get(
    '/orders/:id/route',
    wrap(async (req, res) => {
      const order = store.get().orders.find((candidate) => candidate.id === String(req.params.id));
      if (!order) throw new HttpError(404, 'Pedido no encontrado.');
      if (order.delivery?.method === 'pickup') throw new HttpError(400, 'Este pedido se retira en el local.');
      const { delivery, customer } = order;
      const from = localFor(customer.province)?.point;
      res.json(await (delivery?.point ? quotePoint(delivery.point, from) : quoteShipping(customer.address, customer.city, customer.province, from)));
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

  admin.post(
    '/orders/:id/details',
    wrap(async (req, res) => {
      await store.update((data) => updateOrderDetails(data, String(req.params.id), req.body));
      res.json(adminData());
    }),
  );

  router.use('/admin', admin);
  return router;
}
