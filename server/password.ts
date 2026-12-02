import bcrypt from 'bcryptjs';

const BCRYPT_COST = 12;
const BCRYPT_HASH_PATTERN = /^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/;

export function isValidAdminPasswordHash(value: string): boolean {
  return BCRYPT_HASH_PATTERN.test(value);
}

export async function hashAdminPassword(password: string): Promise<string> {
  if (password.length < 8) {
    throw new Error('La contraseña debe tener al menos 8 caracteres.');
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('La contraseña no puede superar los 72 bytes en UTF-8.');
  }

  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyAdminPassword(password: string, passwordHash: string): Promise<boolean> {
  if (!BCRYPT_HASH_PATTERN.test(passwordHash) || Buffer.byteLength(password, 'utf8') > 72) return false;
  return bcrypt.compare(password, passwordHash);
}
