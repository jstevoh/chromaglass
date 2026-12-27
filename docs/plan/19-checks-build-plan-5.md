# 19. The checks, the build and the plan itself (continued)

Part 5 of 6 of §19; it begins at 19ak-50. The section starts in `19-checks-build-plan.md`; part 4
(`19-checks-build-plan-4.md`) has 19al to 19ap and 19ak-38 to 19ak-49. Cut between items on
2026-12-22, when the day's fold took part 4 past the 100 KB limit `npm run sizes` holds.

- **19ak-50. The Air's Mac shards blocked by a harness server CI left listening** (plan run
  12-11 5:17 AM). The 19ak-49c leftover: `vite preview --port 14178 --strictPort`, ppid 1, up
  sixteen hours, working folder the owner-mac runner's own checkout; every owner-mac shard red
  on macports.sh's 600 s wait (e.g. job 149811977178, run 48734466898). A session's hand `kill`
  was refused by the Air's permission check, so the fix is in the workflow. Cause: harnesses
  start their servers `detached` (a group of their own) and checks.mjs ended a timed-out or
  cancelled check by signalling the check's group, which never reaches that server; the harness
  died before its `finally`, the server went to launchd and kept the port. ~~**a**~~ shipped:
  macports.sh first stops a listener in its block whose working folder is this checkout (CI's
  own, `scripts/harnessreap.mjs --reap`); anything else is still only waited for and named.
  ~~**b**~~ shipped: checks.mjs reads the check's whole process tree before signalling and
  signals it too, on a timeout and a cancel, and after a red check in a shard stops a server
  from this checkout still listening. Held by `npm run macguard` (harnessreap selftest: the
  timeout case red on the old checks.mjs, the group-only control leaves the server up). **c**
  ~~(owed)~~ confirmed 12-11 on main's 5cefa65 run (48825161873, job 150132198587): macports.sh
  named pid 51391 on 14178 stopped, the ports came free and the plate shard's checks ran. **d** (noted, not CI's, left alone) on the Air, `vite preview`
  :4335 from ~/cg-scratch/diskfloor-pr (6 days) and :4199 from ~/cg-scratch/agy-qa33b-6
  (13 days): sessions' runs by hand that never stopped; the unshifted block, so they block no
  shard, but they hold memory; stopping them needs the owner's typed words on the Air.
- **19ak-51. Main's reds at 5cefa65 once the Air's Mac shards ran again** (plan run 12-11 1:17 PM,
  run 48825161873). Each red set against the last runs that got past the port wait (12-09's
  5d3abed and 3b040aa, 12-10's d88b539 to bdb6069) and bisected in the lab where it reproduces.
  ~~**a**~~ shipped: leandisplay's lacing controls (lab23, "lacing changes 0 bytes") were 18l-8a
  (#1445; its parent 66ec820 green). Its depth law read a view nothing had packed yet (gap 0) as a
  gap of nothing and drew the front plate's dye at 1e-4 of itself; now an unwritten gap is the
  rest gap, as plateSurface's gapOf reads it. Lab `npm run leandisplay -- --looks classic`: 0 →
  463 bytes (the parent's 463), both controls green; densedye's lines kept. **b** (open, a
  check's read; not a bar) surface (f) "the front plate's own disc through the same tilt" is
  #1445 too: parent +0.284 px, #1445 -0.258 (lab), Air -0.264, against the ray's 0.288. #1445
  moves no uv (surfaceRays is untouched); it shades the dye by the gap, which under (f)'s steep
  top runs from a tenth of the rest gap to nearly twice it across the band, and that shading,
  meeting Physical's bright ring round the disc, moves every read of the disc's place tried: the
  shadow's weight, its edges at their own half levels (main 0.027, parent 0.284), a coverage
  normalised by a fitted interior level (main -0.227, parent 0.298), a disc four times as dense
  (main -0.003, parent 0.289). Wants a read the depth's shading cannot move, or a scene whose gap
  is level under the front disc while its top still tilts. **c** (open) bodies "moved the oil as
  it moves with them off" (plate): Air 1.3e-3 against 1e-3 (6.9e-4 on 12-09; the MBP 5.8e-4 on
  12-10). Lab: 7.9e-4 at 3b040aa and ec32f44, 9.0e-4 at d53c511 and on, so the third-order carry
  (#1411, 53-11); 7b54f01 (before #1440) 9.0e-4 too. Why bodies on and off part further under
  PPM is 53-11's to find; the bar is the owner's. **d** (open) grating "and under three quarters of
  what the old plate grows" (fifth, MBP and GitHub's Mac): 88.7% (0.46 when written); green at
  3b040aa (MBP), red from d88b539, so #1375 (dye rgba16float), #1411 (PPM), #1418, #1414 or
  #1404; the lab's grating did not finish section 7 here under load (>30 min), so the bisect is a
  Mac run. **e** (not new) pressfacets (bowl 0) and thick (the species' carry 1.02 of the
  colour's) red on the Air since 12-09 at least, green on the MBP. **f** (not new) on both Macs
  since 12-09 or before: airblow, forces, airlens, oilride, rimhold (38e-2d), lavacycle and
  lavaround (the lava family), offthread (19ak-27c, the owner's card). **g** (one run) pools
  (open, MBP): every line ok, then the process did not exit until its 11-minute timeout (4 to 5
  min before). **h** (cloud, known) nolight 13, litstage; lab22's depth-law lines (Focus A racked,
  the lens's law) red since 12-10 at least, not in this brief.
  **i** (not code) soapheap's 8-minute timeout on lab14: 12-10's 615c5f5 and 5cefa65 side by side
  in one lab take 1013 s and 1007 s; the same shard's bioluminescence went 10 to 15 min in the
  same runs, so that runner was slow.
  - 2026-12-18, #1700: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
  - 2026-12-18, #1772: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
  - 2026-12-18, #1792: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
  - 2026-12-18, #1822: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
  - 2026-12-18, #1937: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
  - 2026-12-18, #2006: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
  - 2026-12-18, #2097: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
  - 2026-12-18, #2332: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
  - 2026-12-18, #2467: its **c** (bodies) is closed by this. It said "why bodies on and off part further under PPM is 53-11's to find":   PPM, the dye grid filter and #1673 only moved where the dye sits; the parting is the lamp's heat.
- **19ak-52. The Measured guard refuses real summary lines** (found 2026-12-12 landing
  #1520 and #1522). `scripts/measured.mjs`'s `looksPrinted` takes the words before the first
  number as the lead and calls any span with "green" or "passed" in it a verdict unless that
  lead is in the command's source. `npm run quick`'s own last line, `4 of 4 green in 45 s`,
  has no lead (it begins with the number) and `npm run pace`'s `all 17 passed` has a one-word
  lead, so both were refused though the scripts print them word for word, and an Antigravity
  plan-only PR went red on `Check changes named` for quoting them. Fix: match the whole span
  against the command's printed templates (a literal with its `${…}` holes as numbers) before
  the verdict rule, with a self-test line for each. Until then, quote a check's `ok` line. (S)- ~~**19ak-54.**~~ shipped (plan run 12-13 5:17 AM): lab7's `npm run substeps` red at 969df67
  and 59c6779, green at 1087773: substeps median 3 → 7, largest 15 → 33, one carry capped.
  Bisected in the lab: the lab's bundle changes in that window only at #1549 (2w-d-3f, a water
  film's whole pull spread at the body's width), and main with that one change undone reads the
  green numbers step for step. (A first bisect also found #1548 red: two lab runs from worktrees
  sharing one `node_modules` write the same `.cache/lab-page.js`, so give each its own.) On the
  lab's Classic at 256² and sixty the slow share is 0.36, not the 0.98 #1549 took it for, so a
  film was spread at 1.51 cells beside the threads' 0.89, and from the third press the carry's
  fastest face climbed between presses (0.8 → 13.9 cells a step): the films' hold let go, as
  19ak-31 had found the body's width does. Each source at its own width, films apart from threads
  and threads and films both at the body's width all ran away the same; a width anchored at the
  thread's and grown with N³Δt passed substeps but read filmrate 2.52 (bar 2.4). Fix: the width
  stays the thread's and a film's pull is slowed by THREAD_PULL as a thread's is (the question
  #1549 left as 47p-7c-2w-d-3f-c): substeps median 3, largest 13, none capped; filmrate 2.11
  (window's end 1.98), none capped, its control now a film's pull put back whole.
  ~~**b**~~ shipped: lab12's `npm run thincurrent` and `scripts/argnames.mjs` threw
  "s.readHalf is not a function" since #1467 folded readHalf into readTextureRgba; both read the
  current through readTextureRgba now (thincurrent 10/10).
- **19ak-55.** classicdish's web line (`WEB_DARK`, PLAN 38w-17) asked its control (wash dye
  cleared) for `dark6 === 0` exactly, and read 0.1% on seed 1 (the same at a1503de, before
  #1561/#1562) and a few hundredths of a percent on seed 2, so the line failed on its control
  alone while the real web read 1.93–2.36 levels of spread and under its bar. The control is
  an instrument check (a clean dish must read clean), not a picture bar, so it gets a floor,
  `WEB_CLEAR_DARK` = 0.5%, still about 30 times under the web's 15.9% dark share when the line was written. It moved a
  check's bar, so the owner chose it on a card (12-13: 0.2%, 0.5% or exactly 0; he took 0.5%). Open: where those few control pixels sit
  (not traced).
  **b** (12-13, one run each, cloud Node): `npm run eargc`'s 50c-7d-4d line "render branches"
  read 1355–1358 B a frame (bar 800) in 3 of 14 runs on 7f15533 and 605–623 B in the other 11, the
  same ~750 B jump each time, so it is intermittent, not a step: what allocates on some runs
  is open (the window 821aa17..7f15533 holds only #1562, which does not touch makeTick).
- **19ak-57. Main's lab parts cut at 25 minutes again** (plan run 12-13 10:17 PM, main 5376616).
  ~~**a** the parts~~ **shipped**: 7 to 10 of the 28 `lab` parts were cancelled at the job's bound
  on every finished main deploy from 12-09 to 12-14 (not 7f15533..a42afb7: 7f15533's own run
  lost seven). Not one commit and not the runners: per-check times read from six deploys' logs
  (48232703693 … 49196436164) show checks added to parts with no room after 19ak-40's
  rebalance (smear in lab8, never finished; bubbleround, bubblenotch, bubblespoke and
  bubbleoptics in lab13, 38 minutes of checks, tiers and the rest never reached; soapheap and
  mixpace beside glow in lab14; gardenpump beside foamoptics; backfoam beside the lean
  display's half; the logo reveal at its 10-minute timeout in lab6) and two checks grown to the
  bound alone (garden 22.9 on 12-09, cut from 12-11; satellites 21.6 to 24.8). Runners still
  draw tiers about 1.8 apart (garden's first five gardens 10.3 and 18.6 minutes). Now: garden
  in three entries (`--part=grow` and `--part=pour` in lab20, `--part=fail` lab36), satellites
  in two (`--part=population` lab25, `--part=rest` lab32; the population and its pushless
  control are 18 of its 21 cloud minutes), 28 → 36 lab parts packed to 18 minutes on the
  slowest of the six runs, and a guard so it does not come back: every lab check carries its
  `minutes` in checks.json and `npm run checks` fails a part of two or more whose minutes add
  past 18 (`PART_ROOM`), on the PR that fills it. The bound stays 25. The Mac's `renders`,
  last in `open` and cut there on every deploy since 12-13, moved to `fifth`.
  ~~**a-2**~~ **shipped with 19ak-59** (2026-12-14): the minutes read off deploy 49263054522
  (main 18d4110, the first finished run after #1579). That run's other lab checks took 0.80 of
  their slowest-runner minutes (median of 56), so a check measured there for the first time is
  set to its time over 0.80: smear 19.5 → 24, backfoam 10.4 → 13, garden grow 4.3 → 5.4, fail
  8.3 → 10.4, pour 4.8 → 6, satellites rest 2.5 → 3.1; ten more ran past their minutes and
  were raised to the time (foamlight cords 19.1, bubbleoptics 10.6, mixpace 5.5, substeps 3.8,
  tiers 2.4, thinlens 1.4, domesurface 1.0) or to the bound where they were cut at it (airedge,
  satellites population 25). Smear has lab33 to itself (timeout 20 → 24), foamlight cords
  timeout 20 → 24, hdrscreen beside bubbleoptics in lab30, and a 37th part, lab37, holds
  soapheap (19ak-59) and darkfield. 37 parts, fullest 18. The logo reveal's 14 is a reading
  from the cloud, to replace with main's next finished run. **a-3 open:** alone near the bound, satellites'
  population (about 21.5 on the slow runner), oilpace 22.4, airedge 21 and glow 20.8; a cheaper
  run of each is a bar change, the owner's. faraday's `break` is still 19ak-40b.
  **b open, one-run lines to read on the next finished run:** `garden` 4 "the walls hold" is
  not new: 0.229 on 12-09, 0.257 on 12-10 and 12-11, 0.251 since 12-12 (19ak-40g, 19ak-38d-2e: the bar or reference is the owner's),
  hidden behind the cut until now; the macOS tools shard's `moving` "with the music through most
  of it — sound in 0 of 1 seconds" (5376616 only, window 77b3b08..5376616); ~~fifth's "mix gap
  seen" buffer without COPY_DST~~ (fixed by 47p-7c-2w-d-3h's PR, #1575: `ensureMixGap` adds COPY_DST) (WebGPU error in 5376616's fifth log), 19ak-53's family (a
  buffer cleared that was made without COPY_DST) on a buffer 19ak-53 did not touch.
  **c open, the Mac's `open`:** neonmix ("Cyberpunk Neon's neons stay apart", joined 12-12)
  takes 10.5 minutes on the owner's Mac and is red, which took open from 15.6 minutes
  (12-09) past its 25; with renders moved, open runs about 23.6, past the Mac's 18-minute room.
  A sixth Mac shard or a cheaper neonmix; the Mac lanes are the owner's (mac-lanes.json).
  - 2026-12-21, #1859: the 44 lab parts are now swept nightly rather than after every merge (19ak-70); a   deploy runs only the narrow ones it reaches. The lab moving to the Mac's Metal is a separate step.
  - 2026-12-21, #1937: the 44 lab parts are now swept nightly rather than after every merge (19ak-70); a   deploy runs only the narrow ones it reaches. The lab moving to the Mac's Metal is a separate step.
  - 2026-12-21, #2006: the 44 lab parts are now swept nightly rather than after every merge (19ak-70); a   deploy runs only the narrow ones it reaches. The lab moving to the Mac's Metal is a separate step.
  - 2026-12-21, #2097: the 44 lab parts are now swept nightly rather than after every merge (19ak-70); a   deploy runs only the narrow ones it reaches. The lab moving to the Mac's Metal is a separate step.
  - 2026-12-21, #2332: the 44 lab parts are now swept nightly rather than after every merge (19ak-70); a   deploy runs only the narrow ones it reaches. The lab moving to the Mac's Metal is a separate step.
  - 2026-12-25, #2332: a part is still held to 18 minutes by the minutes each check states. A check that says too   few still overruns its part, as before.
  - 2026-12-25, #2332: a-3's lone parts at the bound: faraday's `break` is two parts and `soapplate` (which   shared lab23) was a hang, fixed. See log 2026-12/25-main-checks-batched.md.
  - 2026-12-21, #2467: the 44 lab parts are now swept nightly rather than after every merge (19ak-70); a   deploy runs only the narrow ones it reaches. The lab moving to the Mac's Metal is a separate step.
  - 2026-12-25, #2467: a part is still held to 18 minutes by the minutes each check states. A check that says too   few still overruns its part, as before.
  - 2026-12-25, #2467: a-3's lone parts at the bound: faraday's `break` is two parts and `soapplate` (which   shared lab23) was a hang, fixed. See log 2026-12/25-main-checks-batched.md.

- **19ak-59c** The wall's mirrored ray still takes a yes or no at the critical angle. The same
  face reflects it on the same curve, which would dim the outline's outer thread between s 0.912
  and about 0.95 in water. Laws 3 and 16 of `npm run bubbleoptics` are written to the yes or no
  (law 16 pins the shader's line), so this waits on the owner's word to restate them. It draws no
  beads today: line 5 read 5.87 with it and without it.
  - 2026-12-27, #2499: (2026-12-27, no code changed): blocked on the owner's decision that the item itself names (`docs/plan/19-checks-build-plan-5.md:155-159`, left open by #2308); laws 3 and 16 of `scripts/bubbleoptics.mjs` (lines 163–165 and 316–338, which also pin `let lampM = ...` in `src/gpu/wgsl/bubbleOptics.ts:333`) require the yes/no critical-angle cutoff on the wall's mirrored ray, while `19ak-59c` fixes no red check (`bubbleround` line 5 read `5.87` either way in #2308) and changing it would dim the outline's outer thread between `s = 0.912` and `~0.95` in water. Cleared by the owner deciding whether to restate laws 3 and 16 for Fresnel reflection on the mirrored ray, then having Claude Code update `scripts/bubbleoptics.mjs` alongside `src/lib/bubbleOptics.ts:219-233` and `src/gpu/wgsl/bubbleOptics.ts:288,333`.

- **19ak-59d** What the face takes back is counted as trapped whole. A ray that steep loses a
  little again at each later face; following it through GUIDE_GAPS faces would leave the ring a
  shade darker just inside its bright edge.
- **19ak-60. The 12-14 PR salvage** (weekly sort, docs/handoff.md "When a PR stops moving")
  **shipped**: four PRs open, one labelled `owed-claude`, 39 closed unmerged since 12-07. No draft
  idle 7 days, no open re-carry pair, no ownerless Antigravity PR but #1578. Every closed PR is
  on main through its re-carry (#1586 for #1571/#1574, #1587 #1584, #1526 #1518, #1515 #1503,
  #1556 #1553, #1484 #1466/#1473/#1477, #1460 #1455, #1440 #1437/#1438, #1445 #1422, #1419
  #1412, #1404 #1389, #1363 #1327/#1329/#1344, #1339 #1341, #1358 #1360), already on main (#1454,
  #1356's Logo Reveal), open in its successor (#1582 → #1593), or a plan item naming its branch
  (12-07's #1181, #1202, #1203, #1205; 12-12's #1451, #1459). Nothing lost. #1578 (52-10) sent
  back to 52-10 with its branch and what is left, and closed (rule (c)).
- **19ak-64. Main's reds at c13a98e and f05739c** (plan run 12-16 1:17 PM; deploy runs 49825087348
  and 49871776571). Every red check named against every finished Mac and lab shard on main back to
  f726d78 (12-15), with the runner that ran it (the plate, tools and show shards now land on the
  Air, `owner-mac`, or the MacBook Pro, `owner-mac-b`, run by run, and some lines read differently
  on each). The brief's acb119b list missed the Mac shards that had finished there, so most of
  "new at c13a98e" was already red at f726d78 or acb119b, before #1635, #1634, #1630 and #1637:
  plate `surface` (f), `airblow`, `forces`, `airlens`, `oilride` on three plates (19ak-62 g,
  52-13a-7); fifth `grating`, `rimhold`, `filmhold` 9377→9043 (19ak-62 d), `albumplate` Go's
  control, `rhythm` kick (red at 69ced65); show `lavaround`/`lavacycle` (19ak-63, #1638),
  `engineworker` and the frame's thread (19ak-62 h), `droplands` Classic calm (31.9 at f726d78);
  open `regrid` (19ak-62 e), `startup`, `grain`, `classicdish` 38w-17 (its AG brief); tools
  `jitter` control (47p-7c-2v on the MBP); lab21 `oilpace` (19ak-63 b, #1638), lab20, lab33
  (19ak-62 i), lab34. Gone green: plate `bodies` (#1619), fifth `renders` and `depth`, tools
  `moving` (the take 30.8 s of 30 on the Air: **19ak-62 a confirmed**) and the tool lines.
  - **a. Shipped: `dropwindow` threw before its first line** (fifth, f05739c: `TypeError` reading
    `dyedApart`). #1619's `ownDye` asks `sim.seeds.dyedApart` on every drop; it gave toolrate's
    stand-in plate the field and not dropwindow's. Now dropwindow's plate carries
    `seeds: { dyedApart: null }` (not dyed apart: each drop keeps the colour it is handed, as
    before). 13/13 in the cloud.
  - **b. Shipped: Foam Optics' lab bound** (lab19, alone): main's 42 finished runs from 0cf211f
    (12-14) read the job 8 to 15 minutes green and stopped it at 15 on 10, never at a line, with
    no trend by merge. Minutes 17, timeout 22 (19ak-62 c's logoreveal rule).
  - **c. Open: `splitcarry` "old: the whole dye the same both ways"** 0.000410 of 7.09 (5.8e-5,
    bar 1e-6) on the MBP at f05739c, 4.96e-7 there at acb119b; the Air read 1.51e-7 at 0ea5b0a
    (#1619 in, #1639 not). #1639 changed the plate the check lays (the old plate's largest cell
    6.73 → 7.09, the same in the cloud), and the cloud's software adapter still carries it to the
    bit both ways, so it is Metal's rounding at one cell of the new plate or a real split in the
    old plate's one pass. Read on the MBP under maclock: main, main less #1639, main less #1619's
    edge-only levelling.
  - **d. Open, older: `thick` "the species riding the colour's carry costs"** red on every Air run
    sampled from 12-11 (the pair adds 1.03 to 1.12 of the colour's carry against the Air's 0.75;
    it was 0.60 on 11-29) and at the MBP's 0.95 bar on the MBP (0.93 to 0.95 green, 0.98 at
    f05739c). The pair saves nothing on the Air now: find which merge between 11-29 and 12-11
    made the species ride dearer (50h-5's bars are the owner's).
  - **e. Open, flaky: tools `drawwall --app` control** "lands on the wall elsewhere" red on the Air
    at 6342749, 0ea5b0a and f05739c and on GitHub's Mac at 6bdb71b, green at c13a98e, 4c4e8bb,
    f726d78: the display's own frame changed by a median 10 against the control's 12, so a plate
    moving under the control reads as the touch. The control should hold the plate still.
  - 2026-12-17, #1648: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #1654: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #1656: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #1656: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #1667: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #1698: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #1698: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #1698: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #1698: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #1698: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #1772: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #1772: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #1772: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #1772: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #1772: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #1792: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #1792: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #1792: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #1792: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #1792: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #1822: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #1822: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #1822: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #1822: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #1822: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #1937: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #1937: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #1937: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #1937: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #1937: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #2006: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #2006: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #2006: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #2006: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #2006: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #2097: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #2097: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #2097: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #2097: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #2097: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-17, #2332: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #2332: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #2332: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #2332: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #2332: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-25, #2332: the real app's ratios at the 95th (0.61, 0.74, 0.59 at 256²) sit with the probe's on the   same Mac, so a quarter is not what a worker gives this app either; the bar is still the owner's.
  - 2026-12-17, #2467: c (now 19ak-64c): the lead in the plan row (Metal's rounding at one cell of #1639's plate, or a real   split in the one pass) was half right: the two orders differ only by Metal's rounding, and the   dye grid filter grew that thirtyfold. The one pass and the three carry the same dye.
  - 2026-12-17, #2467: offthread (19ak-27c) and engineworker (h) read red on every real-Mac run since 12-15 on both   Macs (Air 0.66 median ratio at edde3b3); the owner's call on the line stands, now in   `docs/plan/needs/19ak-64h-worker-lateness-bar.md`. Its "Known, not new" list held for this deploy; the brief's "new at edde3b3" came   from comparing one deploy against one, where these lines flip run to run and the shards swap   Macs. `culprit --line` with `--back 40` dates a line in one call and counts its earlier reds.
  - 2026-12-17, #2467: lab33 red at edde3b3 is the smear timeout (53-4), not a new fault; owned by PR #1651.
  - 2026-12-17, #2467: open e ("drawwall --app control flaky on Air") is explained: same cause as the landing line.
  - 2026-12-17, #2467: d explained; the red is a real cost change, not a regression in the pair kernel.
  - 2026-12-25, #2467: the real app's ratios at the 95th (0.61, 0.74, 0.59 at 256²) sit with the probe's on the   same Mac, so a quarter is not what a worker gives this app either; the bar is still the owner's.

- **19ak-64c-2** (S, Claude, open) The filter's other two hard gates, the toe (`6.0 * (here - mn)
  > mx - here`) and the room (`|e| > 1e-20`), still switch on one comparison. Neither grew the
  nudge in the lab (the weight alone took it under the bar), but they are the next place a
  device's rounding could tip a cell. Soften them only if a check reads a tie there.

- **19ak-64e-2** drawwall --app's controls prove less on a calm look. The first control's peak bar is
  3 × the drift read once before any drop: 3 on Milk Marble, while the landing drop's leftover still
  moves cell 21 by 15–19, so leftover motion alone could clear it (the Mac's 134–135 shows the drop did
  arrive). The second control has no peak bar at all, so a drop that never arrives passes (true before
  this change too). A fresh drift before each control and a floor such as a quarter of the landing
  peak would close both; that is a bar change, so it waits on the owner's word.

- **19ak-64d-1** (S, open, needs the owner): the fused colour+species carry no longer saves time
  since PPM (#1411). Either the bar follows the new cost (the pair's real saving is now the second
  dispatch and the per-face scalars, a few percent), or the species goes back to riding its own
  carry and the fused kernel is retired, or a pair kernel is written that shares the per-field
  loads too (see Notes for the one tried). Not touched here: never the bar without the owner.
  - 2026-12-17, #1667: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #1667: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #1698: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #1698: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #1772: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #1772: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #1792: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #1792: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #1822: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #1822: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #1937: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #1937: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #2006: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #2006: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #2097: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #2097: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #2332: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #2332: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
  - 2026-12-17, #2467: tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per   field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the   pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow   there, so the cloud cannot judge it; only a Metal run could. Not shipped.
  - 2026-12-17, #2467: the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86   against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.

- **19ak-64h** (owner's call, open) Show shard's worker lines ("frame on its own thread" on the Air since 1708, "engine in its
  web worker" on the MBP since 1710): timing bars, already the owner's call in
  needs/19ak-64h-worker-lateness-bar.md.
  - 2026-12-18, #1728: already holds the worker-lateness question; nothing here moved those bars.
  - 2026-12-18, #1937: already holds the worker-lateness question; nothing here moved those bars.
  - 2026-12-18, #2006: already holds the worker-lateness question; nothing here moved those bars.
  - 2026-12-23, #2006: the engine in its worker, 6.8 against 6.2 ms at the 95th on the MacBook Pro, red   on all 53 reads since 1869: the bar is the owner's (needs/19ak-64h-worker-lateness-bar.md).
  - 2026-12-18, #2097: already holds the worker-lateness question; nothing here moved those bars.
  - 2026-12-23, #2097: the engine in its worker, 6.8 against 6.2 ms at the 95th on the MacBook Pro, red   on all 53 reads since 1869: the bar is the owner's (needs/19ak-64h-worker-lateness-bar.md).
  - 2026-12-18, #2332: already holds the worker-lateness question; nothing here moved those bars.
  - 2026-12-23, #2332: the engine in its worker, 6.8 against 6.2 ms at the 95th on the MacBook Pro, red   on all 53 reads since 1869: the bar is the owner's (needs/19ak-64h-worker-lateness-bar.md).
  - 2026-12-18, #2467: already holds the worker-lateness question; nothing here moved those bars.
  - 2026-12-23, #2467: the engine in its worker, 6.8 against 6.2 ms at the 95th on the MacBook Pro, red   on all 53 reads since 1869: the bar is the owner's (needs/19ak-64h-worker-lateness-bar.md).
- **19ak-63. Main's oil and Lava Pop reds from 47z-1d (#1632)** — **Shipped** 2026-12-22, #2006 (`docs/plan/log/2026-12/22-19ak-63-d5-rim-net-overflow.md`). (plan run 12-15 10:17 PM, main
  acb119b). Green at 6728099, red from 69ced65: lab21 `oilpace` ("256²/60 lost -0.00% of the small
  drops' oil", 384²'s loss "0.594 of 256²'s") and lab10 `rimdye` line 2 (the control "1.0x").
  #1632 made two changes; the lab split them (SwiftShader, `rimdye`): the control at 29.4x with
  its mobility taken back out and the cap kept, 1.0x with the cap taken out and the mobility kept.
  **One cause for both: the oil no longer dissolves.** The Cahn-Hilliard step's mobility is now
  4c(1-c), zero in pure water, which is 53-3d (real oil barely dissolves, so real drops do not
  ripen), landed by #1632. Both checks were built on the old step's oil dissolved in the water:
  - **a. `rimdye` shipped**: 18a-23's leak was the oil's colour levelled through the haze of oil
    the old step bled into the water out to the rim (0.79% of full in the last 0.05 of the radius,
    measured on the old step). Now the water holds none, so the control's open faces had nothing
    to level through. The dish is laid in a 0.4% mist of oil (droplets too fine for the grid),
    which the new step keeps (0.41% still at the rim after 600 steps): 5/5, kept 99.971%, the
    control 54.55 gone (17.6x); bars unchanged. 0.4% is an input chosen after the runs, and that a
    stir leaves such a mist is assumed, not measured: owed, a stirred Lava Pop's rim read in the
    app. Measured at 0, 0.2, 0.4, 0.8 and 3% (scripts/rimdye.mjs has the table): at 0.8%, the old
    step's own rim haze, line 4 is red (3.88 against 2.90 off, bar 3.73; 11.85 at 3%), so 18a-24 (c).
    Tried and dropped: a Lava Pop body laid across the rim (the dish lost 1% in both builds, 87
    with Oil Bodies off: a body at the rim drains whatever the faces do).
  - **b. `oilpace` stays red (53-3d-1)** (**Shipped 2026-12-17**, #1649: rebuilt on a soft edge, `docs/plan/log/2026-12/17-19ak-63-oilpace-lava.md`): its lab lines measure ripening, which insoluble oil does
    not do at any grid or rate, so lines 0 and 3 cannot pass and line 2 reads 0 against 0. The
    pace itself (mixCHPlan's seconds and cells) is still held to the bit by line 1 in node. The
    lab witness has to be rebuilt on something the degenerate step still does in its own time
    (**53-3d-1**): a water ring between two oil bodies closing with Film Hold 0 (`compounddrop`
    line 1 closes it at 3 s), timed at 60 and 30 steps a second and at two grids. Not loosened
    here. Not a smeared edge either (e).
  - **c. lab6 `inktitle --thin` at its 16-minute timeout** (acb119b): neither #1632 nor #1633.
    The same cloud machine, one run each, nothing beside it: 11 min 02 s at 6728099, 11 min 17 s
    at acb119b, 5/5 both. On CI it took 8 min 38 s at 6342749 and 13 min 40-44 s at 242a74e and
    f726d78 (the runner tiers 37x-10g's why names), so the slow tier already sat at 13.7 of 16.
    A check near its bound (19ak-57 a-3), not a red line; its timeout not touched here.
  - **d. owed: the rest of 53-3d's re-read.** 53-3d's audit (12-06, Metal) found this mobility
    red in `bodies` (16/17), `oilride --plate=old`, `lavaround` (3/5: the wax's small blobs no
    longer dissolve, and its own control blinded as `rimdye`'s was) and `lavacycle` (5/7: faint
    haze clears slower, 53-3i-1). They run on the Mac shards, which were red for other causes
    before #1632 (19ak-62) and could not tell. Re-read them on the Air first: a Lava Lamp haze is
    a launch look's picture.
  - **e. found (53-3j): a soft oil edge spreads into a haze.** A disc laid with an 8-cell ramp
    (Classic's settings, thin gap, Oil Tension 0.9) sharpens at 256²/60 (mean width 5.3 → 2.4
    cells in 3 s) but spreads at 256²/30 and 384²/60 (5.3 → 13.8 and 14.7 cells in half a
    second), with either mobility; with Oil Tension 0 nothing moves. Find which pass spreads it:
    a show's carries leave soft edges at every rung.
  - 2026-12-17, #1649: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #1698: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #1772: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #1792: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #1822: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #1680: (`oilride --plate=old` 98.08% vs 98.5): the oil itself stays (97.6% kept in cells   over half full) and its colour per unit of oil reads 100.5%. The owner chose (2026-12-17) to read   line 3 per unit of oil: colour in the cells over half oil over the oil in them, end against start.   KEPT unchanged; line 4 (strength as laid) still guards against a carry that makes colour.
  - 2026-12-17, #1680: (`filmhold` "the hold makes and loses no oil" 9377→9042): the count was area (Σc),   while the oil's volume moves +0.04%. The owner chose (2026-12-17) to count volume as `oilkept`   does (Σc·h/REST plus the beads' oil); bar unchanged at 1%.
  - 2026-12-17, #1937: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #1937: (`oilride --plate=old` 98.08% vs 98.5): the oil itself stays (97.6% kept in cells   over half full) and its colour per unit of oil reads 100.5%. The owner chose (2026-12-17) to read   line 3 per unit of oil: colour in the cells over half oil over the oil in them, end against start.   KEPT unchanged; line 4 (strength as laid) still guards against a carry that makes colour.
  - 2026-12-17, #1937: (`filmhold` "the hold makes and loses no oil" 9377→9042): the count was area (Σc),   while the oil's volume moves +0.04%. The owner chose (2026-12-17) to count volume as `oilkept`   does (Σc·h/REST plus the beads' oil); bar unchanged at 1%.
  - 2026-12-17, #2006: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #2006: (`oilride --plate=old` 98.08% vs 98.5): the oil itself stays (97.6% kept in cells   over half full) and its colour per unit of oil reads 100.5%. The owner chose (2026-12-17) to read   line 3 per unit of oil: colour in the cells over half oil over the oil in them, end against start.   KEPT unchanged; line 4 (strength as laid) still guards against a carry that makes colour.
  - 2026-12-17, #2006: (`filmhold` "the hold makes and loses no oil" 9377→9042): the count was area (Σc),   while the oil's volume moves +0.04%. The owner chose (2026-12-17) to count volume as `oilkept`   does (Σc·h/REST plus the beads' oil); bar unchanged at 1%.
  - 2026-12-22, #2006: d-5 tried and failed (do not retry): mirroring the oil's blur across the rim (82.7% kept); holding   by the rim cells' oil (71%); a pointwise pin on p′ at 1.2e-4 (86.8%); a lip shut to the oil   (99.1% but no pour goes over); opening the lip for a cell packed past full (oilkept 1.03, edge 85.8%); a release keyed to the Gibbs hold (the packing cell sits at rest pressure, p′ 0.0002–0.0007 against a hold near 0.028); a per-cell mobility of 0 at a held rim cell (ask 2 1.89); matching the carry's rim flux to the solve's (moot: the thin carry already rides the solve's faces).
  - 2026-12-22, #2006: the Mac reading of `npm run rimhold` at 128² is owed (docs/plan/needs/19ak-63d-rimhold-mac.md).
  - 2026-12-23, #2050: d: rimhold reads 7 of 7 on the Air at `7047bbc84` (12-22: 6 of 7, 87.0% kept), so   the edge lens holds on Metal with d-5 on main; its need is struck.
  - 2026-12-17, #2097: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #2097: (`oilride --plate=old` 98.08% vs 98.5): the oil itself stays (97.6% kept in cells   over half full) and its colour per unit of oil reads 100.5%. The owner chose (2026-12-17) to read   line 3 per unit of oil: colour in the cells over half oil over the oil in them, end against start.   KEPT unchanged; line 4 (strength as laid) still guards against a carry that makes colour.
  - 2026-12-17, #2097: (`filmhold` "the hold makes and loses no oil" 9377→9042): the count was area (Σc),   while the oil's volume moves +0.04%. The owner chose (2026-12-17) to count volume as `oilkept`   does (Σc·h/REST plus the beads' oil); bar unchanged at 1%.
  - 2026-12-22, #2097: d-5 tried and failed (do not retry): mirroring the oil's blur across the rim (82.7% kept); holding   by the rim cells' oil (71%); a pointwise pin on p′ at 1.2e-4 (86.8%); a lip shut to the oil   (99.1% but no pour goes over); opening the lip for a cell packed past full (oilkept 1.03, edge 85.8%); a release keyed to the Gibbs hold (the packing cell sits at rest pressure, p′ 0.0002–0.0007 against a hold near 0.028); a per-cell mobility of 0 at a held rim cell (ask 2 1.89); matching the carry's rim flux to the solve's (moot: the thin carry already rides the solve's faces).
  - 2026-12-22, #2097: the Mac reading of `npm run rimhold` at 128² is owed (docs/plan/needs/19ak-63d-rimhold-mac.md).
  - 2026-12-23, #2097: d: rimhold reads 7 of 7 on the Air at `7047bbc84` (12-22: 6 of 7, 87.0% kept), so   the edge lens holds on Metal with d-5 on main; its need is struck.
  - 2026-12-17, #2332: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #2332: (`oilride --plate=old` 98.08% vs 98.5): the oil itself stays (97.6% kept in cells   over half full) and its colour per unit of oil reads 100.5%. The owner chose (2026-12-17) to read   line 3 per unit of oil: colour in the cells over half oil over the oil in them, end against start.   KEPT unchanged; line 4 (strength as laid) still guards against a carry that makes colour.
  - 2026-12-17, #2332: (`filmhold` "the hold makes and loses no oil" 9377→9042): the count was area (Σc),   while the oil's volume moves +0.04%. The owner chose (2026-12-17) to count volume as `oilkept`   does (Σc·h/REST plus the beads' oil); bar unchanged at 1%.
  - 2026-12-22, #2332: d-5 tried and failed (do not retry): mirroring the oil's blur across the rim (82.7% kept); holding   by the rim cells' oil (71%); a pointwise pin on p′ at 1.2e-4 (86.8%); a lip shut to the oil   (99.1% but no pour goes over); opening the lip for a cell packed past full (oilkept 1.03, edge 85.8%); a release keyed to the Gibbs hold (the packing cell sits at rest pressure, p′ 0.0002–0.0007 against a hold near 0.028); a per-cell mobility of 0 at a held rim cell (ask 2 1.89); matching the carry's rim flux to the solve's (moot: the thin carry already rides the solve's faces).
  - 2026-12-22, #2332: the Mac reading of `npm run rimhold` at 128² is owed (docs/plan/needs/19ak-63d-rimhold-mac.md).
  - 2026-12-23, #2332: d: rimhold reads 7 of 7 on the Air at `7047bbc84` (12-22: 6 of 7, 87.0% kept), so   the edge lens holds on Metal with d-5 on main; its need is struck.
  - 2026-12-17, #2467: b shipped (oilpace on a soft edge, 53-3d-1); d-1 `lavacycle` and d-2 `lavaround`   fixed. Open: **d-3** `oilride --plate=old` "the oil's colour stays in the oil" 98.6% → 98.0%   (bar 98.5%), #1632's mobility (98.6% with it reverted; the flux cap reverted 98.0%). Read twice   on Metal byte for byte (98.1%), so no noise. The colour stranded in open water fell (0.35% →   0.32%), so the colour stays with its oil; what moved is the oil's own share in cells over half   full, with insoluble oil's soft edges (53-3i-1). Owed: read the oil's own share over half at the   start and the end; if it is the oil's, the line reads colour per oil, not per cell. Not   loosened. **d-4** `bodies` line 2 (2.4e-3 → 1.5e-3 a cell, bar 1e-3) red at both commits,   older than #1632: 19ak-51 c's.
  - 2026-12-17, #2467: (`oilride --plate=old` 98.08% vs 98.5): the oil itself stays (97.6% kept in cells   over half full) and its colour per unit of oil reads 100.5%. The owner chose (2026-12-17) to read   line 3 per unit of oil: colour in the cells over half oil over the oil in them, end against start.   KEPT unchanged; line 4 (strength as laid) still guards against a carry that makes colour.
  - 2026-12-17, #2467: (`filmhold` "the hold makes and loses no oil" 9377→9042): the count was area (Σc),   while the oil's volume moves +0.04%. The owner chose (2026-12-17) to count volume as `oilkept`   does (Σc·h/REST plus the beads' oil); bar unchanged at 1%.
  - 2026-12-22, #2467: d-5 tried and failed (do not retry): mirroring the oil's blur across the rim (82.7% kept); holding   by the rim cells' oil (71%); a pointwise pin on p′ at 1.2e-4 (86.8%); a lip shut to the oil   (99.1% but no pour goes over); opening the lip for a cell packed past full (oilkept 1.03, edge 85.8%); a release keyed to the Gibbs hold (the packing cell sits at rest pressure, p′ 0.0002–0.0007 against a hold near 0.028); a per-cell mobility of 0 at a held rim cell (ask 2 1.89); matching the carry's rim flux to the solve's (moot: the thin carry already rides the solve's faces).
  - 2026-12-22, #2467: the Mac reading of `npm run rimhold` at 128² is owed (docs/plan/needs/19ak-63d-rimhold-mac.md).
  - 2026-12-23, #2467: d: rimhold reads 7 of 7 on the Air at `7047bbc84` (12-22: 6 of 7, 87.0% kept), so   the edge lens holds on Metal with d-5 on main; its need is struck.
- **19ak-61. Main's three reds at e329863** (plan run 12-14 10:17 PM; dispatch run 49468638050).
  None started that night; dated by every finished run back to 12-05 and bisected in the cloud.
  - **a. `litstage` "no body pixels to measure"**, red since Foam Light was added (11-28, #1086,
    reproduced at that commit): 36a-3. Foam Light is Dark Field 1, and a dye that only absorbs on a
    level plate has no light to take away under dark field, so its dyed and empty frames are the
    same byte for byte (at Dark Field 0 the same look draws the pools as a 65% body, 86 apart). The
    throw also leaves the 15 looks after it unmeasured. A line of its own (c7: none drawn with the
    ring on, dye drawn at Dark Field 0) was built and offered; **the owner chose (card, 12-15) to
    measure Foam Light on bodies of its own kind, its foam walls**: 36a-3, its own thread. Stays
    red until then; nothing of c7 is on main (its first commit is on this PR's branch history).
    **Shipped with 36a-3** (2026-12-15): Foam Light measured on its laid foam, litstage `--controls`
    6/6 on 48 looks.
  - **b. `nolight` line 13 (the shadowgraph's strength)**, 1.37 against a bar of 1.33. Bisected:
    green at a6f4651 (oil 305.3), red from a2a0604 (31s-2f, #1077), which made the cloud trace as
    the Mac does (1.38 there): the cloud's 1.30 was SwiftShader's snapping (31s-2h). Cause: the
    line predicts the oil's lens as 0.8 of its index step, the oil's share of the column, which
    stopped being its lens at 31s-1 (#1035): the path now reads the oil's real height (1.5 mm seed,
    levelled), 0.0823 rest gaps in its middle against 0.110. Built: the prediction reads each
    lens's own path step (`readPath` at the NEAR shots; the pour's must be its index step 0.1416,
    it is; the oil's must match its surface-solver height within 5%), 1.72; the cloud reads 1.03 of
    it, 16/16; bar kept. The owner chose this on a card (12-15).
    Ruled out on the way (31s-2h's first lead): each wall texel lit by its triangles' overlap area
    instead of one centre point moved both lenses together (pour 538, oil 302, still 1.38),
    `npm run caustics` 10/10 with the ripple 1.0% off its law (2.4% before); not kept, about three
    times the trace's fragments for no change here.
  - **c. lab33 `smear` at its 20-minute timeout**: 19 min 31 s green at 18d4110, at the bound from
    9ba157f. A check at its bound, not a red line; #1588 (19ak-57 a-3) gives it 24 alone in lab33,
    so not touched here.
- **19ak-62. Main's reds at 6342749** (plan run 12-15 1:17 PM; deploy run 49632706569, the first in
  days with all five Mac shards finished). Every red dated against every finished shard run back
  to 12-05 (537 runs; a Mac shard that failed with no check named had waited out another job on
  the Mac and ran nothing, so it says nothing). Not lab2 (its own thread).
  - **a. Shipped: a landscape Record-button take in Chromium had no picture** (tools `moving`,
    "the take is as long as the show was recorded — 0.1 s of 30", red on every run since
    fe315bb..2cb9ce1, 12-12). 47p-7c-2w-e-5 (#1529) makes a Chromium take with `captureStream(0)`
    and asks its track for a frame per image; its one asker returned before asking whenever the
    take had no copy canvas, and only the free site's marked video and a 9:16 clip have one, so
    every landscape paid take, the Electron app's included, asked for no frame. Now two askers
    (lib/takeFrame.ts `takeAskers`): in the frame task the track is always asked, off it only a
    copy. `npm run rungs` line 19ak-62a (0 asked on the old asker, 60 a second on the new). The
    cloud's software browser records no take of any kind (the 9:16 control too), so the film
    itself is read by main's next tools shard. The jitter control's "gap at 2.998 s" in the same
    shard records the same way: read it again then.
  - **b. Shipped: dropwindow 10 named the resting dish's feed drop** (fifth, red from 1e3b05e): a
    source pin counting the hand's `dropBottle` calls found four. The fourth is 12-tv-loops-5g's
    feed (#1603, stepRest.ts), a dropper's drop of the area's bottle with its liquid: a right
    path, so the pin names it (4 calls, 4 with the liquid, 1 the feed's). 13/13 in the cloud.
  - **c. Shipped: lab bounds.** alcohol (42n-1) at its 9-minute bound on four of main's first nine
    runs, 5.9 to 8.7 green: its own part lab40, minutes 9.8 (the slow tier's), timeout 14; lab32
    was 21 minutes against PART_ROOM 18 with it. logoreveal (lab31, alone) 7.7 to 14.1 green and
    at 16 on three of nine: timeout 22. inktitle's minutes 8.4 → 9.1 (read 9.05).
  - **d. Open: filmhold "the hold makes and loses no oil"** 9377.2 → 9038.8 (-3.6%; -0.1% at
    fcd393f), the same on two runs, first red at 1e3b05e; the lay's start moved 9377.6 → 9377.2
    too. 27 merges in the range; the oil ones are 53-3c (#1609, fd7d7fb), 12-tv-loops-5b (#1611,
    e2b8b87), 46e-7e (#1600), 46e-7e-3 (#1615), 46e-7e-5/7 (#1622). The cloud takes over eight
    minutes a run (see e for the bisect).
  - **e. Shipped 2026-12-16 by 19ak-64 (54r-4's PR): regrid "the oil comes across in the same amounts"** 3.020% → 3.073% (open shard),
    green at 0ccbce0 (12-09), red from 2c05799 (12-14), the open shard unrun between. Suspects:
    the trough's bead buffer (47p-7c-2w-d-3e #1569, 3e-c #1583, #1575), oil a grid move does not
    carry or carries twice. Bisect on the MacBook Pro under maclock (one Mac run each).
  - **f. Open: fifth `renders` App renders 0.7 a second against 0.5** (laptop and phone), red
    from 9ba157f (52-4a, #1581, the one merge in the range); the renders are state #212's
    `steppedDown false→true`: the governor steps down in the window. Read whether 52-4a's surface
    write costs the Mac a rung, or the line should not count the governor's own step.
  - **g. Open: plate oilride `--plate=air` "past a bubble"** 98.5% against its 98.5% bar, red from
    fcd393f (0cf211f..fcd393f: 47p-7c-2w-d-3h #1590, 38w-7 #1593); its sibling at the thin plate
    (98.6 vs 99.0) is red since 12-05 (52-13a-7).
  - **h. Open: show `engineworker` "a quarter as late"** red on every Mac run since the check came
    with 50d-5e (efd0c24, 12-13): page 10.3 ms against worker 5.7 at the 95th. Born red on the
    Mac: 50d's to read (the worker is behind `?engine=worker`).
  - **Known, not new** (red through 12-05..12-15, or a flake, by check title): open "The show
    opens without stopping" (11 pipelines built on a frame) and "The grain inside the dye" (Foam
    Light too few pixels); tools "Every tool does what it says" (Blow), "Draw shows the wall"
    (its control, 2 of 45 runs), "The jitter run finds a dropped frame"; fifth "No grating over
    the dye", "The rim holds the oil" (38e-2d), "Depth reaches the flow", "The album's plate
    carries" (19ak-59b), "The rhythm plate presses on the kick"; plate "Every layer's one real
    surface", "Oil and water as bodies", "The air lens", "The forces are forces", "The oil's
    colour rides the oil" (52-13a-7), "The wind is air on the film"; show "A drop lands only
    where it is dropped", both Lava Lamp lines, "The plate's frame on its own thread" (53-13-4);
    lab34 backfoam (19ak-42d); lab20 garden (19ak-40g); lab33 smear (19ak-61c), 21 to 22 minutes
    green against the job's 25: **i. open**, split it; 768² Zalesak alone is 11 of them, and the
    512 → 768 order line needs both grids in one part.
  - Machines: a, f, g, h read the same on the Air and the MacBook Pro; d has run only on the
    Air and e only on the MacBook Pro since they went red.
  - 2026-12-17, #1651: i (now 19ak-62i): the brief's "split or shorten without dropping a read" took the   split, since each pattern's lines read only its own grids and mutant. Rows print as cases finish.
  - 2026-12-17, #1937: i (now 19ak-62i): the brief's "split or shorten without dropping a read" took the   split, since each pattern's lines read only its own grids and mutant. Rows print as cases finish.
  - 2026-12-17, #2006: i (now 19ak-62i): the brief's "split or shorten without dropping a read" took the   split, since each pattern's lines read only its own grids and mutant. Rows print as cases finish.
  - 2026-12-17, #2097: i (now 19ak-62i): the brief's "split or shorten without dropping a read" took the   split, since each pattern's lines read only its own grids and mutant. Rows print as cases finish.
  - 2026-12-17, #2332: i (now 19ak-62i): the brief's "split or shorten without dropping a read" took the   split, since each pattern's lines read only its own grids and mutant. Rows print as cases finish.
  - 2026-12-17, #2467: i (now 19ak-62i): the brief's "split or shorten without dropping a read" took the   split, since each pattern's lines read only its own grids and mutant. Rows print as cases finish.

- **19ak-62i-2** (S, Claude, open) The slotted disc alone is about 17 to 20 minutes on main's slow runner,
  768² most of them; if the carry grows again this part meets the bound next, and the only cut left
  that keeps the three-grid shrink lines whole is a cheaper 768² (fewer steps), which changes what
  is measured. Both parts' minutes are estimates from the cloud run scaled to main's runner: set
  them from the first deploy.
- **19ak-64. `npm run regrid` line 4 red: every carry laid Cahn–Hilliard's potential as oil**
  (found 2026-12-16 by 54r-4's thread, shipped in the same PR). Since 47p-7c-2w-d-3e (#1569)
  `takeOver` lays the carried mix's fourth channel back as the trough's bead oil
  (`mixBeadLay`), but only a solver with a bead buffer folds bead oil into it (`mixBeadFold`);
  without one, on the old plate, the channel is the potential `mixMu` makes again, and its
  positive part went into the oil: 3.020% → 3.107% of the plate at one move, cells off the area
  mean by 0.53 (SwiftShader, `npm run regrid` 6 of 7). The carry now says whether it folded beads
  (`FieldCarry.mixBeads`), and only then are they laid: 3.016% → 3.016%. Thin plates (every
  look) folded and laid as before.
