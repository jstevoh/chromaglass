# 57-19: classicbeat harness and CPU diagnosis (GPU reading deferred to Mac queue)

Ships: none

Added `scripts/classicbeat.mjs` (`npm run classicbeat`) to measure Classic (`Lava Pop`) on the real WebGPU solver (`openLab`) through the app's own `seedPreset('classic')`, `PatchBay`, `HitSource`, `AreaHands`, `GlassPress`, `BassPress`, rock hand, drops and paddles, on a 120 bpm metronome kick, in silence, and optionally on a 120 bpm club drop (`--club`) or per-mechanism ablation (`--ablate`), printing both plain luma difference (0..255 at 160x90) and optical-flow `carried` slide (`scripts/beatlock.mjs`), plus a 10-bin 50 ms phase profile and silent frame invariance dump/check (`--dump-silent`, `--check-silent`).

Two consecutive 15-minute `maclock` waits on this Mac exited 75 behind `reelreader-mac-2` and `owner-mac` deploy shards (five queued deploys), so `src/` was left untouched rather than landing an unmeasured physics change that could auto-merge onto `main` or break `classichand`. Added `docs/plan/needs/57-19-classicbeat-mac.md` so the next Mac run takes the baseline and ablation first.

Pure-node drive analysis (120 bpm metronome kick and club drop, `t >= 2 s`, `0-150 ms` kick vs `250-500 ms` between beats):
- `classic` (`beatSqueeze: 1, kickGlass: true`): `dP` kick `14.8`, between `6.5`; `dG` kick `99.3`, between `46.1` (`KICK_HOLD = 0.15 s` + `KICK_RELEASE = 0.333 s` = `0.483 s`, peaking upward at `300-350 ms` at `68.15e-3/s`); `stir` kick `0.011`, between `0.000` on pure kick (`0.114-0.121` continuously on club drop).
- `galaxy` (`beatSqueeze: 0`): `dP` kick `10.8`, between `3.5`; `dG` `0.0` / `0.0`.
- `night-sea` (`beatSqueeze: 0`): `dP` kick `16.3`, between `5.3`; `dG` `0.0` / `0.0`.
- `splodascope` (`beatSqueeze: 0`): `dP` kick `13.5`, between `4.4`; `dG` `0.0` / `0.0`.
- `foam-light` (`beatSqueeze: 0`): `dP` kick `8.7`, between `1.7`; `dG` `0.0` / `0.0`.

## Notes
- **57-19**: Once `docs/plan/needs/57-19-classicbeat-mac.md` runs on a free GPU, choose the real-physics fix from `--ablate` (likely crisp `GlassPress` down/up timing on Classic without breaking `glassfilm`/`classichand`, resolving the duplicate `areaPress` gate overlap, and removing the unintended `0.38` `mid -> turbulenceScale` stir cord laid when `prepBeatLooks` raised `audioImpact` before `layStirCords`), add real red-on-main / green-after bars to `scripts/classicbeat.mjs`, verify `--check-silent` shows 0 differing pixels, and run `classicdish` and `classichand`.
