import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import type { ServerData } from '../src/features/admin/types';
import type { ProductCatalog } from '../src/types';
import { createApp } from '../server/app.js';
import { CatalogStore } from '../server/catalog.js';
import { emptyServerData, Store } from '../server/db.js';
import { HttpError } from '../server/errors.js';
import { hashAdminPassword } from '../server/password.js';
import { parseRoute } from '../server/shipping.js';

const ROUTE = {
  features: [
    {
      geometry: { coordinates: [[-65.2, -26.8], [-65.21, -26.81], [-65.22, -26.83]] },
      properties: {
        summary: { distance: 4210, duration: 540 },
        segments: [{ steps: [{ instruction: 'Dirígete al norte', distance: 1200 }, { instruction: 'Llegada', distance: 0 }] }],
      },
    },
  ],
};

const passwordHash = hashAdminPassword('test-password-123');

/** Levanta la API en memoria y reemplaza OpenRouteService por respuestas fijas. */
async function startApi(t: TestContext, { conflicts = 0, layer = 'address', mapFailures = 0, mapStatus = 503 } = {}) {
  let saved: ServerData = emptyServerData();
  let pendingConflicts = conflicts;
  const catalogData: ProductCatalog = {
    categories: [{ id: 'cat', label: 'Prueba', color: 'teal' }],
    products: [
      { id: 'p1', category: 'cat', name: 'Lavandina', model: 'L1', code: 'L1', size: '1 L', active: true, price: 2500, discount: 0, description: '' },
    ],
  } as ProductCatalog;
  let savedCatalog = catalogData;
  const store = Store.fromRemote(
    structuredClone(saved),
    async (data) => {
      if (pendingConflicts > 0) {
        pendingConflicts -= 1;
        // Simula que otra sesión guardó un pedido en el medio.
        saved = { ...structuredClone(saved), nextOrderNumber: saved.nextOrderNumber + 1 };
        throw new HttpError(409, 'Los datos cambiaron en otra sesión.');
      }
      saved = structuredClone(data);
    },
    async () => structuredClone(saved),
  );
  const catalog = CatalogStore.fromRemote(
    structuredClone(catalogData),
    async (data) => {
      savedCatalog = structuredClone(data);
    },
    async () => structuredClone(savedCatalog),
  );
  const app = createApp(
    {
      port: 0,
      adminUser: 'test-admin',
      adminPasswordHash: await passwordHash,
      sessionSecret: 'test-session-secret-with-more-than-32-characters',
      sessionHours: 1,
      dataFile: '',
      productsFile: '',
      distDir: '',
      trustProxy: false,
    },
    store,
    catalog,
    false,
  );
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;

  const realFetch = globalThis.fetch;
  let failuresLeft = mapFailures;
  const mapCalls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (!url.startsWith('https://')) return realFetch(input, init);
    mapCalls.push({ url, init });
    assert.ok(url.startsWith('https://api.heigit.org/'), `Llamada externa inesperada: ${url}`);
    if (failuresLeft > 0) {
      failuresLeft -= 1;
      return new Response('', { status: mapStatus });
    }
    return url.includes('/pelias/v1/search')
      ? Response.json({ features: [{ geometry: { coordinates: [-65.22, -26.83] }, properties: { label: 'San Martín 500, Tucumán', layer } }] })
      : Response.json(ROUTE);
  }) as typeof fetch;
  const previousEnv = { ...process.env };
  Object.assign(process.env, { ORS_API_KEY: 'clave-de-prueba', SHIPPING_ORIGIN_LAT: '-26.8', SHIPPING_ORIGIN_LNG: '-65.2' });
  delete process.env.RESEND_API_KEY;
  t.after(() => {
    globalThis.fetch = realFetch;
    process.env = previousEnv;
  });

  const send = (method: string, path: string, body?: unknown, cookie?: string) =>
    realFetch(`${base}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const login = async () => {
    const response = await send('POST', '/api/auth/login', { user: 'test-admin', password: 'test-password-123' });
    assert.equal(response.status, 200);
    return response.headers.get('set-cookie')!.split(';')[0];
  };
  return { send, login, mapCalls, saved: () => saved };
}

const orderBody = (address: string, quoteToken?: string) => ({
  customer: { name: 'Ana Pérez', address, city: '', notes: '' },
  delivery: { method: 'shipping', quoteToken },
  items: [{ productId: 'p1', quantity: 2 }],
});

test('reads distance, time, steps and path from the map response', () => {
  assert.deepEqual(parseRoute(ROUTE), {
    km: 4.2,
    minutes: 9,
    steps: [{ instruction: 'Dirígete al norte', meters: 1200 }, { instruction: 'Llegada', meters: 0 }],
    path: [[-65.2, -26.8], [-65.21, -26.81], [-65.22, -26.83]],
  });
  assert.equal(parseRoute({}), null);
});

test('quotes a route in Spanish and reuses the signed quote for the order', async (t) => {
  const api = await startApi(t);
  const quote = (await (await api.send('POST', '/api/shipping/quote', { address: 'San Martín 500' })).json()) as {
    status: string; km: number; token: string; route: { routeUrl: string };
  };
  assert.equal(quote.status, 'ok');
  assert.equal(quote.km, 4.2);
  const directions = api.mapCalls.find((call) => call.url.includes('/directions/'));
  assert.equal(JSON.parse(String(directions?.init?.body)).language, 'es');

  const callsBefore = api.mapCalls.length;
  const response = await api.send('POST', '/api/orders', orderBody('San Martín 500', quote.token));
  assert.equal(response.status, 201);
  assert.equal(api.mapCalls.length, callsBefore);
  const order = api.saved().orders[0];
  assert.equal(order.total, 5000);
  assert.equal(order.delivery?.fee, 4200);
  assert.equal(order.delivery?.routeUrl, quote.route.routeUrl);
});

test('does not charge for an address the map can only place in a city', async (t) => {
  const api = await startApi(t, { layer: 'locality' });
  const quote = await (await api.send('POST', '/api/shipping/quote', { address: 'Inventada 99999' })).json();
  assert.deepEqual(quote, { status: 'not_found' });
  await api.send('POST', '/api/orders', orderBody('Inventada 99999'));
  assert.equal(api.saved().orders[0].delivery?.fee, null);
});

test('retries the map once after a server failure', async (t) => {
  const api = await startApi(t, { mapFailures: 1 });
  const quote = (await (await api.send('POST', '/api/shipping/quote', { address: 'Reintento 100' })).json()) as { status: string };
  assert.equal(quote.status, 'ok');
  assert.equal(api.mapCalls.length, 3);
});

test('does not retry when the map rejects the key', async (t) => {
  const api = await startApi(t, { mapFailures: 1, mapStatus: 403 });
  const quote = (await (await api.send('POST', '/api/shipping/quote', { address: 'Rechazo 100' })).json()) as { status: string };
  assert.equal(quote.status, 'unavailable');
  assert.equal(api.mapCalls.length, 1);
});

test('ignores quotes that are forged or belong to another address', async (t) => {
  const api = await startApi(t);
  const quote = (await (await api.send('POST', '/api/shipping/quote', { address: 'Lavalle 100' })).json()) as { token: string };
  const forged = `q.${Buffer.from(JSON.stringify({ k: 'mitre 900 |', km: 0, exp: Date.now() + 9e6 })).toString('base64url')}`;
  const tokens = [quote.token, `${forged}.${'a'.repeat(43)}`, `${forged}.${'ñ'.repeat(43)}`, 'basura'];
  for (const token of tokens) {
    const response = await api.send('POST', '/api/orders', orderBody('Mitre 900', token));
    assert.equal(response.status, 201);
    const body = (await response.json()) as { delivery: { km: number; fee: number } };
    assert.equal(body.delivery.km, 4.2);
    assert.equal(body.delivery.fee, 4200);
  }
  // Una firma de envío nunca sirve como sesión de administrador.
  const session = await api.send('GET', '/api/admin/data', undefined, `admin_session=${quote.token}`);
  assert.equal(session.status, 401);
});

test('retries the order when another session saved at the same time', async (t) => {
  const api = await startApi(t, { conflicts: 2 });
  const response = await api.send('POST', '/api/orders', { ...orderBody(''), delivery: { method: 'pickup' } });
  assert.equal(response.status, 201);
  assert.equal(((await response.json()) as { number: number }).number, 3);
  assert.equal(api.saved().orders.length, 1);
});

test('limits request size but still restores large backups with route links', async (t) => {
  const api = await startApi(t);
  assert.equal((await api.send('POST', '/api/orders', { x: 'a'.repeat(60_000) })).status, 413);
  await api.send('POST', '/api/orders', orderBody('Belgrano 200'));
  const cookie = await api.login();
  const backup = (await (await api.send('GET', '/api/admin/data', undefined, cookie)).json()) as ServerData;
  backup.movements = Array.from({ length: 600 }, (_, index) => ({
    id: `m${index}`, createdAt: 1, type: 'purchase', date: '2026-12-01', note: 'x'.repeat(100), productId: 'p1', quantity: 1, unitCost: 10,
  }));
  assert.ok(JSON.stringify(backup).length > 100_000);
  assert.equal((await api.send('POST', '/api/admin/backup/restore', backup, cookie)).status, 200);
  assert.equal(api.saved().movements.length, 600);

  backup.orders[0].delivery!.routeUrl = 'javascript:alert(1)';
  assert.equal((await api.send('POST', '/api/admin/backup/restore', backup, cookie)).status, 400);
});

test('completing an order sells stock without counting shipping, and cancelling reverts it', async (t) => {
  const api = await startApi(t);
  const cookie = await api.login();
  await api.send('POST', '/api/orders', orderBody('Junín 300'));
  const { id } = api.saved().orders[0];
  const setStatus = (status: string) => api.send('POST', `/api/admin/orders/${id}/status`, { status, date: '2026-12-20' }, cookie);
  assert.equal((await setStatus('completed')).status, 409);
  await api.send('POST', '/api/admin/movements', { type: 'purchase', date: '2026-12-19', note: '', productId: 'p1', quantity: 5, unitCost: 1000 }, cookie);
  assert.equal((await setStatus('completed')).status, 200);
  const sale = api.saved().movements.find((movement) => movement.type === 'sale');
  assert.ok(sale?.type === 'sale' && sale.quantity * sale.unitPrice === 5000);
  assert.equal((await setStatus('cancelled')).status, 200);
  assert.ok(!api.saved().movements.some((movement) => movement.type === 'sale'));
});
