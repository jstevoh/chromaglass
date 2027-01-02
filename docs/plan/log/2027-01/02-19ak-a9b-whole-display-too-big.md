# 19ak-a9b: a lens turned on in the cloud no longer ends the GPU

Ships: 19ak-a9b, 34a-10o

On software WebGPU (a cloud session, GitHub's Linux runners) the GPU process ended with signal 11
about twenty seconds after any lens or cartridge was turned on. It was written down as a fault of
the lens's pass. It is not: with the lens's module and pipeline never made the process still
ended, and film stock alone, or `?lean=0` with no effect on, ended it the same way.

**The cause is the plate's whole display.** The opening draws with a lean display, compiled for
the effects the look can reach. An effect with a pass of its own makes the plate draw into a
texture, and for that the plate fell back to the whole display, which holds every effect.
SwiftShader's compiler allows one program 524,288 bytes of stack. A debugger stopped at the test of
that limit read 634,392 for the whole display and 274,104 for Classic's lean one. Past the limit the
compiler notes an error nobody reads and hands back no program, and the draw calls address zero.

**Who it reaches.** Only a browser drawing WebGPU on the processor. Macs, Metal, phones and any real
GPU compile the whole display with their own compilers and are unchanged by this.

**The fix.** On a SwiftShader device the plate asks for a lean display widened to what its draws
have needed so far (`widerLean` in `plate.ts`, `wholeDisplayTooBig` and `maskOr` in
`displayLean.ts`), never the whole one. A harness or `?lean=0` that asks for the whole by name still
gets it. The same device no longer queues the whole display behind the show either: it is never drawn.

**The reading had a second fault.** The app hands the processor frames far faster than it draws them
(about one every two seconds): 920 submits were queued in the first seconds, and a lens asked for
then waited behind them, unbuilt after 100 s where it takes 12 s with a short queue. `?aheadwait=<ms>`
(`lib/framesAhead.ts`) lets a check hold the queue at `?ahead=2` on a renderer slower than a frame
a second. A show never asks for it.

| check, software WebGPU | before | after |
| --- | --- | --- |
| `npm run cartridge -- --live` | 2 ok, 4 failed | 13 ok, 0 failed |
| `npm run posttimed -- --only=lens` | 4 ok, 1 failed | 5 ok, 0 failed |
| `npm run leanmask` | 4 ok, 1 failed | 5 ok, 0 failed |

"Before" is this branch's checks with the fix taken out. The live check was tightened on the way. It
now holds the tunnel's picture against the plate alone over the same six seconds, on the phone as well as
the desk, and turns on an effect past the opening to see the widened display drawn. The timing check's
first four lines were all green while the GPU process died under them, so the lens's run has a fifth: the
page kept its GPU device and went on drawing. Its other four pages open with no window, where software
WebGPU loses its device as it presents whatever is drawn and the app makes another, so they are not asked.
The whole timing check reads 22 ok, 0 failed.

Both are now judged in the cloud: the live reading is an entry of its own in `scripts/checks.json`
(34a-10o), and the Mac reading for the lens's pass timing is closed. No phone version is owed:
nothing a person sees or touches changed, and the live reading opens the phone too.

## Found

- **19ak-a9b-1** (M, open, bug): **`leandisplay` cannot pass on GitHub's Linux runners.** It has to draw the whole display to compare with, so it loses its GPU at the first one: both shares have been red in the nightly sweep since 2026-12-23 (the last green is dfee113, the first red 0a7c128, #2002, the wide blur's texel-dense Gaussian, found by a bisect over 17 merges). On a Mac it passes. Either run it on a Mac only, or bring the whole display back under the limit, which means at least 17% less stack than it asks for now.
- **19ak-a9b-2** (S, open): **`lookstills` draws the whole display on purpose** (`scripts/lookstills-entry.ts`), so it loses its GPU in the cloud for the same reason. Draw it lean there and say so on the sheet.
- **19ak-a9b-3** (S, open): **a lean display can outgrow the limit too.** Classic's is 52% of it and each effect adds about 9 KB on average, so a look with some thirty effects on at once would end the GPU process again on software WebGPU. Nothing measures a look's stack; the heaviest looks opened once in the cloud would say.
- **19ak-a9b-4** (S, open, bug): **`npm run opening` throws on main** after its (f) lines, "Cannot read properties of null (reading '0')" in `layPlate`: `lay.ts` reads `dropMoveRef.current` since 28adb30 (#2646, 57-70) and the harness's own boxes hold null there. Nothing in the app; its lines after (f) have not been read since.

## Notes

- **34a-10b**: the Mac reading is now the picture at full size on Metal only; the cloud judges the rest.
- **19ak-a9**: the lens's pass is seen timed in the cloud (1 of 1).
