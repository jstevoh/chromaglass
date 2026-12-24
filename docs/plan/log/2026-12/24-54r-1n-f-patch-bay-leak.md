# 54r-1n-f: a look change builds a handful of patch-bay options, not hundreds (not the leak)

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
A Go to soap-film added 1,927 options to the page; the other soak looks 353 to 1,303. That was the
first suspect for the leak, because the heap census found many small untyped allocations.

It is not the leak. The MacBook Pro arm at this branch's head (cd89ebb70, stream on, a look every
minute, ~/cg-scratch/leak-looks/fix/) grew WebKit Malloc 142 to 406 MB, about 12.6 MB a look,
against 11.4 MB a look without the change. The growth keeps its shape: one 70 to 85 MB step per
six-look cycle, near lava-lamp and the switch into ferro-paint, not spread over every Go. So this PR
ships as what it measures, a cut in the page's churn at every Go (options per Go, below), and the
leak stays open under 54r-1n-h.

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

The MacBook Pro arm is done (above) and the needs file is closed with it. The leak is per Go, not per
streamed frame, so it is show-critical whether or not the stream runs; its next suspects are the GPU
objects a look builds on entry and drops on leave (54r-1n-h).

## Found

- **54r-1n-f** (S, shipped here): a look change built every patch row's full Control list (about
  three hundred options a row); the list now holds one option until it is reached. Measured on the
  MacBook Pro, it does not stop the per-look growth (12.6 MB a look with it, 11.4 without).
- **54r-1n-g** (S, open): nativesoak always streams to its local listener. The show is live in the
  room on a projector, with no stream and no recording (the owner, 2026-12-24), so the soak that
  stands for the show needs a `--no-stream` arm that leaves the stream and recorder off.
- **54r-1n-h** (M, open, show-critical): the native app's WebKit Malloc still grows about 12 MB a
  look change and never frees it, in one 70 to 85 MB step per six-look cycle. Suspects, first: GPU
  objects built on a look's entry and destroyed on its leave (the back plate's FluidSimulation and
  the soap plate on soap-film, the loop ring, tank, glow and Faraday plates, particles), which
  WebKit may keep after destroy; MacBook Pro arms of two looks each (classic with lava-lamp, with
  ferro-paint) name the look. Then the DOM a Go makes: room film canvases, look thumbs, bead
  canvases.
