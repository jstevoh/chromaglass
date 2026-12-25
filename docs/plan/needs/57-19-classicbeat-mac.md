# 57-19: measure Classic's between-beat churn on main before editing
Need: mac
Mac: any
Item: 57-19
Run: npm run classicbeat -- --ablate --measure --dump-silent=scratch/classic-silent-main.bin
Waits: GPU baseline and per-mechanism ablation for Classic (`Lava Pop`) on a 120 bpm metronome kick and club drop, so 57-19's fix and bars in `scripts/classicbeat.mjs` are chosen from real GPU numbers rather than CPU drive estimates alone
Added: 2026-12-24

Two consecutive 15-minute `maclock` waits on this Mac exited 75 while `reelreader-mac-2` and then `owner-mac` deploy shards held the Mac deploy mark (five deploys queued behind them).

Pure-node drive analysis already points at three suspects to check on the GPU:
- Classic is the only look among Classic, Galaxy, Night Sea, Splodascope and Foam Light with `beatSqueeze: 1` and `kickGlass: true`: `GlassPress` moves at `|dG/dt| = 99.3e-3/s` in `0-150 ms` and `46.1e-3/s` in `250-500 ms` (`KICK_HOLD = 0.15 s` + `KICK_RELEASE = 0.333 s` = `0.483 s`, 97% of a 120 bpm beat, peaking upward at `300-350 ms` at `68.15e-3/s`).
- Classic's `areaPress` cord (`kickSqueeze` gate: `threshold: 0.3, attack: 0.02, release: 0.25`) runs alongside `beatSqueeze`, adding `|dP/dt| = 14.8e-3/s` on the kick and `6.5e-3/s` between beats (`0.55 s` total stroke).
- On a club drop, `prepBeatLooks` raises Classic's `audioImpact` from `0` to `0.5` before `layStirCords` runs, laying `{ source: 'sound', feature: 'mid', setting: 'turbulenceScale', depth: 0.38 }` (`stir = 0.114-0.121` continuously across the beat, more than double Galaxy's `0.17` and Foam Light's `0.16`) even though `src/presets.ts` sets `turbulenceScale: 0` with "no music stir cord is laid"; `snareHit -> areaStir` also spins across `0-400 ms`.
