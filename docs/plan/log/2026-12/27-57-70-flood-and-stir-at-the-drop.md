# 57-70a, 57-70b: Flood and Stir, the first two things a look can do at the drop

Ships: 57-70a, 57-70b

The owner asked for Lava Pop's liquid to move faster at the drop, and then for every look to have its own thing to
do there (57-71). This is the part under both: `src/lib/dropMoves.ts`, with the table the picker will read, the
tracker that turns the song's shape into one level, and the first two rows, each measured on Lava Pop's liquid in
the real solver by a new check, `npm run dropmoves`. Nothing in the app calls it yet. The settings, the frame's
call, the picker on the desk and the phone and Lava Pop's preset are 57-70 below, briefed to Antigravity, and the
check holds four lines owed for them (`--owed=wiring`).

Neither row touches the solver's clock (38u-6 took the music off it: a larger step speeds the film of the liquid,
not the liquid). Each changes a real quantity and is held from the drop until the song breaks down or goes quiet,
or for eight bars in a song that never does.

**Flood** runs 13 mL more liquid in at the rim, which lifts the cover glass from 2.00 mm to the 2.41 its own weight
holds, and takes it off again after. Between two plates the speed for a push goes as the gap squared. Held, the
pool runs 1.37 times faster than the same plate left alone (1.24 in the bar it arrives over); a faint drop
(strength 0.4) gives 1.14; the amount dial at 2 gives 1.81 at a gap of 2.83 mm. The bar after it lets go the pool
is at 0.99. A step's Courant number is 1.55 times the untouched plate's in its dearest bar, 2.46 at amount 2. The
picture's centre stays within 0.41% of the plate's width. Its radius draws in by 8.5% as the liquid arrives, at
4.8% a second at the fastest, and is back at 1.002 after: liquid that enters at the rim pushes what is there
inward. The dye is left 0.957 as crisp. On the cover glass's own model no air comes in, nothing runs off the dish,
and eight drops in a row leave the pool at 2.000 mm; the same flood pressed out by a hand loses 7.7 mL.

**Stir** raises the stir dial by 0.14. Held, the pool runs 1.84 times faster (1.99 in the drop's own bar), 1.23 on
the faint drop, 3.18 at amount 2. The bar after, 1.00. A step costs 1.92 times, 3.29 at amount 2. The centre stays
within 0.43%, the radius within 0.6%, the dye is left 0.993 as crisp, and a solid rotation explains 2.8% of the
motion it adds, so it is not the pool turning as one piece.

What was tried and did not hold:

- Stir as a throw, one stroke of 0.25 gone in a bar, read 1.13 times over its bar and 1.25 at its peak. The 2.25
  told to other threads earlier was the dial held for two seconds. A liquid this thick has hardly started moving
  before a stroke that short is over, so Stir became a hold.
- Stir held at 0.25 read 2.85 times faster at 2.97 times the cost, over the menu's "no more than twice". 0.14 is
  the stir that stays inside it; the amount dial goes past it knowingly, as Flood's does.
- The made plate was first held at one lean. Its dye drifts downhill for as long as it is held, a faster pool
  drifts faster, and line 5 read Flood's speed as the picture moving 2.1% of the width. The plate is now rocked to
  and fro once every two bars, as the app rocks Lava Pop, and goes nowhere on the whole.
- The first runs read the plate twice a bar while the arithmetic said four times, so the radius's fastest change
  was printed at twice its size (9.4% a second for what was 4.7). Fixed before any bar was set from it.
- Lifting the glass with no liquid added gains 6% and then lets air in. Pressing liquid out spills 3.8 to 28 mL.
  Putting the 13 mL in over half a second crossed the plate 17 times faster than the pool moves and took three
  substeps a step, hence `FLOOD_ML_S`, 6.5 mL a second both ways.

## Found
- **57-70** (M, open, Antigravity): **the wiring of At the Drop.** Settings `dropMove` (default `'none'`) and
  `dropAmount` (0 to 2, default 1), MIDI-learnable and in `docs/guide.md`; the frame calls `dropMoveStep` every
  frame and adds `out.liquidMl`, `out.turbulenceScale` (after the cords, clamped to the dial) and `out.hand` (to the
  hand on the cover glass) to its own; an "At the Drop" picker reading `DROP_MOVES` and its amount dial beside Rock
  Style on the desk and the phone (`PhoneRockStyle.tsx` is the model; `npm run phone`, `npm run desk`,
  `npm run panelkinds`); Lava Pop's preset names `stir` at amount 1 until the film (57-70c) says otherwise: it is
  the plainer of the two and moves nothing of the picture as a whole, where Flood draws it in 8.5%. The four owed
  lines read the code with its comments taken out: a call `dropMoveStep(` outside `src/lib`, and both words
  `dropMove` and `dropAmount` in a desk file and in a phone file. Its PR takes `wiring` out of `--owed` in
  `scripts/checks.json` and edits no line or bar of `scripts/dropmoves.mjs`.
- **57-70a** (S, done here): **Flood**, the row and its lines.
- **57-70b** (S, done here): **Stir**, the row and its lines.
- **57-70c** (S, open, the owner's eyes): **which move Lava Pop names, and at what amount.** Film None, Flood and
  Stir at amounts 1 and 2 on the MacBook Pro once 57-70 is in (docs/plan/needs/57-70-drop-moves-film.md). Flood at
  1.37 times may be too little to see; Stir at amount 2 costs 3.3 times a step.
- **57-70d** (M, open): **a real stirring stroke.** Stir raises the solver's curl of noise at many sizes, a
  stand-in for a rod drawn through the liquid. A rod's wake (a moving body the liquid goes round) would replace it,
  and could then be a throw again: one stroke that the liquid carries on from.
- **57-70e** (S, open): **what a drop move costs on a real plate with music.** The made plate asks one substep a
  step, so the check reads the Courant number. Lava Pop at 512 with music asks about 21 (52-13a-8); whether Flood
  and Stir raise that, or sit under the oil's own fast faces (2w-d-3h), is unread. The film prints steps a second.
  A move that speeds the liquid raises the whole plate's substeps with it; substeps by tile (the headroom work's
  next step) would make a faster move cheap where the dish is calm.
- **57-70f** (S, open): **Flood draws the picture in by 8.5% over a bar.** It is real (the liquid enters at the
  rim), it is slow, and it is still the whole picture changing size in time with the song. If the film shows it as
  that, feed the liquid in from below across the dish instead of at the rim.

## Notes
- **57-71**: the row is called Flood, not Surge: `surge` is already a Motion setting. Lines 9 (the picture's
  radius) and 10 (liquid arrives no faster than 6.5 mL a second) are added to
  docs/plan/needs/57-71-drop-move-checks.md, with two things later rows should keep: rock the made plate, and read
  a hold's line 2 with the move held.
