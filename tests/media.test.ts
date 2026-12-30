import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test, type TestContext } from 'node:test';
import mediaFunction from '../api/media/[name].js';
import { createApp } from '../server/app.js';
import { CatalogStore } from '../server/catalog.js';
import { emptyServerData, Store } from '../server/db.js';
import { blobMedia, localMedia, mediaClient, type MediaStorage } from '../server/media.js';
import { hashAdminPassword } from '../server/password.js';
import { refreshPlan } from '../server/refresh-plan.js';

const passwordHash = hashAdminPassword('test-password-123');
const NAME = '11111111-2222-3333-4444-555555555555';

async function startApi(t: TestContext, media: MediaStorage) {
  const store = Store.fromRemote(emptyServerData(), async () => undefined, async () => emptyServerData());
  const empty = { categories: [], products: [] };
  const catalog = CatalogStore.fromRemote(empty, async () => undefined, async () => empty);
  const config = {
    port: 0, adminUser: 'test-admin', adminPasswordHash: await passwordHash, sessionSecret: 's'.repeat(40),
    sessionHours: 1, dataFile: '', productsFile: '', distDir: '', trustProxy: false,
  };
  const server = createApp(config, store, catalog, false, media).listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const login = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user: 'test-admin', password: 'test-password-123' }),
  });
  const cookie = login.headers.get('set-cookie')!.split(';')[0];
  const post = (path: string, body: unknown, auth = cookie) =>
    fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: auth }, body: JSON.stringify(body) });
  return { base, cookie, post };
}

/** Permiso firmado con la misma forma que devuelve Vercel. */
function fakeSignedTokens(t: TestContext) {
  const calls: { pathname?: string; operations?: string[]; maximumSizeInBytes?: number }[] = [];
  mock.method(mediaClient, 'issueSignedToken', (async (options: { pathname: string; operations: string[]; validUntil: number }) => {
    calls.push(options);
    const payload = Buffer.from(JSON.stringify({ ...options, storeId: 'store_prueba' })).toString('base64url');
    return { delegationToken: `${payload}.firma`, clientSigningToken: 'clave', validUntil: options.validUntil };
  }) as unknown as typeof mediaClient.issueSignedToken);
  t.after(() => mock.restoreAll());
  return calls;
}

test('stores an uploaded file locally and serves it in parts for video players', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'media-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const { base, cookie, post } = await startApi(t, localMedia(folder));

  assert.equal((await post('/api/admin/media', { type: 'video/mp4', size: 10 }, '')).status, 401);
  assert.equal((await post('/api/admin/media', { type: 'text/html', size: 10 })).status, 400);
  assert.equal((await post('/api/admin/media', { type: 'constructor', size: 10 })).status, 400);
  assert.equal((await post('/api/admin/media', { type: 'image/webp', size: 6 * 1024 * 1024 })).status, 413);
  const { name, mode } = (await (await post('/api/admin/media', { type: 'video/mp4', size: 10 })).json()) as { name: string; mode: string };
  assert.equal(mode, 'server');

  const save = (target: string, body: BodyInit, auth = cookie) =>
    fetch(`${base}/api/admin/media-file?name=${encodeURIComponent(target)}`, { method: 'PUT', headers: { 'Content-Type': 'video/mp4', Cookie: auth }, body });
  assert.equal((await save(name, '0123456789', '')).status, 401);
  assert.equal((await save('../../db.json', 'x')).status, 404);
  assert.equal((await save(`${NAME}.webp`, new Uint8Array(5 * 1024 * 1024 + 1))).status, 413);
  assert.equal((await save(name, '0123456789')).status, 201);
  assert.deepEqual(await readdir(folder), [name]);

  const part = await fetch(`${base}/api/media/${name}`, { headers: { Range: 'bytes=2-4' } });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-type'), 'video/mp4');
  assert.equal(await part.text(), '234');
  assert.equal((await fetch(`${base}/api/media/${NAME}.mp4`)).status, 404);
  assert.equal((await fetch(`${base}/api/media/..%2Fdb.json`)).status, 404);
});

test('signs a limited permission to upload straight to the private Blob', async (t) => {
  const calls = fakeSignedTokens(t);
  const { post } = await startApi(t, blobMedia);
  const event = (pathname: string, type = 'blob.generate-presigned-url') => ({ type, payload: { pathname, clientPayload: null, multipart: false } });
  assert.equal((await post('/api/admin/media-sign', event(`llanos-clean/media/${NAME}.mp4`), '')).status, 401);
  assert.equal((await post('/api/admin/media-sign', event('llanos-clean/admin-data.json'))).status, 400);
  assert.equal((await post('/api/admin/media-sign', event('llanos-clean/media/../catalog.json'))).status, 404);
  assert.equal((await post('/api/admin/media-sign', event(`llanos-clean/media/${NAME}.mp4`, 'blob.upload-completed'))).status, 400);
  assert.equal(calls.length, 0);

  const response = await post('/api/admin/media-sign', event(`llanos-clean/media/${NAME}.mp4`));
  assert.equal(response.status, 200);
  assert.ok(((await response.json()) as { presignedUrlPayload: object }).presignedUrlPayload);
  assert.deepEqual(calls[0].operations, ['put']);
  assert.equal(calls[0].pathname, `llanos-clean/media/${NAME}.mp4`);
  assert.equal(calls[0].maximumSizeInBytes, 50 * 1024 * 1024);
});

test('redirects visitors to a signed read-only link that the network can cache', async (t) => {
  const calls = fakeSignedTokens(t);
  const { base } = await startApi(t, blobMedia);
  const response = await fetch(`${base}/api/media/${NAME}.webp`, { redirect: 'manual' });
  assert.equal(response.status, 302);
  assert.match(response.headers.get('location')!, new RegExp(`^https://[^/]+\\.private\\.blob\\.vercel-storage\\.com/llanos-clean/media/${NAME}\\.webp\\?`));
  assert.match(response.headers.get('cache-control')!, /s-maxage=86400/);
  assert.deepEqual(calls[0].operations, ['get']);
  // Las imágenes no deben gastar lecturas del catálogo ni de los pedidos.
  for (const path of ['/api/media/x.webp', '/api/admin/media', '/api/admin/media-sign']) {
    assert.deepEqual(refreshPlan(path), { data: false, catalog: false });
  }
  assert.equal(typeof mediaFunction, 'function');
});
