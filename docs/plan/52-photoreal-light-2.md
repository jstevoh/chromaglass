# 52. Light and lens as a photograph sees them (continued)

Part 2 of 3 of §52; it begins at 52-4b. The section starts in `52-photoreal-light.md`,
which has the audit, the architecture and 52-2 to 52-4a; 52-10 on is in
`52-photoreal-light-3.md`. Cut between items on 2026-12-22, when the day's fold took the
file past the 100 KB limit `npm run sizes` holds.

- **52-4b. The back plate's lights through the front surface, per band.** — **Shipped** 2026-12-23, #2031 (`docs/plan/log/2026-12/23-52-4b-backband.md`). Under Physical only
  the back plate's dye is decoded where each band's ray lands; its edge light, ring light and
  shadowgraph (read from `derived1`) follow the green ray. Measured on the black ground: the
  fringe reads 30 to 40% of Cauchy's; on the lamp's white ground 98%.
  - **52-4b audit (2026-12-12 on `origin/main` `59fbe1bc`, no source or check code changed —
    blocked at 40m Mac deploy-queue cap before baseline/branch GPU checks could run):**
    1. *Current state on `origin/main` (`59fbe1bc`):* `src/gpu/wgsl/plate/layer1.ts:17,23`
       calls `backRay(fuv1)` and `backFluid(fuv1, ...)` (`src/gpu/wgsl/plateSurface.ts:390-428`),
       which decodes `layer1` per band (`fuv1 + surfRay.xy * k[i]` when `spread >= 0.1 * px`),
       while `layer1.ts` still evaluates `granulation` (`:46`), `near1 = bicubicSigned(derived1, fuv1)`
       (`:54`), `surfaceNormal(1, fuv1, normal1)` (`:63`), `wallLight1(fuv1)` (`:69` ->
       `defocusShadow(derived1, uv)` in `src/gpu/wgsl/caustic.ts:504-508`), `boundaryContrast`
       `edge1` (`:73-76`), `meniscus` (`:88`), and `backRingLight(near1, normal1)` (`:149`,
       `src/gpu/wgsl/plateDarkField.ts:149-152`) only at the green ray `fuv1`; `useBlur`
       (`:38-41`) shapes `max(a)` rather than each band's coverage, and `reliefOf(fluid1.rgb,
       tint1, alpha1)` (`:143`) collapses any per-band edge/shadowgraph ratio to one scalar on
       `lampGround`.
    2. *Check constraints & coverage:* `scripts/surface.mjs:172,282-307` (`(f)`) tests dispersion
       only with `lampGround: 1`, `projectorFocus: 0.5`, and `darkField: 0` (no check covers the
       black-ground fringe, per-band `wallLight1`, or per-band `backRingLight`; check owed to
       Claude Code). Any `layer1.ts` refactor must also keep `scripts/backfoam.mjs:102`'s
       exact `backRingLight(near1, normal1) * filt1` block and `scripts/lampcontrol.mjs:102-106`'s
       `U.lampGround` structure intact.
    3. *40-minute Mac deploy-queue cap:* `npm run surface` under `maclock` waited 2,415.4 s
       (~40.25 min) behind consecutive deploy shards on `owner-mac` (`49029470811` `show`,
       `49032504974` `fifth`, `49034747282` `open`) and was stopped at the 40-minute mark
       (`feed-COMMON.txt`). Because `CLAUDE.md` requires running the lab/harness locally before
       pushing any change the plate draws (`shards.pr` runs only `logic`/`sound`/`sound2`), no
       untested WGSL change was pushed.
  - 2026-12-19, #1796: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black   ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes   layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray   (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes   `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on   SwiftShader in about a minute.
  - 2026-12-19, #1792: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black   ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes   layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray   (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes   `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on   SwiftShader in about a minute.
  - 2026-12-19, #1822: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black   ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes   layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray   (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes   `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on   SwiftShader in about a minute.
  - 2026-12-19, #1937: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black   ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes   layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray   (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes   `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on   SwiftShader in about a minute.
  - 2026-12-21, #1861: #1804 green and ready since 12-19; `backband`'s `fringe` reads blue past red 1.38x   Cauchy against a 1.2 bar. Waits on the owner's word on that bar.
  - 2026-12-19, #2006: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black   ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes   layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray   (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes   `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on   SwiftShader in about a minute.
  - 2026-12-21, #2006: #1804 green and ready since 12-19; `backband`'s `fringe` reads blue past red 1.38x   Cauchy against a 1.2 bar. Waits on the owner's word on that bar.
  - 2026-12-23, #2031: Antigravity's needs file (52-4b-backband-measure, "is the middle-level read right?") is answered by this PR and not carried.
  - 2026-12-19, #2097: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black   ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes   layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray   (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes   `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on   SwiftShader in about a minute.
  - 2026-12-21, #2097: #1804 green and ready since 12-19; `backband`'s `fringe` reads blue past red 1.38x   Cauchy against a 1.2 bar. Waits on the owner's word on that bar.
  - 2026-12-23, #2097: Antigravity's needs file (52-4b-backband-measure, "is the middle-level read right?") is answered by this PR and not carried.
  - 2026-12-19, #2332: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black   ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes   layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray   (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes   `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on   SwiftShader in about a minute.
  - 2026-12-21, #2332: #1804 green and ready since 12-19; `backband`'s `fringe` reads blue past red 1.38x   Cauchy against a 1.2 bar. Waits on the owner's word on that bar.
  - 2026-12-23, #2332: Antigravity's needs file (52-4b-backband-measure, "is the middle-level read right?") is answered by this PR and not carried.
  - 2026-12-19, #2467: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black   ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes   layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray   (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes   `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on   SwiftShader in about a minute.
  - 2026-12-21, #2467: #1804 green and ready since 12-19; `backband`'s `fringe` reads blue past red 1.38x   Cauchy against a 1.2 bar. Waits on the owner's word on that bar.
  - 2026-12-23, #2467: Antigravity's needs file (52-4b-backband-measure, "is the middle-level read right?") is answered by this PR and not carried.
- **52-4c. The camera's views through the surface.** The closeup and the photograph keep their
  own optics (`surfOn` is the projector's only): the camera's refraction (`camera.ts`'s
  `off = n·(h·0.028 + bub·0.045)`) and the closeup's lens UV should trace the same surface.
  - 2026-12-17, #1663: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #1698: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #1772: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #1792: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #1822: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #1937: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #2006: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #2097: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #2332: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #2467: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
- **52-4d. The wall's light traced through the real surface.** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-52-4d-4e-physical-lenses-wave.md`). The caustic trace's 2D
  small-angle ray map reads the derive pass's path; it should read the surface's normals and
  thicknesses and run under Physical in the surface's binding (one buffer for both, or the
  display's ninth storage buffer where the device gives one).
  - **52-4d draft (2026-12-12, branch `antigravity/feed-52-4d-the-wall-light`):**
    1. *Implemented (awaiting GPU verification):* added `causticRaysSurface` in
       `src/gpu/wgsl/caustic.ts` (traces upward condenser rays by Snell through `surfBuf`'s
       `oil`, `liquid`, `ior` plus water eikonal `water * grad(ior)`, `under` and `topN`
       normals into `rays`, with `CAUSTIC_PLATE_WGSL` `tracedLight` reading word `4 + 8*n^2`
       behind `SURFACE_TAG` and `causticBlurY` writing at `P.hdr`), sized `PlateSurface`'s
       buffer (`src/gpu/surface.ts`) to hold both surface and wall-light tail via
       `causticMeshSide(n)`, and updated `PlateCaustics.trace` (`src/gpu/caustic.ts`) and
       `WebGPUPlate.draw` (`src/gpu/plate.ts`) so Physical traces through the surface into the
       tail of `surfaceBuf` (clearing the tail header on `dz == 0` / fallback and tracking
       `faraday?.eta` + `surfaceBuf` identity in `kept`).
    2. *40-minute Mac deploy-queue cap:* `npm run wgsl && npm run caustics && npm run surface && node scratch/measure-52-4d.mjs`
       waited 2,400 s behind consecutive deploy runs on `owner-mac` (`49034747282` `open`,
       `49037180211` `tools`, `49037795096` `plate`/`tools`) and was stopped at the 40-minute
       cap (`feed-COMMON.txt`). Next run on an idle `owner-mac` must run `npm run wgsl`,
       `npm run caustics`, `npm run surface`, `npm run framereads`, and `npm run hdr`, plus
       verify Physical oil/water/GRIN focal lengths and `noTrace` fallback.
    3. *Check owed (Claude Code):* `scripts/caustics.mjs` tests `PlateCaustics` on `r32float`
       paths and `lab.render` at `lightModel: 0`; a check proving Physical (`lightModel: 1`)
       traces wall light through `PlateSurface` into `surfaceBuf`'s tail (`4 + 8*n^2`) for
       curved top glass (`Rc / (nW - 1)`), oil underside (`Rc / 0.137`), and display fallback
       (`noTrace`) is owed.

- **52-4d-3** (S, open): the back layer's half of the Physical tail has no check. The pass writes its
  throw at the header's third word and its texels after the front layer's, and the display picks it
  by `P.offset > P.hdr + 4u` (`src/gpu/wgsl/caustic.ts`); line 14 only ever traces and reads the
  front layer. A lens on the back plate, read the same way, would close it; it sits with 52-8c.

- **52-4d-2** (S, open): `npm run caustics` line 14 reads the focal length by the lens law away from
  focus because the peak itself reads 8 to 16% long: the lamp's disc (0.02 of the throw) pulls the
  brightest plane toward the lens, z = f / (1 + (0.02 f / a)²), and the mesh's cells set the rest.
  The law reads about 3% short of f. A finer top-tier mesh (52-8b) should close both; when it lands,
  tighten line 14's 6%.
  - 2026-12-26, #2467: (2026-12-26, no code changed): blocked on prerequisite `52-8b` (open at `docs/plan/52-photoreal-light-2.md:287`, waiting on MacBook Pro real-GPU timing and strongest-tier decision; `causticMeshSide(n)` in `src/gpu/caustic.ts:30,70-72` is still `Math.max(32, Math.min(512, Math.round(n / 2)))`) and on the check-authoring lane (tightening `scripts/caustics.mjs:961`'s `6%` bar, which Antigravity does not edit). Note that line 14 runs at `N = 256` (`m = 128`, pinned at `scripts/caustics.mjs:952,969`), so a top-tier cap raise alone will not refine line 14 unless `52-8b` changes the `n / 2` ratio too; also `z = f / (1 + (0.02 f / a)²)` pulls the peak short of `f` (`0.945 f` top, `0.812 f` oil), while pure-ray spherical aberration is `0.989 f` at `r = 5 mm`. Cleared by landing `52-8b` after MacBook Pro timing (deciding tier and ratio), then having Claude Code tighten line 14's `6%` bar (and `m` pin if the ratio changes) in `scripts/caustics.mjs`.
- **52-4e. The Faraday lens law from the surface.** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-52-4d-4e-physical-lenses-wave.md`). `faradayLight` (plateFaraday.ts) reads eta's
  Hessian itself; under Physical the surface already carries eta, so its gather and tilt could
  come from the surface's curvature and slope and the shaken dish refract its back plate too.
  - **52-4e audit (2026-12-12 on `origin/main` `2cb9ce1c`, no source or check code changed —
    blocked at 40m Mac deploy-queue cap before baseline/branch GPU checks could run):**
    1. *Current state on `origin/main` (`2cb9ce1c`):* `SURFACE_KERNEL`
       (`src/gpu/wgsl/plateSurface.ts:174`) already adds `etaAt(uv)` (`fields[0].faraday?.eta`,
       `src/gpu/plate.ts:907`) to Layer 0's `heightAt(c)` and computes `(sx, sy)` and mean
       curvature `kappa = -∇·(∇h / √(1 + |∇h|²))` in `1/m`, so `surfaceRays(fuvSurf)` →
       `backRay(fuv1)` → `backFluid(...)` (`src/gpu/wgsl/plate/layer0.ts:89`, `layer1.ts:17,23`)
       already refracts the back plate through `eta` under `surfOn()`. However, `SurfHere`
       (`src/gpu/wgsl/plateSurface.ts:299,311-327`) interpolates `s[6]` (`kappa`) without
       exposing it on the returned struct, and `faradayLight(fuv)`
       (`src/gpu/wgsl/plateFaraday.ts:77-98`) always reads `faradayH` (`@binding(25)`) via
       `faradayDerivs` regardless of `surfOn()`. In addition, when the solver/surface grid
       `A.n` differs from `FARADAY_N` (256, e.g. `A.n = 768` on M4), `etaAt(uv)`
       (`plateSurface.ts:143-155`) uses bilinear interpolation, whose discrete Laplacian vanishes
       inside 256-cells and spikes 3× on cell edges (measured in Node on a 30-wave cosine
       lattice: `N=256` bilinear `4.4%` RMS/max error vs `N=768` bilinear `95.2%` RMS / `186.6%`
       max error; `N=768` Catmull-Rom `13.0%` RMS / `16.2%` max error with `N=256` unchanged at
       `4.4%`).
    2. *Next implementation step (once `owner-mac` is idle from deploys):* run baseline
       `npm run wgsl`, `npm run surface`, and `npm run faraday -- --part=draw` on `main`, then
       expose `kappa: f32` on `SurfHere` and use Catmull-Rom in `etaAt(uv)` when fractional
       offset `f != (0, 0)` (`src/gpu/wgsl/plateSurface.ts`), and in `faradayLight(fuv)`
       (`src/gpu/wgsl/plateFaraday.ts`) keep `if (n < 4) { return 1.0; }` and under `surfOn()`
       read `s = surfaceHere(0, fuv)` to compute `lens = FARADAY_DEPTH * (1.0 - 1.0 / s.top.ior)
       * max(U.faraday, 1.0)`, `gather = clamp(1.0 - lens * s.kappa, 0.0, 4.0)`, `slope =
       length(s.top.normal.xy) / max(s.top.normal.z, 1e-4)`, `tilt = (s.top.ior - 1.0) * slope`,
       and `kept = 1.0 - smoothstep(0.6 * DROP_NA, DROP_NA, tilt)` (keeping `faradayOver` in
       `coversOver` before `twoProjectors` and keeping `faradayDerivs` for Classic / camera /
       held-surface fallback), then verify with `npm run wgsl`, `npm run surface`,
       `npm run faraday -- --part=draw`, `npm run leandisplay`, and `npm run hdr` plus a
       Physical + Faraday 1-layer and 2-layer measurement script under `scratch/`.
    3. *Check owed (Claude Code):* `scripts/faraday.mjs` `--part=draw` runs at `lightModel: 0`
       and `scripts/surface.mjs` runs at `faradayHz: 0`; a check proving Physical (`lightModel: 1`)
       `faradayLight` reads `surfaceHere` (`s.kappa` and `s.top.normal`/`ior`), conserves mean
       brightness at Strength 1 and 4, holds smooth curvature when `A.n != FARADAY_N` (e.g. 512),
       and refracts a back-plate disc (`layerCount: 2, backDepth: 1`) through the shaken dish
       (`eta`) is owed.
    4. *40-minute Mac deploy-queue cap:* `node ~/cg-scratch/bin/maclock.mjs run --label
       "52-4e-base" -- bash -c "npm run wgsl && npm run surface && npm run faraday -- --part=draw
       && node scratch/measure-52-4e.mjs"` on `origin/main` `71d7ad3a` waited `2420.5 s`
       (~40.3 min) behind consecutive `deploy.yml` runs on `owner-mac` (`49037795096`,
       `49041166259`, `49043258239`, `49043852384`) and was stopped at the 40-minute cap
       (`feed-COMMON.txt`). Because `CLAUDE.md` requires running the lab/harness locally before
       pushing any change the plate draws (`shards.pr` runs only `logic`/`sound`/`sound2`), no
       uncompiled/unmeasured WGSL edits were pushed.

- **52-4e-2** (S, open): under Light = Physical with the trace on, the shaken dish's lensing may be
  drawn twice: once in the traced tail (the wave is in layer 0's height) and once by `faradayOver`
  in `src/gpu/wgsl/plateThinFilm.ts`, which reads the wave's own ray map (48f-11) on `U.faraday`
  alone. Suspected from reading, not measured. Measure first; if twice, one owner (the trace). The
  row's own proposal, a local `1 − lens · κ` from the surface buffer, is the law 48f-11 retired for
  its dark bands, and the buffer's `kappa` has no reader today.
  `docs/plan/needs/52-4e-2-faraday-twice-under-physical.md`.

- **52-4e-3** (S, open): a cubic through the samples has a second derivative that jumps at each
  sample, so on a plate at exactly twice the wave's grid (512) the curvature stays 7.2% out (7.5%
  before). A
  prefiltered B-spline is smooth to the second derivative and still passes through the samples; bar
  the 512 plate's curvature at 4% with it. `docs/plan/needs/52-4e-3-wave-read-c2.md`.
- **52-5. Lights as objects, reflection everywhere**: the projector's lamp and condenser; for
  macro a ring light, a softbox and a small HDR room; Fresnel reflection on every surface,
  retiring the fixed-corner glint, the two-colour room and the box highlight. After 52-2.
- **52-7. Spectral colour**: the dye through 8 or 16 bands with the lamp's spectrum; the Airy
  film by default; Lamp Ground's paint retired. After 52-2.
  - **52-7 audit (2026-12-12 on `origin/main` `e5498ba4`, no source or check code changed —
    blocked on owner decisions, cross-domain exports, real-GPU judging, Claude Code check
    ownership, and Mac deploy-queue wait):**
    1. *Part A — Dye through 8 or 16 bands with the lamp's spectrum (`18l-1` / `53-19`):*
       `PLAN.md:888` and `docs/plan/53-speed-then-visuals-2.md:15,113` already track the dye
       spectra half under `18l-1` / `53-19`, and `docs/plan/18-physics-3.md:5-21` records the
       basis study and blockers: (a) owner/Claude decision on `K=3` vs `K=6` dye channels
       (after `18l-2b` Mac `framecost`: `K=3` gives `rms=0.0058`, `worst=0.0328` with no
       dichromatic shift or 5 independent inks; `K=6` gives `rms=0.0017`, `worst=0.0106` and
       dichromatism within `2°` at `1.5×` dye texture memory); (b) cross-domain export/format
       changes (`src/lib/dye.ts:45-68` -> `src/sim/fluidSimulation.ts` -> `src/gpu/solverTypes.ts`,
       `src/gpu/fluid/`, `src/gpu/wgsl/pack.ts`, `src/gpu/wgsl/plate/shared.ts`); (c)
       `src/lib/optics.ts:116,131` (`LAMP_KELVIN = 5500`) and `src/lib/lampKelvin.ts:114-129`
       (`lampTint`, RGB post-multiplier) do not yet fold variable `lampWarmth` spectra into
       per-band Beer–Lambert, `src/gpu/wgsl/plateSurface.ts:272-278` defers 8/16-band
       dispersion past `SURF_BANDS = vec3f(610.0, 550.0, 465.0)`, and `opticsWgsl(8)` is
       already included once in `SURFACE_READ_WGSL`; and (d) `scripts/linearlight.mjs:51-58,112-127`
       pins `spectralThrough` (`src/gpu/wgsl/plateLight.ts:111-125`) to its 6-band `BANDS`/`R`
       matrices (`spectralOptics: 0` in `src/types.ts:1343`, `0.6` only in `oil-and-water`
       `src/presets.ts:1492`).
    2. *Part B — Airy film by default (`filmPhysics` `0 -> 1`):* `DEFAULT_SETTINGS.filmPhysics`
       is `0` (`src/types.ts:1488`), and no preset sets `filmPhysics`. Switching the default to
       `1` changes `filmColourAt` (`src/gpu/wgsl/plate/lighting.ts:61-65`) and `projectorFilm`
       (`src/gpu/wgsl/bubbleFilm.ts:47-49`, while `camFilm` in `src/gpu/wgsl/closeupDepth.ts:242`
       already reads `filmTableAt(filmP, true)`), and is blocked on: (a) owner decision &
       real-GPU eyes (`docs/judging.md:237-256` `§11`, explicitly asking whether projected
       bubbles' `iridescence` should keep a rainbow anyway because `filmTableAt(filmP, true)`
       transmits `minT >= 0.956` and drops bubble chroma >4×, plus judging `soapy-mess`
       `thinFilm: 0.8895` / `iridescence: 0.4724` in `src/presetsOwner.ts:414,422` and
       `soap-film` `iridescence: 0.6` in `src/presets.ts:1462`); and (b) Claude Code check
       ownership (`scripts/airlens.mjs:295,416-419` renders `{ iridescence: 1 }` at default
       `filmPhysics` and asserts `filmShift > 8 && m.film.chroma > m.big.chroma + 8`;
       `scripts/stillcloseup.mjs:94,213-218` keeps `{ thinFilm: 1 }` in `OWED` for time drift
       that `filmPhysics: 1` removes; `scripts/hdr.mjs:301-302,402-409` and
       `scripts/filmrings.mjs:128` also render `thinFilm: 1` at default `filmPhysics`).
    3. *Part C — Lamp Ground's paint retired (`lampGround` / `18b-2` / `18b-8`):*
       `DEFAULT_SETTINGS.lampGround` is `0` (`src/types.ts:1432`), with ~20+ presets still on the
       black ground (`presetsGlow.ts:68`, `presetsOuzo.ts:143`, `presetsVortex.ts:61`,
       `presetsOwner.ts:103`, `presetsRetune.ts:45` `poster-1969: 0.5`, additive/exclusion
       two-layer looks, and the 18 deep-dye dishes in `18b-8`). Blocked on: (a) owner
       decisions & real-GPU judging (`18b-2` explicitly gates retiring the black ground on
       owner picks for dark/additive/exclusion looks and `18b-8` per-look `dyeBudget`/bulb
       retuning, `18l-3b` `0.35` floor in `src/gpu/wgsl/plate/shared.ts:116`, and `18b-7`
       `secondLamp` addition); (b) cross-domain exports/plumbing across `src/types.ts`,
       `src/gpu/` (`plateUniforms.ts`, `displayLean.ts`, `wgsl/plate/*`, `wgsl/glint.ts`,
       `wgsl/plateDarkField.ts`, `wgsl/closeupDepth.ts`, `wgsl/bubbleOptics.ts`), `src/lib/`
       (`projectorBank.ts` `bankHasTwo`/`wallHasTwo`/`WALL_RIG`, `deckDissolve.ts` `DECK_RIG`,
       `plateSources.ts`, `deskPins.ts`), `src/app/useDeskHandlers.ts`, and `src/components/`
       (settings/desk/phone/remote); and (c) Claude Code check ownership (`scripts/lampzero.mjs`
       and `scripts/lampcontrol.mjs` assert `lampGround: 0` byte-for-byte parity across looks
       and regex-check `U.lampGround`, `scripts/linearlight.mjs:143-145` regex-pins `onGround`/
       `groundOf`/`chemOnGround`, and `scripts/lamp.mjs`, `scripts/colours.mjs:56`,
       `scripts/milk.mjs`, `scripts/lace.mjs`, `scripts/map.mjs`, `scripts/decks.mjs`,
       `scripts/panelRandomLooks.mjs`, `scripts/deskmemo.mjs` all test or pin `lampGround`).
    4. *Baseline & Mac deploy-queue status:* `npm run filmtable` passed `8/8` on `origin/main`,
       and `npm run optics` passed its 17 pure-math checks before `untilMacDeployDone()`
       waited ~37 min behind consecutive deploys (`49043852384`, `49047026548`, `49048192041`)
       on `owner-mac` and was stopped near the 40-minute cap before GPU `openLab` checks ran.
  - 2026-12-25, #2332: spectral colour: nothing in it fits the light's own files; it waits on three choices of   the owner's (dye channels three or six, the Airy film as default, retiring Lamp Ground) and then   crosses four domains' exports. `docs/plan/needs/52-7-spectral-colour-owner.md`.
  - 2026-12-25, #2467: spectral colour: nothing in it fits the light's own files; it waits on three choices of   the owner's (dye channels three or six, the Airy film as default, retiring Lamp Ground) and then   crosses four domains' exports. `docs/plan/needs/52-7-spectral-colour-owner.md`.
- **52-8. Caustics wherever they would be seen** — **Shipped** 2026-12-21, #1846 (`docs/plan/log/2026-12/21-52-8-caustics.md`)., at the lamp's real throw, a finer mesh on
  the strongest tier. After 52-2.
  - **52-8 audit (2026-12-13 on `origin/main` `de6266c1`, no source or check code changed —
    blocked on owner decisions, real-GPU judging, cross-domain exports, and Claude Code check
    ownership):**
    1. *Owner decisions & real-GPU eyes (`docs/judging.md`, `31s-4`, `51b-2`, `53-speed-then-visuals-2.md`
       step 24):*
       - *Shipped presets:* `DEFAULT_SETTINGS.projectorFocus` is `0.5` (`src/types.ts:1436`),
         no preset in `src/presets*.ts` overrides it, and `causticDz` returns `0` when
         `|dz| <= 0.001` (`src/gpu/caustic.ts:75-79`, `src/gpu/wgsl/caustic.ts:619`). Turning
         caustics on across looks moves brightness, contrast, and rim weight (`31s-4`) and
         needs owner decisions and real-GPU eyes on which looks enable them and whether only
         under Physical (`lightModel > 0`) or both.
       - *Where caustics are currently skipped or clamped:* `phaseChem.ts:317` and
         `layer1.ts:67` gate `wallLight0`/`wallLight1` on `!isCamera`, and `causticDz`
         returns `0` when `ask.camera` (`photo > 0.5 || macroOn > 0.001`); closeup instead
         uses `camShadow(camLap(...), U.macroRelief)` (`src/gpu/wgsl/plate/detail.ts:441`,
         `src/gpu/wgsl/plateTransmit.ts:135-158`, `CAMERA_DISC = 2.0`, `CAMERA_DEFOCUS = 0.75`)
         on dye `.w` only while `surfOn()` is also off for `isCamera` (`52-4c`,
         `plateSurface.ts:290`). On Layer 1 (`src/gpu/wgsl/plate/layer1.ts:66-70, 142-155`),
         `wallLight1(fuv1)` runs only inside `if (sharp1 && fluid1.a > 0.03)` before
         `reliefOf(fluid1.rgb, tint1, alpha1)` (`src/gpu/wgsl/plate/shared.ts:260-263`,
         clamped `[0.0, 2.0]` and faded by `smoothstep(0.02, 0.2, aDecoded)`), so clear
         oil/pours (`fluid1.a <= 0.03`) and Projector B (`wallB`) omit Layer 1 caustics;
         `causticDz` (`src/gpu/plate.ts:923-947`) also reads only `projectorFocus` rather than
         per-projector `projFocusA`/`projFocusB` (`51b-2`, `31s-2c`, `src/lib/projectorFocus.ts:48-53`,
         `src/lib/backDepth.ts:72`).
       - *Lamp's real throw:* `PROJECTOR_DEFOCUS_METRES = 0.183` (`src/gpu/wgsl/caustic.ts:63`)
         places `projectorFocus` ends at `±0.75 * 0.183 = ±137.25 mm` (`±274.5 mm` with
         `boundaryContrast = 1`), whereas `src/lib/projectorFocus.ts:66` uses `RACK_M = 0.075` m
         (`75 mm`, `MELT_M = 0.32` m) for `projFocusA`/`B`. Choosing the throw (e.g. `0.183`
         vs `0.061`–`0.10` m, and how `projFocusA`/`B` couple into `causticDz` without
         binding `defocusShadow`'s `[0.2, 2.5]` clamp, `51b-2`) requires an owner decision,
         real-GPU judging, and Stage F step 24's Mitsuba reference comparison.
       - *Finer mesh on the strongest tier:* `MESH_MOST = 512` and
         `causticMeshSide(n) = Math.max(32, Math.min(MESH_MOST, Math.round(n / 2)))`
         (`src/gpu/caustic.ts:30, 70-72`, shared by `PlateSurface.size(n)` in
         `src/gpu/surface.ts:52-58`) trace `256²`, `384²`, and `512²` at grids `512`, `768`,
         and `1024` regardless of GPU tier. Meanwhile `classifyAdapter` (`src/gpu/device.ts:53`)
         classifies both M4 Air and M5 Max (`/^apple\b/`) as `'strong'`, while `31s-2d`
         (`docs/plan/31-optics-and-wall.md:236`) already recorded M4 Air dropping from `52` to
         `45 fps` at `Focus 0.8` (`m = 512`); deciding what defines "the strongest tier" (e.g.
         tier 4 / M5 Max / `n >= 768` vs `'strong'`) and the mesh resolution (`m = n` vs `n/2`,
         ~`40.0 MiB` `surfaceBuf` at `n = m = 1024`) requires real-GPU timing and owner call.
    2. *Cross-domain exports:* passing GPU tier/class into `WebGPUPlate` (`src/gpu/plate.ts`,
       constructed in `src/engine/start.ts:367` and `scripts/lab-*.ts`), coupling
       `projFocusA`/`projFocusB` (`src/lib/projectorFocus.ts`, `src/lib/backDepth.ts`,
       `src/lib/settingGate.ts:107-114`) with `PlateCaustics` (`src/gpu/caustic.ts`,
       `31s-2c`), and unifying closeup caustics (`src/gpu/wgsl/plate/detail.ts`,
       `plateTransmit.ts`, `52-4c`) cross `src/engine/`, `src/lib/`, and `src/gpu/`.
    3. *Check ownership & no brief/red check on `main`:* no Claude Code brief or red check
       for `52-8` exists on `origin/main`. `scripts/caustics.mjs:67, 72, 94` hardcodes
       `DEFOCUS = 0.183`, `SIZE = 512`, and `if (r.m !== SIZE / 2)` (throwing on `m !== 256`
       even on `owner-mac` `'strong'`); `scripts/nolight.mjs:283-296, 346, 581` pins
       `NEAR = 0.56` and `camLap`; `scripts/camrelief.mjs` pins `camLap`;
       `scripts/checkguard.mjs` watches `PROJECTOR_DEFOCUS_METRES` and `MESH_MOST`; and
       `scripts/lampcontrol.mjs:103` / `scripts/backfoam.mjs:102` regex-pin `layer1.ts`'s
       `U.lampGround` and `backRingLight` blocks.
  - 2026-12-25, #2332: out of the ring, the back plate's dye is lit a little differently than before.   The wall light used to multiply each band's dye before the band was clamped and only where   cover passed 0.03; it now multiplies the plate's whole contribution at the blend, as layer 0   does. Thin dye (cover under 0.03) under a lens now brightens with the lens; in focus   (`wallDzB` 0) `wallLight1` is exactly 1 and nothing changes (`nolight`, `focus`).   The open PR for 52-4d files the back layer's half of the Physical tail as an item that   "sits with 52-8c"; nothing here touches the Physical tail, so that item stays as it files it.
  - 2026-12-25, #2332: caustics 11 of 11 again. The owner's eyes still owed.
  - 2026-12-25, #2467: out of the ring, the back plate's dye is lit a little differently than before.   The wall light used to multiply each band's dye before the band was clamped and only where   cover passed 0.03; it now multiplies the plate's whole contribution at the blend, as layer 0   does. Thin dye (cover under 0.03) under a lens now brightens with the lens; in focus   (`wallDzB` 0) `wallLight1` is exactly 1 and nothing changes (`nolight`, `focus`).   The open PR for 52-4d files the back layer's half of the Physical tail as an item that   "sits with 52-8c"; nothing here touches the Physical tail, so that item stays as it files it.
  - 2026-12-25, #2467: caustics 11 of 11 again. The owner's eyes still owed.

- **52-8b** (S, open): the finer mesh on the strongest tier. The trace's mesh is one quad a
  path cell; the top tier could afford two, sharper cusps where the rack throws the light far.
  Wants a real-GPU timing on the MacBook Pro before it is turned on (the trace already costs a
  ray pass per layer, 31s-2d).

- **52-8d** (S, open): the back plate's ring (`backRing`) should sit at the rack plus its own
  depth (`backDz`); it reads the look's Focus alone.
  - 2026-12-25, #2332: measured and parked, not shipped. The ring at the rack plus `backDz` was built   and measured (above): it breaks the back foam check's lens law, because the focus pass's   box already is the ring's back plate out of focus, and a caustic trace at the same depth   counts that defocus a second time. So the out-of-focus back plate under Dark Field stays   the soft boxed glow it is. That is the project coordinator's call (2026-12-25) on the   measurement, not the owner's verdict: nothing waits on it and the owner can reopen it.   Reopened, it is a new piece of work, not this item as written: the trace replaces part of   the box, the back foam law gains a caustic term whose bars are the owner's to set, and a   before/after film of Foam Light with the lines on goes with it.
  - 2026-12-26, #2385: has no check on purpose: it was built and measured (log entry `25-52-8c-back-plate-caustics.md`)   and is parked.
  - 2026-12-25, #2467: measured and parked, not shipped. The ring at the rack plus `backDz` was built   and measured (above): it breaks the back foam check's lens law, because the focus pass's   box already is the ring's back plate out of focus, and a caustic trace at the same depth   counts that defocus a second time. So the out-of-focus back plate under Dark Field stays   the soft boxed glow it is. That is the project coordinator's call (2026-12-25) on the   measurement, not the owner's verdict: nothing waits on it and the owner can reopen it.   Reopened, it is a new piece of work, not this item as written: the trace replaces part of   the box, the back foam law gains a caustic term whose bars are the owner's to set, and a   before/after film of Foam Light with the lines on goes with it.
  - 2026-12-26, #2467: has no check on purpose: it was built and measured (log entry `25-52-8c-back-plate-caustics.md`)   and is parked.

- **52-8g** (S, open): the lab loses its GPU device when a render asks for `cam.backPlate`
  without `layerCount: 2` in the settings (the back layer's textures are not bound). It
  should throw with a sentence naming the missing setting, not lose the device.
- **52-9. A physical lens**: thin-lens depth of field from real depth with iris-shaped bokeh
  in HDR (47d), lateral and axial colour fringe from the glass, glare from the aperture's
  point spread, cos⁴ vignette, motion blur from the flow and a shutter angle. After 52-2, 52-4.
  *Split (2026-12-13, PLAN 50r-2b), each its own check before it goes to Antigravity:* the
  physical camera types already do most of it (31f-3: `cocScale` from `thinLensCocRadiusPx`,
  the cat's eye, Petzval; 31f-4 and `npm run lenstypes` 4: cos⁴ on the fast lens; 38q-1b and
  52-2c: glare as the aperture's power law). What is left is the default camera and motion.
  - **52-9b-1** The liquid's streak follows one velocity, the lead layer's, held steady over the exposure, because the composite is one flat picture by the time the camera has it. With two plates turning apart the back plate streaks with the front one's motion. The real thing is each plate exposed by its own motion before they are laid together: blur per layer in the display, or more instants a frame where the Mac has the time.
  - **52-9b-2** A fixed lamp's glint does not move with the glass, but it is in the picture the shutter reads, so it smears along with the liquid under it. It wants the glints laid after the shutter, or drawn into a picture of their own.
  - **52-9b-3** The taps are read between pixels, so a place that is blurred at all is also softer by about a pixel, and a pixel whose path crosses a mirror's seam is left sharp.
  - **52-9b-4** What a full 4K frame pays for the two passes of sixteen taps has not been read on a real GPU. On a canvas of 8 bits each tap is four loads weighed in light, so Classic pays the most. `docs/plan/needs/52-9b-4-shutter-mbp.md`.
  - **52-9c. Iris-shaped bokeh in HDR** (47d) — **shipped (#1608):** physical camera defocus
    in `src/gpu/wgsl/camera.ts` now reads each lens type's `bladeCount` (`src/lib/lens.ts`,
    `src/gpu/wgsl/cameraFields.ts`, `src/gpu/camera.ts`; `0` stays round `DISC48`) and gathers
    over `N` sectors × `M²` sub-triangle centroids (`M = clamp(ceil(coc * 0.35), 3, 11)`) in
    screen orientation after the radial cat's-eye check, averaged in linear light (`lightIn`).
    `npm run irisbokeh` passes `4/4` without `--owed=iris` (`0.230` vs `0.235`, fill `0.924`);
    `--owed=iris` removed from `scripts/checks.json`. Original note: a highlight past the lamp out of focus is the
    aperture's polygon at its full light, not a clipped disc. Every lens type carries its
    blade count (`bladeCount` in lib/lens.ts: 6 on the Standard and the Classic camera, 9 on
    the macro, 8 on the tilt-shift, 0 on the round ones) and nothing reads it: the physical
    types' defocus gathers `DISC48`, a round scatter. *Check (2026-12-14, PLAN 50r-3): `npm
    run irisbokeh`, red on main, in `checks.json` as `--owed=iris`; the build takes the id
    out.* Pass mark, read in light from the camera's own target (`readScene`): the Standard
    50 mm's dot 4 mm out of focus at zoom 4 (a 17 px circle) has a 6-fold moment within 25%
    of a hexagon's drawn in focus (0.179 to 0.298; the hexagon 0.239, law 0.242; main 0.049)
    and is filled, over 0.7 of a hexagon its size lit at half its mean level (main 0.55: the
    moment alone reads a hexagon's outline as high as the hexagon, and six corner taps at
    0.97). Held always: a round iris (Petzval) stays under 0.1 and the defocused dot keeps the
    in-focus dot's light within 5% (main -1.0%). The HDR half is not checked: the slide's
    white is the lamp's (peak 0.92 in light), so a highlight past the lamp wants a glint or a
    caustic as its source. Found writing it: the cat's eye
    (`useCatseye`) turns each tap into the pixel's radial frame, so a polygon laid before it
    spins with the pixel and reads round (0.008); laid after it, 48 taps pushed onto a
    hexagon read 0.130 and four turned copies of them (192 taps) 0.178, just short: the
    kernel has to fill the polygon, not scatter in it.
  - **52-9e. The Classic camera's light falls off by cos⁴θ under Physical — shipped (#1610)** (found writing
    52-9d's check, 2026-12-14): under Light Physical only, `CLASSIC_PHYSICAL_SPEC` sets
    `cos4Power: 4` with `pupilVignette: 0` (`src/lib/lens.ts`) and `physicalVig`
    (`src/gpu/wgsl/camera.ts`) replaces Classic's fixed `0.6` `smoothstep` vignette with
    `cos⁴θ`, while Light Classic keeps the old vignette bit for bit (`npm run classiclens`
    `0.3 0.908, edge 0.789, corner 0.640` vs law `0.913, 0.792, 0.643`; `--owed=falloff`
    removed from `scripts/checks.json`). `npm run hdr` line 10 compared the two lights'
    pictures under a bloom with the lens's fall-off in, which no longer is one curve on both
    (`same` 0.41 → 1.71 levels, red); the lab's `chain: { falloff: false }` now takes it out of
    both for the bloom's sums (0.39, bloom 2.12 times Classic's) and the highlight-past-the-lamp
    half reads a picture with it in (143 of 167, as before). Found: the Classic camera draws a fixed 0.6 vignette by
    `smoothstep(0.45, 1.15, length(rad) · 1.3)` whatever the light, flat out to 0.35 of the
    frame and then too steep; a lens's natural fall-off is cos⁴θ (the physical types draw it,
    `cos4Power`). *Check: `npm run classiclens`, red on main, `--owed=falloff`.* Pass mark, a
    white slide read in light: at 0.3 of the frame, the middle of an edge and the corner
    within 3% of 0.913, 0.792 and 0.643 (50 mm on 36 mm, at each patch's own height, 6 px
    inside the frame; main 0.996, 0.875, 0.557). Held: the Standard's cos⁴θ times its cat's
    eye (0.787, 0.618, 0.444 against 0.790, 0.619, 0.445) and Light Classic's old vignette. The Classic camera's `pupilVignette` is 0, so
    under Physical the Vignette it showed is cos⁴θ alone.
  - 2026-12-25, #2332: this is its depth of field for the closeup's plate path; 52-9b (the shutter) and 52-9d (the   axial half of the fringe) are untouched. `linthypot` says `src/lib/lens.ts` could lower its `ALLOWED`   from 6 to 0.
  - 2026-12-25, #2467: this is its depth of field for the closeup's plate path; 52-9b (the shutter) and 52-9d (the   axial half of the fringe) are untouched. `linthypot` says `src/lib/lens.ts` could lower its `ALLOWED`   from 6 to 0.

- **52-9f** (S, open): a one-glass lens's axial colour. A toy camera's single lens is about 35 times worse
  than an achromat here (df/f = 1/V, V about 60). If a singlet camera type joins the Lens Type list, give
  it its own figures in `src/lib/lensAxial.ts`.

- **52-9g** (S, open): the lateral and the axial half carry their colour figures apart: the lateral as
  0.35 of a V of 58, the axial from the glasses. A lens spec could carry one prescription and both read it.

- **52-9h** (XS, open): `docs/guide.md` has two rows named Film Stock / Lens; the first is an older
  text left by a merge, so the row to keep is the second.
