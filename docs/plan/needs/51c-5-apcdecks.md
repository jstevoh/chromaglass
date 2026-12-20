# 51c-5: APC40 Decks needs 51h, 30c-5, desk UI, and a check
Need: check
Item: 51c-5
Waits: 51h (APC40 Projectors layout in src/lib/padLayouts.ts), 30c-5 (per-layout isGridBinding), dark-deck readout on the desk (src/components/ProjectorBank.tsx), and a check for crossfader -> projCross, Decks pad LED, and dark-deck readout
Added: 2026-12-19

`51c-5` is marked `(S, with 51h)`, and `51h` (which adds the APC40 Projectors layout and takes the crossfader `cc(15)` only while active via `30c-5`) has not shipped. Today `src/lib/padLayouts.ts` has only the four original layouts, `apc40Mk2Map` (`src/lib/midi.ts`) binds `cc(15)` to `plateTiltX` (pinned by `scripts/padhits.mjs` and `scripts/desk.mjs`), `src/hooks/useMidi.ts` `sendFeedback` does not light `note` pads for `projDeck` or live/dark deck (`MidiFeedback` in `src/app/useControllers.ts`), and showing the dark deck on the desk touches `src/components/ProjectorBank.tsx` (excluded from this lane; `src/lib/controllerSurface.ts` has only static layout geometry). Once `51h` and `30c-5` land (or a Claude check + lane brief covers `src/lib/padLayouts.ts`, `src/app/useControllers.ts`, and `src/components/ProjectorBank.tsx`), `51c-5` can be built and verified.
