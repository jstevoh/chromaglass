# 55-2: an on-air light in the status strip, and a strip that fits at 1280

Ships: 55-2

The Laws of UX pass (2026-12-23) found the desk's status strip cut every state at
1280 x 800 ("LIVE Lav…", "ARMED N…"): each slot had a fixed share of the row, the
mono category word took a third of it, and "Stage mode" took 95 px. Measured on main
7047bbc with `scripts/stripfit.mjs`: at 1440 only Wall was cut; at 1280 (550 px) and
1024 (393 px) all five; the phone (374 px) none.

Now the labels put the state first ("Paused · Song", "Quiet · Mic", "Live · Projector",
`slotState` in `stageMode.ts`), and the strip is a size container that gives way in
steps: the detail after " · " goes under 700 px, the category words under 520 (kept for
the screen reader), the whole label stays in each slot's title. After: nothing cut at
1440, 1280, 1024 or on the phone at 360 and 390.

55-2 itself: while the Live Show streams, the strip (desk and phone) leads with an
On air slot in the header pill's two tones (`destinationInTrouble` and `formatDuration`
exported from `OnAirPill.tsx` so the rule and the clock are the same). The first run of
the new liveshow lines failed: six slots at 1280 cut Live, Armed, Ear and Wall again and
squeezed Lost to 9 px, and at 1024 they wanted about 60 px more than the row had. So on
air the words and the slot's clock go under 640 px, under 520 the slot is its box and dot
alone, and Lost with nothing lost reads "0 lost". A review of the measure made it ask
each text run's own rectangles and every row's scroll, which found "0 lost" 7 px past its
slot at 1024 on air; the gaps and dividers close from 8 to 6 px under 520 px of strip.
New lines: a destination retrying turns both the pill and the slot to trouble, and two
controls (category words kept on screen at 1024; Lost squeezed to 9 px at 1280).
`npm run liveshow` 51/51, `node scripts/stagemode.mjs` 31/31.

## Found
- **55-2b**: the on-air slot at 1024 is a red box and dot without words; the owner's eyes on
  a real show whether that reads as on air from the plate (docs/plan/needs/55-2b-onair-eyes.md).

## Notes
- **54i-11**: stagemode line 2c measures fit; the measure (`scripts/stripfit.mjs`) asks
  every element with its own text, so a box squeezed to 0 px reads as cut, not as absent.
