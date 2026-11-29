import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { ServerData } from '../src/features/admin/types';
import { todayISO } from '../src/lib/format';

export function emptyServerData(): ServerData {
  return {
    version: 1,
    settings: { initialInvestment: 0, investmentDate: todayISO(), minStock: {} },
    movements: [],
    orders: [],
    nextOrderNumber: 1,
  };
}

function assertShape(raw: unknown): ServerData {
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
  return data as ServerData;
}

async function persist(file: string, data: ServerData): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await writeFile(temp, JSON.stringify(data, null, 2), 'utf8');
  await rename(temp, file); // reemplazo atómico: nunca queda un archivo a medio escribir
}

/** Base de datos en un archivo JSON. Las escrituras se encolan para que no se pisen. */
export class Store {
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(
    private data: ServerData,
    private readonly file: string,
  ) {}

  static async open(file: string): Promise<Store> {
    let data: ServerData;
    try {
      data = assertShape(JSON.parse(await readFile(file, 'utf8')));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        // Archivo existente pero ilegible: se frena en vez de pisarlo con uno vacío.
        throw new Error(`No se pudo leer ${file}: ${(error as Error).message}`);
      }
      data = emptyServerData();
      await persist(file, data);
    }
    return new Store(data, file);
  }

  get(): ServerData {
    return this.data;
  }

  /**
   * Aplica un cambio sobre una copia y la guarda. Si `change` lanza un error,
   * no se guarda nada y los datos quedan como estaban.
   */
  update<T>(change: (draft: ServerData) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const draft = structuredClone(this.data);
      const result = change(draft);
      await persist(this.file, draft);
      this.data = draft;
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}
