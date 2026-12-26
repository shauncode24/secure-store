// The service worker. The build fills in VERSION and FILES (build/pwa.ts).
//
// The app is served from the "pinned" build, not the newest one. A new build is downloaded but
// only used after "Install" is pressed in the app (SECURITY.md, section 6).

const VERSION = '__VERSION__';
const FILES = ['__FILES__'];

const PIN_CACHE = 'pin';
const PIN_KEY = '/__pin';
const cacheName = (version) => `app-${version}`;

async function readPin() {
  const stored = await (await caches.open(PIN_CACHE)).match(PIN_KEY);
  return stored ? stored.text() : null;
}

async function writePin(version) {
  await (await caches.open(PIN_CACHE)).put(PIN_KEY, new Response(version));
}

async function precache() {
  const cache = await caches.open(cacheName(VERSION));
  await Promise.all(
    FILES.map(async (path) => {
      const response = await fetch(path, { cache: 'reload' });
      // A redirect here is Cloudflare Access asking for a sign-in, not the file.
      if (!response.ok || response.redirected) throw new Error(`Could not fetch ${path}`);
      await cache.put(path, response);
    }),
  );
  const pinned = await readPin();
  if (!pinned || !(await caches.has(cacheName(pinned)))) await writePin(VERSION);
}

/** Drops builds that are neither in use nor waiting to be installed. */
async function tidy() {
  const keep = new Set([PIN_CACHE, cacheName(VERSION), cacheName((await readPin()) ?? VERSION)]);
  const names = await caches.keys();
  await Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n)));
}

async function serve(request, path) {
  const pinned = (await readPin()) ?? VERSION;
  const cache = await caches.open(cacheName(pinned));
  return (await cache.match(path, { ignoreVary: true })) ?? fetch(request);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(tidy().then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // The relay, and the sign-in check, must reach the network.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/cdn-cgi/')) return;
  event.respondWith(serve(request, request.mode === 'navigate' ? '/' : url.pathname));
});

self.addEventListener('message', (event) => {
  const port = event.ports[0];
  if (!port) return;
  event.waitUntil(
    (async () => {
      if (event.data === 'install') {
        await writePin(VERSION);
        await self.skipWaiting();
        await tidy();
      }
      port.postMessage({ version: VERSION, pinned: (await readPin()) ?? VERSION });
    })(),
  );
});
