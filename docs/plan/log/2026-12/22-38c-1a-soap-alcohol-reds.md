# 38c-1a: the soap, alcohol and soapheap reds the real Marangoni front speed left on main

Ships: 38c-1a

#1977 (8a3dc65) carried 38c-1, the real Marangoni front speed, onto main having run
`soapfront` and `wgsl` only, and main went red on three `soap` lines, `alcohol` lines 3 and 4
and `soapheap` line 4, all of which pass on 29f0350 before it. The physics is kept: no shortcut
is put back.

- **The fault (alcohol 3 and 4).** The new surface velocity (`marangoniVel`) and its upwind
  flux (`marangoniFlux`) in `src/gpu/wgsl/fluid/oil.ts` stopped at the open rim but not at the
  grid's own edge, and `pastOpenRim` empties the edge cells every step. About sixteen cells a
  side lie inside a radius of 0.5, so the real speed poured the alcohol into them: a resting
  pool lost 33.39% in 120 s at 0.5 s steps and 45.39% at 0.1 s, where Henry's law gives 1.955%.
  Both `rimmed()` now count the edge cells as past the rim: the pool loses 1.950% and 1.939%,
  and a Blow is 47× rest again (bar ≥ 10×; it was 2×).
- **Alcohol 3's "the rim took none"** read the share past 0.45 of the plate, which at the real
  speed is the spread itself (0.17 with nothing taken). It now reads what was lost over the law's
  loss, bar under 1e-4 kept as it was (the owner's choice on a card, 2026-12-22).
- **Soap: three setups refit to the real speed, bars kept** (the owner's choice, 2026-12-22).
  The soaped plate takes five monolayers, not three, because three level to 0.754 everywhere
  within 5 s (22.1% → -0.0% against 50.9% clean). The burst line keeps "all of the soap kept"
  and no longer holds the spread to the removed 3.9e-6 m²/s cap (8.73e-2 grown against the cap's
  1.56e-3); `soapfront` judges the speed. The rim push runs with Soap Bursts at 0, so the liquid
  alone carries it (4.92e-3 → 1.12e-3 left, bar under half).
- **Soapheap 4** loads a frozen copy of the old soap, oil and alcohol code as its control
  (`scripts/fixtures/soapheap-old/`, the owner's choice on a card, 2026-12-22): 6/6.

## Found
- **38c-1b** (S, open): `src/gpu/wgsl/fluid/oil.ts` is 41.5 KB, over the 40 KB warning; the two
  Marangoni passes (`marangoniVel`, `marangoniFlux`) would read apart as their own module.
- **38c-1c** (S, open): `alcohol` line 3's "the rim took none" is the loss over the law, so a
  leak smaller than the air's own shortfall (5e-5 and 1.6e-4 at 120 s) reads as none. An arm with
  the air shut, where every loss is the rim's, would close it; the signed loss less the law's is
  printed meanwhile.
- **38c-1d** (S, open): `soapheap` lines 1 and 2 now only hold that the old front has not come
  back: today's front with the carry's limit out never heaps (0.42×, teeth 0.000). A setup where
  today's front heaps without the limit would let them prove today's limit is needed.
- **38c-1e** (S, open): `soap` lines 4a and 4b compare a second moment of 8.7e-2 against an even
  spread's ceiling of about 0.165, which squeezes the grid and step gaps they compare; read them
  at fewer steps. And `soapfront`'s `why` in `scripts/checks.json` still calls F5 to F7 owed.

## Notes
- **38c-1**: with this, soap 12/12, alcohol 6/6, soapheap 6/6, soapfront and physics pass on
  software WebGPU (numbers above). The owner's eyes on Soap Burst and the milk looks
  (`docs/plan/needs/38c-1-soap-looks.md`) still wait.
