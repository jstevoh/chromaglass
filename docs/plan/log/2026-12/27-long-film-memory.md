# 54r-1n-x: WebKit's GPU process ran out of address room, and live play was heading there too

Ships: none

Two four-minute films at 2560x1440 ended with "the GPU was lost during the render", 220 and 266
seconds in. Both crash reports of WebKit's GPU process stop in `wgpuComputePassEncoderSetBindGroup`,
growing a table with no address room left: about 9.2 GB spread over, with memory to spare on the Mac.
The question was whether hours of playing reach what four minutes of filming did.

**The cause is WebKit's.** It writes the number of every command encoder on every texture view that
encoder used. Buffers and textures take the number off when the GPU has done the work; a view does
not, because `TextureView::setCommandEncoder` never tells the encoder about itself (read at the tag
the crashed WebKit was built from; its main branch has it right). So a view that is kept grows by one
number a picture, in tables that double, and we keep ours for good (`groupCache.ts`, the solver).

**The fix.** On WebKit alone, a bind group or a pass's target view is made again after 256 to 511 uses,
over the same textures, and the old one is let go with its lists (`src/gpu/viewRenew.ts`). It reaches
the Mac app with the first native build cut after this merges.

Which code a show runs: the released app plays the Metal plate, whose helper is Google's Dawn and
none of WebKit's WebGPU. The page's plate is what it falls back to, and what a browser and every Song
film use.

Measured on the MacBook Pro, 12-27, four minutes each on Lava Pop (`npm run gpugrow`), room being
the addresses the process has spread over:

| | pictures | room, MB | in use, MB | most uses of one group |
|---|---|---|---|---|
| page plate, before | 17,282 | 1047 to 1826 | 783 to 904 | 77,503 |
| page plate, after | 24,586 | 991 to 999 | 784 to 786 | 509 |
| Metal plate, as a show plays | 25,377 | 438 to 654, all of it in the first 35 s | 1321 to 1550 | none |

Before, the room jumped at about 4,100, 8,200 and 16,300 pictures, by 81, 180 and 502 MB. Carried on
at that doubling, one look left on would reach the ceiling in something like half an hour to an hour
(an estimate, not run). The three-hour soaks did not, most likely because each change of look lets
views go; that part is not proven.

The same four-minute film at 2560x1440 then finished, once, on a Mac busy with other work (load 9 to
25): 14,400 pictures in 608 s, no crash report. Room went from 1182 to 1432 MB, and by 4 MB over the
last 6,000 pictures (0.8 MB per 1000 over the last 9,406; the bar is 5); in use, 820 to 974 MB. Its
3,160 groups were made again 44,748 times and none had more than 511 uses.

Checks: `npm run viewrenew` drives the module for 14,400 pictures against a stand-in that keeps its
books as WebKit does (longest list 14,400 before, 450 after); `-- --lab` steps the solver in two pages,
one making its groups again after one or two uses (707 renewals in 12 steps), and the dye and velocity
are the same to the bit. `-- --plate` does it with the drawing too, on a Mac: 907 renewals over 12
pictures, and dye, velocity and picture the same to the bit. Six faults put in on purpose (never
turned on, counting only, a later limit, a view made without its description, the first target only,
some groups left out) each turn the first one red.

## Found

- **54r-1n-x1** (M, open): WebKit also ends its GPU process when a command buffer is not finished three
  seconds after it was handed over ("command buffer did not complete within 3s timeout"), waiting
  included. Three films died of it on 12-27 after 1,106, 110 and 1,253 pictures, with room to spare,
  on a Mac at a load of 15 to 80 from other work; live play at the same load did
  not. The live page comes back from it (54r-4) and a film does not: it should carry on or start
  again by itself. The Metal plate has no such timer.
- **54r-1n-x2** (S, open, after the shows): take `viewRenew.ts` out once the oldest WebKit the app
  runs on has the fix (`trackEncoderForTextureView` in WebKit's `TextureView.mm`). `npm run gpugrow --
  --arms live-keep --seconds 240` says when: its control line fails on a WebKit that is mended.
- **54r-1n-x3** (S, open): a film's page makes about 3,100 bind groups where live play makes about 400.
  They cost it about 190 MB once. Find what makes them.

## Notes

- **54r-1n-u**: the three-hour soak of the week of 01-10 plays the page's plate as it is written. The plate
  a show plays is the Metal one, which has never been run for hours. The page's plate has two such
  runs already, so `--show --metal` is the more useful three hours, or 54r-1n-s2's run on the wall.
- **54r-1n-s2**: four minutes of the Metal plate stood still from 35 s on, which is not hours.
