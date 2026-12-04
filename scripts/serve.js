#!/usr/bin/env node
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.env.PORT || 4173);
const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.stl', 'model/stl'],
  ['.json', 'application/json; charset=utf-8'],
  ['.md', 'text/markdown; charset=utf-8'],
]);

function resolveRequest(url) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(url, 'http://local').pathname);
  } catch {
    return null;
  }
  if (/[\x00-\x1f\x7f]/.test(pathname)) return null;
  const clean = normalize(pathname).replace(/^([/\\])+/, '');
  let filePath = resolve(join(root, clean));
  if (filePath !== root && !filePath.startsWith(root + sep)) return null;
  const relative = filePath === root ? '' : filePath.slice(root.length + 1);
  if (relative.split(sep).some((segment) => segment.startsWith('.'))) return null;
  if (!existsSync(filePath)) return null;
  if (statSync(filePath).isDirectory()) filePath = join(filePath, 'index.html');
  if (filePath !== root && !filePath.startsWith(root + sep)) return null;
  const finalRelative = filePath === root ? '' : filePath.slice(root.length + 1);
  if (finalRelative.split(sep).some((segment) => segment.startsWith('.'))) return null;
  return existsSync(filePath) ? filePath : null;
}

const server = createServer((request, response) => {
  if (request.url === '/') {
    response.writeHead(302, { location: '/studio/index.html' });
    response.end();
    return;
  }
  const filePath = resolveRequest(request.url);
  if (!filePath) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }
  response.writeHead(200, {
    'content-type': types.get(extname(filePath)) || 'application/octet-stream',
    'cache-control': 'no-store',
  });
  createReadStream(filePath).pipe(response);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Phyllotaxis studio: http://127.0.0.1:${port}/`);
  console.log('Local-only server; press Ctrl+C to stop.');
});
