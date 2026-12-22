# Archive: 25. Areas of interest: several places on one plate

The closed items of [`docs/plan/25-areas.md`](../25-areas.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**25h-2. The gate on every cord, and the rest of 30a.**~~ Shipped with 30a (`PatchBay.fold` holds a `CordGate` per whole-plate cord keyed by what the cord is and clocked from `fold`'s `now`, while area cords keep `CordGate` in `AreaHands`; `npm run soundcords`).
- ~~**25i-6. Three looks fixed after filming on the Mac**~~ (shipped: Poster's kicks pour on a
  full plate, Red Cabbage's pH is solved from what was poured and its dish set square,
  Chemical Clock's gel no longer switched off by the song; `npm run areacords`). Story in
  `docs/plan-shipped.md` §25.
- ~~**25i-10. The loop's own hands still poured dye on a reagent**~~ (shipped: Chemical
  Clock's kicks threw droplets of a pool's dye on the gel, which kept them as clusters at its
  places; `npm run kickbloom`). Story in `docs/plan-shipped.md` §25. Open, found building it:
- **25h-3. Area cords on the back plate.** — **Shipped** 2026-12-19, #1824 (`docs/plan/log/2026-12/19-25h-3-backcords.md`). They work on the plate the music plays, in its
  areas; a back plate with its own look has that look's areas (25d) but the front look's
  cords do not reach them, and the panel greys Plate for an area cord. With 25d.
  - 2026-12-19, #1824: `scripts/backplate.mjs` `music` and `musicStyles` regexes updated   to match per-plate `harmonyOf(li)` (`stepMusic.ts`) and `layerOf(af)`   (`palette.ts`); both regexes fail on `origin/main` as control. Remaining   check line owed and Mac lab run are in   `docs/plan/needs/25h-3-backcords-check.md`.
- **25h-5. A look saved under its own name has no areas** — **Shipped** 2026-12-19, #1824 (`docs/plan/log/2026-12/19-25h-5-savedareas.md`)., so its area cords do nothing:
  areas are keyed by built-in id, as the dye's seed is (plateAreas.ts). A saved look
  should carry its areas with it, or name the built-in it came from.
  - 2026-12-19, #1824: check line owed in `scripts/areacords.mjs` (`docs/plan/needs/25h-5-savedareas.md`); `npm run areacords` lab half waited >15 min on the owner's Mac deploy `50429521037` on `main` and is left for CI/Mac follow-up.
