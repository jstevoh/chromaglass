# 54r-1n-f: a look change builds a handful of patch-bay options, not hundreds

Ships: 54r-1n-f

The held native cut (1.3.3247 at 2e5ac5a) failed its soak on memory: WebContent grew about 190 MB
an hour against a bar of 50, with the page plate and a look change every six minutes. On the
MacBook Pro at 4a9e799 two 20-minute arms split it: with a look every minute WebKit Malloc went
134 to 373 MB (about 11 MB a look, never handed back), and with no look changes it stayed near flat
(143 to 151). Chromium in the cloud, driven through the same Gos with GPU objects, listeners and the
JS heap counted after collection, stayed flat. So the growth rides the look change, and it is held
on WebKit's side.

What a look change does to the page: lookFade.ts `crossfadePatches` holds the union of both looks'
patches through the four-second fade, so patch rows appear and go at every Go. Each row's Control
list built every target the app has, grouped by section, about three hundred `<option>`s a row.
A Go to soap-film added 1,927 options to the page; the other soak looks 353 to 1,303. Chromium frees
those nodes; WebKit's allocator keeps the pages they lived on, which matches the many small untyped
allocations the heap census found.

The change: a row's Control list is its own component, `settings/ControlSelect.tsx`. Until someone
reaches it (a pointer press or keyboard focus) it holds one option, the one it shows; reaching it
builds the whole grouped list in the same event (`flushSync`), before the browser opens the menu.
Rows are keyed by their place, so a fade that swaps one look's rows for another's keeps the row's
nodes instead of making new ones. Options a Go adds, before and after:

| Look | Before | After |
|---|---|---|
| soap-film | 1927 | 146 |
| oil-and-water | 1284 | 109 |
| chemical-clock | 353 | 47 |
| lava-lamp | 980 | 88 |
| ferro-paint | 1303 | 104 |
| classic | 965 | 74 |

`npm run golookdom` (new, browser shard) builds the app, makes every soak Go through `?debug`'s go
hook, counts what each adds, and checks that an unreached list holds one option, that a pointer press
alone builds the full list (298), and that keyboard focus does too. On the old code it fails seven
lines. `panel` now reads the grouped list where it is drawn (ControlSelect.tsx), moved with the rest
of the bay's checks into panelSections.mjs; `qa`'s patch step moved into qaDesk.mjs and focuses the
list first, as a person does.

This may not be the whole 11 MB a look: the MacBook Pro arm at this branch's head decides it
(docs/plan/needs/54r-1n-f-mbp.md). The growth is per Go, not per streamed frame, so it is
show-critical whether or not the stream runs.

## Found

- **54r-1n-f** (S, shipped here): a look change built every patch row's full Control list (about
  three hundred options a row), and the native app's web view kept the memory; the list now holds
  one option until it is reached. Its MacBook Pro arm is owed (docs/plan/needs/54r-1n-f-mbp.md).
- **54r-1n-g** (S, open): nativesoak always streams to its local listener. The show is live in the
  room on a projector, with no stream and no recording (the owner, 2026-12-24), so the soak that
  stands for the show needs a `--no-stream` arm that leaves the stream and recorder off.
- **54r-1n-h** (M, open): if the MacBook Pro arm still grows per look after this, the next suspects
  are other nodes a Go makes and drops: the room's film canvases (RoomFilmSections.tsx), the video
  shelf, the mixer's analyser, the draw screen and the band strip, the patch rows' Feature lists, and
  the panel re-rendering every frame of the fade.
