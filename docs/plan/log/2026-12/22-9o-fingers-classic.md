# 9o: Fingers on Classic (gathered-pool gate and separation speed floor)

Ships: none

Draft implementation for **9o** (Fingers on Classic), waiting on Mac GPU verification because `owner-mac` held the deploy shard past the 15-minute `maclock` wait cap (`task-88`, exit 75).

Measured on `origin/main` before edits (`scratch/probe-9o.mjs`, under `maclock`):
- Classic `thin=0`, no magnet: `0@+0.06 0@+0.09 0@+0.12 0@+0.15`, `0/12` sectors, `fill08 0.85->0.85`, drift `0.000%`
- Classic `thin=0`, `FAR`: `0@+0.06 0@+0.09 0@+0.12 0@+0.15`, `0/12` sectors, `fill08 0.85->0.85`, drift `0.000%`
- Classic `thin=0`, `HAND`: `0@+0.06 0@+0.09 0@+0.12 0@+0.15`, `0/12` sectors, `maxC@+0.09 0.10`, `fill08 0.85->2.23`, drift `0.001%`
- Classic `thin=1`, `HAND`: `0@+0.06 0@+0.09 0@+0.12 0@+0.15`, `0/12` sectors, `maxC@+0.09 0.05`, `fill08 0.85->2.06`, drift `0.001%`
- Magnet Garden `thin=0`, `HAND`: `14@+0.06 15@+0.09 11@+0.12 7@+0.15`, `8/12` sectors, `dark 9%`, `lit 48%`, `maxC@+0.09 0.48`, `fill08 0.85->2.06`, drift `0.001%`
- `ferro thin=1`: ok (`off 18.4%`, `on 43.0%`, `x2.34`, `far 18.4%`, `fill08 0.24->1.58`, `kept 100.0%`)
- `ferro thin=0`: ok (`off 18.2%`, `on 35.9%`, `x1.98`, `far 18.5%`, `fill08 0.24->1.51`, `kept 100.0%`)
- `magnet thin=1`: ok (`initFill08 0.78`, `holdFill08 1.10`, `hold 100.0%`, `came 98.8%`, `endShare 99.1%`, `kept 100.0%`)

What changed:
- `src/gpu/fluid/phase.ts`: added `HAND_CH_SHARP` (0.75), `phaseMazeField`, `phaseSharpForHand`, and `phaseMazeK` so looks with no Labyrinth get the hand magnet's push field and lift Cahn–Hilliard separation speed toward `0.75` while a close magnet is active (without changing `phaseCHPlan` or Labyrinth looks).
- `src/gpu/wgsl/fluid/labyrinth.ts`: in `phaseMu`, when `A.b.z <= 1e-6 && close > 0.0` (no Labyrinth coil, close magnet), cooperatively sample 64 points in a Vogel disk of radius `GATHER_RADIUS` (0.08) around `A.a.xy` and gate `chi` and `wellNeed` with `smoothstep(GATHER_FROM, GATHER_FULL, meanFill)` (`0.5`..`0.75`). Labyrinth looks keep `gate = 1.0` with no extra reads.
- `src/gpu/fluid.ts`: wired `phaseMazeField`, `phaseSharpForHand`, and `phaseMazeK` (net smaller than `origin/main`).
- `src/gpu/fluid/README.md`: documented the new `phase.ts` exports.

## Notes
- **9o**: GPU checks owed once the Mac lock clears: `npm run wgsl`, `scratch/probe-9o.mjs` (both `pull = 1.0` and testing whether `pull` needs easing to `SPIKE_PULL` when gathered), `npm run fingers`, `npm run ferro`, and `npm run magnet`. Also check whether `GATHER_RADIUS` / `GATHER_FROM` / `GATHER_FULL` should handle multi-magnet `S.mags[k]` on touch screens.
