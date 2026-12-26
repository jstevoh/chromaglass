# Dyed oil drops on a real GPU: the empty circles are gone

Ships: none

38h-16bq made the looks' oil beads dyed and laid fewer of them, on the lab's word. Now filmed on a
real GPU (the Mac): the build just before it against the build with it, Classic, Oil & Water and
Clock Glass at zoom 1, the same seed and built-in music, ten seconds each, one take a build, no
dropped frames.

By eye, the thin empty circles are gone from all three, and no new drop stands out more than they
did. Oil & Water had about five hard dark rings and now has a few soft yellow-green discs with
color inside. Classic keeps a few faint reddish marks. On Clock Glass the big empty circles over
the purple are gone and the new drops are hard to find. So on Classic and Clock Glass the change
reads as circles taken away more than as colored drops added.

`reelreader bubbles` (0.11.0), before to after:

| | dark-rimmed round shapes, over 8 moments | share of the picture's contrast in round shapes |
|---|---|---|
| Oil & Water | 25 to 4 | 4% to 4% |
| Clock Glass | 20 to 7 | 16% to 10% |
| Classic | 22 to 23 | 36% to 35% |

Classic's count does not show the change: its big pools and air bubbles are counted too, and there
are far more of them than there were beads.

The same command on six real clips (single frames, no tracking):

| Real clip | round shapes with a dark rim | share of the picture's contrast in round shapes | that share against their area |
|---|---|---|---|
| oil dish, discs | 0% | 46% | 1.2 times |
| oil raft | 0% | 25% | 1.4 times |
| oil raft, late | 2% | 35% | 1.5 times |
| whole dish | 6% | 49% | 1.0 times |
| droplet raft, close | 15% | 16% | 1.4 times |
| two domes, close | 21% | 35% | 1.1 times |

On the four wider clips a dark rim is rare, 0 to 6% of the shapes big enough to read, so losing the
rings moves these looks toward the real thing. The real dishes do not get there by having fewer
round bodies: those hold 25 to 49% of the contrast there, and Oil & Water's hold 4%. They are
colored and everywhere, where ours are now quiet and few.

What this does not say: the real clips are crops at their own scales, so the rows compare kinds of
drop, not sizes or counts. It is one take a build. The first Clock Glass pair was thrown away
because the app had lowered its own liquid detail in one of the two; both were filmed again with
the detail held.

## Found

- **38h-16ch** (S, open): `reelreader bubbles` cannot show a change to one kind of drop on a plate that has other round things on it: on Classic the beads' rings went and the dark-rimmed count stayed at 22 to 23, held up by the pools and the air. It wants the count split by size, or by whether the middle matches the liquid around it, which is what an empty circle is. The work belongs in reelreader's own repository.

## Notes

- **38h-16bq**: filmed on the Mac; its needs file is answered and gone. Whether Classic and Clock Glass should show more color in their drops is with the owner (`docs/plan/needs/38h-16bq-drop-color-owner.md`).
- **38h-16al**: the real clips' round bodies hold several times the contrast ours do on Oil & Water, by being many and colored. More drops is that item's work, and it must not bring back a dark rim.
