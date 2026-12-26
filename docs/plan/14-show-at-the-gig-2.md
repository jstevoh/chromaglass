# 14. The show at the gig: hearing, timing, speed and the picture on the wall (continued)

Part 2 of 3 of §14; it begins at 14s. The section starts in `14-show-at-the-gig.md`.

## 14s. The ear: the input picker, Safari's second song, and song ID

**Measured in headless Chromium on 2026-09-28 where it says so; the rest read in the
code.**

- *The input picker never changed the input* (**shipped**, 2026-10-05): a pick opens the
  input picked, by its id, and closes the one before (`npm run inputpick`, 2/5 → 5/5).
  The story is in [`docs/plan-shipped.md`](docs/plan-shipped.md) under 14s.
- *On Safari and iOS, every song after the first is silence to the ear.* Without
  `captureStream`, `musicStream` hands back the one `MediaStreamDestination`'s stream;
  `startMusic`, `handleSourceChange` and `toggleMusic` stop `audioStream`'s tracks, and
  then the same ended stream is handed out again. Measured in Chromium with
  `captureStream` deleted: the analyser's source was live after the first shelf track
  and ended after the second; the track-end advance goes the same way. Inferred for
  Safari: that context is made in `oncanplay`, outside a gesture, and never resumed.
  Never stop the destination's own tracks; resume it from the play gesture.
- *Song ID can switch itself off for the session.* (The flag half **shipped** in 14z-2:
  the silence branch's `finalizeListen` is in a `finally` now; the two leaked
  `AudioContext`s are still open.) Its silence branch sets `busyRef` and
  awaits `finalizeListen` with no `finally` (`useMusicIntelligence.ts`), unlike the two
  branches beside it: one throw leaves identification, the local match and the song-end
  detector off. A failed `decodeAudioData` in `songMap.ts` and an error in `capturePcm`
  (`fingerprint.ts`) each leave an `AudioContext` open. (14h's shared busy flag is the
  same flag, hung by a request rather than a throw.)

*Measure:* the same as `npm run inputpick` with `captureStream` removed (the source
is live after the third track); `npm run music` with a `finalizeListen` that throws once
(identification runs again).

## 14t. The clock and the controller

**Read in the code.**

- *The beat clock can hold half tempo for good.* Locked at twice the period, an onset
  between beats has `k = Math.round(0.5) = 1` and an error of half the period, outside
  the 0.3 window: −0.08. The next, on the beat: +0.15. It gains 0.07 every two beats and
  never halves (`beatClock.ts`). A half-note intro at 150 bpm, then four on the floor,
  drives `musicPace` at 75 for the song, and sound learn's bars are eight beats long.
  This is the clock's own; §10 step 3's half tempo above 148 bpm is the bar grid's.
  Halve when most off-beat onsets land near half the period, and double the same way;
  a half-note intro in `npm run kicks`.
- *MIDI timecode's full-frame locates cannot arrive.* MIDI is opened with `sysex: false`
  (`useMidi.ts`), and a browser withholds SysEx without it, so the `0xF0` branch and
  `TimecodeReader.full` never run in the app. `README.md` says both are read, and
  `timecode.ts` counts on full frames for a backward shuttle; `npm run timecode` tests
  the reader and not the hook, which is why it is green. Ask for SysEx when timecode is
  chosen (it prompts), or say in the README that only quarter frames are read, and
  check the hook's path.
- *A controller's lights stay dark after a replug.* The LED cache is cleared on
  `[enabled, ports.output, map.name]`, and `onstatechange` only refreshes the ports and
  rewires the inputs. With the output on auto, a knocked cable or a power-cycled APC
  comes back dark and stays dark until each value changes. Clear the cache, and soft
  takeover, when an output connects. (§14's opening counts a MIDI replug as handled;
  that is the inputs.)
- *Continue starts the bar again.* `App.tsx` sends Start and Continue alike to
  `clockStart`, which resets the pulse count (`tempo.ts`), and Song Position Pointer
  (0xF2) is dropped by `parseMidi`: a DAW that continues mid-bar leaves the phase up to
  three quarters of a beat off. (Start and a clock dropout are 14e's.) 14-bit pairs and
  NRPN (CC 99/98/6/38) are not decoded either, so learn and auto-map bind the coarse
  byte or the parameter number.
- ~~*Program Change is dropped* (**14t-pc**, from §30).~~ **Shipped** (`npm run soundowed`, id `pc` out of `--owed`; story in `docs/plan-shipped.md` §14t-pc).
- *The decks already know the bar* (*proposed*). Pioneer's Pro DJ Link (a CDJ's beat
  packets carry the beat within the bar and the tempo) and Denon's StageLinQ are on the
  network the show server already listens on for OSC and Art-Net. They give the true
  downbeat and tempo, which the ear gets wrong (half tempo above ~148, the one slow to
  come), and a track-load or on-air event that can stand in for fingerprinting at a new
  song. Ableton Link (§13 step 5) gives tempo and phase but not the track's bar one. A
  `server/prolink.js` beside `artnet.js`, into the beat clock as an outside source with
  14e's lead; "Decks" as a tempo source in the Sound sheet, on the phone too. The
  protocols are documented by their users, not their makers, which is the risk.

*Measure:* `npm run kicks` with a half-note intro (the tempo is 150 by the chorus);
`npm run timecode` through the hook with a SysEx full frame; a reconnected output is
sent every lit pad again; Continue after a Song Position of bar 3, beat 2 lands there.

## 14u. The desk and the shell

**Measured in headless Chromium at 1440×900 on 2026-09-28 where it says so; the rest
read in the code.**

- *The preview frame stops following the hole.* `usePreviewFrame.ts` observes
  `ref.current` once per `[enabled]`, and the desk stays up across Esc and a Perform ↔
  Design switch, so a new hole is never observed. Measured: after clean screen and Esc
  the frame stays at 0,0,1440,900 while the hole is at 288,104,824,706; a click on the
  preview lands on the hole, and every tool does nothing until a resize. After a switch,
  clean screen leaves the plate as the 824×706 box in a black window, wrong exactly when
  the laptop's screen is the show. A callback ref that observes what it is attached to.
- *Evolve wanders around the look before.* Only `applyPreset` and `updateSettings` move
  `driftAnchor` or drop `driftGlide` keys; `fadeSettingsTo` (Go), `revertLook` (Back),
  the sequencer's stages do not (`rideSetting`, a MIDI fader, does since 2026-10-11). `driftLook` holds each
  dial within 20 % of its travel of the anchor, and skips a dial the anchor has at 0.
  Measured with the real `driftLook` over 100 drifts: 1,496 of 1,560 preset-to-preset
  Gos pull a dial more than a quarter of its travel off the new look, or switch on a
  dial it had off (stardust-collapse to poster-1969: nine switched on, ten pulled);
  re-anchored at the Go, none. Re-anchor at the end of a look fade. ~~A fader is also
  fought by a glide in flight; treat a ride as a hand's write.~~ Shipped with 14f's MIDI
  half: the glide on that dial is dropped at the first message and the anchor moves to
  where the fader put it.
- ~~*⌘S never saves over the open look.*~~ Settled by QA-18: the button, ⌘S and ⌘K all
  ask for a name now, and writing over is the sheet's Replace. Do not make ⌘S write over
  again: a Save that silently wrote over the open look is what the owner reported.
- *A sequence in the set list reads "missing" on every load.* The `cues` memo reads
  `sequencerRef.current`, which is assigned further down the same render, and its
  dependencies do not change on load. Go still plays it; the list says `slow-build · seq
  · missing`. Measured.
- *One storage read can stop the app starting.* `localStorage.getItem(
  'chromaglass-palette-lock')` in a `useState` initialiser has no `try`, where every
  read around it has one; with the site's storage blocked (Chrome with the site's
  cookies blocked, some private windows) it is the one throw, and Boot says "ChromaGlass
  could not start". Measured.
- *Two hands on the phone's clean screen bring the controls back.* The long press's
  `down` overwrites its timer without clearing it (`App.tsx`), so the first finger's
  700 ms can no longer be cancelled once a second finger lands.
- *Renders nobody needs* (beside 14f): `useImperativeHandle` in `LiquidVisualizer.tsx`
  has no dependencies, so its handle of about seventy methods is rebuilt on every App
  render (30 a second through a look fade); `<audio onTimeUpdate>` re-renders the App
  about four times a second while a song plays; `getLiveEngineStatus` is passed inline,
  so Settings' 1 s tick is re-armed by every App render and does not tick while the App
  renders fast.
- ~~*After 14f's sound half (#211):* `useSongChange` sampled the song-gap detector at
  the App's render rate.~~ It listens on the ear's `onReading` now (14z-2).

*Measure:* `npm run desk` and `npm run layout` for the frame after Esc and after a
switch (the frame is the hole; a click on the preview reaches the plate); a node check
over `driftLook` for the 1,560 pairs, re-anchored; `npm run setlist` for the sequence's
name; `npm run phone` for two fingers; a load with storage blocked in `npm run panel`.

## 14v. The show takes a long time to load on the web

**Partly shipped** (2026-10-04): the opening builds its pipelines three at a time, asks for the app and the GPU earlier, asks for the display first, and an intro covers the black plate (`npm run loadtime`, `npm run intro`, `npm run startup`). What is open is below. How it was found, built and measured is in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same number.

*Shipped so far* (2026-10-04): where the opening's time went on CI's Mac (the plate black 12 to 18 s to its first step, 11 to 14 s of it fifty pipelines compiled one after another; the download a chain). Story in `docs/plan-shipped.md` §14v (moved 2026-10-29, 19m-2).

- **Shipped, 14v-5: the intro starts still, and turns once the opening's render
  pipelines are built** (2026-10-10). Turning, it stopped the Mac's frames while
  Chromium started the GPU (startup's "no stop in the opening" red on about half of
  10-10's runs); `npm run intro` line 9b. The story is in `docs/plan-shipped.md`.
- **Shipped, 14v-6: the opening asks its first fills before the display, after the mount
  frames settle** (2026-10-18, this PR). Story in `docs/plan-shipped.md` §14v-6 (moved
  2026-10-29, 19m).

- **Shipped, 14v-7: a frame gap while the intro is held still counts only the page's own work in it** (2026-10-24, the owner's choice). Story in `docs/plan-shipped.md` §14v-7 (moved 2026-10-29, 19m-2); judged by `npm run flakes -- --check 'no stop in the opening'` over the week after. Named limit: the GPU process's compiles of the app's shaders inside the still stretch are not counted (1, 1b and the first step's cap hold their length).
- **14v-8. Two edges of 14v-7's rule, from its review (#456).** (b) is shipped (2026-10-25):
  three more synthetic openings for the `seenOk` gate (long tasks not observable, the
  timer's median over its bar, no timer reading), each of which must count the gap whole;
  with `seenOk` forced true all three go wrong. (a) waits. One gap can reach 6.5 s before
  check 4 goes red: 4.5 s of it taken out as the page seen free, plus the 2 s bar. Read the
  week's `stillIdle` on the line before deciding whether the cap should be per gap; in the 37
  Mac runs since 14v-7 merged the longest wait for a frame was 0.8 to 1.6 s and the still
  intro took nothing out on any of them, so there is nothing to read yet.
- **Shipped, 14v-9: the webpage loads only itself first, and leaves the GPU for Play**
  (2026-10-28). `npm run loadtime` 4a to 4d; the story is in `docs/plan-shipped.md` §14v.
- **14v-10. The plate's opening is 8.75 s of compiling on a cold Mac: read (2026-10-28),
  nothing to ship from it.** CI's Mac, PR #511's run 40619521397: first step 13.44 s, the
  device given at 4.33 s, 56 pipelines built ahead from 4.34 to 13.09 s (25.5 s of compiles
  over three lanes, median 0.32 s; `fluid/deltaVel:rgba16float` 2.67 s,
  `fluid/liquidForces:rgba16float` 2.66 s). What was read, and what it says:
  - *The slow ones are not big.* deltaVel and liquidForces are 5 and 7 kB of source like the
    rest (their own code 0.6 and 2.5 kB), and are slow on only some runs. What is slow on every
    cold opening is whatever compute kernel is asked at 6 to 7.7 s, as the last render
    pipeline settles: the dampGrid kernels on seven of eight CI openings of 2026-10-28 (1.1 to
    2.8 s, asked within 0.01 s of the end of "held still"), and on all twelve below,
    `scaleDye`, 0.3 kB of its own code, among them at 2.2 to 2.6 s. It is not the intro
    starting to move: held still to the end, the same kernels took as long. It lines up with
    the render pipelines' first draws reaching the GPU (inferred from the times; the plate's
    first draw on a new device was 1.42 s of GPU time in #181), which is the next thing to
    time: those first uses handed over after the compute kernels instead.
  - *Neither way round it opens sooner.* `npm run openingtime` (new; not a check: it opens
    the show several ways, interleaved, each on an emptied shader cache) on PR #540's run
    40683027073, three openings each: as shipped, first step 13.91, 14.78, 14.32 s; the intro
    held still to the end of the opening 14.77, 13.54, 13.65 s; six lanes once no render
    pipeline is left 14.41, 13.68, 13.57 s; both 13.47, 13.65, 14.31 s. Six lanes doubled
    every compile (median 0.69 s against 0.36) and built no faster, so the Mac's compiler
    sets the pace, not the lanes. Both flags were taken out again. And the first step came at 13.5 to 14.8 s
    on all twelve whether the device came at 0.2 s or 5.5 s: the later the device, the faster
    the builds (9.1 s from 5.47 s, 11.5 s from 2.17 s), so part of the opening is the GPU
    process warming up, not this file's compiles. Emptying every `com.apple.metal` cache, as
    CI does, clears the browser's own shaders too; a returning visitor is never that cold.
  - *How cold a deploy leaves a returning visitor.* A Mac compiles a pipeline again only when
    its source text changes. Over the 99 commits to main since 2026-09-27 that changed shader
    source: 42 changed no fluid kernel, 42 changed one to five, and the median was one. The
    plate's display (1 to 2 s cold) changed in 38. Ten changed the shared `Sim` struct (a
    field added, renamed or re-laid), and each of those changed all of the 79 to 119 kernels
    then, since every kernel starts with `SIM_STRUCT`. Giving each kernel only the helpers it
    uses would spare the 24 of 124 that never read `S` on those ten. That is not worth the
    code, since 100 still read the struct.
  - *The stall reaches the frames.* `npm run startup` went red on #540's run 40741268086 (main's
    opening; the PR changed nothing it runs): no frame for 2.35 s from 8.70 s, 0.13 s after the
    intro stopped being held still (8.57 s), `fluid/dampGridCurv` under way. 14v-11 (below)
    since holds the intro still to the end of the opening, which the twelve timed openings
    above say costs the opening nothing. The render pipelines' first draws handed over after
    the compute kernels is the other way round the stall itself, untimed.
  - Left: on the owner's own Mac (not CI's virtual GPU), the cold opening and a
    warm one after a deploy that changed only the display. The first needs the owner's OK
    to empty the shader cache (`npm run openingtime -- --cold`); the second needs no
    emptying. What is left to cut is the count of compiles: the item below.
- **Shipped, 14v-11: the intro holds still until the whole opening is built** (2026-10-29,
  the owner's choice: never a stutter, even if it moves later). It let go at the last render
  compile with the solver's kernels still compiling, and #540's run 40741268086 went red on
  startup's "no stop in the opening" 0.13 s after (2.35 s from 8.70 s). `Quiet.go` now comes
  once the opening's last build has settled and its first uses are paid; `npm run intro`
  lines 9 and 9b hold it to that. The Mac's `startup` check 4 is the real test.
- **Shipped, 14v-12: the opening compiles a display for its own look, and the intro says
  what it is waiting for** (2026-11-14, the owner: "Things take like 30 seconds to get
  loaded and started on mobile web ... we should have the loading state present if there
  are no visuals and some kind of loading updates"). Story in `docs/plan-shipped.md` §14v-12;
  `npm run leandisplay`, `openingtime -- --variants ",lean=0"`.
- **14v-12b. The prepare log is the page's, so the intro can always read it** — **Shipped** 2026-12-22 (`docs/plan/log/2026-12/22-owed-check-lines-h.md`): closed as "a plain launch is right" (if a Linux sweep ever prints "device lost", try `present: true` there). First shipped in part 2026-11-21, the main-green thread. `npm run intro` 9, 9b and 9c failed together
  on #897's run 44906726305 and #891's 44907201603 (and once in about twelve cloud runs)
  with "no opening to read: 65 debug keys, pipelines undefined", the plate already
  stepped. `pipelines` (`pipelinesSeen`, module state in `gpu/prepare.ts`) reached
  `chromaglassDebug()` only through the renderer's spread, so the hook on `window` had a
  setup with no renderer: the setup effect had run again (its deps are `noise2D` and
  `glEpoch`, which only a lost device or a failed restart bumps) and the new run was still
  building. It now sits at the hook's top level. Intro's console capture also keeps
  "WebGPU device lost" (the app's loss line does not say ChromaGlass, so it never showed
  in "the app said"). Left then: read the next run that prints it and find why software
  WebGPU loses its device during the opening, or what else re-runs the effect.
  - 2026-12-22, #1937: PR #900 (`9806e52eb`, 2026-11-21) is still intact on `origin/main` (`d473522cc`): `pipelines: pipelinesSeen` sits at the top level of `debugState()` (`src/engine/debug.ts:213`, moved from `src/components/LiquidVisualizer.tsx` in 50c-2b) and `scripts/intro.mjs:168` keeps `/ChromaGlass|device lost/` in `page.cgSaid`. Nothing else on the page path re-runs the setup effect: `src/components/LiquidVisualizer.tsx:481` depends only on `[noise2D, glEpoch]`, `noise2D` is made once via `useState(() => makePlate(state, inbox))[0]` (`LiquidVisualizer.tsx:350-351`), and `setGlEpoch` on the page path is called only from `src/engine/start.ts:213` (post-loss retry), `src/engine/start.ts:346,349` (`s.lost.then(...)` when `!gpu.cancelled`; `s.lost` logs `WebGPU device lost:` without `ChromaGlass` at line 321), and `src/components/LiquidVisualizer.tsx:547` (`NeedsWebGpu` Retry button). `healStage` (`src/engine/guards.ts:97`) calls `stage.device.destroy()` and logs `ChromaGlass: ...; rebuilding the stage.` first. Likely cause in `scripts/intro.mjs`: line 70 calls `launchChromium(chromium)` without `{ present: true }`, so on Linux `PW_WEBGPU=1` it runs headless with the GPU watchdog enabled — the exact setup `scripts/chromium.mjs:79-96` documents as losing the SwiftShader WebGPU device at the first present (`"A valid external Instance reference no longer exists"`) or on a watchdog kill during opening compiles/first steps. Tracked in `docs/plan/needs/14v-12b-intro-device-lost.md`.
  - 2026-12-22, #2006: PR #900 (`9806e52eb`, 2026-11-21) is still intact on `origin/main` (`d473522cc`): `pipelines: pipelinesSeen` sits at the top level of `debugState()` (`src/engine/debug.ts:213`, moved from `src/components/LiquidVisualizer.tsx` in 50c-2b) and `scripts/intro.mjs:168` keeps `/ChromaGlass|device lost/` in `page.cgSaid`. Nothing else on the page path re-runs the setup effect: `src/components/LiquidVisualizer.tsx:481` depends only on `[noise2D, glEpoch]`, `noise2D` is made once via `useState(() => makePlate(state, inbox))[0]` (`LiquidVisualizer.tsx:350-351`), and `setGlEpoch` on the page path is called only from `src/engine/start.ts:213` (post-loss retry), `src/engine/start.ts:346,349` (`s.lost.then(...)` when `!gpu.cancelled`; `s.lost` logs `WebGPU device lost:` without `ChromaGlass` at line 321), and `src/components/LiquidVisualizer.tsx:547` (`NeedsWebGpu` Retry button). `healStage` (`src/engine/guards.ts:97`) calls `stage.device.destroy()` and logs `ChromaGlass: ...; rebuilding the stage.` first. Likely cause in `scripts/intro.mjs`: line 70 calls `launchChromium(chromium)` without `{ present: true }`, so on Linux `PW_WEBGPU=1` it runs headless with the GPU watchdog enabled — the exact setup `scripts/chromium.mjs:79-96` documents as losing the SwiftShader WebGPU device at the first present (`"A valid external Instance reference no longer exists"`) or on a watchdog kill during opening compiles/first steps. Tracked in `docs/plan/needs/14v-12b-intro-device-lost.md`.
  - 2026-12-22, #1995: closed as "plain launch is right"; if a Linux sweep ever prints "device lost",   try present there.
  - 2026-12-22, #2097: PR #900 (`9806e52eb`, 2026-11-21) is still intact on `origin/main` (`d473522cc`): `pipelines: pipelinesSeen` sits at the top level of `debugState()` (`src/engine/debug.ts:213`, moved from `src/components/LiquidVisualizer.tsx` in 50c-2b) and `scripts/intro.mjs:168` keeps `/ChromaGlass|device lost/` in `page.cgSaid`. Nothing else on the page path re-runs the setup effect: `src/components/LiquidVisualizer.tsx:481` depends only on `[noise2D, glEpoch]`, `noise2D` is made once via `useState(() => makePlate(state, inbox))[0]` (`LiquidVisualizer.tsx:350-351`), and `setGlEpoch` on the page path is called only from `src/engine/start.ts:213` (post-loss retry), `src/engine/start.ts:346,349` (`s.lost.then(...)` when `!gpu.cancelled`; `s.lost` logs `WebGPU device lost:` without `ChromaGlass` at line 321), and `src/components/LiquidVisualizer.tsx:547` (`NeedsWebGpu` Retry button). `healStage` (`src/engine/guards.ts:97`) calls `stage.device.destroy()` and logs `ChromaGlass: ...; rebuilding the stage.` first. Likely cause in `scripts/intro.mjs`: line 70 calls `launchChromium(chromium)` without `{ present: true }`, so on Linux `PW_WEBGPU=1` it runs headless with the GPU watchdog enabled — the exact setup `scripts/chromium.mjs:79-96` documents as losing the SwiftShader WebGPU device at the first present (`"A valid external Instance reference no longer exists"`) or on a watchdog kill during opening compiles/first steps. Tracked in `docs/plan/needs/14v-12b-intro-device-lost.md`.
  - 2026-12-22, #2097: closed as "plain launch is right"; if a Linux sweep ever prints "device lost",   try present there.
  - 2026-12-22, #2332: PR #900 (`9806e52eb`, 2026-11-21) is still intact on `origin/main` (`d473522cc`): `pipelines: pipelinesSeen` sits at the top level of `debugState()` (`src/engine/debug.ts:213`, moved from `src/components/LiquidVisualizer.tsx` in 50c-2b) and `scripts/intro.mjs:168` keeps `/ChromaGlass|device lost/` in `page.cgSaid`. Nothing else on the page path re-runs the setup effect: `src/components/LiquidVisualizer.tsx:481` depends only on `[noise2D, glEpoch]`, `noise2D` is made once via `useState(() => makePlate(state, inbox))[0]` (`LiquidVisualizer.tsx:350-351`), and `setGlEpoch` on the page path is called only from `src/engine/start.ts:213` (post-loss retry), `src/engine/start.ts:346,349` (`s.lost.then(...)` when `!gpu.cancelled`; `s.lost` logs `WebGPU device lost:` without `ChromaGlass` at line 321), and `src/components/LiquidVisualizer.tsx:547` (`NeedsWebGpu` Retry button). `healStage` (`src/engine/guards.ts:97`) calls `stage.device.destroy()` and logs `ChromaGlass: ...; rebuilding the stage.` first. Likely cause in `scripts/intro.mjs`: line 70 calls `launchChromium(chromium)` without `{ present: true }`, so on Linux `PW_WEBGPU=1` it runs headless with the GPU watchdog enabled — the exact setup `scripts/chromium.mjs:79-96` documents as losing the SwiftShader WebGPU device at the first present (`"A valid external Instance reference no longer exists"`) or on a watchdog kill during opening compiles/first steps. Tracked in `docs/plan/needs/14v-12b-intro-device-lost.md`.
  - 2026-12-22, #2332: closed as "plain launch is right"; if a Linux sweep ever prints "device lost",   try present there.
  - 2026-12-22, #2035: PR #900 (`9806e52eb`, 2026-11-21) is still intact on `origin/main` (`d473522cc`): `pipelines: pipelinesSeen` sits at the top level of `debugState()` (`src/engine/debug.ts:213`, moved from `src/components/LiquidVisualizer.tsx` in 50c-2b) and `scripts/intro.mjs:168` keeps `/ChromaGlass|device lost/` in `page.cgSaid`. Nothing else on the page path re-runs the setup effect: `src/components/LiquidVisualizer.tsx:481` depends only on `[noise2D, glEpoch]`, `noise2D` is made once via `useState(() => makePlate(state, inbox))[0]` (`LiquidVisualizer.tsx:350-351`), and `setGlEpoch` on the page path is called only from `src/engine/start.ts:213` (post-loss retry), `src/engine/start.ts:346,349` (`s.lost.then(...)` when `!gpu.cancelled`; `s.lost` logs `WebGPU device lost:` without `ChromaGlass` at line 321), and `src/components/LiquidVisualizer.tsx:547` (`NeedsWebGpu` Retry button). `healStage` (`src/engine/guards.ts:97`) calls `stage.device.destroy()` and logs `ChromaGlass: ...; rebuilding the stage.` first. Likely cause in `scripts/intro.mjs`: line 70 calls `launchChromium(chromium)` without `{ present: true }`, so on Linux `PW_WEBGPU=1` it runs headless with the GPU watchdog enabled — the exact setup `scripts/chromium.mjs:79-96` documents as losing the SwiftShader WebGPU device at the first present (`"A valid external Instance reference no longer exists"`) or on a watchdog kill during opening compiles/first steps. Tracked in `docs/plan/needs/14v-12b-intro-device-lost.md`.
  - 2026-12-22, #2035: closed as "plain launch is right"; if a Linux sweep ever prints "device lost",   try present there.
- **14v-13. Found: the phone's own numbers are unread.** Every number in 14v-12 is software
  WebGPU's (all CPU, the nearest thing to a phone's compiler in a cloud session) or a Mac's.
  The loading line now prints the seconds beside each stage; read them on the owner's
  phone (cold, after a deploy that changed the display, and warm), and on an Android
  phone, and write where the thirty seconds went. If the chunks' download is a large share
  (the app is two 1.2 MB scripts, 391 and 370 kB gzipped), that is 14v-15.
- **14v-14. Found: the flipped displays are still whole.** The camera's, the film stock's
  and the lens pass's scene display are built behind the show whole (one 5 to 8 s compile
  each on software WebGPU); a look that opens on the camera (`open.camera`) or film stock
  (`open.stock`) waits for one whole display in its opening. A lean flipped display for
  those looks is the same mechanism with `toTexture`; `leandisplay` would need a flipped
  draw. Now red in the cloud on main too (2026-11-27, 51c's thread: `npm run leandisplay` FAILs
  mushy-mushy and soapy-mess, plate and closeup, "drew with display rgba16float flipped aux,
  0 of 102400 bytes differ"): two of the owner's house looks (34b-7) open under the lens pass,
  so they draw its whole flipped display, and the check wants their lean one.
- **14v-16. Found: three moiré tests are true on every look.** `U.moireSheetA > 0.5`,
  `U.moireSheetB > 0.5` and `U.moireFlip > 0.5` test the sheets' names, which every look
  has, while the ink's amount (`moireAmount`, 0 on all but the moiré looks) is what turns
  them off, inside `moireSheets`. Testing the amount at the call would let the lean display
  leave the moiré out on 34 of 41 looks (`displayLean.ts` cannot gate a test every look passes).
- **14v-17. Found: a lost device's rebuild is a grey line on black.** "rebuilding the
  plate…" (`LiquidVisualizer.tsx`, `gl-lost`) is all a viewer sees while a replacement
  device opens, which is the whole opening again; it should be the intro's mark and its
  loading line. `LiquidVisualizer.tsx` is over its size ceiling, so the caption moves to a
  small component first.
- **14v-19. Found: the first frame's words change as the half behind the show begins.**
  `go()` says "Pouring the first frame" synchronously at the end of the opening, and
  `prepareShow` goes straight on to the half behind the show, whose first ask is a
  render pipeline (`later` sorts render first), so that picture too is painted with a
  compile under way. Line 9c reads only the opening's compiles and cannot see it. The
  same remedy (tell it on the next frame, or ask the later half's first compile a frame
  after `go`) and a 9c that reads the first later compile too.
- *Fewer compiles: kernels that run back to back fused.* With the lanes busy, the
  opening is the sum of its compiles over three: 0.33 s median each with three in
  flight. The solver's small kernels are each a full compile however little they do
  (most are 4–6 kB of source, the shared Sim struct and a few lines); pairs that run
  one after the other on the same cells (`decayDye` and `decayVel`, the multigrid's
  restrict and zero) could be one dispatch writing both, which is fewer compiles and
  fewer dispatches a step. Each fusion changes the solver's step, so each wants
  `physics`, `thingap` and the Mac's frame time, not just `startup`.
- **Changed after it shipped (2026-10-04, #254): one render pipeline compiling at a time.** Story in `docs/plan-shipped.md` §14v (moved 2026-10-29, 19m-2). Still to read: whether it narrows the spread, from the next deploys' readings.
- *Fewer or smaller opening pipelines.* `plate/display` alone is 1.5–2.2 s cold, and
  every look opens on the same forty-three; a display shader split by what the look
  turns on, or kernels that share one pipeline, would cut the compile itself. Measure
  with `npm run startup`'s "built ahead" line.
- *More lanes.* All at once held the page for 8.6 s (`gpu/prepare.ts`); three is
  the default; four or more may still hold under `startup`'s 2 s gap.
- *The first compile waits on Chromium starting the GPU* (2.5–3.7 s of the
  opening, `fluid/fill`), at about a second after load on CI's Mac whenever the
  device is asked for: asking at boot did not move it there. Whether it moves on
  the web, where the app's download takes longer, is unmeasured.

## 14aa-3. The governor climbs back to sixty steps into a stutter (shipped 2026-10-25)
- **14aa-4** (open, a named shortcut): a climb's cost is predicted from the cells for a
  step and the pixels for the drawing. Neither is the machine's own: Poster's step went
  8.2 → 25.1 ms from 512² to 768² on the owner's Mac, 3.1 times for 2.25 times the cells (the
  larger grid's textures leave the cache), and part of the drawing does not scale with the
  pixels at all, so a pixel climb is predicted dearer than it is and a grid climb cheaper.
  Learn each rung's ratio from the frames it has drawn this session (a step's cost on every
  grid visited, the drawing's on every pixel share) and predict from that. Two trades this
  shortcut makes today, both visible next to the old governor (the review of #474): a light
  look tops out a rung lower (512² at two pixels, where the old governor climbed on to 768²
  at two pixels and sixty steps, predicted 11.6 ms against the 9 ms budget), and after one
  busy tab a light look climbs to 768² at thirty steps and sixty never comes back (the old
  governor had it back in about ninety seconds). The second could also be priced: give up
  the rung again when that wins back sixty under budget.
  - 2026-12-25, #2332: 2026-12-25: a climb to another rate is now priced with the ratio measured between the   two rates (53-2b-1); a climb to a grid never visited is still predicted from the cells.
  - 2026-12-25, #2197: 2026-12-25: a climb to another rate is now priced with the ratio measured between the   two rates (53-2b-1); a climb to a grid never visited is still predicted from the cells.
- **14aa-6** (open): `npm run stutter` runs by hand on the Mac (the watcher). Whether it joins
  a Mac shard depends on what the CI runner's GPU makes of Poster, which no run has asked yet.
  *Measured 2026-12-05 on the owner's Mac (Apple M4, Metal, `4950fa9b`, 3 × 180 s, ~9.5 min):*
  all 9 lines pass (`poster-1969` 0 late / 0 on-time after opening, 0 climbs, ends `256²@1` 30/s
  at GPU 7.2 ms/frame, 4.1 ms/step; `classic` 0 / 0, 0 climbs, ends `256²@1` 30/s at 8.4 / 6.7 ms;
  `neon-coral-reef` 4 late in 170 s, max 2 in 10 s, 0 on-time, 0 climbs, ends `256²@1` 30/s at
  12.7 / 8.5 ms). *Why it cannot join `macos-15` Mac shards as-is (from deploy `47552930683`,
  `webgpu-smoke` on `macos-15`):* (1) `macos-15` grants `timestamps false` (so `governor.ts` sees
  ~0.8 ms JS time, `workAt` cannot price climbs, and `dropping`'s `emaWork > WORK_BUDGET_MS`
  never fires — needs §53 step 12's timing fallback); (2) the VM's headless display asks for
  2.7–30 fps (`realDt > 25 ms`, triggering `lateStepFramesRef` even at 30 steps/s); (3) all five
  Mac shards already run 15–25 min on `macos-15` (over the 18-min bar), leaving no room for a
  ~9.5-min check without a sixth shard or pinning to `owner-mac` (owner/Claude CI decision).

## 14ab. What else runs on the CPU every frame (found with 14aa, read in the code)

An inventory of the frame loop's own CPU work, 2026-10-24. Ranked by what a show pays.

- **14ab-14** (open; found with 14ab-6) *The rings' edges were the canvas's antialiasing, now
  the distance plus a half.* Both the GPU's rings and rasterDrops' drops take a pixel's
  coverage as the distance to the edge plus a half, which is off by up to a tenth of a pixel
  (26 levels) at a corner and round a bead a pixel or two across: `npm run beadmask` reads 27
  rim pixels past 24 levels of 59,000. The beads' true share of a pixel (an exact circle's
  area, or four by four samples on the edge pixels alone) would close it for both, and the
  drops' check would move with it. Judge by eye at 3x in the closeup first (`docs/judging.md`; judging skipped 2026-11-29, 54h-2).
- **14ab-10** *Two of `npm run wall`'s lines judge the Mac runner, not the gate.* On #441's
  tools shard, two attempts on one head were each red on one line of 224, a different line
  each time. Attempt 1 failed "both windows animating, 0.25 of a refresh behind", which read
  1.1x, against a bar of 1.05: 21.9 drawn against 20.4 served, with displays at 19.4 and
  30.1 Hz. Attempt 2 failed "both windows were handed the same refreshes", which read 1.154x
  (17.2 served against 14.9), over its bar of 1.15. The PR changes neither `drawGate.ts` nor the place frames are offered
  to it. The runner was handing each window 11 to 30 of its 60 refreshes. Green runs that
  night handed 13 to 40, and #461's green run read 1.13x on the same line. The lines' own
  comments say a starved runner's late timers part the two windows' frames by themselves. Find
  a measure of the gate's fault that holds at a quarter of the display's refreshes, or a
  starvation reading that sets the line aside and says so. The bar itself stays where it is.
  *Checked 2026-12-05 on `origin/main` (`9ccaac03`; no check or code changed — check changes
  are Claude Code's alone under `docs/handoff.md` and `AGENTS.md`):*
  (1) *Why Attempt 1 read `20.4 served < 30.1 wallHz` at `0.25 of a refresh behind`:* `measure()`
  (`scripts/wall.mjs:879-890, 927`) sets `apart = 0.6 * (refreshMs ?? 1000 / 60)` from that
  2 s window's own `refreshGap()` rather than `displayMs` (unlike `busyRefresh` at line `1279`).
  When a starved 2 s window has `< 3` single-refresh gaps (`~16.7 ms`), `refreshGap()` falls
  back to two refreshes (`~33.3 ms`), making `apart ≈ 20.0 ms > 16.67 ms` so `served` collapses
  consecutive 60 Hz refreshes in `wall` itself into one slot while `DrawGate` (`src/lib/drawGate.ts:343`)
  lets a clock's own next refresh draw via `ownNext`.
  (2) *Why Attempt 2 read `1.154x` on `"both windows were handed the same refreshes"`:*
  `oneMachine = m.servedHz / Math.max(1, m.hz, m.wallHz)` (`scripts/wall.mjs:1338-1341`)
  mixes the runner's independent per-window frame drops (11–30 of 60 Hz) with `__missBook`'s
  shared misses, even when `bookEntry` held one book (`b.wallOwn === 0`, `b.both >= 10`,
  `b.apart.most - b.apart.least <= 4`).
  (3) *Measured on the owner's Mac (`origin/main` `9ccaac03`, Apple M4, Metal, `npm run wall`):*
  `236/237 checks passed` (exit 1): `wall 0.25 of a refresh behind` passed at `1.0x` (`37.0 drawn/s`
  vs `37.0 served`, displays `37.0` and `35.0 Hz`); `wall on its own clock, thread busy` passed
  at `1.00x` (`17.4 served/s`, windows `17.4` and `16.7 Hz`); `wall on its own clock` failed
  `"and the gate skipped a show frame only where an ask drew"` (`35.7` show frames skipped/s vs
  `33.2` asks drawn, `m.skippedFrame <= m.gate.ask + 2`, displays `35.7` and `33.2 Hz`).
- **14ab-12** (**closed** 2026-10-30, measured on the owner's Mac, #590; found with 14ab-2)
  *A pour's splats fold at once, and the fold runs the step's forces.* `applySplats` ends with
  `foldDeltas`, which besides adding the deltas runs `liquidForces` (a dt-scaled push from the
  soap, the bodies and the polar liquid) and `squeezeUpdate` (the gap's own update, which the
  step runs itself when no deltas were applied). So a frame whose tools lay splats would run
  those once more than a frame that lays none.

  *What was measured.* Soap Film (`look=soap-film`, liquids soap and water in
  `PRESET_LIQUIDS`), a still plate (no motor, no sound, no automation, drop height 0),
  `sim=256`, the Dropper with the Soap bottle held at one spot (0.523, 0.409 of the plate)
  for ten seconds through the real pointer, or not pressed at all. A is main at `0d961bbb`;
  B is main with `applySplats` folding the dye and flow alone (the diff is on #590). Four
  A/B pairs with the tool, two without, A/B/A/B, on the owner's Mac (adapter
  `apple metal-3`, Chromium headed). Read on the GPU's own fields: the flow speed in a ring
  0.04 to 0.10 plate widths round the spot (`readField('vel')`), the soap that
  `liquidForces` pushes from (`liquids0.r`) as its rms radius and the radius holding 90% of
  it, and the gap within 0.02 of the spot (`readSqueeze`). And, by wrapping the solver's
  methods for the run, how often each was called.

  | ten seconds of the Dropper | A (4 runs) | B (4 runs) |
  |---|---|---|
  | ring flow at 10 s, mean | 0.204, 0.234, 0.234, 0.265 | 0.242, 0.332, 0.192, 0.282 |
  | ring flow at 10 s, max | 0.375, 0.441, 0.439, 0.488 | 0.443, 0.625, 0.358, 0.509 |
  | soap rms radius at 2 / 5 / 10 s | 0.0313–0.0314 / 0.0442–0.0444 / 0.0592–0.0607 | 0.0290–0.0314 / 0.0426–0.0447 / 0.0580–0.0594 |
  | soap r90 at 10 s | 0.0813, 0.0814, 0.0813, 0.0833 | 0.0792, 0.0813, 0.0814, 0.0813 |
  | gap at the spot, 2 to 10 s | 0.03000 | 0.03000 |
  | steps in the 10 s | 601–638 | 576–604 |
  | `applySplats` calls | 0 | 0 |
  | folds (`applyDeltas`) / steps, most folds between two steps | = steps, 1 | = steps, 1 |

  With no tool (A twice, B twice): ring flow 1.8e-6, 4.8e-6 (A) and 4.3e-7, 2.7e-8 (B), no
  soap within 0.3 of the spot, the gap 0.03000, every step one fold and none skipped (599 to
  603 steps, as many folds). The two arms agree there, so the patch did not touch the step.

  *Verdict: B does not differ from A beyond the spread, and cannot.* The ring flow scatters
  by 0.19 to 0.33 run to run in either arm (the stream churns and the reads are by the wall
  clock); the soap's radius agrees to 2e-4 wherever the run took about 600 steps (B's
  0.0290 at 2 s is its one run that took 576). The reason is in the counts: **nothing calls
  `applySplats`.** No `SplatList` is made anywhere in `src/`, `scripts/` or the lab; the
  Dropper lays CPU deltas (`addDensity`, `liquid.deposit`) that go through `flushDeltas` →
  `applyDeltas` → `foldDeltas` once a step at most, and a step that flushed skips its own
  `squeezeUpdate` (`step(p, applied)`), so the gap's update runs once a step either way and
  `liquidForces` once a flushed step. A second fold before a step is possible only through
  `pullStateFromGpu`'s flush, which clears `dirty`, so the step after it does not fold
  again. Nothing to fix in `fluid.ts`, so no 14ab-12a. Seen on the way and left for whoever
  next owns them: on Soap Film every step flushed even with no tool (603 of 603), so there
  the liquids' forces run once a step whatever 15e-1 says of a plate nothing is laid in; and
  `applySplats` with `gpu/splats.ts` is code nothing runs.
- **14ab-18** (open, found with 14ab-17) *No Mac CI runner has timestamps*, so neither the readout
  nor `npm run stages` can be held in CI against a real GPU's numbers; the costliest passes are
  measured on the owner's Mac by hand. A bar on the share of the frame the pressure solve takes
  would need the owner's Mac as a runner for it.
- **14ab-11** (open, found with 14ab-4) *The deltas' whole-grid writers and the GPU's whole
  passes.* The writers that still set `dirty = true` send all 192² rows: the room's and the
  film's stir (whole by nature), but also a press, a lift, a carry, a pop and the liquids'
  step, which know their discs and could say them with `rows.add` as the hand does. And on
  the GPU, `applyDeltas` still upsamples the three delta grids and folds them over the
  whole plate each flush; a dispatch over the written bands' rows (scaled to N) would do.
  `npm run frameuploads` holds whichever writer moves to rows to its own scan.
  *Part shipped (2026-11-13):* every writer through `squishCell` (a press, a lift, a
  splash, a bubble's press, a kick's hold and give-back, the bass's hand) marks its
  cell's row (`DeltaRows.cell`); frameuploads' new frames read 1.327 MB a step → 0.04
  to 0.24 MB for them. The liquids' step with the GPU holding the liquids asks for no
  flush at all (since 15e-1 nothing of the liquids' is left in the fold): 1.327 MB a
  step → 0, and no fold. Still
  whole: the room's and film's stir, the rhythm sheet, a carry, and the GPU's
  whole-plate fold in `applyDeltas`.
## 14ac. Cartoons that ship with the app, and the video pour's stutter (shipped, asked 2026-10-24; the shelf removed 2026-11-13)

**Shipped** (2026-10-24): public domain cartoons, poured as dye or played as the film from a
shelf. Story in `docs/plan-shipped.md` §14ac (moved 2026-10-29, 19m). **Removed** (2026-11-13,
14ag, the owner's call: "people can figure out their own videos"): the shelf, the files and
`npm run cartoons`; 14ab-1's fix (the pour handed over once) stays and `npm run myvideo` holds it.
14ac-1 (a poured file has no Stop) is shipped by 14ag's row; 14ac-3 to -7 went with the shelf.

Open:

- **14ac-2** *The pour's dye is the picture's light, a shortcut.* The pour keys out dark
  pixels and lays every lighter one as dye of its own colour, and pushes the plate along the
  picture's brightness gradient where the frame changed (`LiquidVisualizer.tsx`, "Video
  Pour"). A black-and-white cartoon is mostly a light background, so it pours mostly white
  over the whole dish, with the figures as holes in it. Nothing in a real liquid show works
  like this: a film there is projected through the dish (which is what Film does), not
  dissolved into it. Two ways to look at: an Ink key that pours the picture's *dark* lines
  as dye (the ink of a cartoon is its drawing), and the picture as light on the plate rather
  than as dye in it. Judge first (§66; judging skipped 2026-11-29, 54h-2), then pick. The shortcut is the same for a video of one's own; 14ag-3 is
  where the real alternatives were put to the owner.

## 14ae. One Record button (shipped, asked 2026-10-24)
- **14ae-1** *Song film still lives in the music player too.* Its film icon stays beside the
  song it renders; the panel's row opens the same sheet. Phase 3 of the Clear Controls audit
  (one home per setting) decides which stays.
  - 2026-12-22, #1937: Checked on `origin/main` (`2d2c85ff5`) and PR history (#463 shipped `14ae` leaving `14ae-1` open; no open PR touches `14ae-1`).   - Music player icon: `src/App.tsx:2181-2189` (`data-testid="render-song"`), pinned by `scripts/tiersRender.mjs:31`.   - Record panel row: `src/components/RecordPanel.tsx:542-567` (`data-testid="record-song-film"`, wired at `src/App.tsx:2592`), pinned by `scripts/record.mjs:60-61`.   - Both entry points open the same `RenderPanel` sheet (`setRenderOpen(true)` and `setLibraryOpen(false)`).   - Tracked in `docs/plan/needs/14ae-1-song-film-home.md`.
  - 2026-12-22, #2006: Checked on `origin/main` (`2d2c85ff5`) and PR history (#463 shipped `14ae` leaving `14ae-1` open; no open PR touches `14ae-1`).   - Music player icon: `src/App.tsx:2181-2189` (`data-testid="render-song"`), pinned by `scripts/tiersRender.mjs:31`.   - Record panel row: `src/components/RecordPanel.tsx:542-567` (`data-testid="record-song-film"`, wired at `src/App.tsx:2592`), pinned by `scripts/record.mjs:60-61`.   - Both entry points open the same `RenderPanel` sheet (`setRenderOpen(true)` and `setLibraryOpen(false)`).   - Tracked in `docs/plan/needs/14ae-1-song-film-home.md`.
  - 2026-12-22, #2097: Checked on `origin/main` (`2d2c85ff5`) and PR history (#463 shipped `14ae` leaving `14ae-1` open; no open PR touches `14ae-1`).   - Music player icon: `src/App.tsx:2181-2189` (`data-testid="render-song"`), pinned by `scripts/tiersRender.mjs:31`.   - Record panel row: `src/components/RecordPanel.tsx:542-567` (`data-testid="record-song-film"`, wired at `src/App.tsx:2592`), pinned by `scripts/record.mjs:60-61`.   - Both entry points open the same `RenderPanel` sheet (`setRenderOpen(true)` and `setLibraryOpen(false)`).   - Tracked in `docs/plan/needs/14ae-1-song-film-home.md`.
  - 2026-12-22, #2332: Checked on `origin/main` (`2d2c85ff5`) and PR history (#463 shipped `14ae` leaving `14ae-1` open; no open PR touches `14ae-1`).   - Music player icon: `src/App.tsx:2181-2189` (`data-testid="render-song"`), pinned by `scripts/tiersRender.mjs:31`.   - Record panel row: `src/components/RecordPanel.tsx:542-567` (`data-testid="record-song-film"`, wired at `src/App.tsx:2592`), pinned by `scripts/record.mjs:60-61`.   - Both entry points open the same `RenderPanel` sheet (`setRenderOpen(true)` and `setLibraryOpen(false)`).   - Tracked in `docs/plan/needs/14ae-1-song-film-home.md`.
  - 2026-12-22, #2035: Checked on `origin/main` (`2d2c85ff5`) and PR history (#463 shipped `14ae` leaving `14ae-1` open; no open PR touches `14ae-1`).   - Music player icon: `src/App.tsx:2181-2189` (`data-testid="render-song"`), pinned by `scripts/tiersRender.mjs:31`.   - Record panel row: `src/components/RecordPanel.tsx:542-567` (`data-testid="record-song-film"`, wired at `src/App.tsx:2592`), pinned by `scripts/record.mjs:60-61`.   - Both entry points open the same `RenderPanel` sheet (`setRenderOpen(true)` and `setLibraryOpen(false)`).   - Tracked in `docs/plan/needs/14ae-1-song-film-home.md`.
- **14ae-2** *A still of the plate.* There is no "Save picture" (only the crash report's
  screenshot). A fourth card in the Record panel; the plate's frame is one `toBlob` away.
- **14ae-3** *Recording MIDI or automation.* Nothing records a controller's or a ride's
  movements; the Take keeps only the hands on the plate. Wanted only if the owner asks.