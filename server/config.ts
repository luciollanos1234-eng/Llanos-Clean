import 'dotenv/config';
import { resolve } from 'node:path';

export interface Config {
  port: number;
  adminUser: string;
  adminPassword: string;
  sessionSecret: string;
  sessionHours: number;
  dataFile: string;
  distDir: string;
  trustProxy: boolean;
}

/** Lee y valida el .env. Si falta algo importante, el servidor no arranca. */
export function loadConfig(): Config {
  const errors: string[] = [];

  const adminUser = (process.env.ADMIN_USER ?? 'admin').trim();
  const adminPassword = process.env.ADMIN_PASSWORD ?? '';
  const sessionSecret = process.env.SESSION_SECRET ?? '';

  if (!adminUser) errors.push('ADMIN_USER no puede estar vacío.');
  if (adminPassword.length < 8) errors.push('ADMIN_PASSWORD es obligatoria y debe tener al menos 8 caracteres.');
  if (sessionSecret.length < 32) {
    errors.push(
      'SESSION_SECRET es obligatoria (mín. 32 caracteres). Generala con: node -p "require(\'crypto\').randomBytes(32).toString(\'hex\')"',
    );
  }

  if (errors.length > 0) {
    console.error('\nConfiguración incompleta en .env:\n' + errors.map((error) => `  - ${error}`).join('\n') + '\n');
    console.error('Copiá .env.example a .env y completalo.\n');
    process.exit(1);
  }

  const sessionHours = Number(process.env.SESSION_HOURS ?? 8);

  return {
    port: Number(process.env.PORT ?? 3001),
    adminUser,
    adminPassword,
    sessionSecret,
    sessionHours: Number.isFinite(sessionHours) && sessionHours > 0 ? sessionHours : 8,
    dataFile: resolve(process.env.DATA_FILE ?? 'server/data/db.json'),
    distDir: resolve('dist'),
    trustProxy: process.env.TRUST_PROXY === 'true',
  };
}
