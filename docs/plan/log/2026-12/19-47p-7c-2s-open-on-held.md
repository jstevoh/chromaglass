# 47p-7c-2s: a launch opens on the grid this GPU and look last held

Ships: 47p-7c-2s

**47p-7c-2s.** Each grid's measured step already outlived the session (`StepMemo` in
`localStorage`, per GPU and look, dropped when `SOLVER_BUILD` changes), but a launch still
opened on the ladder's start, 512², and climbed: at least `UP_AFTER_S` (8 s) to 768², and on the
Clock a 1024² try of 3.5-4 s before it was measured over, missing refreshes while recording.
The memo knew the prices, not where the plate had settled. Now a rung held 30 s with no move
(`HELD_AFTER_S`) is kept in the memo as `held`, and a fresh launch opens on it
(`QualityGovernor.openOnHeld()`, called by `src/engine/governor.ts` when the governor is built
fresh, and again when a look is applied within `LOOK_AT_LAUNCH_S`, ten seconds, of it). `start`
keeps the ladder's value, so a held rung is a place to open, not a new floor: a held grid that
has since gone dear is left within the usual `DOWN_AFTER_S`, and the grid it settles on becomes
the next launch's. A held rung that failed outright (`failRung`, an allocation) is never opened. A look applied
in the window after the launch's first look was opened on its held rung undoes that opening when
nothing has moved since, so a look this GPU never held opens at the start, not on the last look's grid
(found by the review pass).

Check: `npm run rungs` gains seven lines (`scripts/rungs-held.mjs`), replaying the real
`makeGovernor` with `localStorage` and the clock stubbed, on the six measured plates of
`scripts/rungs-measured.mjs`: a first launch keeps 768² held on all six; the second opens on
768² at half a second with no 1024² visit and never drops under sixty; another GPU and another
look open at 512² (with the same store opening 768² as the control); a look applied at 2 s opens
held, a never-held look applied at 2 s after a held opening goes back to 512², and at 30 s the
look's memory is swapped in without a move; a held grid gone dear is left in under 6 s and the next launch opens
lower; a different build drops the store (the same build opening 768² as the control).
Before: second launch at 512², 768² after 8 s or more, the Clock's 1024² try every launch. After:
768² at 0.5 s, 0 s on 1024². Red without the engine's two `openOnHeld` calls: 197/202 (lines 3-7);
without `keepHeld`: 198/202; without the build drop: 201/202; without the undo, or with `syncLook` swapping the memory only
inside the window: 201/202 (line 5).

## Found

- **47p-7c-2s-a** (S, Claude) `src/lib/governor.ts` is 88 KB, past the 40 KB warning: the memo (`StepMemo`, `memo`,
  `loadMemo`, `carry`, `keepHeld`, `openOnHeld`) is the natural first split into a
  `governorMemo.ts` beside it, as a pure move in its own PR.

## Notes

- **47p-7c-2s** The memo is per GPU and look, not per screen: a projector launch (a different
  ladder) opens on its held rung only when that grid and scale are on its ladder, else at the
  ladder's start as before. An out-of-memory re-ladder still goes through the cap loop. The Air
  reading of a real second launch is owed: `docs/plan/needs/47p-7c-2s-launch-air.md`.
- **46e-4** With the Clock opening on 768², its recording plates still move to 768²/120 at 18 s in
  the replay, as they did after their climb; unchanged here.
