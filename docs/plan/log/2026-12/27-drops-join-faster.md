# 38h-16av: two touching drops of Lava Pop's oil run into one faster

Ships: 38h-16av

Two of our drops took about two seconds to pull round once their neck opened,
and the item asked for that to be timed before anything was changed.

**The real dish.** Three joinings in the film of 1969, read a frame at a time at
thirty a second. The item said a third of a second to round, read by eye at six
frames a second. It is really two things: the waist is gone in about 0.13 s, and
the oval left rounds over about a second (1.80 long to 1.24 in half a second for
drops 0.18 of the dish's radius).

**Ours.** The same pair in the lab at 384²: 1.6 s to lose the waist at Plate
Shape 0.2, and 1.9 s at the 0.05 Lava Pop has now, because a flatter glass leaves
less depth in the middle where the pair sits. Film Hold is
not what slows it (the same to two figures with it off), and the solver keeps the
thin gap's own law, so the speed is the liquids': tension times the gap squared
over the two thicknesses added. Lava Pop was poured with both as thick as
mineral oil. Real shows used thin lamp oils.

**What stood in the way.** With both liquids thin the pair joins in 0.3 s and the
crowd PR 2449 kept apart is gone, 9 drops of 133 after three minutes. The film
of water between two drops does drain faster in thin water, and that is not why:
with its drain time held 22 times longer, still 9. A flatter glass helps
(Plate Shape 0.05 on today's liquids, 75% kept where 0.2 kept 54%, both under
the glass that rolls), which is now the look's own dish. The carrier has to stay as it was.
Thinning only the oil, to 9 mm²/s (Oil Thickness 0.32), a light lamp oil, joins
the pair in 1.0 s where it took 1.9 and keeps the crowd.

At the look's own dish and roll (Plate Shape 0.05), both seeds:

| three minutes, 384² | the waist gone | drops left | widest |
|---|---|---|---|
| both as mineral oil (before) | 1.9 s | 76, 81% | 17, 14% |
| oil 9 mm²/s (shipped) | 1.0 s | 65, 64% | 12, 16% |

Thinner still, read on flatter glass (Plate Shape 0.02 to 0.05) before that dish
was settled: oil at 4 mm²/s kept 58 and 56%, and oil 4 with water at 8 kept 32 to 34%.

The bar for the crowd is 60% and 20% (`npm run crowdlife`), so the oil stops at 9.

**Two checks.** `joinpace` read its oil from the look, so the thinner oil put it
under its half-second floor and its rates apart. It is held on the old oil, the
one it was measured in (the owner's choice, 2026-12-27), and what it saw is
38h-16dr. `droplaw` (3c and its control, "not settled") and `classicdish` (water
drops held, 12 of 18 and 9 of 16) are red on the Mac with the old oil too, the
same to the figure.

Fixed on the way: Glass Roll (#2512) had no line on the page a maker builds from
(`kit/paste.md`), so `npm run kit` was red on main, two lines of 94.

## Found
- **38h-16dk** (M, open): the rest of the way to the real dish, about six times
  faster still, needs both liquids thin, and then the drops run together. The
  likely cause is the solver's step: an edge's pull is spread along it so that a
  sixtieth of a second is stable (`capSpreadFor`), the film's push is laid and
  spread with it, and the width grows with the liquid's speed, 1.3 mm on the
  plate at today's liquids and 2.4 at thin ones. That is wider than the film.
  Read once with four short steps a frame, a thin crowd kept 95 drops at 20 s
  where it kept 51, but the glass's spring ran fast in that probe and today's
  liquids got worse, so it is a lead and not a finding. *Measure:* `joinround`
  under 0.3 s with `crowdlife` still passing.
- **38h-16dr** (S, open): a quick liquid's drops join a little slower at thirty
  steps a second. `joinpace`'s plate with Lava Pop's new oil joins in 0.428,
  0.444 and 0.470 s at 120, 60 and 30, 1.097 from end to end where the check
  allows 1.05 (1.035 with the old oil). The pace law spreads every rate's edge
  at sixty's width, and what is left is the one semi-implicit step a frame. The
  owner chose to keep `joinpace` on the old oil and fix this after. *Measure:*
  `joinpace` in band with `oilThickness` 0.32.
- **38h-16dq** (S, open): with both liquids thin, drops' edges grow teeth a few
  cells apart within three minutes, worst with the film held longest. Ties to
  38h-16cq.
