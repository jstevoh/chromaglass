# 59-40: Bass Drop on two plates

Ships: 59-40

Bass Drop already set `layerCount: 2`, yet no cord targeted `layer: 1` and the back plate was never seeded, so the second plate stayed empty and never answered a kick or swept independently. After round four the owner asked for "another plate" (`docs/amazing.md`), as Soap Film got in 59-22 (`src/presetsSoap.ts`).

What changed:
- `src/presets.ts`: Bass Drop now sets `backgroundLoop: 0.3`, `layerScaleVariety: 1`, `cometAngle: 20` and `lfo1Bars: 4`, matching Soap Film's backdrop pace, scale separation and four-bar sweep cycle. `blendMode` stays `'lighter'` (not Soap Film's `'filter'`), because Bass Drop sits on a dark ground with black space between its three wells: `filter` multiplies `outColor * fluid1.rgb`, hiding back-plate dye in the dark gaps, while `lighter` (`max`) keeps the ground black and lets the back plate show through.
- `src/presetsBass.ts` (called from `src/presetsLay.ts` right after `finishSoapFilm`): adds two `layer: 1` cords — a kick-gated `areaPour` wandering the whole back plate (`depth: 0.6`, `threshold: 0.3`, `attack: 0.02`, `release: 0.3`, `wander: 1`, `size: 1`, `volume: 3`, `masters: ['audioImpact']`, `role: 'dose'`) and an `lfo1` sweep on `cometSpeed` (`depth: 0.3`, `layer: 1`). `kickBloom` is omitted from `masters` (using `role: 'dose'` rather than `'bloom'`) because Bass Drop sets `kickBloom: 0.06` to hold its front verse quiet for the 2.5× chorus swell (`PLAN 28i-2`): with `kickBloom` in `masters` the back plate poured only 2.05 dye units per kick (0.0044 per-cell mean density after 6 kicks before stepping, ~1/9 of Soap Film's 0.0386); at `volume: 3` under `audioImpact` alone (0.95 against Soap Film's 0.5) it pours 17.1 per kick (0.0367 before stepping, 0.0164 after the step in `npm run bassdrop2`).
- `scripts/bassdrop2.mjs` and `package.json` `"bassdrop2"`: new pure-Node harness running the app's own `routeHandCords`, `AreaHands.forLayer`, `PatchBay`, `setMasters`, `cordReading`, `areaSink` and `FluidSimulation` across 6 kicks at 120 bpm, showing the fault on `main` (`4/7 checks passed`, back plate 0 drops / 0.0000 mean / 0.000 `cometSpeed`) and passing on the branch (`7/7 checks passed`, back plate 6 drops / 0.0164 mean / 0.480 `cometSpeed` with front `cometSpeed` 0.000, `dt` ratio 0.790, Sound Drive 0 silent, one-plate run identical).

## Found
- **59-40** (S, shipped here): Bass Drop runs front and back plates; both answer a kick, `lfo1` sweeps only the back plate, and one-plate behaviour is unchanged.

## Notes
- **59-40** `scripts/phonePatches.mjs:37` pins Bass Drop at 16 cords; adding the two `layer: 1` cords brings Bass Drop to 18. Left unchanged per the repo's check rule (`check move owed` recorded in the PR).
- **59-40** `npm run rig`'s browser portion waited on the Mac deploy hold (run `51714868762`, `open` shard), and `npm run phone` was not run against the same hold; `docs/osc.md` preset check and the Node suites all passed.
- **59-40** Not filmed; visual verification of Bass Drop's two-plate blend (`lighter`) on a real GPU remains for the next viewing.
