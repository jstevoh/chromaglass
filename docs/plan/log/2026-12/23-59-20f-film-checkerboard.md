# 59-20f: the checkerboard in Poster, 1969

Ships: 59-20f

Found by the cut gels films (2026-12-23): round patches of Poster, 1969 flipped light and dark on
every solver cell, 46 to 72 levels of 255 over 20 to 37% of the picture. The grid filter
(`GRID_DAMP`) was suspected, since it does not run on a thin gap. It was not that: the flow is
clean. The fault is the surface film a milk pour lays (38w-3, 2026-12-19). Its spreading is a
diffusion whose number a sub-step grows as the square of the grid; a 512 plate asks for 110
sub-steps and got 24, two and a half times past what stays steady. Every check of the film poured
on 128. Pool Depth's layer (47g) had the same capped step.

- A face now carries the film's pull only as far as that evens its two cells out
  (`FILM_FACE`, `src/gpu/wgsl/fluid/wet.ts`, shared by `layer.ts`), so a cell cannot be carried past
  its neighbours at any grid.
- The colour and the film move in one pass, not two, so 48 sub-steps cost the dispatches 24 did,
  and the film spreads nearer its real speed.

Poster, 1969 run through the look's own pours and drums for a second at 512, tiles of six cells
with a checkerboard over a twentieth of their level: 17.2% before, 0.0% after (the film 18.5%, 0.1%).

New check `npm run filmgrid`: milk held a sixth of a second on 512, the film's tiles with a checkerboard
75.4% before and 0.0% after, and its reach against a 256 plate's 0.78 before and 0.95 after.

The same film is laid by every look with milk or glycerine in it: Galaxy, Jellyfish Bloom, Roy,
Milk Marble, Macro Bead, and the looks laid over Poster, 1969 (Gel Tiles and a moiré look).

Pool Depth rang for a second reason once that was fixed (72% of the film's tiles still): the film's
pull heaps the water and the heap's weight slides the film back, two steps each steady alone. There
the share is less (0.15) and the gravity step's cap is 0.06, from 0.12: 0% after. No look opens with
Pool Depth up, so this is a hand-set plate's.

## Found
- **59-20f** (M, open): Poster, 1969 has the solver's own checkerboard in it (shipped by this entry).
- **59-20h** (S, open): with Pool Depth at 1 mm on a 512 grid the film now spreads about two-thirds as
  far as the same steps taken finely enough would carry it (a CPU model of the kernel).
- **59-20g** (M, open): above 512 the pour film spreads slower than it should. A 1,024 plate asks for
  437 sub-steps and gets 48; a CPU model reaches about 60% as far in two seconds as a 512 plate's
  full count. It no longer rings. A film stepped on its own coarser grid would cost less and reach
  right.
