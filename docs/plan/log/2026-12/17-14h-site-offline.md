# 14h: the site works offline

Ships: 14h

Made the web build keep working when the connection drops mid-show:

- **Precache manifest and versioned cache (`vite.config.ts`, `public/sw.js`).** A build plugin now emits `precache-manifest.json` with every chunk, stylesheet, worker, self-hosted font and opening shell asset alongside a content hash, and stamps that hash into `dist/sw.js` as `VERSION`. At `install`, the service worker fetches the manifest and precaches every entry while still rejecting Firebase Hosting's 200 `text/html` rewrites under non-HTML paths; at `activate`, it drops older caches. Standalone static pages (`/privacy.html`, `/terms.html`, `/pro.html`, `/press.html`) are cached under their own path so visiting them never overwrites `/`.
- **Safe chunk-failure recovery (`src/main.tsx`).** `startOver()` now verifies `navigator.onLine` and a live `fetch('/?cg-online-check=…')` (which `public/sw.js` lets straight through to the network) returning 200 HTML before unregistering the service worker or deleting caches, so an offline chunk failure never wipes the local show.
- **Self-hosted fonts (`src/index.css`, `src/fonts/`).** Replaced the dropped Google Fonts `@import` after `@custom-variant` with `@font-face` declarations pointing at bundled Geist and Geist Mono variable `.woff2` files (SIL OFL 1.1) so Vite emits them under `/assets/` for offline precaching without breaking the Mac app's offline network guard.
- **Lyrics timeout and quiet fallback (`src/lib/lyrics.ts`).** `fetchLyrics` returns `null` immediately when `navigator.onLine === false`, bounds requests with an 8 s `AbortController` timeout, and falls back quietly to `null` without `console.warn` noise.
