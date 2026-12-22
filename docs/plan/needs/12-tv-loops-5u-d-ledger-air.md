# 12-tv-loops-5u-d: confirm splitJoin and airShedSplit gapd rows on the Air
Need: mac
Mac: air
Item: 12-tv-loops-5u-d
Run: npm run dyeprobe -- --mode=render --ledger=25:2000
Waits: confirming gapd splitJoin#1 and gapd airShedSplit#1 read 0 after fixing dyeprobe's carrySubsteps bracket
Added: 2026-12-22

The 5u-c Air ledger reported `gapd splitJoin#1` at -400 to -3,200 blue a step and `airShedSplit`
about -1 because `scripts/dyeprobe.mjs` did not bracket `carrySubsteps` (`bodyAdvectSplit`) or
update `latest.od` at `splitJoin`. With this PR's fix to `scripts/dyeprobe.mjs`, confirm on the
Air that `gapd splitJoin#1` and `gapd airShedSplit#1` read 0 (or rounding noise) and that
`gap bodyAdvectSplit#1` reads 0 (or shows any real pre-carry gap if one exists).
