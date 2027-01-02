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

Now any 2D code that is not a starter exactly as shipped runs behind two walls made by
`public/cartridges/sandbox.mjs`. The first is a hidden frame: `sandbox="allow-scripts"` alone
(an origin of its own, so no storage, cookies, parent or top address) and a document made from
`srcdoc` whose policy is `default-src 'none'` with one opening, a worker from a blob (so nothing
is fetched). The second is a worker that the frame starts from this file's own text: the
cartridge's code runs only there, draws on an OffscreenCanvas kept between pictures, and hands
each picture back as a bitmap over a private message channel for the page to draw. What comes
back is never believed: anything that is not the bitmap asked for ends the frame. A worker that
stops answering for 3 s is dropped with its frame.

The first cut ran the code in the frame's own document. The one review pass of the check found
two ways out of that: the frame can send itself to another address (a policy in a document says
nothing about where that document goes next, so the request left), and a frame has WebRTC, which
sends packets no policy line governs. A worker has no document, window or address to move and no
WebRTC, and it inherits the frame's origin and policy. It also spins in a thread of its own, so a
loop that never ends cannot stall the page in any browser. The cost: a cartridge's 2D code has no
`document`; a second canvas is `new OffscreenCanvas(w, h)`, and the Format Brief now says so.

After: the hostile cartridge's eight reads are all refused (storage, cookies, the parent's
document and storage, the top address, a database, WebRTC, a fetch), its socket, script, moves
and new window never arrive, 0 requests at the server, the tab still the Studio, 42 of 42 lines.
Three controls keep that honest: the same code run in a page reaches all of it and its beacons
arrive; through the frame with `allow-same-origin` it reaches the app's database; with the policy
taken out its fetch, socket and script arrive. Chromium only: Safari and Firefox were not run.

## Found
- **34a-9s** (S, open): the Studio's wording and the frame for loaded 2D code, as above.
  Check `npm run studiopage` (Chromium; `-- --node` for the words and the source alone).
- **34a-9s-2** (S, open): "Push to Lamp" posts to `http://<host>/api/cartridges`. Nothing in
  the repository answers that path, and from the https site a browser refuses the request as
  mixed content, so on chromaglass.art the button can only show its "could not reach" line.
  Read in the code, not run. Build the handler with the Lamp, or take the button out until then.
- **34a-9s-3** (S, open): a 2D cartridge that leaned on `document` (a second canvas made with
  `createElement`) or on the page's own typefaces no longer has them: its code runs in a worker,
  where `ctx.font` falls back to a system face. The starters as shipped still run in the page and
  keep theirs; an edited copy of the one starter that writes words draws them in the fallback.
  Hand the worker the page's font files if a maker asks.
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
