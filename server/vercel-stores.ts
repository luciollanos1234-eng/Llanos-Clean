import catalogSeed from './data/products.json' with { type: 'json' };
import type { ProductCatalog } from '../src/types';
import { CatalogStore, parseCatalog } from './catalog.js';
import { readPrivateJson, writePrivateJson } from './blob-storage.js';
import { emptyServerData, parseServerData, Store } from './db.js';
import type { ServerData } from '../src/features/admin/types';

const DATA_PATH = 'llanos-clean/admin-data.json';
const CATALOG_PATH = 'llanos-clean/catalog.json';

export async function openVercelDataStore(): Promise<Store> {
  let etag: string | null;
  const initial = await readPrivateJson(DATA_PATH, emptyServerData(), parseServerData);
  etag = initial.etag;

  const read = async (): Promise<ServerData> => {
    const snapshot = await readPrivateJson(DATA_PATH, emptyServerData(), parseServerData);
    etag = snapshot.etag;
    return snapshot.data;
  };
  const persist = async (data: ServerData): Promise<void> => {
    etag = await writePrivateJson(DATA_PATH, data, etag);
  };

  return Store.fromRemote(initial.data, persist, read);
}

export async function openVercelCatalogStore(): Promise<CatalogStore> {
  const seed = parseCatalog(catalogSeed);
  let etag: string | null;
  const initial = await readPrivateJson(CATALOG_PATH, seed, parseCatalog);
  etag = initial.etag;

  const read = async (): Promise<ProductCatalog> => {
    const snapshot = await readPrivateJson(CATALOG_PATH, seed, parseCatalog);
    etag = snapshot.etag;
    return snapshot.data;
  };
  const persist = async (catalog: ProductCatalog): Promise<void> => {
    etag = await writePrivateJson(CATALOG_PATH, catalog, etag);
  };

  return CatalogStore.fromRemote(initial.data, persist, read);
}
