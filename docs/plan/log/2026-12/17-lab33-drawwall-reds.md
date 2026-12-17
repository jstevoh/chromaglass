# 19ak-64 e: lab33 is the smear timeout; drawwall --app draws on a look not dyed apart

Ships: 19ak-64e

The 6:44 AM 12-17 deploy (run 50079397664, edde3b3) had lab33 red and drawwall --app red on the Air.

lab33 holds one check since 19ak-57, the carry's smear on LeVeque's swirl and Zalesak's disc (53-4), and
it stopped at its 24-minute timeout. `npm run culprit -- --check` names no merge: red on 7 deploys running
from 732a960, and on 12 of the 14 before its last green, so it flips at its bound. Splitting it so each
pattern finishes inside its time is another thread's (PR #1651); nothing here touches it.

drawwall --app's landing check failed on its peak only: cell 21 (the right one), 122 against a bar of 147
(3 × drift 49); its control read 78. Culprit on the Air's runs alone: first red 0ea5b0a, last green
c13a98e, so #1619. Its ownDye gives a water drop on a dyed-apart look the water's dye, and Classic, the
look the check draws on, is dyed apart: the drop's peak fell from 210–287 to 81–160 on both Macs at that
commit, while the Air's idle drift (25–59) still sets a bar near 135–150. A correct physics change cut the
check's contrast. Restoring it is a change of the check's input, so it went to the owner, who chose
(12-17) to draw on a look that is not dyed apart and keep the bar.

On the Air at debb9ce, twice per look: classic 10/11 both (first control 90 vs bar 102, 83 vs 93;
landing 108 vs 102), comet 9/11 both (drift 286–344 puts its bar past any cell's 765), oil-and-water,
galaxy and poster-1969 11/11 both, milk-marble 11/11 both with landing 357 and 356 against a bar of 3
(drift 1) and controls 19/15 and 19/15. The check now opens Milk Marble.

## Found
- **19ak-64e** drawwall --app drew its water drop on Classic, which since #1619 lands in the water's own
  colour; it passed or failed on the Air's idle drift. Shipped: it draws on Milk Marble, bar unchanged.
  The MacBook Pro's shard has not run it yet; the next deploy's tools shard on either Mac reads it.

- **19ak-64e-2** drawwall --app's controls prove less on a calm look. The first control's peak bar is
  3 × the drift read once before any drop: 3 on Milk Marble, while the landing drop's leftover still
  moves cell 21 by 15–19, so leftover motion alone could clear it (the Mac's 134–135 shows the drop did
  arrive). The second control has no peak bar at all, so a drop that never arrives passes (true before
  this change too). A fresh drift before each control and a floor such as a quarter of the landing
  peak would close both; that is a bar change, so it waits on the owner's word.

## Notes
- **19ak-64** lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
- **19ak-64** open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
