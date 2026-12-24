# ChromaGlass plan

This file is the index of the plan: a summary and the principles, "Now" (the ranked list), the
order from here, the ledger of every item (the waves, the running order, where each section
stands), and the rules. Each section is a file of its own under [`docs/plan/`](docs/plan/),
listed in "Sections" below, so a session reads this file and the one section its step names,
never the whole plan. The section files hold **only open work**: since 2026-11-21 every
closed item lives, whole and with its id unchanged, in
[`docs/plan/archive/`](docs/plan/archive/) under its section's file name, and the stories
moved before then are in [`docs/plan-shipped.md`](docs/plan-shipped.md), under the same
numbers. Find an item from its id, open or closed, with `grep -rn "14ab-4" docs/plan/`.

Since 2026-12-17 (50s) a PR that ships work does not edit this file or the section files: it
adds one new file of its own, `docs/plan/log/<yyyy-mm>/<dd>-<slug>.md`, with a `Ships:` line
naming the ids it finished, its story and numbers, the items it found (`## Found`) and what it
learned about items that stay open (`## Notes`). Nobody else writes that file, so two PRs in one
section no longer conflict on its table row or at the end of its file. Once a day the plan run
folds the log in, in one PR (`npm run planfold`): each shipped item is marked `**Shipped**` where
it stands, each found item placed after its family, each note dated under its item. What a lane
is waiting on (a Mac reading, a check Antigravity needs, the owner's call) is one file in
`docs/plan/needs/` (50t), read first by every plan run (`npm run needs`). The format of both and
why: [`docs/plan/README.md`](docs/plan/README.md). A PR that changes the plan itself (the launch
set, an order, a new section) still edits it directly. `node scripts/planarchive.mjs` moves every closed item to the
archive (`--dry` to look first; it moves nothing twice and refuses a sweep that would lose a
line), so a PR may run it or leave it for the next sweep. A new section is a new file, named
here. (The split into files is 19m, 2026-10-29; [`docs/plan/README.md`](docs/plan/README.md)
maps the old line ranges for a branch that still edits the old file, and says how a branch
from before the 2026-11-21 sweep takes it in.)

## Summary

ChromaGlass is a liquid light show you play: a real-time GPU simulation of coloured oils,
water, soap, ferrofluid and light between two glasses, projected on a wall, driven by
music, hands, MIDI and a phone. It is live on the web, sold as a Mac app, and moving to a
native Mac app that draws on Metal, which becomes the only Mac app after the launch (the
owner, 2026-12-19: "only developing on one"). Pull requests are numbered past 1,790 (about
450 merged from 2026-12-05 to 12-19); the open plan is about 900 KB in the section files below.

This plan was rebuilt on 2026-11-29 from the plan as it stood, the frontier survey of new
research, the performance tier plan, the speed-and-visuals execution plan with its two red
teams, the red team and research of everything that is not the picture, a check of every
time estimate against the merge history, and the owner's word on ray tracing. The draft was
then red-teamed by three fresh reviewers (its claims against the code, its order and
estimates, its coverage of the sources) and rebuilt from what they found. Once the owner
named the first show's date it was read twice more, as a pre-mortem of that show and from
a buyer's seat, and "Now" was rebuilt around the date. What it says:

- **The first deadline is a show, and the shows come before a public launch.** A live show
  in person on 2026-12-30 (moved from about 2026-12-13 by the owner, 2026-12-08), on the
  owner's new Mac, through the projector: not streamed and not recorded (the owner,
  2026-12-24). It plays in the native Mac app, and Electron is left as soon as the native
  cut is proven (the owner, 2026-12-24: "I want the native app running the show"); the Air
  is the backup rig, rehearsed on the projector (54r-0d). No release freeze runs from
  12-23: releases stop only a day or two before a show (the owner, 2026-12-24). 54r-0 is
  the dated list. It is the full-length rehearsal for the client show in January and **the
  show of 2027-01-19, in person, in the native Mac app** (the owner, 2026-11-29, the date
  2026-12-17; 54r-0b). The work that only serves a public launch (the store's move, the
  pages that take the money, the download's takeover, the store apps, the marketing pages
  and the launch video) comes behind the shows (the owner, 2026-12-24).

- **The show cannot stop comes first again.** In the week of 2026-11-23, 111 of 219 merges
  were for the picture and 2 for the gig. Every item still open in Wave 1 (nothing at a
  gig can stop the show) has been open since 2026-10-03. The native Mac app
  shows the desks, the sound and the plate's page in WebKit, Safari's engine, where today's
  Electron download carries Chromium's. So faults once filed as "Safari only" reach every
  Mac buyer the day the native app takes the download (Gate A); the likeliest is that every
  song after the first plays as silence. The solver is unchanged by this: it is WebGPU,
  which runs on Metal in either engine, and the app's own Metal parts (the projector's
  wall, rays) sit beside the page. §54 orders this work.
- **The first speed steps are fixes and measurements, not builds.** The whole-glass press
  the owner chose on 2026-11-28 gives the dish a real show's push, and with it the flow is
  about 12 times faster. That pace costs: the solver's carry passes at 768² went from 3 to
  as many as 33. The first step asks only whether the liquid is being pushed twice for one
  press; if it is, fixing that is the largest saving there is. Beside it sit two live bugs
  (colour that falls behind its liquid at the pass cap, and oil that ripens at a rate set
  by the machine) and a target that was never real: the governor refuses 60 steps a second
  above 9 ms of work a frame, and 512² costs 30. §53 orders this work.
- **Timing is mostly scheduling.** An instrument is judged by jitter before delay. Stamping
  each input where it starts, hearing onsets on the audio clock and taking the bar from
  whatever already knows it are pieces of one to four PRs each.
- **The picture then goes in one order**, by what a person watching the wall would see:
  real pace and form size, more folding, drops that survive, real dye colour, each liquid
  family, the photograph's light, liquid open to air, and on the studio Mac rays, developed
  until they are clearly better than the plate before they are released. The owner's
  physics queue of 2026-11-27 keeps its order beside it.
- **Estimates are in two numbers.** An S is one PR and a day or two; the calendar goes to
  the one Mac that films and measures, to the owner's eyes, and to work that never enters
  the ranked list. So "Now" holds seven lines and no more.
- **Money has a date.** The store's payment provider stops on 2027-03-31; the move to
  Stripe's Managed Payments is at least 3 to 4 weeks of building, then a month with both
  stores open; it starts the day the migration tools arrive (2026-12-02 by the provider's
  date), and no later than mid-December.

Every item the plan held is still here under its own id with its status unchanged. The
waves, the running order and the sections below are the ledger; "Now" and "The order from
here" say what is worked on, in what order.

**Words used below.** A *carry pass* moves colour, oil or heat along with the flow by a
fraction of a grid cell; a step of the solver runs 1 to 33 of them. The *governor* is the
controller that picks each machine's grid and step rate from its measured frame times. The
*Air* is the always-on dev Mac that films and measures, one job at a time; the *M5 Max* is
the owner's new Mac (in use since 2026-12-07), the show rig and the studio. The *show tag* is a version of the site the
owner has judged, pinned so a deploy cannot change a show in progress. The *soak* is a
three-hour unattended show with pass marks. *Gate A* is the hand-over at which the native
Mac app, drawing on Metal, replaces the Electron one as the download.

## Principles

**What we build**

1. **An instrument for a real show.** A performer plays it in front of people, so nothing
   at a gig may stop the show or hand it to a stranger, and the wall is never black. Gig
   reliability ranks above speed, and speed above a new look.
2. **Real physics at the core, dials that ramp past real.** Before building how a liquid,
   tool or light behaves, look at the phenomenon (flow, surface tension, diffusion,
   immiscibility, magnetism, optics) and simulate that, not a shortcut that imitates its
   result. Every dial runs from barely there to past nature, with the physics at the core
   either way. A shortcut taken for speed is named in its PR and gets an item to replace it.
3. **Physics writes, rendering reads.** The plate's shader draws only what the solver made,
   and nothing on the plate makes its own light. Sound moves the liquid through real forces
   (a press, a shake, a cord on a control), never by moving the whole frame.
4. **Build better first, back off later.** Assume a viewer can see the difference. A
   viewing test decides where to back off once the better version exists; it never gates
   building it.
5. **It keeps the plate's identity.** No kaleidoscopes, tunnels or other warps of a
   picture (see Not doing).
6. **Every feature ships its phone version in the same PR.** Every setting is
   MIDI-learnable, reachable from the phone and the desks, and defaults to today's look.
   A fix to wrong physics may change a look: it is filmed before and after for the owner.
7. **Nothing is rented.** No cloud costs: filming, measuring, long runs and the show
   itself run on the owner's own computers, and a show needs no internet.
8. **The public site is about the art.** chromaglass.art never mentions AI; a feature is
   named by what it does.
9. **Sales first, and the Mac app is native.** The native Mac app and the web come before
   anything else: Windows and Linux builds are parked, the Mac App Store is not for now,
   phones are the controller (a free app), TVs are receivers.

**How we build**

1. **Every claim has a check**, with numbers before and after in the commit. A check is
   never loosened, skipped or deleted to get green.
2. **Checks serve the work.** The aim is better code, a cleaner engine and a plate without
   jitter, not more tests (the owner, 2026-11-27).
3. **Every number is labelled** measured, counted, paper, vendor or guess, and a speed
   number names its engine and its run length. A target is written in the terms of the code
   that enforces it, and proved warm, in the shipping engine, at the projector's size.
4. **One PR per piece of work, one thread per PR**, a draft until green, merged when
   green, the deploy confirmed. Ship fast and fix what breaks.
5. **No unused work.** A stale PR is landed or salvaged, never dropped; an item leaves
   this plan only by shipping or by a reason written beside it.
6. **Judging never holds a merge.** Work ships on its checks; when the owner looks, it is
   from a page, filmed before and after on the Mac, never from a setup the owner has to
   make, and a look the owner dislikes becomes a new item (the owner, 2026-11-29).
7. **An estimate is two numbers**, PRs and calendar, with Mac-hours and an owner flag, on
   the scale measured from the merge history (§53). A size means nothing until the item is
   in "Now".
8. **The Air does one job at a time.** Work that needs it is queued in "Now"'s order,
   under the lock, around the weekly six-hour mutation run.
9. **Short code, long reasons.** Edges between domains are typed and written down, each
   piece of state has one owner, and comments say why in prose (`CLAUDE.md`).
10. **Licences are checked before code or a model is used**: nothing non-commercial or
    copyleft ships, and a model's weights ship inside the app, pinned, never fetched at
    run time.
11. **The repository names no one.** The plan is kept current by every PR.

## Launch focus (the owner, 2026-12-05)

"Let's focus on launch critical items for now. I want to especially focus on the visual
quality of the visuals (no latency/jitter, and really realistic visuals). Other important
fixes can happen as well, but the visuals are the most important thing." Until the launch
show (54r-0b, 2027-01-19) is played, the plan is worked from the set below and nothing
else. Why: the plan held about 980 open items, about ten closed a day and about 135 were added
in eight days, so working it whole would never reach the launch; this cuts it to what the
launch is judged on.

- **Rethought 2026-12-19 (the owner picked all eight changes):** after about 450 merges from
  12-05 to 12-19, roughly a third were outside the set and a quarter were checks and upkeep,
  while only about eight touched the show, Gate A or the store, the parts with dates. So: one
  Mac path is the spine, dated work goes first, photoreal stays whole as the main lane for
  Antigravity and spare threads, Antigravity is fed only buildable launch items, a stuck item
  stops at its third pass, and new checks wait. The bullets below say each.
- **One Mac path: the app on Metal (the owner, 2026-12-08 "running locally on metal as much as
  possible", 2026-12-19 "get metal out so we're only developing on one").** Tier N now holds
  the Metal plate and Gate A together (the old tier G folded in): Gate A means the native app,
  drawing on Metal, takes the download. The plate leaves the web view for the app's own Metal
  surface (13-native-6), with the projector, the display's clock, Record and NDI on it; the
  whole move was pulled into the week of 2026-12-19 (code done about 12-26, a Metal soak and
  the owner's set 12-31 to 01-05, go or no-go 01-13 under 13-native-6g). Measured first: the
  GPU's work costs the same through the web view as through Metal (the M5 Max within 3% at
  768² and 1024²), so the gain is the plumbing around the GPU, not a faster solver. The
  Electron app was dropped on 2026-12-23 (the owner): the 12-30 rehearsal plays on the native
  app and the installed Electron copy stays untouched only as the spare; its own items
  (such as 55-22, the projector unplugged in Electron) leave the set once the rehearsal is
  played, and the web-view plate route goes only after the 01-13 go. Two items from the Metal
  research (PR 1787) join N before the launch: 52-13a-5, the GPU's counter trace on the new
  Mac, and 52-3a, the display's live HDR headroom on the Metal plate. Its solver ideas
  (53-59, 53-60, 53-61) wait for that trace and the launch. The plan and its numbers:
  `docs/plan/13-vj-software-3.md`, "The Mac app on Metal".
- **Native risks, ranked (2026-12-24, from the new Mac's readings of 12-23 and 12-24).** Tier N
  is taken in this order, not by id; each risk is closed by a reading on the new Mac, not by a
  merge. The rehearsal show of 12-30 is played in person through the projector, not streamed and
  not recorded (the owner, 2026-12-24), so this is the order a projector show needs. (1) **The
  page's process leaks** (13-native-11): the first native soak grew 63% against a bar of 25%,
  about 190 MB an hour in the page's process, the GPU's process flat. It was measured with the
  stream on and is read again in the show's shape, the stream off and the projector on
  (54r-1n-f); it holds the native cut, so it is due before the 12-30 rehearsal. (2) **The
  projector on Metal is unread** (13-native-1h, 13-native-6g-2): the rehearsal plays through it,
  so its reading is due before 12-30 and no longer before the go or no-go; it needs the
  projector plugged into the new Mac. (3) **The plate driven from the page is slow**
  (13-native-6b-22): 4.2 to 4.5 frames a second at a 7 Hz refresh, against 119 at 120 Hz without
  the page; due before the rehearsal. (4) **The helper ends with code 11** (13-native-9e) in a
  grab after 111 frames and in a take after 66; due before the owner's set of 12-31. (5)
  **Frames dropped at the wall** (13-native-1e, 13-native-6b-7a); due before Gate A. (6) **Takes
  filmed through the worker come out short and silent** (50c-2i, 50c-2m); it slows every film
  that judges the rest. **After the show** (the owner, 2026-12-24: "live in person - not
  streamed or even recorded", "we can move things like online streaming and recording to after
  the show"): the stream's sound that goes silent (13-native-9c-sound-d, -e and -b), record and
  stream in the native app (13-native-5, and 13-native-9 but for its helper crash 13-native-9e)
  and Record streaming to disk (13-recmem). What is merged stays in the app, what is built is
  landed, the open faults wait, and nothing is deleted. Closed 2026-12-24: sound heard about 200
  ms late (54i-13e: 212.5 → 52.8 ms on the new Mac). Likely to slip past 12-26 and said so now:
  13.8b (MetalFX temporal), 13-native-6a-1 (the mach ports). 13-native-8 (Syphon and NDI from
  the surface) waits until the show is played (the owner, 2026-12-24).
- **Dated work first, by week.** An item a date needs is picked ahead of open-ended work in
  any tier, in the week named here: the week of 12-21, the native cut for the rehearsal and
  the new Mac's soak (54r-0), the Metal plate's code (13-native-6), 52-13a-5 in the new Mac's
  readings; the week of 12-28, the dress rehearsals and the rehearsal show 12-30 (54r-0), the
  Metal soak and the owner's set from 12-31; the week of 01-04, the client show's logo reveal
  (its date from the owner); the week of 01-11, the go or no-go 01-13, the native rehearsals
  01-11 to 01-16; then the show of 01-19 (54r-0b), one Mac path about 01-20 and, in the same
  week, the native app taking the download (54n: after the show, the owner 2026-12-24); in
  February, the Stripe switch (54p-1, moved from 01-12 by the owner on 2026-12-24) with the
  pages that take the money. The picker's order is N, V1, S, P, V2, V3 (N first,
  the owner 2026-12-24, until the go or no-go of 01-13).
- **Photoreal is built as fully as there is room (the owner, 2026-12-19).** V3 is kept whole
  and is the main lane for Antigravity and for any Claude thread the Metal week does not need:
  almost none of it needs the new Mac, which is the bottleneck, and Antigravity built about 48
  of the 65 photoreal PRs from 12-05 to 12-19. Work that improves every look (light, optics,
  rays, the lens, HDR, the liquid's pace) comes before work that adds a new look or effect.
  There is no set list: the owner plays live, so any look may be played.
- **Antigravity gets buildable launch items only.** No after-launch item and no brief it can
  only answer with a "no code changed" note (a Mac reading, the owner's eyes, a check not yet
  written): those go to `docs/plan/needs/` or to a Claude thread. Its order is V3, then V1,
  V2, S and P items that build and check in the cloud; never N, payments or licences.
- **A stuck item stops at its third pass.** An item whose third PR or thread has not moved its
  number goes to the owner as a keep-or-park call before a fourth is started (film tension,
  47p-7c-2w-d-3, took four or more).
- **New checks wait until after the launch,** except one that proves a launch item's claim or
  guards a red the shows would see. Main's reds go to one owning thread a day, not a thread
  for each red.
- **The picture.** Tiers V1 to V3 below (with N ahead of V1 until the 01-13 go or
  no-go, and dated work ahead as above): frames that arrive on
  time with nothing between a hand or a beat and the light (V1), then a step that is cheap and
  right (V2), then light and liquid that read as a photograph (V3). The physics stays real (the
  owner's standing rule): a tier is never met by a shortcut that only imitates the look; a
  shortcut taken for speed is named in its PR with an item to replace it.
- **Kept to their dates:** the rehearsal show (54r-0, 2026-12-30), Gate A (54r-0b: the
  native app takes the download in the week of 2027-01-20, after the show), the move to Stripe (54p-1, the switch in February 2027, before
  the store's provider stops on 03-31) and the show's reliability. The owner, 2026-12-24: the
  live shows come first, not a public launch, so the gate follows the show and the switch moved a month.
  Six groups the shows do not need wait until the shows are played, kept, not deleted (the
  owner, 2026-12-24: 50 items, listed in that day's log entry): the Stripe move and the pages
  that take the money, the sales and marketing pages, the parity rows a show does not play on,
  the native app's updates, the Mac runner's lane items and a few odd ones. Tiers S and P are picked right after V1;
  an item whose date
  needs a thread this week takes one first (the dated list above). A rehearsal's candidate is
  frozen, so picture work lands on main and reaches the launch show, not the rehearsal.
- **Always allowed: important fixes.** A red on main, a crash, a regression, anything a
  rehearsal or a film shows broken, and a realism fault seen in a look the shows play (a PR that
  fixes one adds its id to V3 below).
- **Everything else is after launch.** It stays in its section, unchanged and not deleted, and
  is picked again once the launch show is played. That covers stages G, H (but §52's rays) and
  L of "The order from here", stage E but its four §53 steps, stage I but its latency items,
  the work that ran beside the stages (the 2026-11-27 physics queue where §53 does not carry
  it, §48's music ideas, §55's desk and phone polish), and every section not named below. A new
  item found on the way is written as before; it is after launch unless it belongs to a tier.

The set itself, read by the plan's picker and the Antigravity feed (one tier a line; an id in
backticks covers its own sub-items, `53-1` covers `53-1b` but not `53-12`; a `§` covers a
section's files; the ledger's numbered rows count by the ids they name; the line that starts "After the shows"
is not a tier: it names ids a family key above still covers that wait until the shows are
played, and the picker leaves them out). Change the launch set
here, in a PR, and nowhere else:

<!-- launch-set -->
- **V1** frame pacing and latency (no jitter, no lag): `§46` `50a` `50c` `50d` `50e` `50f` `14aa` `14ab` `14j` `H2c` `46e-7` `52-12` `53-2b` `53-5` `53-12` `53-13` `54i-1` `54i-2` `54i-3` `14k` `47p-7c-2` `47p-7c-2f` `47p-7c-2g` `47p-7c-2n` `47p-7c-2o` `47p-7c-2q` `47p-7c-2q-a` `47p-7c-2q-b` `47p-7c-2q-c` `47p-7c-2q-d` `47p-7c-2r` `47p-7c-2s` `47p-7c-2t` `47p-7c-2t-b` `47p-7c-2t-d` `47p-7c-2u` `47p-7c-2w` `47p-7c-2w-d` `47p-7c-2w-d-3` `47p-7c-2w-d-3b` `47p-7c-2w-d-3c` `47p-7c-2w-d-3d` `47p-7c-2w-d-3e` `47p-7c-2w-d-3e-b` `47p-7c-2w-d-3f` `47p-7c-2w-d-3f-b` `47p-7c-2w-d-3f-c` `47p-7c-2w-d-3f-d` `47p-7c-2w-d-3g` `47p-7c-2w-d-3h` `47p-7c-2w-e-5a` `47p-7c-2w-e-5b`
- **N** one Mac path: the app on Metal and Gate A on it (first, the owner 2026-12-24, until the go or no-go of 01-13; G folded in 2026-12-19): `13-native-120` `13-native-6` `13-native-1c` `13-native-1e` `13-native-1g` `13-native-1h` `13-native-7` `13.8b` `13.8d` `13.8e` `54r-0b` `54n-4` `54n-11f` `54n-11g` `54n-11h` `13-native-2d` `52-13a-5` `52-3a` `13-native-11` `13-native-9e`
- **V2** the step cheap and right (§53 stages A to C): `53-1` `53-2` `53-3` `53-4` `53-6` `53-7` `53-8` `53-9` `53-10` `53-11` `18a-13h` `52-13a` `47a-4`
- **V3** a picture that reads as a photograph (§53 stages D to F, §52): `§52` `53-14` `53-15` `53-16` `53-17` `53-18` `53-19` `53-20` `53-21` `53-22` `53-23` `53-24` `48q` `38w` `47f` `47g` `38e` `47z` `48u` `18l` `47c` `31f` `47j` `38q` `19ak-31` `19ak-31g` `38h-16` ~~`38h-18b`~~ `38h-18e`
- **S** the show cannot stop: `54r` `0.8` `19o` `14p` `14s` `14h` `14g` `S15-b` `S16` `S20` `S21` `S7` `S8-on` `54n-2` `50h-10` `14r-8` `37x-4g` `55-2` `55-6` `55-9` `55-20` `55-40` `55-10` `37x-12`
- **P** the store's move and the pages that take the money: nothing here until the shows are played (the owner, 2026-12-24); its items are kept in their sections and listed in the 2026-12-24 log entry
- **After the shows** (kept, not deleted, and not in the set though a family key above still covers them; the picker reads this line and leaves them out): `13-native-6b-3d` `13-native-6b-12` `13-native-6b-14f` `13-native-6b-24` `54n-2b` `54n-2d` `54r-0c-3`
<!-- /launch-set -->

## Now

**Standing, ahead of the list:** the launch focus above decides what is picked, and from
2026-12-24 its first tier is N, the native app on Metal, taken in the order of "Native risks,
ranked" above until the go or no-go of 2027-01-13 (the owner: "focus on metal and native app a
lot and get those risks worked out"). A red on main that blocks a merge is fixed first, and work
already built is landed before new work starts (50p's list of open PRs, one thread at a time).
**Until the rehearsal show (2026-12-30):** it plays on the native app (the owner, 2026-12-23),
in person through the projector, not streamed and not recorded (the owner, 2026-12-24). No
native cut is made until the leak is fixed (13-native-11) and a three-hour soak on the new Mac
passes in the show's shape, the projector on and the stream off (54r-1n-f; a pass with the
stream on counts too); each Mac's first call on its hold days (`mac-lanes.json`) is that soak
and the dress rehearsals. Stream and record work waits until the show is played: nothing new is
started on it. **There is no release freeze from 12-23** (the owner, 2026-12-24, which voids
54r-0's "no release after the candidate"): native builds go out as fixes land, and releases stop
only a day or two before a show, so about 12-28 for the rehearsal and about 01-17 for the show
of 01-19. The native app runs every show from here and Electron is left as soon as possible:
the Electron copy already installed stays untouched on both Macs only as a last spare until the
native cut has played a dress rehearsal, and no Electron release is cut again. The backup rig
is the Air, rehearsed on the projector in the native app (54r-0d), and the native show is
checked against a pulled projector cable and a sleep (54r-0e). The store apps for TVs and
phones, the marketing pages and the launch video wait until the shows are played (the owner,
2026-12-24): kept, not picked.

The list holds **seven lines and no more**. Each line is one thread and one PR at a time.
Lines that need the new Mac take it in this order, one job at a time under its lock. When a
line closes, the first line of "Next in" enters; the owner may reorder or swap at any time.
A line names its items; what each item is and what was measured is in its section file and
its need, never here.

1. **54r-0: the rehearsal show plays on the native app, in person through the projector, 2026-12-30.**
   In order: the leak fixed (13-native-11), the projector on Metal read on the new
   Mac (13-native-1h, 13-native-6g-2; needs the projector plugged in), one clean three-hour soak
   in the show's shape, the projector on and the stream off (54r-1n-f, on the tooling of
   54r-1n-d and 54r-1n-e), the native cut, the dress rehearsals on the projector. Done when the
   show is played.
2. **The native risks in rank order, each closed by its reading on the new Mac.** The ones no
   line below owns: the helper that ends with code 11 (13-native-9e), takes filmed through the
   worker (50c-2i, 50c-2m), then the readings waiting in `docs/plan/needs/`.
3. **Frames on the Metal plate arrive on time.** The plate driven from the page (13-native-6b-22:
   about 4 frames a second against 119 without the page), then frames dropped at the wall
   (13-native-1e, 13-native-6b-7a), each display's clock, EDR and P3 out (13-native-7).
4. **Sound in the native app: heard and on time.** The tap's lead kept where 54i-13e put it
   (212.5 → 52.8 ms on the new Mac), read again on the cut that plays the rehearsal. The
   stream's sound (13-native-9c-sound-d, -e and -b) waits until after the show.
5. **The show of 2027-01-19 (54r-0b), in person, and the client show before it.** The Metal soak and
   the owner's set 12-31 to 01-05, the go or no-go 01-13 (13-native-6g), the native
   rehearsals 01-11 to 01-16, the client's logo reveal on its own date.
6. **54r-0b, Gate A: the native app takes the download in the week of 2027-01-20, after the
   show (54n).** The owner, 2026-12-24: the live shows come first, so the takeover follows
   the show. What it needs waits with it until the shows are played: the parity rows a show
   does not play on, updates (13-native-4), and the installed copies moved by hand (54n-13). NDI (13.3-7)
   does not hold the gate: the native app can take the download without it (the owner,
   2026-12-24).
   Record and stream (13-native-5, 13-native-9) go out as they stand; their open faults and
   their parity rows are read after the show.
7. **The money: pages true and buyable, the switch to Stripe in February 2027 (54p-1).**
   Moved from 01-12 (the owner, 2026-12-24); the store's provider stops on 2027-03-31, so the
   switch cannot slip past March.
   With 54p-7, 34a-7, 34a-5 and 37l; starts when Stripe's instructions arrive.

**Next in, in this order** (sooner where a thread is free and the work needs no Mac): the rest
of tier N in the picker's order (13.8b, 13.8d, 13.8e, 52-3a) · what the rehearsal show taught, fixed in the native app · 50c's and 50d's last
moves (the frame loop out of React, the worker) · the show tag (0.8: 19o with 14p) · 53-5 with
53-5b and 53-5c · 53-2b (the governor's cost model) · 54i-2 (every input stamped where it
starts) · 14k's two fixes · 14t with 54i-4 · 53-1b · 53-4 (the smear, measured) · 54i-10 (a new
visitor's first five minutes) with 55-4, 55-7, 55-33 and 55-34 · 37a and 37b (37f's video was to
be cut from the launch show's recording: it waits on the owner's word whether that show is
filmed). After the show is played (the owner, 2026-12-24): record and stream in the native app
(13-native-5, 13-native-9's open items, the stream's sound 13-native-9c-sound-d, -e and -b) and
13-recmem (Record streams to disk), and NDI and Syphon out (13-native-8 from the surface,
13.3-7 in the native app): the projector plugs straight into the Mac. After the go of 01-13: the web-view plate route and the
Electron folders are deleted, on the owner's typed word. After these, each stage's next step in
"The order from here". Photoreal (V3) runs beside all of this as Antigravity's lane and is not a
line here.

**Moved on 2026-12-08** (the owner): the rehearsal show from about 12-13 to 2026-12-30;
the launch show to 2027-01-19, with Gate A by about 01-10 and the native rehearsals 01-11 to
01-16. The rehearsal plays a fresh Electron candidate cut 12-23, not 1.3.2360 (§54r-0).
**Moved on 2026-12-09** (the owner): the launch show to **2027-01-23**. Gate A stays about
01-10; the four days go to the Metal plate's go or no-go (13-native-6g, 01-13) and the native
rehearsals, now 01-14 to 01-20. The owner also offered about a week more for Metal ("we can even
push by another week"): held in reserve, and asked on 01-13 only if the Metal plate is close.
**Moved on 2026-12-17** (the owner): the launch show back to **2027-01-19** (it replaces 01-23);
the native rehearsals are 01-11 to 01-16, Gate A about 01-10, the store's switch 01-12 and the
Metal plate's go or no-go 01-13, which now falls between the two rehearsals.

**Moved on 2026-12-23 and 2026-12-24** (the owner): the rehearsal show of 12-30 plays on the
native app, not Electron ("I don't want to run anything on electron if possible"; the installed
copies move by hand, 54n-13, and no Electron release is cut again); tier N is picked first,
ahead of V1, until the go or no-go of 01-13 ("focus on metal and native app a lot and get those
risks worked out"). "Now" was rewritten on 2026-12-24 around those two: its seven lines of
2026-11-29 (54r-0 in Electron, 54r-1a, 53-2 with 53-3, the money pages, 54n-2, 54p-1) are in
this file's history, and their items keep their places in the section files. On 2026-12-24 the
owner also said the show is "live in person - not streamed or even recorded", that this covers
the rehearsal's YouTube stream, and "we can do that live with a projector": the rehearsal of
12-30 plays through the projector with no stream and no recording, so the projector on Metal is
read before it, and the stream and record ids (13-native-5, 13-native-9 but for 13-native-9e,
13-recmem) left the launch set until the launch show is played, when they return. Nothing was
deleted.

**Left the Now on 2026-12-24, shipped:** **53-2** with 53-3 (never clamp a carry; the oil's mix
paced in real time; both shipped 2026-11-29, `npm run carrycap`, `npm run oilpace`). The Air's
readings 53-2c and 53-3b stay in `docs/plan/needs/` and the section file.

**Decided on 2026-11-29.** *By the owner:* an online live show about 2026-12-13, played on
the owner's new Mac (the M5 Max), which becomes the default show rig; that date is stage
R's deadline (54r-0), and 54h-8 is answered. The public launch show is the first one in
the native Mac app, with Electron gone, on 2027-01-19 (the owner, 2026-12-17; it was 01-19 from 12-08, 01-23 from 12-09 and
about 01-10, a guess until Gate A's list was written; Gate A stays about 01-10); the show of 2026-12-13 is played unlisted as its
full-length rehearsal, and Gate A enters "Now" (54r-0b; chosen over waiting for the plate
on the app's own Metal surface, about March, and over a public show in Electron). The store's move starts the day its migration tools arrive (the
provider's date is 2026-12-02), with the preparation done before. The plate on the app's
own Metal surface (13-native-6) follows Gate A. The judging that was waiting is skipped
("Skip the judging for everything that's sitting around. Just get everything merged and
live"): every item that waited only on the owner's eyes is taken as it shipped, what was
held for judging merges, and judging never holds a merge from here (54h-2). *By the plan, at the owner's word ("you
decide"; none is a one-way door, and each is undone by changing its line):* the store moves
to Stripe's Managed Payments, which stays merchant of record as the store is today, and
launch (37f) goes straight onto it; no drawn in-between image (53-9b is parked: it stands
outside "physics writes, rendering reads", and comes back only if stages B and C leave a
tier that cannot hold 60 real steps); the Marangoni drop (47g) is built, in stage D's
order; where a step of §53 and a batch of the 2026-11-27 physics queue are the same work
it is done once, at whichever comes first (§53's table); a build is called gig-ready at
99.5% crash-free show sessions (54p-2); TV
stores beyond Google Play and Apple TV are parked until there are buyers; the show plays
in the native app with the Air as its rehearsed backup rig, and the store apps, the
marketing pages and the launch video wait until the shows are played (the pre-mortem and
the buyer's read of 2026-11-29, as the owner changed them on 2026-12-24).

**Waiting on the owner.** *For the readings:* the projector plugged into the new Mac before the
rehearsal of 12-30, which plays through it (13-native-1h, 13-native-6g-2). *A session each,
booked when it suits:* the rehearsal show (2026-12-30) and the owner's own set on Metal, 12-31
to 01-05; the client show's date. *His word only:* whether the launch show of 01-19, in person
and not streamed (the owner, 2026-12-24), is filmed for 37f's video; a check's bar
(the open Antigravity PRs held on one), deleting the Electron folders after the 01-13 go, and
Stripe's start once its instructions arrive. What a thread still needs from the owner sits in
`docs/plan/needs/` with `Need: owner`.

## The order from here

Stages run side by side where they touch different code; the Air and the threads are
shared by all of them, and "Now" has first call on both. A stage's steps and their sizes
are in the file named.

| Stage | What | Where | Carries | Starts |
|---|---|---|---|---|
| **R** | *Launch: S.* The show cannot stop | §54r | Wave 1's open items (14s, 14h, 14g, 13-recmem, S15-b, S16, S20, S21, S7), 0.8, S8-on, the flash guard's landing; the UI red team's show safety (55-2 the on-air light, 55-9 quitting asks while the show is out, 55-6 no upgrade card mid-show, 55-20 a GPU loss that talks to the performer, 55-22 an unplugged projector in Electron, 55-40 the show's actions in one group) | now; the rehearsal show is 2026-12-30 (54r-0), the launch show 2027-01-19 (54r-0b) |
| **M** | *Launch: G (Gate A), N (the Mac app on Metal, 2026-12-08) and P (Stripe); the rest after launch.* The Mac app to Gate A (from now: the launch show plays in it, 54r-0b), and beside it the plate on the app's own Metal surface (Gate B; plays the launch show only by 13-native-6g on 01-13); the store's move; the free phone app | §54n in part 2, §54p | §13 (13-native-4 and -5 and 13.3-7 to Gate A; 13-native-6 to -9 beside it, tier N), 23's payments, 12-ship; the UI red team's Mac app items, checked on the Mac first (55-17 pick the wall's screen, 55-18 a take that cannot be saved says so, 55-19 no update at quit unasked, 55-23 the plate stays up when the helper fails, 55-30 true permission prompts, 55-32 a Help menu) | now; Gate A by about 2027-01-10, for the launch show of 2027-01-19 (the owner, 2026-12-17) |
| **A** | *Launch: V2.* Fix the flow, and see where we are | §53 steps 1 to 7 | ~~38w-28~~, 18a-13h, 14aa-4 (= H3a), 46d, 52-13a-5, 47a-4 | now for steps 2 and 3; Gate 1 moves behind the show, to about 2026-12-17 to 12-21 (guess) |
| **I** | *Launch: V1 for 54i-1, 54i-2, 54i-3 and 14k; the rest after launch.* The instrument's timing | §54i | Wave 5's 5-downbeat, 14t, 14e, 14k, 10-go; 17g (Wave 7.4); 36c (§36); the UI red team's performer controls (55-11 cue chips named and hard to fire by mistake, 55-15 status that reads in the dark, 55-16 a desk dimmer; 55-10 the program monitor and a labelled Send to wall in Preview, chosen 2026-12-05) | as "Next in" reaches it |
| **B** | *Launch: V2.* The step cheap and right | §53 steps 8 to 11 | Wave 4's ~~H2c-1b~~ (shipped 2026-12-07) and ~~H2c-2~~ (closed 2026-12-11: the owner kept the full solve, two V-cycles); §46's 46s and 46e-7; ~~52-13a-2c~~ (shipped 2026-12-14) | after Gate 1 |
| **C** | *Launch: V1.* Every machine at the grid it can hold, without jitter | §53 steps 12 to 13b | 14j, 50e, 46h, 46j, 46n, 46p, Wave 3 as 50c, 50d = 52-12 | beside B |
| **D** | *Launch: V3.* What every viewer sees | §53 steps 14 to 19 | 48q, 38w, 47f, 47g, 38e, 47z, 48u, 18l, 47c | after step 6's baseline |
| **E** | *Launch: its four steps (V3); the family items after launch.* Each liquid family | §53 steps 20 to 23 | §32, §33, 47b, §09, §29, 38d | as threads free |
| **F** | *Launch: V3.* Light and lens | §53 step 24 | §52 (52-2b to 52-10), 31f, 47j, 38q | as threads free; filmed on the M5 Max |
| **G** | *After launch.* Liquid open to air | §53 steps 25 to 27 | 18f-2 = 48h, 38r-1, 42d, H1 | after stage B |
| **H** | *After launch, but §52's rays (V3) and 50h (S).* The studio: rays, a finer dye, long-lived swirls | §53 steps 28 to 29 | 50h (the M5 Max's bring-up), 52-13v (the road and the bar), 52-13b to -13w, 13.8, 47a-2 on | the M5 Max's arrival |
| **L** | *After launch (the owner's go).* Launch, the stores, marketing | §12, §23, §37, §43 | Wave 7; the UI red team's tier and assistant items (55-21 tier locks from one table, 55-29 the moiré trial and locked looks, 55-28 the performer sees the assistant) | the owner's go; proposed after Gate A and a passing soak, with the launch show on 2027-01-19 (54r-0b) |

Running beside the stages, as before, and after launch unless a tier of the launch focus names the item: the owner's physics queue of 2026-11-27 in its own
order (its built PRs land first; §53 has the table of which batches a step also carries),
the music-driven ideas in the owner's order (§48), the UI red team's desk and phone polish
(§55: 55-3 the phone's Looks sheet opens on its looks, 55-5 a docked panel lands on screen,
55-8 the remote's words and Randomise apart from Blackout, 55-12 settings leave the plate in
view, 55-13 and 55-13b no cut labels, 55-14 one name for one thing, 55-24, 55-25, 55-26, 55-27,
55-31; and where the controls sit, seen on the Mac: 55-36 the plate and its bar stay put across
tabs, 55-37 the controller readout off the panels, 55-38 Cues gives the running order the
height, 55-39 the deck in show order, 55-41, 55-42, 55-43, 55-44, 55-45), taken by whichever thread or Antigravity job next touches that desk or phone file, and
of Wave 0 only what stops a PR from merging.

**Who builds.** Claude threads take "Now". Antigravity builds again since 2026-12-05 (its
credits ran out 2026-11-28 and came back), fed from the launch set as "Launch focus" says:
photoreal first, never the Metal work, payments or a Mac reading; anything given to it is
dated at three times a Claude thread's calendar.

## The sprint of 2026-11-21 to 11-28: beautiful visuals, real physics (ended)

*Kept as the record of what that week shipped and left. Its open lines are carried by the
stages above: lines 1 to 9 by §53's stages D to F, the physics queue as it stands beside
them, and main's slow checks by "Now" line 12. Nothing here is the order of work any more.*

The owner, 2026-11-21: "lets reprioritize the remaining work to focus on beautiful
visualizations/physics for this week", and then "lets rank order them by how big of a
change visually it will make". So the list is ranked by how much a person watching the
wall would see change, biggest first. Each line is its own thread and PR, as always, with
its check first, filmed before and after on the owner's Mac for the owner to judge. The
standing rule holds for every line: the phenomenon is simulated, the dials may ramp past
real, and the plate shader draws only what the solver makes.

1. **Faraday waves: the music's vibration stands up as a pattern** (**48f**, the owner's
   pick from §48: "anything that can be impacted by the music itself"). A whole new kind
   of picture, stripes, squares and hexagons that grow with a note and fade with it, on
   any look a cord drives. Started in its own thread.
2. **Soap Film's big swirls** (**32k**, **32h**, **32d-1**, PR #837: a Brinkman film with
   its own air, and Frame Tilt as gravity in the plane). The look goes from 82–87% black
   (the 2026-11-12 study) to a continuous swirling sheet of Newton's colours, as in the
   "Liquid Tapestry" reference. Built; merge on green, then film. Next in §32: **32i** real
   drag with time as its own dial, **32j** the surfactant moves (Marangoni).
3. **Video as the lamp** (**14ag-3**, PR #899): any footage under the dish, seen through
   the liquid, refracted and coloured by the oil. A new source for every look. Shipped
   by PR #899; filmed on the owner's Mac 2026-11-14 (`docs/judging.md` §141).
   **14ag-9** shipped (asked 2026-11-27): the camera's or window's own row with a live
   preview, Plate / Lamp / LED ring / Pour for any input (the camera pours too), the video
   on the spinning LED ring (`filmRing`), the Video dot opening the desk's panel (§147).
4. **The liquid looks at a real show's pace** (**48q**): 25 of 33 liquid looks turn over
   several times slower than real shows, and the cause is the forcing, not the camera.
   The widest change on the list, since it touches most looks: work the liquid harder by
   real means on the looks meant to be lively, measured by `npm run watch` against the
   reference library. **First part shipped (#944):** four lively looks
   in a thin water-and-glycerine (4–8 cSt) with a firmer hand, median 1.87x faster on the
   Mac's film (`npm run pace`); the calm looks, Comet, water's mud and Splodascope are 48q-1 to 48q-5.
5. **Polarised light: stress rainbows** (**31p-1**, PR #855, the liquid's flow
   birefringence between a polariser and a turnable analyser; **31p-3**, PR #895, Dish
   Stress, the moulded dish's own rainbows in series). A new look mode of saturated
   rainbow bands that follow the flow, where it is turned on. Built; merge on green, then
   film.
6. **Ferrofluid fingers, thin and branched** (**38d-1 physics shipped**, PR #838: the
   magnetic Bond number sets the labyrinth's period, `npm run bondmaze`; Ferro Paint and
   Magnet Garden at the top of the coil, as thin as before; reference `photism-morphogen`).
   Still open: a crisp branching maze in place of today's fine hatch, from the same
   instability far above onset (high Bond number) over big poured pools, and 38d-3's dipole
   kernel if that is not enough. The wide retune was dropped (the owner, 2026-11-13).
7. **Real drops: a colour drop pushes the dye aside** (**18c-9** the contact patch and its
   steps on the capillary time, then **18c-8** the round window, **18c-6** the rim's
   fingers, **18c-7** the dark collar; `18-physics-2.md`). In progress in its own thread.
   Every drop parts the liquid like a real one: seen on each drop, but each drop is small.
8. **The physics calls already built, landed** (each a PR waiting on green, merge as each
   goes green). Mostly subtle one by one, together a cleaner plate: **38u-8** and **38u-11**
   Granulation and Glass Smear still unless something moves them (#889, looks open a
   touch brighter and steadier); **18e-7** no line where two dyes meet up close (#881);
   **18e-2** a clear pour's edge from the optical path (#755); **38u-10** the dye's index
   at its measured strength with Dye Index Boost (#882); **38u-7**, **38u-12**, **38u-14**
   (#848); **38u-9** Macro Lacing rides the flow (#883); **38h-6** the bubble film by
   transmission (#750); **15e-10** a bottle slides down a rocked gap at Hele-Shaw's speed
   (#877); **38r-16** the pinch and the puddle (#873); **47a** the closeup's fine dye (#835).
9. **The rest of the third realism pass** (§38u): ~~**38u-6**~~ the music no longer speeds the
   solver's clock, ~~**38u-13**~~ kicks no longer make air from nowhere, **38u-15** the drain
   flushes the dye rather than fading it. Small to see, right to have.
10. **The physics-shortcut audit's findings** (the fourth pass after §18, §38, §38u; running
    now in its own thread). A slot held: its findings go into §38 as ranked items, and each
    takes its place in this list by how much it would change on the wall.

After this week, the ideas the music can move through a cord, in the owner's order
(§48): **48c** bioluminescent trails where the music's cords stir, **48a** the chemical
clock with a cord on the light that holds its waves back, **48d** lifting the glass into
ferns, **48i** the ferrofluid's stripes turned by the field, and **48r** timbre and harmony
as cord sources, which every one of them can use.

**Still missing from the plate (asked 2026-11-27, §48 second pass).** Eight real phenomena no
item held, ranked for the wall against GPU cost and jitter, all waiting on the owner's pick:
**48s** ouzo clouding (built, #1007: the Ouzo bottle and its look, Louche; its check 48s-1 and Louche's retune so the cloud leads, 48s-6, shipped together; Louche's middle version 48s-7 shipped; its swells back, 48s-8, shipped; `npm run ouzo` passes 16/16 on Metal, #1111, `docs/judging.md` §150), **48t** chemical gardens in the gap (built: the Water Glass and Metal Salt bottles, the Water Glass setting and the look Chemical Garden, where a held pour grows a fingered flower of precipitate walls; `npm run garden`; the look grows by itself from a syringe pump, 48t-5, built and filmed; the plate's break after 80 to 160 s of pumping, 48t-8, fixed (the solve lost liquid between walls of a thousandfold drag; the walls now four hundred, `npm run gardenpump`; a solve that carries a thousand, 48t-9); the membrane tears and the garden breaks out, 48t-2, built, its branches on the grid's axes, 48t-6, and the paper's regimes owed), **48u** a shear-thinning gum whose
fingers crack, **48v** an electric field on the oil, **48w** Marangoni bursting, **48x** dancing
droplets, ~~**48y**~~ drops drifting to the lamp's heat (shipped, `antigravity/pq-heat`), **48z** partial coalescence in the closeup.

**The physics queue (the owner's picks, 2026-11-27).** The owner rated every open
liquid-physics theme on one board (about 230 items in 25 themes) and said "Queue it all up.
Let's group things in testing so we can move quickly." Each batch below is one PR whose items
the same checks prove, so a batch is built and tested once. **Next**, in this order: land the
built PRs (#838, #662, #935, #882, #735, #664; #624 and #614 checked against main); caustics
(~~31s-2, 48b~~ shipped, 47j's closeup half); a clean grid with less jitter (18a-8 and the grid-size items); the music's
physics (48f, 48c, 48r, the cord-only honesty items); real dye colour (18l, 38p); oil that breaks
up (38w-27 and the bead and foam items); the ferrofluid (9aa, 9t, 38j); the new phenomena
(48s–48z); heat (18f-2, ~~18e-3, 18f-1, 18f-3, 18f-4~~ shipped `antigravity/pq-heat`); tools that move liquid (18a-3, 15b, 15e); drops and pours (18c,
18a-19); edges and glow from real optics (18b-3, 18e, 38i); each liquid by its own numbers
(~~38s, RM-D~~ shipped; 18d-3/18d-4 open); and the closeup (47a–47d, 29a–29d). Antigravity has fourteen of the batches
(briefs in the project's files, `antigravity/physics-queue-2026-11-27/`); Claude threads take
the rest, one PR each. **Later**: the chemical clock (48a), air fingers and ferns (38r-16 G2,
48d, 48u), thin-film rainbows (48e, §32), bubbles (38g-2, §33), tilt and spin (18a-13, §22),
pressing the glass (38l, 38r-18), lace (§20), polarised extras (31p), the lens (38q, 31a), the
tank (47n, 48k, 48l) and the other ideas (48m, 48o, 15h, 15k). The owner's answers, 2026-11-27
(decision cards): ~~**18d-6**~~ dyes in water mix as real dyes do, with a Hold Apart dial past real
(shipped 2026-11-27; **18d-6a** to **18d-6c** are what it left);
**18d-7** milk blends like milk, no held edge; **18d-5** Surfactant Flow scales soap's real
spreading strength (1 is real); **38m**, **38n-2** bubble films show their true interference
colours, Iridescence a boost past real; ~~**38p**~~, ~~**18k**~~ every look re-baselined for light added
in linear light (shipped 2026-11-27, `npm run linearlight`); **22l** the middle glass turned against the dish is built as a control;
**33q-4** air bubbles are on by default only in looks made for them. The other open questions
wait on their themes.

**What was parked that week** (the launch, the stores and the money, the VJ software and the
gig's plumbing, the assistant, the controls' polish, the efficiency hunt) is un-parked: the
sprint ended on 2026-11-28, and "Now" and "The order from here" above are the order again.
The physics queue of 2026-11-27 below keeps its own order beside the stages. The waves
below are unchanged as the ledger of every item.

**Main's slow checks after the 2026-11-26 merge sweep (19ak-22).** Fifteen PRs merged
that day; deploy 967 (main at f3414ffd) went live green, and its slow checks came back red
on lines that were green or cancelled before. ~~`presskit`: `/press` and `/pro` showed a
broken Ferro Paint picture~~ (34a-2 removed `public/landing/looks/ferro-paint.webp`, which
both pages still show; restored, `npm run presskit` 58/61 → 61/61). ~~`qa` "no section is
more than three screens deep" (`3.1`)~~ (19ak-24e: `#889` `glassSlide` cord pushed `Crowd
Plate`'s `Patches` to `2327/758`; paired LFOs/Envelopes in `PatchesSection.tsx`; full `qa`
awaits `49c-2`; `live --codec aac` 3/3 and `liveshow --stack` 3/3 were load; `videolamp`
9/11 bisected to `#755` `18e-2` vs `videolamp.mjs` coords/control, owed to Claude Code).
Still owed, each to its own thread: `looksgrid --owed=preview` (19ak-24b fixed `scripts/lookstills.mjs` `MAX_BYTES` cap and re-shot `velvet-underground`, `moire-star`, `moire-ripple`, `moire-groove`; check-side `32x32` Rec.709 luminance spread < 20 on dark-blue `velvet-underground` and 34–50-line moiré cards owed to Claude Code, `49c`'s `preset-title-button` fixed by 49c-2; Night Sea and Louche stills shipped, 49c-2b), `nolight` 9 (Beads 0.8 rims brighter than the wash), `benday` (19ak-24b found culprit `#889`/`38u-8` `3bb0899b`: `granulation` `0.5 -> 0` removed the `0.75` blank-grain factor `benday.mjs`'s `[0.10, 0.11]` washes assumed, pushing `0.11` past `0.55`; re-laying `benday.mjs`'s washes owed to Claude Code), the open-rim oil meter on WebGPU · fifth, `heldpress
--owed=presstwist` (after 15g-18), `openingtime` (`startup`'s 3 frame builds,
`framereads` H2c-9, and `encode`'s grain carry fixed under 19ak-24a; `openingtime`'s 52 bar
remains at 74 / ledger 72 for the owner since Classic became Lava Pop under 38w-1 and 27f-9m), and ~~the Lava
Lamp wax cycle on WebGPU · show (after 27f-9q and 38w-31 met)~~ (19ak-25: `lavaround`
handed the wax's thickness, Oil Weight 0.5; with `lampzero`'s Classical Vibe and `qa`
driving the desk, deploy 1053's three reds). `holeline` on lab4 was red
before the sweep.

## Order of work: the waves (the ledger of every item)

*The waves are the standing ledger: every item, its lane and size as first written, and
where it stands. A PR still marks its item here. The order to work in is "Now" and "The
order from here" above, which carry the waves like this: Wave 0, only what stops a PR from
merging, plus §53's step-time gate; Wave 1, stage R, first; Wave 2, the owner's queue, skipped
on 2026-11-29 (54h-2); Wave 3, 50c and stage C; Wave 4, stages A to C; Wave 5, stage I and
then its own order; Wave 6, stages D to G in §53's order; Wave 7, stages M and L. Sizes
written here before 2026-11-29 are effort only; §53 has the measured scale.*

*Ids with no text of their own before 2026-11-01 (H2c-2 to H2c-10, 10.2-*, 10.3-*, 16a-*, 14a-timers and the rest) are written, each with a pass mark and its check, in §40 and §41; the table at the end of §41 says where every other thin id's text lives.*


### Wave 0. Every change cheaper and faster to ship (lanes E, F)

Ordered by minutes saved, from the Actions API over 2026-09-27 to 10-04 (19i to 19t
have the evidence). A change merged today waits a median 90 minutes to be live, at most
313; a PR runs its checks about four times; the account's five Mac runners were 87 to
91 % busy; and 14 of 26 failed jobs re-run by hand went green with nothing changed.

- **0.1** ~~**19j** (E, S): a merge that changes no file the site is built from deploys nothing
  and waits for nothing. Eight of the last thirty merges changed no site file, and a
  docs-only merge still ran the whole Mac; #245, which wrote this order, waited 79
  minutes.~~ #253 (3 of those 30 answer `nothing`; the other five rightly carried a site
  change that was not yet live)
- **0.2** ~~**19i** (E, M): a green Mac result carries across a merge of main that is disjoint
  from the PR's own site files. Those pushes were 56 % of the PRs' Mac minutes and 16
  of their 29 reds; this is the largest saving in the file.~~ #429, and carrying at all
  since 19k (#502): it asked for four shards where there were five
- **0.3** **19s, then one PR per check** (E, S each): the checks that go red on trees they do
  not measure, each to its root cause and never by loosening it, worst first by the
  ledger: the drop map's "nowhere else" (19h-1, #238), the phone's two-finger Drop
  (19h-2, #240, found: the old push), ~~the tapped clock's two stopwatches (0-tap)~~ #308, ~~the Finger's "adds none"
  on thin pools (0-finger)~~ #314, ~~the wall's gain (0-wallgain)~~ #131, ~~`qa` with no adapter
  (11-qaguard)~~ #316, ~~the other deploy reds (0-deployreds)~~ #194, ~~the wall's stamps (21-wall,
  14b-askline, 19c-wallmutant)~~, ~~the Magnet's drag (11-magnetdrag)~~ #313, ~~"Blow held still"
  (11-blowbubble)~~ #315, and ~~`tools`' "Pour lays more than Drop", which passes at 0 against 0~~ #314. And `magnet`'s second press
  (11-magnetpress): held over the poured pool, some runs never see the press as a hold
  (Ferrofluid stays 0, the hand's path reads one spot through the whole drag), 13/15 on
  #382's merged head and three times on #376's branch, then green on the next run with
  nothing changed. `held` is the hand's last pointer sample within 250 ms of the show's
  clock (`LiquidVisualizer.tsx`): find what the second press lands on, or what stalls the
  sample, and make the check say which.
- **0.4** **19r** (E, S): the open shard evened again, **shipped** (the phone's fingers to show;
  docs/plan-shipped.md 19r).
- **0.5** ~~**19k** (E, M): one manifest of checks, so a PR that changes only check scripts runs
  only their shards, a new check edits no shared file, and `npm run quick` runs what
  the diff needs, in parallel.~~ #502; 19k-1, 19k-3, 19k-4 shipped, 19k-2 (measure it over
  the next 25 merges) and the rest of 19k-5 open
- **0.6** **19m** (F, M, at a quiet moment): ~~this file as an index with one file per
  section~~ (2026-10-29, the index half: `docs/plan/`); open, the fragment files for the
  shared documents (19m-1); 23 of the last 25 merge conflicts were in `PLAN.md`,
  `docs/judging.md`, the changelog or `package.json`.
- **0.7** **19l** (E, M): app frames readable in a cloud session (headed Chromium under xvfb), so
  a session reproduces a Mac check's logic before it pushes.
- **0.8** **19o with 14p** (E, S then M): a rollback in under a minute, and show night played from
  a tag the owner judged.
- **0.9** **19p** (E, S): a preview URL on every PR, so the owner judges on a real GPU before
  merge rather than after.
- **0.10** **19q** (owner's settings, S): auto-merge with `Measure` and `WebGPU (macOS)` required.
- **0.11** **19n** (E, S): a Measure-only deploy in about 5.5 minutes, not 8.
- **0.12** **19c, 19e, 19d-perms, 19d-maps, 19d-deps** (E, S each): the checks nothing runs or that
  can pass unmeasured (with a `?cast` harness, which S15 needs), shared harness helpers,
  least-privilege workflows, hidden source maps, `engines`.
- **0.13** **19t** (E, S): the owner's judging sheet, generated, with a link per item.
- **0.14** **19f** (F, S): the rest of the docs out of step with the code.

### Wave 1. Nothing at a gig can stop the show or hand it to a stranger

- **1.1** ~~**14m, then 14o**~~ (A, M then S): the show key to loopback only, long and timing-safe,
  a lockout, `maxPayload` and a hello deadline; then the song-ID Worker's origin list
  and limits. **Shipped, this PR** (`npm run showkey` 11 of 33 → 33 of 33, `npm run
  fingerprint-worker` 7 → 19 of 19). 14m-mark and 14m-lan shipped in the follow-up
  (`npm run phonelink` 29 → 36 of 36), and the live Worker answered a lookup (14o-smoke).
  14m-https shipped (`npm run netdisplay` 3 → 11 of 11). Left: 14m-guest, 14m-tunnel, 14m-budget, 14o-count.
- **1.2** ~~**14n**~~ (B, S): one `sanitizePatch` for the socket, MIDI map files and loaded looks. **Shipped, #322** (`sanitizePatch`, `npm run sanitize`, `npm run remotemix`: malformed patches/gestures dropped, MIDI writes sanitized, DEFAULT_SETTINGS and all 41 presets intact).
- **1.3** ~~**S19**~~, ~~**S18**~~ (C, S each): ~~the particle dispatch at 1024²~~, and ~~finite guards on the
  carried fields~~ (`npm run finite`). **S20** after them (C+G, M).
- **1.4** ~~**S14** (B, S): an error boundary per panel, desk and phone component, the plate
  outside them all.~~ **Shipped, this PR** (`PanelGuard`; `npm run crash` §1b: the
  faulted panel is a card and a `panel` line, 0 new fatals, the canvas still mounted, and
  Try again brings it back; with the guard rethrowing, as main had it, 1 new fatal and 0
  canvases). Story under S14 in `docs/stability-plan.md`.
- **1.5** **14s** (B+D, M): Safari's second song, song ID's latch (the input picker **shipped**, `npm run inputpick`).
- **1.6** **14g** (B, M): a knocked cable brings the input and the projector back.
- **1.7** **14h** (B+E, M): precache the build, never `startOver()` offline, fonts from the site
  (#207's note), timeouts on song ID and lyrics.
- **1.8** **14k**'s build version in the cast hello (B, S), after 0.8's show tag: a projector
  window from another build says so.
- **1.9** ~~**S17**~~ (C, M): ~~a pipeline that fails to build is skipped, not fatal (#212 has merged).~~
- **1.10** **S16** (G, S): a GPU rebuild keeps the film. **Shipped 2026-12-17** (#1681, no code change: the film already survives a rebuild; measured by `scratch/s16.mjs`; `docs/plan/log/2026-12/17-s16-filmkeep.md`).
  - **S16b** (S) The native app's local server would not play `/landing/films/effervescence.mp4` in
    the wall's page (MediaError 4). No video MIME type or byte-range handling was found in
    `mac/Sources/ChromaGlassShellCore`; serve video with its type and 206 ranges. Likely cause, not
    proven. (Found 2026-12-19, `docs/plan/log/2026-12/19-air-readings-night.md`.)
  - **S16c** (M, bug) After WebKit's GPU process is killed, a new one starts but the page sends no
    frames for at least 30 s and the Metal wall stays dark. Watch longer, then make the page rebuild
    its device. (Found 2026-12-19, same log.)
- **1.11** **13-recmem** (B, M): Record streams to disk; a set-length take cannot run out of memory.
- **1.12** ~~**14i-guard, then 14r**~~ (shipped 2026-11-29: the flash guard in linear light, on HDR
  and P3 screens too, by quarter-wall and the red rule; `npm run wall` with nothing owed, `npm run
  gpufeat`), **then S21** (M): the watchdog and a Rescue Go. Parked: 14r-5, the window sized from
  the room (the owner's choice, future). Flash Limit off by default with a photosensitivity
  warning at the show's start (14r-7, shipped 2026-11-29). Open: 14r-6, 14r-8.
- **1.13** ~~**S15** wall half~~ (shipped 2026-10-10): a reload re-attaches the wall, dark meanwhile (`npm run rewall`).
  **S15-b** (B, M): the reloaded show resumes the set (its place, the stage, the armed look,
  the tempo, the Mixer's takes) from `sessionStorage`, with "resumed at …" on the desk and the
  phone; today it opens on the opening look, and the wall cuts to it. **S7** (E, M): an hour in CI, nightly.

### Wave 2. The owner's judging queue (the owner's lane, beside the code)

*2026-11-29, the owner: the judging that was waiting is skipped. Every line below that waited
only to be judged is taken as it shipped, and nothing is held for it (54h-2). The lines stay
as the record of what was never judged and how to judge it.*

Judged in this order, because these gate code:

- **2.1** ~~**18a-11** Thin Gap's cost (`docs/judging.md` §19): gates 18a-10, and says whether
  Thin Gap, on in every look since #248, needs a look turned back off.~~ (measured on Mac GPU; needs no look turned off)
- **2.2** **15b** the tools' feel (the Finger as a solid shipped; judging §33): gates 15g.
- **2.3** **16b-cost** a source pass's cost and **13-twoproj** two popup projectors: gate 16d.
- **2.4** **10.0** the first `film.yml` baseline (a session gets 403 on dispatch): gates every
  §10 film judgment, then **10.1** Light Show Night with Pacing up.
- **2.5** **14b-repeat** wall smoothness against cost; **H2b** 30 steps a second; **22h** the
  look's own turning (shipped, judge the eleven music looks against the last deploy before it); **21c** dots and zoom; **3-highlight**; **18i** #358 timed pops (partly shipped: Bretherton speedup, Saffman-Taylor lobes, Reynolds film drainage merge, bead speed lag; timed pops stay default pending physical pop setting);
  ~~**0-bandbubbles**~~ #251 (the owner asked for the fix, 2026-10-04: Audio Impact 0 drops no bubbles; its Classic line listens a minute since #346, having counted under its 15 chances on 6 of 38 Mac runs in 25 s).
- **2.6** ~~**P7-cpu**, a decision rather than a look: delete the CPU solver's stepping (the
  roadmap and webgpu-plan say it is unreachable) or extend it (18a-9, 22d say so).~~
  **Decided by the owner, 2026-10-06: delete.** The deletion is 3.1; 18a-9's and 22d's
  CPU halves go with it.

Then the rest of `docs/judging.md` in its own order, an area a sitting (the looks, the
Mixer, the ferrofluid, the wall, the phone and the apps), from the judging sheet (0.13),
with each PR's preview URL (0.9) so a look is judged before it merges. **13-win-smoke**, the site on two Windows PCs, by hand (§13).
The owner's account steps sit here too: **39b** (switch Settings → Feedback on), **S8-on** (switch the crash reports on),
**19g** (more Mac runners), **12.2** (the store accounts). ~~**13.1-sign**~~ (the Mac app's
Developer ID and notarisation) is in, 2026-10-27: the five secrets are set and a pull
request's build came back "Notarized Developer ID"; it shipped with the
first signed release, 1.3.692 (**13-update-signed**, §13); judging §75 is owed.

### Wave 3. Seams in the two big files (one session, in a quiet week)

Each a mechanical PR that moves code and changes no behaviour: the same checks, the same
numbers, merged the day it is green so no other branch has to chase it. The point is what a
session has to read to make a change, and the faults that come from scattered state; the
merge conflicts are the shared documents', which 0.6 ends.

- **3.1** ~~**P7-cpu** (G): delete the CPU solver's stepping, about 1,000 lines (2.6 decided: delete).~~ **Shipped** (`docs/plan-shipped.md` §P7-cpu).
- **3.2** **14l** (G, L): `FluidSimulation` out of `LiquidVisualizer.tsx`; then device recovery as
  `useGpuStage` (which S16's fault came from); then the pointer and touch handlers as
  `usePlateInput`; then the frame loop as a module; then the imperative handle.
- **3.3** **App seams** (B, L, from 14u): the audio source as `useAudioSource` (14s's faults live
  there); one settings-writer layer that tags each write with its source (14u's Evolve
  anchor and 11-back come from those rules being scattered); one action table for MIDI,
  the remote, the keyboard and ⌘K.
- **3.4** **Keep this file small** (F): after 0.6, a batch whose open items are all done moves to
  `docs/plan-shipped.md` in the PR that closes it.

### Wave 4. The frame budget (lane C, measured with `npm run stages` and `npm run renders`)

The owner's hunt (2026-11-09) takes this wave's written items to Antigravity under §46
(`docs/plan/46-quality-efficiency-hunt.md`), each held to `npm run samelook`: the look kept.

- ~~**4.1** **H2c-4** constant arguments written once and `kernel()` cached (S): CPU, every step.~~
  Shipped with 14aa (`npm run encode`, 512², thin gap: 506 KB allocated a step → 31 KB,
  249 writes for 267 dispatches → 2, the main thread in `step()` 3.4 ms → 0.4). Story in
  `docs/plan-shipped.md` §14aa.
- **4.2** ~~**H2c-1**~~, ~~**H2c-3**~~, ~~**H2c-2**~~ (M, S, S; H2c-2 closed unbuilt): the coarse multigrid levels in one workgroup,
  `mgZero` folded in, then a warm start and one V-cycle: about 250 dispatches a step. H2c-1
  **shipped** 2026-11-29 (the thin solve's and the levelling's levels of 48² or less one dispatch
  a V-cycle, `npm run onepass` bit for bit, `encode` 265 → 133 a thin step at 512²); H2c-1b (the
  open plate's) **shipped** 2026-12-07 (`mgTail`, `onepass` bit for bit, `encode` open 465 → 221 a step
  at 512², the residual the same to the digit; Air timing owed, H2c-1c). H2c-3 **shipped** 2026-11-29 (each level's first sweep reads its zero
  guess, `npm run foldzero` bit for bit, mgZero 36 → 0 a step, thin 133 → 127, open 495 → 465).
  H2c-2 **tried 2026-12-08 and not shipped**: one V-cycle leaves 16x (thin) and 100x (open) main's
  residual whatever the warm start, against a 1.5x bar; numbers in `docs/plan/40-specs-frame-gig-desk.md`.
  **Closed 2026-12-11** (H2c-2 and H2c-2b): the owner chose "Keep the full solve", so the
  projection keeps two V-cycles and the warm start is never rebuilt.
- **4.3** **14j with H2c-9** and ~~**14b-120**~~ (M): a draw cap, readbacks only after a step, pack only
  after a step, a heat-aware governor. (The governor's doubling retry shipped with 14aa; **14b-120** shipped, `npm run rungs`: 60.0 to 60.0/s over ten phases; story in `docs/plan-shipped.md`.)
  H2c-9 **shipped** (pack only after a write, `framereads` 30 packs in 60 frames, main 60). H2c-9b
  **shipped** 2026-11-29 (the remainder of #985): each layer's pack is keyed on its source textures
  and `bodies` too, so a texture handed over with no write (a print ending, a species or oil view
  going null) repacks; `framereads` line H2c-9b 2385 → 0 pixels off a fresh plate.
  Open: **H2c-9c** a known-answer line for the other hand-overs (velForced, species, oil, mix),
  which `framereads` does not yet swap on their own (check-skeptic, 2026-11-29).
- **4.3b** **14ab** (M): the rest of the per-frame CPU work found with 14aa (14ab-1, the
  video pour's pause and play every frame, shipped with 14ac; 14ab-7, -8 with #533; 14ab-3,
  -5, -9 with #549; 14ab-4 with #579; 14ab-2 with #584; 14ab-12 closed by measurement, #590;
  14ab-13 with #591, finished in #596; 14ab-6 the beads' mask on the GPU). Left: 14ab-10, -11,
  -14.
- **4.4** ~~**H2c-7**~~, ~~H2c-6~~ (shipped 2026-11-13), ~~**H2c-8, H2c-5**~~ (S each): ~~the readback straight into its ring~~ (shipped), no aux
  target without the camera, air only where there are bubbles (**H2c-8** shipped: `encode` 0 air passes / 0 air textures on a bare plate, `bubblephysics` 24/24, `pops` 9/9; story in `docs/plan-shipped.md`), first-order velocity (**H2c-5** shipped: `encode` open plate 500 → 498 dispatches, `samelook` passed, story in `docs/plan-shipped.md`).
- ~~**4.5** **14f-midi** (B, S): a MIDI ride without an App render.~~ Shipped (`npm run renders`: 121 App renders a second under a fader, now 10).
- **4.6** **19d-lazy** (B+E, M, after 1.7): load the panels when first opened; drop `motion`.
- **4.7** ~~**14c-4k, 14c-governor, H2c-10**~~ (shipped, `npm run rungs`; story in `docs/plan-shipped.md`), ~~**H2c-labels**~~ (S, shipped, `npm run timelabels`: 133 → 0 readings off their pass, `gpuFrameMs` move on a change 30.0 % → 0.0 %; story in `docs/plan-shipped.md`). Then **H2a**, **H1**, **H3a**.
  14c-4k's first-10-s clause and H2c-10's residual guard written 2026-11-07 (#706) and green with the three shipped; H2c-labels' `npm run timelabels` green with `labels` out of `--owed`.

### Wave 5. Playing it: the instrument

**§27, every control does something you can see** (the owner, 2026-10-05): ~~27a-c Plate
Rock, Beat Squeeze, Turbulence~~ (#305); **27d** the rest of the sweep (M, lanes B and G; its camera controls are shipped,
`npm run camerahand`: Chase Speed is Hold's weight, 3 s at 0 to a snap at 3, 0.27 s at the
default 0.4 as before; the arrow keys pan the closeup; Music Sync greys with "needs Frame
Sway" in Hold and Follow. Open: **27d-c1** the aim sliders' outer ends are clamp, at 4x 8%
each side does nothing; **27d-c2** Follow's Chase has no visible effect, the lead cancels
the lag, so it wants a meaning or a fold into Hold's; **27d-c3** the Lens section, Settings →
Camera: Lens, Focus, Aperture, Bloom, Chromatic Aberration, Refraction, off by default and
gated on Lens, each moving only 1 to 5 px at 1440 wide by the shader's arithmetic, so it
needs a Mac measurement before a fix; see 31f's Lens Type, which may already cover part
and handoff `camera-controls.md`);
~~27e Sound Drive's bass as the glass~~ (#307), then **27e-1** the kick's drop, **27e-2** the
film's measure.

Lane D: **5-downbeat** (S); **14t with 10.3-fast** (M: half tempo in the clock and in the
bar grid together); **14e** (M, output latency and one lead per source); **10.2-shelf**
(S) then **10.3-4otf, 10.3-sure, 10.3-half, 10.3-newsong, 10.3-fill** (S each);
**10.2-snare** then **10.2-build** (M); **10.3-rest** (M); from §30 (VS, 2026-10-11,
re-read 2026-10-24): the owner's 2026-10-24 ask for parts of the plate answering the
music, explored as four directions the same day and all four taken, in this order:
~~**25h** areas that listen for themselves~~ (shipped), ~~**24.3-place** the melody walks across the plate~~ (shipped), ~~**25i**
colour that answers the music~~ (shipped; ~~**25i-6** its three looks fixed after filming~~, shipped; ~~**25i-10** no dye on a reagent from the loop's hands~~, shipped), then **25j** a lamp under each area (D, M, with
14r read per area); then ~~**30a**'s rest, shaped sound cords~~ (shipped; `npm run soundcords`), ~~**14t-pc** Program Change (S)~~ (shipped; `npm run soundowed`), ~~**24.3** notes as voices
with 30's envelope (M)~~ (shipped; `npm run soundowed`), ~~**30b** LFOs and envelopes you set~~ (shipped; `npm run soundowed`, `30b-loop` open); from §31 (Continuum,
2026-10-11): **31c** a cord that reads where in its band, and a delay (S, with 30a).

Lane B: **10-go** Go on the music and a T-bar (M); **5-looklink** (S); **11-back** (S);
**16a-render, 16a-cast, 16a-remote, 16a-follow** (S each); **16b-logo** (S); **5-learncast**
(S); ~~**14a-timers**~~ (S, shipped, `npm run timers`); ~~**14c-readout**~~ (S, shipped, `npm run rungs`); **14k**'s remote lag and coalesced pointer
(M); **5-actions** (S); **11-pinch** (S).

Lane A: **14q** (S) then **R8** room lights as fixtures (M); **R4-card** the load-in card
(S); **14m-guest** (M), **14m-tunnel** (S, the Mac), ~~**14m-mark**~~ (S, shipped), ~~**14m-https**~~ (M, shipped); **31b** a warp grid for curved walls (M, §31).

Then: **6-recordset** (after 1.11), **8-pictures**, **5-shutter**, **5-channels**,
**5-follow-a** (M, an instrument followed in a mix; then 5-follow-b with §17),
**R5-kit** the show kit, **14t-decks**, **15h** the Comb, **9j**; ~~**13.5-link**~~ and its five follow-ups (shipped 2026-11-01; Link
2026-10-30, owed judging §95), ~~**13.5-osc**~~ (shipped 2026-11-01, owed judging §106), **13.4-ipad**, later **13.7-ipad**; **31e** halation in the Photograph
style (§31).

### Wave 6. The physics under the look (lane C, one solver change at a time)

- **6.1** ~~**18a-every** Thin Gap in every look~~ #248 (the owner's pick came before 2.1's
  reading; 2.1 still reads it), then ~~**15b**~~ (the Finger, shipped), **15g** (the moving
  wind as air on the film shipped, a jet along the surface with a kept direction and no
  bubbles from wind since 15g-11 and 15g-12; 15g-2, the jet's dimple, next),
  **15d-maze**, **18a-7**, **18a-10**, **RM-E**.
- **6.2** ~~**18b** the lamp through the dye~~ #256 (behind Lamp Ground); ~~**18b-1** which looks
  go on it~~ #262 (eleven, by `npm run lampjudge` and the owner; **18b-8** thins the dye of the dishes too deep for
  it), then ~~**18f** heat from the lamp~~ #352 (which unblocks 10.6
  and the slide plan's S2) and ~~**18j** milk~~ #353 (which replaces 4-milk), and **20a**.
- **6.3** ~~**18c-1**~~ a bottle's pour adds liquid (with 18d-2), then ~~**18c-2**~~ the colour's drops too
  (with 18c-3's splash crown, `npm run dropwindow`; ~~18c-9~~ a capillary entry and ~~18c-10~~ every bottle's drop and a held stream as volume; ~~18c-13~~ splash by liquid and conserved across satellites; ~~18c-13b~~ trickle dye/mass & scaled crater, ~~18c-5~~ tool pour rates, ~~18c-11~~ stream concentration × rate, ~~18a-19~~ edge pour measured, ~~18a-20~~ pour stream momentum shipped 2026-11-28; 18c-3b partly shipped, 18c-12 measured/check owed; 18c-6..8, 18c-14 open),
  ~~**18g-1**~~ colour leaves by flushing #362 (18g-2..4 open, 18g-5 check owed) and ~~**18k-spray**~~ (shipped 2026-11-28, `spraySplatter.ts`).
- **6.4** **18e** edges from refraction, partly shipped #355 (the front plate's edges from projector pupil aperture loss and shadowgraph Becke lines; #219's 20d; ~~18e-5~~ no line where two dyes meet, shipped #857, ~~18e-7~~ none up close either, the closeup's relief from the dye's path, shipped #881, ~~18e-9~~ clear film OPL height shipped, with **18e-6** what Boundary Contrast is for now, **18e-10**, **18e-11** and **18e-12**; ~~18e-13~~ no pale holes in a drop's dark rim band and no stair-edged cores, shipped, the owner's Splodascope screenshot of 2026-12-07, open **18e-13b**; ~~18e-13c~~ the oil's and gap's bend at their real slope, Glossiness on the dye's share alone, shipped with 19ak-42), then ~~**18e-2** a clear pour's edge~~ (shipped, `npm run derive` 5/5, `npm run nolight -- --owed=film` 15/15; story in `docs/plan-shipped.md` §18e; **18e-2b** moiré bend open; ~~38h-6's camera bubble film~~ shipped), **31a** the projector's
  focus across the two dishes (with **18e-1**, retiring Layer 1's painted boundary line) and **31d** colour at a defocused edge (§31), then **31f** Lens Type, real projector and camera lenses
  (31f-1 one lens model, then 31f-2 projector types, 31f-3 camera types, 31f-4 the picker on desks and phone, 31f-5 Pro's own lens types).
  ~~**31p-1** polarised light~~ (shipped; `npm run polar`), then **31p-2** colour that lingers after the stir, ~~**31p-3** stressed dishes~~ (shipped; `npm run polar`), **31p-3a** a dish that warms, **31p-3b** cellophane, 31p-4 to 31p-7 (§31).
- **6.5** **18d** each liquid's real properties (~~**18d-1**~~ viscosity a column, ~~**18d-2**~~ flushing, ~~**18d-11a**~~ its cost, ~~**18d-6**~~ dyes that mix with Hold Apart past real, then **18d-3** to **18d-11**), then **10.5-bodies** and **H8** more bottles.
- **6.6** ~~**18m**~~ a drop slumps under its own weight (then ~~**18m-1**~~ #371 inertial regime, ~~**18m-1a**~~ implicit step (then **18m-1b** its cost), ~~**18m-2**~~ capillary puddle height in oil shipped 2026-11-28, **18m-3** to **18m-4**, ~~**18m-5**~~ conservative grid filter, ~~**18m-5a**~~ slump check with grid filter on, ~~**18m-5b**~~ its cost, ~~**18m-5c**~~ the filter's edge reshaping), ~~**18h**~~ #357, ~~**18a-2**~~ #255 (then **0-fingering** and **22g**), **18a-3**, **18a-4**, **18a-6**,
  ~~**18a-8**~~ (the corner, the checkerboard and 18a-8b `dampGrid` off the thin gap shipped 2026-11-27, `npm run gridiso`, `npm run gridnull`, `npm run grating`; 18a-8c, the grid filter built with the old plate, shipped 2026-11-27), **18k-film**, ~~**18k-linear**~~ (shipped 2026-11-27 with ~~**16c-linear**~~, `npm run linearlight`; 38p-1, 38p-2 left), **18k-chem**.
- **6.7** §20 after its prerequisites: ~~**20b**~~ #259, **20c, 20e, 20f** (and 20b's own leftovers, 20b-1 to 20b-12, 20b-14 to 20b-16; ~~20b-13~~ the film's dye).
- **6.8** The ferrofluid: **9t** (**shipped**; then **9u**, **9k**, and 9t's own items), **9h**, **9o**, **9d**, ~~**9v**~~, ~~**9w**~~ #266, **9z**, **9aa** (with **9d**), **9m**,
  **9l**, **9p**, **9q**, **9r**. Spin: **22b** to **22m** (~~22h~~ #252, ~~22j~~ #261, ~~22k~~ #258). Painters: **21b**, **21d**. The
  wall's picture: **14i** (then **16c-clip**). Smaller: **0-gridband**, **0-seam**,
  **10-small**, **16c-stack**, ~~**RM-F**~~ then ~~**RM-D**~~ (shipped), **RM-desk**.
- **6.8b** The closeup's ferrofluid drop (§29, the owner, 2026-10-11): ~~**29a**~~ the drop
  as a lit bead, then ~~**29c**~~ #373 it follows the hand, ~~**29a-13**~~ the domes' gloss in
  the closeup, **29b** the dye on it, **29d** its wake, **29e** the look, **29f** its controls.
- **6.9** Several areas of interest (§25, lane G): ~~**25a**~~ areas of the dish, with Velvet
  Underground, Lumia and Cell Bloom, then **25b** the next looks in its order, **25e**,
  **25c**, **25f** (after 18f and 18d).
- **6.10** The realism audit's top picks (§38), each its own thread, in its order: ~~**38a** the lamp
  as a condenser~~ (shipped; 38a-2 the always-on cos⁴ waits on the Mac's eyes), ~~**38c**~~ soap conserved (and ~~**38c-3**~~ Soap Breakdown), ~~**38e**~~ oil's σ (~~38e-1~~ in N/m from each bottle; ~~38e-2~~ the cap on a wide body, six times looser, `npm run droplaw`; ~~38e-2b~~ balanced force, no cap on a wide body; ~~38e-2c~~ threads too, on a semi-implicit step; 38e-2d the rim's Φ and Film Hold on it, 38e-2e one law where a thread leaves a pool, 38e-3 lava wax σ), ~~**38b**~~ bubbles without clocks (with ~~38g~~ and ~~38n~~, #603; ~~38b-2~~ Bubble Melt), ~~**38h**~~
  nothing on the plate makes light (~~38h-2~~ the edges lit from beneath, ~~38h-7~~ the closeup's bubbles traced, shipped; ~~38h-4~~ the back plate's grain and ~~38h-3~~ one shadowgraph for the whole column, ~~38h-6's camera bubble film~~, ~~38h-15~~ bubbles and ~~38h-17~~ beads drawn at the screen's resolution shipped; 38h-5, the rest of 38h-6, 38h-8, 38h-9, 38h-11, 38h-12 and 38h-16b open, ~~38h-16~~ the projected plate's column inside a bubble's rim shipped; ~~38h-14~~ the projector's bubble film shipped), then **38d** (after 38k's fields add, #630, and its real onset, 38k-7, #662), **38f** (~~38f-1~~ the heat carried and ~~38f-2~~ the deep-quench oil shipped; ~~27f-9e~~ a standing lamp's cool top shipped; ~~27f-9m~~ a look's oil laid before its solver shipped; ~~38f-3~~ every look's lamp and cooling in watts and real seconds shipped; 38f-3b, 38f-3c open), **38g-2**, **38i**, **38j**; **38r** (the rest
  gap, shipped: one number, #613, then a real 2 mm, #655; **38r-5** the liquid's amount sets it, Liquid
  and Cover Weight, part 1 shipped, then ~~**38r-16**~~ the pinch and the air edge shipped: ~~G1~~
  (`npm run gap`) and ~~G2~~ (`npm run airedge` all lines binding and green, bars unchanged: the Laplace pressure's curvature from height columns ends the grid's square fingers (38r-16d, 38r-16e open), ghost-fluid faces at the PLIC distance, and the rim holds the liquid while air stands there; drop main-ledger branches of gap 15–16 is Claude's follow-up)) is read before 38d and 38i.
  A third pass (**38u**, 2026-11-13) ranked what is still drawn or pushed by sound: ~~38u-1~~ Edge
  Detail, ~~38u-2~~ the closeup's drawn lamp, ~~38u-3~~ the film's clock, ~~38u-4~~ Turbulence as a stirring stick's wake and ~~38u-5~~ the music's stir
  through a cord shipped, and ~~38u-7~~ the colour force's noise, ~~38u-12~~ Rain Drip
  on a level plate, ~~38u-14~~ the clear drop's lens, ~~38u-8~~ Granulation, ~~38u-11~~ Glass Smear at rest
  by default and ~~38u-17~~ Glass Direction shipped, and ~~38u-9~~'s Paint Cells, Cells, Satellite Droplets and glitter timer shipped, and ~~38u-10~~ the dye's index at its measured strength with
  ~~38u-20~~ (the path kept past half floats), ~~38u-6~~, ~~38u-13~~; next, each a thread,
  **38u-18** (saved looks), **38u-19** (each dye's own dn/dc).
  A fourth pass (**38v**, 2026-11-21, `38-realism-audit-2.md`) ranked what was left: first the
  two live bugs, **29a-10** and ~~9ac~~ (shipped 2026-12-05), then **15g-17**, **18c-14**, **18c-3b** and ~~38v-1~~.
  38v-1, the music's own hands (pulse, press, bloom, stream, swell), are cords on every look,
  shipped 2026-11-21; what it left outside a cord is **38x** (the kick's bubbles, the plate spin's
  Driven by, one press a plate, a hand that moves between areas, the droppers' pace, the phone).
  ~~**38w-1**~~ Classic Light Show as a real dish (oil cells in a coloured water on the lamp,
  2026-11-21, `npm run classicdish`; no motor and no music hands; full screen, no grain, about forty smaller cells after the owner's second look) shipped; ~~38w-8~~, ~~38w-9~~ (the lay at the solver's grid), ~~38w-13~~ (seed survives regrid and device loss, check owed), ~~38w-14~~ (each capture keeps its own seed) and ~~38w-15~~ (Crisp Edges: the rims one pixel) and ~~38w-16~~ (already shipped via `38w-8`/`38w-21`/`38w-23`: inner-90% CV `0.000000` at 768², check owed) shipped; 38w-2 to 38w-6, 38w-11, 38w-12 and 38w-18 open, ~~38w-7~~ (small cells as rounded squares: the capillary step's normals read isotropically, `npm run cellround`) shipped and 38w-7b (a sheared drop stretches a third past the law, `npm run droplaw` 3a) open, ~~38w-17~~ (flat dyed water in `src/lib/oilLay.ts`, `npm run classicdish`) and ~~38w-17b~~ (continuous `FILM_REACH` taper in `filmReach`/`mixFilm`, `src/gpu/wgsl/fluid/capillary.ts`) shipped, and 38w-19 (a held Press on a domed gap never rests, found by main's checks after it; Classic flat until then). ~~38w-20~~ to ~~38w-24~~ shipped 2026-11-22 (round four: the lay reaches the GPU, poured not packed, Edge Relief off so no dark lattice, the dish rocks harder); 38w-25 (the meniscus from the oil, after 18e-2) open and ~~38w-26~~ (`cpuN`/`gpuN`, `readField(which, 'gpu')`, `src/lib/checkHooks.ts`, `npm run framereads`) shipped; round five (2026-11-22) gave the oil its own gap viscosity (27f-7 part) and found 38w-27 (the oil edge smears under a hand) part shipped (superbee on the oil's carry, PR #946) and its threads pinching into beads part shipped 2026-11-27 (a thread narrower than the gap curved across it, `npm run beads`; Classic under a hand still to judge), ~~38w-28~~ (the water moves a tenth of the 1969 speed; whole clock glass press + real rock shipped 2026-11-28 via #1044/#1058, drift fixed via 38w-37 #1372, `npm run classichand` 7/7; remainder split to 38w-36) shipped, ~~38w-35~~ (the glass kick pumped the oil to the rim, Bass Drop's too) shipped, 38w-36 (the rest of the pace), ~~38w-37~~ (volume carry in `mixAdvectSub` & `driftShift` `mixVol` stops the middle-third drift: `65.9 → 65.0 %` over 20 s, settled) and 38w-38 open; ~~38w-29~~ (the oil's colour rides the oil's flux, thin gap with no air: `npm run oilride`) shipped, ~~38w-32~~ (with air and on the old plate, `npm run oilride -- --plate=air`, `--plate=old`) shipped, ~~38w-33~~ (the split carried in one pass, `npm run splitcarry`) shipped, 38w-34 (the species on it) open; ~~38w-30~~ (the look renamed Lava Pop) shipped. ~~38w-31~~ (every oil its own thickness: Lava Lamp's paraffin cycles again) shipped.
- **6.11** What Liquid Light Lab's tutorials and gear showed (§42, asked 2026-11-07), each its own
  thread: **42m** the tutorials watched on the owner's Mac first, then **42a** the glass pair
  (Fast and Slow glass from real radii; after #655), **42e** the classic mixture's numbers (with
  18d-3), **42b** the top glass by hand, **42f** the RGB turntable's patterns, **42d** the open
  dish, **42g** moiré, **42c** the triple plate, **42h** diffraction; **42i** the owner's call.
- **6.12** The closeup as a macro photographer films liquid (§47, asked 2026-11-11), each its own
  thread: ~~**47a-1**~~ (dropped for 47a), ~~**47b**~~ dark-field
  and Rheinberg lighting (on the projected plate, shipped 2026-11-28, `npm run darkfield`; ~~47b-6~~ Foam Light and ~~47b-7~~ the Meniscus's glassy borders shipped 2026-11-28, `npm run foamlight`; ~~47b-11~~ the back foam a layer down shipped 2026-11-28, `npm run backfoam`; ~~47b-8~~ satellite bubbles shipped 2026-11-28, `npm run satellites`; ~~47b-12~~ Foam Optics, the foam lit from its own surface, shipped 2026-11-29, `npm run foamoptics`; ~~47b-16~~ thin lines, one macro lens for both layers, shipped 2026-11-29; ~~47b-18~~ azure walls, the ring's outer gel blue, shipped 2026-11-29; 47b-4, 47b-5, 47b-7b, 47b-8b..d, 47b-9, 47b-10, 47b-11b to 47b-11e, 47b-13 to 47b-15, 47b-17 open), **47j** caustics (most of the picture in the films watched over
  time), **47c** blacklight (fluorescent dyes under a UV lamp), **47d** depth of
  field from the gap's depth (built under 38q), ~~**47a**~~ the fine window (shipped, PR 835; 47a-2 to 47a-6 open, 47a-7 closed by PRs 842 and 807), **47e** sparkle (~~its glitter~~, ~~**47d-1**~~ the lens's discs and stars and ~~**47b-1**~~ a side lamp shipped 2026-11-13), **47f** the
  stir bar, ~~**47k**~~ threads that bead (the beading shipped 2026-11-28, `npm run pinch`; 47k-2 tendrils, 47k-3 ink open); **47g**, **47h**, **47i** when wanted; ~~**47n-1**~~ the tank seen through its side (shipped, this PR), then **47n-2** to **47n-6**; **47m** the owner's reference kit; ~~**47w-1**~~ (shipped) and
  ~~**47v**~~ (shipped): any link watched with a design, physics and techniques read;
  ~~**47w-2**~~ dissolves, ~~**47v-2**~~ a reference library and ~~**47v-3**~~ real-footage bars
  (shipped, this PR), then **47v-4** a third real show filmed square-on (Liquid Light Lab's films tried, kept as a reference only), ~~**47v-5**~~
  carried on real footage with the grain taken out and ~~**47v-6**~~ a too-small crop says so (shipped, this PR), then **47v-8** what still keeps carried low, **47v-7** watching in the page where a file can't be fetched, **47w-3** *Streams II* again; **47x** the watch tool in words, and what changed between two films (~~47x-1~~ to ~~47x-5~~, ~~47x-7~~ and ~~47x-8~~, the overall read, ~~47x-10~~, ~~47x-12~~ to ~~47x-14~~ — footage honesty, report card, and gap-to-settings — shipped, then ~~47x-6~~ and ~~47x-11~~ (shipped, 47p-2), 47x-6b, 47x-9, ~~47x-15~~ (shipped, the owner's ratings in), 47x-17 and 47x-18); **47p** the watch tool packaged for anyone (~~47p-1~~ unhooked from this repository, ~~47p-2~~ the self-test green on a stock ffmpeg and ~~47p-3~~ general mode by default and ~~47p-5b~~ the public judging skill and ~~47p-4~~ the HTML report and best moment and ~~47p-5~~ the shot list, batch runs, rating page, refit and notes' themes and ~~47p-6~~ the release build, shipped; 47p-6b publishing, 47p-6c community lists, 47p-6d, 47p-6e, 47p-3b, 47p-3c, 47p-4b, 47p-5c to 47p-5j with ~~47p-5f~~ shipped), **47q** the structure and light read (~~47q-1~~ cells, edges, light, specks, focus and motion layers and the illustrated index, shipped; ~~47q-10~~ a long clip's stills read, shipped, this PR; 47q-2 to 47q-9 open); **47y** what Poster 1969 against a real
  projection found; **47z** a crowd of drops in vivid colour (~~47z-1~~ the drop takes the water out of the
  light, shipped; 47z-1a to 47z-1f found doing it (~~47z-1f~~ the whole display crashing SwiftShader, fixed); 47z-2 sizes from a stir (measured: the cap was the first fault, fixed as 38e-2; ~~47z-2b~~ the check's shear, a body force now; ~~47z-2d~~ the steady pull exact, on a semi-implicit step; 47z-2c open), ~~47z-3~~ films that drain, then join, **shipped 2026-12-14** (`npm run filmwait` 6/6, the wait 4.40 for twice the radius), 47z-4 each drop a lens, ~~47z-5~~ a packed foam at 120°, shipped as Foam Cells; then 47z-6
  a crowd that packs itself, 47z-7 films that pop by draining, 47z-8 smaller cells).
- **6.13** Projectors that blend on the wall, and focus that moves (§51, asked 2026-11-27 after
  Liquid Light Lab's films), each its own thread: **51a** a bank of projectors (lamps, shutters, an
  A/B crossfade in linear light; on today's two plates shipped 2026-11-27, four with 16d is 51a-3), **51b** each projector's own focus (builds **31a**; shipped 2026-11-27, the rack to the shadowgraph is 51b-2), **51c** focus
  dissolve (shipped 2026-11-27, with a melt boxed at a smaller picture; the A/B deck dissolve, Decks, 51c-2, shipped 2026-11-28), **51d** hands, cards and irises, **51e** aim and throw, **51f** one wheel across
  projectors, **51g** a dark plate and a light plate, **51h** a Projectors layout for the APC40.

### Wave 7. Reach

- **7.1** The stores (§12), after the owner's accounts (2.x): **12.3**, **12.5**, ~~**12.6**~~ (the listings, Play's pictures and the apps' privacy lines, 2026-11-01; **12.6-shots** waits on step 7), then
  **12.7**, **12.8**; **12.4a**; later **12.9**. When the owner says go: **12-ship**, **12-play-org**; later **12-link**; **12-mas** not for now. The phone apps as the controller (asked 2026-11-08): ~~**12-ctl-1**~~ (the songs on the phone, shipped 2026-11-11), ~~**12-ctl-3**~~ (the Android app, shipped 2026-11-11), ~~**12-ctl-2**~~ (Scan, shipped 2026-11-12); **12-ctl-find** (12-tv-2's advert is in); the TV app on Play: **12-tv-2b**'s Play Console steps (done 2026-11-13, on Internal testing), **12-tv-2f** (the logo and the YouTube films as the sample, built 2026-11-14), then **12-tv-2c**, **12-tv-2e**; the LG and Samsung TV stores (asked 2026-11-27, plan only): **12-tv-web-0** first, then **12-tv-web**, **12-tv-lg**, **12-tv-samsung**; **12-ctl-ship** Claude's.
- **7.2** VJ software (§13): ~~**13.4**~~ the OSC write-up (shipped 2026-10-31, with ~~**13-icon**~~ and ~~**13-version**~~), **13-win-app** then
  **13-win-sign** (after 13-win-smoke, which runs beside Wave 2), ~~**13.5**~~ OSC out (shipped 2026-11-01; Link 2026-10-30),
  **13-port**, **13-intel**, **13-exit**, ~~**13-update-signed**~~ (shipped, 1.3.692), then **13.2**
  Syphon (13.2-1: re-roaded onto NDI's frame copy, #723's add-on carried), ~~**13.3** NDI~~ (shipped 2026-11-29) and Spout, **13.6** video in, **13.7** the DAW bridge plugin (~~13.7-check~~ the contract and
  its check shipped 2026-11-07; ~~13.7a~~ the app's half (shipped #694), ~~13.7b~~ the plugin (shipped 2026-11-07), 13.7c signing; its
  MIDI route written up with 13.4); **13.8** the native renderer, asked 2026-11-28 (WGSL stays the engine, Metal finishes the frame): ~~**13.8a**~~ the wall drawn by Metal with MetalFX shipped as a library and a checked road (`npm run desktop`), without a switch: the projector's page cannot take the road in Electron as it is opened today, and the owner chose the native Mac app as the way round (~~**13.8f**~~, shipped as 13-native-1b below), then 13.8b to 13.8g (`docs/plan/13-vj-software.md`); ~~**13.8i**~~ the Metal wall line steady on GitHub's Mac (shipped: that Mac has no screen to refresh, so the check gives it one), **13.8i-2** a wall whose screen stops refreshing says nothing. **13-native**, the
  native Mac app in place of Electron (asked 2026-11-28, top priority): ~~**13-native-1**~~ the show lit in a Swift
  app (shipped), ~~**13-native-1b**~~ the projector drawn by Metal, a choice in the View menu, with ~~**13-native-2e**~~ its window on the projector list (shipped; 13-native-1c, -1d, -1e found; ~~**13-native-1f**~~ its wall empty on a half-float canvas, shipped), ~~**13-native-2a**~~ the Show menu and the licence door and ~~**13-native-3**~~ CoreAudio and CoreMIDI
  (shipped together), ~~**13-native-2b**~~ displays followed, the projector placed and parked, files saved and a covered plate kept drawing (shipped; 13-native-2c the minimised show's wall, 13-native-2d a real second display), then
  ~~**13-native-4**~~ Sparkle and the release (shipped 2026-12-11; 13-native-4e the first release and an update round trip, -4b the assistant's door, -4c signed deltas, -4d the packed app's page lines, -4f a download's percent), ~~**13-native-5**~~ record and stream (shipped: the stream measured on the Air, the take's length 2026-12-05; 13-native-5a the Electron app's keys at the hand-over, 13-native-5c a take's Cues), gate A (the hand-over), then with the
  Metal work **13-native-6** the plate on a Metal surface, **13-native-7** display-clock pacing and HDR, **13-native-8**
  Syphon and NDI from the surface; **13-popup** the Electron dialog the owner saw. ~~**13-native-touch**~~ the touch-screen Mac's fingers on the plate (asked by the owner 2026-12-08; shipped: no web engine on a touch Mac hands a page touch events, Chrome, Safari, WKWebView and so Electron included, measured on the owner's Mac, so only the native app can; it catches the screen's direct touches on the plates the page names, up to six measured, 6 ms from glass to app, and the page plays them as the phone's fingers; chords: 1 the selected tool, 2 Finger, 3 Blow, 4 Press, 5 grab the dish, turned by the hand's twist and tipped by its slide, `npm run nativefingers`, `npm run macshell`'s fingers lines); open: **13-native-touch-b** tune the 70 ms chord count on the owner's hand (a one-finger pour starts that late), **13-native-touch-c** the owner's further ideas (a finger held still warms the liquid, a flick throws it, a flat palm), ~~**13-native-touch-d**~~ the same chords on the phone and iPad (asked by the owner 2026-12-08; shipped: their own touch events on a plate are stopped at the window's capture phase and counted by the Mac's code, so every glass has one count, one set of chords and one replay; Play reads two, three and four as Finger, Blow and Press, a pair that opens or closes still squeezes the glass and the hint says the counts; on the closeup a pair is the camera, three and four still blow and press; a finger joining a held one is a hand of the selected tool, so two magnets are a held one joined; `npm run nativefingers`' phone lines, `npm run phone`), **13-native-touch-l** a phone's first touch now waits the 70 ms count too (every glass's, -b): measure it on the owner's phone and iPad against a tap's own latency, **13-native-touch-m** iPad's four- and five-finger system gestures take the hand unless Settings → Multitasking & Gestures turns them off (the guide says so; the iPad app's first run should, -f's twin), **13-native-touch-e** a `pointerType: 'touch'` path the day a Mac browser hands pages touch, **13-native-touch-f** the touch screen's own 3- and 4-finger system gestures take the hand unless turned off in System Settings > Touch: say so in the app's first run, or ask macOS for the hand (`NSIsTouchNative` is set; whether it keeps the system's gestures off the plate is unmeasured), **13-native-touch-g** the phone tilt path (`externalTiltRef`) is not turned into the dish (18a-13e) while the grab's is: one rule for both; **13-native-touch-h** measure on the Mac whether WebKit's mousedown for a finger the app took can reach the page before the app's own start (the page hushes the mouse only from that start, so it would paint a stroke of the selected tool for the count's 70 ms); **13-native-touch-i** a lent Finger, Blow or Press plays at the selected tool's Amount, not its own (a choice for now: the one Amount dial the performer sees); **13-native-touch-j** *(after launch: lower priority, the owner 2026-12-08)* a pen display's pen (asked by the owner 2026-12-08 about Wacom's Cintiq Pro): pressure and tilt reach any page as `pointerType: 'pen'` pointer events, website and Electron included, so pressure can set how hard a tool pours or presses and tilt lean its stream, the graded force a finger lacks; **13-native-touch-k** *(after launch: lower priority, the owner 2026-12-08)* external touch screens: macOS 27 passes direct touch from some external displays and from an iPad in Sidecar; try Sidecar on the owner's iPad first (no new code if its touches are `.direct`), and a Cintiq's fingers only once Wacom's driver supports macOS 27; **55-46** the desks' touch targets on the 14-inch touch Mac: every control measured at the owner's window size against a fingertip (about 44 points), the small ones enlarged (asked 2026-12-08, next).
- **7.3** Many plates (§16): **16d** (after 2.3), **16e**, then **R2**, **R5**, **R4**.
- **7.4** **§17** hear the set ahead (after 1.7): **17a–17f** shipped (2026-11-14; `npm run hearahead`, no `--owed`; `17e`'s Web Audio player waits with **17g**), then **17g** (its desk and phone check first), **17h**. **R6** watching a real rig. **H4**, **H5**.
- **7.5** Accounts first (the owner, 2026-10-11, ahead of Wave 1): **23.9** and **23.13**
  *(owner)*, **23.10**, then **23.14** (after #380), **23.12**, **23.11**, **23.15**.
  Selling it (§23), after Wave 1, a judging pass, **13.1-sign** and a free beta:
  **23.1** *(owner)*, **23.2**, **23.3** (after 14o), **23.4**, **23.5**, **23.6**, **23.8**, then
  **23.7**.
  Art packs (§45): ~~**45a**~~ the moiré pack's sheets (2026-11-07), ~~**45a-11**~~ Moiré Waves (2026-11-08), ~~**45a-2**~~ selling it to Home
  (2026-11-07), ~~**45a-13**~~ random looks weigh the pack as one choice, ~~**45a-14**~~ Randomise lays sheets now and then (2026-11-11), then **45a-3** a hand on the sheet, **45a-10** Song Groove's missing fringes.
  The slide plan: **RM-S4**, then **RM-S135** after 6.2's heat.
- **7.6** Modular rigs (§24): **24.1a** (after 1.5 and 1.6), ~~**24.3**~~ (shipped; `npm run soundowed`), then **24.1b** (after
  13.1-sign), then **24.4**.
- **7.7** Marketing (§37), tied to the store going live: before any link is posted, the share
  card (~~34a-5~~: its price fixed with ~~**34a-7b**~~, the selling pages true to what ships and `/pro`
  buyable, shipped 2026-11-29, `npm run presskit` holding every page's price and Buy link to the
  landing page's; the store's Home and upgrade prices set to $29 and $170 the same day) and ~~the hero (34a-2)~~ (shipped 2026-11-21); then **37a** *(owner)*, **37b**, **37c**, ~~**37k**~~ (`/press`, 2026-11-01), the
  launch **37f** (**37g**, **37h**, **37i**), **37l** from the first post, **37n**; **37m** and
  **37o** are the owner's calls; **37j** the cadence after. The week that runs itself,
  **37p** to **37s** (37s's API audit filed early: it takes weeks), then the album show:
  **37x-1** and **37x-2** (the music) from now, the builds **37x-4** (go live from the
  Mac app; OBS until then) and **37x-3** (the album sheet; its checks shipped 2026-11-08,
  `npm run album` and `albumplate`; Antigravity builds; 37x-4d-4's chip is superseded by 49c-3, whose folded desk keeps the Live Show panel), each its own thread, then
  **37x-7**'s routine. **37x-10**, the song's title painted as ink and swept away
  (shipped 2026-11-08 with 37x-10d, `npm run inktitle`), and **37x-10g** (thick ink on a
  clear pad, washed off by a rinse, so a busy look cannot smear a title before it is read)
  with **37x-10e** shipped 2026-11-09 (`npm run inktitle -- --thin`), superseded 2026-11-10
  by **37x-10j** (the title as a 1980s music channel's corner caption, on screen and in the
  stream, `npm run caption`); then **37x-10b**;
  **37x-10c** (words poured from the phone, the show server and the assistant) shipped
  2026-11-08 and pours through 37x-10's ink. **37x-10m** shelved the poured-ink titles
  2026-11-12: every title, the phone's box and `pour_text` included, is the corner
  caption; **37x-10n** (take the dormant ink settings out) open. **37x-11**, the logo melted at the start
  of a film or a stream, shipped 2026-11-10 (`npm run logomelt`); 37x-11a to 11d open. **37x-12**, the
  Logo Reveal (a client's logo poured as ink, held in beats, torn on a kick by rods drawn through
  it), shipped 2026-12-09 (`npm run logoreveal`); 37x-12a to 12c open.

### One home for work written twice

Each of these was written in more than one place; the first location is the one to read
and to mark shipped, and the others now point to it.

| Work | Home | Also written in |
|---|---|---|
| Real viscous fingering | 18a (18a-2) | §0, 10.4, 15d, roadmap Stage 1 G, #228 |
| A tool's push lasts one step | 18a (18a-3) | 15b, roadmap §H |
| Milk's opacity | 18j | §4 |
| Heat and a plate that lives on its own | 18f | 10.6, roadmap S2 |
| More liquids as bodies | 18d | 10.5, roadmap §I |
| Standing domes | 9t | 9u, 15d, 18k |
| The lamp through the dye, edges by refraction | 18b, 18e | #219's 20a, 20d |
| Linear light | 18k-linear | 16c, §14's opening, rig R3 |
| A Mixer row per plate | 16e | 11 step 6, rig R7 |
| Layers at their own speeds | 16d | 10.7, roadmap Stage 4 |
| Sound learn's bar on the one | §5 | 10.3 |
| A beat track on the shelf | 10.2 | 10.3 |
| Half tempo | 14t (the clock), 10.3 (the bar grid) | done together, 5 |
| MIDI clock phase | 14e (Start, dropout), 14t (Continue, SPP) | done together |
| Precache, fonts, offline | 14h | §13, 19d |
| Source maps, `CRASH_GPU` | 19d, 19c | `docs/crash-plan.md` |
| The song-ID Worker (retired 2026-11-27, `archive/song-id/`) | 14o | `docs/crash-plan.md` |
| The show kit | rig R5 (R5-kit) | §13 |
| Draw cap, pack and read back after a step | 14j | 14b, H2c-9 |
| Probe pixels and timestamp labels | 14r, H2c-labels | |
| Mixed versions at the projector | 14p | 14k |
| The checks red on trees they do not measure | Wave 0's list | §0, §11, 19h |
| Press dye on the GPU | 18a-3 | 15d |
| An input per channel | 24.1 | 5-channels |
| The camera's lens and depth of field | 38q | 47d, 52-9 |
| Heated cells (Bénard-Marangoni) | 18f-2 | 48h |
| Real dye spectra | 18l-1 | 52-7's spectra (its Airy film and Lamp Ground parts stay in 52-7) |
| The plate on its own thread | 50d | 52-12 |
| MetalFX fed the solver's motion | 13.8b | 52-13b's step |
| Precache and offline; Record to disk | 14h, 13-recmem | §13's "Found along the way" |
| A knocked cable; the second song | 14g, 14s | 24.2 |
| The governor's cost model | 14aa-4 | H3a (`docs/roadmap.md`) |

## Running order

The batches, and where each stands. This table is the ledger. Since 2026-12-17 (50s) a PR
no longer rewrites its row: what shipped after that date is in `docs/plan/log/`, and the rows
below say where each batch stood then. The order to work in is the order of work above.

Where each batch stands, as of 2026-09-27:

| | Batch | State |
|---|---|---|
| 0 | The dye a tool makes | **Shipped** (#152); the fingering push that grew a grating of stripes, dots and labyrinths in every pool, and drained the plate, **taken out** (`npm run grating` §5), not yet seen on the Mac; the Finger's own "adds none" reds traced to the ambient seeder being left on in that one section (2026-10-22: off, the plate's idle drift falls from +35 to 1 and the hand adds nothing on pools of 357 and 611); its slack and quiet bars **set from the shards' noise** (#449: 48 trials on pools of 39 to 357, at most 0.17% outside the bracket; both bars now 2% of the pool and 1, the slack was 15% and 5), thin pools included; it was also the phone's two-finger Drop reds, one finger's pool at a third of the other's (#240, `npm run grating` §6 replays them); real viscous fingering to replace it, open |
| 1 | Sharp liquid, and pigment in it | **Shipped**; sharpening retired, granulation stands; 1l the thin carry's MC limiter and 1n Galaxy's particles and no edge relief and 1p the sealed meter's bar shipped, 1m and 1o open |
| 2 | Lacing | **Shipped**; its 4–8 px gate moved to batch 3 |
| 3 | Drops, not rings | **Shipped** (#163): drops and bubbles as air pockets, shaded as a projector throws them |
| 4 | Liquids that behave differently | **Shipped**; milk's opacity shipped (#353, 18j) |
| 5 | Playing it | Sound learn **shipped** (#155, on #154's bands); shutter and look link **not started** |
| 6 | Render a song | **Shipped** (#153 seed, #154 offline bands, #156 render); the 3-minute 1080p gate is unmeasured |
| 7 | The room in the plate | **Shipped** |
| 8 | The desk | **Shipped**; 8d-3, one kind of control per panel, **shipped** (`npm run panelkinds`) |
| 9 | Ferrofluid after the references | Sharp edge and two looks **shipped** (#161); maze detail **shipped** (#167); dye carried **shipped** (#168); the magnet's spikes, 9e, **shipped** (#183, with the phone's fingers as magnets), not judged, taken as shipped 2026-11-29 (54h-2); fingers past the spikes, 9i, **shipped** (#200, `npm run fingers`), not judged, taken as shipped 2026-11-29 (54h-2); Blow and Finger move it, 9n, **shipped** (#206, `npm run ferrohands`), not judged, taken as shipped 2026-11-29 (54h-2); picking the Magnet no longer gathers a black pool in the middle, 9s, **shipped** (`npm run magnet`), and a hold with the show frozen or draining gives the look its magnet, **shipped** (2026-10-05, `npm run magnet`'s check 9 on the Mac), and pours nothing, with Magnet Size, 9x, **shipped** (touch/0-step hand sync hardened 2026-12-05); brings no ferrofluid at all, only moving what is poured, 9y, **shipped**; the pool it sets down is 9u, open; colour between the domes, 9f, **shipped** (`npm run domes`: the dye kept), not judged, taken as shipped 2026-11-29 (54h-2); the ferrofluid standing up in domes as a layer that keeps its volume, 9t, **shipped** (`npm run standing`: the gaps open), not judged, taken as shipped 2026-11-29 (54h-2); the magnet as a real magnet, with Magnet Size its radius and the saturation a field, 9v, **shipped** (`npm run disc`), not judged, taken as shipped 2026-11-29 (54h-2; judging §37); carrying the ferrofluid, the mix and the reactions across a new solver, 9w, **shipped** (`npm run regrid`, and `npm run magnet`'s check 8 on the Mac); EFH1 tilt/standing-plate buoyancy, 9ac, **shipped** 2026-12-05 (`check owed`); normal-field onset with Cowley–Rosensweig stiffening past the rim, 9ad, **shipped** 2026-12-05 (`check owed`); 9t-11 (upper-wall disjoining & multi-magnet |ΣB_z| patch dispatch) and 9t-3 (`0.8×` remnant cleared, `0.95×` slowed) partly shipped 2026-12-05 (`check owed`); the dye at its own grid across one, 9z, open; **9j and 9af shipped** (spikes jump on a kick and the magnet walks only through cords); 9g, 9h, 9k–9m, 9o–9r and 9aa (the maze too coarse, and its haze; measured) open |
| 10 | Playing like a show | Step 0, film every look, **shipped** (#162); its first full baseline not yet run; step 1, rest, big events and darkness, **shipped** on the sequencer (#170), not yet filmed; step 2, the song's shape, **heard** live (builds, drops, breakdowns; `npm run shape`) and **followed** by Pacing (#182, Follow the Song; `npm run pacing`), not yet filmed; step 3, accents, the one **shipped** (#184, Accent the One; `npm run downbeat`), not yet seen on the Mac, every other bar, fills only, a hand's variation and a press pulled onto the beat not started; step 4, press round and lift into fingers, **shipped** (#185, `npm run lift`), not yet seen on the Mac, and Beat Squeeze, found never to have pressed the plate, **pressing** on every kick and let go after each (`npm run lift`, `npm run squeeze` on the Mac), not yet seen on the Mac; step 5, oil and water as bodies, **shipped** (#179, Oil Bodies, on in Oil & Water), not judged, taken as shipped 2026-11-29 (54h-2); steps 6 and 7 not started |
| 11 | The mixer | Step 1, the sources there are in one stack with a grade each, **shipped** (#176); step 2, the gel wheel and the lumia as rows, **shipped** (#189); step 3, a blend per row, **shipped** (#193); step 4, a take button and fade time per row, **shipped** (#195); step 5, the desk's Mixer over the rides and not the plate, **shipped** (#196); none yet judged on the Mac; step 6 waits on rig-plan R1 (§16e) |
| 12 | The App Store and Google Play (at the end of this plan) | An iPhone shell (Capacitor) and an Android one (Capacitor since 12-ctl-3, the TWA dropped) planned; step 1, the site on a phone, **passed** on the iPhone (Safari, 2026-09-27), Android not yet run; step 4, the iPhone shell, **built** with the laptop-remote mode (4a), compiled in CI, not yet on a phone; **decided 2026-10-30**: iPhone/iPad and Play later, both free with nothing to buy, the Mac App Store not for now (12-mas), nothing built until the owner says go (12-ship); **asked 2026-11-08**: a TV app for Home and Pro (12-tv), four routes written, the owner chose the receiver app that plays the Mac app's stream, on Google TV and Apple TV (12-tv-apple); **12-tv-1 shipped**: the show's plate to a TV on the network as WebRTC video, the `/tv` page (`npm run tv`); **12-tv-2 shipped**: the Android TV app (`androidtv/`), the show server's Bonjour advert and pairing by four digits (`npm run tvpair`); **12-tv-remote shipped**: the TV's remote picks the look the Mac plays (`npm run tvremote`); **12-tv-loops built** (asked 2026-11-14): six calm half-hour silent loops for a TV with no Mac, the app's own renders with Evolve on (`npm run tvloops`), on the pre-release `tv-loops-1`; **12-tv-loops-2 built**: both TV apps play them with no Mac and no sign-in, Watch a calm loop, one round and round on its own seam, Left and Right for another (`npm run presskit` holds the apps' lists to `tvLoops.ts`); **12-tv-2b built**: the signed Play bundle from CI, the upload-key script, the TV listing, banners and screenshots, and a sample film for a TV with no Mac, on Play's Internal testing since 2026-11-13 and 1.0.8 sent to Production review 2026-11-14; **12-tv-2f shipped**: the samples are the channel's six 1920s films, whole, and the logo is on the TV's loading screen (`npm run tvfilms`); **12-tv-2h shipped**: the same films through YouTube's player first, the site's as the fallback, the launch splash, and a QR code for chromaglass.art's free visuals on the start screen (`npm run tvyoutube`); **12-promo-1 built**: "Try more free visuals at chromaglass.art" in every app, a QR corner on the Apple TV and a tappable link in the phone apps, never a call to buy (`npm run applink`); **asked 2026-11-27**: the LG and Samsung TV stores, **planned only** (12-tv-lg, 12-tv-samsung, 12-tv-web, research in `docs/plan/12-app-stores.md`); **asked 2026-11-29**: more screens for later, a Roku channel over HLS, Fire TV from the Android TV app, casting with no app, Vision Pro and Quest, **planned only** (12-tv-later), NDI out shipped under §13 (13.3); the TV's code sign-in **shipped** (12-tv-signin), the Apple TV app's transport settled as LiveKit's tvOS WebRTC build, its Swift core **built** and checked against the Worker (`npm run tvswift`), its receiver and video link **built** and checked over real WebRTC on a Mac (`npm run tvvideo`), the app **built** in Xcode and run in the tvOS simulator (the code sign-in and the live plate, filmed 2026-11-13), **on TestFlight** since 12-tv-apple-7 (bundle `app.chromaglass.tv`, layered icon and top shelf, build 1.0 (2)), not judged on a real Apple TV (judging skipped 2026-11-29, 54h-2) and not yet submitted for review; **asked 2026-11-08**: the phone apps as the show's controller (12-ctl), the Android app as Capacitor rather than a TWA so it can reach the Mac, its check `controller` written first, built by Claude (Antigravity out of credits); **12-ctl-1 shipped**: the songs on the phone, a Songs screen with the set list and the song shows; **12-ctl-3 shipped**: the Android app, a Capacitor project with its debug APK built in CI (`android.yml`), Open in Chrome where the WebView has no WebGPU; **12-ctl-2 shipped**: Scan the laptop's QR code on the Laptop remote form, in both apps; next 12-ctl-weight, then 12-ctl-ship; **12-tv-loops-5g shipped** (asked 2026-12-14, "lets get all of these fixed ASAP"): with nothing heard Evolve minds the dish as an artist does, Keep Full's dropper as it thins (fresh wax on a wax lamp) and one move about every half minute, a feed of fresh colour blotted into a full dish, a drop of activator on a reaction, a heat gun under a standing plate's floor, a slow tip of a flat one (`src/lib/restingDish.ts`, `src/engine/frame/stepRest.ts`, `npm run restingdish`); found on the way, from the MacBook Pro's half-hour renders: all three run-down loops lose their colour rather than mixing to mud (Jellyfish grey 91 → 51 and saturation 80 → 18 by minute 18, Chemical Clock's pools gone in 2 to 3 minutes, Lava's wax crimson to near-black to nearly nothing), so **12-tv-loops-5g renders** (the owner's MacBook Pro, 20 min at 768, `npm run restingdish -- --film --warm=30`, least minute against the first, light/colour/motion): Jellyfish Bloom 0.66/0.25/0.50 FAIL → 1.06/0.62/0.51 ok (fresh pink and teal drops re-split the wash at 12-18 min); Lava Lamp 1.01/1.00/0.81 → 1.01/1.00/0.79 (both pass, but only the stills show it: big dark-red wax all 20 min where main's shrank to a few near-black blobs); Chemical Clock 0.89/0.75/0.24 → 0.66/0.74/0.25, worse: the dropper's drops sat at full strength in the still gel and read black through the lamp, grey 57-63 → 35-38 late. Fixed by the reaction's-dish rule (stepRest.ts: a dish whose every place is a reagent's gets no dropper, feed or minding; `npm run restingdish` and `npm run keepfull` read it). **12-tv-loops-5n built**: the stills showed why Chemical Clock goes to its blue maze: the dish's turn (Rotation 0.22) stirs the seed's six pools into one purple wash by minute 4 to 6, and then only the reaction's blue waves read; so a reaction's dish is fed again, as a move, with one pool of the stock it was laid from, the seed's own soaked-in Gaussian at the seed's own peak (1.55) on the seed's ring, in one of the look's colours, never the dropper's concentrate (`src/lib/gelPool.ts`, which the seed now lays with too; `npm run restingdish` holds its strength, sum and ring, and a dropper-strength control fails); its MacBook Pro 20-minute film (pinned at 768, 2026-12-15) brought fresh coral, green and teal swirls back all 20 minutes but showed a new fault, so **12-tv-loops-5n-c built**: each pool landed in one step on the wash, and about once a minute a soft 16-36 % of the frame went near black in a single frame (20 jumps), 15-20 % of the frame near black in most minutes, least minute light 0.75 / colour 0.77 / motion 0.39 (FAIL); now the pool soaks in as a gel takes up stock, each cell toward the stock's own Gaussian at dc/dt = (c_stock − c)/τ (τ 4 s, 12 s, a share each quarter second against the plate's readback, never past the stock), where the ring's gel is thinnest (`gelPlace`); `npm run restingdish` holds the soak (63 % at τ, 95 % at 12 s, none onto a stocked gel, peak never passed even with a readback four shares late, no quarter second over a twelfth of the peak) and the old instant pool fails it; its film (and the untended dish's, all three at 768 on the MacBook Pro, 2026-12-15) showed no flashes (0 against 20, as untended) but the dimmest picture: light over minutes 7 to 20 averaged 41 against the untended 55 and the first fix's 44, 12 % of the frame near black (untended 0 %), least minute light 0.78, colour 0.76, motion 0.31 (untended 0.93 / 0.78 / 0.25, also failing on motion), so **12-tv-loops-5n-d built**: the gel kept more indicator than it was made with, so stock goes in only while the dish holds under 0.85 of what its seed laid and a soak stops at as much (`gelFeeds`, `gelSoaks`); its film (cef74ae, the one change from 5n-c's) was no better: no flashes, but mean light 44 over minutes 7-20 against the untended 55, near black 11 % against 0 %, least colour 0.67, the least of the four, and each fresh pool still went near black as it soaked into the wash; so **the gel feed was taken back** (5n-f: a reaction's dish is again neither fed nor minded, as untended, the best-lit of the four films; lib/gelPool.ts keeps the shape, the soak and the room under `npm run restingdish`; page of the four films https://claude.ai/artifact/JqMr8qwboEbuH6L1hk8Lwz). **12-tv-loops-5n-e found** (the lab, 2026-12-15, `npm run gelpool`): neither the pool's strength nor its colour over the wash, first, but the look's Exposure (0.58): under Beer and Lambert alone a pool at 0.4 in each of the look's dyes and a yellow keeps on the wash its clear-dish optical depth in a band (0.72 to 0.83 through the lab's plate, the same for every dye), while under the Exposure the film gain sits at its ceiling (3.2 / 0.35 = 9.1) on a flat wash, so the wash shows brighter than the dye allows and every unit a fresh pool adds reads as about nine: against Beer and Lambert on the same plate the red reads 21 times deeper on the wash, the blue 10, a yellow 9 (teal, magenta, jade 1.1 to 1.4; laid whole 1.0 to 14.6), which is the near-black pools and, laid whole before the gain slews down (0.4 s), the one-frame flashes; the histogram's walk moved from the frame to `src/sim/filmExposure.ts` so the lab reads the app's level; lines 2 and 3 owed (exposure) until 5n-g. **12-tv-loops-5n-g shipped** (2026-12-15): on the lamp ground the Exposure is now the iris, a gain on the plate's light (a camera's iris, or an eye adapting to the room: it multiplies the light, so the ratio of a pool to its surround is the one Beer and Lambert give), opened by the dial's share of the depth at the plate's film level, metered for a mid-dark dye (`irisGain`, `IRIS_DEPTH` 2.8 × 1.85, up to `IRIS_STOPS` 4, gpu/wgsl/plate/shared.ts, laid in the display pass); `npm run gelpool` lines 2 and 3 no longer owed: a pool on the wash keeps 1.09 to 1.15 of what Beer and Lambert keep (the red read 21 times deeper before), laid whole 1.09 to 1.12 (14.6). Taking only the gain out (the iris written as a depth off the dye) was tried and still read the red 17 times deeper, because the plate lays dye as opacity over the lamp, not as a product of filters. The six lamp-ground looks with an Exposure, on the lab (same nine pools, film level 0.44), light before → after: Microscopic Chaos 0.22 → 0.28, Turing Print 0.53 → 0.34 (its ground no longer bleached white), Milk Marble 0.44 → 0.48, Red Cabbage 0.29 → 0.28, Chemical Clock 0.063 → 0.052, Lava Lamp 0.21 → 0.26; colourfulness up on all six (Turing 0.21 → 0.64, Red Cabbage 0.38 → 0.67); the MacBook Pro's films of Chemical Clock still owed. **12-tv-loops-5n-g-2 shipped** (main's lab2 red after 5n-g, plan run 12-15 brief A): `npm run lampzero` died in its build, because the iris added two lamp reads (the gain in the display pass, and the decode's fade from the stretch to the plain depth by Lamp Ground's share) that the before-lamp control (`scripts/lampcontrol.mjs`) did not take out; now it takes out the iris line and `irisGain` and puts the decode's depth back to the stretch, each edit counted, so Lamp Ground 0 is still held byte for byte to the plate before the lamp with an Exposure up. **12-tv-loops-5n-i** (open): the macro close-up keeps its film level and gain (dyeDepth), a print's slope held to the subject in view, up to 9.1 on a flat patch, which reads a close-up of a wash as Chemical Clock's pools read; whether its slope should be a film stock's own (a fixed gamma) is the question, read with `npm run controls` (Macro Zoom 16) on the Mac. **12-tv-loops-5n-j** (open): on the black ground (dye drawn as light: Velvet Underground, Aurora Borealis) the Exposure still stretches dye above the film level, which makes their dark space between cells (28i-2); a gain on light would only brighten them (5 to 11 times on the lab); what a camera does there is a black point in light (a sensor's black level), to build and match on the lab before either look changes. **12-tv-loops-5n-h** (open): the pool's strength, the physics' own second cause: at the stock's 1.55 the look's teal, jade and blue let through 0 to 1 % of the lamp through the ferroin, whose reduced red fills the whole dish at rest (gelpool's reading; their cores near black on a clear dish too, the seed's own 17-20 % near black in its first minute), where its magenta, red and a yellow keep 6 to 19 %; a gel pool of a dye that shares the catalyst's red band, or the stock at a quarter strength, reads as colour; which is the owner's call now that 5n-g is in. Untended, the dish still fails on motion (0.25 of its first minute). **12-tv-loops-5o** (open, needs the MacBook Pro): Lava Lamp's long necks grow a beaded, saw-tooth rim from about 12 min in the resting render (a hint of it on main at 18 min); find whether laid wax or the gun's heat drives it: render 20 min with the gun off and with the wax off, one at a time. **12-tv-loops-5p** (open, needs the MacBook Pro): Jellyfish Bloom's fed drop can land as a crisp round disc (reads as a stamp, 16 min) and a lilac-white milkiness spread over part of the frame at 14-16 min; first read whether the disc is a drop that has not yet sunk (a standing plate's drop should fall as a plume, not sit) and whether the milk is the blot's thinned patch lit from beneath. **12-tv-loops-5k** (open): the dye's uniform fade (the regulator's named shortcut, PLAN 18g, `decayDye`) is what drains a resting dish, at up to a fifth a minute where a real dish's dye stays; replace it with the volume model (18c-2) and **12-tv-loops-5l** (open): Lava Lamp's wax loses its colour with it, though a paraffin's pigment does not fade; keep the oil's own dye out of the fade; **12-tv-loops-5m** (Lava Lamp **remade**, 2026-12-15: the MacBook Pro's 768 render on main e329863 passes all seven judge lines, least of its first minute light 1.02, colour 0.94, pattern 0.74, motion 0.75, `restingdish --film` 1.00/0.99/0.70; its dark-red wax stays the half hour where November's is gone by minute 15; swapped in on the owner's yes at 10:47 AM PST 2026-12-15 (November kept as `lava-lamp-2026-11.mp4`); Jellyfish Bloom **not swapped**: the render fails the colour line, 0.50 of its first minute at minute 25, and by eye is worse than November's, see 5v; Chemical Clock waits on 5n; read beside 5i and 5j in docs/plan/12-app-stores.md); **12-tv-loops-5v** (open): Jellyfish Bloom on main fills the whole dish with colour from its first minute (no dark water, so no jellyfish), then washes to one soft blue from about minute 20, where November's loop kept a dark field with bright plumes; find what changed since November (the seed, Keep Full, the resting feed) before its loop is remade; **12-tv-loops-5b shipped in part** (2026-12-15): the slowness and worms were gone on main (47 min for the half hour); the holes were Evolve's drops sitting where they landed, because the solver had no meniscus pull across a curved gap; now a drop on a curved glass goes to its deep middle and meets the others (`domeCurve`, `npm run domedrift`); open 5q (a press's live gap); **12-tv-loops-5s and 5t shipped in part** (2026-12-15): each dye stays in the liquid it dissolves in, so a hand's drop on a dish dyed apart carries the water's dye in water and an oil's in oil (`ownDye`, `npm run owndye`), and two oils merged in one body mix only as the flow stirs them, the dye's own diffusion in the oil being Stokes and Einstein's 1e-11 m²/s where it was levelled four thousand times faster (`OIL_DYE_DIFFUSION`, `npm run oilmarble`); on the MacBook Pro the hands now lay only the water's purple and the oil reaches one hue at 6.3 min of an 8-minute render where it took 3.3, but it still ends as one dark hue (5t open: stirring and the carry's own spreading) and the water still browns, from a source that is not the hands; **12-tv-loops-5u** (open, found 2026-12-15 with `npm run dyeprobe`): in a film render the water's blue-absorbing dye climbs nine times in eight minutes from about minute 3, Evolve on or off and with no hand laying any, while the live plate on the same build does not climb; Rotation, Bubbles and Plate Pressure off change nothing, and the music settings off bring it on at under a minute |
| 13 | ChromaGlass in popular VJ software (at the end of this plan) | Planned 2026-09-27: a small native wrapper (Electron) first, with the whole show cached offline and the show server inside, then video out through Syphon, NDI and Spout, OSC control, Ableton Link and video in. Step 1, the Mac app, **shipped** (`desktop/`, `npm run desktop`, built in `desktop.yml`), not judged, taken as shipped 2026-11-29 (54h-2; `docs/judging.md` §26, the owner's Mac with a projector); step 7, the DAW bridge plugin, **13.7-check, 13.7a (the app's half, #694) and 13.7b (the plugin) shipped** (13.7c signing left); steps 2, 6 and 8 not started (8, a native renderer core for later, added 2026-10-04); Windows (13-win-smoke, -app, -sign) planned 2026-10-04, never run on a PC; step 3, NDI out, **shipped** 2026-11-29 for Pro (the Show menu and the phone remote, NDI's own libndi in the app; `npm run ndiout`, `npm run desktop`'s NDI line; judging §160), 13.3-8 (frames at the wall's size) shipped, 13.3-1 to 13.3-7 open; **asked 2026-11-28**: a native Mac app in place of Electron (13-native), two stages, eight steps and two gates written; **13-native-1 shipped**: the show lit in a Swift app in `mac/`, its show server a helper that comes back when killed, its bridge held to the Electron app's (`npm run macshell`), not yet a download; **13-native-2a and 13-native-3 shipped**: the Show menu, the licence door (a packed app takes no signing key, sign-in emulator or other server from its environment), Web MIDI over CoreMIDI and the system's sound from a CoreAudio tap ; **13-native-1b and 13-native-2e shipped**: the projector drawn by Metal through MetalFX, a choice in the View menu beside the web-view projector, its frames copied out of the page through the app's own URL scheme, its window followed and parked as the web-view projector's (`npm run macshell` part 3b); **13-native-touch shipped** 2026-12-08: the touch-screen Mac's fingers on the plate in the native app, chords of one to five fingers (`npm run nativefingers`); **13-native-touch-d shipped**: the same chords on the phone and iPad |
| 14 | The show at the gig: hearing, timing, speed, the wall (at the end of this plan) | Found 2026-09-27 by reading the code: the show goes deaf behind the projector window (14a), the wall can draw twice a refresh (14b), the projector's pixels come from the laptop's ratio (14c), the beat clock hears smoothed bass (14d). 14a **shipped** (the ear keeps hearing behind the wall, and says when it is deaf; `npm run ears`), not yet seen on the Mac with a real covered window; 14a-timers **shipped** (`pumpShowIntervals` driven by the ear worker's tick, 121 steps in a 4 s hidden crossfade against 4 before, 121 visible; `npm run timers`); 14j-gamepad **shipped** (no 16 ms gamepad poll without a pad connected, armed on `gamepadconnected` or at load and cleared on the last `gamepaddisconnected`; `npm run timers`); 14c **shipped** (a wall's pixels are the wall's: a Retina laptop on a 1080p projector opens at 1920×1080, was 960×540, and is offered 1024²; a 4K wall's bottom rung is 2.07 Mpx, was 8.29 like its top; the mirror smooths at 'high'; `npm run rungs` 70/70, was 63/70), whether 1024² holds on a 1080p wall not yet measured on the Mac; 14d **shipped** (the clock hears the kick's onset, by its time; `npm run kicks`), not yet counted in the app on the Mac; 14d-2 **shipped** (no kick drum, no beat: the band's attack is the beat where no kick keeps time; the six 1920s films 3–22 beats a minute before, 37–109 after, entrained to the band's period so the melody between beats is not the beat; `npm run pulse`); 14d-3 to 14d-9 open; 14b **shipped** (one draw a refresh with the wall up, whichever window asks, each offer stamped with its refresh's own time: `npm run wall` 119.1–120.2 draws a second on a 60 Hz display before, 59.8–60.3 after, and 60.0 with 11.7 ms draws where the first version drew 68.7; covered, every ask draws); on the Mac runner, with a renderer, `npm run wall` 187/187, the governor fed a whole refresh of the faster window; 14b-2 **shipped** (on a busy machine the gate no longer turns down a window's own next frame: 23.4 drawn of 29.4 handed before, 29.5 of 29.5 after, `npm run wall`'s busy phase; its floor judged in the same seconds); 14f **shipped for the sound** (the ear tells React ten times a second and the plate asks for each frame's reading itself: the App renders 11 a second with the band, was 70, and a quiet page only its clock, was 5; `npm run renders`; on the Mac the plate heard its own frame's reading on every frame), the MIDI fader's half **shipped** (the plate reads the ride on its frame and the desk is told ten times a second: 121 App renders a second under a swept fader, now 10; `npm run renders`), not yet counted on the Mac; the reading's byte arrays still new each reading; 14v, the load: the opening built three at a time, the app preloaded and the GPU asked for at boot, **shipped** (`npm run loadtime`; `startup`: first step 9.52 s cold on the Mac, was 12.15–17.62 s); 14v-2, the display asked for first and two duplicate kernels merged, **shipped** (Mac numbers in §14v); 14x, the microphone taking the hand's own clicks for kicks, **shipped** (`npm run clicks`); 14v-3, the intro over the opening's black plate, **shipped** (`npm run intro`); 14v-4, the intro held still while the opening's render pipelines compile, **shipped** (`npm run intro` line 9; the Mac's `startup` frame gap); 14v-5, the intro still from the first paint, **shipped** (`npm run intro` line 9b; startup's frame gap 2.13–2.35 s turning, 0.85–1.18 s still); 14v-6, the opening asks its first fills before the display after the mount frames settle, **shipped** (judged over the week after merge by `npm run flakes -- --check 'no stop in the opening'`); 14v-11, the intro still until the whole opening is built, **shipped** (`npm run intro` 9, 9b); 14af, the wall's title-bar chip says what it means, clears on the Mac app's own full screen and can be closed, **shipped** (`npm run desktop`; `docs/judging.md` §91); 14af-1, -2, -4 open; 14af-3, the chip on a screen with a camera notch, **shipped** 2026-12-05; 14v-12, the opening's display compiled for its own look (Classic's first step 8.11 → 5.57 s on software WebGPU, every look the same bytes: `npm run leandisplay`) and the intro's loading line, **shipped**; 14v-12b, the prepare log the page's so `intro` 9 always reads it, **shipped in part** (why the setup ran again is open); 14v-13 to 14v-17 open |
| 15 | Every tool on every liquid | Audited 2026-09-27 (table in 15); 15a, every laying tool lays the bottle, **shipped** (`npm run bottles`, Mac); 15d, the Press moves the oil with its colour, **shipped** (`npm run pressoil`), not judged, taken as shipped 2026-11-29 (54h-2); the ferrofluid's half **shipped under Thin Gap** (a pressed pool stays full, spreads by the volume the glass displaced and comes back on lift; the ferrofluid's own viscosity in the gap; `npm run ferropress`), not judged, taken as shipped 2026-11-29 (54h-2), and with Thin Gap off a press still greys it; 15c, Blow's wind carries the colour and the oil rather than erasing them, **shipped** (`npm run wind`, and `tools` on the Mac) as a carry, a shortcut 15g replaces with air's shear on the film; not judged, taken as shipped 2026-11-29 (54h-2); 15b, the Finger as a solid that moves every liquid on a thin gap, **shipped** (`npm run fingerflow`), not judged, taken as shipped 2026-11-29 (54h-2; judging §33), its Blow, old-plate, inside-the-hand and remote halves open; 15i, picking a bottle lays nothing, **shipped** (`npm run bottles`, Mac); **15g's first part, the moving Blow as air on the film, shipped** (the breath's stress a body force on a thin gap, its carries retired there; `npm run airblow`), not judged, taken as shipped 2026-11-29 (54h-2; judging §44); 15e's check **shipped** (`npm run liquidsgpu`), 15e-1 **shipped** (the liquids act on every step, `npm run liquidpush`), 15e-2 **shipped** (bottle thinning and drags at real seconds, not Speed's dt), 15e-10 **shipped** (a bottle's weight down a rocked thin gap at Hele-Shaw's speed, `npm run liquidfall`), 15e-14 **shipped** (`hsMid` kept across every thin-gap body force, thick-look magnet pull steady rocked vs still), 15e-3 to 15e-5, 15e-8, 15e-9 and 15e-11 to 15e-13 open; 15g-11, the breath a jet along the surface that keeps its direction while the hand is down, and 15g-12, no bubbles from wind and a round bubble from the straw, **shipped** with 15g-5, a remote's wind as the same air (`npm run blowrange`, `npm run airblow`, `npm run straw`; not judged, taken as shipped 2026-11-29 (54h-2)); 15g-19 **shipped** (the straw's lobes are zero-mean in r² so a fingered bubble keeps its area A = V / b, and `BubbleField` grows by volume over the live gap with no `rMax` clip; `npm run straw`); 15f, 15g-2 to 15g-4, 15g-6, 15g-8, 15g-9, 15g-10, 15g-13 to 15g-16, 15j open; 15g-7, the Blow stroke pushed against the pointer's own press on every move, **shipped**; 15g-8, the Blow check's stroke paced by the plate so no runner blows the straw mid-stroke, **shipped**; 15g-8b, a bubble's colour going with its liquid on a thin gap, **shipped** (`npm run bubbledye`); 15g-8d, the liquid going round a bubble in the thin solve, **shipped** (`npm run bubbledye`); 15g-8c (the old plate's multiply and ring), 15g-8e (the carries that do not yet take the air; ~~the oil's mix~~ shipped 2026-12-11, `npm run bubbleair` id `mix`, the species and the maze's path open), 15g-8f (a pop's hole fills unevenly) and 15g-8g (the app's press under every bubble) open, their checks written first (`npm run bubbleair`, owed); 15g-17, a pocket and a bead move only with the liquid and a pop is a curl-free sink, and 15g-18, a press turns nothing, **shipped** 2026-11-21 (`npm run bubblephysics`, `npm run tools`); **15b-blow, 15g-2 (still Blow stagnation dimple via `breathDimple`/`pressBowl`, no thin-gap `blowDye`/`blowPhase`), 15b-remote (`src/lib/remoteHands.ts` continuous Finger velocity), 15g-9 (`stirAlongMove` retired), 15f (`fingerDrag` `oilPressAfter` gate), 15d GPU `dyePress`, 15e-6 and 15e-7 (remote Finger strength & held Blow straw bubbles) shipped** (`pq-hands`, `15b-inside` measured & open) |
| 16 | Many plates (rig-plan R1, at the end of this plan) | Picked by the owner 2026-09-27 ("Let's build multi-plate next"); planned in five steps. 16a, the back plate's own look, **shipped** (#231, `npm run backplate`), not yet seen on the Mac; 16b, a projector picks its source, **shipped** (#226, `map`, `mixer`, `wall`), not yet seen on the Mac; 16c, beams add and the seam goes, **shipped** (#232, `beams`); 16f, add and take off the back plate on every look, **shipped** (#273, `layout`, `phone`); 16d–16e not started |
| 18 | The physics under the look | Audited 2026-09-28 (section 18): the shortcuts where the plate imitates a liquid's result instead of simulating it, ranked by gain against GPU cost; the top four are the plate as a Hele-Shaw cell (18a, which the tools' 15b/15g and the grates thread's fingering wait on), the lamp through the dye (18b), a pour that adds liquid (18c) and each liquid's real properties (18d). **18a first part shipped** behind Thin Gap (off in every look; `npm run thingap`); **the Press draws the liquid back when you let go, on Thin Gap, shipped** (carries in substeps, the press a bowl, the glass lifting in seconds, the Press's carries retired there; `npm run presslift`, `tools` on the Mac), not judged, taken as shipped 2026-11-29 (54h-2); **Thin Gap on in every look, shipped** (#248, the owner's pick; saved looks carried over; the opening builds its pipelines before the first step), its cost not yet read on the Mac (2.1); **forces as forces (18a-2) shipped** (body forces answer the liquid's viscosity, Rain Drip heavy colour, Updraft a shear, Glass Smear a sliding glass; `npm run forces`); 18a-3 to 18a-11 left, each its own PR; **18b the lamp through the dye, shipped** behind Lamp Ground (`npm run lamp`); **18b-1 which looks go on it, shipped** (#262: eleven looks on the lamp, ten picked by a written rule from Mac pictures, `npm run lampjudge`, one by the owner); 18b-2 to 18b-9 left; **18d-1 each poured liquid's viscosity, shipped** (glycerine crawls, syrup runs ahead in a thick look; `npm run thick`); **18c-1 a pour adds liquid and 18d-2 flushing, shipped** (a held bottle pushes the plate out into rings, a poured liquid stays until it is pushed over the rim; `npm run flush`); **18d-11a the poured liquid rides the colour's carry, shipped** (what it adds to a step halved on CI's Mac, 13.54 to 6.73 ms at 768², a whole colour carry to half of one; `npm run thick`); 18c-2 to 18c-5 and 18d-3 to 18d-11 left; 18c-14, no hidden seeding: a plate left alone gains no colour, **shipped** 2026-11-21 (`npm run tools`); 18a-25, Turbulence and the comet's pull turn inside the dish instead of running out over its open rim, **shipped** 2026-11-28 (`npm run rimstir`); **18c-13b, 18k spray and splatter, 18a-20, 18c-5, 18c-11, 18d-12a, 38x-5 and 18m-2, the pours land as liquid, shipped** 2026-11-29 (spray, splatter, streak and pour lay volume with no outward fling, a jug's stream lands with its momentum, the Amount is the pour's rate, the music's trickle holds its dye until a Tate drop falls, coloured water stops at its puddle height in oil; `npm run bottles`, `npm run dropwindow`, `npm run slump`), 18c-3b in part (its stationary replay pour's check owed), 18c-12 and 18a-19 measured, 18g-5 and 25i-8 each waiting on its check's update |
| 19 | The checks, the build and the plan itself (at the end of this plan) | Found 2026-09-28 in a review of the workflows, the harnesses and the build: `gallery.yml` holds the Mac runners (19a, **shipped**: by label or by hand, and a merged PR's runs stop, `npm run macqueue`), Measure is near its timeout (19b, **shipped** with 19h: three parts side by side, every step runs, and the `wgsl` and parse gates), checks that can pass unmeasured or that nothing runs (19c), the build (19d), the harnesses as code (19e), the plan out of step (19f); what a red PR costs and which reds are the PR's own (19h, **shipped** in part: docs-only PRs skip the Mac, the shards evened, two flaky lines handed off; and a deploy skips the Mac when the PR's site files are apart from main's newer ones); 19i to 19t, faster coding and releases, measured 2026-10-04 (Wave 0 of the order of work): 19i, 19j, 19k and 19r **shipped**, the rest open; 19aj-3, the pouring tools held for the plate's steps so their lines do not read the runner's step rate, **shipped** (`npm run tools`); 19aj-4 open; 19ak-20 and 19ak-21 **shipped** 2026-11-22: a PR runs only the fast checks, and a merge goes live without waiting for the browser, lab and Mac checks, which report after; 19ak-23 **shipped** 2026-11-22: one film at a time on the owner's Mac via `scripts/maclock.mjs` (`npm run maclock -- --selftest`); 19ap-1 **shipped** 2026-12-04: a free-space floor and a prune of idle scratch around every film (`npm run diskfloor -- --selftest`); 19ap-1b **shipped** 2026-12-05: the floor no longer exits 2 inside bundled harnesses (`npm run liveshow`); 19ap-2–19ap-7 open (19ap-6 a timed run on a locked screen, 19ap-7 a shard's mark dropped after sleep); 19al-9 **shipped** 2026-11-22: per-area rules in `.claude/rules/` synced to `.agents/rules/` (`npm run rules`), and `Failed:` in `docs/handoff.md`; 19ak-33 (the stalled PRs of 12-05): 33a and 33b **shipped** (ten landed), 33c–33f open; 19ak-37 (main's quarantined lines after 12-06): 37a flick (22s-1) and 37b the Live Show's frame lines **shipped** (`npm run flick`, `npm run liveshow -- --stack`), 37c f2 held on main to its own Dec 20 end by the owner's choice (`"main": true`, `npm run checks`), the fix still reelreader's 47x-16 |
| 20 | Lace and holes: a pale film torn open over colour | Planned 2026-09-28 from a still of another show: clear film dewetting in the gap, under the lamp (18b), edges from refraction (18e), oil discs on the front layer. A CPU prototype tears a film into lace with holes over a hundredfold of sizes. The lamp ground it needs shipped (18b, #256: a clear pool throws 100% of the lamp, `npm run lamp`); 20a–20f open |
| 21 | Looks after painters | Roy, 1963 and its Ben-Day Dots control **shipped** (`npm run benday`, lab), and the back plate outlined from its own dye (21b, `npm run benday` line 8: 180/180 rays on both plates); not judged, taken as shipped 2026-11-29 (54h-2); 21a, 21c–21f open |
| 22 | Spin the plate | Asked 2026-09-28: the dish turned on command and by itself, at a rate or with the tempo. 22a, the Spin tool, Auto Spin (Off, Rate, Tempo) and Reverse Spin, with the liquid dragged round by the glass through the gap, **shipped** (#223; `npm run dish`, `npm run turntable`), not judged, taken as shipped 2026-11-29 (54h-2; `docs/judging.md` §28). 22h, the look's own turning (motor, music, flick) on the same dish, so a flicked plate of water trails the glass, **shipped** (#252; `npm run turntable`, `npm run flick`); 22j, the motor's stir in the middle replaced by the dish and the looks' motors retuned to match, **shipped** (#261; `npm run turntable` 15); 22k, what the swirl costs on the looks it now runs on, measured on the Mac and cut to a third on a thin plate, **shipped** (#258; `npm run swirlcost`); 22n, the open dish solved in the spinning glass's frame, so a spun plate's liquid heaps to the rim, is left behind and overshoots a hard stop, **shipped** (`npm run spinslosh`); 22r's spin weight **shipped** (`weightAt` linear in `dye.a − meanD`; `npm run dish` 10: 1.970×, 2.898×, `2.456e-3` vs `2.475e-3`; `currentForces`'s tilt/gravity `tanh` open); 22b–22g, 22i, 22l, 22m, 22o, 22p, 22q open |
| 32 | The soap film in reflection | Asked 2026-10-18 from a photograph of a draining film: Newton's bands, black lace, flow-combed edges. The model (an inextensible film's gravity convection, evaporation to Newton black, angle-dependent reflection) and its judge `npm run soapfilm`; 32a, 32b, 32c shipped; 32f (the frame's Plateau border drains it) and 32g (black spots on Vrij's clock) shipped 2026-10-30; **32d and 32e shipped** (the film on the plate: the look Soap Film, `npm run soapplate`); **32k, 32h and the air of 32d-1 shipped 2026-11-13** (the film's big swirls, its air, Frame Tilt); 32d-1..5, 32i, 32j, 32k-1..4, 32m open |
| 34 | What Photism showed: the page and the app | Asked 2026-10-22 from a screenshot of a competitor's page: a landing page before the sign-in wall (34a, **shipped** as a still hero; 34a-5's words shipped; 34a-7, the page for pros at `/pro`, shipped, and its 34a-7a, OSC and Art-Net gated to Pro; 34a-7b, `/pro`, the landing, the share text, the press kit, the Terms and the Privacy page re-checked against what ships (NDI out, Link, OSC out, notes as voices and the Live Show sold; Syphon, several outputs, patch inputs and the Bridge download left "on the way"; song identification and edge blending out of the Terms), Buy buttons on `/pro`, shipped 2026-11-29, with 34a-7c open (a line and link on the landing for the launch show and its replay, 54r-0b, once its date is public); 34a-8, the YouTube channel linked from the page, shipped 2026-11-08; 34a-6, a row of six 1920s records filmed by the looks, shipped with the channel ids, its content-claim disputes open (34a-6c), the films moved to modern CC BY ambient music (34a-6d, shipped; 34a-6f, the flower re-films and Permafrost, shipped; Hymn to the Dawn 34a-6g, the Cylinders film 34a-6h, the Solar Flare drain 34a-6i and the film check 34a-6j open); 34a-9, every film and picture on the page shot again on the MacBook Pro with the December work, shot 2026-12-09 (#1383: films, hero, cards, looks at 768²; uploads and the beat clip open); 34a-9i, Cyberpunk Neon's neons mixing to one violet, shipped 2026-12-10, and 34a-9i-2, five more looks that mixed the same way (Acid Trip, Macro Bead, Stardust Collapse, Fractal Dream, Aurora Borealis), shipped 2026-12-11 (34a-9i-3 to 6 open); 34a-9e, Acid Trip's comb (soap heaping dissolved dye into lines that drip on a tipped plate), shipped 2026-12-10 as dissolved colour (34a-9e-2 to 5 open); 34a-2, the filmed hero and a clip that plays to Scott Buckley's music, and 34a-3, twelve sharp cards with the chemical clock, polarised light and a picture palette, shipped 2026-11-21; 34a-4 and the share card open), a looks browser (34b: **34b-1 stills shipped**, `npm run looksgrid -- --owed=preview`, read at full size in colour since 34b-1c; **34b-6 round look chips and 34b-7 the owner's three saved looks shipped** 2026-11-27, **34b-6c their names under them, bigger and centred, shipped** 2026-12-14; 34b-2 live preview open), an analyzer look (34c), Chladni figures (34d), drawn automation lanes (34e), one-button share export (34f, **shipped** as a 9:16 Frame on Record; 34f-2 to 34f-5 open), reactions named (34g), a dropped picture as a look (34h); the DAW bridge and Syphon keep their order (34i); the clips watched 2026-11-15 (34j: shader art, Morphogen kept as a reference for the ferro maze, Home to $29 in 23.21). |
| 36 | What the analog operators could not do | Researched 2026-10-27 from the operators' own accounts: a lit-stage grade (36a), span the wall across projectors (36b), a practice plate (36c), show the hands (36d), all proposed; and four open items moved up with the evidence: heat as a stroke (36e, S2; **36e-1, the model and `npm run boil`, shipped**; **36e-2, the GPU build, the Heat dial and the held-hand air block, shipped**, `npm run boilgpu` 54/54 on Metal at 4.40 ms a step at 768², and **36e-2b, the live plate's boil check `npm run plateboil`, shipped**, 8/8 on `zero` and 6/6 on `boil`, `docs/judging.md` §115; **36e-6 `heatVisc` half shipped** via `src/gpu/fluid/heat.ts`, lift half open behind **36e-7** and **36e-8**; 36e-3, 36e-4, 36e-4b, 36e-5 open), a plate per performer (36f, 14m-guest), room lights follow the wall (36g, 14q), layers at their own speeds (36h) |
| 37 | Marketing and social media | Asked 2026-10-29: who it is for, the channels (YouTube, Shorts, Reels and TikTok, Reddit and the VJ and synth forums, Show HN, Product Hunt), the launch in order from the day the store goes live, a weekly cadence, who makes what and who posts, and how a sale is traced to a channel (37a–37o). The same day: the week that runs itself, the app filming itself, one Monday approval, a scheduler and YouTube's API (37p–37w), and a whole album performed live every week on YouTube from the Mac app, with a family of looks across it (37x-1 to 37x-9). 37x-4a (the live show research, `docs/live-show.md`) and 37x-4b (the RTMPS client, the wall-clock encoder, the key store, `npm run live`) shipped 2026-10-29; 37x-4c (several destinations, a portrait encode, the health readout, `npm run livedrop`) 2026-10-30, and 37x-4c-2 (YouTube's coarse acknowledgements read on the socket's word, not dropping video on a fast link) 2026-11-08; 37x-4d (the Live Show panel in the Mac app, Pro, and the phone's Stop, `npm run liveshow`) 2026-10-30; 37x-4d-1 (the Mixer stack source without the wall's geometry, `npm run liveshow -- --stack`) #667; 37x-4f (the stream always carries an audio track, silence with no source) and 37x-4f-2 (a sound source opened on air is heard at once, `npm run live`) 2026-11-09; 37x-4g (sound and picture judged each on its own clock, so a skew between them no longer drops a healthy stream) 2026-11-09; 37x-4h (the stream's own rate, 14 Mb/s at 1080p60, opening at 60 fps, capped per platform and fitted to the measured upload, `npm run live`'s rate lines) 2026-11-10; 37x-10 (the song's title painted as ink, then swept away) written with its check `npm run inktitle` 2026-11-07 and shipped 2026-11-08 with 37x-10d (every title pour through its ink and wash), and 37x-10g (thick ink on a pad, a rinse) with 37x-10e (the check's thin-gap arms) 2026-11-09, superseded by 37x-10j (the corner caption, `npm run caption`) 2026-11-10, and shelved by 37x-10m (every title the caption) 2026-11-12; 37x-11 (the logo melted as a film or stream starts, `npm run logomelt`) 2026-11-10; the rest not started |
| 38 | Realism audit, after §18 | Audited 2026-10-30 across the fluid, the bubbles and films, the ferrofluid and the optics: twenty shortcuts not already open elsewhere, ranked (38a–38j the top picks: the lamp as a condenser, bubbles without clocks, soap conserved, the labyrinth from the Bond number, oil's σ in N/m, heat as a force, bubbles merging and crowding as pockets, nothing on the plate makes light, milk's scatter conserved, the ferrofluid black by its thickness); **38b, 38g, 38n shipped** (bubbles as pockets in a gap: no clocks, the round rim, Paterson, Durian, the look's own liquid; `npm run bubblephysics`), **38b-2** Bubble Melt (air dissolving past nature, a dial from very gentle to very extreme), **38a shipped** (the lamp lever and the aperture, #604; 38a-2 and 38a-3 open), **38h, 38h-2, 38h-7 shipped** (nothing on the plate makes light, every edge lit from beneath, `npm run nolight`; the closeup's bubbles traced and Light Play a softbox, `npm run closeupdepth`; ~~38h-4~~ the back plate's grain and ~~38h-3~~ one shadowgraph for the whole column, ~~38h-6's camera bubble film~~, ~~38h-15~~ bubbles and ~~38h-17~~ beads drawn at the screen's resolution shipped; 38h-5, the rest of 38h-6, 38h-8, 38h-9, 38h-11, 38h-12 and 38h-16b open, ~~38h-16~~ the projected plate's column inside a bubble's rim shipped; ~~38h-14~~ the projector's bubble film shipped; ~~38h-18b~~ oil's index at the projected bubble's rim shipped 2026-12-11: `bubbleoptics` 18/18 ok, 0 diff in water, +10.34% ring width and -67.0% s=0.25 pupil light in oil, CPU/WGSL ≤ 0.65 levels; `38h-18g` open for miscible `species`), **38k shipped** (magnets add as fields, the liquid's onset worked out at 4 mT, #630; and the plate on it, 38k-7, with 9t-2's pull under the domes, #662), **38l, 38l-2 and 38l-4 shipped** (the glass peels back against the film's suction, Beat Squeeze's sheet with it, a hard press holding a second before it lets go, `npm run stefan`, `npm run sheet`), ~~**38c**~~ soap conserved shipped 2026-10-31 (`npm run soap`) and ~~**38c-3**~~ Soap Breakdown shipped 2026-11-01 (`npm run soapbreak`), leaving 38c-1, 38c-2 and 38c-4; ~~**38e**~~ oil's σ in N/m from each bottle and unclipped capillary pull at the thin solve's faces shipped (#1035, #1076, #1093, #1126; `npm run gap`, `npm run droplaw`, `npm run pinch`), leaving 38e-2d, 38e-2e and 38e-3; **38d-1 shipped** (the labyrinth's period from the magnetic Bond number, Labyrinth the coil's field; `npm run bondmaze`; the looks' thin, branched fingers, 38d-2, 38d-3 open); **38r shipped** (the real 2 mm gap, #655; **38r-17 part 1** seven readers shipped, `npm run gap`, 38v milk/glint half still open; 38r-1..4 open), the rest open; 38m pictured for the owner, 38o numbered as 32f–32j with 32f and 32g shipped; **38u** a third pass (2026-11-13, what is still drawn, scripted or pushed by sound, ranked): ~~38u-1~~ Edge Detail, ~~38u-2~~ the closeup's drawn lamp and ~~38u-3~~ the film's clock shipped (`npm run stillcloseup`), ~~38u-5~~ the music's stir through a cord and ~~38u-4~~ Turbulence as a stirring stick's wake shipped (`npm run musicstir`, `npm run rimstir`), ~~38u-10~~ the dye's index at its measured dn/dc with Dye Index Boost and ~~38u-20~~ the path kept past half floats shipped (`npm run derive`), ~~38u-16~~ a saved look gaining the stir cord once and ~~38u-17~~ Glass Direction shipped, ~~38u-9~~'s Paint Cells, Cells, Satellite Droplets and glitter timer shipped, ~~38u-6~~, 38u-7, 38u-8, the rest of 38u-9, ~~38u-12~~, ~~38u-13~~, ~~38u-14~~, 38u-15, 38u-18, 38u-19 and 38u-21 open; **38v** a fourth pass (2026-11-21, a read-only sweep checked line by line; `38-realism-audit-2.md`, ranked): live bugs 29a-10 (milk on every ferro closeup) and 9ac (weightless ferrofluid), then 15g-17, 18c-11, 18c-3b, 38v-1, all open (and ~~38u-6~~, ~~38u-13~~, ~~38b-3~~, ~~38v-2~~, ~~38v-3~~, ~~38v-5~~, ~~38v-8~~ shipped; checks owed); **38w** Classic as a real dish (the owner, 2026-11-21): ~~38w-1~~, ~~38w-5~~, ~~38w-6~~, ~~38w-8~~, ~~38w-9~~, ~~38w-15~~ (Crisp Edges), ~~38w-16~~ (already shipped via `38w-8`/`38w-21`/`38w-23`, check owed) and ~~38w-20~~ to ~~38w-24~~ (poured, no halo, rocking) shipped (`npm run classicdish`), ~~38w-17~~ and ~~38w-17b~~ shipped (`npm run classicdish`), the rest open (38w-19, 38w-25, 38w-27 (beads part shipped, `npm run beads`), 38w-28 (part shipped), 38w-34 and 38w-36 to 38w-38 among them; ~~38w-35~~ shipped; ~~38w-29~~, ~~38w-32~~ and ~~38w-33~~ shipped); ~~**38v-4**~~ shipped (`FluidSimulation.prototype.spinDrag`, `npm run turntable`); ~~**38h-19**~~ nothing drawn inside a pocket and ~~38h-19d~~ the lamp through every pocket, beside real shows, shipped 2026-12-11 (`npm run satellites`, `bubbleround` line 6, `bubbleoptics`, `bubblelook`); ~~38h-19e~~ the rim's width measured against a real overhead projection and kept (2026-12-11), 38h-19c's first half (the oil's mix takes the air, 15g-8e) and ~~38h-19b~~ the rim beside an oil body (Crisp Edges held out of the air, `npm run bubblenotch`) shipped; the radial streaks of 38h-19g (the band past a pocket's rim mirrored, not spoked, `npm run bubblespoke`) shipped; the rest of 38h-19c, 38h-19f and 38h-19g's dark blob beside an oil body on Oil & Water open |
| 42 | What Liquid Light Lab's tutorials and gear showed | Asked 2026-11-07 from a working show's tutorials and shop: the glass pair as the instrument (Fast and Slow glass from real radii, 42a), the top glass turned by hand (42b), a triple plate (42c), an open dish for blow plates (42d), the classic mixture's numbers (42e), the RGB turntable's patterns (42f), moiré (42g), diffraction (42h), a ripple wheel (42i, the owner's call), all proposed; the videos' words read 2026-12-14 on the owner's Mac (42m, pictures owed), adding the evaporation plate (42n; its first step, alcohol that lowers the tension and evaporates, ~~42n-1~~ shipped 2026-12-14), an open dish's film that fills (42o) and the plate's faults as physics (42p) |
| 43 | Visuals for a musician's release | Asked 2026-11-07 after the revenue research: a Spotify Canvas loop, a YouTube visualizer and vertical cuts from one render, self-serve in the app or done for the musician; the owner picked the Release kit in Home, then a done-for-you test (43-0, 2026-11-07); **43b, a seamless loop for a Canvas, shipped** (`src/lib/loopSeam.ts`, `src/app/loopRender.ts`, `npm run loopseam` 14/14 in node, 3/4 on the Mac with the unedited film's beat lurch noted under 43b-3; 43b-2 and 43b-3 open); portrait renders (43a) and the release kit (43c) next; **43d** (a palette from any picture or video: "Palette from a picture or video" on the Dyes panel and the phone's Dye sheet, `npm run picturepalette`) **shipped** 2026-11-15; **43d-6** (the playing plate recolours to the picture, `npm run pictureplate`) **shipped** 2026-11-21; 43d-1 to 43d-5, 43d-7 (a real rinse for the recolour), 43d-8 (a pale palette dims) and 43d-9 (`seedPresetScaled` has no caller) open |
| 44 | A person's AI assistant plays the show | Asked 2026-11-07; the owner's answer: **for the owner's own use, not sold or promoted**. **44b, 44c, 44d, 44g shipped** (`npm run assistant`): the show server's `assistant` role behind a switch only the owner sets, Suggest / Play / Full (Full: everything, the live stream included), glides, Undo ten deep, the hand winning; a local MCP server (`mcp/`) with a show guide, the owner's notes and a picture of the plate. **44c-4** (a 1280 still for the assistant) and **44f** (a pour as a song action, `add_song_action`, the song show's clock read every frame) **shipped** (`npm run assistant`, `npm run songs`). **44i**, the owner's YouTube channel from the assistant (a second local MCP server, uploads that resume), **shipped** (`npm run youtube`), **44i-5** (an upload queue that waits out the daily limit: `queue_upload`, `drain`, `install-agent` / `uninstall-agent`, `notBefore` from `lastUploadAt`) and **44i-6** (channel manifest in `manifest.json`: `manifest`, `mark_video`, `replaces` tracking) **shipped** 2026-11-22 (`npm run youtube`); **44i-4** (MCP progress notifications), **44i-7** (`replace_video` with playlist/position memory and queued replacement), **44i-8** (`<file>.youtube.json` upload card), **44i-9** (`release_plan` across Pacific DST) and **44i-10** (`drain` macOS notification + `views`/`likes` in manifest sync) **shipped** 2026-11-22 (`npm run youtube`), 44i-1 waiting on the owner's Google setup, 44i-2 (publish it for others) **decided 2026-11-28: `sendreel`, MIT, YouTube + Vimeo + TikTok drafts**, **44i-2a** (any computer: each system's scheduler and notifier, `settings.json`, `setup`) **built** 2026-11-28 (`npm run youtube`), **44i-2b** (captions, chapters, the credits line from settings, other languages) **built** 2026-11-28 (`npm run youtube`), 44i-2b-1 to 44i-2b-3 found, **44i-2c** (Shorts held to YouTube's rule from the file itself, a whole folder queued at once; closes 44i-2b-2) **built** 2026-11-28 (`npm run youtube`), 44i-2c-1 to 44i-2c-3 found, **44i-2c-2** (the manifest and the release plan moved into `mcp/youtube/`, unchanged) **done** 2026-11-28, **44i-2d** (analytics: watch time, retention, traffic sources and search terms per video and for the channel, its read-only scope asked only by `login --add analytics`) **built** 2026-11-28 (`npm run youtube`), 44i-2d-1 and 44i-2d-2 found, **44i-2e** (comments: the threads on a video or the channel, the unanswered ones, a reply checked before it is sent, its scope asked only by `login --add comments`) **built** 2026-11-28 (`npm run youtube`), 44i-2e-1 and 44i-2e-2 found, **44i-2g-0** (the guide and the tool list moved into `mcp/youtube/tools.js`, unchanged; closes 44i-2e-2) **done** 2026-11-28, **44i-2g** (Vimeo: tus uploads that resume, only-me unless asked, showcases, a token read from standard input alone) **built** 2026-11-28 (`npm run youtube`), 44i-2g-1 (the first real upload, after Vimeo's review) to 44i-2g-3 found, **44i-2f** (released: `sendreel` 0.1.1 on npm with provenance, 2026-11-28) **shipped**, **44i-2i** (ChromaGlass runs the published `sendreel` package, pinned exactly at 0.1.1; `mcp/youtube-mcp.js` is one import of it, the in-repo copy and its harness gone to sendreel's repository) **shipped** 2026-11-29 (`npm run youtube`), 44i-2i-1 and 44i-2i-2 found, 44i-2h open. **44j** (the live stream's destinations and health, and the sound source, from the assistant) **shipped** (`npm run assistant`). 44k (everything at the desk from the assistant): **the audit done 2026-11-11**, its table in the section, the gaps 44k-1 to 44k-17 open (44k-17, the desk's layout, on the owner's word 2026-11-11), 44k-1 (the Mac's assistant on the current server) first; **44k-4, 44k-6, 44k-7, 44k-8** (the Mixer's takes, the bench, Finger and flick, the tempo and Link, choosing the sequence) **shipped** 2026-11-11 (`npm run assistant`), 44k-7a found; **44k-3, 44k-5, 44f-4** (the set list, the song shows, the display's answer) **shipped** 2026-11-11 (`npm run assistant`), 44k-3a found; **44k-2** (the music player: a shelf track or a file in ~/Music, play, pause, seek, loop, close) **shipped** 2026-11-11 (`npm run assistant`), 44k-2a to 44k-2c found; **44k-10** (calibrate, the song detector and Listen) **shipped** 2026-11-11 (`npm run assistant`), 44k-10a and 44k-10b found; **44k-11** (recording's options and the Takes) **shipped** 2026-11-11 (`npm run assistant`), 44k-11a to 44k-11c found; **44k-12** (the microphone's input by name) **shipped** 2026-11-11, 44k-12a found; **44k-13** (film, pours, the room camera and the mark: `film`, `pour_file`, `room_camera`, `mark`) **shipped** 2026-11-11, 44k-13a to 44k-13c found; **44k-14** (OSC out, OSC in, MIDI and Syphon: `outputs`) **shipped** 2026-11-11, 44k-14a and 44k-14b found; **44k-15** (the projector and the wall: `projector`, `wall`) **shipped** 2026-11-11, 44k-15a and 44k-15b found; **44k-17** (the desk's layout: `desk_tab`, `desk_tabs`, `desk_panel`, `desk_pins`, `desk_view`) and **44k-16**'s hand (`hand`: the palette lock, the tool, its amount, the plate in hand; Ambient TV) **shipped** 2026-11-12, 44k-17a and 44k-17b found; **44k-16a** (set lists and sequences built: `set_list_edit`, `sequence_edit`) **shipped** 2026-11-12, 44k-16b and 44k-16c found; **44k-18** (the Mac app's updates, `app_updates`) **shipped** 2026-11-11 with 13-update-auto; **44h** (control over the internet: a Worker claude.ai signs in to, the owner's account alone, and a tunnel the Mac dials out on) **built** 2026-11-12 (`npm run relay`), 44h-1 (the owner's deploy and one real sign-in) next, 44h-2 to 44h-5 found; 44a and the menu parked while private; 44c-2, 44c-3, 44d-2 to 44d-4, 44f-2, 44f-3, 44j-3 open; **44j-2** (a source set on air, the stream following it) **shipped** 2026-11-10; **44l** (asked 2026-11-28: the link as the open package `chromaglass-mcp`, joined with Home or Pro): **44l-1** (the show admits an assistant only with a Home or Pro key, Show → Assistant Control) and **44l-1b** (the room keys' Decks drift) **shipped** 2026-11-28 (`npm run assistantlicence`), 44l-1a, 44l-2 (the package) next, 44l-3, 44l-4 open |
| 45 | The moiré pack | Asked 2026-11-03 from a shop's moiré transparency sets: two printed sheets on the stage as real optics (the product of two gratings, the lens's defocus, the lower sheet bent by the liquid), ten designs (four film cannot print), seven looks; **45a shipped** (`npm run moire`), **45a-11** Moiré Waves shipped, **45a-2** sells it to Home ($15 once, Pro includes it), the Waves clip on the site 45a-12, **45a-13** shipped (random looks weigh the pack as one choice, owned only; Randomise takes the sheets off, and with the pack lays a pair one roll in sixteen, 45a-14). |
| 47 | The closeup as a macro photographer films liquid | Asked 2026-11-11 from a macro artist's site: the closeup magnifies a coarse grid where a macro camera films a small dish finely, so a fine window with the dye finer than the flow (47a, first its cheap half 47a-1), dark-field and Rheinberg lighting (47b), caustics past the linear shadowgraph (47j), threads that bead (47k, the beading shipped 2026-11-28, `npm run pinch`), fluorescent dyes under a UV lamp (47c), depth of field from the gap's depth (47d), microbubble and mica sparkle (47e), a stir bar's vortex (47f), Marangoni drops on a thin layer (47g, the owner's call), time-lapse (47h), point lights through the beads (47i), a side view through a tank (47n, the owner's call; 47n-1 the tank shipped 2026-11-13), and a reference kit (47m), all proposed; the Microlab films themselves watched in the page 2026-11-13; **47e's glitter, 47d-1 the lens's discs and stars, 47b-1 a side lamp shipped** 2026-11-13 (`npm run glint`), 47b-2, 47b-3, 47d-2, 47e-1, 47e-2 found; **47b dark field and Rheinberg light shipped on the projected plate** 2026-11-28 (`npm run darkfield`), 47b-4 to 47b-10 found; **47b-6 Foam Light, 47b-7 the Meniscus and 47z-9 the foam held through the music shipped** 2026-11-28 (`npm run foamlight`), 47b-7b, 47b-11 found; **47b-11 the back foam a layer down shipped** 2026-11-28 (`npm run backfoam`), 47b-11b to 47b-11e found; **47b-8 satellite bubbles shipped** 2026-11-28 (`npm run satellites`), 47b-8b..d found; **47b-12 Foam Optics shipped** 2026-11-29 (`npm run foamoptics`), 47b-13 to 47b-15 found |
| 48 | Visuals the music itself moves | 48f, Faraday waves (Shaker, Shake, the bass cord on it), **shipped** 2026-11-21 (`npm run faraday`, lab), written in §30 beside the cords; on the Mac not judged, taken as shipped 2026-11-29 (54h-2; judging §140); 48f-6 (Rock) and 48f-9 (the pattern moves: riding the flow, its mean flow, breaking, Strength) **shipped** 2026-11-21; 48r (timbre, harmony change and major/minor cords), 48f-4 (pitch cord on Shaker, Music Pitch on phone) and 48f-5 (Second Tone & Second Shake quasi-crystal waves) **shipped** 2026-11-29 (PR #1096 re-carried; its three known-answer checks still owed, see §30); **48f-2** (Zhang & Viñals 1997 cubic + 3-wave 2ω triad), **48f-8** (VKM 2001 streaming + progressive term), **48f-10** (`addFaraday` dye streaming), and **48f-12** (12× lasting defect chaos) **shipped** 2026-11-29 (`npm run faraday`'s lines rewritten for them, the owner's choice); 48f-3 (the dish's wall: a sponge, a pinned image and a mirror image tried and taken out, numbers in §30; the owner saw the wrapped square's lattice as a cross-hatch over Night Sea 2026-12-10, so Night Sea's Strength is back at real water's 1, 48f-3e), 48f-5a, 48f-5b (the Second Tone on the complex amplitude), 48f-7, 48f-11 open in §30. 48c, bioluminescent trails (Glow, Glow Shear, Glow Recharge: the water lights blue where a stroke shears it and tires), **shipped** 2026-11-21 (`npm run glow`, lab), written in §30 beside the cords; on the Mac not judged, taken as shipped 2026-11-29 (54h-2; judging §145). 48c-5, Night Sea, the look made for it, and 48c-6, the shaken dish's standing waves light the sea (the bass on Music Shake stands up the lattice, its strain fires the cells), **shipped** 2026-11-27 (`npm run glow` section 6; judging §145 step 6); 48c-1, 48c-2, 48c-3, 48c-7, 48c-8 (plankton patches, pour and flush; the threshold a shear stress in mPa at the local viscosity; the light filtered by the dye; the wave's and the flow's strain as one tensor; the standing wave herding the bloom to its nodes) **shipped** 2026-11-29 (`npm run glow`); 48c-4 and 48c-9 open in §30 |
| 49 | Usability against Nielsen's ten heuristics | Review done 2026-11-26 (67 findings, Antigravity on the owner's Mac); ~~49a~~ **shipped (#964)** (8 s GPU/CPU Undo toast on resets & panel close, 3 s MIDI Clear confirm, Cues `Back`, duplicate save `Replace`/`Keep both`); **49b shipped (#962)** (`npm run layout`, `npm run phone`, `npm run panelkinds`, `npm run desk`, `npm run desklayout`, `npm run panel`); **49c shipped (#963)** (`npm run lint`, `npm run sizes`, `npm run desk`, `npm run desklayout`, `npm run panel`, `npm run panelkinds`); **49c-3 shipped (#981)** (non-touch windows keep folded desk down to 360 px, stacked below 768 px; `npm run layout` 86/86, `npm run phone` 389/392 with the 3 Claude-owned checks later fixed by 49c-4 #986); **49e shipped (#967)** (`npm run lint`, `npm run sizes`, `npm run panel`, `npm run desk`, `npm run panelkinds`, `npm run desklayout`, `npm run checks`, `npm run clearleft -- --owed=pace,spin,tray,dimmed`, `npm run layout` 86/86, `npm run phone` 391/392 with 49e-2 open); **49f shipped (#969)** (Escape/backdrop close across menus, sheets, and sign-in; `⌘K` & `⌘P` panel/section search; `RecordPanel` from palette & Rec mode label; `?` `ShortcutSheet` from shared bindings; visible tool/menu triggers; `npm run lint`, `npm run sizes`, `npm run panelkinds`, `npm run record`, `npm run desklayout`, `npm run panel`, `npm run desk`, `npm run switches`); **49g shipped (#970)**; **49k shipped (#982)** (Mac Pro menu tier locks, `https://` Network display in Server Details, visual `pickSource` window picker, unsigned auto-update explanation; `npm run lint`, `npm run sizes`, `npm run updates`, `npm run checks`, `npm run panel`, `npm run panelkinds`, `npm run desk`, `npm run assistant -- --no-mutants`, `npm run tiers`, `npm run desktop` 20/22 matching main baseline); **49l shipped (#974)** (`docs/guide.md`, `GuidePanel`, and `Landing` hero/tier copy updated for today's controls; `npm run lint`, `npm run sizes`, `npm run checkguard`, `npm run panel`, `npm run panelkinds`, `npm run desk`, `npm run desklayout`, `npm run landinghero`, `npm run presskit`, `49l-guard` opened); **49i shipped (#972)** (`npm run lint`, `npm run sizes`, `npm run states`, `npm run panelkinds` 21/21, `npm run switches` 1108/1108, `npm run panel` 273/273, `npm run desk` 48/48, `npm run desklayout` 72/72, 12 px / 60% opacity floor across desk/phone/remote; `49i-guard` open for permanent check); **49j shipped (#973)** (`NeedsWebGpu` browser list/help/phone remote CTA; empty-state guidance and single primary action across `SongsPanel`, `SequencerPanel`, `SongScore`, and `RemoteSongs` with dead disabled buttons hidden; unified `TierLockBadge`/`TierLockBanner` and `AccountSheet` tier-lock summary across desk & phone; removed `npm run remote`/`npm run tunnel` copy from performer UI; `npm run privacy`, `npm run lint`, `npm run sizes`, `npm run panelkinds`, `npm run panel`, `npm run desk`, `npm run desklayout`, `npm run states`, `npm run songs`, `npm run checks`, `npm run checkguard`, `npm run tiers`, `npm run switches`, `npm run applink`, `npm run phonelink` 35/36 with `49j-2` open); **49h shipped (#971)** (`H4-12`, `H4-16`, `H3-04`, `H3-06`, `H2-03`, `H2-04`, `H8-02`, `H6-06`, `H7-04` across `PhoneStage`, `PhonePlay`, `SettingsPanel`, `RemoteControl`, and touch controls); **49d shipped (#1006)** (`Randomise`/`Random look`, `Evolve`/`Evolve Speed`, `Look`/`Looks`/`Your saved looks`/`Save look`, `Video`, `Finger`, `Shaker`/`Shake`/`Rock`, `Hue Journey`, `Ri`/`Re`, `Song titles`/`Logo melt`/`Logo …`, `Motion` sheet/`Play`, `User` `Account` icon, `SwitchPill` toggles, `Cue` notes; `npm run lint`, `npm run sizes`, `npm run checks`, `npm run checkguard`, `npm run panelkinds` 21/21, `npm run panel` 273/273, `npm run desklayout` 72/72, `npm run desk` 48/48, `npm run glassstill` 28, `npm run layout` 86/86, `npm run switches` 1105/1105, `npm run phone` 392/392, `npm run draw` 76/76, `npm run myvideo` 13/13, `npm run remotemix` 22/22, `npm run feedbackpane` 11/11); **49c-2, 49i-guard (`npm run readable`), 49j-2 and 49l-guard (`npm run guidenames`) shipped together (#1040)**, 49e-2 shipped in #986; **49c-2b (Night Sea and Louche stills), 49i-guard-2 (`npm run readable` opens closed states, 52 walked) and 30c-6 (the phone's picked pad lit, `npm run switches` 1133/1133) shipped together**; 49i-guard-3 (type in states the walk cannot reach) open in §49; all twelve of 49a–49l shipped, ranked by show risk |
| 50 | Better code, a cleaner engine and a smoother plate, built by the agents (asked 2026-11-27) | [`50-agent-workflow.md`](docs/plan/50-agent-workflow.md) | 50a, 50c, 50e and 50f proposed, **50e-1 to 50e-3** (the display split into pass files, each look building only the variants it draws, the lean display stripped of what it cannot run: 376.9 → 118.3 KB on Classic, `npm run wgsl -- --time`) **shipped**, **50e-4** (the Air's Metal timing: lean 1.01 s against whole 2.11 s, the strip left on the main thread, the timing made unique past Metal's own cache) **shipped**, 50e-4b (the MacBook Pro's run), 50e-5 (warm Metal's cache after an update), 50e-6 (more gates) and 50e-7 (the split, timed first) open; 50h (the owner's new Mac as a second runner and GPU lane) cut into 50h-1 to 50h-6 on 2026-12-05, **50h-2's machine-named status** (`scripts/maclock.mjs` `status --json` and `filmLockStatus()` include `mac: { id, label, brand, model }`, 50h-2b open for external feeder/picker `mac:` header and check), **50h-5's per-Mac bars** (`scripts/macbars.mjs`: the MacBook Pro's own for `thick` and the jitter control) and **50h-7 to 50h-9c** (the setup script's start and re-registration, the probe busy with the deploy it replaces) **shipped**, 50h-9b open; 50d-0 (`npm run offthread`: WebGPU in a worker, its frames 1.2 ms late at the 95th under the page's load against 6.8–10.1 on the page) **shipped**, 50d-1 the worker's message shape agreed, **50d-5a** (the engine's own state made once outside React, `src/engine/state.ts`: one re-render of the plate's component 801 → 17 KB, `npm run enginestate`) **shipped**, **50d-5b** (the props the frame reads become `settings`, `desk` and `command` messages and the callbacks `event`s, `src/engine/inbox.ts`, still on the page) **shipped**, **50d-5c** (the effect's body one engine mount, `src/engine/mount.ts` `mountEngine(canvas, state, inbox, lends, host)`, the window, frame ask, pointer and debug report behind the page's host; component 110 → 83 KB) **shipped**, **50d-5d** (the helpers beside the stages: `src/engine/plate.ts` `makePlate(state, inbox)` with `palette.ts`, `gesture.ts`, `lay.ts`; the mount's lends 41 → 14; component 83 → 52 KB, a render 15.2 → 10.7 KB) **shipped**, **50d-5d-1** (the handle's acts, `src/engine/acts.ts` `makeActs(state, inbox, plate, page)`, the film's page parts in `components/plateFilm.ts`; component 52 → 29 KB) **shipped**, **50d-5d-2** (the sound handed over is the inbox's `ear`, the stage's flag a `staged` event: the page lends the acts only its voice and the film, the mount 12) **shipped**, **50d-5d-3** (the frame's ear the host's: a worker's reads the last `ear`) and **50d-5e** (the engine in a web worker behind `?engine=worker`: `src/engine/worker.ts`, `workerHost.ts`, `workerGlobals.ts`, the page's half `components/plateWorker.ts`; it draws and takes settings, the desk, acts, the ear and the pointer, `npm run engineworker` 9/9 in the cloud, lateness owed to the Mac) **shipped** as a first cut, **50d-5e-1** (the pointer in two halves, the page's own plate both joined by a call: the page's places each hand with the worker's pushed `shot` and sends `hands`, `hands.ts` keeps them; the `dom` replay gone) and **50d-5e-4** (the pad's wall point the page's pointer's map) **shipped**, **50d-5e-2** (the film, the poured video, a poured still and the mark as transferred bitmaps: the videos play on the page, their new frames sent each page frame) and **50d-5e-3** (the projector's and the checks' frame ask, `window.__chromaglassFrame`, answered by the worker) **shipped**, **50d-5b-4** (the pointer's lent tool through the inbox as a `desk` patch), **50d-5e-1d** (`engineworker`'s press on the closeup) and **50d-5e-6** (the ear's AudioWorklet posts to a worker's engine on a port of its own; before, a worker heard the ear only ten times a second) **shipped** 2026-12-14, 50d-5e-1b (the cover glass's press as an engine message, the owner's word), 5e-1c, 50d-5e-2b (the film's kind and the pour's frames as engine messages, the owner's word), 50d-5e-3b (a song render and the governor in a worker), -5, -6b/c/d (the bands each ear tick, a room's readings on the port, the second post's cost), -7 (the pinned back's answer, the Mac's lateness) and 5f (on by default) open, 50d-2 the move waits on 50c-7 (50c-1 to 50c-6 and 50c-2a moved: the pointer, debug, guards, governor, clocks, the fault state in `faults.ts` without setters, and the device start with its GPU state in one engine object, `gpu`; 50c-7's first stage, the renderer's draw, moved to `src/engine/frame/draw.ts`, and 50c-7b the step loop to `src/engine/frame/step.ts`; and 50c-7c that loop split by part into five modules beside it, `step.ts` 71 KB to 14 KB and none over 17 KB; 50c-7d's first stage, the fold before the steps and the magnet, moved to `src/engine/frame/fold.ts` and `magnet.ts` (2026-12-09), the rest of `renderFrame` open and **50c-7d-1** (the fold's three objects a frame made once: 432–465 → 224–288 B a frame) **shipped**, **50c-7d-2** (the bay read a hand cord's depth before turning it away: Classic 326 → 198 B a frame, Poster 230 → 70) **shipped**, **50c-7d-3** (a live setting cord's numbers read once and the picture folded on numbers: Classic's two cords 160 → 48 B a frame) **shipped**, **50c-7d-3a** (the layer folds on numbers via `PictureFold`: layer-1 cords 166 → 70 B a frame, §16a back look 346 → 96 B a frame; `eargc` check owed) **shipped**, **50c-7d-4** (the clocks and step count to `frame/tick.ts`) and **50c-7d-5** (the drain and clear to `frame/drain.ts`) **shipped**, **50c-7d-6** (the grid and the governor's rung to `frame/grid.ts`) **shipped**, **50c-7d-6b** (the chemistry and the room's and film's readings to `frame/chem.ts` and `room.ts`) **shipped**, **50c-7d-7** (the housekeeping and the plates' turning to `frame/house.ts`) **shipped**, **50c-7d-8** (the macro camera and its exposure to `frame/macro.ts`, what the frame is and the draw's hand-off to `frame/present.ts`) **shipped**, **50c-7d-9** (`renderFrame` whole to `frame/loop.ts`: the frame is one engine function) **shipped**, **50c-7d-10** (the loop's guard, draw gate and frame id to `frame/run.ts`) **shipped**, **50c-7d-11** (the run's clock from its host: a scheduler ref, the page's `requestAnimationFrame` the default; `npm run enginerun`) **shipped**, **50c-7d-4a** (sound learn's step with a learned rig 1,098 → 173 B a frame) **shipped**, **50c-7d-4b** (the clocks' own 1,803 → 487 B a frame render, 1,918 → 592 B live; `eargc` line = 50c-7d-4d) **shipped**, **50c-7d-4d** (the `eargc` line for the whole clocks: live 642, render's branches 610, render on the fixed clock 1,290 B a frame, three bars) **shipped**, **50c-7d-4c** (sound learn on the reading's song time in a render: 0 → 30 of 30 kicks and 15 of 15 snares, `npm run learn`) **shipped**, 50c-7d-4e (a render's fixed clock makes about 650 B a frame) open, with **50c-7c-1** (`stepRate` unread, dropped since `simStepS` gives `1 / stepRate`), **50c-7c-2** (`layMelody` hoisted once in `makeStepMusic`) and **50c-7c-3** (pre-bound `readCord` in `stepMusic.ts` and hoisted `computeRoom` in `stepMelodyAndVoices`), and **50c-7c-4** (`AreaHands.step` Map/iterator allocations cleared via `entries` + `stepGen` and reused `twins`) **shipped**, and **50c-7c-5** (`layColour` made once and a plain loop for the bass's press in `stepMusic.ts`, the two text checks repointed, `eargc`'s three music-step garbage lines) **shipped**, and **50c-7c-6** (`AreaHands.step` keys the cord list once and pools its acts) and **50c-7c-7** (`AreaHands.lay`'s disc a loop per target with `Math.sqrt`, the bloom's drops through one closure the hands own; Poster's nine hands 122,829 → about 1,420 B a step) **shipped**, **50c-7c-8** (a cord's numbers read once a list: Poster's following cords 649 → 409 B a step, all nine 1,425 → 527) **shipped**, 50c-7c-9 (the reading's box and the app's sink) open); **50b** (`npm run smooth`) shipped; **50g** (`npm run unused` and its first tidy: 46n's `activeMat` and lazy `chem`, 46i's `useFilmSense` state and `ControllerSurface` timer, `presetPick`, `FluidSimulation.visc`) shipped, 50g-2 open; 50i (nightly parity run), 50j-1, 50j-2 (`npm run fingerprints`) and 50k (the foreman's fingerprints and receipts) shipped, 50j-2's logic check shipped 2026-11-29, 50i-2–4 and the foreman's wiring of 50j-2 open; **50l** (the weekly mutation run, `npm run mutate`), **50m** (`npm run scorecard`, built under brief 50k), **50j-3** (`npm run culprit`: the merge behind a red on main), **50m-2** (`npm run lasting`: code still in place after 30 days, by lane), **50n** (`npm run readmes`) and **50o** (the owner's corrections become checks) shipped, 50l-1–3 and 50m-1 open; **50p** (no PR rots) open: the foreman's `owed-claude` label and the weekly salvage in place 2026-11-29; the closed-PR sweep the same day, with three rules (one PR across a re-carry, an Antigravity PR held by one owner, a draft idle a week back to its plan item), its lost work now plan items naming their branches (30a-3, 38h-13, 18a-13f, 23.17k, 19m-3, **50q** a second reviewer, parked); the PLAN.md hot spot open | 7 |
| 51 | Projectors that blend on the wall, and focus that moves (asked 2026-11-27) | [`51-layers-and-focus.md`](docs/plan/51-layers-and-focus.md) | 51a on two plates, 51b, 51c, 51c-2 and 51c-7 shipped; 51a-2 to 51a-6, 51b-2, 51b-3, 51c-3 to 51c-6, 51d–51h proposed; 51c-8 decided (the held lamp is the operator’s) | 15 |
| 52 | Light and lens as a photograph sees them (asked 2026-11-28) | [`52-photoreal-light.md`](docs/plan/52-photoreal-light.md) | **52-1** (the shared optics, `npm run optics`) and **52-2** (Light, a dial from Classic to unclipped light and one filmic finish, `npm run hdr`; 52-2e, the dither's hash in integers) and **52-2a** (Milk Marbling, Cyberpunk Neon, Soapy Mess and Crowd Plate rest at Light 1, `LOOKS_AB=lightModel npm run looks`) shipped, 52-2f (Foam Light's Light: checks at Light 0 & 1 shipped, Light 0 kept while `backfoam` E/F `0.176 > 0.06` rms at Light 1 and `foamoptics` B fail) open; ****52-3** (HDR and P3 on screens that have them, `npm run hdrscreen`, `npm run screenrange`) shipped, 52-3a to 52-3e open; 52-4 with 52-6** (one surface per layer, rays through it, `npm run surface`) shipped under Light = Physical, **52-4a** (bead domes and bubble caps in the surface, `npm run domesurface`) shipped (#1581), 52-4b to 52-4e found; 52-12 in threads; **52-11** (half precision and subgroups, `npm run gpufeat`) and **52-11b** (order-free 80-bit fixed-point projection plate mean) shipped, 52-11b-2 and 52-11c open; the 52-13 spike done (52-13a, 52-13b found); **52-13a-1** (the carries read each face once a step), **52-13a-2** (the surface's height as scalar `f32`), **52-13a-2b** (surfaceHeight reads `carryFaces` on a thin gap), **52-13a-3**, **52-13a-4** (`npm run substeps`) and **52-13a-2c** (`npm run substeps`, `npm run surfaceheight` (d): the surface's thin carry reads `carryFaces` and carries the oil with the pushes) shipped 2026-12-14, 52-13a-5 open; **52-13c** the Mac ray tracer and MetalFX denoiser built as a library (`npm run raytrace`) and **52-13d** it live in the Mac app as an opt-in (Rays and Rays Lamp, bright field by default, on the projector drawn by Metal), **52-13q** and **52-13w** (the rays' finish is the plate's, metered, its curve, encode and dimmer; the ring over the dish out of its own reflection) and **52-13l** (the rays frame what the plate frames) shipped, 52-13e to 52-13y open (52-13v the road to rays clearly better than the plate, then released); **52-9a** (Classic camera thin-lens defocus under Light Physical, `npm run thinlens`) shipped (#1612); **52-9c** (iris-shaped bokeh from `bladeCount`, `npm run irisbokeh` 4/4) shipped (#1608); **52-9d** lateral half and **52-9e** (the Classic camera's Abbe fringe and cos⁴θ fall-off under Physical, `npm run classiclens`) shipped (#1610); **52-2c** (Classic camera glare mip pyramid under Physical, `rgba16float`, `npm run glarelight` 5/5) shipped (this PR); 52-2b, 52-5, 52-7 to 52-10 next | 19 |

Also landed or in flight around these batches: the macro closeup's cells ride the paint
and stop shaking at 6x (#165, `npm run cellride`); the show's pipelines are built before
it opens, so a cold Mac no longer freezes for 6–19 s at the start (#164, `npm run
startup`), and draws with each of them once before it opens, so the first frames no longer
stop for a second or two either (#181); the magnet stays where the hand leaves it (#159).

## Sections

One file a section, cut between items into parts of 30 KB or less, so each part has room to grow under the 40 KB at which `npm run sizes` warns. A part that reaches it is cut again between items, and the new part named here.

Each file holds only open work; its closed items are in [`docs/plan/archive/`](docs/plan/archive/) under the same name. §2 (Lacing), §3 (Drops, not rings) and §7 (The room in the plate) shipped whole, and their files are there.

| § | Section | File | Items (a cut section) | KB |
|---|---|---|---|---|
| 0 | The dye a tool makes, and the deploys it is blocking | [`00-dye-tools.md`](docs/plan/00-dye-tools.md) |  | 15 |
| 1 | Sharp liquid, and pigment in it | [`01-sharp-liquid.md`](docs/plan/01-sharp-liquid.md) |  | 7 |
| 4 | Liquids that behave differently | [`04-liquids.md`](docs/plan/04-liquids.md) |  | 2 |
| 5 | Playing it: sound learn, shutter, and a look link | [`05-playing-it.md`](docs/plan/05-playing-it.md) |  | 8 |
| 6 | Render a song | [`06-render-a-song.md`](docs/plan/06-render-a-song.md) |  | 1 |
| 8 | The desk: the laptop is a control surface, not the show | [`08-desk.md`](docs/plan/08-desk.md) |  | 13 |
| 9 | Ferrofluid after the references | [`09-ferrofluid.md`](docs/plan/09-ferrofluid.md) |  | 21 |
| 10 | Playing like a show | [`10-playing-like-a-show.md`](docs/plan/10-playing-like-a-show.md) |  | 23 |
| 11 | The mixer | [`11-mixer.md`](docs/plan/11-mixer.md) |  | 12 |
| 12 | ChromaGlass in the App Store and Google Play | [`12-app-stores.md`](docs/plan/12-app-stores.md) |  | 39 |
| 13 | ChromaGlass in popular VJ software | [`13-vj-software.md`](docs/plan/13-vj-software.md) |  | 19 |
|  | (continued) | [`13-vj-software-2.md`](docs/plan/13-vj-software-2.md) | The native Mac app | 21 |
|  | (continued) | [`13-vj-software-3.md`](docs/plan/13-vj-software-3.md) | The Mac app on Metal | 26 |
|  | (continued) | [`13-vj-software-4.md`](docs/plan/13-vj-software-4.md) | 13-native-6b-12 on | 26 |
|  | (continued) | [`13-vj-software-5.md`](docs/plan/13-vj-software-5.md) | Windows, 13.8 | 21 |
| 14 | The show at the gig: hearing, timing, speed and the picture on the wall | [`14-show-at-the-gig.md`](docs/plan/14-show-at-the-gig.md) | 14a–14r | 33 |
|  | (continued) | [`14-show-at-the-gig-2.md`](docs/plan/14-show-at-the-gig-2.md) | 14s–14ae-5 | 32 |
|  | (continued) | [`14-show-at-the-gig-3.md`](docs/plan/14-show-at-the-gig-3.md) | 14af, 14ad–14ag-4 | 6 |
| 15 | Every tool on every liquid | [`15-tools-on-liquids.md`](docs/plan/15-tools-on-liquids.md) | 15a–15h | 35; 15g-17, a pocket and a bead move only with the liquid and a pop is a curl-free sink, and 15g-18, a press turns nothing, **shipped** 2026-11-21 (`npm run bubblephysics`, `npm run tools`); **15b-blow, 15g-2 (still Blow stagnation dimple via `breathDimple`/`pressBowl`, no thin-gap `blowDye`/`blowPhase`), 15b-remote (`src/lib/remoteHands.ts` continuous Finger velocity), 15g-9 (`stirAlongMove` retired), 15f (`fingerDrag` `oilPressAfter` gate), 15d GPU `dyePress`, 15e-6 and 15e-7 (remote Finger strength & held Blow straw bubbles) shipped** (`pq-hands`, `15b-inside` measured & open) |
|  | (continued) | [`15-tools-on-liquids-2.md`](docs/plan/15-tools-on-liquids-2.md) | 15k | 2 |
| 16 | Many plates: each projector its own source (rig-plan R1) | [`16-many-plates.md`](docs/plan/16-many-plates.md) |  | 6 |
| 17 | Hear the set ahead, from files | [`17-hear-ahead.md`](docs/plan/17-hear-ahead.md) | 17a–17h | 13 |
| 18 | The physics under the look: where the plate imitates a result instead of simulating it | [`18-physics.md`](docs/plan/18-physics.md) | 18a–18b-8 | 25 |
|  | (continued) | [`18-physics-2.md`](docs/plan/18-physics-2.md) | 18b-9–18l-6 (**18l-5**, **18l-6** shipped) | 38 |
|  | (continued) | [`18-physics-3.md`](docs/plan/18-physics-3.md) | 18l-1–18m-5c (**18l-2, 18l-7** shipped; **18l-3** 4.0 ceiling dropped, **18l-3b** 0.35 floor open; **18l-8a** gap-depth shipped, **18l-8b, 18l-8c** open) | 10 |
| 19 | The checks, the build and the plan itself | [`19-checks-build-plan.md`](docs/plan/19-checks-build-plan.md) | 19a–19k-20 | 28 |
|  | (continued) | [`19-checks-build-plan-2.md`](docs/plan/19-checks-build-plan-2.md) | 19l–19aa-8 | 22 |
|  | (continued) | [`19-checks-build-plan-3.md`](docs/plan/19-checks-build-plan-3.md) | 19aa-9–19ak-2 | 62 |
|  | (continued) | [`19-checks-build-plan-4.md`](docs/plan/19-checks-build-plan-4.md) | 19al-1–19ap-5, 19ak-38 (a, b, d-1, d-2 in part, d-2d, d-2e, d-2f, d-2g, e, f, g shipped; c, d-2b, d-2c, h, i open), 19ak-39 (a-1, a-2, a-4 shipped; a-3 the owner's 36a-3; b open), 19ak-40 (a, c, d, darkfield's b shipped; f fifth Mixer line fixed; b, c-2, e, f otherwise and g open), 19ak-41 (the 12-07 PR salvage) shipped, 41a open, 19ak-60 (the 12-14 PR salvage) shipped, 19ak-64 (main's reds at c13a98e/f05739c: a dropwindow's stand-in plate and b Foam Optics' bound shipped; c splitcarry old plate on the MBP, d thick's species cost on the Air, e drawwall's control open), 19ak-63 (main's reds from 47z-1d's insoluble oil: a rimdye's dish in an oil mist shipped; b oilpace's lab witness owed, 53-3d-1; d 53-3d's oil checks owed a re-read), 19ak-61 (main's reds at e329863: b nolight 13 shipped (the owner's card); a litstage on Foam Light shipped as 36a-3, the owner chose foam walls as bodies; c smear's bound shipped in #1588), 19ak-62 (main's reds at 6342749: a Chromium landscape takes asked for no frame, b dropwindow names the resting feed drop, c lab bounds (alcohol in lab40) shipped; d filmhold oil, e regrid oil, f renders, g oilride past a bubble, h engineworker, i smear split open), 19ak-42 (main's foam reds from #1319: a, b, c shipped; d open), 19ak-43 (main's Mac reds on both Macs: a, b, c, c-2, e, f, i, j, m shipped; h closed (green since); d found (stays red until 53-3h, the owner's call); c-3, g, j-2 (MBP), k, l open; g found: two App renders per grid step-down, g-2 next), 19ak-44 (main's reds from the Logo Reveal and the touch chords: a to e shipped), 19ak-46 (main's reds after the music ride and the December films: a shipped; b a one-run slip; c GitHub's Mac only, read with 19ak-45; d eargc fold on Classic since #1385 met #1399, fixed by #1406; ~~e~~ desktop NDI out red when the VM's plate engine never starts shipped in #1427), 19ak-47 (gridiso's ring red after the third-order carry #1411: a shipped (the owner's card), the check's ring laid anti-aliased, bar kept; b the width bar set again on the smooth ring, the owner's; c lesson for carry briefs), 19ak-48 (main's reds from the soap and beat PRs: a soapbreak, c bassboost (Bass Boost reaches the kick squeeze) shipped; b the physics soap line read as the soap check reads it (the owner's card) shipped; d submits' liquid pours a submit each, open; e bubbleround and grating owed), 19ak-49 (main's device-lost reds from the bubble PRs: a shipped (the view decode as vectors, the whole display builds again); b projectors line 6 read as the owner chose (B's light passes untouched) shipped; c the Air's held harness port, a leftover qa server, taken up by 19ak-50), 19ak-50 (the Air's Mac shards blocked by a harness server CI left listening: a macports.sh stops CI's own leftover, b checks.mjs signals a check's whole tree, shipped; c Air confirmation shipped (pid 51391 stopped on 12-11); d two sessions' old servers on the Air noted), 19ak-51 (main's reds at 5cefa65 once the Air's shards ran: a leandisplay lacing (18l-8a's unwritten gap) shipped; b surface (f) read the depth shades, c bodies after the PPM carry, d grating after 12-09, g pools exit hang open; e, f, h known), 19ak-53 (Physical looks drew black from #1533's clear of a buffer made without COPY_DST: shipped), 19ak-57 (main's lab parts cut at 25 again: a shipped (garden and satellites split, 36 lab parts, each lab check's minutes and an 18-minute part room in `npm run checks`); a-2 the new minutes read off main shipped with 19ak-59 (the logo reveal's 14 to re-read), a-3 checks near the bound alone, b one-run lines, c the Mac's open past its room (neonmix) open), 19ak-59 (main's reds after the repack: bubbleround's oil ring from 38h-18b fixed (eight samples across the band), the logo reveal's stale pad read fixed and its timeout, soapheap's timeout; b album Go line on the MacBook Pro, c lone parts at the bound open) | 21 |
|  | (continued) | [`19-checks-build-plan-5.md`](docs/plan/19-checks-build-plan-5.md) | 19ak-50 on (main's reds sorted 19ak-50 to 19ak-64 and their follow-ups); cut out of part 4 on 2026-12-22 when the fold took it past 100 KB | 19 |
|  | (continued) | [`19-checks-build-plan-6.md`](docs/plan/19-checks-build-plan-6.md) | 19ak-3–19ak-34; cut out of part 3 on 2026-12-23 when the fold took it past 100 KB | 22 |
| 20 | Lace and holes: a pale film torn open over colour | [`20-lace-and-holes.md`](docs/plan/20-lace-and-holes.md) |  | 19 |
| 21 | Looks after painters | [`21-painters.md`](docs/plan/21-painters.md) |  | 3 |
| 22 | Spin the plate | [`22-spin.md`](docs/plan/22-spin.md) |  | 8 |
| 23 | Selling it: the site free, the app paid | [`23-selling.md`](docs/plan/23-selling.md) | 23.1–23.10e | 21 |
|  | (continued) | [`23-selling-2.md`](docs/plan/23-selling-2.md) | 23.15–23.21 | 21 |
| 24 | Modular rigs: patch the rack into the liquid | [`24-modular-rigs.md`](docs/plan/24-modular-rigs.md) |  | 10 |
| 25 | Areas of interest: several places on one plate | [`25-areas.md`](docs/plan/25-areas.md) |  | 13 |
| 26 | A reaction that prints: Turing stripes in black and white (proposed 2026-10-05) | [`26-turing-print.md`](docs/plan/26-turing-print.md) |  | 8 |
| 27 | Every control does something you can see | [`27-controls-you-see.md`](docs/plan/27-controls-you-see.md) |  | 33 |
| 28 | Preset palettes: the looks refreshed for what the plate does now (2026-10-10); ~~28i-8~~ the six looks the real dye mixing left bad, re-tuned on their own dials, shipped (`npm run soundpatch`, `samelook`) | [`28-preset-palettes.md`](docs/plan/28-preset-palettes.md) | 28a–28h | 20 |
|  | (continued) | [`28-preset-palettes-2.md`](docs/plan/28-preset-palettes-2.md) | 28i–28l | 21 |
| 29 | The closeup's ferrofluid drop: a bead dragged through dye (asked 2026-10-11); 29c-13 the rim carry reads the body's fitted flow, half the kick's pull gone, the press held (2026-11-29) | [`29-ferro-drop.md`](docs/plan/29-ferro-drop.md) |  | 17 |
| 30 | Shaping the sound and the MIDI: what Imaginando's VS rig showed (2026-10-11) | [`30-sound-and-midi.md`](docs/plan/30-sound-and-midi.md) | **30a-3** (a kick on a frame with no solver step reaches the next step; the patch bay's strips draw only on screen; #546's re-carry) shipped 2026-12-05; 30a-4 (the patch bay re-renders off screen) open | 12 |
| 31 | Optics and the wall: what Boris FX Continuum showed (2026-10-11); polarised light (31p); the surface traced, not drawn from the dye (31s); ~~31f-1~~ one lens model (`src/lib/lens.ts`, camera real mm height, Abbe V, Brown–Conrady, cos⁴θ×pupil, `'classic'` bit-identical) shipped (this PR, check owed); ~~31f-2~~ projector Lens Types (Fast, Dome fisheye, Vintage singlet, Prism attachment), ~~31f-3~~ camera Lens Types (Macro 1:1, Petzval swirl, Anamorphic 2×, Tilt-shift), ~~31f-4~~ the picker and dials (`lensType`, `lensFNumber`, `lensDistortion`, `lensDispersion`, `prismAngle`) on desks, phone, remote, MIDI and presets, and ~~31f-4b~~ all ten on the picker, each on its own pass, shipped together (`npm run lenstypes`); 31f-3b (the camera types drawn in the lab) open; ~~31s-2~~ light traced through the surface to the wall shipped (`npm run caustics`, with ~~31s-1a~~), 31s-2b to 31s-2e open, ~~31s-2f~~ the trace rounds the same on every GPU shipped, ~~31s-2g~~ the trace's path at full precision shipped, 31s-2h (nolight 13 on the Mac) open; ~~31s-8~~ the flower's second life (each tap its cell's mean, films refuse a flower build) shipped (`npm run flower`), ~~31s-14~~ the gate's blind control after 38u-10 shipped, 31s-9, 31s-10, 31s-11 (the gate calls a vite server old), 31s-12 (the gate times out in a busy film queue) and 31s-15 (.z below a half float at the real index) open | [`31-optics-and-wall.md`](docs/plan/31-optics-and-wall.md) |  | 16 |
| 32 | The soap film: a draining film seen in reflection (asked 2026-10-18) | [`32-soap-film.md`](docs/plan/32-soap-film.md) |  | 15 |
| 33 | Bubbles and the closeup, per liquid (asked 2026-10-19) | [`33-bubbles-closeup.md`](docs/plan/33-bubbles-closeup.md) | 33f motion **shipped** (`npm run bubbleliquid` 9/9); 33b-5 (the air held at a hole's whole drained rim) **shipped** (`npm run holeline`); 33q-1 (the Beads dial is oil) **shipped**; 33q-4 (air only in looks made for it) **shipped** (`npm run lookair` 7/7); 33c, 33d, 33f-2..4, 33q-2, 33q-3, 33q-5 open; 33i (the camera dials drawn with Lens off, #435 and #592) parked by the owner's choice | 12 |
| 34 | What Photism showed: the page and the app (asked 2026-10-22) | [`34-photism.md`](docs/plan/34-photism.md) |  | 19 |
| 35 | Clear controls: on reads on, one name for one thing (asked 2026-10-24) | [`35-clear-controls.md`](docs/plan/35-clear-controls.md) |  | 10 |
| 36 | What the analog operators could not do (researched 2026-10-27) | [`36-analog-operators.md`](docs/plan/36-analog-operators.md) |  | 13 |
| 37 | Marketing and social media, and the weekly album show (asked 2026-10-29) | [`37-marketing.md`](docs/plan/37-marketing.md) |  | 45 |
| 38 | Realism audit: what still imitates, after §18 (asked 2026-10-30) | [`38-realism-audit.md`](docs/plan/38-realism-audit.md) | 38a–38u-16 | 61 |
|  | (continued) | [`38-realism-audit-2.md`](docs/plan/38-realism-audit-2.md) | 38v–38w | 20 |
| 39 | Feedback from inside the app (asked 2026-10-30) | [`39-feedback.md`](docs/plan/39-feedback.md) |  | 2 |
| 40 | Specs for the thin items, part 1: the frame budget, the gig and the desk (written 2026-11-01) | [`40-specs-frame-gig-desk.md`](docs/plan/40-specs-frame-gig-desk.md) |  | 25 |
| 41 | Specs for the thin items, part 2: sound and beat, many plates, the fluids (written 2026-11-01) | [`41-specs-sound-plates-fluids.md`](docs/plan/41-specs-sound-plates-fluids.md) |  | 28 |
| 42 | What Liquid Light Lab's tutorials and gear showed (asked 2026-11-07) | [`42-liquid-light-lab.md`](docs/plan/42-liquid-light-lab.md) |  | 13 |
| 43 | Visuals for a musician's release (asked 2026-11-07) | [`43-release-visuals.md`](docs/plan/43-release-visuals.md) |  | 12 |
| 44 | A person's AI assistant plays the show (asked 2026-11-07) | [`44-assistants.md`](docs/plan/44-assistants.md) |  | 33 |
| 45 | The moiré pack: printed sheets on the stage, sold as an art pack (asked 2026-11-03) | [`45-moire-pack.md`](docs/plan/45-moire-pack.md) |  | 8 |
| 46 | The quality and efficiency hunt: a faster opening, no dropped frames, the look kept (asked 2026-11-09) | [`46-quality-efficiency-hunt.md`](docs/plan/46-quality-efficiency-hunt.md) | 46-0 the guards **shipped** (`npm run samelook`, `openingtime --bar`); 46-4 **shipped** (`samelook` bundle control reads esbuild metafile inputs' bytes); 46a **shipped**; 46e, the plate's misses judged in steps at 120 Hz, **shipped** (`npm run rungs` 155/155; Poster's skipped steps at 120 Hz 1135 → 0, at 165 Hz Classic's 1275 → 0), 46e-3 replayed, 46e-4 (120 steps a second on a 120 Hz screen, `npm run halfstep`) and 46e-5 (Poster at 144 Hz skips 43–44 → 0, the step carried) **shipped**, 46e-7 (the frame loop's tools, Evolve's dice and clocks a second at 120, `npm run toolrate`) **shipped**, 46e-7b (the same at thirty, and the solver's own pushes held as speeds, `npm run pushrate`) **shipped**, 46e-7c (the music's air a chance a slug, `npm run toolrate`: 0.93 a second at 30, 60 and 120, was 1.82 / 0.91 / 0.42) **shipped**, 46e-7e (thirty's dt ceiling 0.05 → 0.1 a step: full Speed's pace a second at thirty 0.50 → 1.00 of sixty's, `npm run pushrate` line 5, `halfstep`) **shipped (#1600)**, 46e-7e-3 (the carries' cap a distance a sixtieth: on the lab's rocked Classic at 256² and thirty, capped steps 30/30 → 0/30, `npm run carrycap` line 9) **shipped (#1615)**, 46e-7e-7 (the glass's drift taken out of the carries as a distance a sixtieth, and the slide a speed at every rate: thirty's fastest face 3.55x → 1.90x sixty's at 128², 3.11x → 1.96x at 256², `npm run driftrate`) **shipped (this PR)**, 46e-7e-5 and 46e-7e-4 (the thin gap read a stored subnormal velocity back as zero, so a slow flow never came to rest: one rounding for both, `pushrate` line 1 120/60 1.311 → 1.002 with its hand unchanged, `npm run halfstore`) **shipped (this PR)**, 46e-6, 46e-7e-2 (the Air's read), 46e-7e-5b (the Mac's half of halfstore), 46e-7e-6 (carrycap lines 2 and 3), 46e-7e-8b (the Macs' rung under a slide) and 46e-7f (a hand's push on the old plate) open, 46e-7e-8 (the glass's drift taken out a distance on the plate, eight cells of 128² a sixtieth, not eight cells on every grid: at 384² with the glass at 17 cells a sixtieth every step capped → none, 33 → 14 substeps; 512² at the dials' top 19.5 → 12.3, `npm run driftrate` line 4) **shipped (this PR)**; 46r, one args name one value a step, **shipped** (`npm run argnames`), and 46r-1, the step's `sim` uniform written once (19 → 11 writes, no submit sees two values) **shipped**; 46b H2c-5, H2c-8 **shipped**; 46b- the audit of 2026-11-13: 46f (the ear's view and the clock out of the shell), 46g (liquids carried only once poured), 46k (`dyeDisperse` gated on its own coefficients), 46m (Tank and boil prepared off the frame), 46i's `useFilmSense` state and `ControllerSurface` timer (50g) and 46n's `activeMat` and lazy `chem` (50g) **shipped**, 46s not built (its premise fails: the lamp heats the plate every step), 46j's first three call sites (`npm run eargc` 14/14) and `fillPlateUniforms` (`53-13`: `42,184.8 → 1,971.5 B/call`) **shipped**, 46p **shipped** (`301` → `0` snapshots and `7.07 MB` → `0` B over 30 s idle; `234.8 KB/s` → `848 B/s` with one remote), 46n's readback and probe in the frame's own submit **shipped** (`npm run submits`), 46h (`#1203`), 46h-2 **shipped** (`deskmemo` section scan `30/30 sections, 275 claimed reads`, `12 → 0` unlisted), 46w resolved (`498` → `503` via `18d-6` `holdSoftStep`, then `503` → `229` via `H2c-1b`; `H2c-5` green at `229 <= 500`), 46w-2 **shipped (this PR)** (`H2c-3` `194 → 193` thin dispatches, `129 → 128` direct + `65` indirect; `encode` `22/22`, `classichand` `7/7`), 46t (the checks 46f and 46g owed: the room readout alive, a poured liquid travels with the flow on all three carries, the pressed carry counted, mounts counted; `renders`, `liquidsgpu`, `encode`) **shipped**, 46t-1 **shipped (#1614)** (`RoomReadout` selects primitives `10.0/s → 1.0–2.0/s` renders; `SettingsPanel` `drawsEngine` gated on `shown('simulation')`, `Settings on Sound` work `1161/s → 11–12/s` laptop, `1154/s → 1–2/s` phone), the rest of 46i, 46n (46n-b to 46n-d) and 46j, 46l and 46q open | 18 |
| 47 | The closeup as a macro photographer films liquid (asked 2026-11-11) | [`47-macro-photography.md`](docs/plan/47-macro-photography.md) | 47a–47z | 51 |
|  | (continued) | [`47-macro-photography-2.md`](docs/plan/47-macro-photography-2.md) | 47p–47q | 38 |
| 48 | Ideas: more compelling visuals from real phenomena (brainstormed 2026-11-21; second pass 2026-11-27, 48s–48z) | [`48-ideas-visuals.md`](docs/plan/48-ideas-visuals.md) |  | 23 |
| 49 | Usability against Nielsen's ten heuristics: undo, fit, one name for one thing (asked 2026-11-26) | [`49-usability-review.md`](docs/plan/49-usability-review.md) | 49a–49l (~~49a~~ **shipped (#964)**, 49c **shipped (#963)**, 49g **shipped (#970)**, 49k **shipped (#982)**) | 24 |
| 51 | Projectors that blend on the wall, and focus that moves (asked 2026-11-27) | [`51-layers-and-focus.md`](docs/plan/51-layers-and-focus.md) | 51a on two plates, 51b, 51c, 51c-2 and 51c-7 shipped; 51a-2 to 51a-6, 51b-2, 51b-3, 51c-3 to 51c-6, 51d–51h proposed; 51c-8 decided (the held lamp is the operator’s) | 15 |
| 52 | Light and lens as a photograph sees them (asked 2026-11-28) | [`52-photoreal-light.md`](docs/plan/52-photoreal-light.md) | **52-1** (the shared optics, `npm run optics`) and **52-2** (Light, a dial from Classic to unclipped light and one filmic finish, `npm run hdr`; 52-2e, the dither's hash in integers) and **52-2a** (Milk Marbling, Cyberpunk Neon, Soapy Mess and Crowd Plate rest at Light 1, `LOOKS_AB=lightModel npm run looks`) shipped, 52-2f (Foam Light's Light: checks at Light 0 & 1 shipped, Light 0 kept while `backfoam` E/F `0.176 > 0.06` rms at Light 1 and `foamoptics` B fail) open; ****52-3** (HDR and P3 on screens that have them, `npm run hdrscreen`, `npm run screenrange`) shipped, 52-3a to 52-3e open; 52-4 with 52-6** (one surface per layer, rays through it, `npm run surface`) shipped under Light = Physical, **52-4a** (bead domes and bubble caps in the surface, `npm run domesurface`) shipped (#1581), 52-4b to 52-4e found; 52-12 in threads; **52-11** (half precision and subgroups, `npm run gpufeat`) and **52-11b** (order-free 80-bit fixed-point projection plate mean) shipped, 52-11b-2 and 52-11c open; the 52-13 spike done (52-13a, 52-13b found); **52-13a-1** (the carries read each face once a step), **52-13a-2** (the surface's height as scalar `f32`), **52-13a-2b** (surfaceHeight reads `carryFaces` on a thin gap), **52-13a-3**, **52-13a-4** (`npm run substeps`) and **52-13a-2c** (`npm run substeps`, `npm run surfaceheight` (d): the surface's thin carry reads `carryFaces` and carries the oil with the pushes) shipped 2026-12-14, 52-13a-5 open; **52-13c** the Mac ray tracer and MetalFX denoiser built as a library (`npm run raytrace`) and **52-13d** it live in the Mac app as an opt-in (Rays and Rays Lamp, bright field by default, on the projector drawn by Metal), **52-13q** and **52-13w** (the rays' finish is the plate's, metered, its curve, encode and dimmer; the ring over the dish out of its own reflection) and **52-13l** (the rays frame what the plate frames) shipped, 52-13e to 52-13y open (52-13v the road to rays clearly better than the plate, then released); **52-9a** (Classic camera thin-lens defocus under Light Physical, `npm run thinlens`) shipped (#1612); **52-9c** (iris-shaped bokeh from `bladeCount`, `npm run irisbokeh` 4/4) shipped (#1608); **52-9d** lateral half and **52-9e** (the Classic camera's Abbe fringe and cos⁴θ fall-off under Physical, `npm run classiclens`) shipped (#1610); **52-2c** (Classic camera glare mip pyramid under Physical, `rgba16float`, `npm run glarelight` 5/5) shipped (this PR); 52-2b, 52-5, 52-7 to 52-10 next | 19 |
|  | (continued) | [`52-photoreal-light-2.md`](docs/plan/52-photoreal-light-2.md) | 52-4b to 52-9: the back plate and the camera through the surface, the Faraday lens law, lights as objects, spectral colour, caustics (52-8 and its follow-ups), the physical lens | 19 |
|  | (continued) | [`52-photoreal-light-3.md`](docs/plan/52-photoreal-light-3.md) | 52-10 on: sensor and time, 52-11 precision, 52-12, the 52-13 ray tracer and its follow-ups; cut out of the first file 2026-12-22 when the fold took it past 100 KB | 19 |
| | QA list: what the owner found playing it | [`qa.md`](docs/plan/qa.md) | ~~QA-33b-1~~ (Lens gating & Tank help) **shipped (this PR)**; QA-33b-2 **shipped (#1040)**; QA-33b-5 **shipped (this PR)**; ~~QA-33b-3~~ (Magnet Garden flattened) **shipped (re-carried #1119)**, QA-33b-3b and 3c open | 5 |
| 53 | Speed, then visuals: one order for the solver and the picture (asked 2026-11-29) | [`53-speed-then-visuals.md`](docs/plan/53-speed-then-visuals.md) | The sizes, the three budgets, stage A (steps 53-1 to 53-7: fix the flow and measure; stages B and C, the step cheap and right and every machine's grid, are in the third part); 53-2 and 53-3 shipped 2026-11-29; 53-5 P1, P2 (`53-5d`), and P4 (`53-5f`) measured 2026-12-06 (53-5e open); 53-5b measured 2026-12-06 (53-5b-2 built 2026-12-09: 11 ms at 60 Hz and sixty steps; 53-5b-3 open); 53-8's scalar state (`52-13a-2`), surface carry (`52-13a-2b`), and ferrofluid faces (`52-13a-6` `phaseFaces`) shipped 2026-12-06 (`52-13a-2c` check shipped 2026-12-14; `52-13a-5` counter trace, and pass fusion / half precision open); 53-13 `fillPlateUniforms` (`46j`) shipped (`53-13-1` shipped (#1278), `53-13-1b` `BandRange.read` shipped, `53-13-1c` `eargc` owed; `53-13-2` shipped (#1289), `53-13-2b` shipped, `53-13-2c` `eargc`/`screenrange` owed; `53-13-3..4` open) | 67 |
|  | (continued) | [`53-speed-then-visuals-2.md`](docs/plan/53-speed-then-visuals-2.md) | Stages D to H (steps 53-14 to 53-29: the picture, in one order), the slots, the physics queue's table, what was left out | 22 |
|  | (continued) | [`53-speed-then-visuals-3.md`](docs/plan/53-speed-then-visuals-3.md) | Stages B and C (steps 53-8 to 53-13b: the step cheap and right, every machine's grid); cut out of the first part 2026-12-18 | 39 |
| 54 | The show cannot stop: the gig, the instrument, the Mac app and selling (asked 2026-11-29) | [`54-gig-instrument-product.md`](docs/plan/54-gig-instrument-product.md) | 54r-0 (the rehearsal show, 2026-12-30, dated; moved from 12-13 on 2026-12-08), 54r-0b (the launch show in the native app, 2027-01-19), 54r-0c (the stand-by card played on the stream by the app, shipped 2026-11-29; 54r-0c-2 open), 54r (Wave 1 back on top), 54i (timing); none started | 17 |
|  | (continued) | [`54-gig-instrument-product-2.md`](docs/plan/54-gig-instrument-product-2.md) | 54n (the Mac app), 54p (the store's move), 54h (the plan), 54x (ideas); none started | 14 |
| 55 | The UI red-teamed by a performer and a researcher: show safety, the first visit, the phone, the Mac apps (asked 2026-12-05) | [`55-ui-red-team.md`](docs/plan/55-ui-red-team.md) | 55-2 to 55-46 (55-36 on: where the controls sit, seen on the Mac), ranked and placed beside the work they belong with (stages R, M, I, L, 54i-10 and the line beside the stages); 55-1 not doing and 55-10, 55-33, 55-34 chosen (the owner, 2026-12-05); 55-35 parked | 36 |
| 56 | Vortex rings: smoke rings in the liquid, a tool on every look then a look of its own (asked 2026-12-06; the owner's go puts it ahead of the launch focus) | [`56-vortex-rings.md`](docs/plan/56-vortex-rings.md) | 56-1a the Rings tool and 56-1b the Vortex Rings look shipped, then **on hold** (the owner, 2026-12-06): 56-1k took the look out of the app (#1267) and the tool too **(this PR)**; 56-1c to 56-1j wait | 8 |
| 57 | The liquid rides the music: hands on the beat, every look answering it (asked 2026-12-10) | [`57-ride-the-music.md`](docs/plan/57-ride-the-music.md) | 57-1 to 57-3 shipped; 57-12 the press back on the bass's level (the silent looks keep the kick squeeze), 57-13 maclock's wall-clock timeout and 57-14 Splodascope's press at 0.5 and 57-16 the press down with the kick shipped; 57-15 Night Sea's last gap, 57-17 the squeeze longer than a beat, 57-18 the hits on the predicted beat live, 57-19 Classic's motion drowning its beat; 57-4 the beat-lock check, 57-5 to 57-10 the weak hands, 57-11 the fade bar on gated cords | 8 |
| 58 | Two scales: Regular and Macro, a short zoom in each (asked 2026-12-22) | [`58-two-scales.md`](docs/plan/58-two-scales.md) | 58-1 the switch and short zoom on today's engine (Antigravity), 58-2 the dish size per solver, 58-3 Macro's own finer solver, 58-4 the closeup's exposure, 58-5 Macro's zoom over its own field; none started | 5 |
| 59 | Amazing visuals: an eval to climb, blind duels against a bar (asked 2026-12-22) | [`59-amazing-visuals.md`](docs/plan/59-amazing-visuals.md) | 59-1 the baseline round shipped, 59-2 the first climb, 59-3 the launch show's looks at level 1, 59-4 the owner's own bar; 59-5 strangers dropped; the process and goals in `docs/amazing.md` | 3 |

## Not doing

- **Automatic song identification (Song ID), for now.** Retired on 2026-11-27 at the
  owner's word ("we aren't using the automatic song identity detection really"): the
  paid lookup and its Worker, the local matcher, its index and the fingerprints a song
  map made. A song is named by hand (the Track panel's tag, Listen's Name it, the
  assistant's `listen`), and everything that follows a named song works as before. The
  code and its checks are in `archive/song-id/`, whose README says how to bring it back.

- **Kaleidoscope, tiling, tunnel, halftone, posterize, solarize.** Warps of a picture.
  They are what every VJ tool already offers and they would erase the plate's identity.
- **A built-in drum machine.** Reacting to a synthesized beat is fine for rehearsal,
  but you perform with a band, and the music file player already covers practice.

- **From the 2026-11-29 research, with reasons** (§53 and §54 have each in full): a learned
  closure for fine detail, tears of wine, a true 3D tank, APIC and impulse PIC, lattice
  Boltzmann, neural pressure solvers, a full Metal port of the solver, a megakernel of
  persistent threads, a WebGL port of a lighter solver, live source separation, a hot-spare
  second laptop, camera hand tracking as a percussive input, WebTransport for the remote, and
  WebGPU's compatibility mode as a port, Chrome's built-in Prompt API as something the app
  depends on, bindless textures and subgroup matrices before they ship in the engines we
  use, a learned upscaler on the web, generative upscalers and frame interpolation for the
  films, paid compute for hosting models, and any model or code under a non-commercial or
  copyleft licence (madmom, Essentia, MERT, FluidX3D, Splash, RMBG-2.0, anything under the
  S-Lab licence, a stem separator trained only on MUSDB18).
- **Further flash-guard work, for now** (the owner, 2026-11-29): the guard lands as built
  and a warning at the start of a show stands in for a safety claim (54r-5); 14r-2, 14r-3,
  14r-5 and 14r-6 (written into §14 by PR #1151) stay, parked.

## What comes next

"Now" and "The order from here" at the top of this file (2026-11-29). They replace the
sprint list of 2026-11-21 and stand over the waves of 2026-10-04, which stay as the ledger.
The shipped batches are in `docs/plan-shipped.md` and `docs/plan/archive/`.

## Operating rules

- A sandbox has no GPU worth the name, so a WebGPU fallback adapter classifies as
  `software` and gets one 256² rung. Every look is still judged on the Mac's GPU before
  the next batch starts.
- One Mac session at a time, committing from a worktree, never while a show is
  running: two sessions in one checkout have already trodden on each other's server
  and files.
- Every new setting is MIDI-learnable, reachable from the phone, and defaults to the
  current behaviour so a preset made today still looks the same tomorrow.
- Every dial runs from very gentle to very extreme (the owner, 2026-10-31: "very gentle
  options and very extreme options ... a general principle for all dials"): its first step
  barely there, its top past nature, the physics at the core either way. Bubble Melt
  (38b-2) is the first built to it; an audit of the rest is its own thread.
- Every feature ships its phone version in the same PR, not after (the owner, 2026-09-27).
- This plan is kept current: every PR that ships a batch step marks it shipped,
  and anything found along the way that should be fixed or added goes in as an item,
  in the batch it belongs to or a new one (the owner, 2026-09-27). Since 2026-12-17 (50s)
  it does both in its own log entry under `docs/plan/log/`, which the plan run folds in daily.
- The repository is public, so it names no one: "the owner", not a name, email or
  machine (2026-09-27). Squash-merge commits made on GitHub still carry the merging
  account's email unless that account keeps its email private in GitHub's settings.
