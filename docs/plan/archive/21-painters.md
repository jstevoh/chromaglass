# Archive: 21. Looks after painters

The closed items of [`docs/plan/21-painters.md`](../21-painters.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- ~~**21b. The line is drawn round the front plate only.**~~ **Shipped** (`src/gpu/wgsl/plateBenDay.ts`, `npm run benday` line 8: both plates' pools ringed on 180 of 180 rays; story in `docs/plan-shipped.md` §21).
- ~~**21a. Judge it on the Mac**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) (docs/judging.md §27): the dots' size on a wall, the
  line's weight, and whether it holds up moving at 60 fps. The lab shows still frames.
- ~~**21e. Judge Roy a minute in**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) (docs/judging.md §38). The opening is measured; what
  the pours, drops and the music make of it over a minute is not (no app frames in a
  cloud session). Dye Budget went from 0.9 to 0.45 on the reasoning that a fuller plate
  runs the inks over each other into black; if it reads too empty or still muddies, the
  budget and Roy's injection styles are the two knobs.
  The opening's dot fields are tuned to the print's tint band, which any change to
  the dye's opacity before the print moves: #267 (the grain after the curve) took
  the band down by a quarter and the deploy read 47 dots; the fields were re-laid
  at 0.75 (272). A change there re-runs `npm run royopen` and re-sweeps TINT.
- ~~**21f. Violet is laid flat**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) (QA-16, #293). A comic's violet is solid magenta
  with a second screen of cyan dots over it; the print lays it as the flat colour
  that reads from a step back (`BENDAY_VIOLET`), since Roy has one screen. Green
  is a true overprint and needs nothing. Lay the cyan as dots over the magenta if
  violet reads too smooth beside the dotted washes.
  Found with it: the seam line is drawn wherever two inks meet, and there are five
  now, so a player's pool shading from yellow to teal gets two pen lines inside it
  (yellow, green, blue) where it had one. A comic outlines each colour area, so
  this is inferred to be right; judge it on the Mac (judging.md §38).
