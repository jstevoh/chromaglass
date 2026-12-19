# 13-native-7: the Dawn plate's frames timed by the display's own clock

Ships: 13-native-7

This ships part of 13-native-7: the Dawn plate's frame clock on the wall's `CAMetalDisplayLink`. EDR/P3 out stays with 13.8, the projectors' own links with the projector lanes.

The helper drew a frame when the app's `draw` line reached it and gave the engine `performance.now()` at that moment as the frame's time. A page's `requestAnimationFrame` gives the time of the refresh the frame is for, so the gaps the engine reads (the draw gate's refresh guess, the governor's pace, every `dt`) are whole refreshes; the helper's gaps were a refresh plus the pipe's trip and the main thread's wake, jittered by both. The app also asked from a `CADisplayLink` on the main thread, beside the web view's own work, not from the link the wall presents on.

Now the wall exports its display link's ticks (`CGMetalWall.onRefresh`, called on the link's own thread with `targetPresentationTimestamp` and now), the app asks from it on a queue of its own, and each ask carries the refresh it is for (`vsync`) and when it left (`sent`), both on the app's media clock. The helper's `scripts/dawnplate-clock.mjs` maps them onto its own clock by the quickest trip seen (min of arrival − sent: the clocks' offset plus the shortest trip, a constant once found) and holds the frame time back by one refresh (more if an ask ever names a refresh further ahead), so a time is never ahead of the frame's arrival, never runs backwards, and steps by whole refreshes. `drawn` returns the time used (`ts`), and the app's report counts its gaps against the refresh (`frameClock`). `--clock view` keeps the old main-thread link and unstamped asks, as the control.

`npm run dawnplateclock` (new, node, logic shard), made asks with trips jittered 0.2–3 ms, wakes jittered, 15% of refreshes skipped:
- 120 Hz: 100.00% of 1930 gaps whole refreshes after the first second, 0 short, period 8.333 ms found, 8 moves of the mapping; 60 Hz: 100% of 982, 4 moves.
- control, the same asks unstamped (the old arrival time): 30.2% (120 Hz) and 32.2% (60 Hz) whole (bar < 90%).
- a fixed trip: every time exact (worst 4.9e-12 ms); a draw 40 ms late keeps its refresh's time (41.9 ms behind arrival); an ask two refreshes ahead once: one gap off the grid, then whole again; none ahead of arrival, none backwards.

`npm run dawnplate -- --app` prints a new frame-clock line from the app's report (bar: 95% of the gaps between the times handed to the engine whole refreshes of the link's own targets, none under half a refresh) with frames a refresh and paint-to-light beside it; `--clock view` is the control and its line must fail that grid (under 90% whole, or some short). The MacBook Pro's numbers (fps and paint-to-light, 512/768/1024², wall against view) are owed: docs/plan/needs/13-native-7-display-clock-mbp.md. None of the Swift or Objective-C builds in the cloud; CI's native job compiles it. `npm run enginehelper` in a cloud session without Mesa's Vulkan: 14 ok, 16 FAIL on `no-adapter`, the same 16 on main and on this branch (the lane-only lines all pass).

## Found
- **13-native-7b** (new, S, N): the Mac line grades the times the helper hands its engine against the link's targets, not what the engine makes of them. In page mode, read the engine's draw gate through the lane's `read` (`app.report()`'s `drawGate`: `refreshMs`, drawn and skipped by source) and set the bar on its refresh (within 1% of the link's) and on none skipped as a second frame in one refresh (a check-skeptic finding).

## Notes
- **13-native-6a-2b** (the shared fence) slips: a fence the wall can wait on across processes needs Dawn's `SharedFence` exported as an `MTLSharedEvent` the app can import, which crosses the process line only as a mach port or over XPC, so it waits on 13-native-6a-1, and both need dawn.node rebuilt on a Mac (`mac/dawn/build.sh`). Not buildable from a cloud session; no visible change on its own.
- **13-native-6a-1** (mach ports) slips with it: plumbing, `IOSurfaceCreateMachPort` sent over a bootstrap-registered port in place of `kIOSurfaceIsGlobal`, which still works on macOS 27.2.
- **13-native-120c** (133.5 fps on a 120 Hz screen) is the web view's page counter, not this path. On the Dawn plate the app asks at most once a refresh, so frames a refresh is printed, not a bar.
