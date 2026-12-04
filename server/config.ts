import 'dotenv/config';
import { resolve } from 'node:path';
import { isValidAdminPasswordHash } from './password.js';

export interface Config {
  port: number;
  adminUser: string;
  adminPasswordHash: string;
  sessionSecret: string;
  sessionHours: number;
  dataFile: string;
  productsFile: string;
  distDir: string;
  trustProxy: boolean;
}

interface LoadConfigOptions {
  allowInvalidAdminPasswordHash?: boolean;
}

/** Lee y valida el .env. Si falta algo importante, el servidor no arranca. */
export function loadConfig(options: LoadConfigOptions = {}): Config {
  const errors: string[] = [];

  const adminUser = (process.env.ADMIN_USER ?? 'admin').trim();
  const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH ?? '';
  const sessionSecret = process.env.SESSION_SECRET ?? '';

  if (!adminUser) errors.push('ADMIN_USER no puede estar vacío.');
  if (!isValidAdminPasswordHash(adminPasswordHash) && !options.allowInvalidAdminPasswordHash) {
    errors.push('ADMIN_PASSWORD_HASH no es un hash bcrypt válido. Generalo con: npm run hash:admin-password');
  }
  if (sessionSecret.length < 32) {
    errors.push(
      'SESSION_SECRET es obligatoria (mín. 32 caracteres). Generala con: node -p "require(\'crypto\').randomBytes(32).toString(\'hex\')"',
    );
  }

  if (errors.length > 0) {
    throw new Error(
      'Configuración incompleta:\n' +
        errors.map((error) => `  - ${error}`).join('\n') +
        '\nCopiá .env.example a .env y completalo.',
    );
  }

  const sessionHours = Number(process.env.SESSION_HOURS ?? 8);

  return {
    port: Number(process.env.PORT ?? 3001),
    adminUser,
    adminPasswordHash,
    sessionSecret,
    sessionHours: Number.isFinite(sessionHours) && sessionHours > 0 ? sessionHours : 8,
    dataFile: resolve(process.env.DATA_FILE ?? 'server/data/db.json'),
    productsFile: resolve(process.env.PRODUCTS_FILE ?? 'server/data/products.json'),
    distDir: resolve('dist'),
    trustProxy: process.env.TRUST_PROXY === 'true',
  };
}
