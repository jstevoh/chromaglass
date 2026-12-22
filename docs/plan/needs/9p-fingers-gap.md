# 9p: checks owed for intermediate magnet strength and far labyrinth while the hand is held
Need: check
Item: 9p
Waits: checks in `scripts/` (Claude writes checks) covering (1) `npm run fingers` at intermediate `spikeAmt` between `SPIKE_ONSET` and `SPIKE_FULL` (low Tool Amount and higher Ferrofluid Scale) and (2) a maze look's labyrinth far from the hand (`r >= 0.34`) while the hand magnet is held on `Magnet Garden`
Added: 2026-12-22

`docs/plan/09-ferrofluid.md` item `9p` (opened by PR #200) records what `scripts/fingers.mjs` leaves unmeasured:

1. **Ramp regime (`0 < spikeAmt < 1`):** `scripts/fingers.mjs` checks `magnetStrength: 0`, `HAND` (`spikeAmt = 1`), and `FAR` (`0.8 * SPIKE_ONSET`, `spikeAmt = 0`), leaving low Tool Amount and higher Ferrofluid Scale unmeasured.
2. **Far labyrinth while the hand is held:** `phaseMu` (`src/gpu/wgsl/fluid/labyrinth.ts`) sets `close = spikesClose(A.a)` once per workgroup, so `outVal.y` removes `repel` from `phaseCH` everywhere on the plate — including the uniform coil's `A.b.z` share far from the hand. Note when writing a fix: `|Bz|` passes near zero at `r = 0.18..0.25` (inside the finger circles `r ≈ 0.225..0.315`), so gating `close` by local `|Bz|` would push `repel` back into `phaseCH` diffusion in the finger zone; keeping the uniform coil's share `A.b.z` in `.g` or gating by `sat` (`close * sat`) avoids that, and wants both the new far-labyrinth check and `npm run fingers` / `npm run maze` on GPU.
