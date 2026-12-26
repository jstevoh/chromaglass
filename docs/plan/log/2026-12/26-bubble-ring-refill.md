# 15g-8f: the ring a shrinking bubble frees comes back at the liquid's own colour (2026-12-26)
Ships: 15g-8f

The grey blotches on Oil & Water, where a bubble has shrunk or left and the liquid came back pale
(38h-16b). A bubble lets liquid back in faster than one cell a substep, so the colour that comes
with it crosses several cells inside that one substep. What a cell hands on was worked out from
its own amount and what its neighbours held, two cells deep; anything that had come from further
out was counted at the least it could be. So the liquid ran on ahead of its colour: the freed ring
came back short, and what was missing stood piled at the new rim. The totals were always right,
which is why no amount check ever saw it.

What a cell hands on is what it holds plus what comes in, over the room it has, and what comes in
is its neighbours' answer to the same question. That is now solved as such before each carry
(`src/gpu/fluid/airDonor.ts`, `src/gpu/wgsl/fluid/airDonor.ts`): eight-cell tiles, each settled in
place in one pass, and as many passes as the widest bubble's radius crosses tiles along their diagonal. Every step of
it is a lower bound that only rises, so a pass too few is pale and never makes colour. Tiles with
no air in them stop at once. The dye, the oil and the chemistry's fields all ask it, and so does
the old plate (Thin Gap off), whose faces landed the same evening (38h-16ag). `airShed`, the
kernel that handed the left-over colour to the rim afterwards, is gone: nothing is left to hand.

`npm run bubbleair`, 128², before and after:

| line | before | after | bar |
|---|---|---|---|
| `refill`, water's dye in the freed ring, of the pool | 0.940 to 0.980 | 1.001 to 1.007 | 0.98 to 1.02 |
| `refill`, the oil's | 0.983 to 0.996 | 0.984 to 0.997 | 0.98 to 1.02 |
| `donor`, left in a whole bubble, radius 0.05 and 0.08 | 0.008, 0.034 | 0.001, 0.002 | 0.02 |
| `donor`, the pool after a pop, radius 0.05 | 0.60 to 1.07 | 0.989 to 1.003 | 0.95 to 1.05 |
| `donor`, the same, radius 0.08 | 0.53 to 1.09 | 0.973 to 1.005 | 0.95 to 1.05 |
| a bubble of radius 0.3 (38 cells) popped: the worst cell against a solve run far longer | 0.63 | 0.0003 | 0.01 |
| `maze`, over what the colour's own carry leaves | 0.0315 | 0.001 | 0.011 |

The three lines were owed and now hold the build.

## Found

- **15g-8f-2 What the solve costs on a real GPU.** The passes grow with the widest bubble: two for
  a bubble up to about five and a half cells, four at eight, eight at 38, twenty-two for one of
  115 cells at 384², per field per substep. A cloud
  session has no GPU to time it on. The reading is asked for in
  `docs/plan/needs/15g-8f-2-donor-solve-cost-mac.md`; if it is dear, the tiles with air in them can
  be listed once and dispatched alone.
- **15g-8f-3 A pool that covers the plate loses colour while a big bubble is held in it.** Radius
  0.3 in a pool to the walls: 8.5% of the colour goes over the sixty steps of the hold, the same on
  main and here. Why was not looked into.
- **15g-8f-4 A very big bubble's popped hole is rich at its very centre.** Radius 0.3, popped in one
  step: the few cells at the middle come back at up to 1.45 of the pool with the solve finished,
  where the old carry left a wide middle 10 to 20% short inside a rich ring. More passes do not
  change it. Why was not looked into, nor whether a look ever pops one that big at once.

## Notes

- **38h-16b** The liquid's share of it, the hole a gone bubble leaves, is this entry. Its other
  parts stay open as they were.
- **15g-8g** Still owed in `npm run bubbleair` (`--owed=species,press`), as is the species' own line.
- **15g-8f** Tried and not enough: two passes whatever the bubble (a pop at radius 0.08 left cells
  at 0.948), and colour followed one cell a pass (eight passes, the same pop at 0.84).
  `npm run splitcarry`'s "and cheaper" is a clock on the machine it runs on: in a cloud container
  it is red on main too (1.13 there, 1.10 here, bar 0.95).
