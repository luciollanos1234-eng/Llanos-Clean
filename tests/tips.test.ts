import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../server/app.js';
import { CatalogStore, parseCatalog } from '../server/catalog.js';
import { emptyServerData, Store } from '../server/db.js';
import { hashAdminPassword } from '../server/password.js';
import { TIPS } from '../src/data/tips.js';
import { findTipProduct } from '../src/lib/tips.js';
import { youtubeId } from '../src/lib/video.js';
import type { Product, ProductCatalog, Tip } from '../src/types';

const draft = { title: 'Horno', topic: 'Cocina', color: 'amber', summary: 'Sin grasa.', steps: ['Rociá.', ' Enjuagá. '], active: true };

test('admin creates, edits and deletes tips that the store shows', async (t) => {
  const seed = { categories: [], products: [] } as unknown as ProductCatalog;
  let saved: ProductCatalog = seed;
  const catalog = CatalogStore.fromRemote(seed, async (next) => { saved = structuredClone(next); }, async () => structuredClone(saved));
  const store = Store.fromRemote(emptyServerData(), async () => undefined, async () => emptyServerData());
  const config = {
    port: 0, adminUser: 'test-admin', adminPasswordHash: await hashAdminPassword('test-password-123'), sessionSecret: 's'.repeat(40),
    sessionHours: 1, dataFile: '', productsFile: '', distDir: '', trustProxy: false,
  };
  const server = createApp(config, store, catalog, false).listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api`;
  let cookie = '';
  const send = (method: string, path: string, body?: unknown) =>
    fetch(base + path, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
  const publicTips = async () => ((await (await send('GET', '/products')).json()) as { tips: Tip[] }).tips;

  assert.equal((await send('POST', '/admin/tips', draft)).status, 401);
  cookie = (await send('POST', '/auth/login', { user: 'test-admin', password: 'test-password-123' })).headers.get('set-cookie')!.split(';')[0];
  assert.equal((await publicTips()).length, TIPS.length);

  for (const bad of [{ steps: [] }, { title: ' ' }, { color: 'x' }, { videoUrl: 'javascript:alert(1)' }, { steps: Array(16).fill('a') }]) {
    assert.equal((await send('POST', '/admin/tips', { ...draft, ...bad })).status, 400);
  }
  const created = await send('POST', '/admin/tips', { ...draft, featured: true, videoUrl: '', extra: 'no se guarda' });
  assert.equal(created.status, 201);
  const tip = saved.tips.at(-1)!;
  assert.deepEqual(tip, { ...draft, steps: ['Rociá.', 'Enjuagá.'], featured: true, id: tip.id });
  assert.deepEqual(saved.tips.filter((item) => item.featured).map((item) => item.id), [tip.id]);

  const backup = (await (await send('GET', '/admin/data')).json()) as Record<string, unknown>;
  assert.equal((await send('PUT', `/admin/tips/${tip.id}`, { ...draft, active: false })).status, 200);
  assert.ok(!(await publicTips()).some((item) => item.id === tip.id));
  assert.equal((await send('PUT', '/admin/tips/nada', draft)).status, 404);
  assert.equal((await send('DELETE', `/admin/tips/${tip.id}`)).status, 200);
  assert.equal(saved.tips.length, TIPS.length);

  // Un respaldo con tips los recupera; uno viejo, sin tips, deja los actuales.
  assert.equal((await send('POST', '/admin/backup/restore', backup)).status, 200);
  assert.equal(saved.tips.length, TIPS.length + 1);
  assert.equal((await send('POST', '/admin/backup/restore', { ...backup, tips: undefined })).status, 200);
  assert.equal(saved.tips.length, TIPS.length + 1);
});

test('an empty tip list stays empty and does not bring the originals back', () => {
  assert.deepEqual(parseCatalog({ categories: [], products: [], tips: [] }).tips, []);
});

test('recognizes YouTube links and the recommended product', () => {
  for (const url of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3', 'https://youtu.be/dQw4w9WgXcQ?si=x', 'https://m.youtube.com/shorts/dQw4w9WgXcQ']) {
    assert.equal(youtubeId(url), 'dQw4w9WgXcQ');
  }
  assert.equal(youtubeId('https://youtube.com.malo.test/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(youtubeId('/api/media/x.mp4'), null);
  const products = [{ id: 'a', name: 'Limpiador', active: true }, { id: 'b', name: 'Gel para Inodóro', active: true }, { id: 'c', name: 'Otro', active: false }] as Product[];
  assert.equal(findTipProduct({ relatedProduct: 'inodoro' }, products)?.id, 'b');
  assert.equal(findTipProduct({ productId: 'a', relatedProduct: 'inodoro' }, products)?.id, 'a');
  assert.equal(findTipProduct({ productId: 'c' }, products), undefined);
});
