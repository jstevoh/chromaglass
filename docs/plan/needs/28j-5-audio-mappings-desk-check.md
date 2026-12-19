# 28j-5: desk.mjs check line for audioMappings.rotation crossfade
Need: check
Item: 28j-5
Waits: a check line in scripts/desk.mjs verifying audioMappings.rotation fades across (0, 1) rather than switching at 0.5
Added: 2026-12-18

`38v-1` already moved `audioMappings.velocity`, `density` and `color` into `sceneMappings` cords,
which `scripts/desk.mjs` already holds to `<= 0.03` per tick across all 2256 look pairs (`biggest
0.030 (classic → comet)`). `28j-5` completed the remaining `audioMappings.rotation` slot by adding
`rotationFade` in `blendLooks` (`src/lib/lookFade.ts`) and reading the weighted blend in
`src/engine/frame/house.ts`.

Wanted in `scripts/desk.mjs`:
1. Drive a 1-second fade (`N = 30`) between looks whose `audioMappings.rotation` differs (e.g.
   `'bass' → 'none'`, `'none' → 'treble'`, `'bass' → 'treble'`) and assert:
   - `rotationFade` weights move by at most `0.05` per tick (against `1.000` when switched at `0.5`)
     and the resulting `rotationMod` step is under `0.03` (measured `0.00349` vs `0.07000` on `main`);
   - at `t = 0` and `t = 1`, `audioMappings` has no `rotationFade` and matches `from`/`to` exactly.
2. Control: a fade that switches `audioMappings` at `ease(t) >= 0.5` fails the check (`1.000` step).
