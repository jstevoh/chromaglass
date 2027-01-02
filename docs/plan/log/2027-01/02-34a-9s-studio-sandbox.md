# 34a-9s: the Cartridge Studio page names no AI, and a loaded cartridge runs behind a wall

Ships: 34a-9s

The review of the week's merges (2027-01-02) found two things on the public page
`public/cartridges.html`, live on Latest since 2026-12-30.

**The words.** The page named AI and three assistant products on a site that never mentions AI:
eleven lines across four of the page's files, and the tab "AI Prompt" as a browser draws it. The tab is now
"Format Brief" (the same text, reworded as a description of the format), the button "Copy the
Format Brief", the default author "Unnamed maker", and the kit file's header names no product.
`npm run studiopage -- --node`: 11 lines hit before, 0 after; the list is tried first on the
lines it was written for.

**The code.** The Studio ran the `code` of any imported `.cgcart.json` with `new Function` in
the page, on the app's own address, where the licence and the shows are kept in the browser's
storage. A cartridge is a file made to be passed round. Measured on main with the check's
hostile cartridge, imported through the page's own Import door: its first picture sent the
whole tab to another address, and the counting server was reached four ways (a fetch, a socket,
the moved tab, a new window); the same code in a same-origin frame reads the storage, the
cookies and the parent's document.

Now any 2D code that is not a starter exactly as shipped runs in a hidden frame made by
`public/cartridges/sandbox.mjs`: `sandbox="allow-scripts"` alone (an origin of its own, so no
storage, cookies, parent or top address), a document made from `srcdoc` whose policy is
`default-src 'none'` (so nothing is fetched), a private message channel, and the picture handed
back as a bitmap that the page draws. What comes back is never believed: anything that is not
the bitmap it asked for ends the frame. A frame that stops answering for 3 s is dropped. After:
all nine attempts refused, 0 requests at the server, the tab still the Studio, 37 of 37 lines.
Two controls keep that honest: with `allow-same-origin` the same code reaches all six of the
page's things, and with the policy taken out its beacons arrive.

## Found
- **34a-9s** (S, open): the Studio's wording and the frame for loaded 2D code, as above.
  Check `npm run studiopage` (Chromium; `-- --node` for the words and the source alone).
- **34a-9s-2** (S, open): "Push to Lamp" posts to `http://<host>/api/cartridges`. Nothing in
  the repository answers that path, and from the https site a browser refuses the request as
  mixed content, so on chromaglass.art the button can only show its "could not reach" line.
  Read in the code, not run. Build the handler with the Lamp, or take the button out until then.
- **34a-9s-3** (S, idea): run the cartridge in a worker inside the frame, drawing on an
  OffscreenCanvas. A loop that never ends stops the page's pictures in any browser that gives a
  sandboxed frame no process of its own; Chromium gives it one (measured: 31 pictures in half a
  second while the frame spun), Safari and Firefox were not measured, and there the page would
  stall as it did before this change. A worker can be ended from outside in every browser.
- **34a-9s-4** (S, open): the site's Report-Only policy cannot be enforced as it stands with
  this page on it. Tried once by serving it enforced: the Studio's first load never reached
  "Valid" (not traced further). A frame made from `srcdoc` inherits its parent's policy, so
  the frame's `unsafe-eval` and the schema's parse line would need a place in it too. Whoever
  enforces that policy runs `npm run studiopage` first; it serves the page with `firebase.json`'s
  own headers, so it goes red on that pull request.
- **34a-9s-5** (S, open): an imported shader still runs on the page's own GPU context. It can
  reach nothing (GLSL has no storage and no network) but a heavy one can hold the tab's frame.
  No limit and no check.

## Notes
- **34a-10**: `loadLiveCartridge` in `src/lib/cartridgeBridge.ts` still has no caller. The review
  asked to settle it; it stays, untouched here, for the work that makes the app load cartridges.
- **34a-9**: `schema.mjs` keeps one `new Function` line. It parses a 2D cartridge's code for a
  syntax error and throws the function away (never kept, never called; the kit's validators
  lean on it under Node). The check lets through that one shape, once, in that one file.
