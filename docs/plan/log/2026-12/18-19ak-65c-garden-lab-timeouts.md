# 19ak-65c: the garden labs time out since the thin solve's Krylov step; the other Mac and lab reds sorted

Ships: 19ak-65c

Main's after-the-fact checks at fc62e5b and 6bc42b9 (finished runs only, failed jobs read by
runner) were sorted line by line: each dated with `npm run culprit -- --check '<name>' --line`
and given to the open PR or thread that owns it, or named here as new.

**The garden family, fixed here.** Since #1678 (48t-9, the thin solve's flexible-CG step on
live garden plates, merged 12-17 2:16 PM PST) every Chemical Garden lab costs two to three
times what it did on the software GPU, and three labs stopped finishing inside their bounds:
lab35's `gardenpump` hit its 12 minutes on every deploy after it (5:50 to 11:58 before), lab36's
four control builds hit 22 on nearly every deploy (7 to 10 before), and lab20 (grow 9.1 to 14.7
minutes, pour 11.8) was cut at the job's 25 minutes. Nothing failed a line: the runs ran out of
time. `garden --part=fail` is now two parts, `sums` (lines 7 and 7b: the two reactions that
break the sums) and `drag` (line 8: the two seals that test the walls' drag), since each pair
reads only its own two runs. grow (lab20), sums (lab36), drag (lab42), pour (lab43) and
`gardenpump` (lab44) each have a lab of their own and a 22-minute bound. No line, bar or input
moved. On a 4-core cloud box: `gardenpump` 14.4 minutes, 2/2 (1.006, control 2.370); `garden
--part=sums` and `--part=drag` timed in the PR body.

| Red (fc62e5b / 6bc42b9) | Owner |
|---|---|
| lab35 pump, lab36 control builds, lab20 cut at 25 | here (#1678's cost) |
| lab33 53-4 smear timeout | open PR #1651 |
| oil colour 98.1% vs 98.5, rim | open PR #1680 ("Fix the remaining oil checks") |
| pipelines-ahead (15 built on a frame) | open PR #1671 |
| tools loop seam (MBP, largest step 0.61 = 8.7× vs 8×), Lava wax roundness 0.746 (Air) | new, first red at fc62e5b: a Mac bisect over #1673, #1697, #1698, #1699 (briefed back) |
| fifth "page stays quiet" 0.7 renders/s vs 0.5, Air only | the owner's bar (19ak-64h's worker lateness family) |
| tilt ray, ferrofluid carry +27%, Hold Apart pool, bloom 38q-1, flat dyed water, tools "keeps it", dawn desk | old reds or flips on github-macos, dated before this window |

## Found
- **19ak-65c** (S, shipped): the three garden labs' timeouts, from #1678's Krylov cost on the
  software GPU (above).
- **19ak-65d** (M, new): tools loop seam on the MacBook Pro and Lava Lamp's wax roundness on the
  Air, both first red at fc62e5b; needs a Mac bisect over #1673, #1697, #1698 and #1699.
- **19ak-65e** (idea): watch-only first reds at 6bc42b9 to date on the next run: the album 0.554
  vs 0.6, grid move gap 3.01 vs 2.5, depth switching off.

## Notes
- **48t-9** The Krylov step costs the cloud's software GPU two to three times per garden plate;
  48t-9's Air reading (docs/plan/needs/48t-9-krylov-garden-air.md) should also note the garden's
  lab minutes on Metal, so the bounds can come back down if the real GPU makes them cheap.
