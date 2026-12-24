# 13-native-6b-22: the rate of the plate under the page, the path a show plays, on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-22
Run: `swift build` in mac/, then under the job lock launch the debug app with `--dawn-plate <out.json> --from-page --under-page --seconds 20` (page mode never quits on `--seconds`: stop it after its second report, and read `<out>-waiting.json` if no report comes)
Waits: the shows on the projector (12-30 first), which play this path: `framesPerSecond` 100 or more on a `refreshHz` near 120, the wall's `presented` against `received`, `under true`, and a screenshot with the intro gone from the stage and the liquid drawing
Added: 2026-12-24

A normal launch of the app plays the helper's plate under the page (on by default since
13-native-6g), not the two-window arrangement 13-native-6b-22 was measured and fixed in. Under
the page there is one window and the Metal layer sits inside it, so the covered-window stall
should not apply, but nobody has read its rate on the MacBook Pro: on 2026-12-24 at `22bf706`
(plan log `docs/plan/log/2026-12/24-page-plate-window-in-front.md`) the helper's `open`
faulted 1.9 s after launch at 1326 x 684 surfaces, the helper stayed alive, and the stage stayed
on the intro with no liquid. That fault is 13-native-6b-27, whose fix merged later the same day
(`docs/plan/log/2026-12/24-plate-surfaces-held.md`, main at `777994e`), so take this reading on
a build of main from that commit on, and again once a fault at open takes the plate back
(13-native-6b-29). Read 13-native-6b-22b in the same run: whether the wall presents every frame
drawn when the plate is under the page.
