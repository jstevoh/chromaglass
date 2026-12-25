# Classic's opening asks for 51 pipelines, inside the bar of 52

Ships: 53-12d-4, 53-12d-4a, 53-12d-4b, 53-12d-4c

`node scripts/openingtime.mjs --bar --runs 1`, software WebGPU, main `342257a` and this branch the
same hour: **76 → 51** pipelines asked of WebGPU before Classic's first step (the ledger's opening list
71 → 51). The owner's bar is 52, and the check's run line no longer carries `--owed=count`.

What stopped being waited for:

- **Parts that start when their kernels are built**, behind the show, by the mechanism the levelling and
  the slump took this morning (`PipelineCache.startsBuilt`): Film Hold with the oil's own pull at its
  faces (`FILM_BUILDS`, `CAP_BUILDS`), the poured oil's kernel, the lamp's heat carried with the liquid,
  the colour's diffusion, the carry's clamp, the field read back for the CPU, and the copy kept against a
  lost device. `src/gpu/fluid/behind.ts` holds the lists and says for each what the plate is without it
  for a second, and what was left in the opening on purpose.
- **Kernels no look of that kind asks for**: the thin solve's better first guess, unless there are walls
  in the gap, and the bubbles' splat, unless the look opens with bubbles (`src/gpu/opening.ts`).
- **The check's own two.** It counted up to the 50 ms poll that saw the first step, so the first
  builds of the list behind the show were in the 76. It now keeps each ask with the step it came at and
  whether it held the frame: one that holds a frame always counts up to that poll, one asked for in the
  background counts if no step had begun. Counted this way main reads 74, so like for like it is 74 → 51.

The new counting was tried on faults. Six kernels the first step needs, taken off the opening's list: the
list falls to 45 and the count stays 51, "6 of them holding a frame". Main under it: 74, red. An opening
cut by its time cap before all of its list compiled is red on a control of its own, as is a counter that
sees fewer asks than there were compiles.

The film goes first behind the show with the oil's pull (`holdsFirst`), because drops that run together
before their film can hold them do not come apart again. Poured oil is held until its kernel is in and
then poured, so none is lost.

What a late pull does to the oil, on Classic's own dish at 192² (oil cells differing by more than half,
of about 7,100; the same run twice differs in none):

| Steps | pull starts 60 steps late | no pull at all |
| --- | --- | --- |
| 60 | 1035 | 1043 |
| 120 | 895 | 1887 |
| 180 | 874 | 2707 |

So a late start leaves the oil's edge behind by what it missed and the difference then shrinks; it does
not grow. Sixty steps is a second of show. How long the wait is on Metal is not measured.

A plate whose pipelines are all built, as every lab's is, moves as it did: Classic's and Splodascope's
liquids over 70 steps at 128² with the oil's pull, Film Hold, warm dye spreading, milk and a pour, on
main and here, give the same dye, velocity, oil colour and mix to the last bit.

On software WebGPU the first step did not come sooner: 31.3 s here and on main, both at the opening's own
cap of 30 s. One render pipeline (the lean display) compiles for 17.5 to 20 s of it there. The seconds
this saves are a Mac's to read.

## Found
- **53-12d-4e** (S, open): in a cloud session the opening now always reaches `PREPARE_TIMEOUT_MS` on
  main (71 of 71 compiled, then 9.25 s of first uses cut at 30 s). The count does not depend on it, and
  the check fails an opening cut in the middle of its compiles, but the first step's seconds there say
  the cap and nothing else.
- **53-12d-4f** (S, open): one pipeline of room is left under the bar. The fusions 53-12d-4d names
  (`surfaceAdvect` with `surfaceAdvectOn`, `bodyAdvectSplitSub` with `bodyAdvectSplitOnSub`,
  `carryCourant` with `carryPlan`) are the next ones to take when something needs it.

## Notes
- **53-12d-4d**: its film part is here and its `hsLift` part shipped in #2227. The fusions are left, as
  53-12d-4f.
- **50e-5**: not started here. Whether warming every launch look's display after an update is worth it is
  the question `50e-5-warm-opening-air.md` in #2209 asks the owner's Air, and that pull request holds
  the display code it would touch. It waits for that reading.
- **53-12d-4**: the Mac reading in `docs/plan/needs/53-12d-4-opening-mac.md` now covers these parts too,
  with a film of an oil look's first two seconds.
- The phone runs the same engine and the same opening, so it has this with no code of its own.
- Checks a cloud session finished: `capbound` (8 ok), `carryheld` (163 ok), the bar. `filmhold`, `rimhold`,
  `capwave`, `pinch`, `droplaw` and `thingap` were each stopped at nine minutes there with no line printed;
  they run on a Mac in the sweep.
