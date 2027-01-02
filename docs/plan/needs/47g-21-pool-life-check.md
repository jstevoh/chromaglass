# 47g-21: a shallow pool's life is its surface, not a clock
Need: check
Item: 47g-21
Run: `npm run poolkeep -- --owed=hill,water,rest`
Waits: the build, against this check, in `src/gpu/fluid/layer.ts`, on top of 47g-20 and keeping its 2^-20 depth step (the fine-pool work, 47g-11 and 47g-15, is held behind it); then the owner's eyes on a real GPU
Added: 2027-01-02

`npm run poolkeep` is written and red on `main`: eight lines owed, five held. A pour's heap is
dropped with the pool when the levelling clock runs out (0.377 mm at 120 s on a 0.1 mm pool,
0.270 mm at 7.7 s on 1 mm), and a level pool costs a step the layer's whole solve (23,375
workgroups at 128 cells, where the plate with no pool is 13,830) until then.

What passes it: the layer stays live and handed to the plate while it is uneven or deeper than its
rest, stops being solved once it is level, and is woken by a pour, a film or a pull with the pool
as it stood. What does not: a longer clock (the hill line), a pool frozen at the clock's end (the
pace line), a layer that never stops (the two `rest` lines), a wake that lays the pool afresh (the
drop and film lines), a layer that only rests (the uneven pool). How level the pool is has to be
read on the GPU, without a readback in the frame, and the quiet pool has to cross a grid move as
it is: the build adds that line to `npm run regrid`.

The build takes `hill`, `water` and `rest` out of `--owed` in `scripts/checks.json`, adds a mutant
to `scripts/mutants.json` that puts the clock's drop back, and deletes this file.
