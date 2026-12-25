import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

/** Busca en api/ la función que atiende una ruta, como lo hace Vercel: "[...path]" cubre un solo nivel. */
function hasFunction(segments: string[], dir = 'api'): boolean {
  const [segment, ...rest] = segments;
  const names = readdirSync(dir);
  if (rest.length === 0) {
    return names.includes('[...path].ts') || names.includes(`${segment}.ts`) || names.some((name) => /^\[\w+\]\.ts$/.test(name));
  }
  return names
    .filter((name) => name === segment || /^\[\w+\]$/.test(name))
    .some((name) => existsSync(`${dir}/${name}`) && hasFunction(rest, `${dir}/${name}`));
}

test('every API route has a Vercel function that serves it', () => {
  const source = readFileSync('server/routes.ts', 'utf8');
  const routes = [...source.matchAll(/\b(router|admin)\.(?:get|post|put|patch|delete)\(\s*'\/([^']+)'/g)].map(
    ([, owner, path]) => (owner === 'admin' ? `admin/${path}` : path),
  );
  assert.ok(routes.length > 15);
  assert.deepEqual(routes.filter((route) => !hasFunction(route.split('/'))), []);
});
