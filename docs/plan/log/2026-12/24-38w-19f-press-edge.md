# 38w-19f: ease the old-plate press disc rim so Stefan's law does not expose a grid staircase

Ships: none

What was wrong: on the old plate (`thin = false`), `squishDisc` (`src/lib/squish.ts`) laid each
press disc with a hard binary step (`d² < r²`). In `npm run lift` (`[45, 27, 12]`) and the app's
`handPress` (`[30, 18, 8]`), the middle disc's edge sits right at `0.6 R` (`r = 27 = 0.6 × 45`,
`18 = 0.6 × 30`). On `main`, the floor clamp (`GAP_FLOOR = 0.004`) flattened both `−0.008`
(inside) and `−0.004` (outside) to `0.004`, hiding the 192² grid staircase (`m = 4, 8, 12, 20, 24`,
contrast `0.000`). Under #1802's Stefan drain (`dh/dt ∝ h³`) on `gapSpring = 0.02`, the gap
settles to `h ≈ 0.0111` inside and `h ≈ 0.0134` outside (two spring steps per frame give
`mean 0.01474`), exposing the staircase right at `0.6 R` (`0.029`, `5` fingers, `0.19` at the
spokes in `npm run lift`; `0.097` at the outer rim `1.0 R` in Node).

What changed: in `squishDisc` (`src/lib/squish.ts`), `stroke === 'press'` on the old plate
(`!thin && radius > 0`) now uses a 2-cell centered smoothstep rim (`reach = radius + 1`, exact
`−amount` inside `d ≤ radius − 1`, Hermite smoothstep across `(radius − 1, radius + 1)`, `0`
past `radius + 1`). This preserves the disc's volume (`−36.43` vs `−36.43` on `[45, 27, 12]`),
leaves `thin = true`, `lift`, and `splash` untouched, and lets `KickRelease` / `BassPress` cancel
bit-for-bit. `src/gpu/wgsl/fluid/gap.ts` is left untouched so this PR does not pull in #1802's
owner-blocked `heldpress` changes.

Measured (`npm run lift`, Metal GPU):
- `main` (`3ca62bbd9`): `31/33 checks passed` (`and is round there`: `0.000 at 0.45 of the press, 0 fingers, 0.03 at the spokes`; `fast glass`: `0.053 at 0.9 of the press, 6 fingers, 0.89 at the spokes`; `let go` `FAIL`: `0.008 at 1 of the press, 0 fingers, 0.64 at the spokes`; `spring alone` `FAIL`: `0.0062` vs `0.0052`).
- `main` + #1802's `gap.ts` (before fix): `29/33 checks passed` (`and is round there` `FAIL`: `0.029 at 0.6 of the press, 5 fingers, 0.19 at the spokes (0.11 turned); most at the spokes 0.19`; `fast glass` `FAIL`: `0.0001` vs `0.0064`; `spring alone` `FAIL`: `0.0048` vs `0.0377` / fast `0.0027` vs `0.0001`; `tap` `FAIL`: `0.39` at the spokes).
- `main` + #1802's `gap.ts` + this fix: `28/33 checks passed` (`and is round there` `ok`: `0.001 at 0.6 of the press, 0 fingers, 0.05 at the spokes (0.07 turned); most at the spokes 0.05`; Node `scripts/lift.mjs:125` and `:142` `FAIL` as expected because they pin exact `−0.004` on every disc cell; `fast glass`, `spring alone`, and `tap` remain `FAIL` at `0.0006` vs `0.0073`, `0.0028` vs `0.0006`, and `0.39` at the spokes).
- Clean branch (`src/lib/squish.ts` only, no #1802): `28/33 checks passed` (`and is round there` `ok`: `0.000`; Node `scripts/lift.mjs:125` and `:142` `FAIL` on the 544 eased rim cells of `6621`; `fast glass` moved `6 → 5` fingers at `0.052` / `0.88` at the spokes on the floor-clamped old plate; `let go` and `spring alone` were already red on `main`).

## Found
- **38w-19g** (S, open): with Stefan's law on the old plate (#1802) and the press disc rim eased (38w-19f), `npm run lift`'s three remaining dye-ring lines stay red on #1802: `and on the fast glass too` (`0.059 at 0.9 of the press, 14 fingers, 0.01 at the spokes`, held `0.069 at 1 of the press, 28 fingers, 0.11 at the spokes`; `0.0006` vs `0.0073` held), `which the gap's spring alone does not do` (fast `0.0028` vs `0.0006`), and `a tap, one frame` (`0.39` at the spokes against `> 0.4`, main `0.51`). Investigate how the shallower Stefan-drained press depth alters the lift's dye ring on `FAST_GLASS` and the 1-frame kick.

## Notes
- **38w-19f**: the held-press non-roundness (`0.029`, `5` fingers, `0.19` at the spokes) is fixed by easing the old-plate press disc's 2-cell edge (`0.001`, `0` fingers, `0.05` at the spokes on #1802). Needs Claude review and check moves at `scripts/lift.mjs:125` and `:142` (which pin exact `−0.004` on every disc cell), plus `38w-19g` before #1802 lands green on `npm run lift`.
