# 46e-6: the governor's replay lets a second frame wait on the GPU, as the Mac app does

Ships: 46e-6, 46j-4e

What was reported. Through the replay's loop at 144 Hz, a dense plate that draws in 8 ms and steps
in 7 gave sixty steps a second up at 4.0 s, "dropping". The item read it as one stray miss counted
in the opening and asked for the frame it was.

What was found. No frame is to blame. The replay ran the GPU one frame at a time and held the loop
for whole refreshes, a shortcut 46e-2 already names. At 144 Hz a 15 ms frame then takes three
refreshes, 20.8 ms, and a step is due every 16.7, so the plate falls behind on every frame: 44
frames a second over the first 4 s. For that machine the governor is right to give sixty up. But
the Mac app, which plays the shows, is not that machine: since 13-native-1c its gate lets a second
frame wait on the GPU while the first is worked on (`FramesAhead`), so 15 ms of work costs 15 ms.
The web page and Electron put no cap on the frames waiting. What Chromium does about a queue by
itself is not modelled, so the lines below are about the Mac app.

What changed. `replayAt` in `scripts/rungs-120.mjs` takes a `depth`, and above one it runs the
app's own `FramesAhead` gate, and the lag probe the governor hears, over a GPU that does one job after another. The one-at-a-time lines
are as they were. The new lines are in `scripts/rungs-inflight.mjs`, 180 s each:

| plate | screen | one at a time | a second waiting |
|---|---|---|---|
| dense, 8 + 7 ms | 144 Hz | gives sixty up at 4.0 s | keeps it, 73 frames/s, none skipped |
| dense, 8 + 7 ms | 120 Hz | keeps it, 60 frames/s | keeps it, 73 frames/s |
| Poster, one frame in eight slow | 60 Hz | gives sixty up at 4.0 s | keeps it |
| Poster, one frame in eight slow | 120 Hz | gives sixty up at 4.0 s | keeps it |
| Poster, one frame in eight slow | 144 Hz | gives sixty up at 52.6 s | keeps it |
| too heavy, 13 + 11 ms (control) | 60, 120, 144 Hz | gives it up | gives it up at 4.0 to 4.1 s |

So the governor needed no change, and what the item saw was the replay's fault. `npm run rungs`
went from 279 to 288 lines, all green, with no old line's input or bar changed.

For 46e-2, `npm run stutter -- --stamps FILE` now records a minute of the bare screen's refreshes
and each look's own while it plays, and `npm run rungs -- --stamps=FILE` replays the governor on
them at both depths and with no cap. It records in a window, because headless Chromium runs a
60 Hz clock of its own on any screen. Run whole in a cloud session, against a virtual display, the
command read 60.00 Hz for 60 s, scatter ±0.050 ms, none missed, then went red on the first look, which
draws nothing there within a minute for want of a GPU. The owner's 120 Hz screen has not been recorded.

46j-4e needed no code. It asked whether `commit` falling outside the inlining budget in
`stepBubbleMerges` costs anything. It does not: `npm run eargc` is 33 of 33, and the field that
merges on every step makes 137.8 bytes a merge at the normal budget and 137.8 with everything
inlined. Reopen it only if `commit` moves onto a path that runs for every pair of bubbles.

## Found

- **46e-8**: Classic on a 144 Hz screen gives up steps and grid where drawing fewer frames would do.
  With a second frame waiting, the replay draws Classic at 143 frames a second and steps it at sixty,
  which is 1261 ms of GPU work a second, so the lag passes two refreshes and the governor goes to
  512²@1 at 30 steps/s at 4.0 s and to 384²@1 at 8.5 s. One at a time, fewer frames are drawn and it
  moves nothing. Between 60 and 143 frames a second there is a rate that fits; the draw rate should give
  way before the step rate does. Only the replay has seen it; no 144 Hz screen is in use here. S.

## Notes

- **46e-2**: stays open for the recording. The replay takes a second frame in flight and a recorded
  screen; `docs/plan/needs/46e-2-screen-stamps-mbp.md` is the Mac run that makes one.
