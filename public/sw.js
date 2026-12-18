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

/*
 * ── Two channels, one origin (13-train-5) ──
 *
 * chromaglass.art serves the reviewed Stable build at the root and the newest
 * merge's build under /latest/. Each build registers this same file from its
 * own folder with its own scope, so the origin can hold two workers: one at
 * '/', one at '/latest/'. Everything below is relative to BASE, the folder
 * this worker was registered for, so the Latest worker precaches and serves
 * only Latest's files.
 *
 * Two things a single-channel worker got away with that two cannot:
 *
 * - Scope does not stop a root worker from seeing /latest/. A page under
 *   /latest/ is controlled by the most specific registration, but on the very
 *   first visit there is none yet, and the root worker would answer the
 *   navigation and cache Latest's HTML under '/'. So the root worker leaves
 *   every path in OTHER_CHANNELS alone.
 * - Caches belong to the origin, not to a scope. The old activate deleted
 *   every cache that was not its own, which would make each channel's worker
 *   wipe the other's offline copy on every deploy. Each now deletes only the
 *   caches named for its own channel (see ownCache).
 */
const BASE = new URL(self.registration.scope).pathname;
const OTHER_CHANNELS = BASE === '/' ? ['/latest/', '/latest'] : [];
const CHANNEL_TAG = BASE.replace(/^\/+|\/+$/g, '').replace(/\//g, '-');
/** Is this cache one this channel's worker made (vite.config.ts names them)? */
const ownCache = (key) => (CHANNEL_TAG ? key.startsWith(`chromaglass@${CHANNEL_TAG}-`) : !key.includes('@'));

const MANIFEST_URL = `${BASE}precache-manifest.json`;
// Root-only services: the Mac show server's remote socket and Firebase's own
// reserved paths never belong to either channel's cache.
const NEVER = ['/remote-ws', '/remote-info.json', '/__/', MANIFEST_URL];
const SHELL_FILES = new Set([
  'intro-burst.svg',
  'intro-hub.svg',
  'intro-name.svg',
  'favicon.svg',
  'manifest.webmanifest',
  'icon-192.png',
  'apple-touch-icon.png',
].map((f) => `${BASE}${f}`));
const ASSETS = `${BASE}assets/`;
const STATIC_PAGE = /^(privacy|terms|pro|press)(\.html)?$/;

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
    // A file the host no longer has (a non-ok status, or the index.html
    // rewrite under a script, style or font URL) is skipped, not fatal. The
    // first version threw here, and `npm run offline`'s control 0d showed what
    // that costs: when a page meets a chunk the host has replaced, `startOver()`
    // wipes the store and reloads, the new worker's install meets the same gone
    // file, the whole install fails, and the visitor is left with no worker at
    // all ("workers 0") instead of one that holds every file that does exist.
    // That happens for real in the minute a deploy is spreading across the
    // CDN, when the manifest and the files can come from different deploys.
    // A fetch that *rejects* still throws: that is the network failing, not
    // the file being gone, and a failed install is retried on the next visit,
    // which is what we want on flaky venue Wi-Fi.
    await Promise.all(files.map(async (file) => {
      const res = await fetch(file, { cache: 'no-store' });
      const expectsHtml = file === BASE || file.endsWith('.html');
      if (!res.ok || (!expectsHtml && isHtml(res))) {
        console.warn(`[sw] precache skipped ${file}: ${res.ok ? 'HTML rewrite' : res.status}`);
        return;
      }
      await cache.put(file, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== VERSION && ownCache(key)) await caches.delete(key);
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
  if (OTHER_CHANNELS.some(p => url.pathname === p || (p.endsWith('/') && url.pathname.startsWith(p)))) return;
  // A worker under /latest/ owns nothing outside it (the root's films, the
  // legal pages): let the network, or the root worker's page, answer those.
  if (BASE !== '/' && !url.pathname.startsWith(BASE)) return;

  if (url.pathname.startsWith(ASSETS) || SHELL_FILES.has(url.pathname)) {
    // Immutable chunks, fonts and shell SVGs: cache first — never store a rewrite.
    const cacheKey = url.pathname.startsWith(ASSETS) ? req : url.pathname;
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

  if (req.mode === 'navigate' || url.pathname === BASE || url.pathname.endsWith('.html')) {
    // The page: network first, the last good copy when the network is gone.
    // Keep standalone static pages separate so visiting /privacy.html cannot
    // overwrite the cached app shell at BASE.
    const rest = url.pathname.slice(BASE.length);
    const cacheKey = url.pathname.startsWith(BASE) && STATIC_PAGE.test(rest) ? url.pathname : BASE;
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
