# 50e-7: the second half handed only what it reads, and every carried value read by some picture

Ships: 50e-7f, 50e-7g

50e-7b cut the display into two real halves and left two loose ends. The second half was handed
values it never used, so the only cut a device could carry was a lopsided one; and the pictures that
prove the halves never opened the branches that read 13 of Classic's 29 carried floats.

**50e-7g, the carry.** Four changes, all in what the text says and none in what the shader does
(`displayCarry.ts`, `displayReads.ts`):

- a value crosses by the floats the second half reads of it, followed through calls and struct
  members, not whole;
- a value the second half can work out from what it already has is worked out there, with the
  statements that wrote it before it was read, not only when it was written once;
- a sum of several carried values that nothing changes in between is done in the first half and
  crosses as its answer;
- a cut whose second half already samples sixteen textures is no cut, because the carry needs one.

Classic's best cut a device can carry (32 floats) goes from statement 90 of 101, 26 floats,
77.4 / 11.8 KB, to statement 78, 31 floats, 58.2 / 43.8 KB. The even cut needs 43 to 47 floats where
it needed 60. Most looks land between statements 76 and 79; six stay lopsided (Mushy Mushy the most,
86 of 103, 81.7 / 40.9 KB).

Timed (`npm run wgsl -- --time`, software WebGPU, Classic, medians of four rounds, against the one
display):

| Cut | Larger half, before | Larger half, now | Both at once, before | Both at once, now |
|---|---|---|---|---|
| The best a device can carry | 0.86, 0.98, 0.91 | 0.54 | 0.94, 0.94, 1.03 | 0.75 |
| The most even, timing only | 0.45, 0.42, 0.53 | 0.46 | 0.73, 0.69, 0.71 | 0.70 |

**50e-7f, the inputs.** `npm run halves` now also turns each carried float under the second half's own
picture. Every one of the 54 names a cut carries changes some picture, bar four that cannot, each
listed with its reason. Two new sets of inputs open what noise left shut: the film above the stack and
behind it, the bubbles, the ring light's wall share, the moire sheets. Wall share went from 1 distinct
value to 998, and `OUTPUTS_VARY_MIN` from 2 to 3. 75 displays cut, 18 pictures, 1,327,104 values,
0 differ, 496 of 496 carried floats back as sent.

`npm run halvestext` is new and runs on every pull request: the carry's rules on a display of a dozen
lines, held to answers worked out by hand. Each rule was broken in turn and one or more lines went red.

## Found
- **50e-7h** (S, shipped here, bug): `npm run halves` never finished on GitHub. Main's first nightly
  run of it was stopped at its 20-minute timeout, so the lab part was red. It drew in one browser, one
  picture after another; it now uses four side by side and takes 2 min 18 s to 2 min 30 s in a cloud
  session with twice the pictures' work.
- **50e-7i** (S, open, idea): the light left after the dye (`dyeThrough`, three floats) is carried in
  every cut and always written over before it is read, inside a function the second half calls. A rule
  that follows the order of writes inside a called function would drop it and let some looks cut one
  or two statements more evenly. Worth doing only if 50e-7d says the halves pay.

## Notes
- **50e-7** The advice to close it (this morning's entry) no longer stands on the cloud's numbers. The
  larger half builds in 0.54 of the one, under the bar; both at once, which is what the bar asks, in
  0.75, over it, on an adapter that builds a pair in 1.69 of one. The Air builds a pair in 1.13, so
  both halves should land near 0.6 there. 50e-7d decides, and its needs file has the new numbers.
- **50e-7** One more cost, seen once and not repeated: this adapter does most of its compile at a
  pipeline's first draw, not when it is asked for. On one unsalted round with the first draw counted
  the larger half was 0.71 of the one. `--time` counts the asking only.
- **50e-7** Constant folding does not cross a cut. The glasses' gap is read as `hi.z * 0.06` and used
  times 66.66667; one shader folds the two, two shaders cannot, and 437 of 73,728 values moved by up
  to 1.2e-7. The check draws that one constant as 0.0625, whose product is exact.
- **50e-7e** Untouched: the whole display is still built and echoed but not drawn.
