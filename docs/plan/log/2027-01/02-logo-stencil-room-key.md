# Two of main's reds: the Clear check's crash that held every pull request, and Logo Stencil naming the room's logo level

Ships: none

`npm run desk` (check "The desk", shard `sound` of `Main checks`) has been red on main since the
Logo Stencil look arrived (#2716): `FAIL no built-in look says anything about the room —
logo-stencil.markMix`, 66 of 67 lines passed. The look's settings carried `markMix: 0`.

`markMix` is the level of the room's own logo, the watermark low on the frame, and it is one of
the room's settings (`RIG_KEYS`, `src/lib/lookFade.ts`): the microphone's calibration, the
dimmer, the logo, the film, the grid. A look change goes through `targetLook`, which lays a look
over the room without those keys, so the `markMix: 0` was never applied when a performer picked
the look. What it was written for is plain from where it sits: the card of this look is cut to the
loaded logo, and the author wanted the watermark off while the stencil shows the same logo. It did
not do that. Had the desk honoured it, it would have done worse: a look that sets a room key
carries it into every look after it, so the logo would have stayed hidden for the rest of the set
with nothing on the desk to say why. That is the thing the check's line holds.

What changed: the key is gone from `LOGO_STENCIL_LOOK` (`src/presetsCut.ts`), with the reason
written where it was. No check was touched. On screen nothing moves on a look change, since the
key was dropped there already; the look's other ten settings are as they were.

Measured in a cloud session, `npm run desk`: before, on main at 357be82, `66/67 checks passed`
with the line above; after, `67/67 checks passed`. `npm run lint` and `npm run sizes` pass.
`npm run cutgels` was run as the check nearest the file.

Where it showed: `Main checks` run 104 on 5ad400d (2027-01-02 05:04Z) named it new, green on run
103 at 3d58be6, which is the last run before #2716. In that run the check took 11 min 17 s, and about as long in a cloud session.

**The Clear check crashed, and `Measure` with it.**

`npm run clearbeads -- --owed=clear,drain,wired` ("Clear and Drain take the oil beads with the
liquid", shard `logic`, part of the required `Measure`) died on main with `TypeError: Cannot read
properties of undefined (reading 'current')` at `dropMoveRef.current[activeLayerRef.current]`
and printed no line, so every open pull request was red on a check none of them touched. Two
merges crossed: #2646 made the stage put each plate's At the Drop move back at a Clear and at a
drain's end, through a new ref (`dropMoveRef`, `src/engine/frame/drain.ts`), and #2731 added the
check with a stand-in dish written before that ref existed. Each was green by itself.

What changed: the stand-in dish in `scripts/clearbeads.mjs` carries `dropMoveRef: { current: [] }`,
the list as the app has it before a drop has moved a plate (`src/engine/state.ts`). The stage finds
no move to put back, so the beads are read as before. No line, bar or control of the check moved.

Measured in a cloud session: before, the TypeError and exit 1; after, `6 passed, 0 failed, 3 owed`
and exit 0. With the owed list left off, `6 passed, 3 failed`: the three owed lines still fail for
the reason they were written (the stage is not handed the bead field), and both controls still
read as they should. The thread making the rocking and blowing bigger had tried the same line and
read the same result; it did not push.

## Found

- **37x-12e-p** (S, open): with a logo loaded and its Mix above 0, Logo Stencil most likely shows
  the logo twice: once as the card's cutout and once as the room's watermark (drawn by
  `fillPlateMixerPart`, `src/gpu/plateUniformsParts.ts`, whenever a mark is loaded and its mix is
  over 0.002; nothing there knows the gel pass is cutting to the same texture). Read from the code
  only; no picture of it exists, because every reading of the look so far had the logo's Mix at 0.
  If a reading on a real GPU shows it, the cure is a rule in the draw (hold the watermark back
  while `cutGels` is up and `cutKind` is `logo`, eased so it does not pop), not a setting in the
  look, and it is a change to what the plate draws, so it wants a film before and after. The
  reading is `docs/plan/needs/37x-12e-p-logo-twice.md`.
- **46j-4g** (S, open): the same run named a second new red, "The ear's detectors" (`npm run
  eargc`), on line 46j-4c: `684.2 B a merge at 800 against 162.2 at 3000 (4.22x)`, bar 1.10x. It
  flickers. Six runs in a row in a cloud session on this branch, which touches nothing the check
  reads: red, green, red, green, green, green, the two reds with the same 684.2 B, the greens
  33 of 33. The log entry for 46j-4f already records an odd run in seven at 445.8 B that nobody
  traced. A byte count that takes one of two exact values from run to run is most likely V8
  deciding differently when to optimise the merge step (a function compiled a tier later boxes
  its floats for longer), not the show's code allocating more; that is a guess, not measured.
  Wants its own diagnosis: which function is out of line in a red run (`--trace-opt`,
  `--trace-deopt` over a red and a green run), then a cure in the code or, if the cause is the
  harness's warm-up, a change to the check's input that is the owner's to approve.
- **37x-12o-2** (S, open): `scripts/clearbeads.mjs` says its dish is "the same carpet every run"
  (a seeded `makeRng`), and it is not: seven runs laid 55, 72, 69, 62, 65, 61 and 71 beads. The
  verdicts do not hang on the count (every line compares with what that run laid), so nothing is
  wrong today, but a check whose input moves from run to run will one day flicker and nobody will
  know where to look. Something in `BeadField.populate` draws from outside the seeded rng.
- **19ak-107** (S, open): two merges that were each green turned the required check red for
  everyone for about two hours, because a pull request's `Measure` runs against the main it
  branched from. The same crossing will happen again whenever a check with stand-in refs and a
  change to what the stage is handed land close together. A cheap guard: a stand-in built from the
  type (`DrainRefs`) fails the typecheck, not the run, when a ref is added; `clearbeads.mjs` is a
  `.mjs` the typecheck never reads.

## Notes

- **37x-12o** the check that holds this item could not run on main between #2731 and this entry;
  it runs again, still `3 owed`, and the build is unchanged: hand the bead field to the stage.
- **57-70** Clear and a drain's end put the drop move back through `dropMoveRef`; any harness that
  builds the stage by hand now has to carry that ref.
