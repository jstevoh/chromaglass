# QA list: what the owner found playing it (from 2026-10-04)

The owner's QA rounds, one line per fault, ranked by how much it costs a show. A fix
thread takes the top open item in a tier; the PR that fixes it strikes the line here
(`~~…~~ #NNN`, and "live" once deployed). Where it shows: **desk** (the laptop's
Perform and Design desks), **phone**, **wall** (the show screen or projector), **Mac**
(the desktop app).

**The bug bash (QA-33, 2026-11-26).** The owner asked for an automated bug bash.
`npm run bugbash` (scripts/bugbash.mjs) opens every look, puts every desk panel out on
seven seeded tabs and turns, presses or picks each of their controls end to end, then
does the same on the phone layout, one level into each sheet. It notes crashes, hangs,
freezes, a plate gone black, flat or NaN, settings past finite, new console errors,
switches that do not come back, and (low, to read rather than fix blind) controls that
change nothing. It is a report, never a gate, and runs on the Mac's GPU through the
film queue. Antigravity runs it and triages; its grouped list becomes one fix thread per
area, each fix striking its own line here.

- **QA-33a** Run the bug bash on main and write the grouped findings (Antigravity, the
  Mac). Shipped as a report when the list is in the project's files.
- **QA-33b** Fix threads, one per area of the list, each a QA item of its own. The
  list (2026-11-26) went to Antigravity as six briefs, the small ones batched:
  - **QA-33b-2** One dial's end blacks out the picture: the Wall's Gamma (0.35 → 0.004,
    more than a gamma of 2.5 can do) and Oil & Soap's Clear Film on Magnet Garden
    (0.27 → 0.014). **Shipped (this PR):**
    - `Gamma`: `src/gpu/wgsl/output.ts` applies `pow(max(col * U.gain, 0.0), vec3f(U.gamma))`
      once on the display-encoded output and is not doubled. With `gain = 1`, `gamma = 2.5`
      gives mean luma `0.1978` on `classic` (from `0.3416`) and `0.1794` on `magnet-garden`
      (from `0.3088`), keeping the `0.5–2.5` range usable as a projectionist ambient-wash
      curve. The sweep's `0.0040` came from `scripts/bugbash.mjs` restoring only
      `chromaglassSettings` between Wall controls so `Output gain` Home (`gain = 0.2`)
      stayed set when `Gamma` End (`gamma = 2.5`) ran (`(col * 0.2)^2.5 -> 0.0040` on
      `classic`, `0.0032` on `magnet-garden`).
    - `Clear Film`: `src/gpu/fluid.ts` pours clear oil (`h = 0.06..0.86` in `film`) and
      does not remove dye or ferrofluid (`stats.mean 0.167 -> 0.168`). Because water depth
      under the film narrows (`gapScale *= 1.0 - view.film`), `Clear Film` lets more light
      through on `classic` (`0.3453 -> 0.7325`, `lampGround = 1`) and on fresh
      `magnet-garden` (`0.2792 -> 0.3618`), while thinning the water path on a black ground
      when already drained or unlit (`0.1587 -> 0.029` after tab 5's `Squish Plate`).
      Added `clearFilmGroundNote` in Oil & Soap, Desk Oil panel, and Phone Dye sheet, plus
      clearer `Gamma` and `Clear Film` copy in `OutputPanel.tsx` and `docs/guide.md`.
    - **QA-33b-2a** `scripts/bugbash.mjs` restores `chromaglassSettings` after each
      control (`line ~381`) without restoring `window.chromaglassOutput`, leaving
      `Output gain = 0.2` (and `Mask Edge = 0`) across subsequent Wall controls. Found in
      `QA-33b-2`; not fixed here because `scripts/bugbash.mjs` is untouched by this run.
    - **QA-33b-2b** On `magnet-garden` tab 5, `Squish Plate` (`Liquid` Home 1 mL +
      `Cover Weight` End 1000 g + `evaporationRate: 0.003`) drains ~97% of the plate's dye
      (`stats.mean 5.036 -> 0.167`) before `Oil & Soap` and `Ferrofluid` run, leaving
      `Magnet Up` hitting `luma 0.015`. Found in `QA-33b-2`.
  - **QA-33b-3** Ferrofluid: Phase Edge, Magnet Strength, Height, Across, Up, Walk and
    Labyrinth flatten Magnet Garden from 37% to 85–93% one colour. A ferrofluid under a
    stronger field spikes and gathers; it does not spread into a sheet.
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
  - **QA-33b-4a** Glossiness still moves nothing on Classic, and a gate on settings alone cannot say
    when it does (Dark Field, a loaded film, Edge Relief, the camera). A gate fed the film's state
    from `App()`, or a help line naming the four, is open (found re-carrying #1017).
  - ~~**QA-33b-5** Switches: Patches' Gate pressed twice leaves `sceneMappings` changed; the
    phone's More "Drop" does nothing; pick-one rows carry `aria-pressed` (a switch's
    role) where a radio's `aria-checked` is meant.~~ **Shipped (this PR):**
    - `Patches`: `Mode` (`Follow` / `Gate`) in `src/components/settings/PatchesSection.tsx` (shared across Desk, Settings, and Phone `More → Settings` / `More → Tabs`) now uses `role="radiogroup"` with `role="radio"` and `aria-checked`, no-ops when clicking the already-active mode, and strips `threshold`, `attack`, `release` (and `mode`, restoring `mode: 'follow'` on `isMusicCord` hands) when returning from `Gate` to `Follow` so `sceneMappings` returns to its starting shape.
    - `Phone` `"Drop"` under `"More controls"`: traced to `TRAY_TOOLS` in `src/components/phone/PhonePlay.tsx` (`play-handle` has `aria-label="More controls"`), where `Drop` (`dropper`) is already the active tool in hand; gave Play's hand row and `PhoneStage`'s dock tool row `role="radiogroup"` + `role="radio"` + `aria-checked`.
    - Pick-one button rows across Desk, Settings, and Phone (`LookSections`, `SoundSection`, `ChemistrySections`, `MotionSections`, `StageSections`, `MidiSection`, `RoomFilmSections`, `SoundPanel`, `DeskPanels`, `LookChip`, `Swatch`, `PhoneStage`, `PhonePlay`, `PhonePads`, `OutputPanel`, `SongScore`, `RenderPanel`, `LiveShowPanel`, `SongsPanel`, `CloudSyncCard`, and `App` macro camera) now expose `role="radiogroup"` + `role="radio"` + `aria-checked`, keeping look and shortcuts unchanged.
  - **QA-33b-5b** The phone's looks sheet as a radiogroup (found re-carrying QA-33b-5,
    2026-11-29). Made radios, its chips failed `npm run switches`' "lights" line
    (the chosen chip told from the others only by the live ring's red, contrast
    1.00:1, where a pick-one row's cue must lift its light), and a click closes the
    sheet, so the chosen-then-unchosen re-read cannot run. They stay pressed chips
    until the chosen look has a cue that lights (a brighter ring or a lifted fill,
    the owner's look to judge), then become radios.
  - ~~**QA-33b-6**~~ **Shipped** 2026-11-29 (re-carried #1034): the finest grid is the cost it
    names, not a bug: 1024² solves four times the cells of 512². Fluid Grid now says so beside the
    menu when 1024² is chosen and in its note, and the phone layout leaves 1024² out (shown greyed
    only when a laptop's saved look already asks for it), taking `phone` from `App()`'s
    `usePhoneLayout`. Was: Simulation: the finest grid drops the plate from 62 to 14 fps on the
    owner's laptop.
- **QA-33d** The sweep's own mistakes in the 2026-11-26 run. Rides' Drain emptied the
  plate and every later control on its tab was judged against the drained plate (about
  fifty "flat 19%→97%" findings, one number); and a row of `aria-pressed` buttons with
  one chosen (the phone's 41 look buttons) was judged as switches that "don't come
  back". The sweep now opens the tab again when the plate stays empty with the settings
  back, and reads such a row as a choice. Left: "unseen" waits 1.5 s, short for slow
  physics, and does not say when a look has the feature off; five controls time out on
  click (Controller "What this does", Wall corner, three Dyes picture/video/album).
- **QA-33c** The sweep cannot judge what a control *should* do, only that it did
  something and nothing broke; a dial that works but feels wrong is the owner's list
  and the heuristic review, not this.

**Tier 1. Seen by the room, or it stops the show.**

- **QA-32a** A held closeup whose frame empties while it is in (the pool flows out of it,
  Evolve thins it, a finger sweeps it) stays on the glass: Hold holds, by design, and only
  coming in lands (QA-32). Follow rides the liquid instead. Whether Hold should step to the
  nearest liquid when its frame has been bare for a few seconds, with no hand on the aim,
  is the owner's call; `npm run closeupland` is where its line would go. Found with QA-32.

**Tier 2. A control does the wrong thing, or cannot be reached.**

- **QA-20a** The other tools' Amounts, read the same way: what each lays or moves at
  0.05, 1 and 5 of its Amount, against what the dial's ends should mean (the Spray's
  mist, the Press's pressure, the Finger's drag, capped at 0.25 in `fingerDrag`, so its
  Amount stops doing anything past about 1.7). Found with QA-20; not measured yet.
- **QA-21** Same-seed render determinism failed: two renders of one seed differed
  slightly, then matched on the re-run. Either the check reads a frame before the
  plate is settled or something in the step is not seeded.
- **QA-22** Beat Squeeze failed, then passed.
- **QA-23** The ferrofluid ring drifting with the band failed, then passed.
- **QA-24** Startup missed its 2 s limit by 0.02 s: a near miss, so find whether
  startup grew or the Mac runner was slow, before touching the limit.
- **QA-25** One of the ear's checks missed narrowly. Read from the runs: `npm run renders`'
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
- **QA-26** The phone's clean-screen check is flaky; a fix is proposed in a comment on
  #339 (from the Wall reconnect thread), not yet pushed.
- **QA-27** The phone's two-finger Drop (19h-2) is instrumented and waits for its next
  failure to show where the dye goes; read that run before changing anything.
