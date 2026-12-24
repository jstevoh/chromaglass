# 13-native-1h: the projector wall fed by the Metal plate, read on the MacBook Pro and the projector
Need: mac
Mac: mbp
Item: 13-native-1h
Run: with 13-native-6b-27's fix in the tree (the helper opens on this Mac only with it), `swift build` in mac/, then under maclock `CG_DAWN_NODE=$(bash mac/dawn/build.sh | tail -1) npm run macshell` and read the `plate walls, the app:` lines. Then a plain launch on a fresh data folder with the projector plugged in: Send the show to the wall from the palette, let it run two minutes, read the app's `metalProjector.stats` (surfaces, size, presented, dropped, GPU errors) and the plate's report (`busyWaits`, frames a second), take `screencapture -x` of both screens, then change the projector's mode (System Settings, or pull and replug the cable) and read the state again.
Waits: every `plate walls, the app:` line green (fed by the plate, no tap, nothing through the frame door, the wall's surfaces within 2 px of the wall's own pixels (since 13-native-1h-2; of the plate's box before it) and every frame's engine canvas at three quarters of them each way or more, at least 10 presents a second, no GPU error, lit). On the projector: the wall lit and sharp to the eye beside the web view's wall (`CG_METAL_PLATE=0`), frames presented a second and dropped for both, `busyWaits` not climbing (13-native-1h-4), highlights on an SDR projector judged against the laptop (13-native-1h-5), and after a mode change the wall still filling the screen at the new size and rate.
Added: 2026-12-24

Read once on 2026-12-24 (the log entry has the numbers): the wall is lit and fed by the plate, 53.6 to 55.1
new frames a second on the 60 Hz projector, no GPU error, `busyWaits` 0. Seven of the eight app lines were
green. What is left:

- The size line was red on the line's own mistake (it read the hidden song caption canvas as the plate's
  box). The bar now reads `#liquid-canvas`; read the eight lines again on this fix.
- `npm run macshell` read 360 of 375 with the projector plugged in. Fourteen red lines are not the wall's
  (13-native-1h-14). Run the same on the base with the projector in and say which are this change's.
- The laptop's plate was black in the captures while the wall was up (13-native-1h-13): three captures in
  one job (the plate's own window, under the page with no wall, under the page with the wall).
- The mode change, and the eye beside the web view's wall, were not read.
