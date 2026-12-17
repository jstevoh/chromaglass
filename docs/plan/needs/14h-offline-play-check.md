# 14h: offline play check in the browser
Need: check
Item: 14h
Waits: check owed: offline play (14h)
Added: 2026-12-17

Add the browser check (for example extending `npm run sw`) that loads the built site with the
service worker in control, goes offline, opens `/?cast=true` and `/?remote=1` and reloads to
confirm the show and phone remote keep rendering, self-hosted Geist fonts are loaded, and an
offline chunk failure leaves the service worker and caches intact.
