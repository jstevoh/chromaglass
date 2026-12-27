# Archive: 52. Light and lens as a photograph sees them (continued)

The closed items of [`docs/plan/52-photoreal-light-3.md`](../52-photoreal-light-3.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **52-13g. Foam cells as clipped spheres.** — **Shipped** 2026-12-25, #2330 (`docs/plan/log/2026-12/25-52-13g-2-foam-walls-mac.md`). Bubbles pressed together are not spheres: each
  cell is its sphere cut by the planes it shares with its neighbours, with a film on each
  plane and a Plateau border of liquid where three meet (the double lines of the owner's
  foam film). The intersection function takes the neighbours' planes; "Rebuild the foam
  from real optics" has the borders' shape for the plate shader.
  - 2026-12-25, #2330: both halves shipped. The walls are still flat radical planes (`52-13g-3`) with a fixed film thickness (`52-13g-4`).
  - 2026-12-25, #2332: page half shipped in this PR; `52-13g` remains open for `52-13g-2` (Mac tracer reader `RayFields.swift`, `trace.msl`, and `npm run raytrace` line; `docs/plan/needs/52-13g-foam-cells-mac.md`).
  - 2026-12-25, #2332: its page half's known answer is `npm run raycontract`'s lines 10 to 13b (`cells`,   `borders`); the encoder is handed nothing new, the planes follow from the spheres it already   writes, but they are written into the body (lines 12b and 13b), not derived by the reader. Any change to the body's layout is read by `RayFields.swift` (52-13g-2), so the page   half lands as a tail the Mac's reader can skip, as 52-13n's oil does.

- **52-13g-5** — **Shipped** 2026-12-25, #2355 (`docs/plan/log/2026-12/25-52-13o-foam-threads-specks.md`). The Plateau borders are read and counted and not drawn: there is no liquid yet where three walls meet. Being built next, on this branch's buffer layout.

- **52-13g-2** — **Shipped** 2026-12-25, #2330 (`docs/plan/log/2026-12/25-52-13g-2-foam-walls-mac.md`). (M, open, V3, Mac): the tracer's half. `RayFields.swift` reads each sphere's planes
  and the borders, `trace.msl` stops a sphere at its planes and draws the film on each, and
  `npm run raytrace` gets a line that the lens of space two pressed bubbles share is drawn once.
  Needs file `docs/plan/needs/52-13g-foam-cells-mac.md`.
  - 2026-12-25, #2332: still owed on the MacBook Pro (`CGP1` tail magic `0x31504743`, 12-byte header `[magic, planeCount, borderCount]`, 24-byte plane records `[u32 sphere, f32 nx, ny, nz, off, film]`, 40-byte border records `[u32 i, j, k, f32 x, y, z, dx, dy, dz, r]`).

- **52-13h. One traversal for the strata that agree.** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-ray-denoiser.md`). Each stratum's path is traced whole
  even where all of them go the same way, which is most pixels: follow one ray and split
  only where the indices part them. The trace is half of `low`'s frame on the M4.
  - 2026-12-25, #2332: a hit on the second of two faces in one place still costs the ray one of its bounces.
  - 2026-12-25, #2332: (one traversal for the strata that agree), **52-13i** (the denoiser softens what the   rays drew) and **52-13p** (the denoiser judged on a moving plate): not taken. Each is the Metal   tracer's own code or MetalFX, built and measured only by `npm run raytrace` on a Mac; nothing   of them runs in a cloud session and no PR job compiles Swift. They want a Mac lane thread.

- **52-13n. Oil on water as two surfaces in the rays** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-52-13n-oil-two-surfaces.md`). (found by 52-13d): when SurfaceHeight
  is live its h is sent as the one liquid surface over air. The tracer holds two layers
  (upper first, each with its media); the oil's layer over the water's, each with its own
  Cauchy index, is what the physics is and what the plate's Physical surface (52-4) draws.
  *Check (2026-12-13, 50r-2b): `npm run raycontract`, `--owed=oil`.* Found writing it: the
  live fields send SurfaceHeight (the oil's layer, metres thick, as plateSurface.ts reads
  it) as the liquid's top, so a 0.4 mm drop is drawn as liquid 0.4 mm deep in the drop and
  0 m deep round it. Pass mark, in node: `encodeRayFields` takes `oil` (thickness, a square
  grid) and `decodeRayFields` returns two layers, the top as handed (air over oil) and the
  underside the thickness under it (oil over water), each index Cauchy's at 450, 589 and
  650 nm to 1e-3 (water 1.324 + 3046/λ², oil 1.47 at 589 nm with 4900), the dye in the
  water; and `raysFrame` on a stand-in solver whose SurfaceHeight is the drop sends a level
  top at the dish's depth and the drop's underside under it.
  - 2026-12-25, #2332: its needs file is answered by this PR and deleted. 52-13n-4 to 52-13n-7 stay open.

- **52-13n-2. The app reads the oil's tail** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-52-13n-2-oil-tail-reader.md`). (the Mac half of 52-13n; needs file above):
  RayFields.swift reads `CGO1` after the finish's tail, builds media air, oil (A and B from the
  tail), water and layers top (0 over 1) and underside (1 over 2) as `decodeRayFields` does;
  `cgray-probe live` prints `layers` and `media`; `npm run raytrace` line 7 then counts. No PR
  job compiles Swift, so this was not written blind from the cloud.

- **52-13n-3. Zero-thick oil is no oil.** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-52-13n-2-oil-tail-reader.md`). Round the drop the two surfaces are in the same place.
  A tracer that crosses both there loses light twice (air to oil about 3.6%, oil to water about
  0.3%) where one air to water face loses 2%, and two coincident surfaces can catch a ray between
  them. The tracer has to treat a cell with no thickness as one face of air over water. Wants a
  line in `npm run raytrace`: a body with an all-zero oil grid draws the picture of a body with
  none.

- **52-13o. Specks and foam walls in the rays** — **Shipped** 2026-12-25, #2355 (`docs/plan/log/2026-12/25-52-13o-foam-threads-specks.md`). (asked by the owner with 52-13d, "add all
  the follow up items"): beyond 52-13j's satellites as small spheres, the foam's thin walls
  (Foam Optics' 47b-16, the azure walls the owner chose 2026-11-29) are planes of soap film
  between cells with Plateau borders where three meet; that is 52-13g's clipped spheres,
  and it is the half of the owner's foam film the rays cannot draw yet. Take 52-13j first
  (the specks, cheapest win for reelreader's numbers), then 52-13g with the walls as films.
  *Briefed (2026-12-15, PLAN 50r-4):* its first step, 52-13j's specks (**shipped (this PR)**), has had its red check
  since 50r-2b and never went to Antigravity: `npm run raycontract -- --owed=specks` is node only
  (the page's encoder and `raysFrame`, read back from the bytes), and a speck is one more sphere
  in the list `RayFields.swift` already reads, so the build is the page's alone. Hand brief 2750
  (52-13j-specks). Owed after it lands: a Claude run of `npm run raytrace` line 7 on the Mac with a
  body that carries specks. The walls (52-13g's clipped spheres, films between cells) are the
  tracer's, in Metal: no check a cloud agent can turn green, so not briefed.
  - 2026-12-25, #2355: a thread's radius is the page's fixed one, not the liquid's own amount; that is still 52-13g-4. Its sides are   straight along its length, as 52-13g-3's walls are flat.
- **52-10b-stock** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-52-10b-stock.md`). (S, shipped): the film-stock half of 52-10b. Mono prints Kodak TRI-X Reversal 7266
  (data sheet H-1-7266) from the light of the scene, and `npm run stockcurve` runs with nothing owed.
- **52-13o-3** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-52-13o-3-four-bubbles-thread.md`). Where four bubbles crowd one another, a thread between three of them can run inside the fourth. The page
  should leave such a thread out, or cut it where the fourth bubble begins (four threads meet there in a real foam).
  - 2026-12-26, #2467: check owed in `scripts/raycontractCells.mjs` for four crowding bubbles (omitting threads wholly inside a fourth bubble and placing surviving threads' points outside other bubbles' Laguerre cells).
