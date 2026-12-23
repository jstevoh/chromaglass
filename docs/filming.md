# Which app to film in

The owner asked (2026-12-22) whether filming uses the difference between the hosts on purpose.
It did not, as a rule anyone wrote down: every filming harness opened Chromium, and the
release train's before/after named no app. This page is the rule. Every film is made on the
MacBook Pro unless the point is a lower-end Mac (the Air), and the page that shows a film says
which app and which Mac made it.

## What differs between the hosts

All three draw the same WebGPU engine (one solver for web, phone and Mac), so how the liquid
moves is the same in each. What differs is what happens around the solver:

| | Native Mac app (`mac/`) | Electron desktop app | Chrome / Playwright Chromium |
| --- | --- | --- | --- |
| Plate on screen | Metal plate (DawnPlate), MetalFX upscaling | WebGPU canvas | WebGPU canvas, browser compositor |
| Colour | Display P3, HDR (rgba16float, extended range) | sRGB | mostly sRGB |
| Recording | engine-side takes, HDR when the plate is rgba16float | the page's recorder | the page's recorder |
| Speed | fastest; no browser around the page | close to native | the browser costs frames |
| Who sees it | Mac customers from Gate A (about 01-10); Electron goes in late January | the 12-30 rehearsal only | website visitors |

## Which job goes where

- **Anything judged on colour, light, HDR, smoothness or the Metal plate** (owner's-eyes
  before/after on a look, the release train's before/after, show footage): the native app.
  That is the app customers get, and P3, HDR and the Metal plate exist only there. Until
  Gate A, a film for the 12-30 rehearsal is made in Electron, the app that show runs in.
- **Physics-only before/after** (how a liquid flows, folds, drains, fingers): either host
  shows the same motion. Chromium on the MacBook Pro is fine and is what the harnesses
  drive today; say so on the page, and do not judge colour from it.
- **How the website looks**: Chrome (and Safari for WebKit). That is the point of the film.
- **Pacing, latency and jitter readings** (`npm run jitter`, `smooth`, `film`'s Record-button
  takes): they measure the host they run in. Chromium numbers say how Chromium paces; launch
  numbers come from the native app.
- **Site and YouTube films** (`npm run sitefilms`): the Song film steps the solver one frame at
  a time, so no frame is dropped in any host and the browser's cost never reaches the film. They
  are rendered in Chromium, so they are SDR sRGB; that suits the website. An HDR, P3 film for
  the channel would come from the native app's engine-side take (PLAN 13-native-film-2).

## What does not exist yet

No harness drives the native app through a film (PLAN 13-native-film-1): `film.mjs`, `sitefilms.mjs`, `jitter.mjs`,
`smooth.mjs` and `clipApp.mjs` all open Chromium (`scripts/chromium.mjs`). Until one does, a
native film is made by hand on the MacBook Pro: open the look in the native app, Record (a take),
and run `npm run watch` on the file.
