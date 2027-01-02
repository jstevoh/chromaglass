# Five small leftovers: two missing look pictures, the TV ear's planted faults, the join check's entry

Ships: 14z-13

**14z-13.** The desk half was already fixed when this started: #2747 took the room's logo level out of
the Logo Stencil look. The other half was still red: Fractal Tunnel and Logo Stencil had no still in
the Looks grid (`npm run looksgrid`). Both are rendered by `npm run lookstills -- --only
fractal-tunnel,logo-stencil`, from the app's own looks. No logo or art was added by hand.

Under the missing pictures the same check had a second red: Edge Light's still (#2604) read 16.1
from Chemical Garden's, and it needs more than 20. Both are mostly black, and both were stale next
to what the lab draws today. Re-rendered, the closest two of 97 looks are 22.4 apart and the check
passes (2 ok, 1 owed, which is 34b-2's). The limit did not move.

**The TV ear's faults.** #2640 taught the phone's TV page to listen with the screen off and with the
room's calibration, and `npm run tvear` checks both. Neither had a planted fault in the weekly
mutation run. Eight are in `scripts/mutants.json` now (ids `tv-ear-…`), each one rule taken out of
`PhoneTvEar.tsx`.

**The join check's entry** (`npm run joinpace`) named three step rates and five minutes. It runs four
(20 was added by #2650) and takes about 14 minutes in a cloud session. The name says 20 too, the
minutes are 14 and the timeout is 22, as other 14-minute entries have. `scripts/labagreed.json`
carries the new name. No bar or input moved.

**The profiler** read the doubled step's two passes named `carry plan` as one: half one's, and the
plan put back after both halves. The second is `carry plan #3` now, as its uniforms already were.

## Found

- **34b-8** (S, open): the still pictures are drawn without the Physics Lens.
  `scripts/lookstills-entry.ts` runs the plate, gels, slit scan, video loop, video signal and film
  stock and no lens pass, so a lens look's card shows the liquid under the lens and not what the
  look shows (Fractal Tunnel has no tunnel in its card).
- **57-70g** (S, open): nothing checks the At the Drop hand at the liquid's 150 mL cap.
  `makeDropMove` (`src/engine/frame/dropMove.ts`) scales the hand by the liquid really added, so the
  cover glass does not lift for liquid the cap took away, and `npm run dropmoves` has no line for it.
- **57-70h** (S, open): a plate added while a move is held starts its own hold fresh
  (`dropMoveNew`), so it can be quiet while the plate beside it floods, until the next drop.
- **57-70i** (XS, open): `platesScratchRef.current[0]` is never filled (`frame/fold.ts` fills only
  the back plate's), so the front plate's `dropMove` always comes from `patch.layer(0)`. It reads the
  right value today; the comment in `dropMove.ts` reads as if the scratch were the usual source.
- **61b-14** (S, open, owed line in `npm run makermemory`): a friend's remix of your own file, sent
  back under your id, teaches your device their name and terms, and the next new thing you save is
  signed as them. Measured: the next sheet opened with `by` "Someone Else". The app is to learn `by`
  and `terms` only from a box you changed, or from a thing with no `made` block
  (`askItemMadeExport`, `src/lib/makerMemory.ts`). Briefed to Antigravity.

## Notes

- **57-70c** the film that picks Lava Pop's move is still owed
  (`docs/plan/needs/57-70-drop-moves-film.md`).
- **38h-16cy-6d** the tail's carry plan has its own profiler label, and the join check's entry says
  what the check now does.
- **50i** eight faults for `npm run tvear` join the mutation run.
