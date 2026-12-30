import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { ServerData } from '../src/features/admin/types';
import { DEFAULT_SHIPPING_SETTINGS, DEFAULT_STORE_PROFILE } from '../src/defaults.js';
import { todayISO } from '../src/lib/format.js';
import { parseShippingSettings } from './settings.js';

export interface DataStore {
  get(): ServerData;
  refresh(): Promise<void>;
  update<T>(change: (draft: ServerData) => T): Promise<T>;
}

export function emptyServerData(): ServerData {
  return {
    version: 1,
    settings: {
      initialInvestment: 0,
      investmentDate: todayISO(),
      minStock: {},
      store: structuredClone(DEFAULT_STORE_PROFILE),
      shipping: structuredClone(DEFAULT_SHIPPING_SETTINGS),
    },
    movements: [],
    orders: [],
    nextOrderNumber: 1,
  };
}

export function parseServerData(raw: unknown): ServerData {
  const data = raw as Partial<ServerData> | null;
  if (
    !data ||
    data.version !== 1 ||
    typeof data.settings !== 'object' ||
    data.settings === null ||
    !Array.isArray(data.movements) ||
    !Array.isArray(data.orders) ||
    typeof data.nextOrderNumber !== 'number'
  ) {
    throw new Error('El archivo de datos no tiene el formato esperado.');
  }
  const parsed = data as ServerData;
  parsed.settings.store ??= structuredClone(DEFAULT_STORE_PROFILE);
  parsed.settings.store.provinceContacts ??= [];
  parsed.settings.shipping = parseShippingSettings(
    parsed.settings.shipping ?? structuredClone(DEFAULT_SHIPPING_SETTINGS),
    DEFAULT_SHIPPING_SETTINGS,
  );
  return parsed;
}

async function persist(file: string, data: ServerData): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await writeFile(temp, JSON.stringify(data, null, 2), 'utf8');
  // Reemplazo atómico: nunca queda un archivo a medio escribir. En Windows falla si otro programa
  // (OneDrive, antivirus) lo está leyendo justo en ese momento, por eso se reintenta.
  for (let attempt = 1; ; attempt += 1) {
    try {
      await rename(temp, file);
      return;
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      if (attempt >= 8 || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 25));
    }
  }
}

/** Base de datos en un archivo JSON. Las escrituras se encolan para que no se pisen. */
export class Store implements DataStore {
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(
    private data: ServerData,
    private readonly persistData: (data: ServerData) => Promise<void>,
    private readonly readData: (() => Promise<ServerData>) | null,
  ) {}

  static async open(file: string): Promise<Store> {
    let data: ServerData;
    try {
      data = parseServerData(JSON.parse(await readFile(file, 'utf8')));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        // Archivo existente pero ilegible: se frena en vez de pisarlo con uno vacío.
        throw new Error(`No se pudo leer ${file}: ${(error as Error).message}`);
      }
      data = emptyServerData();
      await persist(file, data);
    }
    return new Store(data, (next) => persist(file, next), async () => {
      try {
        return parseServerData(JSON.parse(await readFile(file, 'utf8')));
      } catch (error) {
        throw new Error(`No se pudo leer ${file}: ${(error as Error).message}`);
      }
    });
  }

  static fromRemote(
    data: ServerData,
    persistData: (data: ServerData) => Promise<void>,
    readData: () => Promise<ServerData>,
  ): Store {
    return new Store(parseServerData(data), persistData, readData);
  }

  get(): ServerData {
    return this.data;
  }

  refresh(): Promise<void> {
    const readData = this.readData;
    if (!readData) return Promise.resolve();
    const run = this.queue.then(async () => {
      this.data = parseServerData(await readData());
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  /**
   * Aplica un cambio sobre una copia y la guarda. Si `change` lanza un error,
   * no se guarda nada y los datos quedan como estaban.
   */
  update<T>(change: (draft: ServerData) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const draft = structuredClone(this.data);
      const result = change(draft);
      await this.persistData(draft);
      this.data = draft;
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}
