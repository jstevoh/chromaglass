# 52-10c: sensornoise line 5 has never gone red on a real render
Need: check
Item: 52-10c
Run: npm run sensornoise
Waits: a thread; no Mac (`scripts/sensornoise.mjs` and a switch in the lab)
Added: 2026-12-25

Give the lab a switch that takes the hold out of `sensorChannel` (read noise reaches black),
render the black slide with it on software WebGPU and require line 5's bar to fail. It is in
the list of owed red lines written for Antigravity on 2026-12-23
(`docs/plan/log/2026-12/23-red-owed-lines-for-antigravity.md`); check that feed before
starting so it is not built twice.
