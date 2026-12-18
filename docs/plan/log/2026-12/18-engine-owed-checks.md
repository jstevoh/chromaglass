# 46j-2a, 46j-2b, 46j-4, 53-13-3d: the check lines the merged garbage swaps owed

Ships: 46j-2a, 46j-2b, 46j-4, 53-13-3d

Antigravity's swaps (#1710 `Math.hypot` → `hypot`, #1713 the bubbles' step, #1718 `askRead`'s
views) merged with their gains measured but nothing holding them. This adds the lines.

- **46j-2a**: `npm run lint` now runs `scripts/linthypot.mjs`, a ratchet on `Math.hypot` under
  `src/`: no file may have more calls than on 2026-12-18 (100 calls in 56 files, comments not
  counted, `src/lib/hypot.ts` exempt), a file not in its table may have none, and a line marked
  `hypot: once` is set-up code and not counted. A count that falls prints a note to lower the
  table, never a red. Planted call in a listed file and in a new file: both red; clean: ok.
- **46j-2b**: `src/lib/beads.ts`'s ring length swapped to `hypot`; `npm run drops`'s
  `RINGS_FINGERPRINT` re-pinned `64fc541f:341` → `0b4779a9:341` (the same 341 rings, the last
  bits of the arithmetic only). 36/36.
- **46j-4**: `npm run eargc`'s 12-bubble bar 400 → 25 B a bubble a step (3 B now; 54 and 202 B
  on 6f07a97^ in two runs), and a new line: a busy field of 20 bubbles touching, draining and
  merging in a sheared swirl (`scripts/eargcbubbles.mjs`) under 20 B (0.3 B now, 41.7 B on
  6f07a97^), with merges, motion and stretch required in the window. 29/29.
- **53-13-3d**: `npm run devicecalls` counts `askRead`'s garbage per landing: one view kept per
  ring, a new buffer read through a new view, nothing new copies nothing, under 32 B a landing
  (8.9 B now, 19405.7 B on 8417182^), and a control reader that drops its view reading over
  100 B (192.6 B). 28/28 now, 22/28 on the old reads.ts. Its run line gained `--expose-gc` and
  a fixed 64 MB young generation so a scavenge cannot land inside the window.

## Found
- **46j-4b** (S, open): `stepBubbleMotions` (src/lib/bubbleStep.ts) has more `hypot` calls than
  TurboFan's inlining budget takes, so one is left a call and boxes its result: the busy field
  run alone reads 40 B a bubble a step on some trajectories and 1.0 on others (0.3 inside
  eargc). Fold the lengths the step takes twice into one, or split the step so each part fits.
- **46j-2d** (S, open): the 100 `Math.hypot` calls left under `src/` (the table in
  `scripts/linthypot.mjs`); swap those that run per frame or per pointer move (`useCleanScreen`,
  `usePadHits`, `PhonePlay`, `engine/frame/*`, `gesture`), and lower the table as they go.

## Notes
- **46j-4**: the needs note asked for a 50 B bar; the code before #1713 reads 50 to 54 B in
  this field, so 50 would not have caught the regression it guards. 25 sits eight times above
  today and twice below the old code.
- **46j-4**: two separately written samplers passed to one `BubbleField.step` made the call
  polymorphic and the step read 525 B; both lines now take their sampler from one factory
  (`plateSampler`), as the plate's single sampler does.
- **46j-4b**: until it is fixed, the busy line's reading leans on how V8 inlines the step as much
  as on #1713's drainage table (40 B run alone, 0.3 B in eargc's order, both on today's code);
  eargc's order is fixed, so the line is steady where it runs, but a control that puts the old
  `Map`/`Set` drainage into today's `bubbleStep.ts` in the same run would say which part the bar
  holds. Owed with 46j-4b.
