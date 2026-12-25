import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { BlobPreconditionFailedError } from '@vercel/blob';
import { blobClient } from '../server/blob-storage.js';
import { openVercelDataStore } from '../server/vercel-stores.js';

/**
 * Imita a Vercel Blob: un archivo de más de 1 KB se descarga comprimido con ETag débil (salvo que se
 * pida sin comprimir) y la escritura condicional exige el ETag exacto.
 */
let file: { text: string; version: number } | null;
/** 'normal': respeta "sin comprimir". 'debil': siempre W/. 'otro': ETag con otro formato. */
let mode: 'normal' | 'debil' | 'otro';

const official = () => `"v${file?.version}"`;

beforeEach(() => {
  file = null;
  mode = 'normal';
  mock.method(console, 'warn', () => undefined);
  mock.method(console, 'error', () => undefined);
  mock.method(blobClient, 'get', (async (_path: string, options: { headers?: Record<string, string> }) => {
    if (!file) return null;
    const compressed = file.text.length > 1024 && options.headers?.['accept-encoding'] !== 'identity';
    let etag = official();
    if (compressed || mode === 'debil') etag = `W/${etag}`;
    if (mode === 'otro') etag = '"otro-formato"';
    return { statusCode: 200, stream: new Response(file.text).body, blob: { etag } };
  }) as unknown as typeof blobClient.get);
  mock.method(blobClient, 'head', (async () => ({ etag: official() })) as unknown as typeof blobClient.head);
  mock.method(blobClient, 'put', (async (_path: string, text: string, options: { ifMatch?: string }) => {
    if (file && options.ifMatch !== official()) throw new BlobPreconditionFailedError();
    file = { text, version: (file?.version ?? 0) + 1 };
    return { etag: official() };
  }) as unknown as typeof blobClient.put);
});

afterEach(() => mock.restoreAll());

/** Cada pedido lo atiende una instancia nueva, como pasa en Vercel tras un rato sin visitas. */
const addNote = async (note: string) => {
  const store = await openVercelDataStore();
  await store.update((data) => {
    data.settings.store.tagline = `${data.settings.store.tagline}|${note}`;
    data.nextOrderNumber += 1;
  });
};

for (const current of ['normal', 'debil', 'otro'] as const) {
  test(`se sigue guardando cuando el archivo supera 1 KB (ETag ${current})`, async () => {
    mode = current;
    for (let index = 0; index < 5; index += 1) await addNote('x'.repeat(400));
    const store = await openVercelDataStore();
    assert.ok(file && file.text.length > 1024);
    assert.equal(store.get().nextOrderNumber, 6);
  });

  test(`dos sesiones a la vez no se pisan (ETag ${current})`, async () => {
    mode = current;
    await addNote('x'.repeat(1200));
    const first = await openVercelDataStore();
    const second = await openVercelDataStore();
    await first.update((data) => { data.nextOrderNumber = 50; });
    await assert.rejects(second.update((data) => { data.nextOrderNumber = 99; }), { status: 409 });
    await second.refresh();
    assert.equal(second.get().nextOrderNumber, 50);
    await second.update((data) => { data.nextOrderNumber += 1; });
    assert.equal((await openVercelDataStore()).get().nextOrderNumber, 51);
  });
}
