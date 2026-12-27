# 52-13a-8: the kernel timer's readings at 768² and 384², and on the MacBook Pro
Need: mac
Mac: any
Item: 52-13a-8
Run: npm run stages -- --kernels --grid 768 --seconds 14 --looks classic,oil-and-water,milk-marble
Waits: 52-13a-9, 52-13a-11 and 52-13a-12 are sized on one reading (the Air, 512², `docs/plan/log/2026-12/27-52-13a-8-kernel-timer.md`); 53-59 and 53-60 are to be closed or kept on the 768² reading
Added: 2026-12-27

The Air's reading at 512² is in the log entry. Still to read with the fixed timer (`09831f7` or later; it needs `npm run build` first and takes about a minute a grid):

- the Air at 768² (`classic,oil-and-water`) and at 384² (`--grid 384 --looks classic,oil-and-water,milk-marble`), the grids a show on the Air really runs;
- the MacBook Pro at 768² and 1024² (`--grid 1024`), the same looks.

For each look write down the substeps line, the split and whole step, the pace, the drawing, and the kernels over 2% of the step. Milk Marble is in the list because the reading taken before the timer's bind fix put `marangoniFlux` at four fifths of its step in 55 passes, which wants confirming on a clean run.
