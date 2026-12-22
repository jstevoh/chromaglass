# 31p-3b-size: split `scripts/polar.mjs` under the 40 KB warning

Ships: 31p-3b-size

Pure move out of `scripts/polar.mjs` (59,912 B, 825 lines, over `npm run sizes`'s 40 KB warning) into two helper modules beside it, keeping every check, bar, input, comment, and the seeded random sequence unchanged:

| Old `scripts/polar.mjs` lines | New file | Contents |
|---|---|---|
| 1–96, 355–698, 793–825 | `scripts/polar.mjs` | Header, setup, lab `openLab()` / `page.evaluate()`, sections B–E, F (dish in lab), `dishRatios`, summary and exit (20 `check(` calls) |
| 97–353 | `scripts/polarLaws.mjs` | Sections A, F (numbers), and F3 (numbers): `checkPolarLaws(L, check, rnd, deg)` (26 `check(` calls) |
| 699–792 | `scripts/polarCellophane.mjs` | Section F4: `checkPolarCellophane(out, L, check, enc)` (6 `check(` calls) |

Bytes before and after:
- `scripts/polar.mjs`: 59,912 B → 33,550 B
- `scripts/polarLaws.mjs`: 0 B → 19,608 B
- `scripts/polarCellophane.mjs`: 0 B → 8,044 B
- Total `check(` calls: 52 → 52 (20 + 26 + 6).
