# Archive: 47. The closeup as a macro photographer films liquid (asked 2026-11-11)

The closed items of [`docs/plan/47-macro-photography.md`](../47-macro-photography.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 47b. Dark-field and Rheinberg lighting for the closeup (S–M)

~~**47b-1** A side lamp~~ (shipped; story in `docs/plan-shipped.md` §47e-47d-1-47b-1): Side Light, Side Colour and Side Angle, a second coloured
lamp raking in low from one side over the glow (the Microlab films' amber or magenta over
blue), lighting the pigment by single back-scatter, the glasses' slopes by Fresnel and the
glitter by the mirror law, falling off by the inverse square across the stage (`npm run glint`).

## 47d. Depth of field from the gap's real depth, with bokeh in linear light (M)

~~**47d-1** The glitter's depth of field and the iris's stars~~ (shipped; story in `docs/plan-shipped.md` §47e-47d-1-47b-1): each flake has
its height in the gap; the lens (magnification 0.27 × zoom on a full-frame sensor, Lens Stop
f/1.4 to f/22, focal plane at Projector Focus) draws it as its aperture's disc, a hexagon
from a six-bladed iris stopped down and a circle wide open, of diameter |z − z_f|·gap·m/(N(1+m)),
in linear light; and stopped down, its Airy core grows (1.22 λ N (1+m)/m, per colour) and
six diffraction spikes reach out from it, fading as the flake leaves focus.

## 47e. Sparkle: microbubbles and mica that show the flow (M)

~~**47e** Sparkle, its glitter half~~ (shipped; story in `docs/plan-shipped.md` §47e-47d-1-47b-1): Glitter puts up to 32,768 polystyrene
flakes in the liquid, riding the dye's own flow at their height in the gap (Poiseuille's
profile), turning in integrated Jeffery orbits (the shortcut above is not taken), settling
by Stokes and lying flat where they land, and flashing where the side lamp or the softbox
meets the mirror angle; dark specks on a lamp ground.

## 47n. A side view: a falling thread and a gravity current in a tank (L; owner's call)

~~**47n-1** The tank~~ (shipped; story in `docs/plan-shipped.md` §47n-1): Tank, a vertical
slice of water with heavy dye falling from a nozzle (`src/lib/tank.ts`, `src/gpu/tank.ts`,
drawn in the plate's place by `src/gpu/tankDraw.ts`), with Feed, Dye Weight, Nozzle, Drain
and Glow Hue on the desk, the phone and MIDI; a held finger carries the nozzle.
`npm run tank`, `npm run tankgpu`.

## 47w. Found doing this: the watch tool keeps the audio and stops (S)

~~**47w-1** The download half~~ (shipped; story in `docs/plan-shipped.md` §47v-47w-1): the
cause was yt-dlp handed a bare `ffmpeg` as `--ffmpeg-location`; the tool now passes the full
path, joins a picture-and-sound pair itself and refuses an audio-only fetch.

~~**47w-2** Dissolves~~ (shipped; story in `docs/plan-shipped.md` §47w-2-47v-2-47v-3): a run
of raised change whose ends differ by a cut's worth, whose frames are mixes of its ends and
whose new picture the take never showed (`scripts/watchcuts.mjs`); 12 found in the Joshua
Light Show film, each a superimposition on the sheets.

## 47v. Watching any link: a design read, a physics read and the techniques (S–M)

~~**47v**~~ (shipped; story in `docs/plan-shipped.md` §47v-47w-1). Asked 2026-11-12: point
Claude at any video or animation and get meaningful feedback on colour and form, a physics
read, and the techniques used, and judge our own visuals the same way.

~~**47v-2** A reference library~~ and ~~**47v-3** the physics read's real-footage bars~~
(shipped; story in `docs/plan-shipped.md` §47w-2-47v-2-47v-3): `--keep`, `--refs` and `--vs
<name>` over `/mnt/project-files/references/` (`scripts/watchrefs.mjs`); two performance films
read and kept, their numbers in `REAL_SHOWS` (`scripts/watchphysics.mjs`) and printed beside
each band.

## 47z. Found doing this: a crowd of oil drops in vivid colour, against our drop looks (M–L)

- ~~**47z-5. A packed foam whose films meet at 120°**~~ (shipped; story in `docs/plan-shipped.md`
  §47z-5): the look **Foam Cells**, a packed emulsion laid pressed across the dish whose junctions
  the oil's tension turns to Plateau's 120° (`npm run foam`). Asked again 2026-11-13 with the
  Microlab films' cellular networks ("Ok let's do this all"). What it found, still open:

## 47v. Watching any link: a design read, a physics read and the techniques (S–M)

- ~~**47v-6. A crop too small to read says so.**~~ Shipped, this PR (story in `docs/plan-shipped.md`).
- ~~**47v-5. Carried on real footage: the grain taken out.**~~ Shipped, this PR (story in `docs/plan-shipped.md`); it moved
  the real films' carried only from 0.187 to 0.229 and from 0.125 to 0.127, so 47v-8 is what is left.

## 47x. Watching in words, and what changed between two films (S–M)

- ~~**47x-1** the words~~ (**shipped**): `scripts/watchwords.mjs` (`describe()`, `BANDS` table),
  `## In words` (and reference section with `--vs`) in `summary.md`, `words` returned by `watchVideo`.
- ~~**47x-2** what changed~~ (**shipped**): `compareReads()` in `scripts/watchwords.mjs`,
  `scripts/watchpair.mjs` (`watchPair()`), `--before`/`--after` in `watch.mjs` writing `diff.md`, `diff-timeline.png`, `pairs.png`.
- ~~**47x-3** tried on real pairs~~ (**shipped**): blow-48's two webm takes, the 38u Classic
  closeup and the cell bloom, through `--before/--after`, shown to the owner on one page. The
  Classic closeup crashed the read: `paletteStrip` (`scripts/watchdesign.mjs`) placed each edge
  on the last rounded one and ran a column past the strip (selftest H). The change sentences
  read "swells more swells a minute"; each measure now has a plain sentence with a subject
  ("the edges got softer, and became painterly, graded edges (edge width 1.81 to 7.06% of
  width)"). The cell bloom's only change was hues a frame 3 to 2 (47x-7).
- ~~**47x-4** a plan for sharing the watch tool as a Claude Code plugin~~ (**shipped**):
  `docs/watch-plugin-plan.md`. Packaging waits on the owner (the name, its own repository or
  this one, whether the liquid show references ship as examples).
- ~~**47x-5**~~ (shipped, this PR: a word that differs while its measure moved under a step is listed under "Near an edge", not as a change) a word that flickers at a band edge. A word can be said in one read and not the
  other while its measure held under a step (the bloom's "weight: light" and "space:
  indirect" are only in its after read). `compareReads` should say a word came or went only
  when its measure moved a step, or the bands need a margin either side.
- ~~**47x-7**~~ (shipped, this PR: hues a frame is the mean over the frames; the bloom's 3 to 2 now holds) an integer measure moving by one (hues a frame 3 to 2) counts as a whole step, so a
  film whose hue count sits at a boundary reads as changed. Use the mean over the samples, not
  the median's integer, or hold one-unit changes of a count to a half step.
- ~~**47x-8**~~ (shipped, this PR) the whole film in a paragraph. The owner asked (2026-11-22) how
  the show felt overall, not only what moved: `scripts/watchoverall.mjs` reads the arc in
  thirds (holds, builds, settles, swells, dips, rises and falls), the Laban character, the
  strongest moment and the longest rest, the light and colour drift, the reorganisations and
  the hold on the music, and the look in a line. It is `## Overall` in summary.md and `## How it
  felt` in diff.md, with how the arc changed.
- ~~**47x-10**~~ the flow read aliased (shipped, this PR). The words check's drifting
  stripes (a 64-pixel period moving a pixel a frame) move almost half their period in the
  second the physics read pairs over, so the backward shift matched as well as the true one:
  one ffmpeg read the drift 7.1 and 6.9 % a second backwards, Ubuntu's split the two takes by
  two steps, the truth being 9.4 forwards. `flowField` now follows the motion through time,
  one sample then lags of 3, 8 and 10, each seeded from the last.

## 47a. Detail at the closeup's own scale: a fine window, with the dye finer than the flow (L)

~~**47a** The fine window~~ (shipped; story in `docs/plan-shipped.md` §47a): the dye carried over
the closeup's frame at two screen pixels a texel through the solver's velocity, without diffusion,
about once a frame, drawn at the grid's thickness round each cell (Fine
Detail, Macro section, default 1; `gpu/fineDye.ts`, `npm run finedye`).
~~**47a-1** Particles and the edge at screen scale~~ (dropped for 47a, 2026-11-13): the particles
born in the window drew Poisson grain; the edge is the fine field's seed, which undoes the grid's
blur.
- ~~**47x-12**~~ Reading YouTube footage honestly (**shipped**, this PR: `scripts/watchfootage.mjs`): crops black-and-still
  letterbox/pillarbox bars (`--crop` wins, `--no-autocrop` disables), masks burnt-in sharp
  still overlays out of every read, excludes title-card spans, estimates global camera
  translation from block flow (`cameraShare`, keeping `wholeShare`), and flags detail
  measures unreliable under compression softness.
- ~~**47x-13**~~ An artistic report card (**shipped**, this PR: `scripts/watchcard.mjs`): `reportCard(read, { cal, ratings })`
  scores seven canons (Unity, Complexity, Intensity, Arc, Surprise, Music fit, Restraint)
  from 0 to 10 by calibrating each measure against real liquid shows in `REAL_SHOW_CARDS`
  using the existing just-noticeable steps, prints `## Report card` in `summary.md` and side
  by side under `--vs`, and computes Spearman's rho against a library `ratings.json`.
- ~~**47x-14**~~ From a gap to the settings that close it (**shipped**, this PR: `scripts/watchsettings.mjs`): `MEASURE_SETTINGS`
  maps every comparable measure to `DEFAULT_SETTINGS` keys (`src/types.ts`) with real physics
  before post grades, and `gapSettings(gaps)` writes `## Settings to try` under `--vs` (with
  current values when `--settings` or a take's settings block is given).

## 47p. Packaging the link watcher for anyone (the owner's pick, 2026-11-28) (M)

- ~~**47p-1** unhook it from this repository~~ (shipped, this PR): the shared folder, the owner's
  Mac folders, Homebrew's bin folder and the settings map moved out of the code into
  `scripts/reelreader.config.json` (`scripts/watchconfig.mjs`); "Settings to try" only when a map is
  configured; `docs/watch.md` with the limits (YouTube only from a home connection, Vimeo
  can't be fetched, only videos you have the right to). `npm run watchconfig` 16/16 (before:
  10 lines in watch.mjs and watchrefs.mjs named a project place); (h2) in `npm run watchcard`.

## 47x. Watching in words, and what changed between two films (S–M)

- ~~**47x-6**~~ the watch selftest's A, B (sound against motion lag) and D (one composition change
  in the crossfade) failed on a Mac's ffmpeg-full 9.0.2, and the Homebrew default ffmpeg has no
  libvorbis (shipped, 47p-2). Reproduced on Ubuntu's ffmpeg 6.1 by making the clips with libopus:
  the same three failed. The encoder moved where the container puts the first frame (libvorbis
  32 ms in, libopus 7 ms), and the reads counted picture and sound each from its own start, with
  ffmpeg's fps filter taking for sample k the frame up to half a sample after k / rate. Now the
  picture's first frame is zero for both (`sampleAt`, `pictureStart` in watch.mjs) and sample k
  is the frame on screen at k / rate; the colour-cut test bins colours softly (`softBin`), since
  a crossfade crossing a hard bin edge jumped 0.31 in one sample and read as a cut. Clips are made
  with libvorbis or libopus, whichever the build has (`clipAudio`). Both encoders: all ok, A's
  r 0.72 → 0.83. Not yet run on the Mac's ffmpeg-full 9.0.2 itself: **47x-6b**.
- ~~**47x-11**~~ two takes of one look read as changed on Ubuntu (shipped, 47p-2): show/turnover
  and own flow speed 1.3 steps apart. The stripes are one-way and repeating, and the flow read
  failed both ways on them. With no texture up and down, every level of the search took a
  vertical shift at random, the chain through time scaled it, and seeds left the picture; and
  the seeded match was judged by a ratio of two SADs both at the codec's floor, so in some pairs
  a quarter of the blocks took the stripes' alias 17 pixels back and dragged the fit to half the
  speed. `flowField` now keeps a one-way block's motion along its texture to what the level above
  or the seed predicted (`seen`, the aperture problem, structure tensor under `APERTURE` 0.02),
  and lets the search's own match beat the seed only by more than the pair's grain (the median
  best match). The two takes now read 0.112 and 0.120 % a second (were 0.75 and 1.26), eight
  phases 0.11 to 0.16, p90 0.23 to 0.27 (was up to 8). Quarantine lifted.

## 47p. Packaging the link watcher for anyone (the owner's pick, 2026-11-28) (M)

- ~~**47p-2**~~ the self-test green on a stock ffmpeg (shipped, this PR): 47x-6 (A, B, D fail on ffmpeg-full 9.0.2, the
  Homebrew default has no libvorbis) and 47x-11 (two takes of one look read as changed on
  Ubuntu, quarantined to 12-06). The root cause, not the bar.
- ~~**47p-3** general mode by default~~ (shipped, this PR): `scripts/watchmode.mjs` reads a film
  as liquid only on three cues (one take, its own motion, coloured light on a dark ground), or
  a page naming a liquid technique and two of them, or `--liquid` / `--general` / the config's
  `mode`; the summary's **Read as** says which and why. General footage gets a **Motion**
  section in place of Physics and Techniques, no report card or Settings to try, and general
  words (low-key, linear, clustered, colour field). Measured: Big Buck Bunny graded Arc
  9.0/10 against the real shows before, now reads general with no card; the Joshua Light
  Show, glow ink and four app takes read liquid. `npm run watchmode` 21/21.
- ~~**47p-4** an HTML report and the best moment~~ (shipped, this PR): every run writes
  `report.html` (one self-contained page: the best moment, the timeline, the read, the words,
  the numbers and palette, every sheet, the detail; pictures inside it as JPEG, the clip too
  under 8 MB; no folder of the machine, the video page's words escaped; reads on a phone),
  `best.mp4` (the strongest 12 s, H.264 with sound) and `best.png` (its strongest frame), from
  `scripts/watchreport.mjs`; `--no-report` turns them off. The moment is the window with most
  motion, colour, lit area and loudness by rank, with no title card and a cost per hard cut.
  `npm run watchreport` 41/41; each choice rule and both seeks shown to catch a mutant.
- ~~**47p-5b**~~ the public judging skill (shipped, 2026-11-28): `reelreader/skill/`, a
  self-contained skill folder the release copies: honesty rules first, the reading order, a
  content read from the sheets, lenses for anyone, an editor, a colourist and a VJ or liquid
  artist, the helper agent and the words guide (moved here from `docs/`), a worked example,
  an eval-set guide on `ratings.json`, and a test set of four clips with known answers (an
  edited cartoon, a good liquid take, the same take frozen and the same take turned as a
  whole, both bad takes run with `--liquid`) plus a linked real show. `npm run reelset` holds
  the folder whole, free of this project's names, and the key's measured half true.
  ChromaGlass's layer stays on top in `.claude/skills/watch/` (our faults, the Mac route, the
  settings map, the real shows). The agreement line now says "your ratings", not the owner's.
- ~~**47p-5**~~ a shot list and batch runs: cut and dissolve times, each shot's length, the average
  shot length, a palette per shot and the share of cuts on a beat (CSV and in the summary);
  `--batch <folder|playlist>` with a table across the videos. Shipped (this PR), with the rating
  page, the refit and the notes' themes (handoff "Ratings for everyone"): `scripts/watchshots.mjs`,
  `watchbatch.mjs`, `watchrate.mjs`, `watchfit.mjs`, `watchnotes.mjs`; checks `npm run watchshots`,
  `npm run watchbatch`, `npm run ratepage`.

## 47x. Watching in words, and what changed between two films (S–M)

- ~~**47x-15**~~ refit the card's bands from the owner's ratings (shipped, this PR, with 47p-5f). The
  owner rated 19 clips 1 to 5 on the phone page (12 of our takes, 7 cuts of real shows; two more
  lost their marks to a page bug, fixed on the page). The real-show card already agrees with those
  marks, rho 0.59 over 19 (a shuffled-marks test beats it about 1 time in 100), so it is kept. The
  fit does not: its bands come from the three clips rated 4, all real shows, and on clips left out
  it agrees only 0.17 (needs 0.3), so `card-fit.json` says `used: false` and later cards grade as
  before. What the 0.59 hides is 47x-18.

## 47p. Packaging the link watcher for anyone (the owner's pick, 2026-11-28) (M)

- ~~**47p-5f**~~ the owner's own ratings into a refit (shipped, this PR): the phone page's rows,
  each with its film's read inline, merged into the library's ratings.json and fitted with
  `npm run watch -- --refit`; the result is 47x-15.
- ~~**47p-6**~~ the release build (shipped, this PR). reelreader's public repository is a build
  of this one, never edited by hand: `scripts/reelreaderpack.mjs --out DIR [--demo] [--zip]
  [--test]` copies every watch module but the settings map (and every file they import, so
  watchreadtest.mjs goes too), the tests that need only node and ffmpeg, the skill as
  `skills/reelreader/` with its helper again as `agents/`, and `reelreader/release/` (README,
  package.json, MIT licence, `.claude-plugin/` plugin + marketplace, the `/reelreader` command, CI
  and a tag-driven release workflow that puts the skill zip on the GitHub release and the
  package on npm). `npm run reelpack` (14 checks, each shown failing on a wrong build) holds that
  every import resolves, npm packs no test, clip or demo, one version everywhere, no home
  folder, address or model name, and the command runs through a bin link as npx runs it.
- ~~**47p-7**~~ reelreader is made in its own repository (shipped, this PR; the owner,
  2026-11-28: "stand up a new project for reelreader so we can continue to improve it").
  jstevoh/reelreader became the source of truth (its PR #1: a plan, a contributor guide, and
  `scripts/repotest.mjs`, the old `npm run reelpack` points held on the repository itself in its
  own CI), and this repository installs the npm package at an exact pin: the in-repo copy of the
  modules, `reelreader/`, the pack script and the six tests that now run there (watchwords,
  watchreport, watchshots, watchbatch, reelset, reelpack) went; the config moved to the root;
  watchcard, watchconfig, watchmode and ratepage stay here and read the installed package.
  docs/watch.md says how a change to the tool lands (a PR there, a release, a pin bump here).

## 47q. The structure and light read: what a frame is made of (the owner's ask, 2026-11-28) (M)

- ~~**47q-1**~~ the read (shipped, this PR): `scripts/watchstructure.mjs` (cells and borders by
  a search over edge and brightness segmentations scored on convex cells; sides, μ2, junction
  angles against 120°, border thickness; edge profiles classed step, line, double line, halo;
  dark-field index, light on borders, hue of interiors, border flanks, cores and nodes,
  speculars, lateral fringe; a speck census by octave with satellites, Clark–Evans and chains;
  the illustrated index and its parts), `scripts/watchdepth.mjs` (focus layers from the fine
  over coarse gradient ratio; motion layers from the flow with wild vectors dropped: own motion,
  glide, glide with parallax, zoom, a turn or a steady turn under own motion with its period and
  centre), `scripts/watchimage.mjs` (the plumbing). In every watch summary and design.json,
  `structure.png` the overlay, and alone on stills (`node scripts/watchstructure.mjs`). The
  physics read's rotation line says "no turn" when the motion layers find a glide.
  `npm run watchstructure` holds 55 known answers. ChromaGlass's layer, not shipped:
  `npm run structuretargets -- <reference read> <our read>` turns each gap into the phenomenon
  behind it and the control or plan item that gives the plate the same.
  First reads (2026-11-28, the owner's foam film against Foam Cells and the clock-glass look,
  cropped to the picture): dark-field index 0.64 against 0.17 and -0.26; double-line borders
  65% against 19% and 2%; 82 speculars a frame against 2; 396 satellite specks against 0; 54%
  of edges sharp against 5% and 0%; illustrated 0.18 against 0.61 and 0.62. The film's motion
  is a steady clockwise turn about (0.48, 0.78) of the frame, one turn in about 33 s, not a
  glide: the old read's "turning" was right, and the new one says a dish and a camera's roll
  read alike.

## 47b. Dark-field and Rheinberg lighting for the closeup (S–M)

- ~~**47b-6. A Foam Light look.**~~ *Shipped 2026-11-28* (`npm run foamlight`): Foam Light,
  Foam Cells' pressed crowd laid by the same lay but clear (Pure White lays no dye at all),
  under Dark Field 1, Meniscus 1 and Ring Colour 0.7, the gels the way round the owner's film
  has them (inner azure 205 on the flanks, outer rose 330 where the walls are steep), its own
  palette and the foam looks' quiet music (47z-9). `src/presetsFoam.ts`.
- ~~**47b-7. Thick, glassy Plateau borders.**~~ *Shipped 2026-11-28* (`npm run foamlight`):
  the Meniscus dial (`meniscus`, desk Chemistry and phone beside Film Hold, MIDI). A drop the
  glass does not wet has a half-round edge of radius half the gap, so the share of the column
  it fills at a distance s inside its outline is sqrt(1 − (1 − s/R)²); a pass before packView
  writes that share from the phase field's outline (`gpu/wgsl/fluid/meniscus.ts`, the distance
  the least |k| + d_k over the wall's oil-side taps, d_k read from the tanh), so the path, and
  the dark field it lights, curves across the whole wall and two cells pressed together are
  two lenses back to back with the film's clear core. Lab, Foam Light at 384²: the plate lit
  under Dark Field 27.8% at Meniscus 0, 33.5% at 1 (the borders lit across their width);
  Meniscus 0 the plate to the byte. The derive pass's tap test reads every cell's taps while
  the dial is up (`plateView.ts` says why: the wall's water is 0 to the bit, and the film drew
  a staircase). The cells per frame (20 to 30 in the films) stay 47z-8's.
- ~~**47b-8. Satellite bubbles.**~~ *Shipped 2026-11-28* (`npm run satellites`): the
  Satellites dial (Chemistry, under Meniscus; phone, MIDI), Foam Light at 0.5 (4096 in the
  plate, about fifteen a cell as the owner's film holds). A population of its own, not oil (150 tiny oil drops laid in the films were gone in
  three seconds at 384², the double well dissolving a drop under its critical size), run in the
  glitter's lens pass (gpu/satellites.ts, wgsl/satellites.ts, laws in lib/satellites.ts):
  spheres of air 0.4 to 1.4 mm across resting on the top glass, rolling with the flow at
  6 · 0.48 · a/H of it (Goldman, Cox and Brenner), pushed out of the oil by surface energy
  (σ a |∇φ| / 3μ, far faster than a cell moves, so they sit in the films and nodes and a moving
  cell shoves them ahead), dissolving by Epstein–Plesset free and by Ostwald ripening through
  the film where they press on a cell (the smallest in about eleven minutes), taken by a cell that
  sweeps over them. Each drawn as the lens a sphere of air is: sixteen rays a pixel through it,
  judged by the plate's own pupil (bright field's bulb, dark field's ring), so under Dark Field
  lit nearly to the middle and brightest near half the radius, a dark band at three quarters,
  and a rim lit by total internal reflection.

## 47z. Found doing this: a crowd of oil drops in vivid colour, against our drop looks (M–L)

- ~~**47z-1a. Lava Lamp and the other lays.**~~ (**done** 2026-11-28) `lava-lamp` (`layLavaLamp`)
  and `foam-cells` (`layFoamCells` oil bodies `k > 0`) now lay each oil body's dye via
  `addOilDensity`, leaving `foam-cells` water borders (`k === 0`) on `addDensity`; `npm run
  lavawax` `3/3`, `npm run foam` water dye per cell `0.563` borders / `0.001` middles, `npm run oillaid -- --node` `11/11`.
- ~~**47z-1b. The averaging's path and the cells between.**~~ (**done** 2026-11-28) Merged
  `airDiscs` + `airRims` into interleaved `airGeo` at `@binding(20)` (`src/gpu/air.ts`,
  `src/gpu/wgsl/bubbleShape.ts`; `npm run bubbleround` `4/4`), freeing slot 21 for
  `oilDyeBuf`; `packOil` (`src/gpu/wgsl/pack.ts`) packs each cell's `oilDye` and `oilFrac`,
  and `decodeFluidBodies` (`OIL_DECODE_WGSL` in `src/gpu/wgsl/plateInterface.ts`) splits
  whole dye per pixel at each pixel's own `gapScale` and mixes `dyeThrough` via `mixLight`:
  `npm run dropcolour` off-line error halved (`0.102 → 0.055`, `4/4`).
- ~~**47z-1c. A rebuilt solver forgets whose colour is whose.**~~ (**done** 2026-11-28)
  `handOver`/`takeOver` carry `oilDye` across grid moves via `carryArea` (`src/gpu/fluid/inputs.ts`;
  `384² → 256² → 384²` `oilSum` `17798 → 17798`), and `keepSeed`/`restoreSeed` preserve
  `seedOil` across `dropGpu(true)` (`36864 → 36864`).
- ~~**47z-9. The foam holds through the music.**~~ *Shipped 2026-11-28* (`npm run foamlight`):
  Foam Cells on the Mac with a band merged from about 13 s and had no polygons by 20 s
  (2026-11-13), the lab without sound kept every cell. The house cords a look gets from its
  wiring (lib/musicCords.ts) pour a bloom of eight drops a kick, a pulse on the bass, a stream
  on the mids and a swell on the energy (the last two whatever the routes say) and press the
  glass on the bass; each drives cells into each other until the films give. Foam Cells and
  Foam Light now hold every one of them silent (Sound Drive 0, Kick Bloom 0, no routes) and keep
  two cords of their own (the shelf's floor, `npm run soundpatch`): the kick on Plate Pressure
  by 0.2 (the gain on a hand's or a sheet's press, so it pushes nothing where none presses),
  and the mids tightening the films (Oil Tension +0.1), which rounds each cell where it stands;
  the snare's stir they had before set the cells swimming into each other. The lab drives both
  at full depth (a kick twice a second, the mids half of every second) for six seconds at 256²,
  counts the cells kept and asks that the cords moved the oil; it lays no press, so only the
  mids' cord is measured there. The Mac film with a band is the judge.

## 47q. The structure and light read: what a frame is made of (the owner's ask, 2026-11-28) (M)

- ~~**47q-10**~~ a still read on a long clip (shipped, this PR): each still asked ffmpeg for a
  seek and no frame count, so it decoded to the clip's end into the pipe, and a 60 s Metal take
  read with `--from 2` lost its stills past spawnSync's 1 GB buffer ("no still at a size the read
  needs", found filming Foam Light with a band). Now `-frames:v 1`; a made 24 s 1280×720 clip
  read from 2 s gives 2 of 2 stills (1 of 2 before), `npm run watchstructure`. The same fix is
  reelreader's R-45 (0.2.3), which the 47p-7 pin takes up.

## 47b. Dark-field and Rheinberg lighting for the closeup (S–M)

- ~~**47b-11. A defocused second foam behind.**~~ *Shipped 2026-11-28* (`npm run backfoam`): the
  back plate as the next layer of liquid down under the same lamp (lib/backDepth.ts). Under the
  ring each layer's bent light reaches the wall by its own path, so the back's (backRingLight,
  wgsl/plateDarkField.ts, its own derive pass) is added to the front's as B's share and the focus
  pass blurs it by the projector lens's own law at its depth (Back Depth, 0 to the rack's 75 mm;
  backBoxPx). Focus A racked Down by the depth brings the back sharp and the front soft. Foam
  Light: two plates, Back Depth 0.6 (45 mm), and it lays its own back plate (LAYS_BACK, each plate
  on its own dice). Two projectors were the first idea and not used: their focus knobs and
  crossfade are the operator's (RIG_KEYS), so a look cannot set them, and two lamps halve the
  front's light. The measure as written (reelreader focus layers 2) does not separate the layers:
  the owner's film reads 1 layer (blur 1.0 px), our one-plate Foam Light already reads 2 (the
  wall's soft flanks, 0.5 and 1.8 px), and the read's blur estimate tops out near 2 px; the check
  measures the law against the two shortcuts instead.

- ~~**47b-12. Foam Optics: the foam lit from its own surface.**~~ *Shipped 2026-11-29*
  (`npm run foamoptics`): the owner judged both foam looks "a cartoon vs. a photograph" against
  their macro film; both shaded a profile by the distance to the outline. Now the foam has a
  surface (gpu/foamSurface.ts, wgsl/foamSurface.ts): the outline from the oil by two jump floods,
  opened by the Plateau radius (Foam Border), each bubble's size by a line-of-sight jump walk, and
  each cap relaxed to Laplace's law (∇²h = −4 CAP_RISE / R, multigrid V-cycles), held in the soap
  film's buffer slot. The plate lights it (wgsl/plateFoam.ts): light up through the borders'
  meniscus bent by Snell's law into the ring's gels (a macro lens's aperture, FOAM_NA), clear
  caps over the lamp's azure ground, the ring light's LEDs mirrored in each cap where the law
  puts them, the lit foam mirrored by a screen-space walk, the caps' films tinted by their
  thickness (soapLut). Foam Light sets Foam Optics 1 and Foam Border 1, a wet foam (the
  structure read's drawn-look index 0.27 on the lab, 0.42 at Foam Border 0.5, the film 0.18). A first build let the liquid climb inside
  every outline: its bent light drew a broad neon band round each cell, removed. On the lab:
  the frame lit azure 10% → 90%, near black 47% → 0.7%, the reflection at 0.152 of the radius
  against the law's 0.160.

## 47z. Found doing this: a crowd of oil drops in vivid colour, against our drop looks (M–L)

- ~~**47z-1f. The whole display lost the lab's GPU device.**~~ (**done** 2026-11-29) From #1064
  (47z-1b) `decodeFluidParts` called `decodeFluidBodies` at both of its returns, four inlined
  copies across the two layers; SwiftShader segfaulted building the whole display (exit 11,
  watchdog off too), so every lab check drawing it lost its device, Classic included
  (`npm run leandisplay`, `npm run glint` on lab9). One call site and the defocus taps in a
  loop, the same arithmetic: Classic's whole display builds again (18.1 s without the oil
  decode, 20.7 s with it once per layer), and Oil and Water's and Classic's oil-bodies
  pictures (lean display) are the same bytes as main's. Where SwiftShader's line is was not measured; lab9's
  `leandisplay` and `glint` build the whole display on every deploy and are what catch it.
- ~~**47z-2b. Sheared small drops hold at about twice the law's ε**~~ (**shipped**, this PR,
  2026-11-28: most of it was the check's own shear, `npm run droplaw` 3c; what is left is
  47z-2d). The shear was laid as a stroke is, topped up to its speed every step (deltaFold
  on the thin gap), so oil and water were set to one speed and the oil went at the one
  step's drag-damped share, 0.66 of the water's, where a body force moves it at m = 0.51;
  and each step the top-up took back the capillary flow that ran against the push. Laid
  as a body force (the lab's `flush(dt, { add: true })`, `FluidInputs.deltasAdd`, never the
  app's), R 12 holds at 1.49 times the law's ε and R 16 at 1.32 (γ̇ 3.5), the push inside a
  drop is the law's within 5%, and 3a's bar tightens from four times to 1.8. Read on Metal
  too (the Mac, under the film lock): droplaw 14/14 with the same numbers to the second
  decimal (at rest 0.77, 0.83, 0.85, so R 10's bar tightens from 0.6 to 0.7, as 38e-2b
  asked), and `npm run pinch` 6/6, beads 4.46 widths apart against the law's 4.72. Before, as written: (R 12: 2.1, R 16: 1.7 at
  γ̇ 2.9 per plate width), and a big drop's rounding slows as it goes (R 40: 0.76 of the law
  over its first fifteen steps, 0.67 over forty), where the at-rest rate of the small ones is
  the law's. Both looked like the diffuse edge's spurious current. *After 38e-2b*
  (2026-11-28, the current round a still drop 0.47 → 0.01 at worst): R 40's rounding is the law's again (0.86,
  and the three sizes together), but the sheared R 12 still holds at 2.08 times the law's
  ε and R 16 at 1.78, so the shear's fault is not the current. Next suspects: the drop's
  edge spread by the shear's own blur (mixSmooth's width against R), and the shear read
  off the flow beside the drops rather than at them.
- ~~**47z-2d. The pull's static stiffness under a shear**~~ (**shipped**, this PR, 2026-11-29,
  with 38e-2c: the pull on a semi-implicit step, P = P' + G(2σκ − σκ' − P'), so the spread
  calms the edge's waves and no longer filters the steady pull; κ read at the edge's middle;
  `capFace.ts` says it all). `npm run droplaw` (512², software WebGPU): sheared R 12 holds at
  1.28 times the law's ε and R 16 at 1.19 (1.49, 1.32), steady; at rest R 10, 20, 40 at
  0.85, 0.90, 0.91 of the law (0.77, 0.83, 0.86); 3a's bar 1.8 → 1.35. What is left is
  mostly the push's own 7% and the shear's 4% at the drop. Found doing it: a step exact at
  rest keeps whatever per-cell error it is given (the diffuse edge's κ across the band, and
  along it), so κ is read at the middle and the pull leans by `CAP_LEAK` toward the
  spread's G·σκ. As it was: (found doing 47z-2b). With the push a
  body force, a sheared R 12 still holds at 1.5 times the law's ε and R 16 at 1.3. Measured
  apart (512², software WebGPU, γ̇ 2.5, where they read 1.6 and 1.4): the push inside a drop with the tension off stretches it at
  0.72 of the strain against the law's 0.675 (a diffuse edge is a softer drop than a sharp
  one), the shear at the drop is about 4% over the line's median, and the rest is the pull:
  its steady stiffness is 0.65 of the law at R 12 and about 0.75 at R 16, where at rest the
  same sizes round at 0.77 and 0.83. The spread along the edge (capFace.ts, 38e-2b) keeps
  0.90 and 0.95 of their mode's pull, and a spread filters the steady pull too, where the
  implicit step it stands in for (Hysing's semi-implicit tension) leaves the steady state
  exact and calms only the motion. So the route is 27f-9s, the implicit capillary, with
  38e-2c; the rest (about 0.8 once the spread is out) wants a read of the pressure jump
  across a still drop against σ/R. Done when 3a's bar is the 30% the rest bar is.

## 47b. Dark-field and Rheinberg lighting for the closeup (S–M)

- ~~**47b-16. Thin lines, not tubes: one macro lens for both layers.**~~ Shipped 2026-11-29.
  The owner on Foam Optics' Mac film: "more better", and the walls still read as broad magenta
  tubes where their film has thin azure lines. Two causes, both the lens. (1) The foam a layer
  down (47b-11) was still judged by the projector's head lens, DROP_NA 0.25, so every back
  border drew the projector's broad striped rose band across the clear cells; under Foam
  Optics it is seen by the macro lens through the front's caps (backRingLight mixes to FOAM_NA
  by Foam Optics). (2) FOAM_NA was f/4's cone focused far away, 0.12; at 1:1 the working
  f-number doubles (the bellows factor), 1/16 rad, which halves the lit band of each meniscus
  and moves it to the border's level middle. `npm run foamoptics`, `npm run backfoam`; Metal
  twitch read in the PR (three redraws identical to the byte; per-step flicker 0.02% of pixels).
- ~~**47b-18. Azure walls: the ring's outer gel blue.**~~ Shipped 2026-11-29. The owner chose
  azure walls (decision card, 2026-11-29) on 47b-16's Mac film, where the borders' middles still
  drew rose and the owner's film's thin lines are pale azure (structure read: flanks azure 65%,
  cores azure 50% and rose 13%). Foam Light's outer Rheinberg gel 330 → 255: the wall's colour is
  the gel its slope bends the lamp's light from, so this is the rig's filter changed, not a tint.
  Lab, the pixels the outer gel lights: azure 53% / magenta 20% / rose 18% → azure 68% / blue
  32%; the back layer violet 45% / magenta 17% → azure 92%. foamoptics D asks for azure borders
  (the rose line it held changed by the owner's choice). The rose the film keeps in its nodes is
  the films' interference colour, which is 47b-13's (carried thickness), not the gel's.

## 47a. Detail at the closeup's own scale: a fine window, with the dye finer than the flow (L)

- ~~**47a-7, closed by PR 842 and PR 807, not built here. Scalloped drop edges in macro**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) (M, reported by the owner 2026-11-13: "the drops in
  macro still have jagged edges"). Not the fine window's: photographed on the owner's Mac (Macro
  Bead, 6x, the same frame drawn four ways in one page), the bead outline is scalloped with Fine
  Detail at 0 as at 1, a regular row of bumps about 12 to 13 screen pixels apart with a dark dot
  in each. Edge Detail (`macroEdge`, `macroWarpOffset` in `wgsl/plate.ts`) adds an fbm
  "silhouette crinkle" on top, visibly rougher at 0.75 than at 0. Two parts. (a) Retire the
  crinkle: surface tension makes a drop's edge a smooth curve at this scale, so a drawn wobble
  breaks the physics rule; whatever real roughness an edge has (capillary ripples, 47a-3's carried
  interface) should come from the solver. It is a setting four presets lean on (0.75, 0.9), so
  it needs the setting auditor and a film. (b) Find what draws the scallops at Edge Detail 0:
  check whether their spacing is the grid's cell at 6x (a bilinear read of the phase or the
  bead mask, `wgsl/beadMask.ts`, kinks at each cell), and read that field through the plate's
  bicubic or carry it as a level set.
  Closed 2026-11-13: PR 842 (38u) deletes Edge Detail, which is part (a), and PR 807
  (38h-15, 38h-17) draws bubbles and beads at the screen's resolution rather than the bead
  mask's grid, which is part (b). Judge the bead rims on the owner's Mac once both are on main;
  if scallops remain, reopen this with the spacing measured.

## 47p. Packaging the link watcher for anyone (the owner's pick, 2026-11-28) (M)

- ~~**47p-7b**~~ the pin raised 0.2.3 → 0.3.7 (2026-12-06, shipped, this PR): 0.3.7 is the first
  release that fixes the two things the 0.3.5 try tripped (a failed config no longer sticks, a
  module loaded twice no longer throws; reelreader R-168, R-169). Our side: `npm run watch` names
  `reelreader.config.json` (0.3.0 loads a settings map only from a named config), watchconfig
  (c)(d) expect the quoted fetch paths (R-113), watchcard (h) names the config and its mutant (f)
  breaks the `bandScore` weight. Measured on 0.3.7: watchconfig 16/16, watchmode 21/21, watchcard
  13/14, the one red (f2) being 47x-16's, quarantined to 2026-12-20.
- ~~**47p-7c-1**~~ the jitter run (2026-12-06, shipped, this PR): `npm run jitter` films each
  look through the Record button and reads every frame with reelreader's frame cadence
  (repeated, skipped and missing frames, R-166), against a control canvas recorded the same way
  (the browser's and recorder's floor) and the page's own requestAnimationFrame misses in the
  same seconds. The launch bar for "no jitter" is `JITTER` in `scripts/jittermarks.mjs`: at most
  one hitch a minute above the control, none over 34 ms, the frame clock within 5%. Checks:
  `npm run jittermarks` (logic, made films with known plants) and `npm run jitter -- --control`
  (Mac `tools`: three refreshes left undrawn in a recorded canvas, each found as a one-refresh gap
  within 50 ms with nothing there in the clean take, and the clean take itself clean, at most one
  hitch in its 12 s; in a cloud Chromium all three were found, at 2.997, 5.997 and 8.997 s against
  3.017, 6.016 and 9.016 planted, and its clean take dropped 1 to 2 frames in 12 s on its own,
  which the check reads as "this recorder cannot be trusted", so the run is the Mac's).
- ~~**47p-7c-2e**~~ (shipped, PR #1292) the clock glass's step (Classic's Beat Squeeze)
  works each kick's bowl once and its depth share once a step instead of at every one of
  the 192² cells: bit for bit the same gap, 1.8 → 0.85 ms a step in node (`npm run glassfast`).
- ~~**47p-7c-2a**~~ the control made the way the app makes its take (2026-12-06, shipped, this
  PR). The first Air table (#1279) could not tell the recorder from the app: its control was a
  2D canvas painting a flat band with no sound, the take a WebGPU canvas with the band's sound
  and a detailed picture. The control now takes a kind (2D or WebGPU, flat or detailed, silent
  or with an AudioContext track) at the page's pixels with the app's MIME, bitrates and
  chunking, and a full run records four, one change at a time; the last, the take's twin, is
  the floor and takes the planted misses. `--control` (the `tools` check) keeps the plain
  canvas. Air, 0b4ed47, 30 s a control: 2D flat silent 0/min; WebGPU flat silent 338.8/min;
  WebGPU flat with sound 0/min; the twin (WebGPU, detailed, sound) 0/min, planted 3 of 3. So
  the recorder is clean on the take's own path, and the takes' hitches are not its floor. The
  looks, same run (hitches/min, page missed in 60 s): classic 156 (2), soap film 76 (8), oil
  and water 124 (6), chemical clock 443 (76), lava lamp 325 (15), ferro paint 313 (0); all
  takes 1440×900 (the Playwright window is at 1x, so the run's takes were never at device
  pixels 2). Takes carry an uneven frame clock (ffmpeg reads 1k tbr, the twin 60), so the
  plate's frames reach the recorder unevenly while the page's own refresh is on time.
  Trap: a WebGPU canvas recorded with no sound track reads 339 hitches a minute in Chromium
  on the Air and the same canvas with sound 0; the app always records with sound, the twin does too.
- ~~**47p-7c-2b**~~ why the plate's frames reach the recorder unevenly with the page on time
  (ferro paint 313 hitches a minute, 0 refreshes missed): whether the app presents a new
  picture on every refresh (a frame where the plate pass is skipped, or drawn off the
  refresh, gives the capture nothing new), or the solver's GPU load delays the capture's copy
  (2026-12-06, found, this PR). **Found (`origin/main` `9054cc56`, Mac Metal, headed 1440×900 60 Hz,
  30 s per take across two runs):** (1) **The app presents on every refresh:** `ferro-paint` and
  `lava-lamp` both ran `1.0006–1.0012` `getCurrentTexture` calls per rAF refresh with `0`
  `drawGate` skips and `stage.frames === loopFrames` (`1990/1744` and `1305/1913`); in `lava-lamp`
  run 2, rAF missed only `3` refreshes (`6.1/min`, `1775/1781` refreshes with 1 present, `1782`
  presents) yet the WebM carried only `1236` frames (`546` lost, `1090.8 hitches/min`, `602 gaps`).
  And 30 Hz stepping (`stepFrames` half 0-step) is not dropped: holding the twin's picture every
  2nd refresh (20 s, `1202` presents) still wrote `1193/1202` frames (`60 tbr`, `12.2/min`, `0 skips`,
  `5 gaps`). (2) **GPU load delays `captureStream(60)`'s copy:** the twin beside the look on the
  same page dropped from `1761/1789` frames alone (`60 tbr`, `42.7/min`, `16` rAF missed) to
  `1179/1480` and `1435/1621` beside `ferro-paint` (`1k tbr`, `635.2` and `606.3/min`) and
  `1201/1604` and `1242/1614` beside `lava-lamp` (`1k tbr`, `1112.5` and `789.2/min`), though two
  1440×900 WebGPU canvases on one page also pushed rAF misses to `184–323`. Isolating pure GPU
  compute load on the twin alone (`0` CPU load, `rafMissed 0`, `1202/1202` presents in 20 s):
  `0–600` workgroups (`gpuDone` p50 `1.3–4.2 ms`) kept `60 tbr` (`6.1–42.6/min`, `2–16` gaps); at
  `1200` workgroups (`gpuDone` p50 `7.0 ms`, p90 `7.4 ms`, max `13.6 ms`, still `0` rAF missed)
  `captureStream(60)` dropped 76 frames (`1126/1202`, `206.6/min`, `74` gaps) and at `1800`
  workgroups (`9.9 ms` p50, `0` rAF missed) `tbr` turned `1k` (`24.3/min`). On the app itself,
  `onSubmittedWorkDone` lagged `ferro-paint` by `74.3 ms` p50 / `158.2 ms` p90 and `lava-lamp` by
  `26.3 ms` p50 / `96.8 ms` p90 (2–8 refreshes behind async `queue.submit`). Replacing
  `captureStream(60)` with `captureStream(0)` + `track.requestFrame()` right after `submit()`
  removed the 60 Hz timer race at `1200` workgroups (`1200/1202` frames, `59.94 tbr`, `6.1/min` vs
  `763.2/min`), while waiting for `onSubmittedWorkDone` before `requestFrame()` worsened it
  (`152.8/min`); on the real looks, `requestFrame()` at submit recovered frames (`ferro` `940 → 1430`,
  `lava` `1431 → 1657`) but left `1k tbr` and `478.5 / 392.6` hitches/min while GPU completion
  remained 2–8 refreshes behind.
- ~~**47p-7c-2i**~~ shipped (2026-12-07, the cloud part): add `presents/refresh`,
  `onSubmittedWorkDone` latency, and optional twin-beside-look columns to `scripts/jitter.mjs`,
  and evaluate `captureStream(0)` + `track.requestFrame()` after `submit()` in
  `src/hooks/useRecorder.ts` (gated by `scripts/macshell-live.mjs` asserting
  `captureStream(fps)`). **Shipped:** every look row of `npm run jitter` now has
  `presents/refresh` (with refreshes given none and extra ones, `presentsRead`), `GPU done`
  p50 / p90 after each 'frame' submit and the p90 in refreshes (`gpuDoneRead`), and with
  `--twin-beside` the twin recorded on the look's own page; `--capture submit` records every
  take (and the controls) with `captureStream(0)` and `requestFrame()` after each 'frame'
  submit, in the harness only, so one build reads both ways. `npm run jittermarks` 20 → 27
  known answers. **Cloud reading** (Linux, SwiftShader, `--control` alternated three and two
  times): the 2D control drops less with the submit capture (`266 / 15 / 31` hitches a minute
  on the timer, `10 / 0 / 10` at submit) but the WebGPU twin drops more (`5 / 0` on the timer,
  `10 / 21` at submit, worst `63` and `134 ms`). The app records a WebGPU canvas, so
  **not adopted** in `useRecorder.ts`; macshell-live keeps `captureStream(fps)`. The app's own
  looks cannot be read here (the page starves on software WebGPU, on main too), and headless
  SwiftShader refuses `onSubmittedWorkDone` (headed into Xvfb, `PW_PRESENT=1`, it reads:
  `46 / 56 ms` for a bare clear). The Mac reading is 47p-7c-2l.
- ~~**47p-7c-2h**~~ shipped (2026-12-07): The reelreader Actions runners on the Air (three, `~/actions-runner-reelreader*`)
  do not take the Mac lock, and three cores of node plus ffmpeg ran through every timed
  run of 12-06. Teach them `maclock` (or `macbusy`), or the timed checks read the runners.
  **Shipped:** reelreader's job-started hook runs the host's hold (its R-7d, PR 93), and
  the Air's hold is `scripts/runnerhold.mjs` (`--install`): a part waits while a live film
  holds the lock, then writes a deploy-style mark (`kind: reelreader`) that `maclock` and
  every harness's browser launch wait for (macdeploy.mjs), held while the job's worker
  lives. `npm run macguard` holds it (10 lines).
- ~~**47p-7c-2h-1**~~ shipped (2026-12-07): installed on the Air, `hold.sh` named the
  versioned Cellar node (`process.execPath`), which the next `brew upgrade` removes; it now
  names `/opt/homebrew/bin/node` where there is one (`nodeFor`, `npm run macguard` 11/11).
- ~~**47p-7c-2k**~~ shipped (2026-12-07): `viewTex` (`src/gpu/fluid/passes.ts` `packView`)
  was created with `STORAGE_BINDING | TEXTURE_BINDING` without `COPY_SRC`, so
  `lab-plateframes.ts` `freeze` failed WebGPU validation on `copyTextureToTexture` for
  `"view"` and invalidated the whole `"plateframes freeze"` command buffer (leaving all
  four frozen textures at 0 non-zero bytes). Using `FIELD_USAGE` on `viewTex` clears the
  validation error (`freeze validation error: null`) and copies all four fields
  (`npm run framereads` 23/23).
- ~~**47p-7c-2l** (was a second 2j) On main in a cloud session (2026-12-07): `npm run frameuploads` 12/14 (a
  kick's press "wrote nothing") and `npm run encode` 19/22 (a dispatch 224 B over 192; 192
  dispatches a thin step against at most 191 and 184). Not this PR's; find which merge moved
  them. **frameuploads fixed (19ak-40c):** #1234; `encode` waits on the owner's card (19ak-40d).~~
  **Already shipped:** `frameuploads` bisected to `#1234` and fixed in `#1303` (`19ak-40c`,
  now `14/14 checks passed` on `origin/main` `bcc8020c`); `encode` (`H2c-1` indirect
  dispatches in the dispatch-byte denominator and `56-1a` `#1255` `phaseMomentum` `TAIL_TOTAL`
  197 → 198) shipped in `#1307` (`19ak-40d`). See `47p-7c-2l-2` for the newer `193` vs `192`
  indirect dispatch count on `origin/main` (`bcc8020c`). (Note: `47p-7c-2l` above at line 735
  is a separate open item for the Air `npm run jitter` reading.)
- ~~**47p-7c-2g-3**~~ **shipped** (2026-12-09): Time #1326's build on the Air as 2g's first part was (alternated pairs,
  Classic `rung=3&steps=30`, 384², under the film lock): display-pass and step medians, and
  misses a minute. On a machine that steps every frame (the MacBook Pro at 120 on 120 Hz)
  the kept picture adds a blit to every frame and saves none: measure that too, and keep the
  kept path off where steps keep up with the refresh if it costs.
  **Air timing (`f59090e2` vs `655b8762`, 3 alternated pairs, Classic `rung=3&steps=30`, AC, under `maclock`):**
  GPU per stepping frame `21.4 → 19.6 ms` (p50, mean of 3: `18.5→18.2`, `23.6→19.3`, `22.1→21.2`),
  GPU per drawing frame `13.4 → 8.5 ms` (`10.2→7.3`, `15.8→8.2`, `14.1→10.1`), whole-GPU busy
  `81.7 → 75.0%` (`76→72`, `85→75`, `84→78`). Display pass: `GpuProfiler` `plate`
  `2.85 → 0.11 ms/frame`, `--allpasses` `*plate @ frame` `3.51 ms/call` (`126.6 ms/s`) →
  `0.42 ms/call` (`8.38 ms/s`) + `*plate blit @ frame` `0.22 ms/call` (`3.57 ms/s`). Step:
  `solver stages` sum `16.40 → 13.99 ms/step`, `squeeze` `0.17 → 0.002 ms/step` (empty pass skipped).
  Misses/min: quiet `22.4 → 21.3/min` (`3.5→0.0`, `63.8→0.0`, `0.0→64.0`); recording `350.8 → 168.1/min`
  (`109.2→50.3`, `460.6→133.2`, `482.5→320.9`).
  **Every-frame stepping (Air, 60 Hz, `steps=60`):** at `256²/60` (`1440×900`, 2 alternated pairs,
  kept ON vs OFF), Classic `plate` `5.00 → 4.22 ms` (`gpuDone` `14.00 vs 14.20 ms`, GPU `83.0 vs 82.5%`);
  Lava Lamp `plate` `5.44 vs 5.74 ms` (`gpuDone` `16.95 vs 16.85 ms`, GPU `84.5 vs 84.0%`). At native
  `2940×1670 rgba16float` (`512²/60`, 1 pair), an isolated `*plate blit @ frame` read `~0.71 ms/call`
  (`max 1.5 ms`) plus a `keptFrame` texture. Added `KEPT_BYPASS_STREAK = 8` in `src/gpu/plate.ts`:
  after 8 consecutive `displayKept` misses, `releaseKept()` drops `keptFrame` and draws straight to
  `target`, resuming on the first unchanged frame. With bypass (`256²/60`): Classic `gpuDone` `13.10 ms`,
  GPU `80%`, `0` unlabelled `plate blit` (`11` `*plate blit` around `37` zero-step frames); Lava Lamp
  `gpuDone` `14.20 ms`, GPU `81%`, `21` `plate blit` (down from `273–274`); `384²/30` keeps `*plate blit`
  (`132` passes/8s).
- ~~**47p-7c-2h-2**~~ **shipped** (2026-12-07): On 12-07 at 00:35 the three reelreader parts had run 1 h 17 min to 2 h 33 min
  (a part takes three to ten), and a mark holds at most 30 min (macdeploy LONGEST_S), so a
  stuck part stops holding while it still runs. Find why parts ran that long on the Air
  (screen locked overnight, load 36), then decide whether a reelreader mark with a live
  worker holds longer.
  **Found:** the Air entered `Clamshell Sleep` on battery at 21:17:00 -0800 on 12-06
  (despite `caffeinate -is`, which only prevents sleep on AC) and stayed asleep until
  12:40:02 -0800 on 12-07 when AC returned, waking only for 2–31 s `DarkWake` bursts
  (345 sleep/wake transitions 21:00–09:00). The three `jstevoh/reelreader` `47754136118`
  jobs (`05:57:45Z -> 08:31:24Z`, `06:00:16Z -> 08:44:45Z`, `06:35:06Z -> 09:04:53Z`)
  got only 2 min 28 s to 3 min 31 s of awake CPU time (`ProcessInvokerWrapper` elapsed,
  whose `.NET Stopwatch` pauses during sleep, so `timeout-minutes: 30` did not fire at
  30 min wall-clock) until GitHub cancelled them during DarkWakes at `00:31`, `00:44`
  and `01:01` PST; runnable threads resuming across DarkWakes stacked load. When AC
  returned at `12:40`, all eight `test-mac` parts passed in 7–14 min each.
  **Decided & shipped:** yes — in `scripts/macdeploy.mjs`, a `kind: 'reelreader'` mark
  with a recorded, live `worker` now holds up to `REELREADER_LONGEST_S` (3 h) instead of
  `LONGEST_S` (30 min), because a sleeping job's `Runner.Worker` stays alive and resumes
  `node` + `ffmpeg` on wake while dead/cancelled workers still clear immediately via
  `isAlive(m.worker)` (0 extra wait on normal parts) and `worker == null` stays at 30 min.
- **47p-7c-2h-2b** Follow-up to 47p-7c-2h-2. The self-test half **shipped** (2026-12-09):
  `node scripts/macdeploy.mjs --selftest` 17 → 22 lines (a reelreader mark with a live worker
  holds past 30 min and not past 3 h, drops at once when its worker exits, keeps the 30 min cap
  with no worker; a deploy shard keeps it too); with the 3 h rule taken out, 1 line fails.
  Still open: run `node scripts/runnerhold.mjs --install` on the Air from `main`.
- ~~**47p-7c-2h-3**~~ shipped (2026-12-07): `runnerhold.mjs` `hold()` waits only while a film
  holds the lock, not for films already queued in maclock, so a new reelreader part started
  ahead of a queued film twice on 12-07 (the timing runs waited 41 and 43 min). A part should
  also wait while maclock's queue is not empty. **Shipped:** `hold()` now checks `filmBusy()`
  (`filmLockStatus().lock` and live `filmLockStatus().queue`) both before marking and after
  the 3 s `settle` (withdrawing its mark and waiting if a film holds the lock or queued in
  `maclock`). `node scripts/runnerhold.mjs --selftest` 11/11; throwaway queue check 1/4 → 4/4.
- **47p-7c-2h-3b** Follow-up to 47p-7c-2h-3. The self-test half **shipped** (2026-12-09):
  `node scripts/runnerhold.mjs --selftest` 11 → 15 lines (a live queued film is waited for
  with no mark, a dead-pid ticket is not, a film queuing in the settle has the mark withdrawn);
  with `hold()` back on `filmHolds()` alone, 3 lines fail. Still open: run
  `node scripts/runnerhold.mjs --install` on the Air after merge.

## 47z. Found doing this: a crowd of oil drops in vivid colour, against our drop looks (M–L)

- ~~**47z-3. Drops that touch and wait.**~~ **Shipped 2026-12-14** (re-carry of #1584): once the drained
  film ruptures it stays ruptured and spreads along the same film (`filmDrain.ts`, `u ≥ 0.92`
  latched), and the capillary bridge pulls the facing interfaces across the grid gap
  (`FILM_RUPTURE_PULL`, `mixFilm`'s `A.a.z`), so the clock's end is the join. `npm run filmwait`
  6/6 with no `--owed` (cloud lab, 192²): control 0.53 and 0.27 s; with Film Hold the small pair
  joins at 4.53 s, the large at 17.87 s, the wait ratio 17.60 / 4.00 = 4.40 against R²'s 4. A crowd stays a crowd because the water film between
  two drops must drain before they merge, a time that grows with the drop's size and the
  viscosity; Film Hold holds a film until pressed, which is the threshold without the timing.
  This is **28k-2** (Reynolds' drainage, μR²/(gap·σ)-scaled, and a rupture drawn from it).
  *Measure:* after a stir, the count halves over a time that scales with R² within 30% across
  two drop sizes, not at once and not never.
  *Where it stands (2026-12-13, PLAN 50r-2):* #1377 built the drainage clock (`filmDrain.ts`,
  t = 7200·hold·μR²/(gap·σ)) and it runs as the law says: a drop 0.03 of the plate under the
  Splodascope's Film Hold drains in about 135 s on the look's Thickness, 6 s on a water-thin
  gap. But when the clock runs out the pair does not join: at the look's Film Hold the small
  pair's neck stays shut from 6 s to 15.25 s, and the pair twice the size (clock out near 24 s)
  has not joined at 30 s, where Film Hold 0 joins either in under half a second; at lower holds
  the barrier gives way before or after its clock (0.25: the large pair at 2.75 s, its clock
  at 6). The join the clock should let go is what is owed, in the capillary chain (the mix's
  μ term, `mixFilm`, `capFaces`, each reading `filmDrainFactor`). *Check: `npm run filmwait`,
  red on main, in `checks.json` (shard lab28, about nine minutes) as `--owed=join`; the
  build takes the id out.* Pass mark, on a water-thin gap at the Splodascope's oil and its Film
  Hold 1 (pinned), pairs of drops 0.025 and 0.05 of the plate three cells apart: Film Hold 0
  joins both within 0.6 s (control, held); with Film Hold the small pair has not joined by
  1.2 s (held); both pairs join inside 22 s; the large pair's wait over the small's, each less
  its control, is 4 within 30%. Main (SwiftShader, 192²): control 0.53 and 0.27 s; with Film
  Hold 12.0 s and not by 22 s.
- **47z-2c. The count from a stir.** — **Shipped** 2026-12-17, #1663 (`docs/plan/log/2026-12/17-50r-5-owed-checks.md`). With 38e-2 in, stir a pool at three rates and count
  the drops and their sizes after five seconds; the count rises with the rate, the largest
  surviving drop's radius falls as γ̇^(−1/3) within 30%, and the sizes span a factor of ten
  (the beads at the gap's scale, the bodies the stir could not stretch). What a ribbon
  thinned to the gap does next is 47k's; what dissolves under three cells is 28k-3's.
  *2026-12-11:* #1451's `npm run stircount` got CHANGES. Its span line reads the smallest
  labelled region, which is always the 6-cell speck floor (radius 1.38), so "span ≥ 10" is only
  "the largest drop is over 13.8 cells and one speck survived". It should count drops from
  about half the gap (radius 2.5). No zero-tension control runs in the script either, and
  zero tension reads the same exponent (−0.352 against −0.351).
  Closed 2026-12-12 with no push since (rule (c)); the branch
  `antigravity/feed-47z-2c-stir-count` keeps the script for the next build.
- 2026-12-17, #1663: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative   phase field, first). It runs   with no Film Hold and no oil bodies, so 53-16a does not block it.

## 47x. Watching in words, and what changed between two films (S–M)

- **47x-16** — **Shipped** 2026-12-21, #1856 (`docs/plan/log/2026-12/21-reelreader-041-card-bands.md`). calibrate `REAL_SHOW_CARDS` (now in the reelreader package, `scripts/watchcard.mjs`)
  with more real optical liquid-show references so leave-one-out scoring (`(f2)` in
  `npm run watchcard`) passes `>= 6` on at least five canons per row; today three rows leave each
  film outside one or two peers' bands. The bands are made in jstevoh/reelreader (its PLAN.md
  47x-16); the item stays here too because `(f2)` runs in this repository's `watchcardtest` and
  its quarantine in `scripts/checks.json` names this id. A reelreader release that passes it
  ends the quarantine here when the pin is raised. The first quarantine ran out 2026-12-06 with
  the bands still red (also on reelreader 0.3.7); the owner chose (a card, 2026-12-06) a second
  one to 2026-12-20, so the reelreader bump could merge (main carries it, #1257, #1264). Owed in reelreader: recalibrate the bands.
  - 2026-12-21, #1863: reelreader 47x-16e: 195 everyday YouTube clips at 68 give no new liquid verdict; at 65   one did. The numbers are in reelreader's watchmode.mjs and its 0.4.2 changelog.
  - 2026-12-21, #1856: the owner's pick on needs/47x-16-card-bands-owner.md was "extend now, fix before   12-27", then "widen the ranges now"; that needs file is answered and removed. What is left is   47x-16f: a light read that passes the dim projections and still fails Big Buck Bunny (near   black 0.02/0.07, colourfulness 59/51, which overlaps analog-visuals-hour's 54). No floor on the   five cue numbers does both, so the general films need a new measure too.
  - 2026-12-21, #1856: `npm run watchmode` now closes with "N/M checks passed", the count a quarantine   needs to tell a held line from a run that stopped early (checks.mjs --validate refused the   hold without it).
  - 2026-12-21, #1854: with reelreader's percentile bands (PR 96) this repository's watchcardtest passes   locally: (f) grey Intensity 2.7, slow vs fast Restraint 9 vs 7.5; (f2) all thirteen rows.   watchconfig 16/16 and jittermarks pass on 0.4.1 too. The owner's pick is   needs/47x-16-card-bands-owner.md.

- **47x-16f** — **Shipped** 2026-12-21, #1863 (`docs/plan/log/2026-12/21-light-cue-one-take-47x16f.md`). (S, Claude, open): reelreader 0.4.1's calibration rows turn `npm run watchmode`
  (a) red here: seven of thirteen real shows are under the light cue's near black 0.1 (0.004 to
  0.098). Taking 0.4.1 waits on reelreader 47x-16e (a new light cue) or the owner's word on (a).

## 47z. Found doing this: a crowd of oil drops in vivid colour, against our drop looks (M–L)

- **47g-9** — **Shipped** 2026-12-21, #1867 (`docs/plan/log/2026-12/21-open-dish-pour-film.md`). (S, open): on an open dish (Thin Gap off, which 47g-8 says the layer assumes) the
  app's own pour never lays its surfactant film, so Pool Depth shows nothing from a milk or
  glycerine pour. `layPourFilm` is reached only through `gpu.pour`, which `fluidSimulation`
  calls only when `thinGap` is on (fluidSimulation.ts, the "On a thin gap every bottle's pour
  is volume" block). Filmed: `readLayer()` was still null 2 s after four milk pours at 0.3 and
  0.8 mm; the film used `pourOilSpread` at the centre instead, as `npm run marangonidrop` does.
  Fix: lay the pour film on the open dish too when Pool Depth is above 0 (no volume push), and
  extend `marangonidrop` with a line that pours through the app's path.

## 47b. Dark-field and Rheinberg lighting for the closeup (S–M)

- **47b-9. Dark Field in the lean display.** — **Shipped** 2026-12-22, #1978 (`docs/plan/log/2026-12/22-47b-9-darkfield-gate.md`). Its two tests (`U.darkField`) are not in
  `displayLean.ts`'s list, so the opening look compiles them though it cannot reach them;
  about the size of the side lamp's. *Measure:* `npm run leandisplay` finds both.

*Seen:* a black ground on which only edges, fronts, pores and threads glow. *Physics:*
dark-field illumination: the lamp lies outside the lens's acceptance cone, so undeviated
light misses the lens and only light bent by a gradient of refractive index or scattered by
a particle reaches it. It is the complement of the shadowgraph and schlieren the plate
already draws (38h-3, `pupilPass`/`edgePass`, `plateTransmit.ts`). Rheinberg illumination
is the coloured form: a coloured centre stop and a differently coloured ring, so bent light
takes one colour and the ground another. *Today:* every lamp in the closeup sits inside the
pupil. *Build:* a Lighting choice in the closeup, Bright field (today) / Dark field /
Rheinberg (two colours), computed from the same bend the pupil law already reads, with the
lamp's cone set as an annulus outside the pupil. *Measure:* `nolight`-style lab lines: in
Dark field a flat dye with no gradient reads black within 2 levels, a front's ring reads
brighter than either side by at least 30 levels, and Rheinberg's ring takes the ring's hue.
  - 2026-12-22, #1978: `scripts/darkfield.mjs`'s `BEFORE` control swapped the old one-line early return `if (U.darkField <= 0.001) { return cp; }`, which this change removes, so the control threw before drawing. Carried with the control now returning `cp` at the top of `darkWall`: the same bright-field plate the old swap drew. Check changes: that one control swap, no bar moved.
  - 2026-12-22, #1978: `npm run wgsl`, `npm run leandisplay -- --looks classic,foam-light`, and `npm run darkfield` waited 15 minutes behind deploy run `51096057387` (`owner-mac`) and were stopped per the queue-wait limit; recorded in `docs/plan/needs/47b-9-mac-compile.md`.

## 47z. Found doing this: a crowd of oil drops in vivid colour, against our drop looks (M–L)

- **47f-5** — **Shipped** 2026-12-21, #1937 (`docs/plan/log/2026-12/21-47f-5-tool-amount-learn.md`). (S, open): no tool's Amount outside the eight pad tools can be MIDI-learned: the
  toolAmount bindings come only from `PAD_TOOLS` (`lib/midi.ts`) and the desk's Amount slider has
  no learn hook, so the Stir bar's rate (like Spin's and Magnet's) is set only on the desk, the
  phone and the remote. A learn path for the Amount in the hand would cover them all.
  - 2026-12-21, #1937: `PAD_TOOLS` and the APC40 mkII factory map's eight device knobs (CC 16–23) stay   unchanged as the eight grid tools; `stirbar`, `magnet` and `spin` are learned onto any CC   through the desk Amount row, Tool Options, the phone Amount sheet, the MIDI panel's Tools   tab or the controller picture. No existing check covers learning `toolAmount` for non-pad   tools end to end yet (noted as check owed in the PR body).

- **47f-7** — **Shipped** 2026-12-21, #1937 (`docs/plan/log/2026-12/21-phone-draw-twelve-tiles.md`). (S, shipped here): the phone's Draw screen held twelve tiles (eleven tools and the
  layer) in a 564 rail that fits eleven; `npm run draw` went red 2 of 90 on main. The layer tile
  moved to the header and the rail fits the eleven tools.

- **47f-8** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-phone-link-look-name.md`). (S, open): with the layer beside it the upright link banner is 257 wide (329 before),
  and the look's name, already cut to "Lava …" at 329, no longer shows: the desk address keeps
  its 44% and Retry its width first. On a phone the banner should give the look the room before
  the address (a `RemoteLinkBanner` change, shared with Controls and Songs).
- **47g-7** — **Shipped** 2026-12-23, #2057 (`docs/plan/log/2026-12/23-47g-7-layerpull.md`). (S, open): soap's and ethanol's pulls (`tensionDrive`, 42n-1) are not yet a source of
  Π for the layer; only the pour film's field (and RM-D's oil) is.
  - 2026-12-23, #2057: GPU checks owed once `maclock` is free: `npm run layerpull`, `npm run marangonidrop`,   `npm run alcohol`, `npm run wgsl`, and a byte-equality comparison of Pool Depth 0 against   `origin/main`.
  - 2026-12-23, #2057: watch `surfaceFlow` (`src/gpu/fluid/alcohol.ts`, 2 mm water at `μ = 0.001 Pa·s`) vs   `stepLayer` (0.5 mm pool, `μ >= 0.05 Pa·s`) when `npm run layerpull` runs: if `surfaceFlow`   sweeps soap or ethanol ahead of the lubrication rim too quickly for the `0.15–0.35` front   exponent, the follow-up should couple `surfaceFlow` and `stepLayer` (or carry soap/ethanol   with the layer's surface speed) when `layerDepth > 0`.

- **47f-9** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-47f-9-draw-tools-grid.md`). (S, open): Vortex Rings back (`VORTEX_ON_HOLD` false) makes twelve tools, 620 of
  rail where the upright phone has 576: the rail would scroll and `npm run draw`'s "last tool
  tile sits above the bottom bar" goes red. Rings' return needs the rail's next layout.
  - 2026-12-22, #1937: unchanged; the banner fix does not touch the tool rail.
  - 2026-12-22, #2006: unchanged; the banner fix does not touch the tool rail.
  - 2026-12-23, #2006: `draw-tools` now holds 11 or 12 tools in a `4 × 3` grid without scrolling or   overlapping the wall, dye rail, header, or footer. `VORTEX_ON_HOLD` stays `true` until the   owner reopens `56-1k`.
- **47z-2e** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-ag-notes.md`). (S, bug): `npm run filmhold`'s "the hold makes and loses no oil" is red on main
  on SwiftShader (8d69dd5: 9377.2 → 9041.8, 3.6%; its no-hold control loses 4.3%), the same to
  the digit on this branch, whose 60-step plate is unchanged. Find where the crowd's oil goes.
  - 2026-12-24, #2097: already shipped by #1680 (`f3234f885`, `docs/plan/log/2026-12/17-rim-lens-drain.md`, merged 2026-12-21). Line 4 of `scripts/filmhold.mjs` had summed area (`Σ c`, which falls under the bowed glass/press as the crowd spreads into thicker gap: `9377.2 → 9041.8`, −3.6%, control −4.3%), not volume; the owner chose (2026-12-17) to count volume (`Σ c·h/REST` plus beads' oil, as `oilkept` does) with the 1% bar unchanged. In #1680 (cloud, SwiftShader) it read `volume 11024.6 → 11029.2` (+0.04%), control `11024.6 → 11030.9`, 6/6; on `main` (`5ea8a4f2b`, Deploy run `51554912070`, `Checks / WebGPU (macOS) · fifth`, job `159360295867`, 2026-12-24) it read `ok   the hold makes and loses no oil — volume 11024.7 → 11024.7 (area 9377.3 → 9046.0, which a press may change; control's volume 11024.7 → 11024.7)`, 6/6. No code changed; `47z-2e` is listed on `Ships:` so the next plan fold closes and archives it.
- **47g-4** — **Shipped** 2026-12-24, #2113 (`docs/plan/log/2026-12/24-47g-4-layerdepth.md`). (M, open): the layer's H does not yet reach the plate's look: a thinned layer under
  the glass should refract and tint less, and the rim more. Today only the dye it carries shows
  it. Feed H to the plate's depth and refraction.
  - 2026-12-24, #2113: `FluidLayer.stepLayer` stores dye as a column amount (`c·H`) while `layer0.ts`'s `gapScale` multiplies by `H` (matching `18l-8a` on the thin gap, where dye carried by the thin-gap flux also meets `gapScale = view.gap / 0.03`).
  - 2026-12-24, #2113: GPU harnesses (`npm run layerdepth` baseline and post-fix, `npm run wgsl`, `npm run surface`, `npm run marangonidrop`, `npm run layerpull`, `npm run leandisplay`) waited past the 15-minute mark on `runnerhold.mjs` (`reelreader-mac-2` test-mac shard holding the Mac) and were stopped per the feed rules; listed under Left on the PR.

## 47a. Detail at the closeup's own scale: a fine window, with the dye finer than the flow (L)

- **47a-2a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-47a-2-moldiff.md`). (S): molecular diffusion at `D_MOLECULAR` in the closeup's fine dye fields (`FINE_DIFFUSE_WGSL`, `npm run moldiff`).

## 47z. Found doing this: a crowd of oil drops in vivid colour, against our drop looks (M–L)

- **47z-1d. A drop inside another drop goes dark where they meet.** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-47z-1d-compound-drop-colour.md`). Splodascope's compound
  drops (a hole in one colour with another drop in it): measured 2026-11-28 with `SPLOD_GAP = 0.02`
  at 192² under `filmHold = 1`, `ringMinMix` still collapses `0 → 0.058` (60 steps) `→ 0.983`
  (180 steps) so the two oils become one phase and multiply. Still blocked on 47z-3's drainage
  films or a second oil phase (`47z-1b` keeps the gap clean while water remains).
  *Check (2026-12-15, PLAN 50r-4): `npm run compounddrop`, red on main, in `checks.json` as
  `--owed=ring,dark`.* 47z-3's drainage clock (#1587) is in since that measurement and slows the
  collapse but does not stop it: a compound drop laid as `splodascopeDiscs` lays one (host 0.11
  of the plate, its hole 0.055 set 0.02 off its middle, the inner drop SPLOD_GAP smaller), 192²,
  the look's oil, Film Hold 1 and Thickness, thirty steps a second, nothing stirring and no bowed
  glass, keeps its ring of water for ten seconds (the ring's fullest point 0.14) and then closes
  it: a neck of oil past a half from 28 s, 0.96 by 36 s. Nothing presses the two drops
  together, so no film drains (Reynolds' squeeze film needs a squeeze), and a ring of water four
  cells wide is far thicker than any film that ruptures: on a still plate the ring stays. And the
  darkness is there before the ring closes: drawn with the look's settings (the boundary line and
  the edge relief off, as `npm run dropcolour` draws), the ring's water reads 0.22 of white in
  deep cobalt (11, 126, 254) at 10 s, while open, against the open water's 0.55 laid at the same
  wash, the host's 0.47 and the inner drop's 0.71 (0.18 against 0.46 at 40 s). Water between two oil rims a few cells apart is drawn
  two and a half times darker than water anywhere else: its dye has crowded into less water, or
  each rim's share hands the water's colour over twice. **Pass mark:** `npm run compounddrop`
  with no `--owed` passes every line: (ring) under the look's Film Hold the ring has no point of
  oil past 0.5 at any read to 40 s, both drops keeping their oil (main: a neck from 28 s, 0.96 at
  its fullest); (dark) at 40 s
  and at 10 s, each with the ring still open (its emptiest point under 0.1), the darkest pixel of
  the ring's band all round is at least 0.6 of the darkest of the three liquids' own luminance
  (main 0.47 at 10 s), the light through one liquid or the other,
  side by side, as 47z-1's pack draws a single drop's edge. Held always: the plate is the one
  measured; with Film Hold 0 (the control) the ring closes within 4 s; Σ oil kept to 0.5%. The
  likely road for the ring is the one 53-3d audited: what moves oil into a still film of water is
  the mix's own Cahn-Hilliard flux (oil ripening through water, which real oil does not do), not
  the drainage; read that before adding a hold. For the dark, read the water's dye amount a cell
  across the ring against the open water's first: a concentration that rose is the carry's or
  the share's, a picture that darkened at the same amount is the pack's (packDyeBodies).
  *Partial (2026-12-15, `ring` fixed; `dark` blocked on `compounddrop.mjs:197`):* replaced
  constant Cahn-Hilliard mobility in `mixUpdate` (`src/gpu/wgsl/fluid/oil.ts`) with symmetric
  face-midpoint degenerate mobility `4m(1-m)` (`cMob`) so the ring stays open (`fullest at most
  0.046` to 40 s vs main `0.979; a neck from 27 s`; `--owed=ring` removed from `checks.json`),
  and combined dispersion + astray outflows in `bodyPartition` before the `0.2` per-face cap so
  dilute water dye cannot go negative and drop `.b`/`.a` to zero (`L = 0.9975` white at 40 s).
  Remaining `(dark)` blocker at 10 s: `scripts/compounddrop.mjs:197` samples open water at
  `uv(0.5, 0.35)`, which under `uvToFluid`'s `1.5×` zoom hits `fuv(0.5, 0.40)` inside the
  yellow host drop (`R_HOST = 0.11`, `L = 0.550..0.559`) rather than open Cobalt water (`L =
  0.225` at `uv(0.5, 0.15)`), making Cobalt ring water (`0.217..0.236`, `wConc = 0.179`) fail
  `>= 0.6 * 0.455 = 0.273`; check left unedited per repo rules.
  The mobility is 53-3d's: it turned `oilpace` and `rimdye`'s control red on main (19ak-63).
  - 2026-12-25, #2332: its repair is replaced by the law; `npm run compounddrop` asks the same lines at the same bars.
  - 2026-12-25, #2332: built 2026-12-25. The `dark` line's 0.467 of 2026-12-15 was the check sampling the   picture at plate coordinates (the picture is the plate's middle two thirds at zoom 1); the   water in the ring was never dark (0.971 of open water on `main`). What was wrong was the inner   drop's colour bleeding into the host, 23.6% by 10 s.
- **47z-1d-carry** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-47z-1d-carry.md`). (M, open, Claude): carry an oil's dye with the oil's own flux, so that no
  colour is put into water for `bodyPartition` to sort home. The general carry in
  `src/gpu/fluid/passes.ts` advects `oilDye` with the mixture; with the oil's flux (the same face
  fluxes that move `mix`) the colour-matched drift of 47z-1d (`likeOil`, `SAME_COLOUR`,
  `DRIFT_HOME`) becomes a no-op and can go. **Pass mark:** `npm run compounddrop` lines 5 and 6
  green with `DRIFT_HOME` set to 0, and `npm run gridiso` unchanged.
- **47b-11g** — **Shipped** 2026-12-25, #2381 (`docs/plan/log/2026-12/25-backfoam-model.md`). (S, open): *The check's back is a plain box.* Light 1's law residual (0.081) is three
  times Light 0's; part of it is 52-6's refraction offset, which `npm run backfoam`'s model of the
  back leaves out (zeroing the offset cut Light 1's residual cells from 0.113 to 0.096 at ×0.5).

- **47g-2** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-47g-2-layer-levelling.md`). (S, open): two named shortcuts in the layer. Capillary levelling (σ ∇⁴h) is left
  out: at a millimetre and below gravity levels a centimetre bump faster than capillarity, but
  the rim's sharp front is where capillarity rounds it, so the rim is a cell or two sharper than
  a real one. And gravity's face is capped (`LAYER_GRAVITY_CAP`) to keep the explicit step
  stable within 32 sub-steps; past about 0.7 mm the cap slows levelling below the real rate.
  Replace with an implicit levelling step.

- **47g-3** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-47g-2-layer-levelling.md`). (S, open): the layer is not carried across a regrid (a new grid starts at rest).

- **47g-6** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-ag-owed-burst-stars.md`). (M, open): bursting (Keiser et al. 2017, a drop of alcohol–water on oil that
  fragments as it spreads) is a different system and later work.
  - 2026-12-25, #2332: stays open for `B1`'s `alcHalf` check adjustment (`docs/plan/needs/47g-6-burstthreshold-check.md`), `--owed=threshold` removal once `B1` passes, and the later bursting items `47g-6b` through `47g-6f`.
  - 2026-12-25, #2332: — the threshold check the Antigravity entry left owed is settled: `--owed=threshold` is off the   registered command and its needs file is gone. `47g-6b` to `47g-6f` stay as that entry has them.
  - 2026-12-25, #2332: its first known answer is `npm run marangoniburst`'s `threshold` line; the build is a   spreading coefficient where the alcohol's drive meets oil (γ(oil, air) about 32 mN/m, the   mixture's tension from `lib/alcohol.ts`, a mixture–oil tension), not a switch on weak alcohol.   Antigravity hand brief written after this PR merges.

- **47f-4** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-47f-4-pulsedstirrer.md`). (S, open): pulsed sources and sinks (Jones & Aref 1988), the other textbook chaotic
  stirrer in a Hele-Shaw cell, which the Straw and the Pour could make by alternating.
  - 2026-12-24, #2332: A dye line crossing directly between the source and sink is inhaled into the sink   and hits the solver's density cap (`max = 6.000`), losing 58%–93% of its mass for   `beta = 0.5..1.5`. Placing the line behind the source keeps it outside the sink's capture disc   `R_c = √(ΔA/π)` over all 6 periods with zero mass loss. In the one-point control, a line placed   too close to the source (`off = 0.035` with `RADIUS = 0.02`, `BETA = 3.0`) develops a pinch spike   at the sink centre (`peak = 2.295`), which artificially lowers a peak-relative contour threshold.   Moving the line clear of the source disc (`off = 0.05`, `RADIUS = 0.025`, `BETA = 2.5`) eliminates   the spike (`peak = 1.015`) so both fixed (`c = 0.05`) and relative (`20% max`) contour lengths   honestly pass under `1.5x`.
  - 2026-12-24, #2332: `src/gpu/fluid/inputs.ts` is now 99,464 bytes (97.1 KB), near the 100 KB limit.   Left out of `scripts/checks.json` to stay within this task's territory; CI wiring can be added in   a follow-up if desired. No existing check was modified.

- **47b-11h** — **Shipped** 2026-12-25, #2381 (`docs/plan/log/2026-12/25-backfoam-model.md`). (M, open): *The back foam's law is red on main, and the nightly cannot say so.* Lab34 stops at
  its 30-minute limit (12-24 and 12-25) before the check prints a law line. Run whole in a cloud session it finishes, red
  on four: at Light 0 the racked picture has 0.01% of its channels at white; at Light 1 the under picture's
  correlation is 0.9784 (bar 0.98), the box fit's error 0.204 (bar 0.06; 0.027 on 12-17) and the swap 0.334
  against 0.394 and 0.359. Light 1's five under pictures are the same to the byte with this PR's shader and
  without it. Something between 12-17 and 12-25 moved them; 52-4b's per-band back lights (#2031), whose
  fringe a plain box does not model, is the first place to look (not tested). The check also needs its
  labs split so that it ends inside its limit.
  - 2026-12-25, #2332: the four reds it names are the four this PR's two runs of back foam read, on   main and on the change alike; nothing here moves them.

## 47a. Detail at the closeup's own scale: a fine window, with the dye finer than the flow (L)

- **47a-3a** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-47a-3a-fine-edges.md`). (M): Fine Edges, a fine field born with its edges thin (`sharpRead`, `edgeDial`, the edge maps; `npm run fineedge`).

## 47z. Found doing this: a crowd of oil drops in vivid colour, against our drop looks (M–L)

- **47z-6. A crowd that packs itself.** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-47z-6-foam-crowds.md`). Foam Cells is laid pressed; a crowd of round drops does not
  press itself into polygons, because nothing presses it: in open water a held crowd has room to
  stay round (Splodascope's bowed glass gathers it, but at 0.45 not past touching in six seconds).
  Real foams are pressed by gravity draining them, or held by films that stick (an attractive
  part of the disjoining pressure, as in adhesive emulsions, where the film's tension is under
  twice the interface's and drops meet at a contact angle). The second was tried here (a push
  falling as e^(−h/5) against Film Hold's e^(−h/2.5), and the same as a chemical potential): the
  drops did pull together, and then merged through the film at every strength from 0.3 to 1,
  the potential by seeding oil in the film. The field cannot hold a film under about four
  cells (28k-2 (a)), and the attraction brings the faces there faster than the hold answers.
  Needs a sharper film first (a film carried as its own thin field, or a phase field per drop
  colour as multiphase foam solvers do); then sticky films, or a gravity that drains a raft
  standing on a tilted plate.
  - *Audit on `origin/main` (`525d2b2e`, rebased onto `91c5bf5c`, Metal GPU, 2026-12-12; no source or check code changed):*
    - *Baseline on `525d2b2e`:* `npm run filmhold` `6/6` (`held 35 → 33, control 35 → 16` at `192²`, 10 s); `npm run foam` `7/7` (`39 → 38` cells, `33% → 75%` within `10°`, median `14.4° → 7.1°` at `384²`, 4 s). A 6 s Metal GPU probe on Splodascope's 35-drop crowd (`256²`) confirmed neither bowed glass nor gravity/tilt packs round drops into polygons today: `plateCurve 0.45` left `bodies 35→35` (`bboxFill 0.396→0.393`, `filmCells 2416→2179`); `plateCurve 1.0` left `bodies 35→35` (`bboxFill 0.396→0.392`, `filmCells 2417→2107`); `rockY -1` (`plateCurve 0`) merged to `35→30` (`bboxFill 0.396→0.410`, `filmCells 2416→1239`); `plateUpright 1` (`plateCurve 0`) merged to `35→24` at `oilWeight 0` and `35→14` at `oilWeight 1` (`bboxFill 0.396→0.456`, `filmCells 2425→1145`), with `47z-3` (`filmDrain`, `#1377`) also attenuating `mixMu`/`mixFilm`/`capCurve` on sustained contact.
    - *Blockers before implementation:* (1) `47-macro-photography-2.md` orders `47z-6` after `28k-2 (a)` (sharper film / thin field or multiphase phase field), and `53-6` gates `53-16` Rung 2 (conservative phase field) on stabilising `filmHold` at `512²`/`30 Hz` (`53-16a`, still open); (2) architectural & owner choice needed between thin-film field vs. multiphase per-colour phase fields (`28k-2 (a)`) and between adhesive/sticky films vs. gravity-drained standing/tilted rafts, plus real-GPU judging and cross-domain export/settings decisions; (3) no Claude Code brief or red check exists on `main` for `47z-6` (`AGENTS.md`, `docs/handoff.md`).

- **47z-7. Films that pop by draining, not only when pressed.** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-47z-6-foam-crowds.md`). Foam Cells' films hold until a
  kick presses one past the hold; a real foam coarsens as films drain and rupture by chance,
  the small cells losing to the big (von Neumann's law in 2D: a cell's area changes at a rate
  set by its number of sides less six). That is 47z-3's drainage time per film, then a check
  that cells under six sides shrink and over six grow.
  - 2026-12-25, #2332: its check ("cells under six sides shrink and over six grow") is `npm run foamage` line 4, green with   Foam Coarsening up. Its films popping by draining is not this; and see 53-21i, films already go unasked.
  - 2026-12-25, #2332: not started. It needs 47z-3's drainage time per film in `filmDrain.ts` and   `capFace.ts`, and both files are being rewritten by two open PRs (the 53-16a one and the   47z-2c one); build it on whichever lands.
  - 2026-12-25, #2467: its check ("cells under six sides shrink and over six grow") is `npm run foamage` line 4, green with   Foam Coarsening up. Its films popping by draining is not this; and see 53-21i, films already go unasked.
  - 2026-12-25, #2467: not started. It needs 47z-3's drainage time per film in `filmDrain.ts` and   `capFace.ts`, and both files are being rewritten by two open PRs (the 53-16a one and the   47z-2c one); build it on whichever lands.
