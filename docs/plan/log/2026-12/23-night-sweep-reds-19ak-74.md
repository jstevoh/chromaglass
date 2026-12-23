# 19ak-74: the 12-23 hand-run sweep's 24 reds, dated and sorted

Ships: 19ak-74 19ak-74e

The hand-started sweep of 12-23 (run 51323330158 on dfee113, 3:40 AM PT) was red on 19 lab
parts against 7 the night before, 24 checks in all. Each was dated with `npm run culprit --
--check '<name>' --back 80` and, where a merge stood out, run in the cloud at that merge and its
parent (worktrees, one browser a side) before blaming it. Most of the new reds have one cause:
#1872 (42a-1, "Every dish a shallow clock glass", 12-22) moved the default dish from a flat 2 mm
gap to 3 mm in the middle and 1 mm at the rim, and the lab steps every look on the defaults, so
nearly every lab check now reads on the curved dish. Run flat (`plateCurve: 0`), rimdye,
bubbleround, darkfield, foamoptics and foamlight are all green on dfee113. Five reds were the
check, not the plate, and are fixed here; one is a real plate fault, fixed here; the rest are
the dish's physics or old, and go to the owner or to their own items.

Fixed here:

- **The dish's bend, four times too big.** derive.ts took the plate's ray tilt from the slope
  of n·h, the column's whole optical path, where a ray is tilted by the slope of its delay
  against the air the glass beside it keeps, (n − 1)h, as the lamp's own picture already reads
  it (plateLamp.ts). On a flat dish the two differ only where a film thins the gap; on the clock
  glass n·h counted the dish's own curve four times over (water, n − 1 = 0.33 of n = 1.33), its
  bend at the rim reached 0.64 of the aperture against the ring's 1.1, and Dark Field lit the
  whole plate: `npm run darkfield`'s foam cell middles read 213 levels where they read 0 flat.
  With the fix: 78 on the dish, 0 flat (13 of 13 flat, as before). The rest was the dish's own
  lens, next.
  `npm run foamoptics` on the dish moves both ways: the plate's bubble centre comes from 83 px
  to 13 px of the optics' (bar 3) and the outline line passes (126 against 147 before), but
  with less bend the optics-off plate under Dark Field now lets 41.0% of the frame through
  azure (bar under a fifth; it passed only because the over-bent dish threw that light out of
  the pupil). Same dish-lens light as darkfield's middles, next.
- **The condenser focused through the dish (19ak-74e, the owner's choice, 12-23).** Water in a
  clock glass is itself a plano-convex lens; a projector's condenser is set for the dish it
  carries, so the resting liquid's power is the condenser's and only what moves on it bends
  light out of the pupil. derive.ts now takes each tap's delay against the dish at rest: (1.333
  − 1) times the resting dome's depth comes off, the dome laid as gap.ts lays it from the lead
  solver's own cover gap and Plate Shape (new uniforms `dishCover`, `dishCurve`; `FluidCover`
  gives `restCover`, `restCurve`). A flat dish's term has no slope, so flat looks are unchanged;
  grooves still bend. On the dish: `npm run darkfield` 13 of 13 (the cell middles 78 → 2.53
  levels); `npm run foamoptics` 30 of 31 (optics-off azure 41.0% → 11.7%, under a fifth; Light 1's
  bubble centre 2.6 px, in; Light 0's 3.2 px against 3, still red, 19ak-74h). Flat (`plateCurve:
  0`), foamoptics reads 31 of 31, its optics' bubble centre (333.1, 294.2) on the dish and flat
  alike: the 3.2 px is the plate's own Dark Field picture of the bubble, which sits 2.5 px further
  out on the dish. bubbleround is unchanged (ring 8.8, 19ak-74d).
- **The ouzo lay into a field of amounts.** The solvent splat laid ethanol as a fraction of the
  cell (A.b.w 0) where the solvent field holds amounts per rest gap, so on the dish every cell's
  ethanol read off its own gap: `npm run ouzo` lines 1 and 2 red (worst 6.6e-9 / 1.2e-8, 0 of 0
  cells at the bottle's strength). The splat now lays the bottle's strength times the cell's
  depth in rest gaps (A.b.w 2, splats.ts speciesSplat): lines 1 and 2 ok, 15 of 16.
- **halfstore** (#1991): the control's build swapped the whole halfStore.ts and lost
  HEAT_ROUND_WGSL, so it threw before any line; it now swaps only `halfStored`. 3 of 3.
- **lampzero** (#1960): the lamp control's edit list missed #1960's camera bubble line, so the
  control threw before the lamp; it gains that edit. The lab run itself dies in this container
  ("Execution context was destroyed"), so CI reads it.
- **soapfront** and the soap check's open rim (#1993, 38c-2): since a poured bottle pulls at
  0.5 + 0.5 × Soap Bursts, the dial at 0 no longer stills a poured drop, and both checks used the
  dial at 0 as "no soap pull". Their controls now also clear `soapPoured` (no bottle poured), as
  the physics check's soap control does since #2004. soapfront 7 of 7 (bisect: 4870992af red,
  659fa3229 green); soap 13 of 13 (the open rim's push 4.68e-3 → 1.12e-3 left on the plate).
  The owner confirmed the input on 12-23.
- **substeps**: the moved-colour reference 0.27273 was the flat plate's; #1872 moved it to
  0.27904 (its parent reads 0.27273 to five figures) and dfee113 reads 0.27854. Re-pinned to
  0.27854 with the history in the comment; the fault the line is for reads 40% over, far outside
  a 2% move. The owner confirmed the re-pin on 12-23.

## Found
- **19ak-74** (S, Claude, shipped here): the sort, above.
- **19ak-74a** (S, owner, open): `npm run ouzo` line 12, a drop at the middle dose reads 186
  against 90 to 185 on Louche (140 on #1872's parent): the dish's 3 mm middle holds more white.
  Physical; the owner chooses a flat lay for this line or a band for the dish.
- **19ak-74b** (S, owner, open): `npm run joinpace` line 1, at 60 steps a second the discs join
  in 0.360 s against 0.5 to 1 s, first red at #1872 (the deeper middle joins faster). The owner
  chooses: read it flat, or a band for the dish. Its rate line reads 1.046 to 1.068 on the dish,
  under its 1.3 guard; the real fix is still 53-3k-1.
- **19ak-74c** (S, owner, open): rimdye line 4 on the dish, Oil Bodies lose 6.60 of the colour
  against 2.98 with them off (flat: 2.61 against 2.90, green). The rim's oil on a 1 mm rim.
- **19ak-74d** (S, owner, open): bubbleround on the dish, ring 8.81 against the bar 8 (flat 11 of
  11, ring 5.65). The spikes sit 0.86 to 0.94 of the bubble out, flat and dished alike, a little
  higher dished (19ak-59, 38h-16c). With the bend fix the ring still reads 8.8 (1 red of 14).
- **19ak-74e** (M, Claude, shipped here, the owner chose the condenser on 12-23): dark field on the clock glass. After the bend fix the cell
  middles still read 78 levels (bar 3), and the light rises steadily from a third of the way out
  to the corners (radial bins 0, 0, 16.5, 36.6, 58.7, 80.6, 103.4, 125.9, 140.4, 145.3): the dish
  itself is a liquid lens, its bend growing with the radius. Real, but a projectionist focuses
  the condenser through the dish, which takes out a pure focus term. Proposed: take the bend from
  the departure from the dish's rest curve (a condenser focused through the dish). foamlight and
  foamoptics read the same light (foamlight lights 83% of the dish under Dark Field; flat 41%;
  foamoptics with the fix: centre 13 px off against 3, optics-off azure 41.0% against 20%).
  Shipped as the condenser focused through the dish, above.
- **19ak-74f** (S, Claude, open): four timeouts, soapbreak (4:24 → 8 min), alcohol (7:22 → 14),
  soapheap (11:16 → 12) and driftrate (12). driftrate was stopped in its FINE control on
  Classic, now on the dish; the soap ones may be #1977's Marangoni front. Time each at #1872 and
  its parent before raising a timeout.
- **19ak-74g** (S, Claude, open): the browser reds: the layout's zoom chip (likely #1979, 58-1),
  "The Source opens on Off" (a click timeout), and "Readable in a dark room" (Back 0.50 and
  "Nothing cued" 0.45 opacity, maybe #2001 or #2007). Not read here.

- **19ak-74h** (S, Claude, open): foamoptics line 1 on the dish, Light 0, the plate's own bubble
  centre 3.2 px from the optics' against 3 (Light 1 2.6, flat 1.2). The optics draw it where
  they did flat; the plate's Dark Field picture moves 2.5 px out from the frame's middle. Likely
  the condenser's own term inside the bubble, where the air leaves the dish's correction with
  nothing to cancel (an air pocket on a projector focused for a full dish is a weak negative
  lens). Probe which lit pixels move the centroid before changing either side; the full check
  takes over 25 minutes with a second browser beside it, so run it alone.

## Notes
- **48t-9**: the chemical garden (lab20, lab42) line 4 reads 0.321 against 0.2, red before
  #1872; drag line 8 2.952. Old, as in the 12-17 sort.
- **53-3k**: joinpace's rate spread on the dish is 1.046 to 1.068 (19ak-74b).
