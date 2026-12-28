# ChromaGlass plan

This file is the index of the plan: a summary and the principles, "Now" (the ranked list), the
order from here, where each section stands, and the rules. The ledger of every item (the waves
and the running order) is in [`docs/plan/ledger.md`](docs/plan/ledger.md) and
[`docs/plan/ledger-running-order.md`](docs/plan/ledger-running-order.md). Each section is a file of its own under [`docs/plan/`](docs/plan/),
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
waves and the running order (`docs/plan/ledger*.md`) and the sections below are the ledger; "Now" and "The order from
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
- **Native risks, ranked (2026-12-24).** The ranked list, and the native app's open work grouped under the risk it closes,
  are in [`docs/plan/60-native-app.md`](docs/plan/60-native-app.md). Tier N is taken in that order, not by id.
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

## The sprint, the waves and the running order: the ledger

The sprint list of 2026-11-21, the order of work's waves and the running order are in
[`docs/plan/ledger.md`](docs/plan/ledger.md) and [`docs/plan/ledger-running-order.md`](docs/plan/ledger-running-order.md).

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
|  | (continued) | [`38-realism-audit-3.md`](docs/plan/38-realism-audit-3.md) | smaller items, 38u, 38x |  |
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
|  | (continued) | [`47-macro-photography-3.md`](docs/plan/47-macro-photography-3.md) | 47v–47z |  |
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
| 60 | The native Mac app: one home for tier N (2026-12-24) | [`60-native-app.md`](docs/plan/60-native-app.md) | The risks, ranked, then the items under the risk each closes | 28 |
|  | (continued) | [`60-native-app-2.md`](docs/plan/60-native-app-2.md) | Dawn, the surfaces and the helper | 28 |
| 61 | A platform outside builders can build into: gadgets, shared looks, add-ons (asked 2026-12-26) | [`61-builders.md`](docs/plan/61-builders.md) | 61a gadgets on the network, 61b looks to share, 61c add-ons behind a wall, 61d the public kit, 61e makers who charge; 61a-1 the contract and its red checks goes first | 26 |
| 62 | Night looks: mostly black, for a dark club or living room (asked 2026-12-26) | [`62-night-looks.md`](docs/plan/62-night-looks.md) | 62-1 the black light and Glow Ink, 62-2 Embers, 62-3 the Night setting, 62-4 Edge Light, 62-5 Night Rings, 62-6 Black Mirror | 7 |
| 63 | Small-club stage lights over Art-Net / sACN, tested in Capture 2026 (asked 2026-12-27) | [`63-club-lights.md`](docs/plan/63-club-lights.md) | **63-1** (#2656), **63-2** (#2671, #2672), **63-3** (#2673), **63-4** (#2674), **63-5** (#2675) **shipped** (live Stage Lights WS/UI, multi-fixture slot engine w/ CMY & slew, Venue Rig patch editor + `.chromaglass-rig.json` + phone/MIDI Rig controls, spatial plate zones, ArtSync + ANSI E1.31 sACN); 5 check needs filed for Claude; **63-6** full fixture library later | 1 |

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
