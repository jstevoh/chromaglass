# 54r-1n-i: the liquid ring's keep reuses its GPU objects (the native app's per-look leak)

Ships: 54r-1n-i

The native app's WebContent grew tens of megabytes a look change and never handed them back
(54r-1n-h), which held the native cut. MacBook Pro arms at cd89ebb70, one-minute looks, WebKit
Malloc of WebContent: Classic with Lava Lamp 195 to 633 MB (about 36 MB a look), Ferro Paint
about 2.8 MB a look, Soap Film about 3 MB, no look changes flat. The grid move was ruled out:
with the grid pinned (sim=512, no moves) Lava Lamp still grew about 19 MB a look, and on Auto
the minutes with a grid move grew no more than the others. Chromium in the cloud stays flat.

The cause, found in the cloud with every GPUDevice create and destroy counted over a 15 s dwell
(scratch golook6): the liquid ring (engine/liquidRing.ts, 54r-4) keeps the plate small every
3 s so a lost device can come back as the same liquid. Each keep, `handOver(KEEP_GRID)` then
`readKept`, made about nine 256² textures and nine MAP_READ buffers (about 6 MB), mapped and
copied them out, and destroyed them all. The ring only has a mix to keep in Lava Lamp, so only
Lava Lamp churned: 13 buffers, 9 textures, 41 bind groups and 19 maps a dwell, against 4, 0, 7
and 3 with `&ring=0`. WebKit keeps the memory behind GPU objects a page makes and destroys (its
mapAsync copies a buffer into the web process, WebKit bug 273028), so a churn Chromium frees
became growth in the native app.

The change: `KeepPool` (gpu/fluid/keep.ts), a scratch arena on each solver, owned by its
disposer. A keep's textures are taken from it by kind and order, each with its own read buffer,
and the bind groups that write them are cached; `readKept` unmaps the pool's buffers instead of
destroying them, and a map that fails forgets the pool so the next keep starts clean. A move's
carry (`handOver(0)`) still makes and destroys its own, since a move happens once, not every 3 s.
Measured in the cloud, the same 15 s dwell on Lava Lamp: 4 buffers and 0 textures made (was 13
and 9), and three still dwells after it make 0 of either, with live buffers holding at 330 and
live textures at 104.

`npm run keepliquid` gains a sixth line: on a fresh solver, three keeps in a row, the first makes
textures and buffers and the next two make none; the control, a move's carry, still makes its
own textures, so a count that read 0 everywhere would fail. Measured on software WebGPU: the first keep
made 5 textures and 6 buffers, the next two 0 and 0, and the move 6 textures; all six lines of
keepliquid pass.

## Found

- **54r-1n-i** (S, shipped here): the ring's keep made and destroyed about nine textures and nine
  read buffers every 3 s in Lava Lamp, which WebKit kept; it now reuses the solver's scratch.
  The MacBook Pro LAVA arm at this PR's head is owed (docs/plan/needs/54r-1n-i-keep-mbp.md).
- **54r-1n-j** (S, open): the bead fold's bind group in `mixCarried` (inputs.ts) is still made
  per keep through kit's `bindGroup`; it is not a GPU memory object, but WebKit may keep its
  proxy too. Cache it if the LAVA arm still grows.
- **54r-1n-k** (S, open): a solver disposed while a keep's map is in flight (a grid move)
  destroys the pool's mapped buffer, so that keep rejects and the ring loses one moment, then
  keeps again 3 s later. Harmless, but the ring's age line will show one gap.

## Notes

- **54r-1n-h**: the grid-move suspect is ruled out (above). The solver park built for it is held
  on its own branch, unshipped, as a cut in rebuilds per grid move, not as the leak fix.
