# 13-native-120d: does the app step a 512 square grid as fast as a browser?
Need: mac
Mac: mbp
Item: 13-native-120d
Run: npm run dawnplate -- --app --page --sim 512
Run: npm run dawnplate -- --app --page --sim 512 --no-build
Waits: 13-native-120d. From each run: the line "grid pinned at 512²" (the engine's steps a second, the rate it was asking, the grid and scale its status names, the solver's ms a step), and whether the first page-mode line passed (it drew and the lane answered: the old first row "never drew 120 WebGPU frames")
Added: 2026-12-25

The item's numbers (thirty steps a second in the app against Chromium's sixty-one at 512², at
about twice the GPU time a step, and a first row that never drew) came from one hand run on the
Air in November: the page's plate in the web view, by a scratch script that is not in the
repository. The show's engine has since moved to the helper on Dawn (13-native-6b), so the same
run today would measure an engine a show no longer plays. `--sim 512` pins the grid through the
page's own `?sim=` and prints what the helper's engine made of it, so the repeat is one command.

How to read it:

- **About 60 steps a second, asking 60**: the gap is gone with the web view's engine. Close the
  item with the two runs' numbers in the log.
- **About 30, asking 60**: the engine cannot keep up at this grid in the app. Compare `simMs`
  with a browser's at the same grid (`npm run dawnplate -- --web --grid 512` prints Chromium's
  step time on the same Mac) to tell a slower step from a starved one: a step that costs the same
  but runs half as often points at how frames are asked for (the frame clock, frames in flight),
  not at the solver.
- **About 30, asking 30**: the step rate was lowered on purpose. That is the governor's step
  rate, which `?sim=` does not pin (it pins the grid and turns the rung's governor off); look at
  what it read as frame time in the helper (`src/lib/governor.ts`, `stepRate`), where a frame's
  time includes the wait for the app to ask.
- **"THE PIN DID NOT HOLD"**: the page's setting did not reach the helper; the numbers are for
  the grid the line names, and the pin is the bug to fix first.

On the Air the same command gives the row the item was measured on; run it there only if the
MacBook Pro's reading leaves a gap to explain.
