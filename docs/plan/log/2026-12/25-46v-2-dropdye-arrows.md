# 46v-2: move DropDye runner closures out of `step`

Ships: none

PR #2223 (`29b`) lazily constructed `DropDye` inside `WebGPUFluid.step` with three inline closure arrows wrapping the protected `run`, `arg` and `fill` helpers on `FluidCore`. That regressed `46v-2` (shipped in #2185), turning `npm run encode`'s zero-function check red on `main` (`3 functions made in step's source`, and its control line read `4 and 4 counted` instead of `1 and 1`).

Moved that lazy construction into `FluidCore.ensureDropDye()` in `src/gpu/fluid/core.ts` and replaced the inline `new DropDye(...)` block in `src/gpu/fluid.ts` with `this.ensureDropDye().solve(...)`, removing the `DropDye` import from `src/gpu/fluid.ts`. `DropDye`, `DropDyeRunner` and `scripts/lab-entry.ts` are untouched, so `step` makes zero functions again without changing the pass order, arguments or `DropDye`'s API.

Measured against `origin/main` (`e2b4cf054`):
- `npm run encode -- --owed=h2c2`: `30/32 checks passed` (`FAIL 46v-2: step makes its stages without making a function, and neither does stage — 3 functions made in step's source, 43 stages (main: 50 and 43 arrows); 0 in stage's`, `FAIL control: one arrow put back in step is counted, and one bind — 4 and 4 counted`) → `32/32 checks passed` (`ok 46v-2: step makes its stages without making a function, and neither does stage — 0 functions made in step's source, 43 stages (main: 50 and 43 arrows); 0 in stage's`, `ok control: one arrow put back in step is counted, and one bind — 1 and 1 counted`).
- `46v-2` step allocation line stayed `ok`: `1.77 KB` → `1.86 KB` (ceiling `2.5 KB`, sampling noise over 30 steps); whole step `16.8 KB a step (89 B a dispatch)` → `15.8 KB a step (84 B a dispatch)`.
- `npm run dropdye`: `6/6 checks passed` before and after, identical numbers across every row.
- `npm run ferrodye`: `3/5 checks passed` before and after (the two known `29b` check-move-owed lines), identical numbers across every row.
- `npm run ferrodrop`: `15/15 checks passed` before and after; lines 1–12 identical to the last decimal. Lines 13–15 (the Magnet dome closeup, which does not turn on `phaseDisplace`) read `96.2%`, `26.0` / `34877 px` (`4.50`), `13.0 to 36.0` before and `96.6%`, `25.0` / `34054 px` (`4.62`), `9.0 to 36.0` after.
- `npm run sizes`: `all passed`; `src/gpu/fluid.ts` shrank `101,206` → `100,897` bytes (`-309` bytes), `src/gpu/fluid/core.ts` grew `69,555` → `70,287` bytes (`+732` bytes, over 40 KB warning only).
- `npm run lint`: exit `0`.

## Notes
- **46v-2**: already shipped in #2185, regressed by #2223 when `DropDye` was instantiated lazily inside `step` with three closure arrows over `FluidCore`'s protected `run`, `arg` and `fill`. Caught by `scripts/encode.mjs`'s AST count (`stepMakes`), which turned red on `main` (`3` functions, control `4 and 4`). Moving the lazy constructor into `FluidCore.ensureDropDye()` brings `step` back to `0` functions and shrinks `src/gpu/fluid.ts` by 309 bytes.
- **29b**: no behaviour changed; `DropDye` and `DropDyeRunner` keep their shape (`scripts/lab-entry.ts` still constructs `new DropDye(s.device, s.disposer, s.N, s)`), and `dropdye` and `ferrodye` match `main` number for number. The regression was only the three closure arrows #2223 placed inside `step` instead of a helper on `FluidCore`.
