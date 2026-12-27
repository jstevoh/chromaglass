# 61c-1: an add-on starts in the native Mac app, and its worker is held to the rule
Need: mac
Mac: any
Item: 61c-1
Run: echo 'Not run. This reading is taken by hand, see its need file.'; false
Waits: whether WebKit holds a worker to the Content-Security-Policy sent with its own file, as Chromium does
Added: 2026-12-26

The app will not run an add-on unless the browser refuses its worker the network, which the show server
asks for by a header on that one file (`ADDON_CSP`, `server/addons.js`). Measured in Chromium only
(`npm run addons`), and the native app's page is WebKit's.

By hand, before 61c-2's panel ships: the native app from main with Home or Pro, its page opened with
`?debug`, and in the page's console

    __cgAddons.on({ id: 'try', name: 'Try', source: "function tick() { send({ type: 'tilt', x: 0.3, y: 0 }) }" });
    setTimeout(() => console.log(JSON.stringify(__cgAddons.now())), 2000);

`"state":"on"`, and the plate tilts: nothing more to do. `"reason":"unsealed"`: WebKit does not hold the
worker to it, so add-ons do not start there (nothing is unsafe) and 61c-2 needs another way, such as a
worker made inside a page that is held. Turn it off with `__cgAddons.allOff()`.
