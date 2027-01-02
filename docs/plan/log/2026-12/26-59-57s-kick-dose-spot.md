# 59-57s: a kick's clear dose lands in one of its own drops, not on one spot

Ships: 59-57s
Domains: lib (`src/lib/areaCords.ts`). No export changes. Check: `npm run musiccords`, section 7b.

**What was wrong.** Every gated **Pour** cord scatters its slug in drops, but the dose of the look's own
liquid that goes with it always fell at the exact middle of the hand's reach. Lava Pop's bottle doses
clear liquid, and it has two such cords (the pulse and the bloom), so every kick laid clear liquid on
the same few cells and pushed the dye off them. This is not what made the white disc in the Closest
Viewers films (that was the glass wound shut, 59-57m); it was found while looking for it, and is a fault
of its own.

**What changed.** The dose lands in one of the drops its own hit laid. A cord that lays one drop a hit
walks the hand's reach by a sequence that never comes back to a spot; its first drop is still in the
middle. Every look with a gated Pour has its doses land elsewhere than before, by the same rule.

**What it measured**

| | main | this | asked |
|---|---|---|---|
| doses over the worst cell, 40 kicks, pulse | 40 | 10 | 10 or fewer |
| the same, bloom | 40 | 6 | 10 or fewer |
| the same, both cords (80 doses) | 80 | 11 | 20 or fewer |
| bloom doses outside every drop of their own hit | 40 of 40 | 0 | 0 |

In the real solver at 512 cells, on the build before the glass fix (59-57m), five kicks into Lava Pop left a lowest dye absorbance in the middle
of the plate of 0.045 with the dose on one spot and 0.591 with the dose switched off.

## Found

- **59-57s** (S, shipped here). Every kick's dose of clear liquid lands on one spot at the middle of the
  hand's reach.
- **59-57n** (S, answered, no fault). Bass Drop shows a soft, upright edge about 70% across at about 8 s, at Far,
  Middle and Close alike. It is the soft left side of a pink pool in the second plate's dye. It fades over about
  100 pixels, with no step. It is straight for only 80 to 170 of 1080 rows, and it moves up to 20 pixels a
  frame, furthest left just after a kick. A seam would stand still and cut across every layer; the gap and
  the oil show nothing there. That the look's own Plate Rock and frame sway swing it is inferred, not measured.
- **59-57p** (S, open). The dose is a separate pour laid in one drop of the slug. In a real dropper the
  bottle's liquid is the slug, shared by all its drops. Laying it that way retires the shortcut.
