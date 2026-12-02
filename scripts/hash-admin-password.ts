import { emitKeypressEvents } from 'node:readline';
import { hashAdminPassword } from '../server/password';

function readHidden(prompt: string): Promise<string> {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    throw new Error('Ejecutá este comando en una terminal interactiva para ocultar la contraseña.');
  }

  emitKeypressEvents(input);
  input.setRawMode(true);
  input.resume();
  process.stdout.write(prompt);

  return new Promise((resolve, reject) => {
    let value = '';
    const cleanup = () => {
      input.removeListener('keypress', onKeypress);
      input.setRawMode(false);
      input.pause();
    };
    const onKeypress = (character: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.ctrl && key.name === 'c') {
        cleanup();
        process.stdout.write('\n');
        reject(new Error('Operación cancelada.'));
      } else if (key.name === 'return' || key.name === 'enter') {
        cleanup();
        process.stdout.write('\n');
        resolve(value);
      } else if (key.name === 'backspace') {
        value = Array.from(value).slice(0, -1).join('');
      } else if (character && !key.ctrl) {
        value += character;
      }
    };

    input.on('keypress', onKeypress);
  });
}

async function main(): Promise<void> {
  const password = await readHidden('Nueva contraseña de administrador: ');
  const confirmation = await readHidden('Repetí la contraseña: ');
  if (password !== confirmation) throw new Error('Las contraseñas no coinciden.');

  const passwordHash = await hashAdminPassword(password);
  process.stdout.write(`\nCopiá esta línea en .env como ADMIN_PASSWORD_HASH:\n${passwordHash}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'No se pudo generar el hash.'}\n`);
  process.exitCode = 1;
});
