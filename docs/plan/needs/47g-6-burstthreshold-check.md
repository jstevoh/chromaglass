# 47g-6: B1's half-alcohol radius pins a 1 − d² dome median inside a pinned hole
Need: check
Item: 47g-6
Run: npm run marangoniburst
Waits: 47g-6 threshold check passing and removing `--owed=threshold` from `scripts/checks.json`
Added: 2026-12-25

With Keiser et al.'s (2017) spreading parameter `S = γ_oa − γ_ma(φ_film) − γ_mo(φ_film)` enforced
on every oil-touching face (`src/gpu/wgsl/fluid/alcohol.ts`, `src/gpu/fluid/alcohol.ts`,
`src/lib/alcohol.ts`), `C1`–`C5` pass and `B1` sits completely still across the oil edge:

- `half-colour radius`: `5.9 → 5.9 → 5.9 mm` (`× 1.00`, bar `±15%`)
- `most`: `7.4 → 7.4 → 7.4 mm`, `middle body`: `7.9 → 7.9 → 7.9 mm`, `bodies`: `1, 1`
- `colour`: `240.0 → 240.0`, `ethanol sum`: `4.12 → 4.12 → 4.12`
- `oil beside drop`: `1.00 → 1.00 → 1.00`
- radial profile at `0, 0.1, 2, 5 s`: `c+4` (`oil 0.105`) stays `0.0218 → 0.0218 → 0.0218 → 0.0217`,
  `c+5` (`oil 0.768`) stays `0.0000`
- `half-alcohol radius`: `4.7 → 5.9 → 5.9 mm` (`× 1.25`, bar `±15%` at `scripts/marangoniburst.mjs:277`)

`B1` fails only because `addSpecies` lays a `1 − d²` dome of ethanol (`alcHalf = 4.69 mm`) inside a
bare-water hole (`c+0..c+3`, `oil = 0`). The drop's own internal `48 → 56 mN/m` surface-tension
gradient levels `c+0..c+3` to flat `0.0634` (as a real drop's internal toroidal flow does), while
`c+4` keeps its untouched `0.0218`. That shifts the cumulative ethanol inside `r ≤ 4.69 mm` (and
`5.47 mm`, no cell centers between) from `62.8%` to `49.3%`, snapping the discrete median from
`4.69` to `5.86 mm` (`× 1.25`) with zero ethanol crossing into the oil.

Check move owed: `scripts/marangoniburst.mjs:277` pins `sits(weak, 'alcHalf')` within `±15%` of the
dome's `4.69 mm` median (`≤ 5.39 mm`), while a leveled ethanol distribution inside the pinned
`oil < 0.01` hole reads `5.86 mm` (`× 1.25`). Either lay the weak drop's ethanol flat across the
hole (matching `dyeDisc`), or measure the ethanol fraction outside the laid radius `R0` (or against
the uniform disc median), and then remove `--owed=threshold` from `scripts/checks.json`.
