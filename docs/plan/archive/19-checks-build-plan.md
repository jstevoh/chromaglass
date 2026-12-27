# Archive: 19. The checks, the build and the plan itself

The closed items of [`docs/plan/19-checks-build-plan.md`](../19-checks-build-plan.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 19k. One manifest of checks

- **19k-8** (E, S): **shipped**, the soap's two checks (`soap`, `soapbreak`) in a sixth Measure
  part `lab3`, since `lab2` ran 24:18 of its 25 minutes with them. Story in `docs/plan-shipped.md` §19k-8.
- **19k-9** (E, S): **shipped**, the browser part's last sixteen checks in a seventh Measure
  part `browser2`, cut at `applink`, which builds `dist/` for the ones after it. Story in
  `docs/plan-shipped.md` §19k-9.
- **19k-11a, shipped 2026-11-07 (#688).** `lab` was cancelled at 25:00 on both of #688's
  attempts, on the slow tier: the first in holeline at ten minutes, the second with all 11
  checks green in 24:34 (holeline 10:19), the job's own setup taking it past the limit;
  `lab3` ran 8:29 beside it. `sloshgpu` (2:33), `soapgpu --selftest` (0:53, beside the soap
  checks it controls) and `beadmask` (0:46) moved to `lab3`. With holeline in `lab4` since
  #690, `sloshgpu` and `beadmask` went back to `lab`, and `soapgpu` stays by the soap.
- **19k-11c, shipped 2026-11-13** (E, S). **`lab4` over its 25 minutes on the slow tier.**
  `glint` (47e, #833) and `bubbleair` had joined `holeline`, `encode --grids` and `shaderdials`
  in `lab4`, and on GitHub's slow ubuntu tier it was cancelled at the limit on two of the day's
  four PR runs (#842 and #835), no check failing: about 15 minutes of checks ahead of
  holeline's 11. `glint` moved to `lab9` (3:50 that day) and `bubbleair` to `lab8` (4:24);
  no bar, timeout or check body changed, only each check's shard in `scripts/checks.json`
  and the comment above `timeout-minutes` in `checks.yml`. The bound stays 25.
- **19k-15** (E, S): **shipped**, `ears`'s covered line holds each tick to the wall's ask
  before it (more than 250 ms after, EAR_ASK_HOLD_MS) rather than wanting none; red on GitHub's
  Macs on #718 and #734 at one tick each. Story in `docs/plan-shipped.md` §19k-15.
- **19k-20, shipped** (E, S): `ears`'s windows last until the runner has offered enough (30 frames, asks, page turns or level samples; 2 to 15 s), bars unchanged; the covered line counts asks against frames drawn without the ticks. Story in `docs/plan-shipped.md` §19k-20
- **19k-16, shipped** (E, S): `draftwall --frames` opened the wall before the show's first step, so its 8 s count of painted frames could end before the opening did (0 painted on 5 of 54 runs); it waits for the show now (docs/plan-shipped.md, 19k-16).
- **19k-18, shipped** (E, S): `lab2` over its 25 minutes on #802's deploy, twice, every check green; the moiré sheets' check moved to a part of its own, `lab9` (docs/plan-shipped.md, 19k-18).
- **19k-17, shipped** (E, S): `lab5` over its 25 minutes on every speed-hunt PR; the ink title's thin arms and the logo melt moved to `lab6`, and `inktitle` from `lab3` to `lab7` (docs/plan-shipped.md, 19k-17).
- **19k-12, shipped** (E, S). **The Mac's fifth shard over its 20 minutes.** After #655 (2 mm,
  whose rim and lens checks read 9x the steps) fifth's checks ran 18:45 on its PR, and on main's
  deploys 668 and 669 the job was cancelled at 20:20 with every check it reached green (668 also
  cancelled open at 19:27, a slow runner; 669 also read reds in oscout, ears and startup 1b, 19aa-7,
  each green on the runs either side). Before #655 fifth ran 17:14 and 17:48. `mirror` (85 s, the
  shard's last) moved to `show`, which ran 15:56 and 16:23 on those deploys; no bound moves. The
  same day deploy 667 was cancelled in `lab` at 24:30 of its 25, all eleven green: 19k-11 again.
- **19ak-65** — **Shipped** 2026-12-17, #1654 (`docs/plan/log/2026-12/17-19ak-65-mac-reds.md`). (S, shipped): the Mac reds new at edde3b3 (deploy run 50079397664), each dated
  by `npm run culprit --line` on its own Mac: flips and old reds, none from #1649 (the table above).
- **19ak-65b** — **Shipped** 2026-12-18, #1704 (`docs/plan/log/2026-12/18-19ak-65b-sensor-keeps-light.md`). (S, open): "A frame submits what it needs and no more" (46n, browser4) red on
  6bc42b9 only ("Poster flushed 24 times", at most 14 a frame). Culprit names #1700, which touches
  nothing it reads, and the line was red on 2 of the 5 deploys before its last green: it flips.
  Read Poster's flush count over ten runs before touching the bar or the code.

- **19ak-65c** — **Shipped** 2026-12-18, #1708 (`docs/plan/log/2026-12/18-19ak-65c-garden-lab-timeouts.md`). (S, open): the sensor's dim-light noise is scaled using the light the pixel
  received, which a real sensor does not know; it stands in for a camera's black clip and shadow
  noise reduction. Replace it with a real black-level pipeline that keeps the light's total
  where the light is still read (glare, bloom, defocus, the stock) and clips only at the
  display's encode, with `glarelight`, `irisbokeh`, `thinlens` and the owed black-slide line
  all held.
- **19ak-67** — **Shipped** 2026-12-19, #1799 (`docs/plan/log/2026-12/19-stagemode-reds.md`). (S, shipped here): main's 12-19 Stage mode reds after #1768, five causes, fixed in the app with no check changed.
  - 2026-12-19, #1810: the plate floor now has about 0.8% of room on a cloud session. A tray or hint that   grows by about 2,500 px² (one more 6 px row across the tray) takes it under 70% again on the   runner; measure with the check's URL (`?debug&look=classic&dpr=0.35`), not `/?`.
- **19ak-68** — **Shipped** 2026-12-20, #1827 (`docs/plan/log/2026-12/20-oscout-fold.md`). (S, shipped here): oscout timed out on the Sound dot since #1729 folded the header at 1280; the check now opens Status first, as a hand does.
- **19k-21, open** — **Shipped** 2026-12-20, #1829 (`docs/plan/log/2026-12/20-19k-21-inktitle-thin-split.md`). (E, S): **`inktitle -- --thin` sits on its 16-minute timeout.** On lab6 the
  check ran 7:29 to 7:53 on three PRs on the morning of 2026-11-13, then 12:23 to 12:32, then
  15:34, 15:40 and 15:57 on PRs that touch none of its code, and on #835's head it was stopped at
  16:00 mid-arm (`page.evaluate: Target page … closed` at `arm`, inktitle.mjs:582), which also put
  lab6 past its 21 minutes. The same software-WebGPU work doubling within a day reads as the
  runner, or as something merged to main that day costing SwiftShader more per step, not as the
  check. Find which: time the thin arms on main's commits from that day under `PW_WEBGPU=1`, and
  if one commit doubled it, fix that; if the runner, split the thin arms into two checks so each
  has room. Never raise the timeout to get green.
  - 2026-12-20, #1829: shipped as the split it named. Each part's timeout is sized to its own arms (flow 20   for 13 s of plate, still 13 for 8 s), as smear's parts were, not raised to fit the whole run.
  - 2026-12-21, #1843: lab6's inktitle `--thin` timeout on 1929 is the known flip at its 16-minute bound (culprit: red on 10 of the 15 deploys before its last green at 1927); the run was still reading frames when stopped. #1829's split owns it; nothing else in lab6 was red.

- **19ak-67e** — **Shipped** 2026-12-20, #1829 (`docs/plan/log/2026-12/20-19k-21-inktitle-thin-split.md`).: lab33 smear and lab6 inktitle run out of time on the cloud shard; #1651 splits the smear check.

- **19ak-66** — **Shipped** 2026-12-18, #1728 (`docs/plan/log/2026-12/18-mac-shard-reds-19ak66.md`). (M, Claude, shipped): the Mac-shard reds first seen at deploy 1772, each dated by
  `npm run culprit` on its own Mac; the three new breaks fixed (66a-c), the old ones filed (66d-h).
  - 2026-12-18, #1728: Mac readings of the three fixes are in needs/19ak-66-fixes-air.md and -mbp.md, read from this   PR's main deploy if its Mac shards finish first.

- **19ak-66a** — **Shipped** 2026-12-18, #1728 (`docs/plan/log/2026-12/18-mac-shard-reds-19ak66.md`). (S, Claude, shipped) take.mjs (plate, red since 1784): #1696's No sound chip (55-4) takes the grey
  Sound dot's place, and at the check's 1440 px window the header now folds to level 2 the
  moment T adds the Rec dot (1600 px stays at level 1). Folded, the Rec dot lives only in the
  Status list, so the check's first read of it timed out. The check now reads the dot where
  the header put it (bar, or the Status list opened and closed again) and asks "stopped" of
  both places. The empty-take note, a 4 s toast, is now waited for from the moment of the
  stop rather than after the header reads. Cloud: 9/9 (was a timeout on its first read).

- **19ak-66b** — **Shipped** 2026-12-18, #1728 (`docs/plan/log/2026-12/18-mac-shard-reds-19ak66.md`). (S, Claude, shipped by #1694) enginehelper.mjs (fifth, red on both Macs since #1684 added it): its clock
  control asked the 40-frame run's clock for 4x the 6-frame run's whole, start included, about
  3.8 at a steady step and never met (Macs: held 0.0059, bare 0.0118, run on 0.0453). This PR
  first fixed it by counting from the held clock; while it waited, #1694 (13-native-6b-8)
  rewrote the same line on main to read how far the clock gets from the steps (forty-frame
  clock at least 0.8 of the six-frame run's time a step, over at least twice its steps). When
  main was brought in (2026-12-20) main's line was kept whole and this PR no longer touches
  enginehelper.mjs.

- **19ak-66c** — **Shipped** 2026-12-18, #1728 (`docs/plan/log/2026-12/18-mac-shard-reds-19ak66.md`). (S, Claude, shipped) lenstypes.mjs 38q-1 control (open, red on every Mac read since #1655 moved its
  Classic render to Light Classic; first red 1743 at #1641): under Light Classic the 8-tap
  bloom wraps the colour in pow 2.2 and back, and Metal's pow does not round-trip to the bit,
  so a dim slide with no glow at all came back a level off on the Macs (SwiftShader exact).
  camera.ts now leaves a pixel alone when no light past the knee reached it. No bar moved;
  the check's line now prints the moved fraction itself. Cloud: unchanged picture by
  construction (SwiftShader's round trip is exact).
Old reds, red on every finished Mac read back to the dates given (not new at 1772):

- **19ak-66i** — **Shipped** 2026-12-21, #1864 (`docs/plan/log/2026-12/21-reload-steps-owed-19ak66i.md`). (S, Claude, open) in a cloud session on main of 12-20 a plain reload of the app
  takes 50-59 s to reach commit (scratch probe, two reloads of a settled classic plate, no take
  made), so take.mjs now passes its first 4 lines in cloud and stops at its 30 s reload. The
  12-18 cloud run of the same check reloaded inside 30 s, so something merged since slows the
  old page's leaving in software WebGPU. Find what holds the page on unload before giving the
  reload more time; the Mac's plate shard is take's home and its read decides.
  - 2026-12-21, #1864: tried and not the cause: `framesAhead` at 2 alone, no later submits, a device   destroyed on pagehide (no change), the take's video capture holding draws (R only stops the   take here). Not a regression of 12-18 to 12-20 either: 046fef2 already reloaded in 43 s; the   12-18 run that passed was lucky in where its frames fell.

- **19ak-69** — **Shipped** 2026-12-21, #1843 (`docs/plan/log/2026-12/21-19ak-69-main-reds.md`). (S, Claude, shipped): browser2's remotesongs check died at start since #1833 because its command ran esbuild's native binary through node; it now runs `node_modules/.bin/esbuild`.

- **19ak-70a** — **Shipped** 2026-12-21, #1859 (`docs/plan/log/2026-12/21-ci-diet-main.md`). (M, open): a deploy runs the lab and browser checks its merge reaches when they are at
  most a quarter of them; the rest wait for the nightly sweep.

- **19ak-70b** — **Shipped** 2026-12-21, #1859 (`docs/plan/log/2026-12/21-ci-diet-main.md`). (M, open): `sweep.yml`, every Measure part nightly and at the release train's cut,
  never cancelled, `culprit --reds` on a red.

- **19ak-70c** — **Shipped** 2026-12-21, #1859 (`docs/plan/log/2026-12/21-ci-diet-main.md`). (S, open): `deploy.yml`'s watchdog and its every-part `hosted` re-runs removed.
- **19ak-72** — **Shipped** 2026-12-22, #1974 (`docs/plan/log/2026-12/22-19ak-72-mac-app-retry.md`). (S, open): a pull request's Mac app job that GitHub cancels because it never got a
  Mac is asked for again by `macretry.yml`, up to three attempts, only at the open pull request's head.
- **19ak-66g** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-19ak-73-standing-app-reds.md`). (S, Claude, open) open grainedge: crashes "foam-light: too few edge and body pixels to
  measure" (grainedge.mjs:134) on every read back to 1620 (12-13): the foam-light picture
  changed under it, the check needs a frame with foam in it again.

- **19ak-73b** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-19ak-73-standing-app-reds.md`). (S, Claude, shipped here): the physics soap line's control, above.
  - 2026-12-23, #2050: grainedge check 4 is still red on Metal (least texture 0.179, stack-lava-star back).

- **19ak-73c** — **Shipped** 2026-12-23, #2050 (`docs/plan/log/2026-12/23-air-readings.md`). (S, Claude, open): "The liquid runs through the grooves in the glass" has been red
  on every run since its own PR (59-9, #1990, deploy 2062): line 7 volume 0.9135, fastest 0.499,
  on the Air. The check and the channels came in together, so the reading says what the grooves
  do; read it in the cloud (`npm run grooves`) before choosing the cause.

- **19ak-73d** — **Shipped** 2026-12-23, #2050 (`docs/plan/log/2026-12/23-air-readings.md`). (S, Claude, open): "The album's plate carries from song to song" red from deploy
  2062 on the Air and 2066 on the MacBook Pro (correlation 0.034, bar at least 0.6); suspects
  #1990, #1991, #1984, #1985, #1992, all of which change what it reads. Bisect on the Air.

- **19ak-74** — **Shipped** 2026-12-23, #2033 (`docs/plan/log/2026-12/23-night-sweep-reds-19ak-74.md`). (S, Claude, shipped here): the sort, above.

- **19ak-74e** — **Shipped** 2026-12-23, #2033 (`docs/plan/log/2026-12/23-night-sweep-reds-19ak-74.md`). (M, Claude, shipped here, the owner chose the condenser on 12-23): dark field on the clock glass. After the bend fix the cell
  middles still read 78 levels (bar 3), and the light rises steadily from a third of the way out
  to the corners (radial bins 0, 0, 16.5, 36.6, 58.7, 80.6, 103.4, 125.9, 140.4, 145.3): the dish
  itself is a liquid lens, its bend growing with the radius. Real, but a projectionist focuses
  the condenser through the dish, which takes out a pure focus term. Proposed: take the bend from
  the departure from the dish's rest curve (a condenser focused through the dish). foamlight and
  foamoptics read the same light (foamlight lights 83% of the dish under Dark Field; flat 41%;
  foamoptics with the fix: centre 13 px off against 3, optics-off azure 41.0% against 20%).
  Shipped as the condenser focused through the dish, above.
- **19ak-75** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-19ak-75-film-turn.md`). (S, claude): `npm run phone` stops on main (7047bbc) in the cloud: after
  phone.mjs:988 picks a bottle in More › Tabs, the half-height Tabs sheet stays up and
  covers the dock, so the tap on `phone-open-more` at phone.mjs:994 waits 60 s and throws.
  With the sheet closed first (a local trial only, not shipped) the run goes on to 192 ok
  lines and stops again at phone.mjs:310, landscape, where `phone-tool-magnet` never
  settles after its Amount opens. Decide whether a picked bottle should close the sheet
  or the check should close it, then fix the landscape stall. The portrait plate share
  (66% of 67%) is red on main too.

- **19ak-76** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-19ak-76-outwait-the-batch.md`). (S, shipped here): a batch over 30 minutes in the film lock costs a deploy its shard.

- **19ak-77** — **Shipped** 2026-12-24, #2105 (`docs/plan/log/2026-12/24-19ak-77-pr-reds.md`). (S, shipped here): pull requests carried reds that were not theirs: the main hold's mark, the iPhone app with no Mac, the Electron build.

- **19ak-78** — **Shipped** 2026-12-24, #2086 (`docs/plan/log/2026-12/24-19ak-78-sweep-on-time.md`). (S, shipped here): GitHub starts the nightly sweep's cron hours late.
  - 2026-12-24, #2106: a stood-down run no longer counts as tonight's sweep.
- **19ak-70e** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-main-checks-batched.md`). (S, open): a hand run of `deploy.yml` (and a `hosted` re-run) still runs every part,
  since `reach.mjs` treats any non-push event as a sweep. Rare now; worth a `parts` input if it is not.

- **19ak-74d** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-bubble-ring-outer-face.md`). (S, owner, open): bubbleround on the dish, ring 8.81 against the bar 8 (flat 11 of
  11, ring 5.65). The spikes sit 0.86 to 0.94 of the bubble out, flat and dished alike, a little
  higher dished (19ak-59, 38h-16c). With the bend fix the ring still reads 8.8 (1 red of 14).

- **19ak-77b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-19ak-77-per-mac-reds.md`). (S, open, Claude): `scripts/standingreds.mjs` calls a red "new" when the shard only ran on the other Mac: deploy 2143's nine "new" reds were per-Mac reds after the shards swapped Macs (`checks.yml` asks only for the label `owner-mac`). Keep the standing list per Mac, by `runner_name`.
  - 2026-12-25, #2332: the first sweeps that run the MacBook Pro's shards will list its reds as having no earlier reading on its Mac until a second night is read: one reading on a Mac cannot tell a new red from an old one.

- **19ak-77c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-small-check-faults.md`). (M, open, Claude, needs the MacBook Pro): the Dawn-plate three (enginehelper, helperfilm, enginehop) are red on the MacBook Pro only, since deploy 2108, and always green on the Air. Lead, not confirmed: the helper's frame clock (`scripts/dawnplate-clock.mjs`) hands the engine frame times about 8.3 ms apart there, so `DrawGate.onceAnImage()` (`src/lib/drawGate.ts`) reads a 120 Hz screen and holds offers. Reading owed in `docs/plan/needs/19ak-77c-dawn-plate-mbp.md`.
  - 2026-12-25, #2332: the per-Mac report dates the three on the MacBook Pro, and they did not turn red together: "A desk drives the look on the Dawn plate" red since deploy 2118 (green on 2108), "A film reaches the Dawn plate as surfaces" since 2120 (green on 2118), "Hands and ear reach the Dawn plate, timed" since 2127 (green on 2120). Three deploys, not one merge: that fits a hold that depends on how the asks happen to be spaced, and it fits load; the reading decides. The fix is on the lead, not yet confirmed on that Mac. If the reading refutes it, the lines the checks now print (two clocks, the frames-ahead cap, the refresh read) say where to look next.
  - 2026-12-25, #2332: still red. enginehop and enginehelper ok; helperfilm 1 FAIL (29 of 30 frames drawn,   1 dropped, bar 0; oldest frame 130.77 ms). Tap age median 30.17 ms, p95 30.78.
  - 2026-12-25, #2332: the next full nightly after `b1d13bd` had not run when this was written (it is due   12:00 AM PT on 12-26); no Mac runner job had run these three on the MacBook Pro since the merge.   The reading above is the evidence that closes it.

- **19ak-77d** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-19ak-77-per-mac-reds.md`). (S, open, Claude): the other per-Mac reds, each to be dated per Mac before any fix. MacBook Pro only: "Lava Lamp's wax goes round". Air only: Classic's flow pace (filmrate 2.79x against 2.4), the grid move (3.01 against 2.5), the light press (pressfacets 0), thickness timing (8.096 ms), jitter.

- **19ak-79** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-ag-notes.md`). (S, open): `npm run lampzero` does not finish in a cloud session, so a cloud
  `npm run quick` that reaches it shows it red. Read in another cloud session on untouched main at
  7c9703c: the lab page dies after six to seven minutes with "page.evaluate: Execution context was
  destroyed, most likely because of a navigation" (`scripts/lampzero.mjs:64`). Not re-run here.
  - 2026-12-25, #2332: already shipped by #2180 (`3b844161a`, merged 2026-12-25, `docs/plan/log/2026-12/25-three-stuck-checks.md`, tracked as `53-16g`). `19ak-79` (`docs/plan/19-checks-build-plan.md:506`, filed 2026-12-24 in #2099 via `docs/plan/log/2026-12/24-19ak-79-room-keys.md:17`) reported the same failure at `7c9703c`: `npm run lampzero` dying with `"page.evaluate: Execution context was destroyed, most likely because of a navigation"` at `scripts/lampzero.mjs:64` (`const everyLook = (lab) => lab.page.evaluate(async ([pools, S]) => {`). In #2180, `everyLook` was rewritten to return each look separately as base64 strings instead of all 66 looks as plain number arrays in one `page.evaluate`, and its cloud run finished `4/4` in 15 min 25 s (log entry notes 13 minutes; all 66 looks at lamp 0 byte for byte unchanged). The only later commit to `scripts/lampzero.mjs` (`39cbd8435`, #2253) edited comments only. No code or check changed here; `19ak-79` is added to `Ships:` so the next plan fold closes and archives `docs/plan/19-checks-build-plan.md:506`.

- **19ap-9** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-diskfloor-jobs-volume.md`). (S): prune the job folders on their own volume.

- **19ak-83** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-main-checks-batched.md`). (S, Claude, open) `dropdye` (#2223) and `carryskip` (#2220) are in `package.json`
  but not in `scripts/checks.json`, so nothing runs them on `main`. Register the two (and
  `thickwalls` when 9h lands) and add their rows to `docs/checks-map.md` (19ak-81 lists last night's seven in the same state).

- **19ak-81** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-small-check-faults.md`). (S, open): seven harnesses these items brought are in `package.json` and in no manifest, so nothing runs them after today: `bassdrop2`, `pulsedstir`, `luckyfades`, `acidheaps` (node or the lab) and `jellyflat`, `lavalive`, `narrowing` (the app on a GPU). Register each in `scripts/checks.json` and `docs/checks-map.md` with its shard, the last three on the Mac only, each after one `check-skeptic` pass. Read here on the merged tree: `bassdrop2` 7/7, `pulsedstir` 4/4, `luckyfades` 27/27.
  - 2026-12-25, #2332: is also used by `25-ag-carry-seven.md` for seven harnesses that are in `package.json`   and in no manifest. That one is not shipped here and wants a new id.

- **19ak-82** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-small-check-faults.md`). (S, open): the phone check's Sound sheet line (`scripts/phonePatches.mjs`) counts rows and cords but not that each row is a different cord, so a sheet with one row missing and another shown twice would read ok. Found by the skeptic pass on the count's move to 18; today's sheet cannot draw that (`PhonePatches.tsx` maps the cords once each). Ask also that the rows' indices are all different.

- **19ak-40b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-main-checks-batched.md`). (S, done here): faraday's breaking dishes take the whole of a CI job and are cut on most nights;
  they are two parts now.
- **19ak-95** — **Shipped** 2026-12-26, #2448 (`docs/plan/log/2026-12/26-19ak-95-app-builds-on-demand.md`). (S, done): a pull request builds the Mac, iPhone or Android app only when that app's
  own files change, and what a pull request uploads is dropped or kept one day (above).

- **19ak-96d** — **Shipped** 2026-12-26, #2528 (`docs/plan/log/2026-12/26-before-the-switch-lines-and-loops.md`). (S, done): the hourly job is out of the downloads repository.

- **19ak-96e** — **Shipped** 2026-12-26, #2528 (`docs/plan/log/2026-12/26-before-the-switch-lines-and-loops.md`). (S, done): `DOWNLOADS_TOKEN` is made and used. It lasts a year, and each release warns
  from 45 days before its end.

- **19ak-96** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-downloads-in-their-own-place.md`). (S, done): this change.
  - 2026-12-26, #2467: native versions up to 1.3.3896, and every version of the earlier app, read the old address. A copy that has not   updated past them before the repository is private has to be downloaded once by hand.
  - 2026-12-26, #2467: the job runs while this repository is public, so the road is proven before the switch.

- **19ak-96b** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-releases-reach-the-public-downloads.md`). (M, open): the release jobs in `desktop.yml` still publish here and the downloads
  repository copies from here. Once this repository is private that copy cannot read it, so
  publishing has to go straight there, with a token that can write to that one repository.

- **19ak-96c** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-help-page-on-the-site.md`). (S, open): links to `docs/guide.md` and `docs/osc.md` in the app, the Mac app and
  `pro.html` will not open for anyone else once the repository is private.
  - 2026-12-26, #2467: the reading of `open -a ChromaGlass --env ARTNET_HOST=…` on a Mac is   `docs/plan/needs/19ak-96c-artnet-env.md`.

- **19ak-96g** — **Shipped** 2026-12-27, #2548 (`docs/plan/log/2026-12/27-the-iphone-build-by-hand-when-private.md`). (S, open, before the switch): the iPhone build runs on GitHub's Mac at about ten times
  the price of its Linux, on any pull request that moves the lockfile. Once private it can empty the
  pool alone. Make it run by hand only while the repository is private, or put Xcode on one of our
  Macs. The Android build is small and can stay.

- **19ak-96h** — **Shipped** 2026-12-27, #2548 (`docs/plan/log/2026-12/27-the-iphone-build-by-hand-when-private.md`). (S, open, before the switch): nobody has seen a job on our own Mac start while the
  pool is empty. GitHub's page says such jobs are free and says nothing about this case. Prove it
  with one job from a private repository whose pool is empty, and read whether it starts.

- **19ak-89** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-gap-rest-binding.md`). (S, done): the gap laid at rest binds what its kernel reads; `npm run bindcount`.

- **19ak-98** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-jobs-on-our-own-macs.md`). (M, gap): once the repository is private every job is billed unless it runs on the owner's Macs;
  none could. Shipped here.
  - 2026-12-27, #2545: `HOME_OFF` is for one job or an hour, not for a day.

- **19ak-97** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-lamp-control-builds.md`). (S, done): this change.

- **19ak-20b** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-one-job-pull-request-checks.md`). (S, gap): a pull request's checks are one job of about six minutes, with the slow
  and sound checks left to main unless the diff is about them (`scripts/prchecks.mjs`).

- **19ak-77i** — **Shipped** 2026-12-26, #2492 (`docs/plan/log/2026-12/26-19ak-77i.md`). (S, open): `npm run enginehop` in full exits red after all its lines pass, on main too: the
  picture part (`scripts/enginehop-picture.mjs`) takes its made page's `cancelAnimationFrame` away before the
  worker plate it opened has stopped, a tick later, so the stop throws. `-- --lane-only`, which a pull request runs, is clean.
  - 2026-12-26, #2492: in this run on `origin/main`, the `Timeout.stop` throw fired as soon as the event   loop yielded for `build()`, after the 35 lane/picture lines and before the 14 Dawn helper lines   ran. The earlier finding entry described it as throwing after all lines passed.
