# 46j-2: lint refuses Math.hypot in frame code under src/
Need: check
Item: 46j-2a
Waits: check line owed: lint refuses Math.hypot in frame code under src/
Added: 2026-12-17

Add a lint check (check work for Claude Code) that refuses `Math.hypot` under `src/` outside set-up code (and outside `src/lib/hypot.ts` and comments), once the remaining `46j-2b` (`src/lib/beads.ts:672`), `46j-2c` (`src/lib/vortexFilaments.ts`), and `46j-3` / concurrent briefs (`src/gpu/fluid/phase.ts`, `src/lib/slosh.ts`, `src/lib/lens.ts`) land alongside the frame/step/cell swaps from `46j-2`.
