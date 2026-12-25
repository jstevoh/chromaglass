# 19ak-77c: the Dawn-plate three on the MacBook Pro
Need: mac
Mac: mbp
Item: 19ak-77c
Run: npm run enginehop
Waits: the before and after of the fix for enginehelper, helperfilm and enginehop, red on the MacBook Pro's shards only
Added: 2026-12-24

The three checks are green on the Air on every deploy and red on the MacBook Pro: enginehelper
since deploy 2118, helperfilm since 2120, enginehop since 2127 (the per-Mac standing report,
19ak-77b). The lead: the checks ask for draws back to back with no screen behind them, the asks
land a 120 Hz refresh apart on that Mac, and the draw gate (`src/lib/drawGate.ts`, `onceAnImage`)
reads a fast screen and holds all but sixty a second. The fix (2026-12-25) has the three checks
send `&draws=every`, and each now prints a "draws asked" line: the gaps, how many came back
undrawn, what the gate drew and held, the refresh it read.

What is owed is the reading that confirms or refutes it, under maclock, one check at a time:

1. Before: the commit that only adds the printed lines (the first of the two commits of the pull
   request that carries this file; its log entry is `docs/plan/log/2026-12/25-19ak-77-per-mac-reds.md`).
   `npm run enginehop`, `npm run enginehelper`, `npm run helperfilm`.
2. After: main from that pull request on. The same three.

Confirmed if before shows gaps near 8.33 ms (or 4.17), the gate holding draws and the checks red,
and after shows none held and the three green. Refuted if before is red with nothing held: then
the printed line says whether two clocks or the frames-ahead cap held the draws instead. The
nightly sweep's fifth shard prints the same lines on the MacBook Pro, so a sweep after the merge
is the after reading by itself.
