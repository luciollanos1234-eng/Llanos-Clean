import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import type { ServerData } from '../src/features/admin/types';
import type { ProductCatalog } from '../src/types';
import { createApp } from '../server/app.js';
import { CatalogStore } from '../server/catalog.js';
import { emptyServerData, Store } from '../server/db.js';
import { HttpError } from '../server/errors.js';
import { hashAdminPassword } from '../server/password.js';
import { parseAddress, pickCandidate } from '../server/geocode.js';
import { parseRoute } from '../server/shipping.js';
import { toSatelliteUrl } from '../src/lib/shipping.js';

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
async function startApi(t: TestContext, { conflicts = 0, layer = 'address', mapFailures = 0, mapStatus = 503, stock = 1000 } = {}) {
  let saved: ServerData = emptyServerData();
  // Tarifa propia: los valores iniciales de la tienda se pueden cambiar sin romper los tests.
  saved.settings.shipping = { chargeFromKm: 2, pricePerKm: 1000, freeFromAmount: 0 };
  if (stock > 0) {
    saved.movements.push({ id: 'stock', createdAt: 1, date: '2026-12-01', note: '', type: 'purchase', productId: 'p1', quantity: stock, unitCost: 100 });
  }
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
    if (failuresLeft > 0 && url.includes('/directions/')) {
      failuresLeft -= 1;
      return new Response('', { status: mapStatus });
    }
    if (url.includes('/photon/v1/reverse')) {
      return Response.json({ features: [{ geometry: { coordinates: [-65.2456, -26.8123] }, properties: { type: 'house', street: 'Mendoza', housenumber: '1802', city: 'Tucumán' } }] });
    }
    if (url.includes('/photon/')) return Response.json({ features: [] });
    if (!url.includes('/pelias/')) return Response.json(ROUTE);
    // El buscador simulado "conoce" cualquier calle que se le pida.
    const [, street, housenumber] = /^(.*?) (\d+)(?:,.*)?$/.exec(new URL(url).searchParams.get('text') ?? '') ?? [];
    return Response.json({
      features: street
        ? [{ geometry: { coordinates: [-65.22, -26.83] }, properties: { label: `${street} ${housenumber}, Tucumán`, street, housenumber, layer } }]
        : [],
    });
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
  assert.equal(api.mapCalls.filter((call) => call.url.includes('/directions/')).length, 2);
});

test('does not retry when the map rejects the key', async (t) => {
  const api = await startApi(t, { mapFailures: 1, mapStatus: 403 });
  const quote = (await (await api.send('POST', '/api/shipping/quote', { address: 'Rechazo 100' })).json()) as { status: string };
  assert.equal(quote.status, 'unavailable');
  assert.equal(api.mapCalls.filter((call) => call.url.includes('/directions/')).length, 1);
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
  const api = await startApi(t, { stock: 2 });
  const cookie = await api.login();
  await api.send('POST', '/api/orders', orderBody('Junín 300'));
  const { id } = api.saved().orders[0];
  const setStatus = (status: string) => api.send('POST', `/api/admin/orders/${id}/status`, { status, date: '2026-12-20' }, cookie);
  // Las unidades del pedido se vendieron por otro lado antes de concretarlo.
  await api.send('POST', '/api/admin/movements', { type: 'sale', date: '2026-12-19', note: '', productId: 'p1', quantity: 2, unitPrice: 2500 }, cookie);
  assert.equal((await setStatus('completed')).status, 409);
  await api.send('POST', '/api/admin/movements', { type: 'purchase', date: '2026-12-19', note: '', productId: 'p1', quantity: 5, unitCost: 1000 }, cookie);
  assert.equal((await setStatus('completed')).status, 200);
  const sale = api.saved().movements.find((movement) => movement.type === 'sale' && movement.orderId === id);
  assert.ok(sale?.type === 'sale' && sale.quantity * sale.unitPrice === 5000);
  assert.equal((await setStatus('cancelled')).status, 200);
  assert.ok(!api.saved().movements.some((movement) => movement.type === 'sale' && movement.orderId === id));
});

test('applies the free shipping amount saved by the admin', async (t) => {
  const api = await startApi(t);
  const cookie = await api.login();
  const save = (freeFromAmount: unknown) => api.send('PATCH', '/api/admin/settings', { shipping: { freeFromAmount } }, cookie);
  assert.equal((await save(-1)).status, 400);
  assert.equal((await save(5001)).status, 200);
  await api.send('POST', '/api/orders', orderBody('Junín 300'));
  assert.equal((await save(5000)).status, 200);
  await api.send('POST', '/api/orders', orderBody('Junín 300'));
  assert.deepEqual(api.saved().orders.map((order) => order.delivery?.fee), [4200, 0]);
  assert.equal(api.saved().settings.shipping.pricePerKm, 1000);
});

test('publishes as out of stock only products whose loaded stock ran out', async (t) => {
  const api = await startApi(t, { stock: 0 });
  const cookie = await api.login();
  const outOfStock = async () => ((await (await api.send('GET', '/api/store-settings')).json()) as { outOfStock: string[] }).outOfStock;
  const move = (body: object) => api.send('POST', '/api/admin/movements', { date: '2026-12-19', note: '', productId: 'p1', quantity: 5, ...body }, cookie);
  assert.deepEqual(await outOfStock(), []);
  await move({ type: 'purchase', unitCost: 1000 });
  assert.deepEqual(await outOfStock(), []);
  await move({ type: 'sale', unitPrice: 2500 });
  assert.deepEqual(await outOfStock(), ['p1']);
});

test('publishes the units available of every product with stock', async (t) => {
  const api = await startApi(t, { stock: 0 });
  const cookie = await api.login();
  const stockLeft = async () => ((await (await api.send('GET', '/api/store-settings')).json()) as { stockLeft: Record<string, number> }).stockLeft;
  const move = (body: object) => api.send('POST', '/api/admin/movements', { date: '2026-12-19', note: '', productId: 'p1', ...body }, cookie);
  assert.deepEqual(await stockLeft(), {});
  await move({ type: 'purchase', quantity: 150, unitCost: 1000 });
  assert.deepEqual(await stockLeft(), { p1: 150 });
  await move({ type: 'sale', quantity: 150, unitPrice: 2500 });
  assert.deepEqual(await stockLeft(), {});
});

test('cleans up addresses the way people write them', () => {
  assert.deepEqual(parseAddress('Av. Alem 400 piso 2 depto B', 'Tucumán'), { street: 'avenida Alem', number: '400', city: 'Tucumán' });
  assert.deepEqual(parseAddress('pje. Ramón y Cajal N° 143', ''), { street: 'Ramón y Cajal', number: '143', city: '' });
  assert.deepEqual(parseAddress('25 de Mayo 300, Yerba Buena', ''), { street: '25 de Mayo', number: '300', city: 'Yerba Buena' });
  assert.deepEqual(parseAddress('25 de Mayo', ''), { street: '25 de Mayo', number: '', city: '' });
});

test('only accepts map results for the requested street', () => {
  const origin = { lat: -26.8, lon: -65.19 };
  const near = { lat: -26.83, lon: -65.2 };
  const far = { lat: -33.4, lon: -70.7 };
  const wanted = parseAddress('Av. Belgrano 3200', 'San Miguel de Tucumán');
  const belgrano = { point: near, label: 'Avenida Belgrano, San Miguel de Tucumán', street: 'Avenida Belgrano', number: '', place: '' };
  const other = { point: near, label: 'Mate de Luna 3200, San Miguel de Tucumán', street: 'Avenida Mate de Luna', number: '3200', place: '' };
  const abroad = { ...belgrano, point: far, label: 'Belgrano 3200, Santiago', number: '3200' };
  assert.deepEqual(pickCandidate(wanted, [other, abroad, belgrano], origin), { point: near, label: belgrano.label, approximate: true });
  assert.equal(pickCandidate(wanted, [other, abroad], origin), null);
  assert.equal(pickCandidate(wanted, [abroad, { ...belgrano, number: '3200' }], origin)?.approximate, false);
  // Un comercio con el nombre de la calle no es la dirección.
  assert.equal(pickCandidate(wanted, [{ ...other, place: 'Farmacia Belgrano' }], origin), null);
});

test('charges to the point pinned on the map and flags it in the order', async (t) => {
  const api = await startApi(t);
  const point = { lat: -26.8123, lon: -65.2456 };
  const quote = (await (await api.send('POST', '/api/shipping/quote', { point })).json()) as { status: string; pinned: boolean; token: string; label: string; nearest: object };
  assert.equal(quote.status, 'ok');
  assert.equal(quote.label, 'Cerca de Mendoza 1802, Tucumán');
  assert.deepEqual(quote.nearest, { address: 'Mendoza 1802', city: 'Tucumán' });
  assert.equal(quote.pinned, true);

  const calls = api.mapCalls.length;
  const order = (address: string, extra: object) => ({ ...orderBody(address), delivery: { method: 'shipping', ...extra } });
  assert.equal((await api.send('POST', '/api/orders', order('Barrio Sur mza 5', { quoteToken: quote.token, point }))).status, 201);
  assert.equal(api.mapCalls.length, calls);
  // La firma no vale para otro punto: el servidor vuelve a calcular con el que se envió.
  const moved = { lat: -26.9, lon: -65.3 };
  await api.send('POST', '/api/orders', order('Barrio Sur mza 5', { quoteToken: quote.token, point: moved }));
  assert.ok(api.mapCalls.length > calls);
  const [first, second] = api.saved().orders;
  assert.deepEqual(first.delivery?.point, point);
  assert.equal(first.delivery?.pinned, true);
  assert.equal(first.delivery?.fee, 4200);
  assert.deepEqual(second.delivery?.point, moved);
  assert.equal((await api.send('POST', '/api/shipping/quote', { point: { lat: 'x', lon: 0 } })).status, 400);
});

test('gives the admin the route sheet of an order, and only to the admin', async (t) => {
  const api = await startApi(t);
  await api.send('POST', '/api/orders', orderBody('Salta 700'));
  await api.send('POST', '/api/orders', { ...orderBody(''), delivery: { method: 'pickup' } });
  const [shipped, pickup] = api.saved().orders;
  assert.equal((await api.send('GET', `/api/admin/orders/${shipped.id}/route`)).status, 401);
  const cookie = await api.login();
  const sheet = (await (await api.send('GET', `/api/admin/orders/${shipped.id}/route`, undefined, cookie)).json()) as {
    status: string; route: { steps: unknown[]; routeUrl: string };
  };
  assert.equal(sheet.status, 'ok');
  assert.equal(sheet.route.steps.length, 2);
  assert.ok(sheet.route.routeUrl.includes('!1e3'));
  assert.equal((await api.send('GET', `/api/admin/orders/${pickup.id}/route`, undefined, cookie)).status, 400);
  assert.equal((await api.send('GET', '/api/admin/orders/nada/route', undefined, cookie)).status, 404);
});

test('shows links saved by older orders in satellite view', () => {
  const old = 'https://www.google.com/maps/dir/?api=1&origin=-26.8%2C-65.2&destination=-26.83%2C-65.22&travelmode=driving';
  assert.equal(toSatelliteUrl(old), 'https://www.google.com/maps/dir/-26.8%2C-65.2/-26.83%2C-65.22/data=!3m1!1e3!4m2!4m1!3e0');
});

test('saves one WhatsApp number per province and publishes it to the store', async (t) => {
  const api = await startApi(t);
  const cookie = await api.login();
  const save = (provinceContacts: unknown) => api.send('PATCH', '/api/admin/settings', { store: { provinceContacts } }, cookie);
  const cordoba = { province: 'Córdoba', whatsappNumber: '+54 9 351 555-1234' };
  assert.equal((await save([{ ...cordoba, province: 'Narnia' }])).status, 400);
  assert.equal((await save([{ ...cordoba, whatsappNumber: '123' }])).status, 400);
  assert.equal((await save([cordoba, cordoba])).status, 400);
  assert.equal((await save([cordoba])).status, 200);
  // Guardar otros datos de la tienda no borra los números.
  assert.equal((await api.send('PATCH', '/api/admin/settings', { store: { name: 'Otra' } }, cookie)).status, 200);
  const { store } = (await (await api.send('GET', '/api/store-settings')).json()) as { store: { provinceContacts: unknown } };
  assert.deepEqual(store.provinceContacts, [{ province: 'Córdoba', whatsappNumber: '5493515551234' }]);
});

test('keeps the province of the order and signs the quote for that province only', async (t) => {
  const api = await startApi(t);
  const quote = (await (await api.send('POST', '/api/shipping/quote', { address: 'Colón 100', province: 'Córdoba' })).json()) as { token: string };
  assert.ok(api.mapCalls.some((call) => new URL(call.url).searchParams.get('text') === 'Colón 100, Córdoba'));
  assert.ok(quote.token);
  const calls = api.mapCalls.length;
  const order = (province: string) => {
    const body = orderBody('Colón 100', quote.token);
    return api.send('POST', '/api/orders', { ...body, customer: { ...body.customer, province } });
  };
  assert.equal((await order('Córdoba')).status, 201);
  assert.equal(api.mapCalls.length, calls);
  assert.equal((await order('Salta')).status, 201);
  assert.ok(api.mapCalls.length > calls);
  assert.equal((await order('Narnia')).status, 400);
  assert.deepEqual(api.saved().orders.map((saved) => saved.customer.province), ['Córdoba', 'Salta']);

  const cookie = await api.login();
  const backup = await (await api.send('GET', '/api/admin/data', undefined, cookie)).json();
  assert.equal((await api.send('POST', '/api/admin/backup/restore', backup, cookie)).status, 200);
  assert.equal(api.saved().orders[0].customer.province, 'Córdoba');
});

test('discards the same street in another province', () => {
  const point = { lat: -26.83, lon: -65.2 };
  const found = { point, label: 'Colón 100', street: 'Colón', number: '100', place: '' };
  const wanted = (province: string) => ({ ...parseAddress('Colón 100', ''), province });
  assert.equal(pickCandidate(wanted('Córdoba'), [{ ...found, region: 'Tucumán' }], point), null);
  assert.ok(pickCandidate(wanted('Tucumán'), [{ ...found, region: 'Tucumán' }], point));
  assert.ok(pickCandidate(wanted('Ciudad Autónoma de Buenos Aires'), [{ ...found, region: 'Buenos Aires' }], point));
});

test('measures shipping from the local of the province and never trusts another origin', async (t) => {
  const api = await startApi(t);
  const cookie = await api.login();
  const save = (contact: object) =>
    api.send('PATCH', '/api/admin/settings', { store: { provinceContacts: [{ province: 'Córdoba', whatsappNumber: '', ...contact }] } }, cookie);
  const point = { lat: -26.9, lon: -65.3 };
  assert.equal((await save({})).status, 400);
  assert.equal((await save({ local: { address: 'Colón 1', point: null } })).status, 400);
  assert.equal((await save({ local: { address: '', point } })).status, 400);
  assert.equal((await save({ local: { address: 'Colón 1', point } })).status, 200);

  const starts = () => api.mapCalls.filter((call) => call.url.includes('/directions/'))
    .map((call) => (JSON.parse(String(call.init?.body)) as { coordinates: number[][] }).coordinates[0]);
  const quote = async (origin?: object) =>
    ((await (await api.send('POST', '/api/shipping/quote', { address: 'Rioja 50', province: 'Córdoba', origin })).json()) as { token: string }).token;
  const order = (province: string, token?: string, method = 'shipping') => api.send('POST', '/api/orders', {
    ...orderBody('Rioja 50'), customer: { name: 'Ana', address: 'Rioja 50', city: '', notes: '', province }, delivery: { method, quoteToken: token },
  });
  const good = await quote(point);
  assert.deepEqual(starts(), [[-65.3, -26.9]]);
  await order('Córdoba', good);
  assert.equal(starts().length, 1);
  // Un origen inventado, más cerca del cliente, no sirve: se vuelve a medir desde el local guardado.
  const fake = await quote({ lat: -26.83, lon: -65.22 });
  await order('Córdoba', fake);
  assert.equal(api.saved().orders[1].delivery?.routeUrl?.includes('/dir/-26.9,-65.3/'), true);
  // Otra provincia sale del local principal.
  await order('Salta');
  assert.deepEqual(starts().at(-1), [-65.2, -26.8]);
  await order('Córdoba', undefined, 'pickup');
  assert.deepEqual(api.saved().orders.map((saved) => saved.delivery?.originAddress), ['Colón 1', 'Colón 1', undefined, 'Colón 1']);

  const sheet = (await (await api.send('GET', `/api/admin/orders/${api.saved().orders[0].id}/route`, undefined, cookie)).json()) as { route: { routeUrl: string } };
  assert.ok(sheet.route.routeUrl.includes('/dir/-26.9,-65.3/'));
  const backup = await (await api.send('GET', '/api/admin/data', undefined, cookie)).json();
  assert.equal((await api.send('POST', '/api/admin/backup/restore', backup, cookie)).status, 200);
  assert.deepEqual(api.saved().settings.store.provinceContacts[0].local, { address: 'Colón 1', point });
});
