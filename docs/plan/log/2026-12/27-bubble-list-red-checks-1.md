# Red checks for the bubble list, first part: the close-up, drops under Bubble Glow, the gap and the crowd
Ships: none

Four checks that fail today, each with its red lines named, so the fixes can be built without a Mac. No
app code changes. Each was turned green once by a trial fix, which was then taken back.

- `npm run bubblecamera` (38h-18h, 38h-18i): in the close-up the same bubble is another picture at another
  setting of the Bubbles dial (0.08 to 0.23 of the light, at 0.2 and 0.7 against 1), and its thin dark line is stepped over
  where a pixel is wider than it (the edge lets by 0.55, 0.50, 0.55 where sixteen finer pixels average to
  0.49, 0.44, 0.48).
- `npm run dropglow` (38h-16au): Bubble Glow opens the lens for a bubble and not for the drop of oil beside
  it, which lets light by out to 0.71 of its radius at every setting (traced: 0.73, 0.73, 0.82, 0.96, 1.00).
- `npm run bubblegap` (38h-20c): a 6 mm bubble carried from the rim to the middle holds 1.56 times its air,
  and 0.64 going back; tipped, it climbs everywhere as fast as under flat glass, where the gap makes it 2.25
  times as fast in the middle and 0.85 near the rim.
- `npm run bubblecrowd` (38h-16ba, 38h-22b): a bubble stretched by half, a cell into its neighbor at its end,
  neither pushes nor joins, and a cell clear at its waist it does both. At Bubble Raft 1, one to four pairs
  of 128 overlap, the deepest by a tenth of a radius.

A reviewer then found eight ways to pass with a wrong fix or to fail with a right one, all closed before this
was merged: a drop's lens that jumps open at the dial's middle, a line drawn fainter, a bubble solid only with
the lamp's ground on, a raft that no longer presses because it pulls less, an ellipse that only the first of a pair
gets, a gap law scaled to the middle or deaf to a raised cover, a bubble the check itself moved between gaps,
and a drop that had to stay a little dark at the edge.

None of the four asks for a louder bubble. 38h-18h and 38h-18i do make the close-up's thin line darker than
today, because today most of it is missing, so their build is filmed before it goes out on a show.

## Notes
- **38h-16d**: the owner said yes on 2026-12-27: joined bubbles keep their air, not their area. So
  `bubblephysics` may expect 2.752 cells for two radius-2 pockets (was √8), 4.163 for a merged pair (was
  √18), 1.0084 of the area kept in a tear (was 1), and the melt clock of a ball's own law. Its tolerances stay. The build
  names those lines under `Check changes:`. Best built before 38h-20c, or with it: both need the same
  air-to-radius law.
- **38h-18h**: check written, `npm run bubblecamera -- --owed=solid,line`; its build takes out `solid`.
- **38h-18i**: the same command; its build takes out `line`. Averaging the wall over eight points of the
  pixel turned it green; the line has to come from the wall's own shape and not from a fixed darkening.
- **38h-16au**: check written, `npm run dropglow -- --owed=wide`. The drop's reach times the dial's aperture
  over the real one was enough.
- **38h-20c**: check written, `npm run bubblegap -- --owed=volume,climb`. A bubble's `r` stays its state: the
  checks lay a bubble by setting it, so a build that keeps the air instead has to read `r` back.
- **38h-16ba**: check written, `npm run bubblecrowd -- --owed=shape,deep`; its build takes out `shape`. Three
  places touch as circles: the merges and the crowding in `src/lib/bubbleStep.ts`, and the raft's contacts in
  `src/lib/bubbleDrift.ts`; the check reads the first two. The Physical light's half (`airThickness`) has no check.
- **38h-22b**: the same command; its build takes out `deep`. 80 contact passes in place of 40 gave no
  overlap in any of three crowds (0.7% of a radius at the deepest). What that costs a frame has to be
  measured, and `npm run eargc` stays green.
- **38h-16bw**: no check. Measured: the light lost in a drop's middle follows the Bubbles dial, from 0.64 of the
  screen's value with no drop to 0.46 at 0.08, 0.24 at 0.2, 0.07 at 0.35 and 0 from 0.5. A drop as solid as a real
  one at the 0.08 the looks ship would stand out more, which is the owner's call, so it waits for a look at
  how strong the drops should be.
- **38h-18d**: no check. The fix brightens the edges of dye, which is a look to choose and not a law that is broken.
