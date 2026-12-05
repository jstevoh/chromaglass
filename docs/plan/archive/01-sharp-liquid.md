# Archive: 1. Sharp liquid, and pigment in it

The closed items of [`docs/plan/01-sharp-liquid.md`](../01-sharp-liquid.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 1a. The grain at the dye's edge made the plate look digital (shipped)

**Shipped.** Story in `docs/plan-shipped.md` §1a (moved 2026-10-29, 19m).

- **1i. Thin Film's fringes were faceted at the grid's cells** (shipped 2026-10-31). Story in
  `docs/plan-shipped.md` §1i; `npm run filmrings`.
- ~~**1d. On CI's Mac every look settles on 256²**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2): the governed `pixels` run went
  512 → 384 → 256 in every look in its first twenty seconds. If the owner's laptop does
  the same, the plate is drawn from a quarter of the cells most of the time; a look's
  grid should be measured on the owner's machine (judging §40) before the ladder is changed.
- ~~**1n. Galaxy still read as a soft lens after 1l**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) (the same ask). Two causes the limiter
  cannot reach. The dye lives on the flow's grid and is resampled every step, so its edge
  spreads to about four cells, where real dye (Schmidt number near 10³) folds into threads
  far finer than the flow. And Galaxy inherited Edge Relief 0.4, which shades the dye's
  slope as a meniscus, though it is dye in thin water with no interface to bend light: a
  grey smoke round every arm. **Shipped** in the preset: particles 0.5 (mix 0.6), which
  carry dye as points that are never resampled, and Edge Relief 0, as Classic has it
  (38w-23). Same seeded frame, `sharp.mjs` hard-edge share: 8.0% before, 15.0% with
  particles 0.5 (20.6% at 0.8, which drew dark speckled rims, so not that); Edge Relief 0
  alone 9.2% to 13.2%. Before/after beside a Hubble picture went to the owner to judge.
  `src/presets.ts` is now 48 bytes under the 100 KB bar: the next preset change splits it first.
- ~~**1l**~~ **Shipped (#948).** **The thin gap's dye carry rounded every edge it moved** (asked 2026-11-22: Galaxy
  looked like a blurry lens, not a sharp Hubble picture of a galaxy). `bodyAdvect`'s MUSCL
  flux limited its slope with minmod, which falls back to first-order upwind at every edge
  of colour; its numerical diffusion (about 1e-7 m²/s at a look's speeds) is some three
  hundred times dye's own in water, so the carry, not the liquid, made every edge a ramp.
  **Shipped** with the monotonized central limiter (still TVD, second order in smooth
  colour). `npm run dyeedge`: part-full cells per full cell 0.713 → 0.541 (an exact carry
  is about 0.29), colour kept to 0.000%, no overshoot.
- ~~**1p**~~ **Fixed (#956).** **The sealed meter's control read 85.1% after 1l, against a bar of under 85%**
  (main's report, 2026-11-23). Shipped. `npm run sealed` line 1 holds the seal off on purpose
  to prove the meter sees a drain. On the Mac GPU the open plate kept 84.7% with minmod and
  85.1% with MC; the sealed plate (99.7%), the lone drop (95.6%) and the lamp passed both
  ways. What the open plate loses is the dye that reaches the rim, and minmod's smear carried
  each drop's lower edge there early, so the higher number is the right one. The bar moved
  to under 90% (twenty times the sealed line's 0.5% allowance) with the owner's OK, 2026-11-26.
