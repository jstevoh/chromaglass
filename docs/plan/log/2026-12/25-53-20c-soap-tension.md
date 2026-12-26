# 53-20c: soap film surfactant elasticity solved implicitly

Ships: 53-20c

`src/lib/soapFilm.ts` now carries `gamma` (a `Float64Array` of length `nx * ny`, initialized to `1`
on every new film) and accepts `elasticity` (Gibbs elasticity in N/m, both faces together) in
`SoapFilmStepOptions`. When `elasticity` is absent or `0`, `stepSoapFilm` takes today's
incompressible path untouched to the bit. When `elasticity > 0`, it dispatches to the new
`src/lib/soapFilmElastic.ts` module (kept separate because `src/lib/soapFilm.ts` is past the 40 KB
warning), which runs one linearized implicit SOR solve on `gamma` per step under the full weight
`rho * g * h` (no mean subtracted, no early return when `v* = 0`), updates `gamma` conservatively in
flux form on the resulting faces `u = v* - (E / zeta) * grad(gamma)`, and advects `h` and `age`
with the same minmod-limited scheme on those exact faces.

`scripts/checks.json` drops `-- --owed=hang,stiff,limit,poke` from `"A soap film hangs by its
surfactant's pull, stepped past the stiff limit"` so `npm run soaptension` runs all 9 lines; no line,
bar, control, or input of `scripts/soaptension.mjs` was changed. No phone version: nothing here is
drawn or controlled.

Measured on `antigravity/feed-53-20c-soaptension` (before: `npm run soaptension -- --owed=hang,stiff,limit,poke`
printed `5/5 checks passed (hang, stiff, limit, poke owed)`):

- `npm run soaptension` → `9/9 checks passed`
  - `[hang]`: real film pull `4.94e-4` N/m against weight `4.94e-4` (`0.00% off`), fastest face
    `2.45e-11` of the bare weight's speed; soft film (`0.005` N/m) pull `0.00% off`, top row
    `0.9059` of bottom row against `0.9058`, `h / (h0 gamma)` off by at most `2.33e-5`.
  - `[stiff]`: finite, `gamma` `0.99383` to `1.00620`, liquid off by `0.00e+0`, surfactant off by
    `1.11e-16`, rows `3.28e-5` of `h0` from the quarter step.
  - `[limit]`: unstretched rows `8.58e-4` of `h0` from today's; plain rows `6.15e-3` at `0.04` N/m
    and `6.22e-4` at `0.4` N/m (`9.9` times nearer).
  - `[poke]`: no weight `0.005` N/m `0.385` left against `0.381` (thickness `-0.615`); weight on
    `0.005` N/m `0.385` against `0.381` (`-0.615`); weight on `0.01` N/m `0.150` against `0.145`
    (`-0.850`).

## Notes
- **32j**: the CPU reference now transports `gamma` implicitly under `elasticity > 0` (`53-20c`);
  the GPU port and film elasticity dial remain `53-20e` (`docs/plan/needs/53-20c-soaptension-plate.md`).
- **53-20e**: unblocked now that `53-20c` ships the CPU model and `npm run soaptension` is 9/9.
