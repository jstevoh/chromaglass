# 13-native-6b-22: the rate of the plate under the page, the path a show plays, on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-22
Run: `swift build` in mac/, then under the job lock launch the debug app with `--dawn-plate <out.json> --from-page --under-page --seconds 20` (page mode never quits on `--seconds`: stop it after its second report, and read `<out>-waiting.json` if no report comes)
Waits: the go or no-go on the Metal plate (2027-01-13) and the shows on the projector after it, which play this path: `framesPerSecond` 100 or more on a `refreshHz` near 120, the wall's `presented` against `received`, `under true`, and a screenshot with the intro gone from the stage and the liquid drawing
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

Asked again 2027-01-02 (plan log `docs/plan/log/2027-01/02-13-native-6b-22d-plate-read-whole.md`).
The plan's Risk 3 still quotes 4.2 to 4.5 frames a second with the page. This path last read 118 a
second, on 2026-12-25 (`docs/plan/log/2026-12/25-mbp-readings.md`); the 4.8 a second beside it
was the two-window path on a build of `0ea4fc01d`, ten commits before the one that floats the
plate's window (`02d5bbf20`), with another build of the app in front. Neither path has been read
on `main` since. So take this run and the two of `13-native-6b-22-page-plate-rate-mbp.md` in one
sitting, on one build of `main`, with a run without the page beside them (`--dawn-plate <out.json>
--seconds 20`): four arrangements, each with its `framesPerSecond`, its `refreshHz` and the wall's
`presented`, `received`, `skipped` and `repeats`. If the wall presents fewer than 99 a second with
the page (13-native-6b-22b: 63 and 75 a second against 99 without it, read before the wall's queue
held two), run the in-front and the under-the-page arrangements once more with `--in-flight 1`,
which tells two frames answered inside one refresh from a frame the wall had in time and did not
show. Take it on a charger that keeps up: on 2027-01-01 the MacBook Pro lost charge on an 8 W and
then a 35 W adapter while `pmset -g batt` said AC Power (`ioreg -rn AppleSmartBattery` has
`IsCharging` and the sign of `Amperage`), and a low battery changes a frame rate.
