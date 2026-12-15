import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = 'dist';
const index = path.join(root, 'index.html');
const policy = [
  "default-src 'self'", "base-uri 'none'", "object-src 'none'", "form-action 'none'", "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data:", "connect-src 'self'",
  "worker-src 'self'", "media-src 'self' blob: https://verses.quran.foundation https://everyayah.com",
].join('; ');
const html = await readFile(index, 'utf8');
await writeFile(index, html.replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n    <meta http-equiv="Content-Security-Policy" content="' + policy + '">'));
async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? collect(file) : [file];
  }))).flat();
}

const files = (await collect(root)).filter(file => {
  const name = path.basename(file);
  return name !== 'sw.js' && !name.endsWith('.map') && !name.startsWith('recitation.worker-') && !name.startsWith('ort-wasm-') &&
    !file.startsWith(path.join(root, 'tajweed-audio') + path.sep);
}).sort();
const hash = createHash('sha256');
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(file));
}
const cache = `ayati-${hash.digest('hex').slice(0, 16)}`;
const paths = files.map(file => `./${path.relative(root, file).split(path.sep).join('/')}`);
await writeFile(path.join(root, 'sw.js'), `
const CACHE = ${JSON.stringify(cache)};
const FILES = ${JSON.stringify(['./', ...paths])};
const base = self.registration.scope;
const files = new Set(FILES.map(file => new URL(file, base).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('ayati-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('message', event => {
  if (event.data === 'ACTIVATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(base)) return;
  if (req.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(async cache =>
      (await cache.match(base, { ignoreVary: true })) || fetch(req).catch(() => cache.match(new URL('offline.html', base).href))));
  } else if (files.has(req.url)) {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(req.url, { ignoreVary: true })) || fetch(req)));
  }
});
`);
