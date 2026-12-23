# 19. The checks, the build and the plan itself (continued)

Part 6 of 6 of §19; it holds 19ak-3 to 19ak-34, cut out of part 3 (`19-checks-build-plan-3.md`) on
2026-12-23, when the day's fold took part 3 past the 100 KB limit `npm run sizes` holds. The section
starts in `19-checks-build-plan.md`; 19ak-38 on is in parts 4 and 5.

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
- **19ak-19. Open, found 2026-11-21: the Live Show's "stream moves with the film" lines go red
  when the test film stops, not the stream.** Deploys 871/872 and #900 (2026-11-21): the film went
  0.5 to 1.3 s in a 2.5 s window. The Air, 2026-12-06 (four runs, main and 19ak-37's branch alike):
  0.57 to 0.63 s across the Plate source's stream and 0.00 s across the Mixer stack's, both lines
  red every time; GitHub's Mac read both green on 375c1e5 (11.72 s, 3.28 s). A frozen film also
  reddened the Mixer's square line once (bar in column 2, the edge test's inner column). *Next:*
  read the video's `paused`, `readyState` and the page's `visibilityState` across Go live on the
  Air (suspect an occluded headed window throttling the camera), and split "the film ran and the
  stream stood still" into its own line. Never a looser bar. Its quarantine (19ak-18) ended
  2026-12-06 and is out (19ak-37).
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
    at a hazy 128² (0.59 to 0.61 before 53-3); rewritten by the owner's choice, 2026-12-06: see 19ak-28d in plan-4.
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
  - ~~19ak-31g, open: a faint fringe of the oil's own colour a cell or two outside each Classic
    rim.~~ **shipped**: the solver's band is no longer the tanh Crisp Edges reads (its local width
    falls from 1.2 cells at the rim to 0.5 three cells out), so the move stopped short and the
    decode read 1.5 to 2% oil where it landed. crispInterface now hands decodeFluidBodies the
    pixel's own cover, 1/2 + d/px from its distance to the half contour, on the front plate where
    the read was moved; no new reads. Lab, Classic seed 1, 300 steps, 1024 px: green 2 to 8 px
    out 2.9–9.6 → 1.3–1.4 levels; crisp rims 1,850 → 1,855, median 1 px, antialiased 65% → 74%;
    off arm unchanged; halo line 102.1% → 94.1% (seed 2 93.8%, bar 92%): the fringe had lit the
    ring (19ak-31i).
  - 19ak-31i, open (found on the way, 19ak-31g): with the fringe gone the water beside Classic's
    cells reads 94% of the open dish's light (46.7 levels 2 to 8 px out against 49.7), the
    water's own denser magenta, not anything drawn. Find whether the lay or the oil band pushing
    the water's dye out of the band (numerics) puts it there; Metal has about two points of margin.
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
  - **19ak-35b**, open: show `render-app` same seed / Evolve 240 of 240 differ. Bisected on the Air
    (every merge from fe6d15b to ebae11d renders 0 of 240 apart there): first red **6912183**
    (#1234, `thinGapNow.ts`). Not its answers: an instrumented render on the Air logged every
    `thinNow` ask, and A and B (and E1 and E2) get the same answers in the same order past the live
    show's prefix; the 33 asks before the new solver's first step say thin (settings 1) while the
    solver's own flag is false, mostly from `liquid.onDeposit`. Likely: those asks lay for a thin
    gap the solver is not yet stepping (19ak-32f), so what lands depends on when its pipelines are
    ready. Next: log `hsReady` / `thinBuilt()` per step in A and B; the fix is likely to build the
    thin pipelines before a render's first step, or answer thin only once the solver can step thin.
    Scratch: `instrument.patch` in /mnt/project-files/handoff/main-new-reds-19ak35/.
  - **19ak-35c**, open: tools `loopseam --app` red on the Air too, deterministic (seam 0.26 against a
    median step 0.07, 3.9x; main and a branch that sent every frame through one 2D canvas read the
    same to the digit, so it is not the capture path). Red since f1dfc48 (#1247) halved Classic's
    median step at 16x16 (0.14 → 0.07) while the seam held at 0.23 to 0.26. A seam of a quarter of a
    grey level on a film moving 0.07 a frame looks like the codec: H.264 P-frames hold slow change
    in skipped blocks, and frame 0 is a keyframe. Next: measure the seam on the raw frames before
    the encoder, then try the loop's last frame as a keyframe.
  - **19ak-35d**, open (runner-dependent): tools "Press … and keeps it" loses 13% on most runs and 19
    to 22% on some (GitHub VM 3 of 7, the Air 1 of 2: 243 → 189, then 310 → 292). The cloud plate is
    too slow to read it (9 steps a hold). Next: print the plate's steps across the hold.
  - **19ak-35e**, open (GitHub VM only, once): wall "the gate skipped a show frame only where an ask
    drew" 40.1 against 35.2 with the two windows at 40.6 and 35.6 Hz. The gate's arithmetic
    (scratch sim with the wall check's clocks) does it once the show's callbacks run more than a
    refresh behind their stamps: every show offer reads as behind the last ask's draw and none
    spends. Spending far-behind offers did not change the count; drawing more breaks the 1.05 cap.
    The Air: 3 of 3 green. Not a bar change without the owner.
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
    is saved as `/mnt/project-files/handoff/stalled-prs-19ak33/1202-onto-plate-split.patch`; parked 12-07, see 19ak-41.
  - 19ak-33d, open: #1205 (46p remote snapshots) and #1203 (46h desk memo), `CHANGES` (three
    problems each, on the PRs); 12-07 to landing threads (19ak-41).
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
