# 29c-5: lift the magnet's speed limit to the grid's carry limit

Ships: none

Draft implementation for **29c-5** (the hand's speed limit is the grid's), waiting on Mac GPU verification because `owner-mac` held the deploy shard (`run 51037251511`) past the 15-minute `maclock` wait cap (`npm run magnetgain` cancelled after waiting 15+ minutes).

What was wrong: `stage('magnet')` capped `phaseForce`'s per-step displacement at the fixed constant `MAGNET_CELLS` (2.4 cells a step: 0.375 plate/s on 384² and 0.188 on 768²), while `handSubs` only raised the phase's (and `mazeFlow` dye's) substep count for a Finger's velocity (`handCells`), not for a magnet's pull.

What changed:
- `src/gpu/fluid/phase.ts`: added `magnetPeakGrad` (exact cached single-magnet radial central-difference peak `|∇ψ|` matching `phaseForce`, with a monotone triangle-inequality upper bound for multiple magnets) and `magnetStepPlan` (writes `[capCells, askedCells]` with `capCells = substepsNow * CARRY_COURANT`, returns the maze/spike `pull` multiplier, zero per-frame allocations).
- `src/gpu/fluid.ts`: wired `magnetStepPlan` into `handSubs` (`Math.max(handCells, this.phaseNums[7])`) and `stage('magnet')`'s `phaseForce` cell cap (`this.phaseNums[6]`), keeping `MAGNET_CELLS` exported and unchanged for `mazeForce`, `phase tilt`, and `scripts/magnetgain.mjs`. Net smaller (`98585` → `97742` bytes).
- `src/gpu/fluid/README.md`: documented `magnetPeakGrad` and `magnetStepPlan`.

CPU verification:
- Peak `|∇ψ|` matches a 10,000-point radial scan to `0.0000%`–`0.0098%` across `min gap` (small/default/big rod), `hand close`, `ferrodrag`, `garden`, and `maze`; multi-magnet bound `163009 >= 160535` 2D scan.
- Resting looks (`Magnet Garden`, `Ferro Paint`, `Ferro Maze`, `ferrodrag` on 384²) stay at `PHASE_SUBSTEPS` (6); `Hand maze=1` scales `0.9754` plate/s (`6.24` cells, `16` subs) on 384² and `0.9760` plate/s (`12.49` cells, `32` subs) on 768² (was `0.375` vs `0.188`); `Hand maze=0` reaches `13.20` cells (`33` subs) on 384² and `26.80` cells (`67` subs) on 768²; `ferrodrag` on 768² uncaps to `3.37` cells (`9` subs).
- `npm run lint`, `npm run sizes`, `npm run carrycap` (19/19), and `npm run build` all pass.

## Found
- **29c-5b** (S, open): on a carrier thinner than EFH1 (e.g. water, `nuRatio < 1`), `phaseForce` clips `f` at the cell cap *before* `hsPrep` divides back by `nuRatio^(1 - φ)`, so an unclipped rim cell can still exceed the cell cap after `hsPrep`. Unchanged from `MAGNET_CELLS` on `main`.

## Notes
- **29c-5**: GPU checks owed once the Mac lock clears: `npm run magnetgain`, `npm run ferrodrag`, `npm run ferrohold`, `npm run ferrorest`, `npm run ferro`, `npm run magnet`, `npm run fingers`, `npm run domes`, `npm run spikes`, `npm run maze`, plus a deep-plate (`thin=0`) velocity-advection check at 6–13.2 cells/step on 384² (and 26.8 on 768²).

- **29c-5**: the CPU read of `magnetPeakGrad` against a dense scan was first a scratch script that was removed after its run, so the PR body could name no command that repeats it. It is now check 10 of `npm run carrycap` (error under 0.05% on three magnets; two magnets bound either alone), so the claim can be run again.
