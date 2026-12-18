# 14h: the site works offline

Ships: 14h

Made the web build keep working when the connection drops mid-show:

- **Precache manifest and versioned cache (`vite.config.ts`, `public/sw.js`).** A build plugin now emits `precache-manifest.json` with every chunk, stylesheet, worker, self-hosted font and opening shell asset alongside a content hash, and stamps that hash into `dist/sw.js` as `VERSION`. At `install`, the service worker fetches the manifest and precaches every entry while still rejecting Firebase Hosting's 200 `text/html` rewrites under non-HTML paths; at `activate`, it drops older caches. Standalone static pages (`/privacy.html`, `/terms.html`, `/pro.html`, `/press.html`) are cached under their own path so visiting them never overwrites `/`.
- **Safe chunk-failure recovery (`src/main.tsx`).** `startOver()` now verifies `navigator.onLine` and a live `fetch('/?cg-online-check=…')` (which `public/sw.js` lets straight through to the network) returning 200 HTML before unregistering the service worker or deleting caches, so an offline chunk failure never wipes the local show.
- **Self-hosted fonts (`src/index.css`, `src/fonts/`).** Replaced the dropped Google Fonts `@import` after `@custom-variant` with `@font-face` declarations pointing at bundled Geist and Geist Mono variable `.woff2` files (SIL OFL 1.1) so Vite emits them under `/assets/` for offline precaching without breaking the Mac app's offline network guard.
- **Lyrics timeout and quiet fallback (`src/lib/lyrics.ts`).** `fetchLyrics` returns `null` immediately when `navigator.onLine === false`, bounds requests with an 8 s `AbortController` timeout, and falls back quietly to `null` without `console.warn` noise.

## Notes

- **14h** Finished by a re-carry PR. `npm run offline` with no owed lines failed one control on this branch: 0d, a chunk the host has replaced while online, ended with "workers 0". `startOver()` wiped the store and reloaded, the new worker's install met the same replaced chunk (index.html with a 200), and the all-or-nothing precache threw, so no worker installed at all. The install now skips a file the host no longer has (non-ok, or HTML under a script, style or font URL) and still throws when the fetch itself rejects, so a flaky network retries the install on the next visit. Before: 6/7 (0d `workers 0`). After: 7/7 (0d `workers 1`), with `--owed=chunks,font,keep` taken out of its run line.
- **14h** The browser check the needs file asked for now exists as `npm run offline`; the needs file is narrowed to the one gap left (cast and remote routes reloaded offline).
