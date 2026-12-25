# Archive: 32. The soap film: a draining film seen in reflection (asked 2026-10-18)

The closed items of [`docs/plan/32-soap-film.md`](../32-soap-film.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
## ~~32a. The CPU reference~~ — **Shipped, #403** (`src/lib/soapFilm.ts`, `cosI` on `filmReflectance` in `src/lib/filmTable.ts`, `npm run soapfilm` wired into `checks.yml`'s `logic` part; `npm run soapfilm` 23/23, `npm run filmtable` 8/8, 600 steps on 32×64 in 0.69 s; story in `docs/plan-shipped.md` §32a)

## ~~32b. The reflected view~~ — **Shipped, #469** (`soapFilmRgb` in `src/lib/soapFilm.ts`; the colour grade is 32b-1 below)

**Shipped.** Story in `docs/plan-shipped.md` §32b (moved 2026-10-29, 19m; the heading's numbers moved 2026-10-29, 19m-2).

## ~~32c. The GPU solver~~ — **Shipped, #505** (`src/gpu/soapFilm.ts`, `src/gpu/wgsl/soapFilm.ts`; `npm run soapgpu` 29/29 on Metal)

**Shipped.** Story in `docs/plan-shipped.md` §32c (moved 2026-10-29, 19m; the heading's numbers moved 2026-10-29, 19m-2).

## ~~32f. The frame drains the film (shortcut c)~~ — **Shipped** (`drainToBorder` in `src/lib/soapFilm.ts`, the border pass in `src/gpu/wgsl/soapFilm.ts`'s `soapTransport`; `npm run soapfilm` C8, five lines; `npm run soapgpu` 32f)

**Shipped.** Story in `docs/plan-shipped.md` §32f (2026-10-30).

## ~~32g. Black spots on Vrij's clock (shortcut d)~~ — **Shipped** (`blackSpots` in `src/lib/soapFilm.ts`, the same in `soapTransport`; `npm run soapfilm` C9, four lines; `npm run soapgpu` 32g, two)

**Shipped.** Story in `docs/plan-shipped.md` §32g (2026-10-30).

## ~~32e. The phone~~ — **Shipped with 32d** (Soap Film, Drain Rate and Film Angle on the phone's remote, `RemoteControl.tsx`, as on the desk; `npm run phone` 366/366, `layout` 86/86)

*Not doing now:* a thickness that follows the dye (the film is its own medium; mixing it
with the pigment's opacity is 18k's old shortcut, and the reason for this section), Marangoni
plug flow (named above), and any recorded footage as a texture.

## ~~32d. On the plate~~ — **Shipped** (the look Soap Film, settings `soapFilm`, `soapFilmRate`, `soapFilmAngle`; `src/gpu/soapFilmPlate.ts`, `src/gpu/soapFrame.ts`, `src/gpu/wgsl/soapFilmPlate.ts`, `soapFilmOver` in `src/gpu/wgsl/plateThinFilm.ts`; `npm run soapplate` 13/13; story in `docs/plan-shipped.md` §32d)

- ~~**32d-6**~~ **shipped** (#928): The film's colours took too much light from the plate. `SOAP_GAIN` is 1 and `soapFilmOver` lays Airy's R over the plate in linear light with T = 1 − R: the 0–1.5 µm wedge lets through at least 92.9% (mean 95.9%, correlated 0.94 with Airy), an 8 nm black film 99.87% (`npm run soapplate`, 23/23; main's shader fails both lines in the same harness). The harness draws its sections 2 and 7 on a clean plate, since dye laid in sRGB under a 4% film had been what it measured. No Lace control for more than Airy was added.
  Was:
  `SOAP_GAIN` is 4 (`plateThinFilm.ts:172`), and `:204-217` take up to 60% of the light where
  Airy's reflectance of a soap film is at most 7.8%; R is applied unscaled and not in linear
  light. Use Airy's R in linear light, with any extra as an optional Lace control. Check: a
  0–1.5 µm wedge transmits at least 92%, and black film over 99%. (38v, from RS-29.)

## ~~32f. The frame drains the film (shortcut c)~~ — **Shipped** (`drainToBorder` in `src/lib/soapFilm.ts`, the border pass in `src/gpu/wgsl/soapFilm.ts`'s `soapTransport`; `npm run soapfilm` C8, five lines; `npm run soapgpu` 32f)

- **32f-2. The bottom border is a fixed radius.** — **Shipped** 2026-12-21, #1862 (`docs/plan/log/2026-12/21-53-20a-soapdrain.md`). Real drainage fills the bottom border (r0 grows
  with the liquid the borders take). `f.drained` is that liquid; r0 from it is the next step.
  - 2026-12-21, #1845: its known answer is `npm run soapdrain`'s `border` line: a `borderRadius` on the film   that starts at the `border` option, never shrinks, holds what drained as   (2 − π/2)(r² − r0²) × the width within 10% at 200, 400 and 600 s, and pulls as σ/r, so a 3 mm   border drains 0.2 to 0.9 of what a 1 mm one does.

## ~~32c. The GPU solver~~ — **Shipped, #505** (`src/gpu/soapFilm.ts`, `src/gpu/wgsl/soapFilm.ts`; `npm run soapgpu` 29/29 on Metal)

- **32c-2. `soapgpu -- --selftest` opens Chromium before checking `selftest`.** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-32c-2.md`). `scripts/soapgpu.mjs`
  calls `openLab` and `navigator.gpu.requestAdapter()` unconditionally, and `checks.yml` installs
  Chromium only on `Measure`'s `browser` and `lab` shards (`logic` has no Chromium), so
  `npm run soapgpu -- --selftest` sits in `Measure`'s `lab` shard beside `sloshgpu` until
  `soapgpu.mjs` steps the `--selftest` control in Node without a browser.
  - 2026-12-22, #1937: `npm run soapgpu -- --selftest` is still listed under `shard: "lab2"` in `scripts/checks.json` (lines 2681–2693). Moving it to `logic` (no Chromium) is left for Claude Code since CI/manifest moves are not changed here.
  - 2026-12-22, #1937: The non-selftest Metal path (`npm run soapgpu`) was started to verify the shared `stepFilm` / `timeStep` browser entry, but waited over 15 minutes on `owner-mac`'s deploy shard queue (`maclock: waiting for a deploy shard on owner-mac`) and was stopped per the queue wait cap. Syntax (`node --check`) and `esbuild` bundling of the generated browser entry passed; CI's `plate` shard will run `npm run soapgpu` on Metal after merge (or on a follow-up run once the Mac queue clears).

## ~~32g. Black spots on Vrij's clock (shortcut d)~~ — **Shipped** (`blackSpots` in `src/lib/soapFilm.ts`, the same in `soapTransport`; `npm run soapfilm` C9, four lines; `npm run soapgpu` 32g, two)

- **32g-2b. The black film's thickness is a constant, and its age is on the grid** — **Shipped** 2026-12-21, #1937 (`docs/plan/log/2026-12/21-32g-2b-blackfilm.md`). (S–M;
  Medium). `soapFilm.ts:394-399`, `:419-422` and `:449`, and `wgsl/soapFilm.ts:393, 415`, set
  the black film's thickness and keep its age in place. A common black film settles at 4–8 nm
  where the disjoining pressure balances drainage. Take the thickness from that balance and
  advect the age with the film; buoyancy stays. Check: the black film's thickness holds within
  1 nm over 60 s while it moves. (38v, from RS-12.)
  - 2026-12-21, #1862: observed while diagnosing `soapdrain` — in `src/lib/soapFilm.ts` (`stepSoapFilm`   advection), blocking inflow into a ruptured cell (`if (ruptured[cR] && vel > 0) fx = 0`) does   not block outflow from a ruptured cell, so a cell that has already turned black at `8 nm` can   still leak down toward `0 nm` through advection (first seen at `15.5 s` in main's drain at   `(17, 0)`, `h = 7.867, rup = 1`). Left untouched for 32g-2b's PR.
  - 2026-12-21, #1845: its known answer is `npm run soapdrain`'s `black` line: no cell under 4 nm, a laid   spot's black film 4 to 10 nm and within 1 nm from 30 to 60 s, its centre and its lowest black   row both risen 5 mm or more, its area half to twice what was laid. Brief held until 53-20a   merges (same file).
  - 2026-12-21, #1937: the three check lines that pinned fixed grid cells now follow the black film,   the owner's choice (2026-12-22): `soapfilm` C6 and `soapgpu` C6 ask that no rupture mark is   ever lost and no marked cell is over 30 nm, and the hole's black is held to the reference's   count within 15% (it no longer has to grow, which only the old one-sided leak made it do).   Measured: soapfilm 32/33 -> 33/33 (183 marks at 120 s, 0 lost, 0 over 30 nm; 2 fixed cells   thicken again as black rises out of them), soapgpu 29/32 -> 32/32 (hole 45 -> 45 marks, 18251   fixed-cell reads thick again as it rises, black 45 against the reference's 45). The needs   file is done and removed. Landed as a Claude re-carry of the Antigravity PR. On main the   shared `stepFilm` also runs the Node `--selftest` control, so the CPU control gained an   optional `marks()` in its contract (scripts/soapgpu-cpu.ts) and the control reads the same   C6 lines: `soapgpu -- --selftest` 32/32.
  - 2026-12-21, #1937: observed while diagnosing `soapdrain` — in `src/lib/soapFilm.ts` (`stepSoapFilm`   advection), blocking inflow into a ruptured cell (`if (ruptured[cR] && vel > 0) fx = 0`) does   not block outflow from a ruptured cell, so a cell that has already turned black at `8 nm` can   still leak down toward `0 nm` through advection (first seen at `15.5 s` in main's drain at   `(17, 0)`, `h = 7.867, rup = 1`). Left untouched for 32g-2b's PR.
  - 2026-12-21, #1937: its known answer is `npm run soapdrain`'s `black` line: no cell under 4 nm, a laid   spot's black film 4 to 10 nm and within 1 nm from 30 to 60 s, its centre and its lowest black   row both risen 5 mm or more, its area half to twice what was laid. Brief held until 53-20a   merges (same file).

## ~~32c. The GPU solver~~ — **Shipped, #505** (`src/gpu/soapFilm.ts`, `src/gpu/wgsl/soapFilm.ts`; `npm run soapgpu` 29/29 on Metal)

- **32c-2a** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-32c-2a.md`). (S, open): `scripts/ports.mjs:138` runs its `--list` / `--selftest` CLI branch whenever `process.argv` includes the flag, without checking that `ports.mjs` is the entry script (`import.meta.url`). Because `scripts/lab.mjs` imports `./chromium.mjs` which re-exports from `./ports.mjs`, any script that statically imports `lab.mjs`, `chromium.mjs`, or `ports.mjs` and is invoked with `--selftest` is hijacked and exits 0 after printing `ports.mjs`'s output. Observed on `origin/main` (`1548316b3`): `npm run soapgpu -- --selftest` (fixed by lazy import in 32c-2) and `npm run boilgpu -- --selftest` (still hijacked; prints `all passed` from `ports.mjs` instead of running `boilgpu.mjs`'s control).
  - 2026-12-23, #2006: `scripts/soapgpu.mjs:209` and `scripts/harnessreap.mjs:133` note the old `ports.mjs` hijack as the reason for a lazy import and subprocess `--list` call; both continue to work unchanged.
  - 2026-12-23, #2006: Now that `npm run boilgpu -- --selftest` actually runs `boilgpu.mjs`'s control in `lab13`, its real runtime (~80 s in a cloud session) applies there instead of `ports.mjs`'s fast exit.
