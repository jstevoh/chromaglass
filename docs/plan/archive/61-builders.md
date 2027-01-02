# Archive: 61. A platform outside builders can build into: gadgets, shared looks, add-ons (asked 2026-12-26)

The closed items of [`docs/plan/61-builders.md`](../61-builders.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 61a. Gadgets on the network

- **61a-1. The contract and its red checks.** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-61a-1-link-contract.md`). *(M, Claude, first; everything waits on it.)*
  `docs/link.md`: protocol version 1, the hello, every message out and in with units and
  ranges, what is refused and the words it is refused with. The checks for the rows below
  land with it, each owed line printing its number: `npm run devicelink` (feed, dials),
  `npm run flowfeed` (motion), `npm run kit` (stand-in, examples, page). No app code.
- **61a-2. The device role.** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-61a-2-device-role.md`). *(M, Claude, after 61a-1.)* A `device` hello on the show
  server, paired like a TV (four digits, Allow on the laptop, its own key, Forget), Listen
  or Play, held by the assistant's guard with its own counters so a gadget cannot spend the
  assistant's allowance. Pass: no key, a wrong key and a forgotten key each get nothing; a
  room setting is refused; a device dropped mid-gesture leaves no finger down.
  The key it needs is Home or Pro, like Claude's control (44l-1; the owner, 2026-12-26).
  - 2026-12-26, #2478: `server/device-dials.json` was three dials behind the app on `main`. The gadget table (#2469) and Galaxy's Film Arms, Film Pulse and Film Stars (#2370) landed within half an hour of each other, each green alone, so `assistantsettings` was red on every open PR (4 of 6). The table is made again here: 6 of 6, 325 dials.
  - 2026-12-26, #2467: `npm run devicelink -- --owed=role,feed`; take `role` out.
  - 2026-12-26, #2488: `npm run build` regenerated `server/device-dials.json` with three `clearFilm*` dials already on `origin/main` (`clearFilmArms`, `clearFilmPulse`, `clearFilmStars`); restored out of this PR so `server/` stays untouched.
- **61a-3. The feed to devices.** — **Shipped** 2026-12-26, #2517 (`docs/plan/log/2026-12/26-61a-3.md`). *(S, Antigravity, after 61a-2.)* What `feedMessages`
  sends, as the contract's JSON, to every device that listens, and each beat at once and
  not on the next tick. Pass: a beat inside 50 ms on loopback, and a device that reads
  slowly is skipped, never queued.
  - 2026-12-26, #2467: take `feed` out of the same list. One `feed` for each `lights` report, none without.
  - 2026-12-26, #2467: allowed gadgets are `devices.connected()` and each one's socket `devices.socketOf(id)`; the page already sends its full   reports while one is connected (`useRemote`, `src/lib/gadgetsHeard.ts`). Take `feed` out of `--owed`.
  - 2026-12-26, #2517: the packed Mac app filter in `desktop/electron-builder.config.cjs` includes both `deviceFeed.js` and `addons.js` because `npm run assistant` checks every relative import of `server/remote-server.js`.
  - 2026-12-26, #2503: `useShowFeed` currently checks `oscOut?.on && oscOut.pro` for `motionReport()`; when wiring the device feed, also pass `gadgetHeard` (already tracked in `useRemote`) so connected gadgets receive `motion` when OSC out is off.
  - 2026-12-26, #2482: `feedOf` (`server/deviceFeed.js`) makes the contract's feed from the page's report. Send the same to gadgets.
- **61a-4. The liquid's motion in the feed.** — **Shipped** 2026-12-26, #2503 (`docs/plan/log/2026-12/26-61a-4.md`). *(M, Antigravity, physics lane, after 61a-1.)*
  Mean speed, turning (the sign and size of the curl) and direction for the plate, read from
  the solver's velocity field, at the feed's rate or slower, and into OSC out as well. The
  readback the frame already makes (`src/gpu/readGate.ts`) may carry the flow: read what
  the mirror holds before adding a second one. Pass: a swirl of known speed laid in the
  lab reads that speed within 10% (a guess at the bar) and the right hand of turning; still
  liquid reads zero; no readback when nobody listens. Waits while `plateWorker` is another
  PR's.
  - 2026-12-26, #2467: `npm run flowfeed -- --owed=motion,layers,osc,door`; its header names the functions to build.   On the old plate a push lasts one step, so its reading falls to nothing between hands: what the check   lays is laid again every step. The frame's cost wants a real GPU and is not measured.
  - 2026-12-26, #2503: `docs/link.md` specifies weighting multiple layers by `fill` (equal when all layers are empty), overriding the brief's wording "by area". Live frame cost cannot be measured in the cloud; filed `docs/plan/needs/61a-4-frame-cost.md` for a MacBook Pro reading with and without a listener.
- **61a-5. The dials a device may turn.** — **Shipped** 2026-12-26, #2485 (`docs/plan/log/2026-12/26-61a-5.md`). *(S, Antigravity, after 61a-1.)* Made from
  `mcp/assistant-settings.json`, so it cannot drift: key, words, range, default, unit.
  - 2026-12-26, #2467: `npm run kit`, take `dials` out. Build it before 61a-7, which answers from the same list.
  - 2026-12-26, #2485: `npm run kit` compares `kit/dials.json` against fresh `PIN_RANGE`, `DEFAULT_SETTINGS`, and `server/assistant-room-keys.json` on every run; `scripts/assistantsettings.mjs` was left untouched so no check script changed.
- **61a-6. Devices on the desk and the phone.** — **Shipped** 2026-12-26, #2488 (`docs/plan/log/2026-12/26-61a-6.md`). *(M, Antigravity, after 61a-2.)* A list with
  Allow, Listen or Play, Forget, and Stop all. `npm run phone`, `npm run desk`, `npm run panel`.
  - 2026-12-26, #2467: the page gets `device-list` and sends `devices-on`, `device-allow`, `device-refuse`,   `device-mode`, `device-forget` (`remoteProtocol.ts`). Only the display may; a phone's screen has to go through it.
  - 2026-12-26, #2517: `src/app/useShowFeed.ts` now reads `useDevices()` from `src/lib/devices.ts` so `motion` and `beat` run whenever a gadget is connected and stop as soon as none is (unless OSC out is on or an add-on is running).
  - 2026-12-26, #2488: `npm run devicelink -- --owed=feed` reported `without "only its own lean"` failing to finish identically before and after our edits, and `npm run phone` reported the pre-existing `79 % opacity` reading on `phoneClean.mjs` (`oklab(0.999994 ... / 0.8)`).
- **61a-7. The pretend ChromaGlass.** — **Shipped** 2026-12-26, #2501 (`docs/plan/log/2026-12/26-61a-7.md`). *(M, Antigravity, after 61a-1.)* One command with no
  dependencies that speaks the contract, plays a made-up song and draws the dials it is
  sent. Pass: the same script of messages gets the same answers from it and from the real
  server. This is also the stand-in show 44l-2 asks for: build it once.
  - 2026-12-26, #2467: take `stand-in` out. The same script is played to the real server and to the pretend one.
  - 2026-12-26, #2485: `kit/pretend.mjs` can now read `kit/dials.json` directly for the dial list, ranges, and defaults.
  - 2026-12-26, #2501: on macOS, the loopback-only vs `0.0.0.0` probe against `127.0.0.2` is skipped by `scripts/kitstand.mjs` (`ELSEWHERE` is Linux-only), so CI on Ubuntu will run those two lines.
  - 2026-12-26, #2501: beat timing on loopback measured `15 beats, the latest 4 ms after its own time` (bar: median `< 20` ms, second-latest `< 50` ms), with gaps `521`/`522` ms against `522` ms expected.
- **61a-9. The page to paste into an AI.** — **Shipped** 2026-12-26, #2534 (`docs/plan/log/2026-12/26-61a-9.md`). *(M, Antigravity, after 61a-7.)* Built from
  `docs/link.md` and 61a-5, so it cannot fall behind. Pass: the cold build. A fresh AI given
  the page alone, and nothing of this repository, builds the strip and the knobs, and both
  work first time against 61a-7.
  - 2026-12-26, #2467: take `page` out of the same list.
  - 2026-12-26, #2534: the cold build (giving `kit/paste.md` alone to a fresh session with no repository access to build the strip and knobs against `node kit/pretend.mjs`) was not run here and is tracked in `docs/plan/needs/61a-9-cold-build.md`.
  - 2026-12-26, #2534: `mcp/assistant-settings.json` and `server/device-dials.json` stayed byte-for-byte unchanged (`13e384fe...` and `4638d5cb...`). `kit/dials.json` changed on line 12 only (`"beads"` default `0.08` -> `0.07`) when `npm run build` regenerated it, because commit `c51a1e7fc` (`#2526`, `38r-2c`) changed `DEFAULT_SETTINGS.beads` to `0.07` on `main` without rebuilding `kit/dials.json`.
  - 2026-12-26, #2534: `docs/link.md` was left untouched. Line 133 contains a relative link `[osc.md](osc.md)`, which resolves inside `docs/` rather than inside `kit/` once copied into `kit/paste.md`.

- **61a-9b** — **Shipped** 2026-12-27, #2552 (`docs/plan/log/2026-12/27-61a-9b-paste-page-truths.md`). Review of 61a-9: the page's check did not read defaults or units, its strip example retried on every refusal, and one link led nowhere. Shipped here.

## 61b. Looks to share

- **61b-1. A stranger's file.** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-61b-1-strangers-file.md`). *(M, Claude, before 61b-5.)* `npm run strangerfile`: every
  import (look, sequence, set list, liquid, song show) given hostile files: huge numbers,
  huge text, wrong types, unknown keys, markup in names, and room settings. `parsePresetFile`
  holds values to range with `sanitizePatch`, but nothing found in `userPresets.ts` takes
  the room's settings (`RIG_KEYS`, `SETUP_KEYS`) out of a file; whether applying the look
  then moves them is this item's first reading, not yet a bug.
- **61b-2. The formats written down, and a checker.** — **Shipped** 2026-12-27, #2525 (`docs/plan/log/2026-12/27-61b-2.md`). *(M, Antigravity, after 61b-1.)* A
  schema for each of the five, and one command that says what is wrong with a file in plain
  words. Pass: it and the app agree on a folder of good and broken files. Gives 44a's parked
  formats page its text.
  - 2026-12-26, #2467: the lengths and counts to write down are the constants at the top of `strangerFile.ts`. The Fillmore East look's Sunburst stage asks a dye budget of 1.3 where the dial stops at 1.2: a file's range goes to 1.3, so the shipped look is kept, and the dial was not moved.
  - 2026-12-27, #2507: check written, `npm run filecheck -- --owed=schema,page,checker,examples`; it takes out   `schema`, `page` and `checker`. The schemas have to be written by the build from the app's own tables, as   `kit/dials.json` is, or each new setting turns this red by hand. `kit/dials.json` leaves the room's dials   out, and a look may carry those, so their ends come from the app's tables too. Steps are the command's   alone: a schema does that sum badly (0.1 is not a whole number of 0.01 to it). The app keeps the first   eight colours, eight liquids, six ways of pouring and 32 cords of a look and drops the rest without a   word; no document says so, and the check asks for it on the page.

- **61b-2b** — **Shipped** 2026-12-27, #2535 (`docs/plan/log/2026-12/27-61b-2b-file-checker-words.md`). (S, new, shipped here): the file checker printed a long field name whole, did not name a missing `format` line, and told a long `band` twice.
- **61b-3. Who made it.** — **Shipped** 2026-12-26, #2536 (`docs/plan/log/2026-12/26-61b-3.md`). *(M, Antigravity, after 61a-1.)* 61e-2's `made` block in each of the
  five files: `by`, `about` and `terms` shown when one is opened on the desk and the phone,
  the rest kept through import and export, plain text only; and a file with a `lock` refused
  whole. One PR, because all of it is in the same five readers. Its owed lines
  (`npm run kit -- --owed=byline`, `made`, `lock`) land with 61a-1.
  - 2026-12-26, #2467: take `byline`, `made` and `lock` out, together (61e-2's block and lock are the same reading).
  - 2026-12-26, #2501: , **61a-9**: `byline`, `made`, `lock` and `page` are in the `logic` entry.
  - 2026-12-26, #2467: the set list and the song show pass a small plain-text `made` block through as written (`madeAsWritten` in `strangerFile.ts`); replace it with the real reader. Read `made` and refuse `lock` after `openFile`, in each of the five readers.
  - 2026-12-26, #2553: the change in `src/lib/strangerFile.ts` is limited to the optional `most` argument on `fileText` and `openFile`, and merging `origin/main` (#2536) kept `refuseLock(raw)` in `openFile`.
  - 2026-12-26, #2509: open on PR #2494 (`antigravity/feed-61b-3`) and not yet merged; changes were kept   small across `userPresets.ts`, `setList.ts`, `useSetActions.ts`, and `SequencerPanel.tsx`.

## 61c. Add-ons

- **61c-1. The wall.** — **Shipped** 2026-12-26, #2482 (`docs/plan/log/2026-12/26-61c-1-the-wall.md`). *(L, Claude, after 61a-2.)* A stranger's script in QuickJS (WebAssembly)
  inside its own worker: the feed and the clock come in, dial moves and gestures go out
  through the guard, and nothing else exists for it. A memory cap, a time limit a tick, and a
  heartbeat that ends the worker. Why not a sandboxed iframe: a loop in one can hang the page
  it sits in, and the native app's web view is the page. QuickJS exposes nothing by default,
  but its wrapper says it has not been audited, so the worker is a second wall and 61c-5
  attacks both. Pass (`npm run addons`): an endless loop, a memory grab and a flood each end
  with the show's frame rate unchanged and the reason in words.
  - 2026-12-26, #2467: free to start.
  - 2026-12-27, #2506: the fix for the fault read is in `createSandbox` (`src/addons/sandbox.ts`), the prelude's   `fault` reader and the host `read()`; the holey-list fix is `readReply` in `src/addons/wall.ts`.
- **61c-5. The attack.** — **Shipped** 2026-12-27, #2506 (`docs/plan/log/2026-12/27-61c-5-attack-the-wall.md`). *(M, Claude, after 61c-1, before any add-on ships.)* A set of
  scripts that try to get out: constructors, prototypes, promises, oversized messages, time.
  Every one is refused, and each removed limit turns its line red.
  - 2026-12-26, #2482: add rows to `scripts/addonscripts.mjs`; the four walls and which stops what are in `src/addons/README.md`.

## 61e. Makers who charge (asked 2026-12-26)

- **61e-1. The rules for makers.** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-builders-plan.md`). *(S, Claude.)* `kit/MAKERS.md`: what is theirs, what we
  ask, and that a file sold today can be copied. 61d-1 packs it, and 61a-9's page links to it.
- **61e-3. A line in the Terms.** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-builders-plan.md`). *(S, Claude; the owner said yes, 2026-12-26.)*
  `public/terms.html` section 4 said recordings are the customer's and nothing of looks or
  add-ons. It now says that what people make for ChromaGlass is theirs to give away or sell.

## Order

- **61b-6** — **Shipped** 2026-12-26, #2553 (`docs/plan/log/2026-12/26-61b-6.md`). (S, open): three more files are still read whole and unguarded: the MIDI map (`useMidi.ts`), the lens file (`LensDesigner.tsx`) and the whole-show backup (`showKit.ts`). The backup is meant to move the room, so it needs only the size, the ranges and the names.
  - 2026-12-26, #2553: `LensDesigner.tsx` was not changed because it already refuses files past 512 KB before reading them, and this run changed no component or layout. Two older tests used `play`, an action the app has never had, as the good control a map should keep, so dropping unknown actions turned each red on one line (`npm run learn` 32/33, `npm run sanitize` 14/15). The owner was asked and chose the real name: `b6` in `scripts/learn.mjs` and `b5` in `scripts/sanitize.mjs` now say `play-toggle`. That one word is the whole change to each, and they read 33/33 and 15/15.
  - 2026-12-26, #2484: check written, `npm run strangerrest -- --owed=doors,counts,text,targets,lens,backup`. A   backup needs a size limit of its own, well past the shared files' eight million letters.

- **61b-7** — **Shipped** 2026-12-26, #2509 (`docs/plan/log/2026-12/26-61b-7.md`). (S, open): a sequence file drops room settings from its stages without saying so, because `SequenceFile` has nowhere to put the words. The set list and the song show say it.
  - 2026-12-26, #2487: check written, `npm run sequencetold -- --owed=desk,phone,carried`. The reader has to hand its   complaints up, so `src/lib/README.md` changes with it.

- **61b-7b** — **Shipped** 2026-12-26, #2513 (`docs/plan/log/2026-12/26-61b-7b-note-in-view.md`). (S, shipped here): the note 61b-7 added lands below the fold on a sequence of twelve stages.
