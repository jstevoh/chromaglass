# 59-57m: the plate's spring wound the kick's glass shut (2026-12-26)

Ships: 59-57m

In Lava Pop on the native app a white disc opens near the middle of the plate about a second in and
never closes, and later the colour tears beside it. The disc is bare glass. Read on the machine that
showed it (seed 7, Closest Viewers at Far), the gap under it ran from 0.0189 at frame 61 to 0.0044 at
frame 75, which is the solver's floor, and was still there at frame 452 with every press long since
up. A film that thin holds no dye, so the lamp comes through white.

Two things press that plate at once: the kick's clock glass (`src/lib/glassPress.ts`) and Bass
Press's palm. The glass keeps itself down against the plate's spring, and it did that from its own
books: each step it worked out how much the spring had taken back, from the gap it expected (rest
less its own depth), and laid that much down again. With the palm on the same film the gap is thinner
than the glass knows, and a thin film gives back far less (Stefan: the rate goes as the film cubed).
So the glass laid back a rise that had not happened, sixty times a second, and pressed the plate
shut. At Lava Pop's beat the next kick lands before the palm's cord has let go, so the palm never
lifts and it never recovers.

No glass can do that. A spring only ever pushes the glass apart, and a load holds the glass where the
two balance. The solver is the only one that knows the real gap, so the balance is now worked there:
the clock glass and the popping bubbles lay only the change in their own dent, the squeeze texture
keeps the dent they hold in a channel of its own, and the spring pulls the film toward rest less that
dent, never thinner than the floor (`src/gpu/wgsl/fluid/gap.ts`). The old plate (Thin Gap off) is as
it was. The rhythm sheet lays the way it always did: its own film law already carries its spring.

The new `npm run glassload` plays the six kicks of the failing take and Lava Pop's own palm, and asks
that a plate with a spring is never pressed thinner than the same loads press one with no spring. No
bar is fitted to that: the reference is the solver itself with one term off. Before, 49.5% of
rest under it; now 0.0%. It is a cheaper step too, since the glass no longer works out a cube at
every cell: 1.26 ms down to 0.52 (`npm run glassfast`).

Nothing here has been seen on the projector's machine yet. The film that shows it is
`docs/plan/needs/59-57m-glass-load-film.md`.

## Found

- **59-57m** (shipped here). A white disc of bare glass opens in Lava Pop and never closes: the
  kick's glass, pressed together with the bass's palm, wound the plate shut.
- **59-57l** (M, open until filmed). Later in the same take the colour tears into hard-edged pieces.
  It begins as runaway speed in the liquid beside the closed disc, so it should go with the disc, but
  that is inferred: the tear has not been made to happen in the cloud, and no check here holds it. If
  the film still tears, start at the speed beside the thinnest cell.
- **59-57r** (S, open). A press kick on a thin gap (`KickRelease.step`, `src/lib/squish.ts`) holds
  itself down by the same kind of book-keeping, from its own depth and not the plate's gap. It lasts
  only the kick's short hold and then lets go, so it cannot run on as the glass did, but under a palm
  it presses deeper than its load. The cure is the same: lay the dent, let the solver hold it.

## Notes

- **59-57k** changed the press cord's attack on the same day. It does not touch this fault: the new
  check is red on the old solver with that change in.
- **53-21m**: `npm run oilkept` is red on main before this change, on line 2 (no column packed past
  full): the largest share is 1.0616 at the trough's rim on 4b00a6c3 and 1.0620 here, against 1.05.
  The 12-23 runs were 5 of 5, so something since moved it. Not touched here.
- **42a-8**: `npm run ferrokick` is still red as filed: the pool comes back 0.00112 short here,
  against 0.00109 on 12-23 and a bar of 0.0005. The bar waits on the owner's answer.
