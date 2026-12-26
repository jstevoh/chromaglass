# Archive: 51. Projectors that blend on the wall, and focus that moves (asked 2026-11-27)

The closed items of [`docs/plan/51-layers-and-focus.md`](../51-layers-and-focus.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 51c. A look change is a fade or a cut, never hidden in the blur

- **51c-2 · An A/B deck dissolve.** *Shipped 2026-11-28: **Decks** (`projDeck`, a switch, off
  by default), the button beside the A/B Crossfade in the Mixer's Projectors box (desk,
  settings, phone Mix sheet, remote; MIDI-learnable as a switch); `lib/deckDissolve.ts`,
  `focusDissolve.ts`'s rack kinds, `app/useLookFades.ts` (`deckGo`); `npm run decks`.* With
  Decks on and two projectors on the wall, a Go with a fade goes to the darker projector (B on
  a tie). What was in the way: B could not draw a look of its own. What it can own is what 16a
  gave the back plate, its dish (every solver setting and the dyes); how the plates are drawn
  is one pass for both. So a deck Go splits the look: the dish to the dark deck while it is
  dark (over the first quarter; the front's solver keys, or the back plate's own look), the
  crossfade glided over the middle half along sin²(πq/2), the rest of the look on the front
  once the dish has landed, to three quarters (inside 51c's window, where both decks are
  melted or both half lit; one fade at a time on the front).
  The leaving projector racks out over the first half and holds the melt while its light
  goes; the arriving one racks out over the first quarter, still dark, holds, and racks in as
  its light comes up. A Go when the arriving deck is lit (the crossfade in the middle) waits
  the quarter for it to melt before its dish goes in. A second Go mid-dissolve goes to the
  darker deck then, each rack carrying on from its blur. A Go to a dark front pins the lit
  back plate to what it shows (`pinBack`), so it does not follow the front's new dish. A
  hand on the crossfader during the glide takes it back. Fixed the same evening (51c-2b,
  found by the first film on the owner's Mac): every house look carries Two Projectors off
  and most a lamp ground of 0, so the rest of the look switched the second projector off
  mid-dissolve (the old dish showed under the new one, and the next Go was a plain one); a
  deck Go now leaves what the decks stand on alone (`DECK_RIG`: Two Projectors, the plate
  count, the lamp ground and render style, the back row's blend, both plates' levels), and
  `npm run decks` sends every house look through it (46 of 46 would switch it off by a plain
  Go, 0 by a deck Go). The second film (51c-2c) found the light under the glass: held at
  the lamp ground, Solar Flare's own LED (a single dark #2a0700) became both plates' lamp
  when its switch flipped at the fade's middle, and the wall fell to a third of its light in
  one frame; the LED platform and its Mixer row are now held too. A Back, a later Go or a Go to the
  back plate stops what of a deck Go is still to come. And B with no light on the wall is no
  longer blurred at all (`gpu/plateUniforms.ts`), so a dark B's melt costs nothing; A's is
  still drawn, because where neither projector has light the Mixer's rows laid over both
  plates fall to A's share (the pre-push review). Through the middle half 51c's 4.91 ms for
  two melted at 1600² on the Air applies. Checked on a made-up clock (nothing lit changes sharp; a rack
  jumps only in the dark; a second Go before and past the middle steps no rack by more than
  a frame) and through the real pass at 256 (the wall's light within 0.10% across the
  dissolve; B dark is off the wall to the byte, sharp, melted or with its dish changed,
  while at the middle each moves it; the first and last frames the plain A and B to the byte).

## 51a. One plate fades; projectors don't

- **51a-5 · A lamp has thermal lag** — **Shipped** 2026-12-19, #1783 (`docs/plan/log/2026-12/19-51a-5-lamplag.md`). (S). A tungsten filament takes about 0.1 to 0.3 s to heat
  and cool (its heat capacity over the power it radiates), so a variac yanked to zero glows
  down rather than cuts, and an overdriven lamp rises slower than it falls. The fader is
  instantaneous today; the lag is the filament's temperature as a first-order state, walked on
  the stage clocks as the shutters are.
  - 2026-12-19, #1783: named shortcut — below rated voltage (`u <= 1`), `walkLamps` holds `LAMP_FALL_SECONDS = 0.10` s constant instead of solving the nonlinear `dT/dt` radiative ODE down to room temperature (where `Φ ∝ T^8.1` makes a linear temperature filter's 90% light rise and fall span ~4.2τ vs ~0.32τ).

## 51b. Each layer is always sharp, and focus never moves

- **51b-2 · The rack moves the shadowgraph too** — **Shipped** 2026-12-21, #1846 (`docs/plan/log/2026-12/21-52-8-caustics.md`). (S). The same Δz is the Becke lines' distance
  (plateTransmit's `defocusShadow`, the look's Projector Focus, a depth inside the 2 mm gap): a
  head racked 10 mm is five gaps off the liquid, where the lines would be strongest, and they
  are drawn at the look's Focus alone. One lens told two things until the rack is added to that
  Δz; it wants a lab look at the lines' strength at a few millimetres before it ships, as the
  clamp (0.2 to 2.5) would bind.

## 51c. A look change is a fade or a cut, never hidden in the blur

- **51c-5 · Decks on the APC40** — **Shipped** 2026-12-25, #2278 (`docs/plan/log/2026-12/25-apc40-projectors-layout.md`). (S, with 51h). The crossfader drives `projCross` and the deck
  glide hands it back on a touch; the Projectors layout should light a pad for Decks and show
  which deck is dark.
  - 2026-12-19, #1780: Audited against `origin/main` (`c3d382eb2`). On `main`:   - `src/lib/padLayouts.ts` defines only `['looks', 'tools-colours', 'liquids-colours', 'liquids-tools']`; `51h` (the Projectors layout, gated on `30c-5`, `16d`, `51d`, and `51e`) has not shipped, so there is no Projectors layout or Decks pad to light.   - `apc40Mk2Map` (`src/lib/midi.ts`) binds the crossfader (`cc(15)`) to `plateTiltX` (`scripts/padhits.mjs` and `scripts/desk.mjs` pin `cc(15)` to `plateTiltX`); per `51h`, the Projectors layout takes the crossfader only while active (`30c-5`).   - `src/hooks/useMidi.ts` `sendFeedback` does not light `note` bindings for `setting` targets (`projDeck`) or track live/dark deck (`darkDeck(projCross)`), and `src/app/useControllers.ts` does not pass `projCross`/`projDeck` in `MidiFeedback`.   - Showing which deck is dark on the desk belongs in `src/components/ProjectorBank.tsx` (or `src/components/ControllerSurface.tsx`), both outside the lane (`src/lib/controllerSurface.ts` holds static control geometry only).   - Tracked in `docs/plan/needs/51c-5-apcdecks.md`.
  - 2026-12-19, #1792: Audited against `origin/main` (`c3d382eb2`). On `main`:   - `src/lib/padLayouts.ts` defines only `['looks', 'tools-colours', 'liquids-colours', 'liquids-tools']`; `51h` (the Projectors layout, gated on `30c-5`, `16d`, `51d`, and `51e`) has not shipped, so there is no Projectors layout or Decks pad to light.   - `apc40Mk2Map` (`src/lib/midi.ts`) binds the crossfader (`cc(15)`) to `plateTiltX` (`scripts/padhits.mjs` and `scripts/desk.mjs` pin `cc(15)` to `plateTiltX`); per `51h`, the Projectors layout takes the crossfader only while active (`30c-5`).   - `src/hooks/useMidi.ts` `sendFeedback` does not light `note` bindings for `setting` targets (`projDeck`) or track live/dark deck (`darkDeck(projCross)`), and `src/app/useControllers.ts` does not pass `projCross`/`projDeck` in `MidiFeedback`.   - Showing which deck is dark on the desk belongs in `src/components/ProjectorBank.tsx` (or `src/components/ControllerSurface.tsx`), both outside the lane (`src/lib/controllerSurface.ts` holds static control geometry only).   - Tracked in `docs/plan/needs/51c-5-apcdecks.md`.
  - 2026-12-19, #1822: Audited against `origin/main` (`c3d382eb2`). On `main`:   - `src/lib/padLayouts.ts` defines only `['looks', 'tools-colours', 'liquids-colours', 'liquids-tools']`; `51h` (the Projectors layout, gated on `30c-5`, `16d`, `51d`, and `51e`) has not shipped, so there is no Projectors layout or Decks pad to light.   - `apc40Mk2Map` (`src/lib/midi.ts`) binds the crossfader (`cc(15)`) to `plateTiltX` (`scripts/padhits.mjs` and `scripts/desk.mjs` pin `cc(15)` to `plateTiltX`); per `51h`, the Projectors layout takes the crossfader only while active (`30c-5`).   - `src/hooks/useMidi.ts` `sendFeedback` does not light `note` bindings for `setting` targets (`projDeck`) or track live/dark deck (`darkDeck(projCross)`), and `src/app/useControllers.ts` does not pass `projCross`/`projDeck` in `MidiFeedback`.   - Showing which deck is dark on the desk belongs in `src/components/ProjectorBank.tsx` (or `src/components/ControllerSurface.tsx`), both outside the lane (`src/lib/controllerSurface.ts` holds static control geometry only).   - Tracked in `docs/plan/needs/51c-5-apcdecks.md`.
  - 2026-12-19, #1937: Audited against `origin/main` (`c3d382eb2`). On `main`:   - `src/lib/padLayouts.ts` defines only `['looks', 'tools-colours', 'liquids-colours', 'liquids-tools']`; `51h` (the Projectors layout, gated on `30c-5`, `16d`, `51d`, and `51e`) has not shipped, so there is no Projectors layout or Decks pad to light.   - `apc40Mk2Map` (`src/lib/midi.ts`) binds the crossfader (`cc(15)`) to `plateTiltX` (`scripts/padhits.mjs` and `scripts/desk.mjs` pin `cc(15)` to `plateTiltX`); per `51h`, the Projectors layout takes the crossfader only while active (`30c-5`).   - `src/hooks/useMidi.ts` `sendFeedback` does not light `note` bindings for `setting` targets (`projDeck`) or track live/dark deck (`darkDeck(projCross)`), and `src/app/useControllers.ts` does not pass `projCross`/`projDeck` in `MidiFeedback`.   - Showing which deck is dark on the desk belongs in `src/components/ProjectorBank.tsx` (or `src/components/ControllerSurface.tsx`), both outside the lane (`src/lib/controllerSurface.ts` holds static control geometry only).   - Tracked in `docs/plan/needs/51c-5-apcdecks.md`.
  - 2026-12-19, #2006: Audited against `origin/main` (`c3d382eb2`). On `main`:   - `src/lib/padLayouts.ts` defines only `['looks', 'tools-colours', 'liquids-colours', 'liquids-tools']`; `51h` (the Projectors layout, gated on `30c-5`, `16d`, `51d`, and `51e`) has not shipped, so there is no Projectors layout or Decks pad to light.   - `apc40Mk2Map` (`src/lib/midi.ts`) binds the crossfader (`cc(15)`) to `plateTiltX` (`scripts/padhits.mjs` and `scripts/desk.mjs` pin `cc(15)` to `plateTiltX`); per `51h`, the Projectors layout takes the crossfader only while active (`30c-5`).   - `src/hooks/useMidi.ts` `sendFeedback` does not light `note` bindings for `setting` targets (`projDeck`) or track live/dark deck (`darkDeck(projCross)`), and `src/app/useControllers.ts` does not pass `projCross`/`projDeck` in `MidiFeedback`.   - Showing which deck is dark on the desk belongs in `src/components/ProjectorBank.tsx` (or `src/components/ControllerSurface.tsx`), both outside the lane (`src/lib/controllerSurface.ts` holds static control geometry only).   - Tracked in `docs/plan/needs/51c-5-apcdecks.md`.
  - 2026-12-19, #2097: Audited against `origin/main` (`c3d382eb2`). On `main`:   - `src/lib/padLayouts.ts` defines only `['looks', 'tools-colours', 'liquids-colours', 'liquids-tools']`; `51h` (the Projectors layout, gated on `30c-5`, `16d`, `51d`, and `51e`) has not shipped, so there is no Projectors layout or Decks pad to light.   - `apc40Mk2Map` (`src/lib/midi.ts`) binds the crossfader (`cc(15)`) to `plateTiltX` (`scripts/padhits.mjs` and `scripts/desk.mjs` pin `cc(15)` to `plateTiltX`); per `51h`, the Projectors layout takes the crossfader only while active (`30c-5`).   - `src/hooks/useMidi.ts` `sendFeedback` does not light `note` bindings for `setting` targets (`projDeck`) or track live/dark deck (`darkDeck(projCross)`), and `src/app/useControllers.ts` does not pass `projCross`/`projDeck` in `MidiFeedback`.   - Showing which deck is dark on the desk belongs in `src/components/ProjectorBank.tsx` (or `src/components/ControllerSurface.tsx`), both outside the lane (`src/lib/controllerSurface.ts` holds static control geometry only).   - Tracked in `docs/plan/needs/51c-5-apcdecks.md`.
  - 2026-12-19, #2272: Audited against `origin/main` (`c3d382eb2`). On `main`:   - `src/lib/padLayouts.ts` defines only `['looks', 'tools-colours', 'liquids-colours', 'liquids-tools']`; `51h` (the Projectors layout, gated on `30c-5`, `16d`, `51d`, and `51e`) has not shipped, so there is no Projectors layout or Decks pad to light.   - `apc40Mk2Map` (`src/lib/midi.ts`) binds the crossfader (`cc(15)`) to `plateTiltX` (`scripts/padhits.mjs` and `scripts/desk.mjs` pin `cc(15)` to `plateTiltX`); per `51h`, the Projectors layout takes the crossfader only while active (`30c-5`).   - `src/hooks/useMidi.ts` `sendFeedback` does not light `note` bindings for `setting` targets (`projDeck`) or track live/dark deck (`darkDeck(projCross)`), and `src/app/useControllers.ts` does not pass `projCross`/`projDeck` in `MidiFeedback`.   - Showing which deck is dark on the desk belongs in `src/components/ProjectorBank.tsx` (or `src/components/ControllerSurface.tsx`), both outside the lane (`src/lib/controllerSurface.ts` holds static control geometry only).   - Tracked in `docs/plan/needs/51c-5-apcdecks.md`.
  - 2026-12-25, #2272: no longer waits on a check: its needs file is gone and the build is briefed. What it   must build is what the six lines ask, plus their ids taken out of `--owed` in `scripts/checks.json`.
  - 2026-12-25, #2278: `docs/plan/needs/51c-5-apc-lights.md` tracks the owner's dark-room check of the two LED colour pairs on real APC40 mkII hardware.
  - 2026-12-25, #2278: `scripts/clippedcuts.mjs:68,382` still walks the three liquid layouts and pins `layoutsWalked === 3`; adding `'projectors'` there needs `3 → 4` in a check-move PR.
