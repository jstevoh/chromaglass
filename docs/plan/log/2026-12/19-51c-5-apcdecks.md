# 51c-5: Decks on the APC40 (audit, no code changed)

Ships: none

**51c-5 audit (2026-12-19, no code changed)**: blocked on unshipped `51h` (the APC40 mkII Projectors layout) and `30c-5` (per-layout `isGridBinding`), on territory exclusions (`src/lib/padLayouts.ts`, `src/components/ProjectorBank.tsx`, `src/components/ControllerSurface.tsx`, `src/app/useControllers.ts`), and on no check existing for the Projectors layout, Decks pad LED, or dark-deck readout. `projCross` and `projDeck` are already in `LEARNABLE_SETTINGS` (`src/lib/midi.ts`), `deckGo` (`src/app/useLookFades.ts`) already yields `projCross` on `laterWrites.wroteSince('projCross', started)` when MIDI writes via `rideSetting` (`src/App.tsx`), and `ProjectorBank` already renders `projCross` and `projDeck` on the desk and phone Mix sheet; shipping `51h` with `30c-5` (or widening the lane to `padLayouts.ts` and `ProjectorBank.tsx` with a check written first) clears `51c-5`.

## Notes

- **51c-5**: Audited against `origin/main` (`c3d382eb2`). On `main`:
  - `src/lib/padLayouts.ts` defines only `['looks', 'tools-colours', 'liquids-colours', 'liquids-tools']`; `51h` (the Projectors layout, gated on `30c-5`, `16d`, `51d`, and `51e`) has not shipped, so there is no Projectors layout or Decks pad to light.
  - `apc40Mk2Map` (`src/lib/midi.ts`) binds the crossfader (`cc(15)`) to `plateTiltX` (`scripts/padhits.mjs` and `scripts/desk.mjs` pin `cc(15)` to `plateTiltX`); per `51h`, the Projectors layout takes the crossfader only while active (`30c-5`).
  - `src/hooks/useMidi.ts` `sendFeedback` does not light `note` bindings for `setting` targets (`projDeck`) or track live/dark deck (`darkDeck(projCross)`), and `src/app/useControllers.ts` does not pass `projCross`/`projDeck` in `MidiFeedback`.
  - Showing which deck is dark on the desk belongs in `src/components/ProjectorBank.tsx` (or `src/components/ControllerSurface.tsx`), both outside the lane (`src/lib/controllerSurface.ts` holds static control geometry only).
  - Tracked in `docs/plan/needs/51c-5-apcdecks.md`.
