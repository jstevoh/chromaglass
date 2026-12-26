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

## Filming from the native app

`npm run nativefilm` (PLAN 13-native-film-1) films the native app's own plate on the MacBook Pro,
frame-stepped: it builds the page, the Dawn helper and a debug build of the app, opens the look
(`-- --look classic --seed 5`), and records `--seconds` of film at `--fps` (60 by default) after
`--warm` seconds of show. Each frame is one step of a fixed show clock, drawn and handed to the
encoder as it is drawn however long that takes, so the take has no dropped or doubled frame and
moves exactly as the show would at that rate. The take is the engine's own surface: HEVC Main 10,
BT.2020 primaries, HLG (`--sdr` for H.264 BT.709). It checks the frame count, rate and colour tags
with ffprobe and, with `--watch`, runs `npm run watch` on the take. Run it under maclock.

The page's own show clock is stepped with the helper's (13-native-film-1c): the app tells the
page the film's rate and steps it to each frame before that frame is drawn, so what the page
times (Evolve's drift, the look fades, the sequencer, a song show's cues, the glides) moves on
the film's clock, and a four-second fade is four seconds of film however long the film took to
make. Frames are asked as fast as the helper draws them and the encoder takes them, not one a
refresh of the wall (1f), so a film is no longer held to the page-mode wall's rate. `--film
<movie>` puts a film under the plate; in a stepped film its frames are read in order and named
by the show time of the frame they go under (1e). The run prints how fast the film was made.

What it does not do yet: a stepped take has no sound (the encoder is not fed in real time, so
the Mac's sound would not line up); the wall draws what the encoder is given, so the screen runs
at the film's pace while it records; and a few things on the page still read the wall: the
desk's own film beside the plate, the music's song position, and a press held on a pad (PLAN
log 2026-12-23 native-film-step). The cloud halves are `npm run helperstep` (the helper's clock)
and `npm run macstep` (the page's).

## Filming looks to a song in the native app

`npm run appfilm -- --jobs films.json --songs <dir> --out <dir>` (PLAN 59-24) is the way to film
looks that will be judged against each other. It opens the native app on each look and has it make
its own Song film: the show steps by the film's clock, hears the song at that clock and draws every
frame (`--size 2560x1440 --fps 60` unless told otherwise), with the song in the file. Rating rounds
are filmed this way on the MacBook Pro, never with the Record button in a browser and never on the
Air (the owner, 2026-12-23). It holds the film lock for the run and keeps the films already made. A film that is black, silent, the
wrong length or size, or that flickers (two or more pictures shown by turns, read in three runs of
fourteen frames, 59-19j) is a FAIL and is left as `<id>.part.mp4`.

A job may carry `set`, `pull` and `cords` (PLAN 59-38): settings laid over the look, cords taken
out (`"snareHit>areaPress"`, the reading and what it moves) and cords added, laid as a hand on the
desk lays them before the film's clock starts. That films a change before anyone writes it into a
look, and films a look's before and after from one build, so the cord is the only difference.

`npm run beatlock -- a.mp4 b.mp4` reads such films for whether the picture moves on the beat and on
the clap (PLAN 57-4): the film's own sound through the show's ear for where the hits are, and how
far the picture was carried in the 0.2 s after each against the 0.1 s before it, a row a film.
1.00x is a picture that does not know the hit happened. Carried means a slide, solved in each small
window with the brightness let go: a lamp that flashes, or dye that thins under a palm and moves
nowhere, reads 1.00x, where a plain frame difference reads it as movement. Beside each number is
how many hits it is over and how much of what those hits change is a slide: three quarters or
more is liquid pushed, under a third is change that is not movement (new dye landing, rims that
blink), and the film is for the eye. `clap over beat` is the clap's number over a plain kick's,
for a song where a kick lies under every clap, and the last column is how far the film carries
its picture over the whole of it. A film with too little in it to follow, or too few hits heard,
is refused with the reason. `--track` prints the movement frame by frame round a hit, `--json`
the numbers. It needs only ffmpeg, so it runs anywhere the films are; with no films it checks
itself on films it draws (about a minute).

## What does not exist yet

`film.mjs`, `sitefilms.mjs`, `jitter.mjs`, `smooth.mjs` and `clipApp.mjs` still open Chromium
(`scripts/chromium.mjs`): native jitter and smoothness readings are PLAN 13-native-film-3, and an
HDR, P3 YouTube film from the native take is 13-native-film-2.

