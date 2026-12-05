# Archive: QA list: what the owner found playing it (from 2026-10-04)

The closed items of [`docs/plan/qa.md`](../qa.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**QA-1** The plate pulses each time a control is pressed or a tool is picked.~~ #277
  live (the microphone heard the click; onsets gated in a gesture's moment).
- ~~**QA-2** The mouse pointer shows on the show screen.~~ #271 live.
- ~~**QA-19** Interacting with settings switches to and maximizes the performance window.~~
  Fixed on main's 5b81f3c (`useCastSession.ts`; #323 superseded). Story in
  `docs/plan-shipped.md` §QA-19 (moved 2026-10-29, 19m-2).
- ~~**QA-28** The whole plate slides under the camera with the sound, a jolt on every
  kick: nauseating to watch (the owner, 2026-10-11).~~ **Fixed** (Frame Sway, 27a-7;
  `npm run framesway`). Story in `docs/plan-shipped.md` §QA-28 (moved 2026-10-29, 19m-2).
- ~~**QA-29** Choices that did nothing: 20 of the 80 values the menus offer were silently
  dropped (2026-10-09 to 2026-10-11).~~ Shipped; story in `docs/plan-shipped.md` §QA-29
  (moved 2026-10-29, 19m).
- ~~**QA-31** The closeup is "even bouncier and twitchier than before": it punches, pumps
  and shivers with the music at Frame Sway 0 (the owner, 2026-10-11).~~ Shipped; story in
  `docs/plan-shipped.md` §QA-31 (moved 2026-10-29, 19m).
- ~~**QA-32** The Close-up button "doesn't seem to do anything besides make the canvas
  black/empty" (the owner, 2026-10-29, with a screenshot; asked again 2026-11-14).~~
  **Fixed**: the closeup comes in on the nearest liquid when its aim shows none
  (`npm run closeupland`). Story in `docs/plan-shipped.md` §QA-32.
- ~~**QA-30** A switch that is on looks like one that is off: the Record panel's Include
  Audio Track is a white knob on a white track when on (1.0:1), four Settings switches and
  the remote's are a black knob on a dark track when off (2.0:1), and eight switch styles
  are drawn in all, one of them the …~~ Shipped; story in `docs/plan-shipped.md` §QA-30
  (moved 2026-10-29, 19m).
- ~~**QA-20** Blow amount isn't sensitive enough.~~ Story in `docs/plan-shipped.md` §QA-20
  (moved 2026-10-29, 19m).
- ~~**QA-20b** Blow's push on `npm run tools` (Mac) spreads widely from run to run (0.08% to
  2.62% on twelve runs of 9 and 10 October against the lab's 2.72%).~~ **Fixed with 15g-7**
  (#623): what the app did between the pointer's moves and the steps was the pointer
  handler's press of the glass on every pointer event, thirty a stroke, against the breath's
  steps, which came with the runner's pace.

- ~~**QA-3** Picking a liquid pours it (Ferrofluid turns up before the hand pours).~~ #269
  live (PLAN 15i).
- ~~**QA-4**~~ **Fixed, #293**: with a desk up the chip sits at the top of the plate's box,
  not the window's; `npm run layout` asks it on both desks at 1440/1280/1024 (main: 3,856
  px² over Record). Story in `docs/plan-shipped.md` §QA-4 (moved 2026-10-29, 19m).
- ~~**QA-5** Layers: + appears only on one-plate looks and there is no −.~~ **Shipped**
  (#273, §16f; a third plate is 16d). Story in `docs/plan-shipped.md` §QA-5 (moved
  2026-10-29, 19m-2).
- ~~**QA-6** The Magnet lays a fixed grid of spikes.~~ #247 live (9t).

- ~~**QA-12**~~ **Fixed, #296**: switching to Hold writes the camera's own centre into the aim (`holdWhereItIs` in `src/lib/macroCamera.ts`, run by App's `updateSettings`, so the desk's chip, the phone's Hold and the Camera menu all get it). `npm run holdjump`: the frame moved 0.299 (from Auto) and 0.197 (from Follow) of the plate in the second after Hold on main, 0.000 now; `npm run phone` asks it in the app on the Mac shard.

- ~~**QA-16**~~ **Fixed, #293**: a green on Roy, 1963 prints as two inks overprinted
  (`npm run benday` 7; violet laid flat, 21f). Story in `docs/plan-shipped.md` §QA-16
  (moved 2026-10-29, 19m-2).
- ~~**QA-18**~~ **Fixed, this PR** (`npm run saves`, 28 lines, in Measure's browser part;
  main fails "Save asks for a name again with a saved look open"). Story in
  `docs/plan-shipped.md` §QA-18 (moved 2026-10-29, 19m).
- ~~**QA-18a**~~ **Fixed, this PR** (the owner's ask, 2026-10-06; `npm run saves`, 33
  lines). Story in `docs/plan-shipped.md` §QA-18 (moved 2026-10-29, 19m).

**Tier 3. On the wall, it looks wrong.**

- ~~**QA-7** Looks read as pixelated, "very digital", on a laptop.~~ #267 live (1b–1g open).
- ~~**QA-8** Sensual Laboratory is washed out by the lamp.~~ #262 live (18b-1).
- ~~**QA-9** Clock Glass and the ferrofluid looks fall short of their references.~~ #280
  live for Clock Glass and Ferro Paint; the maze is 9aa.
- ~~**QA-10** Velvet Underground, Lumia and Cell Bloom are underwhelming: one area of
  interest, not several.~~ #276 live (25a).

- ~~**QA-13** Fillmore East's dish fills only a small part of the canvas.~~ #276 live
  (25g: a square frame 44 % lit → 99 %).

- ~~**QA-14** The looks carry too few colours.~~ #281 live (18l; 18l-1..7 open).

- ~~**QA-15**~~ **Fixed, #293**: the seed is a laid-out panel, Dye Budget 0.45; `npm run
  royopen` 6/6 (main 1/6). Story in `docs/plan-shipped.md` §QA-15 (moved 2026-10-29, 19m).

**Tier 4. Polish.**

- ~~**QA-17** The phone's **Looks** tab wore a sparkle, the icon apps use for AI, and the
  owner wants nothing in the app to read as AI.~~ Shipped; story in `docs/plan-shipped.md`
  §QA-17 (moved 2026-10-29, 19m).

- ~~**QA-11**~~ **Fixed, this PR**: Follow wears a crosshair (locked on one subject) and
  Auto names its cut, "Auto cuts 5s" from Shot Length (`shotLabel`,
  `src/lib/macroCamera.ts`, the same `max(0.5, macroHold ?? 5)` the camera rides for), on
  the desk's chip and the phone's camera buttons; the … Story in `docs/plan-shipped.md`
  §QA-11 (moved 2026-10-29, 19m).

**Checks that went red on a tree they do not measure.** Not seen by the room, but each
holds a deploy until someone re-runs it, so they rank by how often they cost one; Wave
0's step 0.3 is their home and its rule holds: root cause, never loosen. Found on #338's
own deploy, which went red on five Mac checks #338 does not touch and green on the next
run. The Stage sheet's Esc and the Magnet's drag are another thread's (#349).
- ~~**QA-33b-1**~~ **Shipped (this PR):** Lens: Tank is a side-view dark-water tank (`PLAN 47n`) that starts black until falling dye fills it (~9–12 s); help copy on the desk and settings/phone sheets now states this. On the desk's Lens panel and settings/phone, mode-gated dials (`Focus`, `Aperture`, `Bloom`, `Chromatic Aberration`, `Refraction`, `Film Physics`, `Soap Film` dials, `Glow Shear`/`Glow Recharge`, `Lens Stop`, `Tank` dials) now grey out as `off` with what turns them on (`settingDisabledReason`), matching the conditional hiding already on settings/phone; `Glow` and `Glitter` are documented as shear-thresholded (`glowShear`) / side-light-driven on Classic.
- ~~**QA-33b-4**~~ **Shipped** 2026-11-29 (re-carried #1017, rebuilt): the children of a parent
  that is off on Classic are greyed with the parent's name (`settingDisabledReason`): Particle
  Colour, Grain Fineness (also off at Film Stock 1), Layer Scale Variety, Background Loop, Boundary
  Glow (off in Photograph and Macro), Post Blur, and Film Stock's Grain, Grain Size, Gate Weave,
  Gate Edge and stock buttons. Every parent counts a patch-bay cord as live, the Lens gates
  included (`npm run settinggate`, 49 lines). Not gated: Sharpness and Blob Surface Tension act over
  seconds (help says so); Turbulence Detail, because the music's stir cord drives Turbulence on
  most looks; Glossiness, because Dark Field and a loaded film read its slope with no Edge Relief.
  Was: Light Show Look (Sharpness, Glossiness, Post Blur, Boundary Glow, Particle
  Colour, Turbulence Detail, Grain Fineness, Blob Surface Tension, Layer Scale Variety)
  and Film Stock (Grain, Gate Weave) move their settings and nothing shows on Classic.
- ~~**QA-33b-6**~~ **Shipped** 2026-11-29 (re-carried #1034): the finest grid is the cost it
  names, not a bug: 1024² solves four times the cells of 512². Fluid Grid now says so beside the
  menu when 1024² is chosen and in its note, and the phone layout leaves 1024² out (shown greyed
  only when a laptop's saved look already asks for it), taking `phone` from `App()`'s
  `usePhoneLayout`. Was: Simulation: the finest grid drops the plate from 62 to 14 fps on the
  owner's laptop.
- ~~**QA-33b-5** Switches: Patches' Gate pressed twice leaves `sceneMappings` changed; the
  phone's More "Drop" does nothing; pick-one rows carry `aria-pressed` (a switch's
  role) where a radio's `aria-checked` is meant.~~ **Shipped (this PR):**
  - `Patches`: `Mode` (`Follow` / `Gate`) in `src/components/settings/PatchesSection.tsx` (shared across Desk, Settings, and Phone `More → Settings` / `More → Tabs`) now uses `role="radiogroup"` with `role="radio"` and `aria-checked`, no-ops when clicking the already-active mode, and strips `threshold`, `attack`, `release` (and `mode`, restoring `mode: 'follow'` on `isMusicCord` hands) when returning from `Gate` to `Follow` so `sceneMappings` returns to its starting shape.
  - `Phone` `"Drop"` under `"More controls"`: traced to `TRAY_TOOLS` in `src/components/phone/PhonePlay.tsx` (`play-handle` has `aria-label="More controls"`), where `Drop` (`dropper`) is already the active tool in hand; gave Play's hand row and `PhoneStage`'s dock tool row `role="radiogroup"` + `role="radio"` + `aria-checked`.
  - Pick-one button rows across Desk, Settings, and Phone (`LookSections`, `SoundSection`, `ChemistrySections`, `MotionSections`, `StageSections`, `MidiSection`, `RoomFilmSections`, `SoundPanel`, `DeskPanels`, `LookChip`, `Swatch`, `PhoneStage`, `PhonePlay`, `PhonePads`, `OutputPanel`, `SongScore`, `RenderPanel`, `LiveShowPanel`, `SongsPanel`, `CloudSyncCard`, and `App` macro camera) now expose `role="radiogroup"` + `role="radio"` + `aria-checked`, keeping look and shortcuts unchanged.
- ~~**QA-25**~~ **Fixed (#366).** One of the ear's checks missed narrowly. Read from the runs: `npm run renders`'
  "the ear is reading", whose bar is 45 frames in a three-second window (15 a second).
  Every Mac run since 10-10 read 28–36 a second in both windows until #347 (the cover
  glass's return); its own PR run and every deploy since read 15–19 in the second
  window, on the bar. #345 (Preview), #339 and #350 alone read 28–36, so it was the
  glass. In the lab (384², the app's rock and kicks at the default Plate Rock, 600
  steps, SwiftShader): the glass took the same substeps as the tilt alone (2.1–3.2 a
  step), so 27a-1's plan held, but a step cost 1,080 ms against the tilt's 740: its
  drift shift (`driftShift`, one pass for every carried field) called `at` once per use,
  twenty-one times a cell, each a load of the field and one of the gap (a `select`
  reads both sides). **Fixed (this PR):** each of the seven cells it needs read once,
  the gap only for the ferrofluid's volume, summed in the old order: on SwiftShader the field is
  the same to the bit (the lab's dye after 120 steps of the glass, 8879.708350418165 both),
  and a step with the glass costs 865 ms, the glass's own cost from 340 ms to 125.
  Also, since #361 the glass only drifts with Frame Sway up (default 0), so
  at the defaults the shift does not run at all.
