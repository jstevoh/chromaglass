# 47a-3a: Fine Edges, the closeup's dye born with its edges thin

Ships: 47a-3a

The owner on Macro Bead (2026-12-24): "needs more defined details, it's blurry". The closeup's fine dye (`src/gpu/fineDye.ts`) is born from the grid's dye every few seconds, so it was born with the grid's edge and only the flow's folding ever thinned it: a still bead or pool kept the grid's soft rim however fine the window.

A new dial, **Fine Edges** (`macroEdge`, 0 to 1, default 0, Macro section, MIDI learn, desks, the guide, the assistant's table). With it up a fine field is born through `sharpRead` (`src/gpu/wgsl/fineDye.ts`): the dye on either side of the point (the least and the most within a reach), where between the two the point lies on a smooth read of the grid, and the side it is nearer, through a tanh. The detail then holds the field to the grid's dye over three cells and not one (`FINE_WIDEN_WGSL`), or the grid's blur came straight back. Up to half the dial the reach is 2/256 of the plate and only what is plainly an edge is touched; from half to full it grows to 4/256 and a soft rim is taken as a body's edge. The least, the most and the steepest step are three maps over the plate, at most 256 cells across at any grid (`FINE_EDGE_ROW_WGSL`, `FINE_EDGE_COL_WGSL`), so a born texel costs twelve loads whatever the reach. At 0 nothing runs and the frame is the same bytes. No look wears it: the owner sees films first (47a-3d).

What the plan item assumed and what was measured: 47a-3 says the grid's edge is "a cell or two of numerical blur". Macro Bead played at the app's 512² (240 steps, the lab's solver and plate under Dawn in Node) has threads and bands that narrow, but the rims of its poured bodies are ten to thirteen cells of soft slope. A first form reaching two grid cells each way crisped the threads and left the rims: fine over coarse 1.47 at 0 and 1.45 at 1. Hence the reach as a length on the plate, and the dial's upper half.

Tried and dropped, in a toy on the CPU (a made disc, a slope, a thread, on a 48² grid read at ten texels a cell): a conservative compression flux run on the field every step broke the slope into rows of dots and an edge of 1.2 cells' blur into fingers within forty steps (half-way contour's roughness 0.10 to 3.2 texels); a backward heat step, the form taken out in 2026-11, raised a staircase edge's roughness from 0.33 to 0.40 to 0.47 texels; the remap through a smoothing spline brought it to 0.20, and the edge from 16.5 to 4.25 texels wide with the means over three blocks (16.75 with them over one).

Measured, all in a cloud session on software WebGPU (Dawn in Node on lavapipe, through a scratch shim in place of `scripts/lab.mjs`, because the lab's Chromium did not finish `finedye` in seventeen minutes there). The Mac's own readings are owed (docs/plan/needs/47a-3a-fineedge-mbp.md).

- `npm run fineedge` (new), dial at 0, a half, 1:
  - a disc's rim, a tenth to a half of its light: 2.25 px at 0, 0.75 px at a half and at 1 (0.33 of it, bar 0.5). A tenth to nine tenths: 5.25, 8.75, 8.75 px, the shoulder of 47a-3c.
  - the half-way radius's spread: 1.84 px at 0, 1.57 px at a half and at 1 (bar: no more than at 0 plus 0.5).
  - a soft blob between 0 and a half: 3 of 255 at the worst of 45957 pixels (bar 3).
  - dye over three cells each way against the grid's: median 0.006, nine in ten under 0.031 (bars 0.05 and 0.2).
  - after 60 stirred steps the steepest hundredth of the frame: 0.0880 born at 0, 0.1055 born at 1 (1.20 times, bar 1.1).
  - left out against 0: 0 bytes differ; the default is 0.
  - the reach on 256, 512 and 1024 cells: 0.00781 of the plate at a half, 0.01563 at 1; maps 256 cells.
- `npm run finedye`: 5 of 5 (stirred 1.048 to 1.075, still rise 0.000; median cell 0.022, nine in ten under 0.103).
- `npm run moldiff`: 5 of 5 (0.2 m dish 6 s `sx 69.01 um (0.40%)`; window off `1x diff=0`).
- `npm run wgsl`: checked 386 shaders.

## Found
- **47a-3a** (M): Fine Edges, a fine field born with its edges thin (`sharpRead`, `edgeDial`, the edge maps; `npm run fineedge`).
- **47a-3b** (M, open): a pour with a sharp front. Macro Bead's poured bodies have rims ten to thirteen cells wide on 512² because a pour is laid soft and its film spreads it by a linear diffusion, whose front has a tail. A real spreading drop has a front (the thin-film and Marangoni spreading laws have compact support). Fine Edges past a half draws that front where the grid's half-way contour is; the grid's own rim stays soft, so the 1x view and the closeup differ there. Give the pour's lay and the film's flux a front and the dial's upper half is not needed.
- **47a-3c** (S, open): the shoulder inside a sharp rim. With Fine Edges up a disc's rim goes from the ground to four fifths of its light in a pixel and the last fifth comes over the next cell or two (10-to-90 5.25 px at 0, 8.75 px with the dial up), because the detail holds the dye in any three cells to the grid's and the grid has less just inside its soft rim than a sharp disc would. It reads as a darker band inside the rim. Holding the mean over the reach and not three blocks, or scaling by the grid's dye sharpened the same way, would take it out; `npm run fineedge` prints the 10-to-90 to measure it.
- **47a-3d** (S, open): which looks wear Fine Edges, and how far. Macro Bead first, on the owner's yes after films from the Mac app at 0, a half and 1 (docs/plan/needs/47a-3d-owner-films.md).
- **47a-3e** (S, open): the edge maps are made for the whole plate each step the dial is up (two passes over at most 256² cells); only the cells under the window are read. Time a held closeup on the owner's Mac with the dial at 0 and at 1, and cut the passes to the window's box if it shows.

## Notes
- **47a-3**: the carried interface (a level set or a volume fraction per dye body, so an edge is never rebuilt from a blur) stays open. 47a-3a rebuilds the edge at each birth on the grid's half-way contour, which is where a carried interface would be to within the grid's own error for a thin edge, and is a picture of 47a-3b's front for a wide one.
- **47a-2**: `FINE_DIFFUSE_WGSL` is now in `FINE_KERNELS` of `scripts/wgsl-entry.ts` (owed since 47a-2a), with the three new kernels.
