# 19. The checks, the build and the plan itself (continued)

Part 3 of 4 of §19; it begins at 19aa-9. The section starts in `19-checks-build-plan.md`.

- **19aa-9. Bottles' Splat with the Ferrofluid bottle, "not at its mirror" (read 2026-10-25).**
  3 reds of 183 Mac runs in the week, all on the Splat and on no other tool or the replays
  (0 of 183 for Dropper, Pour, Spray and Streak): two "not following the hand" (off it by
  0.041 and 0.056 over 24 and 32 pours, against the 0.04 bar) and one with 1 pour at the
  mirror (33 on the stroke, off it by 0.010; green on re-run). A Splat's first droplet is
  flung 4.5 to 27 cells from the hand, so the mean offset of 33 pours has a spread of about
  0.011 of the plate and 0.04 is out of reach of the scatter alone (0.14% a run for the one
  that read 0.041, nothing for 0.056), and a fling cannot reach the mirror (0.45 of the
  plate from the stroke, the fling 0.14). So something other than the hand poured ferrofluid
  on those three: the look's own ring (`layPhase`, from a look being laid or the plate
  coming up bare) is the lead, with the automation's Ferrofluid hand the other. The check's
  pour log did not say; it now prints, when the mirror or the hand's offset fails, every
  call that landed away from the stroke (where, its radius and amount, whether the
  mouse was down, how far from the hand) and the ring counter (`phaseLays`) on the first
  and last call. No bar moved. When a red names the pour, either mark it as the show's own
  in the log (the way the dye log marks `auto`) or hold the show off the plate for the
  window, as `__bottleTest` already holds `doseLiquid` off.
- **19aa-11. The Mac `webgpu` check "the stage starts, with nothing asked for" (3 of 192,
  read 2026-10-25; two of them within twenty minutes that day).** `no stage` with no
  `gpuFailure`, 30 s after load, on the first page of the run only: every later page of
  the same run started at once. The same cold start as `startup`'s, but 30 s and not 3, and
  the line says nothing about which part stopped. It now says: the frames and engine the
  page reports, how long a fresh adapter request takes at that moment, and the page's
  errors. Not fixed, not retried (the owner turned a retry down for `startup`, 2026-10-24).
  The next red names it.
- **19aa-12. Phone: "a finger holding the Press lifts nothing until it comes off" read
  `held` once (2 of 177, 10-24 and 10-25).** `held` is the plate having pressed within 150 ms
  of the read, and a held finger presses once a plate step, so a stall of that length on a
  Mac stepping 12 to 23 times a second reads false while the press is held; both reds
  printed "held false over 10 steps" with the lift laid at the finger afterwards. It now
  reads six times across the same 600 ms and wants four held (a press laid once and not
  renewed reads one or two); the lift half is as it was. Judge with `npm run flakes --
  --check 'holding the Press lifts nothing'` a week after merge.
- **19aa-13. `renders` and `squeeze` hold a window until it has the frames or steps its
  line asks (shipped 2026-11-07).** Story in `docs/plan-shipped.md` §19aa-13.
- **19aa-14. `renders`' "the App renders for its clock and no more": the dye bottle
  committed on its own (shipped 2026-11-07).** Story in `docs/plan-shipped.md` §19aa-14.
- **19aa-14b. `open()` waits up to 30 s for one second of fifteen frames (found
  2026-11-07, open).** A page on a Mac drawing under fifteen a second waits the full 30 s
  (it prints "never drew fifteen frames"; not yet counted in the logs). Now that each
  window holds itself open for its 45 frames (19aa-13), it could wait only for the plate
  to draw at all.
- **19aa-14c. The cloud's software WebGPU loses the app's device every nine seconds or so
  (found 2026-11-07, open).** `PW_WEBGPU=1` with the app (not the lab), under Xvfb: "WebGPU
  device lost: destroyed" with no `destroy()` call from the page (a wrapped
  `GPUDevice.prototype.destroy` never ran), then "A valid external Instance reference no
  longer exists" and a `requestAdapter` that returns null for two seconds. Each loss and
  recovery commits the plate's own `glLost`/`glEpoch` state, so `renders` with a plate
  read there is red for that alone (1.3 renders, 2.0 commits a second). Probably
  SwiftShader's GPU process going down under the plate's work at that rate; find which,
  before any app check leans on software WebGPU for its commits.
- **19aa-15. A pull request's Measure part builds the site first when a full run would
  have (shipped 2026-11-07).** Story in `docs/plan-shipped.md` §19aa-15.
- ~~**19aa-7. Startup's "moving for good no later than the old way" 7 of 192 (read 2026-10-25;
  the cause is not found, a breakdown is printed).**~~ Dropped 2026-11-22 (19ak-21, the owner's "cut the shit out of things"): the line is deleted from its harness and prints as a note, not fixed. The 7 reds read the show's own wait 1.79
  to 3.04 s against the control's 0.74 to 1.07 s, and the show moving for good 2.4 to 7.6 s
  *earlier* than the control. Over the 192 Mac runs of the week the show's own ran 0.40 to
  3.25 s (median 0.78, 2.0 s or more on 8%), and the control's has the same tail (0.5 to
  3.4 s): the line holds one noisy residual to another's plus a second, so it goes red when
  only the show's tail lands. Ruled out from the logs: the opening's one wait for the GPU's
  first uses (`useWait`) is 0.00 s on all 192, so it is not the unpriced part; and the boot's
  warm compile (`first compile` row, 0.7 to 2.6 s on the reds) is mostly inside a priced
  build, so taking it off the show would count it twice (it correlates 0.25 with own).
  Not ruled out: the stretches that are neither Chromium's nor a build's are the page idle
  and waiting on a process that is not the page (which 14v-7 already sets apart for the frame
  gaps), or the page's own thread held (the three reds that printed it show 0.50 to 1.71 s
  held). The logs do not say which, so every run's 1b line now ends its own wait with the
  stretches that are neither Chromium's nor priced, how long they are and how much of
  that the page's timer ticked on time in (printed, not judged; no bar moved). The next
  step is to read that line on the week's reds and, if it is the page seen free, price it
  the way 14v-7 does the frame gaps, with the same synthetic cases. The reds are 4% of runs,
  so the week after this merges is the evidence. Two more on 2026-10-30 (#550's `open` shard on one head, af60ee4): 2.09 and 2.49 s against 0.72
  and 0.74 s, the show moving for good at 14.3 and 14.6 s against 23.6 and 22.1 s; the third run
  of the shard read it green, and nothing in that diff was on the opening's path.
  - **19aa-7a. Found: the opening sat out the frame wait's whole 1.5 s cap (2026-11-01).**
    Read across the 116 `open` shard runs of 10-27 to 11-01 (18 red on this line): the gap
    from the device given to the first compile asked was 0.06 to 0.18 s on 73 runs (four
    frames drawn, as `introStill` waits for) and 1.51 to 2.77 s on 43 (the cap firing), and
    16 of the 18 reds were among the 43, their longest "page's own" stretch 1.51 to 1.62 s
    starting at the device. The GPU process stopped presenting just after it gave the
    device, with nothing of ours asked of it, and the page sat free waiting for frames it
    already held (#656's run 41317399432: compile asked at 3.82 s, frames back at 4.75 s).
    The check was right to count that as the page's own. The fix is the app's, not the
    bar's: the wait now ends once the page has been free (its timer on time) for half a
    second with no frame drawn (`src/lib/stillWait.ts`, `npm run stillwait` on made-up
    timelines; four frames still waited for whenever they come, a busy or held page never
    read as starved, never past the old cap). On those 43 runs that asks the compile about
    a second sooner; modelled on the same 116, the reds go from 18 to about 6. Judge with
    `npm run flakes -- --check 'no later than the old way'` a week after merge.
  - **19aa-7b. Open: four reds start with the page held, not free.** On four of the 18
    the device came at 0.2 s and the page's thread was held (timer silent, no long task)
    for 1.15 to 1.50 s from about 1 s, then the cap; the starved rule does not count held
    time, so it changes nothing there. Of the other two, one is a starved run the rule
    brings about 0.8 s nearer but not under (its control read 0.75 s), and one's longest
    stretch is behind the opening, at 16.7 s. Next: what holds the page's thread just
    after a fast device (14v-7 sets held apart for the frame gaps; 1b counts it as own).
  - **19aa-7c. Read again 2026-11-07, when main's deploy for 1787a41 went red on it twice.**
    The 34 `open` shard runs of 11-05 to 11-07 (PRs and main) had 14 reds on this line, two
    in five, against 18 of 116 the week before; #661 had sat unmerged since 11-01.
    13 of the 14 were 19aa-7a to the hundredth: the first compile asked 1.50 to 1.57 s after
    the device was given (the cap), the show's longest "own" stretch that same 1.50 to 1.58 s
    beginning at the device, the page's timer on time through it (2.09 to 2.54 s of each
    show's own seen free). Taking the starved rule's second off each (500 ms of the 1.5 s
    kept), 11 of the 13 read green, one reads 1.40 s against a bar of 1.41, and one stays
    red (1.71 against 1.59, its control's own 0.59 s, the week's second lowest). The 14th
    was 19aa-7b, the deploy's second attempt: device given at 0.29 s, the page's thread held
    1.60 s from 1.14 s, the compile asked at 2.76 s. Its long animation frames say what the
    hold is not: a 1.60 s frame from 1.14 s with no script in it and no blocking time,
    rendering from 2.74 s, so the page ran nothing of its own and its timer did not tick;
    and a 0.56 s frame from 0.55 s with 0.50 s blocking (two scripts, the page's own work).
    Pricing the held stretch as Chromium's, as 4b does, would read 2.14 s against a bar of
    2.02, still red, so 7b is not a change to the check alone and stays open: the next step
    is what in the page's first second stretches four frames over 0.85 s after a fast device.
    Merged with 7a's fix in the same PR; judge on `npm run flakes` a week on as above.
- **19aa-4. `deploygate.sh` keeps the token off curl's command line.** It passes
  `-H "Authorization: Bearer $GH_TOKEN"` as an argument (`scripts/deploygate.sh`, the `api()`
  helper), and the owner runs it locally with `GH_TOKEN=$(gh auth token)`, so any process
  can read the token through `ps` while curl runs; bash prints nothing of it on a failure
  and Actions masks it, so it does not reach a log. Give curl the header on stdin
  (`-K -`, as `scripts/ghapi.mjs` does) and check with `npm run deploygate -- --history 20`
  that the same merges are trusted. Found by the check-skeptic on 19aa-3.

## 19ab. A shard's tool fetches are bounded, and the browser is cached

- **19ab-2. apt runs only for a library that is really missing, and a missing one fails by
  name (shipped 2026-10-24).** Story in `docs/plan-shipped.md` §19ab-2 (moved 2026-10-29,
  19m).
  - **19ab-3. Open: the runner's fonts are printed, not held.** `--with-deps` pinned
    fonts-liberation and fonts-noto-color-emoji; they are on the runner today
    (its preinstalled Google Chrome depends on them), but an image that drops them
    would move the layout and phone checks' text measurements with nothing red. The
    step prints `fc-match sans-serif` and `emoji`; make it fail on a fallback that
    is not the one the checks were measured with, once CI's own reading is known.
- **19ab-4. ffmpeg comes from the Actions cache, and a cold fetch skips a slow mirror
  (shipped 2026-10-26).** Story in `docs/plan-shipped.md` §19ab-4 (moved 2026-10-29, 19m).
  - **19ab-4a. Open: drop the cache's `restore-keys`.** `cache-hit` is true only on the
    exact key, so when a new runner image restores the last image's set through
    `restore-keys` and it installs cleanly, the save step stores that same old set under
    the new key, and it rides forward image after image until an offline install fails:
    Ubuntu's updates to ffmpeg and its libraries never reach CI, which is not what "keyed
    by the runner image" says. Nothing goes vacuous (the decoder just stays fixed), and
    the cold fill measured 16 s for the whole step, so the fallback buys about 15 s once
    per image. Found by #496's review.
  - **19ab-4b. The warm path runs on CI (seen 2026-10-26).** #496's run filled cold, and so
    did #497's first (53 s for the step), though #496 had saved the set under the same
    image's key: an Actions cache saved by a pull request is scoped to that PR's merge ref,
    and other PRs read only their own and the default branch's. #496's deploy ran Measure
    on `main` and saved it there, and #497's next run read it: "installed from 87 cached
    packages, no mirror asked", 12 s for the step (unpacking 87 packages; no network). A
    deploy that skips its checks saves nothing, which bears on 19ab-4a: without
    `restore-keys`, PRs fill cold on each new image until a deploy that runs Measure saves
    its set.
  - **19ab-4c. Open: `--fetch` accepts only SHA256 and SHA512.** It takes MD5Sum and SHA1
    too; apt on noble prints the strongest hash anyway, so this is hardening, not a hole.

## 19ac. The phone's double tap on Speed is judged on two taps landing in time

- **19ac-2. How long a tap on the phone's sheet takes to answer is unjudged.** The double
  tap now prints it ("handled N ms apart"); the old red implied up to about 400 ms on a
  busy Mac runner. Bound it where the phone's frame and renders checks live, from a
  measurement on the Mac, not from this line.

- **19ac-3. `bottles`' "one at the mirror" was the hand's own splatter, the stroke too near
  the middle (shipped 2026-10-29).** The canvas's (0.25, 0.3) to (0.4, 0.3) lay on the plate
  0.232 from its mirror, not 0.4; a fling (0.14) and the mirror's radius (0.12) reach 0.26.
  The stroke moved to (0.1, 0.3) to (0.25, 0.3), 0.44 from its mirror, and a line asks for
  the clearance each run. Story in `docs/plan-shipped.md` §19ac-3.
- **19ac-6, open** (E, S): **`mirror`'s "and nowhere else" reads at its bar on main since 2026-11-14.**
  Red once on a GitHub Mac (`show`, the closeup pull request for 38u, head b7c33e8): "Classic, calm,
  layer 1 turned a quarter: and nowhere else", 28.5 past its drift where 27.4 was allowed, 95.4 under
  the drop, each of the four drops alike (30.7 30.0 25.6 29.8 against a drift of 2.2 1.1 1.1 1.3), so
  not one unlucky drop. The line is judged in silence at the plate's own zoom, which that pull
  request's diff (the closeup's drawing, the treble's shake of a bubble) does not reach, and it was
  green on its three earlier heads. Main's own deploy 839 (c258561, the owner's Mac) is as close
  without it: `layer 1` 27.6 of 33.1 allowed, `layer 1 turned a quarter` 18.2 of 22.9. This line's
  history is 0.4 to 11 (19ac-4, and #225/#238 in `docs/plan-shipped.md`), so one of the nine merges
  between adcbe3f and c258561 roughly doubled what a drop leaves beyond its reach: the spun plate's
  dish (22n), the two-dye line gone (18e-5: the picture under and round a drop is brighter, and the
  bar is a share of the reading under the drop), or Velvet's stir. *Do:* run `npm run mirror` on the
  Mac at adcbe3f and at each merge after it and name the one that moved it; then decide whether the
  drop really spreads further (a fault in that change) or the picture changed and the reach or the
  bar's share was set on the old one (then re-measure DROP_REACH as 19ac-4 did, never widen the bar
  to fit). *Measure:* twenty Mac runs, GitHub's and the owner's, read under half the allowance on
  all three scenes; a drop mirrored where it should not be is still red.
  *Seen again 2026-11-22* on the video-lamp pull request (14ag-3, head b5bbf9a, a GitHub Mac, twice:
  the run and its one re-run): 27.9 and 25.2 past the drift where 24.6 was allowed, 91.0 and 90.9
  under the drop, all four drops alike (past it 14.8 28.6 31.5 27.2; 15.5 26.4 26.1 24.3), the
  first drop's drift high both times (12.1, 11.6). The same cell, row 6 column 4, 0.164 from the
  hand. That diff moves no solver code, and with no video loaded it draws Classic's plate from the
  same lines (the lamp ground's line moved below the closeup's detail, where nothing between reads
  it; `videolamp` holds Film Mix 0 to the byte). Its head before main came in (5f08157) read green
  on a GitHub Mac. Eight other Mac runs on main since bbfded1 read 14.0 to 24.4 against 23.9 to
  26.2 allowed, so the line sits within a few levels of its bar on most trees.
- **19ac-5. `bottles`' other splatter red, "off the hand by 0.041 and 0.056", is unexplained
  and has not printed its strays yet.** Two of 183 Mac runs (before 2026-10-25); none since
  the line prints every pour away from the stroke with `down` and `lays` (#477, #562). The
  fling alone cannot do it: a splatter logs one pour a step (its first droplet), 50 to 70 a
  stroke, each 0.023 to 0.14 from the hand in a direction from a seeded stream, so the
  mean offset's spread is about 0.008 an axis and 0.04 is a 4e-6 to 3e-4 run, not one in
  ninety. The suspects are pours logged while the mouse was up and the pointer moving to
  the next stroke (each adds up to 0.5 to the mean), and the look's ring (`lays`). Judge
  the next red by its strays before changing anything.

## 19ad. The `open` shard flakes on four unrelated faults

- **19ad-1. `WebGPU (macOS) · open` goes red on marginal timing and on a stray reading.**
  Seen twice on branches that could not reach it — PR #429 (which changes
  `scripts/tools.mjs`) and PR #444 (workflow YAML only) — and green on four other runs of
  the same shard across other branches in the same afternoon, so it is intermittent
  rather than a regression on main. Two different checks:
  `and it is moving for good no later than the old way was` read a
  **longest wait for a frame of 2.03 s against a 2.00 s bar** (2026-10-22), which is the
  kind of margin a loaded runner closes on its own; and
  `The ear behind the wall: and it hears on the wall's asks, one a frame, not on its own
  frames or the tick` read **61 ask, 0 frame, 1 tick over 61 frames asked for**
  (2026-10-24), where the single tick reading is the whole of the violation — one stray
  reading out of 61 fails a check written to allow none.
  Both want the same treatment and neither should get a looser bar first: measure the
  quantity over a run of shards to see what it actually swings between, and only then
  decide whether the bar is wrong or the app is. For the ear, find out whether one tick
  reading in sixty-one is a real path through the code (a first frame, a resize, a
  reading taken before the wall asked) or noise; "allow one" would be the wrong fix if
  the one is a genuine route. Found while measuring 0-tap and 19ab (PRs #429, #444).
  A third presentation on 2026-10-30 (#550, f3f052e): **68 ask, 0 frame, 0 tick over 71 frames
  asked for**, the "fewer is an ask the ear missed" side of the same line, three in two seconds
  with no stray reading against a bar of two; the same diff read the line green on four other runs.
  *2026-11-21/22:* main's deploy 879 (492caba, GitHub's Macs) was red on this line and on its
  neighbour "covered with no wall, the worker's tick keeps the ear going", and four or more PRs
  that touch neither went red on them too, after #769's fix to the ear. Both lines are
  quarantined on pull requests and main's deploys from 2026-11-22 to 2026-12-06 (19ak-18),
  bars unmoved; the PR that finds which side is wrong takes the two entries out. Each line ANDs
  several clauses and the entry matches its name, so while it holds the ear reading its own
  frames while covered is held too: the fix splits the flaky clause into a line of its own first.

- **19ad-2. The same shard failed with no check having failed, and with a check that is
  green seven times out of seven on the owner's Mac.** Two more presentations on PR
  #429, which still reaches none of them (it changes `scripts/tools.mjs` and this file).
  The first: the job ran 14m0s and died with `Bass Boost presses harder` having printed
  `10/10 ok` at 17:04:34, then **twelve minutes of no log at all** and `Post job cleanup`
  at 17:16:57. The API agrees and says more: step 25 `success`, and then **fifty-two
  steps with no record at all** — no `started_at`, no conclusion, never begun. Six steps
  succeeded, thirteen skipped. The runner stopped executing after a step that passed, so
  no check failed and no check was even reached; the Mac job's own `timeout-minutes: 20`
  was never hit either. The second, on the re-run: `draftwall` read
  `FAIL the dimmer still reaches the wall in Preview — wall dimmer 1` and finished 19/20.
  The reading is the **default**, 1, not a wrong value: the dimmer had not arrived, which
  points at the fixed `await page.waitForTimeout(400)` on `scripts/draftwall.mjs:153`
  being short of what a loaded runner needs rather than at the room settings not reaching
  the wall. That is a guess, though, and it stayed a guess: the check is green **seven
  runs out of seven** on the owner's Mac on this exact tree — four idle, and three with
  every one of the ten cores spinning on a busy loop — so the mechanism is not reproduced
  and the wait must not be lengthened or the bar loosened on the strength of the
  theory. What the four presentations have in common is the shard, not the check: each
  red has been a **different** check, never the same one twice, and `open` is the longest
  shard with the most steps (the comment above its `musicforce` step already notes a
  shard near its timeout). So the thing to measure is the shard, not any one of its
  checks: whether `open` is at the edge of the runner it is given, and whether it should
  be split the way the Mac shards already are. Until then a red `open` on a branch that
  cannot reach the failing check is not evidence about the branch. Found while measuring
  0-tap (PR #429).

- **19ad-3. The startup stall came back on a deploy.** The `open` shard's startup read a
  **2.72 s longest wait against its 2.48 s bar** on the 38f3c07 deploy (2026-10-24) and
  passed on one re-run. One more presentation for 19ad-2's question of whether the shard
  is at the edge of its runner; the bar stays where it is.

- **19ad-4. Measured: `open` is not at the edge of its runner, and is not split (PR #449,
  2026-10-24).** Every `WebGPU (macOS)` job from 2026-10-17 to 24, 210 per shard, read
  from the API. Green medians: plate 14.7 min (p90 16.6), fifth 14.2, show 14.1, open
  14.0 (p90 15.4, longest 17.3), tools 14.0, against `timeout-minutes: 20`. The five
  are within 0.7 min of each other, so `open` is neither the longest nor near its wall,
  and the runner-stopped red in 19ad-2 was not a timeout, nor is 19ad-3's startup stall. It does go red most: 54 jobs,
  against plate 9, fifth 14, show 22 and tools 27. But 38 of the 54 are one step, `The
  show opens without stopping` (`startup`, 14v-6/14v-7), then `The sound's renders, with
  a plate` 11, `The ear behind the wall` 3, and five others once or twice. A split does
  not change the rate of any of them, because none of them depends on what ran before
  it. It would cost a sixth Mac runner on every run, against the account's five at a
  time, so one shard of every run would wait for another to finish. What a split would
  buy is a cheaper re-run of a startup red (half a shard), and that is better bought by
  fixing startup. Revisit if a shard's median passes about 15 minutes (the 19w rule).

- **19ad-5. `bottles` goes red when one splatter fling lands at the stroke's mirror.**
  PR #525 (a copy and constant change that cannot reach the pour) failed `Every tool lays
  the bottle` twice running on the same head, 2026-10-28, on a different bottle each time
  and no other line: `splatter with the Oil bottle lays oil along the stroke`
  (31 pours, 1 at the mirror) and `splatter with the Ferrofluid bottle lays ferrofluid
  along the stroke, and not at its mirror` (30 pours, 1 at the mirror, three strays 0.12–0.13
  from the hand). Pour and spray with both bottles read 0 at the mirror every time. Both
  lines require `mirror === 0` of a stroke whose splatter flings drop within 0.14 of the
  plate from the hand, so any fling that crosses the middle can land inside `rad` of the
  mirrored path: the check asks the scatter's reach to stay clear of the mirror, which
  it does not promise. Do not loosen the bar first: count the flings that land at the
  mirror over a run of shards (`npm run flakes`) against how many a stroke's geometry
  allows, then state the bar as that (the mirror reading should be the hand's own
  flipped path, not the fling's reach). Seeded or recorded flings would settle it.

- **19ad-6. `scene`'s worst-frame line goes red without a number, and the `open` shard has
  more marginal lines than 19ad-1 lists.** On 2026-10-30 (#550, f3f052e) `Measure · logic` read
  "the costliest frame of each room, the cold first one included, is under 20 ms" red with
  nothing after the dash: the line judges `Math.max(worst)` and prints no value, so a red
  cannot be told from a stall of 21 ms or 200. It should print the worst frame and the room it
  came from. The same day the `open` shard also read `renders`' "no sound, the Perform desk: the
  App renders for its clock and no more" at 1.7 commits/s (five commits in a 3 s window where the
  clock makes three or four, bar 1.5) and `drawwall`'s "the laptop's own frames reach Draw, at
  least 8 a second" at 7.3/s with the display drawing 14.7 frames/s, each once, each green on the
  same diff's other runs. Both belong in 19ad-1's measurement over a run of shards before any bar
  moves.

## 19ae. A phone check reads its dye across a plate rebuild and calls it a fault

- **19ae-1. `npm run phone`'s "two fingers holding Drop lay dye under both" picks its
  cells on one plate and reads them on another.** On #352's first deploy (run
  40121831306, the `show` shard) both fingers read **0 under it**: between the pick and
  the read the governor rebuilt the plate from 384² to 256² (solver #1 to #3), so the
  cells the check picked were not the cells it read. The re-deploy passed. The plate line
  the check prints on a red (`before:`/`held:`/`after:`, `scripts/phone.mjs` near its
  `plateLine`) already carries each reading's plate, so the check has what it needs to
  notice: when the plate's size or solver differs between the pick and the read, it
  should say "the plate was rebuilt between pick and read" and measure again on the new
  plate, not report FAIL with "0 under it". It must not pass in that case, and the bar on
  the dye under each finger stays where it is. Same family as 19ad (a red that is about
  the runner's moment, not the branch). Found reviewing #352 (2026-10-24).

## 19af. The repository's front page: a short README, the guide in docs/, a clean root (shipped 2026-10-25)
- **19af-2. Open, the owner's, GitHub settings a session cannot change** (the agent proxy
  refuses writes to repository-settings paths): the About description, the website link
  (`https://chromaglass.art`) and the topics. Suggested text is in the PR that shipped
  19af-1.

## 19ag. The site's security headers, and the dependencies' advisories (2026-10-28)

Found by the owner's security audit of 2026-10-28 (findings 11 and 18): `firebase.json`
sent no Content-Security-Policy, no frame-ancestors, no Referrer-Policy and no
Permissions-Policy, so anything could frame the show and a script injected into the page ran
with the visitor's licence key and sign-in in reach; and the root `npm audit` counted fifteen
advisories.

- **19ag-2. Open, the CSP enforced.** The report-only policy keeps `'unsafe-inline'` in
  `script-src` for three inline scripts in `index.html` and the preload list the build writes
  into the page (`vite.config.ts`), whose text, and so hash, changes with every build.
  Enforcing needs the hashes in the header, which Firebase Hosting only reads from
  `firebase.json`: either the deploy job writes them in after the build, or the build emits
  the policy as a `<meta>` tag (no `frame-ancestors` there, which stays a header). Also before
  enforcing: the owner signs in with Google (the popup loads `apis.google.com`), plays a song,
  buys and activates a key on the live site with the console open and sends the violations
  that appear; and the Workers' real addresses (`connect-src` lists `*.workers.dev`,
  `lrclib.net` and Google's APIs; a custom domain would be reported). A report endpoint (a
  `report-to` route on the report Worker) would make that unnecessary; it is a Worker deploy.
- **19ag-3. Open, found along the way.** `Cross-Origin-Opener-Policy: same-origin-allow-popups`
  (the Auth popup keeps working with it; not added, as nothing needs it and the cast and
  panel windows use `window.open`); HSTS preload (Firebase Hosting sends a plain
  `Strict-Transport-Security` itself); the Mac app's own server sends none of these headers
  (`server/remote-server.js`); `desktop/` has its own lockfile and its own advisories
  (Electron, the audit's finding 7).

## 19ah. The owner's Mac runs main's deploy shards (2026-10-28)

Asked 2026-10-28: the owner's Mac helping CI as much as it safely can. A deploy that reaches
the GPU waited a mean 50 minutes per Mac shard for GitHub's macOS machines (13 such deploys
in 14 days, slowest shard's wait 80 minutes, 17 minutes of work per shard), 124 minutes
push to live. Built: a probe job in `deploy.yml` (`scripts/macrunner.mjs`, a fine-grained
token with Administration: Read in the main-only `mac-runner` environment) lists the
shards the owner's Mac may take when a runner labelled `owner-mac` is online and idle;
`checks.yml` sends those to it, never a pull request's run; each such shard first waits for
the harness ports (`scripts/macports.sh`); `scripts/macrunner-setup.sh` installs the runner
in `~/actions-runner` as the owner; `npm run macqueue` reports deploys by where their shards
ran. How it works and how to pause it: `docs/mac-runner.md`.

- **19ah-1. Open: measure it, then decide on a second machine.** After a week of deploys,
  `npm run macqueue -- --hours 168` against the baseline above: push to live, and how often
  the Mac was free. A second machine (the same script, a second runner on the same label)
  pays off if deploys still wait for the Mac or go to GitHub's queue while it is busy.
- **19ah-2. Open: a separate macOS user for the runner.** Jobs run as the owner and can read
  the owner's signing keys and `gh` sign-in. Only main's reviewed workflow runs there, but a
  user of its own (logged in, for the GPU) would take the reach away.
- **19ah-4. Open: the by-hand Mac workflows** (`gallery`, `controls`, `pixels`, `film`) could
  take the same probe and lane; they are the longest Mac jobs and queue the same way.
- **19ah-5. Open: the job-started hook is copied by hand.** `macrunner-setup.sh` installs
  `scripts/macrunner-hook.sh` from the checkout it runs in; a change to the hook on `main`
  reaches the Mac only when the owner runs setup again. A check that the installed copy
  matches `main`'s (the probe could read a hash the hook prints) would say when it is stale.
- **19ah-6. Built: two shards at once on the owner's Mac.** Asked 2026-10-29 (the first
  deploy on the Mac, run 40929715769, ran its five shards one after another in 51.5
  minutes). Each runner takes one job, so a second runner on the same Mac is the whole of
  it, but the harnesses served on fixed ports, many shared (4351: `bottles`, `mirror`,
  `moving`, `render-app`), and `macports.sh` made a second shard wait. Closed unmerged as
  #570 and rebuilt on main 2026-11-07, with the nine harnesses written since converted too
  (`assistant`, `dawbridge`, `feedbackpane`, `liveshow`, `loopseam`, `openingtime`, `oscout`,
  `rig`, `tippad`): 86 scripts on 60 ports. ~~The open #595 (our own pull requests' Mac
  shards on the Mac) wrote the same id; it takes 19ah-8 when it is carried onto main.~~
  (#595 was closed 2026-11-29 as superseded by 19ak-20, #916: pull requests run no Mac
  checks, so it will not be carried.) Now every harness
  asks `scripts/ports.mjs` for its port, which adds `HARNESS_PORT_SHIFT` (a block of
  10000; unset everywhere but a runner's `.env`, so GitHub's machines and sessions keep
  their ports); `macrunner-setup.sh --runners 2` adds `owner-mac-2` in
  `~/actions-runner-2` with block 20000 and its own npm cache, and gives the first 10000;
  `npm run ports` (Measure, every diff) fails a harness with a bare port and proves two
  blocks serve one harness side by side while one block still collides. Open: the A/B on
  the M4 (wall time against 51.5 minutes; `startup`, `squeeze`, `drawwall`'s rate and
  `mirror` green with their bars as they are), and if a timing-heavy shard cannot share
  the GPU, a label that keeps it alone. Found along the way: `quick.mjs` keeps checks
  that share a port apart; giving each of its workers a block would let them run side
  by side (they still share `dist/`).
- **19ah-7. Open: every harness waits for its preview to answer.** Deploy 580 (2026-10-29)
  lost `tools` to `ERR_CONNECTION_REFUSED` on localhost:4346 9.4 s after `vite preview` was
  spawned, ports free and vite silent: the harness had slept a fixed 2.5 s. `tools.mjs` now
  asks `untilServing` (scripts/ports.mjs) and prints how long the server took; sixty other
  harnesses still sleep a fixed time, and with two shards on one Mac (19ah-6) the start is
  slower. Move them to `untilServing`, and read the printed times on the Mac first to see
  how slow a start gets.
- **19ah-9. Built: a Mac busy with other work hands the deploy back.** Deploys 679 and 682
  (2026-11-08, runs 42427960522 and 42436205976) went red on the owner's Mac and passed
  the same shards on GitHub's: `startup`'s "built ahead ... nothing built behind it" twice,
  "no pipeline was built on a frame" (particles) once, `phone` on a taken port, and every
  other shard into its 20-minute timeout. The open shard's own lines: the opening's 65
  builds 11.86 and 17.99 s (median 0.554 s, the display 6.77 s) against 3.43 s for 56
  (median 0.186 s) on the same Mac's first deploy of 10-29, so the half behind the show
  outran startup's 45 s wait for it; setup-node alone two to five minutes; and the port
  step found another checkout serving `signin` and `tiers`. The Mac now hosts sessions and
  Antigravity's queue running the same harnesses. Built: each Mac shard's first step
  (`scripts/macbusy.sh`) looks for a test browser or the ChromaGlass app at work (5% of a
  core or more, so a cancelled job's idle leftover does not count) that is not a deploy's
  own (no runner worker among its ancestors), waits two minutes, then
  fails listing it; the watchdog reads that step's failure and moves the deploy to
  GitHub's Macs at once (`npm run macguard`). Recovery that night: the deploy run by hand
  with `hosted`. **19ah-9a** built below. **19ah-9b** shipped 2026-11-14
  (`docs/plan-shipped.md`): startup waits for the half behind the show while the app says
  its builds still come in, and that half builds two at a time. Open: **19ah-9c**, below.
- **19ah-9c. Open: a look changed to while the half behind the show is building.** That
  half is 113 builds now (it was fifty-odd in October), and until it is done a look that
  needs one of them builds it on the frame, the freeze `gpu/prepare.ts` exists to take
  away. On GitHub's Macs it took 28 to 46 s one at a time; 19ah-9b builds it two at a
  time. No check changes look inside that window: startup's "no pipeline was built on a
  frame" changes looks only once the half is done. Wanted: the half's time on the owner's
  Mac after 19ah-9b (startup's line prints its pace against the opening's), a look change
  at a few seconds into the half to see what it costs, and whether the half should be
  asked in the order looks are likeliest to need it (the set list's next look first).
- **19ah-9a. Built: work begun mid-shard waits for the deploy, or hands it back.** Main's
  deploy of 2026-11-08 began its Mac shards at 18:16Z, each past its first look, and then
  sessions began GPU work on the Mac: filming the hero, `lampzero.mjs`, `renders.mjs` in
  Antigravity's clone, a driver of the app. `startup` went red on the Mac ("no pipeline was
  built on a frame"), the tools shard's first look refused the Mac, and the deploy went to
  GitHub's Macs to queue behind pull requests. Built, both sides: the first step now marks
  the Mac held from its first line (`~/.chromaglass-runner/deploy-<runner>.json`) and a new
  last step, "The owner's Mac stayed free of other work" (`always()`), marks it ended;
  `launchChromium` and `npm run desktop` wait while a shard holds the Mac and for 120 s after
  one ends, for the next shard (`scripts/macdeploy.mjs`; a mark whose runner worker exited,
  older than 30 minutes, or from a shard that gave up holds nothing; only on a Mac, never in
  a job). What does not read the mark, `scripts/checks.mjs` looks for before each check and
  after the last (`macbusy.sh --again`): still there after two minutes, or there at all right
  after a red check, the shard stops and its last step fails, which the watchdog reads as
  busy; so the watchdog now watches until every Mac shard has finished, not until each is
  past its first step. Checked by `npm run macguard` (the hold rule, `macbusy.sh`'s marks
  read back, the last step's failure, the watchdog's new cases) and by hand in a session: a
  red check beside a busy fake headless shell stopped its shard and failed the last step,
  and a launch held by a mark ended 112 s ago went on 10 s later. Open: the first deploy on
  the Mac with a session working beside it (read the harness's "a deploy holds the owner's
  Mac" line and the shard's checks green). Found along the way, **19ah-9c**: a session's
  script that launches Playwright itself (`detail.mjs`, `webgpu-smoke.mjs`, and scratch
  drivers) skips the mark and is caught only by the look between checks; and a deploy handed
  back queues behind pull requests' Mac runs, which a hosted deploy could jump.

## 19ai. Smaller sessions: the separation plan (2026-10-28)

The owner approved splitting the files sessions read most (the plan page of 2026-10-28;
the docs PR numbers the series 19ai-1..10). Written here so far: 19ai-1 and 19ai-2 (the lighter `CLAUDE.md` and the folder maps), 19ai-3 and 19ai-4 (the plan's items 3 and 5, one PR of pure moves), 19ai-5, and 19ai-6 and 19ai-7 (the plan's items 7 and 8, the solver's two GPU files, each split by pass with a table of old lines to new files in its PR so a branch caught mid-move can re-apply its edit), 19ai-8, and 19ai-9 (the settings panel).

- **19ai-10. Open: the frame loop, a piece at a time.** The visualizer's frame loop is one
  `useEffect` of about 5,500 lines (most of `LiquidVisualizer.tsx`'s 434 KB). Not split in
  one move: a PR that changes a piece of it first moves that piece to its own module (a
  function taking the frame's state, no per-frame allocation) in its own commit, held
  against the checks that read the file as text (19ai-3a), then changes it.
  Since 2026-11-27 a programme of its own (PLAN 50c): the seam and the order of moves are
  `src/engine/README.md`; the first piece (the pointer) moved in 50c-1.
- **19ai-3a. Found along the way.** The review said `lib/stir`, `squish`, `plateRock` and
  `turntable` import types from the component; they only name it in comments. The one
  importer was `hooks/useSongRender.ts`. And 26 checks read `LiquidVisualizer.tsx` as text:
  a later split of the frame loop (the review's item 11) moves code those checks grep, so
  each piece moved has to be held against them the way this one was (a pattern that matched
  the old file and no longer matches the new one is a check that moved with the code).
- **19ai-8a. Open: what stayed in `App()`.** The settings' writers at its heart (the ride,
  the drift, `updateSettings`, `applyPreset`, the saved-look document, `lookPhase` and
  `magnetInHand`, the automation's effect: about 30 KB) were left, because they reach
  forward to `settingsRef`, `setDocDirty` and `lookFadeRef` declared after them, and a
  verbatim move cannot take them without reordering more than it moves; likewise the
  overlay's keys (they set panels declared later), the cue functions and `runAction`. Next
  is the 97 KB JSX return, which is components rather than hooks: the overlay, the desks'
  props and the phone's props as their own files.
- **19ai-8b. Open: hooks that take App whole.** A verbatim move keeps every name a run read,
  so `useCommandPalette` takes 52 parameters, `useRemote` 48, `useWallLook` 37. Once
  19ai-8a has moved the settings' writers, the ones that read a domain's state and its
  setters can take that domain's hook result instead of its pieces.
- **19ai-9a. Open, found along the way: the panel's seventy-two props.** App hands
  `SettingsPanel` its props one by one (thirteen for the film and the pour, eight for the
  tempo), and the panel hands them on to its sections in `SectionCtx`. Once 19ai-8b gives
  each domain one hook result, the panel can take the film's or the tempo's whole, as its
  sections read them; until then a new value a section reads is four edits for one name
  (App, the props, `SectionCtx` and the object the panel builds).
- **19ai-5a. Open: watch what the ratchet costs a feature.** In the two weeks to 2026-10-28,
  App.tsx grew in 8 merged PRs, SettingsPanel.tsx in 8 and LiquidVisualizer.tsx in 7. Each
  such PR now has to move as many bytes out as it adds, wiring lines included. If that turns
  out to cost more than the splits save, the owner decides whether over-budget files get a
  small fixed allowance; until then the rule is the one approved.
- **19ai-5b. Open: the ledgers come out.** 19m (PLAN.md split by section) takes PLAN.md and
  the archive off the list; `docs/guide.md` and `docs/judging.md` want the same split by
  part of the app; `scripts/checks.json` could be one file per shard.
- **19ai-6a. Open, found along the way.** About sixty comments across `src/` and
  `scripts/` point at "`kernel` in wgsl/fluid.ts"; they still land on the map in that
  file's header, which names each pass's file. Repoint one when its file is next touched,
  not in a sweep of its own (it would collide with every open branch for nothing).
- **19ai-6b. Open, found by 19ai-2: `wgsl/fluid.ts` has no map.** 19ai-6a says the
  index's header names each pass's file, and the pass files' headers point there ("that
  file's header says what the WGSL port changes everywhere"), but the index opens with its
  imports and no header. `src/gpu/wgsl/fluid/README.md` lists the files in step order for
  now; the header comes back (or the pointers move to the README) with the next edit there.
- **19ai-8. `npm run wgsl` passes a shader that will not build.** Found 2026-10-30 (32g): a
  kernel naming a variable `from` (a WGSL reserved word) passed `npm run wgsl`, and only
  `soapgpu` failed, at its first pipeline ("soapTransport failed to build"). The compile gate
  should also create each kernel's pipeline and read `getCompilationInfo()`, so a reserved word
  or a binding over the stage's limit is red there, in seconds. Again 2026-11-01 (38h-2): a
  plate-shader local named `pass` passed `npm run wgsl` and drew a black plate in the lab
  (`npm run microscope` read 0.00 at every zoom).
- **19aj-4. Open, found 2026-11-21: Measure · lab9 runs out of its 25 minutes on a slow
  runner.** It takes 14 to 19 minutes on a normal one (deploy 854: moiré 3:28, leandisplay
  7:14, glitter 2:58) and was cancelled at 25:00 on #878's run 44884668374 with leandisplay
  alone at 12:56. Move "Glitter, the lens and the side lamp" (about 3 minutes) to lab8 or
  lab5 (two checks each), so a runner at two thirds of the usual speed still finishes.
- **19ak-3. What would save more Mac time.** Replayed over main's last 100 merges, 19ak-2
  saves 13%; what still runs every Mac check is the solver and the libraries the lab's
  one bundle imports (`scripts/lab-entry.ts` imports most of `src/gpu` and `src/lib`),
  the workflows, and scripts no check traces. (a) **Shipped:** a whole run re-run skips
  the shards an earlier attempt passed, and the steward skill re-runs failed jobs only
  (docs/plan-shipped.md, 19ak). (b) **Open, re-aimed 2026-11-29** (from PR #672, closed in
  the sweep of unmerged PRs; start from branch `claude/project-thread-1hcyob`): first
  written as the lab bundled per check, so a change to the magnet's library runs the
  magnet's lab checks and not the soap film's, to save Mac time on pull requests. Since
  19ak-20 a pull request runs no lab checks, so that saving is gone; the use that remains
  is `npm run quick`. #672 makes each lab check read only the parts of the lab page it
  calls (`scripts/labparts.mjs`'s `codeOf`, and `viewOf` in `checks.mjs`), so a change to
  the plate's shader or to one hand's library runs only the lab checks that use it, not
  all 68 on SwiftShader. Its trace also found what it called 19ak-5, an id main already
  gives the shipped re-run fix: paths named in comments make every check reach
  `chromium.mjs`'s neighbours. That is 19ak-4's over-read, and is written there. (c)
  **Shipped:** the Mac shards wait for `tsc --noEmit`. (d) **Measured and left:**
  building the app once on ubuntu for all five shards. `dist/` is 116 MB (the films in
  public/) against a 15 s build, so the upload and five downloads would cost more than
  the builds they replace.
- **19ak-4. Open, found by 19ak-2: `npm run quick` lists every Mac check as "on the Mac
  only".** Its test for a check that serves the app read the trace, which over-reads (most
  scripts name `scripts/startup.mjs` in a comment), so all 96 read as serving the app and
  none of the 68 lab checks runs under `PW_WEBGPU=1` as its header says it should.
  `checkReads` now gives `site` from esbuild's import graph; quick should use it for
  `here`, once a session has timed the lab checks on software WebGPU. #672's trace (19ak-3
  (b)) found the same over-read from the other side: paths named in comments make every
  check reach `chromium.mjs`'s neighbours, so one fix to how the trace reads comments
  serves both.
- **19ak-8. Open: the three quarantines renewed 2026-11-15, to 2026-12-06.** The first
  three quarantines (19aa-7, 19aj-1, 19aj-2) ended on 2026-11-15 with none of the three
  fixes shipped. That morning about half the open PRs (a count of PRs, not of runs) went
  red on startup's "moving for good no later than the old way", the show's own wait 2.8
  to 4.3 s against the control's 1.0 to 1.5 s plus its second, on PRs that do not touch
  the opening; the Blow stroke's and the wall's lines block again too. Each is renewed
  for the 21 days the rule allows; no bar moved, and main's deploys still hold all three to their bars. Two things
  to read before 2026-12-06: whether the startup line got worse after #861 (19ah-9b's
  two behind lanes, `LATER_LANES` 2, sharing the GPU with the show's opening; deploy 849
  at 37bae99, which carries #861, passed it), and whether 19aa-7d (#878, the control's
  compile stop priced) moves the control's side of the line. A second renewal is not
  the answer: fix the item or take the line out of the bar with its own reasons.
- **19ak-9. Open: the quarantines of 2026-11-21, to 2026-12-06 (intro 9c, the drawwall
  control).** Reported: "The PR runs keep failing. All the time." Measured over the
  `Checks` runs of pull requests from 2026-11-14 to 11-21 (none ran 11-16 to 11-20): 52
  red of 93 that finished. On 11-21, 11 of 26 were red, and 8 of the 11 were the intro's
  9c on `Measure · browser` (ubuntu), "N changes during the 4 render compiles", red on
  main's own deploy too (run 44895188598, ec9dfd0), on PRs that do not touch the loading
  line. 3 of those 8 were also 9 and 9b's "no opening in the prepare log", the check not
  finding the log, which #900 (14v-12b) fixes and which is not quarantined: its line reads
  "never", and a line that read nothing is not the flake. Two more were the drawwall
  control, "lands on the wall elsewhere ... median ~390, centre none", the same numbers on
  every run since the 11-21 merges, so a change of behaviour (8-draw-a-7, #900 prints
  the display's own account of it), not noise. Both are quarantined on pull requests
  from 2026-11-21 to 2026-12-06 so unrelated PRs stop going red on main's reds; no bar
  moved, main's deploys still run both lines, and the line still prints in full as a
  warning. The PR that fixes each (#897 for 9c, the 8-draw-a-7 fix for drawwall) takes
  its entry out. *Found 2026-11-21 (PR #679's run 44927401897): 9c's entry never held,
  because `scripts/intro.mjs` printed "1 of 14 FAILED" and never the "13/14 checks
  passed" tally that `quarantined()` in `scripts/checks.mjs` needs before it honours a
  line; the films PR adds the tally line (the drawwall harness already printed one).* *9c's entry came out with #897 (14v-12's loading line holding its count until the render compiles are all asked), the fix it named; the drawwall entry stays until 8-draw-a-7.*
- **19ak-10. Decided: a deploy still trusts a PR run that was green through a
  quarantine.** `deploygate.sh` rules 4 and 5 trust a PR's green `Checks` run, and a run a
  quarantine held green is green, so a line red on the merged tree can go live on the PR's
  word; docs/ci.md said main's deploy holds every line to its bar, which held only for a
  deploy that ran its own checks. On 2026-11-21, 7 of the 15 green PR runs were held
  green by startup's quarantined line (19aa-7) and one by the wall's (19aj-2): the
  job's `Quarantined: <check>` warning annotation says so, and a gate could read it and
  run the checks itself. Put to the owner the same day with the cost: the site would stop
  updating until the startup line and 9c are fixed. The owner chose to keep trusting
  them. docs/ci.md now says so.
- **19ak-12. Open, found by 19ak-9: the live stream with AAC on GitHub's Macs.** Three
  runs (11-15 twice, 11-21 on #893, which does not touch the stream): "the audio covers
  the stream — 29.95 s of them against 30.57 s streamed", "the sound is where the page
  made it ... 85, 65, 58, 58, 56 ms" against ±31 ms, and once 3 clicks of 5. The same
  shape as 37x-4g-1 (the audio encoder's queue has no bound, so a loaded Mac emits AAC
  late), so it may be the app, not the check: read the run's `audioQueue` before
  touching the bar.
- **19ak-14. Open, found 2026-11-08: `npm run widedials` is red on main.** "Heat Spread at 2
  keeps the heat" reads ×0.9997, 0.9748 and 0.9657 where its bar wants the heat held. Not yet
  run down: either Heat Spread at 2 now loses heat it kept (a real regression in the heat
  field's diffusion) or the check reads a quantity that a later change made swing. Find which
  before touching the bar.
- **19ak-15. Open, found 2026-11-08: `oscout`'s `plate >= 10` is a fixed floor under a count
  that swings with load.** A main deploy went red on 9 kicks in 15 s; on the Mac the same count
  ran 10 to 24 before 14d-2. *Fix:* assert what the feature promises (each kick the ear hears
  goes out as a message), by counting the ear's kicks over the same window and holding the OSC
  count to them, not to a number. *Measure:* the ratio on a loaded and an idle run.
- **19ak-18. Decided: main's deploys honour the quarantines too, until 2026-12-06.** From
  11-21 12:26 PM Pacific the site stayed on deploy 869 while deploys 871, 872, 879 and 881
  were each red on a line already known to flake and that none of their changes reached:
  startup's "moving for good" (19aa-7), intro's 9c (19ak-9), the ear behind the wall
  (19ad-1) and the Live Show's film (19ak-19). Put to the owner on 2026-11-22 with the cost
  (a regression on one of those lines could go live while the entry holds); the owner chose
  to hold them on main too until 12-06. `quarantined()` in `scripts/checks.mjs` honours an
  entry off a pull request only before `MAIN_QUARANTINE_UNTIL` (2026-12-06), whatever the
  entry's own end date, so from that day main holds every line to its bar again without
  anyone taking anything out; a run outside CI holds every line. The ear's two lines and
  the Live Show film line got entries for the first time, and `scripts/liveshow.mjs` now
  closes on "N/M checks passed", without which no entry on it could hold. *Measure:*
  `node scripts/checks.mjs --self-test` (held on a push before the cut-off, red from it,
  red outside CI). *Open:* each line's fix is its own item; when 12-06 comes, a line still
  red on main is red on every deploy again, which is the point. `checkguard` flags an
  entry's end date moving later but not `MAIN_QUARANTINE_UNTIL`; moving the date into
  `scripts/checks.json` would let it.
- **19ak-19. Open, found 2026-11-21: the Live Show's "the Plate source's stream moves with
  the film" goes red when the test film's own clock stalls.** On deploys 871 and 872
  (owner-mac-2) and #900's first PR run (a GitHub Mac), the film the harness plays went 0.5
  to 1.3 s in a 2.5 s window, so the stream rightly showed a still bar; green on 867 and
  869. The stream is not the fault; the runner's load starves the film. *Fix:* make
  `moving()` in `scripts/liveshow.mjs` say when the film's own clock stalled (its `during`
  line already reads it) and hold the stream to the film it was given, then find why the
  film stalls under load. Never a looser bar. Until then the entry also holds a stream
  frozen while the film ran, the regression the line is for: split that case into its own
  line ("the film ran and the stream stood still") first. Quarantined on PRs and main's deploys
  2026-11-22 to 2026-12-06 (19ak-18); the entry ran out and was taken out by 19ak-37 (the
  moving line was green on main's deploy of 375c1e5: 12 columns of travel, the film's clock
  11.72 s). The stall's cause is still open, with no quarantine. On the Air (2026-12-06, under
  maclock, main and 19ak-37's branch alike, four runs) both moving lines were red every time: the
  film's clock went 0.57 to 0.63 s across the Plate source's 2.1 to 2.4 s stream and 0.00 s across
  the Mixer stack's, so the bar stood in one column. GitHub's Mac read the same lines green on
  375c1e5 (film 11.72 s, 3.28 s). So the film stops, not the stream, and only on the Air: next,
  read the video element's `paused`, `readyState` and the page's `visibilityState` across Go live
  there (suspect: the headed window occluded on the Air's desktop, which throttles the camera's
  frames). A frozen film can also redden the Mixer's square line: one Air run stood the bar in
  column 2, the edge test's inner column, and read "edge columns not the film's from row 6". The two frame lines beside it
  ("the Plate source's frames are the plate", the Mixer stack's "carry the film and are
  square") were red from 88c2c5f (#1177) for another reason: see 19ak-37b.
- **19ak-22. Open, found on main's deploy of 2026-11-22 (ebfa3324): Classic, calm, moves the
  plate beyond a drop's reach.** `npm run mirror`'s "and nowhere else" read 29.0 levels past
  the drift at row 4, column 4 against 26.6 allowed (layer 1), and 30.8 against 25.1 turned a
  quarter (28.3 against 27.7 on an earlier run), with 91 to 95 under the drop. Classic's
  plate has had a crowd of small cells since 38w-15 (#923) and the physics merges of the day
  (#930, #932), so what lies beyond a drop's reach is no longer still. Find whether Classic
  calm moves on its own (then the allowance should read the plate's own motion without the
  drop, as the drift column does) or whether a drop's reach grew. Never a looser bar.
  Quarantined on PRs and main's deploys 2026-11-22 to 2026-12-06 (19ak-18); the fix takes
  the entries out.- **19ak-24. Open, found on main's deploy 967 (f3414ffd, 2026-11-26), after the day's
  fifteen-PR merge sweep: 27 lines red, 21 of them green at deploy 931 (d8949fe).** Sorted
  by the PR that broke each and briefed to Antigravity in six PRs (labelled `fixes-main`):
  - 19ak-24a (partial — `startup` 0 built on a frame across 33 looks, `framereads` 18/18 with H2c-9 shipped and `h2c9` out of `--owed`, `encode` grain carry restored to 19/19; `openingtime --bar` still 74 asked / ledger 72 against `OPENING_MOST = 52`, left for the owner because Classic became Lava Pop under 38w-1 / 27f-9m and executes all 72 in its opening steps): the opening and the step's counts after 46a (#862, be69025).
  - 19ak-24b, `looksgrid --owed=preview` (four flat stills) and `benday` (after 43d-6, #913;
    **`benday` shipped in 19ak-28a**: it was red before 43d-6 too, a check-setup drift, not the PR).
  - 19ak-24c, `tools` (Press on the old plate "and keeps it", 225 → 173), `drawwall --app`,
    `wall`, `oillift` (after 15g-18, #914, and 18a-13n, #955). **Open, with a fix in
    flight:** PR #1027 (closed 2026-11-29 in the sweep of unmerged PRs, work in progress;
    start from branch `antigravity/19ak-24c-hands`) found two causes. MacCormack's
    conserving clamp loses 30% of the dye on a squeeze-film release on the old plate; and
    `div(velForced)` reads forcesB's `depthDrag` as compressibility, a 2.7x blowup. Its fix
    passes `depthDrag` in `A.a.z` and the squeeze texture to `macCormack` (`carry.ts`).
    Before carrying it, re-measure `tools`, `drawwall --app`, `wall` and `oillift` on
    main, since #1097 and #1063 changed the tools and the Press after #1027 branched. Its
    control change (`wall.mjs`'s comet control made a bass-drop, `drawwall`'s
    `oilTension: 0`) goes to the check-skeptic review before it lands, since a changed
    control may be a loosened check.
  - 19ak-24d, `rimhold`, `dropcolour`, `airlens`, `spikes`, `thick`, `airblow` (**part shipped**:
    `thick` `bodyAdvectPairSub` MC limiter matching `#948` `9/9`, and `rimhold` check 7
    unpoured trough capillary leak in `mixForce` past `OPEN_RIM` fixed `0.20 → 0.26`;
    remaining check-vs-physics reds need check/deep-solver decisions: `rimhold` 6 (`0.59` vs
    `0.6` after `#946` 44 cSt oil), `airblow` 5 (`oil +4.65%` after `#946`; `ferro` `+31.12%`
    vs its colour `+23.69%` partly from `phaseVelocity` `front`), `dropcolour` 4 (`0.103` after
    `#889` `granulation = 0` under `splodascope` `saturationBoost = 1.3`), `airlens` 9–10
    (`23` vs `41` after `#889`, same as `19ak-24i`), and `spikes` 5 (`6/6` at `3271c994` with
    `16 vs 8`; `#859` moved `b1` `7 → 8`)).
  - 19ak-24e, `live --codec aac`, `liveshow --stack`, `videolamp`, a show night:
    - `live -- --codec aac` (3/3 green alone, 45/45) and `liveshow -- --stack` (3/3 green alone, 28/28): load/phase on deploy 967 (`liveshowstack.mjs:258` compares col 0/15 vs col 2/13, which hits the white bar on row 6 when the last decoded frame lands there).
    - `qa` ("no section is more than three screens deep — deepest is 3.1 screens"): bisected to `#889` (`3bb0899b`, `38u-11` adding `glassSlide` cord to `Crowd Plate`, growing `Patches` from `2205/758 = 2.91` to `2327/758 = 3.07`); fixed in `PatchesSection.tsx` (2×2 LFOs and 2×1 Envelopes in the sheet). Full `npm run qa` remains blocked at `origin/main` on `49c-2` (`#963` unhooking `overlayUp` at `<1024px`).
    - `videolamp` (0/3 alone, 9/11): bisected to `#755` (`6d11ce66`, `18e-2`, `19.57/3.57/3.91, flat 0.00` → `17.36/5.05/4.58, flat 8.68`); open for Claude Code (`scripts/videolamp.mjs` measures screen `(0.72, 0.5)` r=`0.12` where `uvToFluid` maps fluid `(0.72, 0.5)` r=`0.12` to screen `(0.83, 0.5)` r=`0.18` — `0.00` middle/far at true coords — and its `rim > 3 * flatRim` control predates `18e-2`'s real `|∇OPL|` pupil loss, which darkens the flat rim by `30.19` vs `58.27` on stripes).
  - ~~19ak-24f, Lava Lamp: `lavacycle`'s control (no cool glass, the wax still falls) and
    `lavaround` (after 27f-9q, #866, met 38w-31, #954)~~ **shipped in 19ak-25** (below).
  - ~~19ak-24g, `filmlook`'s two camera lines~~ **shipped**: 38h-6 (#750) rightly took the
    camera's rainbow away at every Film Physics, and the lines still measured Film Physics 1
    against it (0.3 against 0.3); re-read on the film's own footprint (9/9).
  - ~~19ak-24h, `heldpress --owed=presstwist`~~ **shipped**: it passes since 15g-18, so the
    owed id is out.
  - 19ak-24i, `nolight` 9, open: the camera's bead rims read 4 levels over the plate under
    them at every commit from d8949fe to f3414ff; the bar is the ball's gain of the
    projector's brightest pixel, which the dye's grain lifted to about 170 until 38u-8
    (#889) made the dye smooth by default, so the bar fell from 4.0 to 3.87 with no rim
    pixel moving. Read against the camera's own plate it is 3.3 over a pixel's own
    gathering and 2.2 over the brightest the plate is under that drop. The shader's gain
    (`focus` in plate.ts) multiplies the plate under the same pixel, so either the line's
    ring (0.8 to 1.1 of the nominal radius) sits inside the drawn drop's 0.8, where the
    gain is larger, or the drop draws a few levels of light. Measure the drawn radius in
    `beadTex` against CAM_BEADS first. Never a looser bar.
- **19ak-25. Main's three reds at deploy 1053 (58395d1, 2026-11-27), fixed in one PR.**
  - ~~`lampzero`: Classical Vibe 0% different from itself at Lamp Ground 0~~ **shipped**: the
    owner's look (34b-7, #1010) is a Photograph, and plateUniforms.ts sends the shader a Lamp
    Ground of 0 for every Photograph, so its saved 1 never drew. Set to 0, what it drew.
  - ~~`qa` (a show night) stopped at its sixth line~~ **shipped**: since 49b (#962) there is no
    floating overlay at any width, and the suite's 900 px steps waited 60 s for the overlay's
    Band button (5 checks run on every deploy since 11-26). They take the desk's ways now
    (scripts/qaDesk.mjs: the Settings sheet's Sound section, the Looks grid, the File menu,
    the cue list and Go; the palette for MIDI, Songs, the Guide; F to freeze for the drag),
    and the Settings sheet is shut before the plate is measured. The whole suite runs again
    (128/144 on software WebGPU, the 16 others frame reads only a GPU makes). Found once it
    ran: the cue chips' remove and add buttons were 16 px (34b-6), now 24.
  - ~~`lavaround`: two leak meters and roundness 0.552~~ **shipped**: it never handed the solver
    the look's Oil Thickness (38w-31, #954, gave the other two lava checks theirs), so it ran a
    wax 5.5 times thicker than the lamp's. Handed over: 5/5 on the Mac (lip 11.5%, guard 16.1%,
    0.780 against 0.567), found by Antigravity's PR #984.
  - ~~`lavacycle`'s control (no cool glass) fell 0.86 to 0.81~~ **shipped**: Lava Lamp's Oil Weight
    0.6 to 0.5 (presets.ts says why; the cause and the value are #984's). 7/7 on the Mac.
  - 19ak-25b, open: the lava control's window is narrow: Oil Weight 0.45 fails it (0.88 to
    0.82), 0.5 passes by 0.02, 0.6 fails at the bar (0.86 to 0.81). Find why the control is not monotonic in the wax's weight with no
    cool glass (the tight ball's heat given to the water above it, 27f-9q's Oil Tension 4)
    before the next change to the wax's weight or tension. Never a looser bar.
    2026-11-29 (38f-3, the owner's choice): the bar this window was read on, "within 0.05 of its
    highest at 40 s", held only on the lab's 1/60 step, where main's lamp warmed the dye 13 times
    what Lava Lamp's own step gave; on that step main's control fell 0.87 to 0.13. The control now
    asks for the cool glass's gap (0.3 over the lit lamp's lowest, and never under 0.55); the
    weight sweep above is owed again on the new bars.
  - 19ak-25c, open (Claude Code): `lampzero` dies in a cloud session ("Execution context was
    destroyed" in its first lab, three runs in a row on this branch, whose only change it reads is one look's Lamp Ground); it runs on the Linux runner and the
    Mac. Find what navigates the lab page there.
- **19ak-26. Main's slow checks red on every deploy of 2026-11-28 (runs 1080 to 1119).** None
  came from that day's merges: the cloud shards' lines were red on every deploy from run 1080
  (the first read), the Mac's since 1084. Fixed in one PR, each the check reading a name or a
  place the app had moved, or the app losing a control:
  - ~~`assistant`: the relay's room keys 75 against the page's 86~~ **shipped**: 51c's projector
    keys (Lamp, Focus, Shutter A/B, Cross, Deck, Rack), `filmRing` and `keepFull` were in
    RIG_KEYS but never in server/assistant-room-keys.json, so the assistant could move the
    projectors outside Full mode. Rewritten from the page's lists.
  - ~~`inktitle`: no phone file binds inkTitle beside the word Title~~ **shipped**: 49d (#1006)
    named the switch "Song titles" on the desk and the phone; the read now takes the desk
    Toggle's own name and asks the phone for it.
  - ~~`tiers` 8: tiles=7~~ **shipped**: Song ID's tile went with Song ID (#999); the read names
    the seven tiles in order instead of counting eight.
  - ~~`liveshow`: the free note's words~~ **shipped**: 49j (#973) gave the panel the one lock card
    ("Unlocked by ChromaGlass Home or Pro"); the read asked for the old "Home and Pro".
  - ~~`remotemix`: Lamp, Focus, Focus Dissolve, Level 44 px tall~~ **shipped**: 49h (#971) set a
    touch fader's name button to 44 px; back to 48 (the touch rule), icon kept.
  - ~~`tippad`: a thumb drag on the phone tipped nothing~~ **shipped**: the pad sat below the
    844 px phone's fold (middle at y 869) and the touches landed on nothing. Scrolled to, as a
    thumb would, and the line now says the pad is on screen.
  - ~~`followview`: page.click timed out~~ **shipped**: the track panel's only opener was the old
    overlay's music button, deleted in 49c-2 (#1040), so nothing in the app opened the panel
    (the tag by hand, the listens, the takes). ⌘K has "The track" now; the check opens it so.
  - ~~19ak-26a `layout` at 1024: -14 px with a seventh dot~~ **shipped**: the crash report
    button came back into the header's cluster (49c-5, #989: 32 px and a 6 px gap), which left
    a cloud session's 1024 at level 1 with 0 px to spare and put CI's Linux runner (wider
    words) at level 2 before the check added anything, 62 px clear. The check's span (the room
    left plus 8) is not a dot: folded, a seventh dot goes into the Status button and the header
    does not grow, so a span there ran 14 px under the switch measuring nothing the header
    does. The span now goes in only from a level that can fold, and every 1024 header, folded
    either way, then takes a real dot, a take's Rec dot (R), and must stay folded and clear.
    The layout itself is right (folded at 1024 is the design: 8h). Shown in the cloud with a
    45 px stand-in for the runner's wider words: the old check -23 px and red, the new 20 px
    and green; unchanged without it (86/86).
  - ~~19ak-26b lab9~~ **shipped**: `moiré sheets` died loading its modules: src/lib/stageClocks.ts
    and three it reaches (projectorBank, focusDissolve, projectorFocus) imported without the
    `.ts` node needs (51c-2/48s-7 era), so the run exited 1 before its first line (now 15/15).
    `lean display`: Mushy Mushy and Soapy Mess, two of the owner's saved looks shipped in 34b-7
    (#1010), carry Glitter 0.87, the first looks to open with the lens pass (gpu/glint.ts), and
    the display under that pass was only ever built whole, so they drew whole. It is now chosen
    as the focus pass's is (`sceneDisplayFor` in gpu/plate.ts: lean where the canvas's lean mask
    covers the draw), built lean behind the show for a look that opens with the lens up
    (`Opening.lens`), and named in `lastDisplay` (the lens draw used to leave the name of the
    draw before it). The lens pass itself stays behind the show. 2 of 3 -> 3 of 3 on those looks.
  - 19ak-26c, open: a harness that imports app source by path in node (`moire.mjs` imports
    lib/stageClocks.ts) dies at load when one module on that path imports another without
    `.ts`, and only on main's deploy when the harness is a lab or Mac one. A logic-shard sweep
    that loads every `src/` module a harness imports by path, so a PR's CI names the import.
  - Still open and owned elsewhere: `looksgrid --owed=preview` (19ak-24b's four stills flat at
    32 px), `openingtime` 82 pipelines against 52 (19ak-24a), the Mac's `benday`, `wall`,
    `canvasloop`, `lavaround` (19ak-25b), `songrender` same seed 232 of 240 frames differ,
    the fifth shard's oil/rim/foam/kick lines (red since 1084), `nolight` 13 (31s-2h).
- **19ak-27. The Mac `show` shard's reds on main of 2026-11-29 (deploys 1176 to 1206): the
  machine decided them, not the commit.** Four lines were red, and which runner took the
  shard said which: `lavacycle` line 5 and `lavaround`'s leak meter on both of the owner's
  runners, never on GitHub's; "Play: a drag streaks" on `owner-mac` only; `offthread`
  everywhere. The owner's Mac runs two shards at once (19ah-6), so the show shard's timing
  lines are read while another shard draws beside them.
  - ~~19ak-27a Play's drag read as a press~~ **shipped**: Chrome holds `touchmove` for the
    page's next frame and Play reads the hold with a timer, so on a page blocked 100 ms a frame
    the timer ran before the queued moves and three drags of four were presses (200 ms: four of
    four). Play now judges the drag by the events' own stamps (`Finger.dragMs`,
    lib/playGesture.ts); `scripts/phoneSlowDrag.mjs` drags on a page 200 ms late each frame,
    stamped on the finger's clock: press on main's code, streak after, with a still hold on the
    same page still a press. The old unstamped line stays as it was: CDP stamps each move when it
    is sent, after the page took the last, so on a slow page it still reads the page's speed.
    Stamping it changes a red check's input, the owner's call.
  - ~~19ak-27b `lavacycle` line 5 and `lavaround`'s leak meter~~ **closed, nothing to fix**: on the
    Air alone under maclock (no runner job), main at 15a9c9d (2026-12-01) and 8d56fd6 (2026-12-04)
    both passed, `lavacycle` 7/7 (no cool glass now stays over 0.57 after its peak, where the
    Air's CI runs fell to 0.40) and `lavaround` 5/5 (lip open loses 20%, roundness 0.784). Both runs
    are after 38f-3 (#1134), whose Metal f16 rounding is what changed; the series are the same
    number for number on the two days, so it is not load.
  - 19ak-27c, open: `offthread`'s "at most a quarter as late at the 95th" sits on what the Air
    measures. Alone under maclock: 7.7 -> 2.2 ms on 2026-12-01 (0.29, red), 8.9 -> 1.2 on 2026-12-04
    (0.13, green, all lines ok); in CI beside a second shard 12.9 -> 7.9 and 9.7 -> 5.9. The worker
    is a quarter as late on a quiet Air about half the time. The owner's call: whether the line
    reads the median of several windows, the bar moves, or the show shard runs alone on the Mac.
- **19ak-28. Main's red print, edge and lava lines on the deploys of 2026-12-05 (06d75b4 to
  6721907), all on GitHub's macOS VMs.** Each read the same numbers on every run, so none is the
  runner's noise; each was reproduced or bisected in the cloud lab (SwiftShader), worktrees with
  their own `node_modules/.cache` (the lab's bundle is cached there, so worktrees sharing a
  symlinked `node_modules` race and give mixed answers).
  - ~~19ak-28a `benday` "the dots cover the lattice's share of the tint"~~ **shipped**: red on
    every deploy back to 2026-11-27 at least, and at 43d-6's parent too, so not 43d-6. The check's
    deeper wash (0.11) had come to read 255,107,107 unprinted, a coverage of 0.58, past the
    0.22-0.55 band the check declares, onto the print's solid ramp (0.55-0.70), which tints the
    paper between the dots (252,232,232): 33.0% red ink against the dots' 28.1%. The washes are
    laid thinner (0.088 and 0.096, reading 0.35 and 0.42), as 1a's drift was met before, and a new
    line asks both washes are in the band, so the next drift fails as the setup. 28.1% and 28.1%
    now, against 28.3%; the bar and the print are untouched.
  - ~~19ak-28b `dropcolour` "the edge passes between the two colours"~~ **shipped as 53-3f**,
    the check unchanged: 0.052 -> 0.138 (bar 0.1) at 53-3 (#1186), and the owner chose the physics
    over the check. Measured cell by cell, the physics was not what moved: the solver's edge was
    the same to a few thousandths with and without 53-3 and no cell of its fields was off the line
    by 0.05. The check read 0.055 at 56, 64 and 70 steps and 0.138 at 59 to 61, and main's 256²
    read 0.002 at 60 steps and 0.101 at 64: the display took the water's colour as the whole dye
    less the oil's, two 8-bit numbers near 2.0 whose difference is 0.051, and one rounding step
    (0.031) halved the water's blue in an edge cell. packOil now packs the water's dye in a word of
    its own (53-3f): 0.066 at 128² and 0.064 to 0.069 from 50 to 120 steps, 0.066 at 256² at 60
    and 64 steps.
  - 19ak-28c, open: `lavacycle` "it is the wax's swelling that the warmth lifts it by" (from 40 s
    0.27 against 0.25) and `lavaround` "the wax holds round" (0.673 against 0.72). Green on
    GitHub's VM at c459bba (12-01) and on the Air at 8d56fd6 (12-04, roundness 0.784); red at
    9506e6f, ff42fb8 and 6721907 (the show shard was cancelled at 06d75b4). Not bisected: on
    SwiftShader `lavacycle` runs past 30 minutes. Suspects, in order: 53-3 (#1186; the wax is the
    oil phase, and `lavaround`'s 256² gets two thirds of its old mix, `lavacycle`'s 128² a third),
    38r-16 (#1195, the Laplace pressure's curvature), 9x (#1204). Bisected on the Air under maclock
    2026-12-05 (Metal, one check at a time, a worktree of its own): `lavacycle` first goes red at
    90818a0 (#1186, 53-3), twice the same: the lift with the swelling taken out 0.12 (8d56fd6,
    a40d172) → 0.38, and "goes round again" without the cool glass falls to 0.54 against 0.55;
    #1195 moves them to 0.28 and 0.43; #1204 moves nothing. So the wax at `lavacycle`'s 128², now
    un-mixing a third as fast a step, rises without its swelling: a physics item for 53-3c/53-3e,
    not a check's. `lavaround` is green on the Air at every commit tested (roundness 0.784,
    0.784, 0.778 at #1186, 0.741 at #1195 and on main, bar 0.72), so its 0.673 is the hosted VM's;
    #1195 took 0.037 of its margin.
    2026-12-06 (53-3g, the Air): the rise with the swelling taken out was haze, not wax: the bodies
    stayed at 0.08 to 0.12 of the height while the oil in cells under half full went 13% → 52% and
    the warm water carried it up. The oil's edge is now held at 256²'s relaxation a second on coarser
    grids (Jacqmin's equilibrium bound): that line 0.30 → 0.15 (bar 0.25), haze 19%; `oilpace` 6/6,
    `lavaround` 5/5 (0.786), and twelve other 128² oil checks the same totals as main. Still red:
    the no-cool-glass control (lines 1 and 2: 0.52 at 40 s and lowest 0.40, bars 0.55). That lab
    turns over fully at 256² and 384² on either pace (lowest 0.16, 0.23), so the line only ever held
    at a hazy 128² (0.59 to 0.61 before 53-3); rewriting it is the owner's call (asked 2026-12-06).
- **19ak-29. Main's solver reds of 2026-12-05 (deploys 47498865971 to 47517502192): lab4's pinned
  grids, and the Mac `open` shard's rhythm sheet and standing domes.** Three lines, three causes:
  one check's own call, one line a week red, and one the Mac alone can read.
  - ~~19ak-29a `npm run encode -- --grids`, "A pinned grid solves as well as the ladder's": every
    residual 0 and every ratio NaN~~ **shipped**: the check reads its residual by dispatching the
    solver's own `hsRestrict0` once more after a step, and 38r-16 (#1195) gave that kernel a fifth
    buffer (the air edge's jumps) and an open-rim argument without this caller. One bind group entry
    short, WebGPU refused the pass and the read came back zero; the solver was never wrong.
    `scripts/encode-solve.mjs` binds it as `hsCycle` does (`wetJumpBuf`, the flag, the buffer in the
    group's key): 0/2 to 2/2, worst 1.43x at 992², the number the entry has carried since 2026-11-07.
    The same read is `npm run encode`'s own residual lines (lab), red the same way.
  - ~~19ak-29b `npm run sheet`, "the sheet leaves every other press its memory"~~ **shipped**: red on
    every Mac run since 18a-5 (#1063, 2026-11-28), a week unseen because main's Mac shards are nearly
    always cancelled by the next merge. Its 2% held throughout (0.21%); the clause beside it asked
    that a hand press alone still close its disc after the hand, which was `gapMemory`'s tail
    (−4.4e2 a step), and 18a-5 took the memory off the thin gap on purpose (a Stokes film stops with
    its hand; the rate is the gap's own change). The sheet runs only on a thin gap. The clause now
    asks what 18a-5 and 38l say the press does: a dent at least half the press deep (0.0031 of
    0.004), its disc opening at Stefan's rate worked out from its own gap, to 1% (0.009%; the
    check-skeptic found the first wording, the rate against the gap's own change, true by
    construction). The 2% is as it was, and with the suction skipped wherever the sheet lays a
    change it reads 95% off, so the line still has its fault to catch.
  - ~~19ak-29c~~ **shipped 2026-12-06 as #1218 (`f196e6d`, merged by 19ak-33)**: every top past 1.05
    within 0.08 of the magnet must lie within 0.02 of its axis, however many (the owner's choice).
    Was open, the Mac's: `npm run standing`, "turned down under the onset, they lie back
    down". On GitHub's Mac it passed at c459bba (12 domes; let down, peak 1.08, 365 cells past 1.05
    in 1 top, 0.005 off the axis) and is red from 9506e6f (#1204, 9t-3/9t-8/9ad: 16 domes; let down,
    peak 1.06, 115 cells past 1.05 in 2 tops within 0.012 of the axis, where the line allows the
    field's heap one). It does not reproduce on the cloud's software GPU, where the same legs read:
    at 06d75b4, 11 domes, then peak 1.090, 413 cells, 1 top a cell off the axis; on main, 16 domes,
    then peak 1.034, no cell past 1.05, no top (what #1204's own 9t-8 note reports). So #1204 took
    away the heap the line was written round, and on Metal the layer is read with two low humps
    where it stood. Whether they are still sinking at the leg's end or held there is the Mac's to
    read (25 s a run there; 100 minutes here, two at once): the same legs read 240 and 480 steps
    on, with the map round the axis (the scratch `lie.mjs` beside the handoff prints both). Held is
    not what 9t-3's focusing predicts (it acts past `SAT_FLAT` 0.36, 1.2 of full; the humps are at
    1.06). No bar moved here: the limit of one top is the owner's if the answer is "still sinking".
    Also read in #1204 and to be checked with it: `lift()`'s tangential stiffening (9ad) scales
    `|B_xy|` by `MAGNET_BS` (0.148) where the normal part scales `|B_z|` by
    `SPIKE_ONSET / LIFT_ONSET` (0.0063), so at a tangential field equal to the onset the term is
    1.1e-3 against the 0.14 the normal scale would give (and against 1 for the lift it is taken
    from): near the onset, where 9ad's flat-field ring is, it is a hundredth of what the same
    magnetisation law gives the normal part.
  - 19ak-29d, open (found on the way): a check that dispatches one of the solver's kernels itself
    (`encode-solve.mjs`'s `hsRestrict0`, and any other `s.hsRun(` or `s.dispatchBuf(` under
    `scripts/`) breaks without a word in the PR that changes the kernel's bindings, because a pull
    request runs no lab shard (19ak-20). Either the solver exports the bound call (one
    `restrictResidual(pass, pressure, out)` the V-cycle and the check both use), or `npm run wgsl`
    counts each such caller's resources against the kernel's bindings in node, where a PR does run.
- **19ak-30. Main's `qa` Silent line and `openingtime` count, red in the weekly crash-report
  check of 2026-12-05.**
  - ~~19ak-30a `qa` "choosing Silent stops the band" (volume 35.8 before, Silent not lit, volume
    null after)~~ **shipped**: the app was right, the read was not. QA-33b-5 (#1176) made the
    sound sources a radiogroup (`aria-checked`, no `aria-pressed`) and `qaDesk.mjs`'s
    `chooseSourceOn` read `aria-pressed`, null on every source, so Silent and the Band both read
    "not lit" while the volume went 21.6 → null. It reads `aria-checked` now: Silent lit, volume
    null after; Band lit, volume 28.8 (`scratch` run on the built app, software WebGPU).
  - ~~19ak-30b the height field's kernels built on Classic's first frame~~ **shipped**: since
    27f-9m a look's own oil is laid on the solver's first step (`layOil`), which sets the height
    field (31s-1, 29c-13) live, and `SurfaceHeight.prepare` built all its kernels `later`, so the
    first step built ten on the frame (`openingtime`'s per-pipeline log: surfaceSeedMix,
    surfaceAdvect, surfaceAdvectOn, surfacePrepLevel, surfaceCoarsenProp, surfaceTail,
    surfaceSmooth, surfaceRestrict, surfaceProlong, surfaceFluxFinish, all by
    `createComputePipeline` after the opening list was done; about 3 s of frozen first frame on a
    cold Mac at 14v-10's 0.36 s a compile). They are in the opening when `Opening.oil`: ledger
    76 → 86, built on the frame 10 → 0, asked before the first step 88 → 88.
  - ~~19ak-30c the owner's call on `openingtime --bar`~~ **decided 2026-12-05, the owner: keep 52, owed**.
    The run line in `scripts/checks.json` carries `--owed=count` until the kernel fusion of
    [53's 12d](53-speed-then-visuals.md) ships; that PR takes the id out (the line goes red the day
    it passes with the id still listed). The question as it stood: `openingtime --bar`, 88 asked against `OPENING_MOST = 52`.
    46a met 52 on Classic's ledger (#862, 2026-11-26, 54 asked); Classic has been Lava Pop since
    38w-1 / 27f-9m, and its opening now runs the mix, the bodies, the cap faces, the slump, the
    split carry and the height field (86 in the ledger, each asked in the first steps, 19ak-24a),
    plus two `later` builds that start before the first step (`display rgba8unorm`,
    `gapReshape`). 52 is a fifth under the old Classic's 65, so on this Classic it is the kernel
    fusion of 53's 12d, not a fix. Whether the bar follows the look (a fifth under 86) or stays
    owed until 12d is the owner's.
  - 19ak-30d, open (found on the way): `npm run startup`'s "no pipeline built on a frame" exists
    for exactly 19ak-30b and did not name it on main. Read whether its open shard reached Classic's
    first step with the height field live (the oil is laid on step 1), and if not, why.
- **19ak-31. Classic's cells and the ferrofluid's rounding, red on Metal since 11-29** (the `open`
  shard: classicdish's held drops, crisp rims and dark halo; ferrorest's 9ae rounding). The brief
  blamed 38r-16 (#1195); main's old Mac logs show every line already red on 12-01, gone red on
  11-28 and 11-29 while main's Mac shards were cancelled on every deploy. A bisect over main's
  commits on GitHub's Mac (each commit's own check, PR #1228) found three causes:
  - ~~19ak-31a held drops (10 of 18, 13 of 16; bar 75%)~~ **shipped**: first red at 38e-2c (#1126,
    18/18 → 11/18). Film Hold's cells read κ at the edge's middle, inside the other edge's band,
    while Film Hold took back the cell's own κ, and their pull was spread with the body's. Films
    are now read and laid as threads are (the cell's κ, the thread's kind and spread):
    15 of 18, 15 of 16; droplaw 14/14, pinch 6/6, beads 5/5, bodies 17/17, rimstir 8/8, filmhold and
    foam green, as on main (capFace.ts says why).
  - 19ak-31e, open (found on the way): each half of 19ak-31a alone holds 13 of 18; a film kind of
    its own spread at the body's width, 13 of 18. Why a film's pull needs the thread's narrow spread
    and not the body's is not traced; read it, and whether it stays stable at Oil Tension's top.
  - ~~19ak-31b ferrorest 9ae (τ 21.5% apart at 256²/384², bar 10%)~~ **shipped**: first red at
    29c-13 (#1142, 2.1% → 16.9%). The rim carry's fitted plane read a window of fixed cells; it is
    now a stretch of the plate from 256² up (width, reach and floor × n/256): 2.0% apart, ferrokick
    0.00024 as on main. Scaled down at 128² it broke ferropress's water arm, so not below 256²
    (phase.ts says why). Thirteen other ferrofluid checks read the same on GitHub's Mac with it
    as without (ferrohold, domes, fingers, ferrohands, ferrodye, ferropour, ferrodrag, ferro.mjs,
    ferropress 7/7; ferrodrop's two dome-light lines, magnet's "GPU solver" line and ferrodrift red
    on both, so not this change's).
  - ~~19ak-31c dark halo (89.1% against 92%)~~ **shipped**: first red at #1064 (4a-clock-fade,
    47z-1, 9z: ring 95.1% → 88.0%), which moved Oil Bodies' display from packDyeBodies to
    packOil + decodeFluidBodies. The ring was not darker: the open water was paler (66 levels
    against 49), because decodeFluidBodies took the oil fraction as the column's oil cover, and
    Cahn-Hilliard's tails leave the water a trace of it (2% one cell past a rim, 0.35% at eleven,
    no oil dye in it) which, as clear oil side by side in linear light, let the bare lamp through.
    The cover is now the fraction between the band edges Crisp Edges reads as pure
    (OIL_PURE = (1 − tanh(CRISP_BAND)) / 2, plateInterface.ts says why); each liquid's dye is
    still split at the fraction, so the oil's dye is never summed into the water (one remap for
    both read 98.0% but darkened dropcolour's water beside the drop, 0.2045 → 0.1582). Lab,
    Classic seed 1, 300 steps: ring 88.9% → 102.6%, open water 66.0 → 49.5 levels (49.1 with the
    decode off), crisp rims median 1 px, 97% kept (80%).
  - 19ak-31g, open (found on the way): a faint fringe of the oil's own colour stays a cell or two
    outside each Classic rim (52.7 levels against the open water's 48.5 at 5 px on a 1024 px
    render), the band's tail at 1 to 2% oil fraction with the oil's dye in it, drawn at its cover
    in linear light. Read the cover from the distance to the half contour (as crispInterface does:
    eps = 2s(1 − s)/|∇s|, u = atanh(2s − 1)) rather than from the fraction, within the display's
    size limit (plateInterface.ts, 47z-1f).
  - ~~19ak-31f, open (found on the way): classicdish's crisp-rims line is red on its control arm
    only. With Crisp Edges off it finds 150 rims within 3 px of the oil's half (needs 500) and the
    gate turned upside down finds 142 (must be under half). The on arm passes (1,829 rims, median
    1 px, 65% antialiased). Measured where the off arm's green crosses its half level: at an oil
    fraction of 0.1 to 0.2 with this decode, 0.4 to 0.9 with the old one. The soft band is now
    mixed side by side in linear light, so its half level in display levels sits where about a
    fifth of the light is the oil's, about 3 px out from the oil's half, at the gate's edge (any
    blurred edge's display midpoint sits on its dark side). The old decode passed rises but its
    off arm's span was 58 levels against RIM_SPAN 60. The owner chose (2026-12-06) to measure
    the rises in light: the line finds and times each rim on the picture turned back to linear
    light, bars unchanged (RIM_SHARP, RIM_SOFT, RIM_GATE, RIM_RISES), so a soft band's half level
    sits at the oil's half again. Needs check-skeptic and `Check changes:` naming the input.~~
    **shipped**: the line decodes each green byte with the plate's own 2.2 (physLight) and finds,
    normalises and times the rises in light; RIM_SPAN stays in display bytes; every bar as it
    was. With it, from check-skeptic: one count per rise (a byte of dither at a dark frame's half
    level is 0.026 of the span in light, past the 0.02 skip), the oil fraction at the half level
    printed per arm beside the off arm timed on bytes, and a throw if Classic rests above Light 0.
    Lab, SwiftShader, 300 steps, off arm: seed 1 118 → 1,576 rims (median 9 → 7 px, gate upside
    down 139 → 153), seed 2 → 1,857 rims (7 px, 172 upside down); oil at the half level 0.21 on
    bytes → 0.34 in light (seed 2 0.22 → 0.37); on arm unchanged, median 1 px, 64–65%
    antialiased, 98% kept.
  - 19ak-31h, open (found on the way, check-skeptic on 19ak-31f): two things the light read
    leaves. The off arm's half level in light sits at an oil fraction of 0.34 to 0.37, nearer the
    half than 0.21 on bytes but not on it: the dye's band and the oil's band are not the same
    width (the tail 19ak-31g reads), so it is a question for the decode, not the line. And
    RIM_SHARP's median is a whole number of pixels: an edge blurred by σ 0.6 to 0.7 px reads
    2 px on bytes and 1 px in light, so in light the on arm passes a slightly softer rim than it
    did. A bar there is the owner's call (a half-pixel median from interpolated crossings would
    read it).
  - 19ak-31d, open (found on the way): ferrorest's 9ae went from 16.9% to 21.5% apart between
    88c2c5f (11-29) and 9ccaac0 (12-05) with the old window; not bisected. And grainedge throws on
    Foam Light ("too few to measure", a look with no dye, like litstage's 36a-3), red before that
    since 11-28 on its own lines 2 and 4. And the wider window costs more loads per ferrofluid rim
    cell at 512² (45² against 23², about 4×) and 1024² (89², about 15×): read phaseVelocity on
    ?debug's pass table (14ab-17), worst on a wide soft pour at 1024².
- **19ak-32. Main's long-red fifth, lab2 and show lines, unowned since 11-28 or earlier** (the
  plan run of 2026-12-05). Read back over every main deploy's Mac and lab2 jobs to 11-22: each
  was red on every run that got that far, long before the 12-01 the brief guessed (main's Mac
  shards are nearly always cancelled, so a week passes unseen).
  - ~~19ak-32a lab2 `lampzero` "Lamp Ground 0 is the plate before the lamp", red since #1148
    (11-29)~~ **shipped**: the check never drew. Its control (`scripts/lampcontrol.mjs`, today's
    `plate.ts` with the lamp's lines taken out) throws when a line has moved, and the plankton
    glow (48c-3) had moved two: both decodes now run for `U.lampGround > 0.001 || U.glow > 0.001`
    (the dye filters the glow's blue too), and the lamp's select left the `onGround` call for its
    own `let glowT0`. The control takes out the lamp's half of the guard and keeps the glow's, and
    turns `select(a, b, U.lampGround > 0.001)` to `a`. The control builds (it threw "found 0 of
    2 decodes through the lamp" on every lab2 run since).
  - ~~19ak-32b fifth `squeeze` "every kick's gap given back", red since #1044 (11-28)~~
    **shipped**: one kick a run pressed the old plate's discs on Bass Drop's thin gap ("discs:
    1 kicks"). A solver just attached (the opening's, a new grid's, a new device's) reads
    `thinGapLive` false until its first step, and a step lays its hands ahead of the solver's
    step, so on that step a kick pressed discs and a held glass or sheet was forgotten
    (`liftStep`). `FluidSimulation.thinGap` (`src/sim/thinGapNow.ts`) answers with the look's Thin Gap
    until the attached solver has stepped. In the cloud app (software WebGPU, its device lost and rebuilt every few
    seconds) disc kicks went from 5 of 7 to 2 of 8; the two left were steps the new device really
    ran on the old plate while its thin pipelines built (19ak-32f).
  - 19ak-32c, **shipped** (the owner lifted it, 2026-12-06: Edge Relief 0 in `base`): fifth `videolamp` "a glycerine pool bends the
    picture under its rim" (17.37 rim, 5.04 middle, 4.59 away) and its flat-film control (8.68).
    Bisected in the cloud (it reads the same numbers there): first red at 6d11ce6 (#755, 18e-2,
    the in-focus rim's pupil loss from |∇OPL|, real optics), 3abbf5b and b9c4f19 green. The
    rim now loses light out of the lens under any picture, which the control was written to
    rule out. With Edge Relief 0 in the shots (as the check already lifts the glass's other
    effects) it reads 19.57 / 3.56 / 3.91 and 0.00, the pre-#755 numbers: the bend itself is
    unchanged. The owner chose to lift it (a check input, named under Check changes).
  - 19ak-32d, open, not a steady red: fifth `kickbubbles` "laptop, Audio Impact 0.55: a kick
    releases air as often as it did" failed on 14 of the 28 fifth runs read (11-28 to 12-05)
    and passed on the rest (12-05 19:22Z: 58 of 122 kicks, 48% against 45% odds). Read its
    odds window against a run's kick count before calling it a flake or a fault.
  - 19ak-32e, open, Mac only: show `render-app` "the same seed twice draws the same frames"
    (232 of 240 differ, every show run since 1f4bd08, 11-28; green at e0821e3 and before but for
    one red at ee3020e). The only app change between is a6f4651 (#1053, 31s-2 caustics; it also
    gave the derive pass the surface height at binding 6). The log says where: A and B part at
    frame 8 in pixels and at frame 9 in the readback's density (meanDensity 0.82119049 /
    0.82119030), every CPU input in the digest equal; R (a fresh device after the loss) draws
    A's first 60 frames exactly; E1 and E2 (both after earlier renders) are one film. So a
    render on a solver or stage that has rendered before starts from GPU state a fresh one does
    not have, not from any dice. The cloud cannot run it: the software device is lost during
    the render ("the plate is not up yet"). A Mac thread: render A, B on a2a0604^ and a6f4651
    with `FR=16` (the scratch `seedprobe.mjs` in the handoff), then name the state.
    **Likely shipped with 19ak-35b (#1260, 2026-12-06):** on the Air the same line went 240 of
    240 apart from #1234 on, and a probe that hashed every field the plate carries at a render's
    begin named the state: the slosh dish's clock and kicks, stopped only by `stepSlosh`'s
    "no thin gap" branch, which a new solver's first step took until #1234. `forgetHistory`
    now stops them (and zeroes Plate Rock's swing and the dye's running sum), and the species
    poll's read joins the render's readback wait (`trackLanding`, `npm run speciesread`). The
    Air: render-app 26/26 twice. Whether the GitHub VM's 232 from frame 8 was the same carry
    (a slosh rung up by the live show before A) is for main's Mac shard to say. The probe:
    `stateprobe.patch` and `probediff.mjs` in /mnt/project-files/handoff/main-new-reds-19ak35/,
    for any "two renders differ" red.
  - 19ak-32f, open (found on the way): a new device's first steps run the old plate while its
    thin gap's pipelines build (`thinGapOn`, `prepareThinGap`), so a show that loses its GPU
    plays a few steps of the wrong physics on a thin-gap look. The opening's list exists to
    prevent it; the rebuilt stage's should build them before its first step too.
  - 19ak-32g, open (found on the way): `npm run lampzero` dies in a cloud session after its
    first lab ("Execution context was destroyed") handing ~200 pictures back from the page as
    arrays; the same check returning them as base64 runs. CI's runner has the room.
- **19ak-35. Main's new tools and show reds, and the same-seed render** (the plan run of
  2026-12-05 10:17 PM). Read over main's eight finished deploys since 12-05 12Z (GitHub's Mac VM ran
  every one), then measured on the Air under maclock and in the cloud.
  - ~~19ak-35a show `phone` "Play: a finger down drops, held still it presses" (press → press →
    dropper on 48d71d1 and f92d853, green between)~~ **shipped**: a touchstart the page handled
    more than `HOLD_MS` after its own stamp went straight to the Press, so the plate never drew the
    dropper and a tap on a stalled phone pressed. PhonePlay.tsx reads a landing as a landing and
    judges the hold after the plate's next frame. The line now reads the hand the plate drew frame
    by frame (`scripts/phoneSlowDrag.mjs` `fingerDownLines`, out of phone.mjs), and a new line asks
    it on a page blocked 600 ms a frame: red before (press → press → dropper, landing handled
    1200 ms late), green after (cloud 5 of 5; the Air's `PHONE_GPU=1 npm run phone` 395/395).
  - 19ak-35b, open: show `render-app` same seed / Evolve 240 of 240 differ. Bisected on the Air
    (every merge from fe6d15b to ebae11d renders 0 of 240 apart there): first red **6912183**
    (#1234, `thinGapNow.ts`). Not its answers: an instrumented render on the Air logged every
    `thinNow` ask, and A and B (and E1 and E2) get the same answers in the same order past the live
    show's prefix; the 33 asks before the new solver's first step say thin (settings 1) while the
    solver's own flag is false, mostly from `liquid.onDeposit`. Likely: those asks lay for a thin
    gap the solver is not yet stepping (19ak-32f), so what lands depends on when its pipelines are
    ready. Next: log `hsReady` / `thinBuilt()` per step in A and B; the fix is likely to build the
    thin pipelines before a render's first step, or answer thin only once the solver can step thin.
    Scratch: `instrument.patch` in /mnt/project-files/handoff/main-new-reds-19ak35/.
  - 19ak-35c, open: tools `loopseam --app` red on the Air too, deterministic (seam 0.26 against a
    median step 0.07, 3.9x; main and a branch that sent every frame through one 2D canvas read the
    same to the digit, so it is not the capture path). Red since f1dfc48 (#1247) halved Classic's
    median step at 16x16 (0.14 → 0.07) while the seam held at 0.23 to 0.26. A seam of a quarter of a
    grey level on a film moving 0.07 a frame looks like the codec: H.264 P-frames hold slow change
    in skipped blocks, and frame 0 is a keyframe. Next: measure the seam on the raw frames before
    the encoder, then try the loop's last frame as a keyframe.
  - 19ak-35d, open (runner-dependent): tools "Press … and keeps it" loses 13% on most runs and 19
    to 22% on some (GitHub VM 3 of 7, the Air 1 of 2: 243 → 189, then 310 → 292). The cloud plate is
    too slow to read it (9 steps a hold). Next: print the plate's steps across the hold.
  - 19ak-35e, open (GitHub VM only, once): wall "the gate skipped a show frame only where an ask
    drew" 40.1 against 35.2 with the two windows at 40.6 and 35.6 Hz. The gate's arithmetic
    (scratch sim with the wall check's clocks) does it once the show's callbacks run more than a
    refresh behind their stamps: every show offer reads as behind the last ask's draw and none
    spends. Spending far-behind offers did not change the count; drawing more breaks the 1.05 cap.
    The Air: 3 of 3 green. Not a bar change without the owner.
- **19ak-37. Main's quarantined lines after 2026-12-06** (the plan run of 12-06 05:17).
  `MAIN_QUARANTINE_UNTIL` (19ak-18) was 2026-12-06, so main holds every line to its bar again.
  - ~~19ak-37a flick (22s-1)~~ **shipped**: the check measured water's drag time on a thin gap
    that drags at 22 cSt since 38v-4; it now reads τ off the page (22s-1 above). Air: 10/10
    twice on the branch (water τ 0.333 s, liquid 1.135 against the drag time's 1.132; thin gap
    22.4 cSt, τ 14.9 ms, 0.0285 rad behind the glass against water's 0.379), main 4/8.
  - ~~19ak-37b the Live Show's two frame lines~~ **shipped**: bisected over main's deploy logs to
    88c2c5f (#1177, 14r-7): the photosensitivity card burns an 85% black band top-centre into the
    stream for nine seconds as the show goes on air, over the film's green band those lines read
    (band (58, 148, 49) on e7d6d5d, (44, 57, 43) on every run since). Red from 11-29, hidden first
    behind 19ak-19's quarantine and then the diskfloor exit 2 (19ap-1b). `liveshow --stack` now
    sets `showWarning: false` with the stack's other rows (Air: main band (44, 57, 43) red; the
    branch (58, 148, 49) and (58, 148, 48), green twice); the card has its own lines in
    `npm run showwarning`. Idea: a line that the card *is* in the stream when on (the band the
    old run read is that evidence), PLAN 14r-8's neighbour.
  - ~~19ak-37c sound f2 REAL_SHOW_CARDS on main~~ **shipped (a hold, not the fix)**: the owner
    chose (card, 2026-12-06) that his Dec 20 entry hold on main too, and only that one. An entry
    may now say `"main": true` (`scripts/checks.mjs`): off a PR it holds to its own end past
    `MAIN_QUARANTINE_UNTIL`; `checkguard` makes a PR that adds the flag name it. The fix is still
    reelreader's 47x-16, due before 2026-12-20, when main holds f2 to its bar again.
  - The other entries that ended on 12-06 (ears 19ad-1, drawwall's camera control 19ak-9,
    mirror's Classic calm 19ak-22) were green on 375c1e5 and hold nothing now.
- **19ak-33. Stalled PRs of 12-05** (asked 2026-12-06 by the plan run: fourteen Antigravity PRs
  sat unmerged, owed-claude, review-owed, conflicted or red, so the owner's Mac braked
  Antigravity all day; and three Claude fix PRs stopped that afternoon). None had a live thread.
  - ~~19ak-33a the green ones~~ **shipped**: #1232 (50c-7c-1) as `5346478`, #1206 (50e, the plate
    shader split) as `0d5ecef`, #1218 (19ak-29c, the ferrofluid domes) as `f196e6d`, each pinned to
    its green head.
  - ~~19ak-33b the ones those merges conflicted, and the conflicted ones~~ **shipped in one
    re-carry PR**: #1230 (50c-2a), #1198 (38u-6 and ten more), #1201 (18f-1, heat you can see),
    #1197 (38s, RM-D, RM-F), #1246 (53-12c), and the Claude fixes #1211 (19ap-1b, 34b-1b: the
    harnesses' exit 2, osc.md, two stills; its show-kit line gave way to 19ak-34b's) and #1215 (53-3f, dropcolour 4/4 in
    the lab after the join), each a merge commit on the branch so a bisect can
    step through them. #1201 and #1197 had each bound a texture at the derive pass's binding 7;
    joined, the pass could not build (`npm run derive` lab: "binding 7 UnfilterableFloat used with
    a filtering sampler"); the wetness moved to binding 8, derive 9/9. #1197's oil/carrier ratio
    now carries #1201's temperature laws. #1201 and #1202 ported onto 19ak-33a's plate split.
  - 19ak-33c, open: #1202 (38i, 38r-17, 38h-6, 38h-12, 38v-7, 48n, 31d) held back. At its own
    green head `bf9e5669` `npm run derive` loses the device (cloud lab, every run of four; main
    and every other PR here 9/9). A PR runs no lab check, so it went green. Its port onto the split
    is saved as `/mnt/project-files/handoff/stalled-prs-19ak33/1202-onto-plate-split.patch`; the PR stays open for the fix.
  - 19ak-33d, open: #1205 (46p remote snapshots) and #1203 (46h desk memo), `CHANGES` (three
    problems each, on the PRs). #1203's Mac app red was the hosted VM's NDI out; re-run.
  - ~~19ak-33e~~ **shipped in a second re-carry**: #1248 (53-13), #1249 (53-12d-1), #1252
    (52-13a-2), #1254 (52-13a-6), green but for main's own `watchcard` (f2) line, which 19ak-34c
    quarantined to 2026-12-20; a re-run checks out the PR's old merge with main, so they needed a
    push. #1249's new comment in `src/gpu/fluid/passes.ts` tightened to keep the file under 100 KB.
  - 19ak-33g, open (found on the way): `src/gpu/fluid/passes.ts` is 102,392 bytes, 8 under the
    100 KB limit; the next line added there fails `npm run sizes`. Split it (a pure move, its own PR).
  - 19ak-33f, open (found on the way): two PRs green alone, joined, broke a lab check no PR runs.
    `npm run derive` takes about a minute in a cloud lab; a PR that touches `src/gpu/plate.ts` or
    `src/gpu/wgsl/` could run it (and the other one-minute plate labs) in `Measure`.
- **19ak-34. Main's new browser and sound reds of 12-05** (the run diff 47559255758 → 0cbac9b).
  - ~~19ak-34a browser `readable` "no words under 12 px on the desk, the phone or the remote", 684
    in 38 views~~ (**shipped**): the eighteen bottle names on the desk's Bottles panel, drawn in
    every desk view, at 11 px since #1148 (48c, the plankton re-carry, 11-29) took them down from
    12 to fit "Plankton". Back at 12 px; the names still clamp to two lines and still hide under
    900 px tall (`short-desk`), so `deskreach`'s and `layout`'s short windows do not move. The
    phone's 24 views and the remote's two were already clean.
  - ~~19ak-34b browser `showwarning` "storage and show kits both go through the migration"~~
    (**shipped**, check turned): the line read the show kit's source for `outputForStore` and
    `outputFromStore`, which the first kit (#1114) called. The kit of 54n-2 (#1175) copies the
    stores' strings and leaves every upgrade to the store's own loader, by design, so the two
    regexes went red with nothing wrong. The kit's half now runs instead: a config saved here
    leaves in the file with its version and comes back with its switch, and a first kit's
    unversioned config comes back with the guard off. Two mutants (the kit drops the output
    key; a first kit's config stamped v2) each turn it red.
  - 19ak-34c sound `watchcard` "(f2) REAL_SHOW_CARDS leave-one-out": nothing changed but the
    date; its quarantine ran to 2026-12-06. Extended to 2026-12-20 by the owner's own answer
    (2026-12-06, in the reelreader 0.3.6 bump, PR 1256, which carries the same line). The fix is
    47x-16 in reelreader: real-show rows; three cannot pass leave-one-out.
