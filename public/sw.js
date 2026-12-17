/*
 * ChromaGlass service worker.
 *
 * Here for two reasons: Chrome and Edge offer "Install app" only to a page
 * with a service worker, and a show played in a browser must keep working if
 * the venue Wi-Fi drops mid-set (PLAN 14h). At install it precaches every
 * chunk, stylesheet, worker and self-hosted font listed in the build's
 * manifest so every route (including the phone remote) and lazy import is
 * already local before a gig starts.
 *
 * ── Why `res.ok` is not enough ──
 *
 * Firebase Hosting rewrites everything that does not match a file to
 * `/index.html`, which is what makes an SPA's deep links work. It applies to
 * `/assets/` too: a chunk from a previous deploy does not 404 after the next
 * one, it comes back as **index.html with status 200**. Measured against the
 * live site:
 *
 *     GET /assets/App-DOESNOTEXIST.js  →  200  text/html  1320 bytes
 *
 * The asset handler used to cache anything with `res.ok`, so a stale page
 * asking for its old chunk stored HTML under a `.js` URL. Cache-first then
 * served that HTML for good — the cache name never changed, so nothing ever
 * cleared it — and the browser cannot parse HTML as a module. The whole app
 * is lazy-loaded behind a black `<Suspense>` fallback, so the result is a
 * black screen that survives every reload.
 *
 * A 200 of HTML under a script, stylesheet or font URL is a file that is
 * gone. It is never cached (at install or on fetch), and never served from
 * the cache if an older worker left one there.
 */
// `vite.config.ts` stamps this with the manifest's build hash on every build
// so each deploy gets a distinct cache name and triggers a fresh install.
const VERSION = 'chromaglass-v10';
const MANIFEST_URL = '/precache-manifest.json';
const NEVER = ['/remote-ws', '/remote-info.json', '/__/', MANIFEST_URL];
const SHELL_FILES = new Set([
  '/intro-burst.svg',
  '/intro-hub.svg',
  '/intro-name.svg',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/apple-touch-icon.png',
]);

/** A response that is HTML where a script, stylesheet, font or JSON was asked for. */
const isHtml = (res) => (res.headers.get('content-type') || '').toLowerCase().includes('text/html');

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const manifestRes = await fetch(MANIFEST_URL, { cache: 'no-store' });
    if (!manifestRes.ok || isHtml(manifestRes)) {
      throw new Error(`precache manifest unavailable: ${manifestRes.status}`);
    }
    const manifest = await manifestRes.json();
    const cacheName = typeof manifest?.version === 'string' && manifest.version ? manifest.version : VERSION;
    const files = Array.isArray(manifest?.files) ? manifest.files : [];
    const cache = await caches.open(cacheName);
    await Promise.all(files.map(async (file) => {
      const res = await fetch(file, { cache: 'no-store' });
      if (!res.ok) throw new Error(`precache ${file}: ${res.status}`);
      const expectsHtml = file === '/' || file.endsWith('.html');
      if (!expectsHtml && isHtml(res)) {
        throw new Error(`precache ${file}: unexpected HTML rewrite`);
      }
      await cache.put(file, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== VERSION) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // `main.tsx` appends `cg-online-check` when testing whether the real server
  // is reachable before wiping caches; let it go straight to the network.
  if (url.searchParams.has('cg-online-check')) return;
  if (NEVER.some(p => url.pathname.startsWith(p))) return;

  if (url.pathname.startsWith('/assets/') || SHELL_FILES.has(url.pathname)) {
    // Immutable chunks, fonts and shell SVGs: cache first — never store a rewrite.
    const cacheKey = url.pathname.startsWith('/assets/') ? req : url.pathname;
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(cacheKey);
      if (hit && !isHtml(hit)) return hit;
      if (hit) await cache.delete(cacheKey);          // a rewrite got in here: drop it
      try {
        const res = await fetch(req);
        if (res.ok && !isHtml(res)) cache.put(cacheKey, res.clone());
        return res;
      } catch {
        return Response.error();
      }
    })());
    return;
  }

  if (req.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html')) {
    // The page: network first, the last good copy when the network is gone.
    // Keep standalone static pages separate so visiting /privacy.html cannot
    // overwrite the cached app shell at `/`.
    const cacheKey = /^\/(privacy|terms|pro|press)(\.html)?$/.test(url.pathname) ? url.pathname : '/';
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const res = await fetch(req);
        if (res.ok && isHtml(res)) cache.put(cacheKey, res.clone());
        return res;
      } catch {
        return (await cache.match(cacheKey)) ?? Response.error();
      }
    })());
  }
});
