import catalogSeed from './data/products.json' with { type: 'json' };
import type { ProductCatalog } from '../src/types';
import { CatalogStore, parseCatalog } from './catalog.js';
import { readPrivateJson, writePrivateJson } from './blob-storage.js';
import { emptyServerData, parseServerData, Store } from './db.js';
import type { ServerData } from '../src/features/admin/types';

const DATA_PATH = 'llanos-clean/admin-data.json';
const CATALOG_PATH = 'llanos-clean/catalog.json';

/** Lectura y escritura de un archivo, recordando la última versión vista para no pisar cambios ajenos. */
async function openFile<T>(pathname: string, seed: () => T, validate: (raw: unknown) => T) {
  let base: { etag: string | null; text: string | null } = { etag: null, text: null };
  const read = async (): Promise<T> => {
    const { data, etag, text } = await readPrivateJson(pathname, seed(), validate);
    base = { etag, text };
    return data;
  };
  const persist = async (data: T): Promise<void> => {
    base = await writePrivateJson(pathname, data, base);
  };
  return { initial: await read(), read, persist };
}

export async function openVercelDataStore(): Promise<Store> {
  const file = await openFile<ServerData>(DATA_PATH, emptyServerData, parseServerData);
  return Store.fromRemote(file.initial, file.persist, file.read);
}

export async function openVercelCatalogStore(): Promise<CatalogStore> {
  const seed = parseCatalog(catalogSeed);
  const file = await openFile<ProductCatalog>(CATALOG_PATH, () => seed, parseCatalog);
  return CatalogStore.fromRemote(file.initial, file.persist, file.read);
}
