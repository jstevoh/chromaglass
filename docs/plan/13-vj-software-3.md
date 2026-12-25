# 13. ChromaGlass in popular VJ software (continued)

Part 3 of 5 of §13; it begins at "The Mac app on Metal". The section starts in `13-vj-software.md`.

The open native-app items on the launch path (tier N) are in [`60-native-app.md`](60-native-app.md) since 2026-12-24.

**The Mac app on Metal, as much as possible (the owner, 2026-12-08: "I want things running
locally on metal as much as possible").** Re-planned the same night, with the launch show
moved to 2027-01-23 (the owner, 2026-12-09; on 2026-12-17 back to 2027-01-19) and about a week more offered for Metal, held in
reserve. What was measured first, on the Air (M4), 2026-12-08, by scratch benches that use
no app code, kept beside the plan's notes (`~/cg-scratch/metal-replan/` on the Air): a chain of
dependent 5-point sweeps over a square grid, 100 and then 400 dispatches, timed on the GPU's
own clock and fitted as a fixed part plus a cost per dispatch.

| µs a dispatch | 256² | 512² | 768² | 1024² |
|---|---|---|---|---|
| Metal, serial encoder (what WebGPU's Metal back ends use) | 14.1 | 22.4 | 25.5 | 46.1 |
| Metal, concurrent encoder with barriers | 8.4 | 14.9 | 27.9 | 48.8 |
| Chromium's WebGPU (Dawn: the Electron app) | 14.6 | 20.1 | 28.2 | 51.6 |
| WebKit's WebGPU (the native app's web view) | 1.4 | 12.9 | 25.5 | 57.7 |

A step of about 370 dispatches at 768² comes to 9.4 ms in Metal, 9.5 in WebKit and 12.6 in
Chromium (measured, this chain, not the solver). WebKit's 1.4 µs at 256² reads below Metal's
own and is not believed until it is rechecked (its fixed part came out at 1.3 ms, so it may
time the pass differently). MetalFX on the same M4, GPU ms a frame (measured): 1920×1080 to 3840×2160
spatial 1.75, temporal 3.15; 2560×1440 to 4K 1.78 and 4.64; half the laptop's Retina to all of
it 1.26 and 2.10.

So: **up to 768², the grids the Air plays, a dispatch costs the same through every door
within about a tenth**, because the step is limited by memory, not by who sends it; Chromium
adds about 2 to 3 ms a pass on top, and the native app's web view runs at Metal's own price.
On the Air a solver ported to Metal buys no speed. At 1024² the web view's dispatch (57.7 µs)
is a quarter above Metal's (46.1), about 4 ms a step of this chain: that is the M5 Max's
grid, so its rows decide 13-native-10. What the browser does cost is the plumbing around the GPU, and
that is where "on Metal" pays: when a frame is drawn (the page's animation clock, shared with
the desks), and the picture leaving the page. The Metal projector (13-native-1b) gets each
frame by a read through the CPU: on the Air 33 to 94 ms to map, 57 ms from paint to light,
28 to 39 frames a second presented (13-native-1b, -1f), worse than the web view's own
projector; NDI and Record copy the same way. Only the plate leaving the page (13-native-6)
removes all of those at once, so 13-native-6 moves up from "after the launch show" to now,
built beside Gate A and never in its way.
