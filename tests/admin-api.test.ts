import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_STORE_PROFILE } from '../src/defaults.js';
import { createApp } from '../server/app.js';
import { CatalogStore } from '../server/catalog.js';
import { hashAdminPassword } from '../server/password.js';
import { emptyServerData, Store } from '../server/db.js';

test('admin can add catalog and movement data and save store and shipping settings', async (t) => {
  let persistedData = emptyServerData();
  let persistedCatalog = { categories: [], products: [] };
  const store = Store.fromRemote(
    persistedData,
    async (data) => {
      persistedData = structuredClone(data);
    },
    async () => structuredClone(persistedData),
  );
  const catalog = CatalogStore.fromRemote(
    persistedCatalog,
    async (data) => {
      persistedCatalog = structuredClone(data);
    },
    async () => structuredClone(persistedCatalog),
  );
  const app = createApp(
    {
      port: 0,
      adminUser: 'test-admin',
      adminPasswordHash: await hashAdminPassword('test-password-123'),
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
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user: 'test-admin', password: 'test-password-123' }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);

  const addCategory = await fetch(`${baseUrl}/api/admin/categories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ label: 'Prueba', color: 'teal' }),
  });
  assert.equal(addCategory.status, 201);
  const categorySnapshot = await addCategory.json() as { categories: { id: string }[] };
  const categoryId = categorySnapshot.categories[0]?.id;
  assert.ok(categoryId);

  const addProduct = await fetch(`${baseUrl}/api/admin/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      category: categoryId,
      name: 'Producto de prueba',
      model: 'TEST-1',
      code: 'TEST-1',
      size: '1 unidad',
      active: true,
      price: 2500,
      discount: 0,
      description: '',
    }),
  });
  assert.equal(addProduct.status, 201);
  const productSnapshot = await addProduct.json() as { products: { id: string }[] };
  const productId = productSnapshot.products[0]?.id;
  assert.ok(productId);

  const addMovement = await fetch(`${baseUrl}/api/admin/movements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      type: 'purchase',
      date: '2026-12-11',
      note: 'Prueba de persistencia',
      productId,
      quantity: 3,
      unitCost: 1000,
    }),
  });
  assert.equal(addMovement.status, 201);

  const settings = {
    ...store.get().settings,
    store: { ...DEFAULT_STORE_PROFILE, name: 'Tienda de prueba' },
    shipping: {
      chargeFromKm: 2,
      pricePerKm: 1000,
      freeShippingFrom: null,
      maxShippingKm: 30,
    },
    initialInvestment: 5000,
  };
  const updateSettings = await fetch(`${baseUrl}/api/admin/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(settings),
  });
  assert.equal(updateSettings.status, 200);

  const publicSettings = await fetch(`${baseUrl}/api/store-settings`);
  assert.equal(publicSettings.status, 200);
  const publicSnapshot = await publicSettings.json() as {
    store: { name: string };
    shipping: { chargeFromKm: number; pricePerKm: number };
  };
  assert.equal(publicSnapshot.store.name, 'Tienda de prueba');
  assert.equal(publicSnapshot.shipping.chargeFromKm, 2);
  assert.equal(publicSnapshot.shipping.pricePerKm, 1000);

  assert.equal(persistedCatalog.products.length, 1);
  assert.equal(persistedData.movements.length, 1);
  assert.equal(persistedData.settings.initialInvestment, 5000);
});
