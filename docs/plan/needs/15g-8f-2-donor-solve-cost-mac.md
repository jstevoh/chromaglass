# 15g-8f-2: what solving a bubble's donor costs a step on the Mac
Need: mac
Mac: any
Item: 15g-8f-2
Run: npm run stages -- --looks classic,oil-and-water --grid 384 --seconds 20
Waits: the GPU time of a step with bubbles up, at the commit before 15g-8f's merge and at the merge, in alternating pairs
Added: 2026-12-26

Before each carry the solver now works out what every cell with air in it hands on, in passes that
grow with the widest bubble (two up to about five and a half cells of radius, twenty-two at 115), for each field, each
substep. Tiles with no air stop at once. Have bubbles on the plate for both readings, a few small
ones and then one large one, or the solve has nothing to do and the reading says it is free. The
two numbers wanted are the step's time and the carry stages' share of it. If the large bubble costs
more than about half a millisecond a step, dispatching only the tiles that hold air is the next
thing to build.
