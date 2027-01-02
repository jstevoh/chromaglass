# 54. The show cannot stop: the gig, the instrument, the Mac app and selling

Asked by the owner on 2026-11-29: red team everything in the plan that is not the picture
(the engine, the tiers, the performer's controls, sound and MIDI, the Mac app, phones and
TVs, release and product), research what the state of the art would add, and check the
plan's time estimates against the merge history. This file is what came back, in order.
§53 holds the engine's half (the governor, the tiers, the frame off the main thread); this
file holds the rest. Sizes are §53's measured scale (S, M, P, L, with PRs and calendar);
**owner** marks a step that needs the owner's eyes, rig or word and has no date until one
is booked; a step that takes the Air says for how long under Needs. Labels on evidence: measured, counted, code, paper, vendor, guess.

**What the red team found, in one paragraph.** The plan measured well and ranked badly.
In the week of 2026-11-23, of 219 merges 111 were for the picture, 44 for the instrument,
13 for engine speed, 11 for the Mac app, 3 for sound, 2 for the gig and 1 for release
(measured). Every item still open in Wave 1 ("nothing at a gig can stop the show") has
been open since 2026-10-03. Meanwhile the native Mac app changes whose bugs
these are: it shows the page in WebKit where the Electron download carries Chromium, so a
"Safari-only" fault reaches every Mac buyer the day it takes the download (Gate A; the
native app is not released yet). And the
instrument was never measured as an instrument: nothing in the plan or the scripts timed
a hand's press to the light on the wall. So the order here is: the show cannot stop, then
the instrument's timing, then the Mac app's hand-over and the store, then the ideas.

## 54r. The show cannot stop (Wave 1, back on top)

*From the UI red team (§55, 2026-12-05), show safety that belongs here: 55-2 (an on-air
light), 55-9 (quitting asks while the show is out), 55-6 (no upgrade card mid-show), 55-20 (a
long GPU loss talks to the performer), 55-22 (an unplugged projector in Electron), 55-40 (the show's actions in one group).*

### 54r-0. The online live show, 2026-12-30 (the owner, 2026-11-29; moved from about 2026-12-13 on 2026-12-08)

The first show on the owner's new Mac, streamed, with no room. Since the owner's choice of
2026-11-29 it is played unlisted, at full length, as the rehearsal for the launch show
(54r-0b); nothing below is relaxed for that, since a rehearsal that is easier than the
show teaches nothing. Everything here is from a
pre-mortem of 2026-11-29 that assumed the show had failed and worked backward through the
code. The calls it settles:

**Moved, 2026-12-08.** The owner moved the show from 12-13 to 12-30. What it plays, decided
the same day (reversible): **a fresh Electron candidate cut 2026-12-23, not 1.3.2360.**
1.3.2360 (published 2026-12-06 to be the 12-13 build, since no 12-04 candidate was cut)
predates the fixes the new Mac needed: the governor's budget as a share of the 120 Hz refresh
(47p-7c-2n, PR #1316: Lava Lamp on the new Mac from 1745 missed refreshes a minute to 0),
the climb to 768² (47p-7c-2r, #1328), the grid move built beside the plate (47p-7c-2t,
#1339) and the ear on the audio clock (54i-3, #1317: kick spread 15 to 5 ms). Not the native
app: Gate A owes 20 of its 36 rows and its stream has run 600 s, so a rehearsal in it would
test the gate's gaps, not the show; it gets its own two rehearsals after the gate (54r-0b).
The 12-23 cut leaves a week for its soak and three dress days; 1.3.2360 stays the way back
if the candidate fails its soak.

- **It plays in the Electron app.** Only it can stream: the RTMPS client is
  `desktop/live.js`, and the native app still owes `live` (13-native-5). It takes system
  audio without a picker, holds updates while live (`desktop/updates.js`), keeps drawing
  when covered, and serves its own frozen copy of the site, so a deploy cannot change it.
  The native app is not on this show's rig; its Gate A is worked beside it (54r-0b).
- **One destination, one encode,** from the Live Show panel over RTMPS, first to the
  unlisted test destination. 1080p60 at 14 Mb/s only if rehearsal 1 holds it (never seen
  on the service, 37x-4h-3), else 1080p30. Music played from files in the app where the
  licence allows, which needs no system grant. The Stack source or a neutral Wall, since
  the Plate source carries the wall's keystone, mirror and masks (`src/lib/liveFrame.ts`).
- **One release candidate,** cut 2026-12-23 (it was 2026-12-04 for the show's first date;
  none was cut), soaked, and nothing released after it until the show. The Air, on the same
  candidate, is the rehearsed fallback rig.
- **The fallback path:** OBS on the same Mac capturing the wall window and system audio,
  tried once.

#### 54r-0c. The stand-by card played by the app itself (shipped 2026-11-29, asked by the owner the same day)
- **54r-0c-2b** (open, S): what a video layer over a 4K Metal wall costs in frames is not read. The
  plate goes on being presented under the card, so the show should come back at full rate, but the
  seconds while the card is up have no number on the show Mac
  (`docs/plan/needs/54r-0c-2-card-on-the-wall.md`).

- **54r-0c-2c** (open, S): `macshell`'s ambient TV line was red on the Air in that run: 22 frames
  drawn and 30 of 120 offers turned away, where the bar wants 45 turned away. `main` was not read
  beside it, so whether this is the Air drawing too slowly to be offered enough, or a fault, is not
  known. Nothing here touches the ambient setting or the draw gate.

- **54r-0c-3** (open, owner): try Stand by once in rehearsal 1 (12-01) on the real service, on
  and off twice, and read `audioQueue` and `avSkewSeconds` after each switch.

| When | What | Who | Evidence |
|---|---|---|---|
| by 11-30 | The streaming service chosen; the music and its licence (37x-1); live switched on for the channel (a day's wait) | owner | 37x-1, 37x-6: a claimed track mutes or cuts the stream |
| 12-01 | Rehearsal 1 on the Air: full length, unlisted, real music, reading `avSkewSeconds` and `audioQueue` | threads, the Air | The longest run seen is 42 min at 1080p30 (37x-4h); 37x-4g-1, 37x-4h-2, 37x-4c-3 open |
| 12-02 to 12-03 | What rehearsal 1 found, fixed (37x-4g-1 only if skew showed); 53-2, 53-3 and 54r-5 merged (its guard, PR #1151, already has); 54n-2 started | threads | 53-3: the oil's pace is set by the machine, so the look would change on the new Mac |
| 12-04 | The candidate cut. 54r-1a's soak on it: three hours, the stream on, to the local listener (`scripts/rtmpListener.mjs`) | threads, the Air | 54r-1: nothing today runs longer than 14 s a rung |
| 12-05 | Rehearsal 2 on the candidate to the service; the owner judges it on a phone and a TV. Freeze | owner, the Air | The service's second compression flattens swirls and dark gradients (37x-4h) |
| 12-06 | The bring-up card written, the set exported (54n-2), OBS tried, 54r-3 measured with a stream on, the crash drill timed ("quit, reopen, Go live"). The selling pages live ("Now" line 4) | threads | A GPU loss mid-stream has never been watched (guess); `desktop/keys.js`: stream keys open only with that Mac's Keychain |
| 12-07 to 12-09 | The owner practises on the Air. If the new Mac is here: the card on day one, then an hour for the governor to settle at 60 Hz with the stream on, the grid then fixed by hand, and a three-hour soak on mains | owner | `WORK_BUDGET_MS`, `src/lib/governor.ts`: the governor has never seen this machine |
| 12-10 to 12-22 | *Rows from here rewritten 2026-12-08 for the show's new date.* Both Macs work the plan (no holds). Whatever of the rows above is still owed runs here: rehearsal 1 to the service, 54r-1a's first soak, 54r-3 with a stream on and the crash drill, OBS tried once, the new Mac's governor settled with the stream on. Releases may still go out | threads, the Macs | The new Mac arrived 12-07; its fixes (47p-7c-2n, 2r, 2t) are on main, not in 1.3.2360 |
| 12-23 | The candidate cut from main (a Mac app release), then 54r-1a's three-hour soak on it on the new Mac, the stream on, to the local listener. Freeze: no release after it until the show | threads, the new Mac | 54r-1: nothing today runs longer than 14 s a rung |
| 12-26 | Dress rehearsal on the Air, on the candidate | owner, the Air | It is the fallback rig |
| 12-28 to 12-29 | Dress rehearsal on the new Mac; 12-29 is the full dress at show hour on the show's own link, unlisted. Config fixes only | owner, the new Mac | A sagging uplink stalls for up to 7.5 s, then sends keyframes only (37x-4c) |
| 12-30 | Go or no-go by 54r-6's check, then the show. Mains, lid open, Ethernet, auto-update off | owner | |
| 12-31 | What the rehearsal taught, written as items; a short cut of it for the owner's eyes (37f's video is cut from the launch show, 54r-0b); the crash-free count read (54r-2) | threads | |

The plan runs read the hold days from `mac-lanes.json` (the new Mac 12-23 and 12-28 to
12-30, the Air 12-26) and start no GPU thread on a Mac on those days. If the candidate
fails its soak on 12-23, the fix is cut as the candidate by 12-26 and the dress days stay;
past 12-26, 1.3.2360 plays. Any reload, any grid move after settling, any skew or drop at
the 12-29 dress means the Air plays the show.

**Not before the show:** no switch to the native app; no solver or frame-loop change in the
candidate after its cut (12-23; 53-1b and 50c's moves go on main only); no release after the
candidate; no runner, agent-lane or rays work on the new Mac on its hold days; no system or Electron
upgrade after bring-up; no second destination on the night; no change to the live store or
the licence Worker that week; Record is not used beside the stream until 13-recmem lands
(the service's archive is the recording).
  - 2026-12-25, #2332: the rehearsal's try of Stand by should be made in the room as well as on the stream.
  - 2026-12-25, #2467: the rehearsal's try of Stand by should be made in the room as well as on the stream.

### 54r-0b. The launch show, 2027-01-19: the first show in the native Mac app (the owner, 2026-11-29; the date 2026-12-17)

Asked whether the public launch should wait for a better app, the owner chose: the launch
show plays in the native Mac app, with Electron gone, and the show of 2026-12-13 becomes
its rehearsal. The two other choices were a public show in Electron on 2026-12-13, and
waiting for the plate on the app's own Metal surface (13-native-6 to Gate B: late February
at the earliest, more likely March, since it waits on about ten engine moves and a design
nobody has written). So the date follows Gate A, and Gate A enters "Now".

What a viewer of a stream gains from it is small: the solver is the same WGSL in either
app, and the service's compression hides most of the rest. What it buys is one app to
launch, sell and support: the download a buyer gets after the show is the app the show
was played in.

| When | What | Who | Evidence |
|---|---|---|---|
| ~~by 12-06~~ **done 11-29** | Gate A's parity list written (54n's row 1, now 54n-A in part 2): every thing a Pro buyer has in the Electron download, each with the check that proves it in the native app. 36 rows, 22 owed; four new items (54n-8 to 54n-11); the 01-03 estimate held | threads | NDI, OSC, Art-Net, Link, record and stream, system audio, updates and 14s are known rows; four native PRs wrote twelve new items, so the list will grow |
| 12-01 to 12-24 | 13-native-5 first (record and stream: `desktop/live*.js` run in the helper, the keys in the Keychain), then 13-native-4 (updates, never during a show), 13.3-7 (NDI), 14s (the second song in WebKit), 54n-1 (a version gate on the hand-over). On main, in the Mac app's own code, outside the rehearsal's candidate | threads; the Air after the rehearsals' calls | `mac/README.md`: the native app owes `live` and `updates`; 13-native-speed: its engine against Chromium on the same looks |
| 12-10 to 12-22, then 12-31 to 01-06 | The same soak script (54r-1a) run on the native app with the stream on, before the rehearsal's candidate; after the rehearsal show (moved to 12-30), what it taught, fixed where both apps share it | threads | Nothing has streamed from the native app yet (guess: its first long run finds something) |
| by about 01-10 | Gate A: `npm run desktop`'s proofs pass on the native app and the owner has played a set on it; the hand-over proven on a throwaway copy (13-native-handover: `show.json`, `license.json` and the page's storage carry over), then the download changes | threads, owner | The page's storage belongs to Chromium's profile today: the open question of the hand-over |
| 01-13 | The Metal plate's go or no-go (13-native-6g): it plays the launch show only if Gate B (`npm run sameapp`), a three-hour soak and a set the owner plays on it all pass; otherwise the show plays the web view's plate and the Metal plate ships after it. If it is close, the owner is asked whether to take the week he offered (2026-12-09) | threads, owner | `docs/plan/13-vj-software.md`, "The Mac app on Metal" |
| 01-11 to 01-16 | Two full-length unlisted rehearsals in the native app on the new Mac, on the plate 01-13 chose; one candidate cut, soaked and frozen, as 54r-0 did | owner | |
| 01-19 | Go or no-go by 54r-6's check, then the launch show. The cut for 37f comes from this show | owner | |

**If the gate is not passed by about 01-10,** the date moves a week at a time, to 01-26 and on,
and the owner is told the day it is known. The gate does not move: the choice was the
app, not the day. The rehearsal show's Electron candidate stays installed on both Macs
until the launch show is played, as a way back for a rehearsal, never for the launch.

**Not before the launch show:** 13-native-6 (it follows Gate A and the show); the runner
and agent lanes on the new Mac until its rehearsals are done; a change to how the solver
runs in the Mac app.

Rows are in order. An existing id keeps its text in its own section; new work is 54r-N.

| # | Step | Why (evidence) | Size | Needs |
|---|---|---|---|---|
| 1 | **Shipped** 2026-12-22 (`docs/plan/log/2026-12/22-24-2-input-lost-and-projector-return.md`). **14s, renamed: the second song in WebKit** (the Mac app, iPhone, iPad). Its song-ID half is dropped (Song ID is retired). | Where `captureStream` is missing (WebKit), the sound source falls back to a cached destination whose tracks are stopped when the next file loads (code, `useSoundSource.ts`). A set played from files in the Mac app likely goes deaf at song two. Confirm with one run, then fix. | S to confirm; M to fix (the ledger's size) | a WebKit run: in a cloud session, or the Mac app (Air 0.5 h) |
| 2 | **0.8, the show tag** (19o with 14p), before any paid gig is played from the web. | Main deploys within minutes; `npm run show` pulls main; a service worker swaps code under a live page; thirteen lazy chunks could 404 after a mid-show deploy (code). | S then M | none |
| 3 | **54r-1. A gig soak with pass marks.** Three hours in the Mac app, playing files (catches 14s), a phone linked, MIDI clock in, Record on for an hour (catches 13-recmem), Wi-Fi off for ten minutes. Marks: 99th-percentile frame time flat (under 1% slope an hour), memory under 50 MB an hour, no reloads, no deaf seconds, temperature logged. **54r-1a**, now: the script and a headless run on the Air that reports every mark, red ones included. **The script shipped 2026-11-29** (`npm run soak`, `scripts/soak.mjs`: the app from the repo or packed, songs in turn, a look every six minutes by Go, 1080p30 to the local listener, a line a minute to `minutes.jsonl`; the marks' sums in `scripts/soakmarks.mjs`, held by `npm run soakmarks`; the stream held is a sixth mark: no gap over 2 s, 95% of the frames, no reconnect, sound within the panel's 0.5 s). A 3-minute cloud run printed every mark (software WebGPU: the GPU process restarted twice and 3.6% of the frames reached the listener, the cloud's numbers, not a Mac's). The first Air run is owed. **54r-1c**, open: a page that does not answer for 20 s counts as a reload in the soak; a mark of its own if the Air shows one. **54r-1b**, the pass: on a real projector, after 13-recmem and 13-native-5 (Record in the Mac app). Every release runs it headless; Gate A runs it once on the projector. S7 (an hour on a CI runner with no screen) stays, but is not a gig test. | Nothing today runs longer than 14 s a rung, cold, in Chromium. | 54r-1a S; 54r-1b S | Air 3 h a run; 54r-1b: owner (the projector), 13-recmem, 13-native-5 |
| 4 | **S8-on and 54r-2: crash reports on, and crash-free show sessions counted.** Sessions opened, played over ten minutes and ended cleanly, no personal data. | The live build's chunks lack the report sender's error string, which suggests the report address was unset at build (measured by inference). It is the only reliability number a buyer would feel. | S | owner (a five-minute switch) |
| 5 | **14h, the site works offline**, scoped to the web (the Mac app serves itself). | The service worker precaches nothing; a chunk failure clears every cache without checking the connection; a font import is dropped by the browser; lyrics have no timeout (code). | M | none |
| 6 | **54r-3. Seconds of dark after a GPU loss, measured**, warm and after a GPU-process restart; then shortened: the Mac app's wall holds its last frame, the plate's opening pipelines build first. | Recovery exists and is checked to return within about 30 s, but it recompiles every pipeline (3.4 to 15.5 s cold) and nobody has timed the dark. The one failure an audience is sure to see. | S to measure; M to L to shorten | Air 1 h; 53-12d for the compile |
| 7 | **54r-4. Recovery that keeps the liquid.** **Shipped 2026-12-16** (54r-4d and 54r-4e, the GPU-process crash, 2026-12-25) (`npm run keepliquid`, the lab half; `npm run crash` line 3, the app half on the Mac). Every 3 s each layer's solver hands over its own carry made at 256² on the GPU (`handOver(KEEP_GRID)`, the move's `carryArea`, so every amount is the same to the rounding) and it is read back into a ring of three (`gpu/fluid/keep.ts`, `engine/liquidRing.ts`, about 3 MB a moment on a busy plate); on a loss the new device gets the newest moment that is all numbers as each layer's carry, which its first solver takes over as it takes a governor's move, and the plate fades up from black over 0.6 s; a device that dies within 5 s of a lay makes the next lay reach one moment back, and after three the look is laid fresh and the stand-by card goes on the stream until a device holds. Lab, software WebGPU: kept at 256², the ferrofluid, oil, soap, acid and dye on a new device the same amounts (to 2e-4) and each cell the round trip's area mean (to 1e-5); the control (today's recovery) had none of the mix or the ferrofluid. Open: **54r-4b**, the dark itself: the new device compiles before it draws (54r-3's to measure and shorten), so the 1 s promise is not met yet; nothing measured times it in a cloud session. **54r-4c**, the wall and the room during the dark: the stand-by loop reaches the stream only; the projector window and the Mac app's Metal wall hold whatever they last had (with 54r-3's "the wall holds its last frame"). **54r-4d**, the browser's GPU-crash page (`chrome://gpucrash`) as a second line in `npm run crash` (a GPU-process crash, not a destroyed device: the adapter itself goes). **54r-4e**, the worker host (`?engine=worker`) runs the same code but its loss path is the worker's own and has not been run. | Today a rebuild keeps the dye and drops the chemistry (27f-9n). The promise a one-laptop artist can be made: never black for more than a second, back as the same liquid. | M to L, after 50c | S16, 27f-9n |
| 8 | **54r-5. Flash Limit off by default, with a warning at the start of a show** (**Shipped 2026-11-29**, #1177, and its projector-window and live-trigger halves 2026-12-17, #1675; `docs/plan/log/2026-12/17-14r-8-showwarn.md`), on the desk and the phone, and the public pages' seizure-safety claim replaced by the same warning. | The owner, 2026-11-29: a warning is enough; and on the guard's own card the same day, "Ship it, default off, add a warning". The guard that reads the wall by quarters with the red rule lands as built (14i-guard, 14r, PR #1151); its further work (14r-2, 14r-3, 14r-5 and 14r-6, which that PR writes into §14) is parked. `/pro` and the guide claim more than a guard nobody must switch on can promise. | S | #1151 |
| 9 | **54r-6. A "ready for the show" check** (**Shipped** 2026-12-25, `docs/plan/log/2026-12/25-54r-6-ready-for-the-show.md`): 14k's pre-show panel given its own id and merged with R4-card, the load-in card. | No ready panel exists (code); the Output panel covers geometry only. | S | none |
| 10 | **Shipped** 2026-12-22 (`docs/plan/log/2026-12/22-24-2-input-lost-and-projector-return.md`; its automated checks are owed). **14g, split:** the knocked audio cable (both apps) and the web wall; the Mac app's wall half is built and owes a real check (13-native-2d). | The sound source goes to none when its track ends (code). | S each | none |
| 11 | **13-recmem** (Record streams to disk; in "Now"), **S15-b** (a reloaded show resumes the set), **S20**, **S21**, **S7**. | Wave 1's remaining items, unchanged. The S items' text is in `docs/stability-plan.md`. | as written | none |

## 54i. The instrument: timing a performer can trust

*From the UI red team (§55, 2026-12-05), performer controls that belong here: 55-11 (cue
chips), 55-15 (status at a glance), 55-16 (a desk dimmer), and 55-4 and 55-7 beside 54i-10's
first five minutes.*

The research's plainest lesson: for a stroke locked to the beat, **uneven** delay hurts
more than delay. A percussive instrument was fine at 10 ms with no jitter and "significantly
degraded" at 20 ms or at 10 ± 3 ms (Jack et al. 2016, paper). So most of this list is
scheduling, not speed. Rows 2 to 5 are in the estimate red team's order of impact for the
cost: the ear, the bar, the pointer, then the stamps.

| # | Step | Why (evidence) | Size | Needs |
|---|---|---|---|---|
| 1 | **54i-1. Measure hand-to-light, per path** (`npm run latency`): an APC40 pad, the trackpad, a phone's touch, an iPad's touch and a MIDI clock tick, each to the projector, filmed at 240 frames a second, in Chromium and the Mac app; median, 95th percentile and jitter. Then budgets by gesture. | Nothing in the plan or scripts times it. Dragging under direct touch is the strictest case: differences of 6 to 11 ms are felt (paper). | M | owner (camera, projector); Air 2 h |
| 2 | **54i-3. The ear in an AudioWorklet**, posting onset times on the audio clock every 5 to 10 ms. First the "before" number: a click track and each onset's error. **Shipped 2026-12-07** (`src/lib/earWorklet.ts`, `earHopReader.ts`, `earWorkletNode.ts`; `npm run onsettime`, and `-- --app` in Chromium): the whole `AudioFeatures` runs in the worklet every 256 samples (5.3 ms at 48 kHz) with flux a 60th of a second back (`AudioFeaturesOptions.lag`), each hit stamped with its samples' time and moved onto the page's clock by the earliest arrivals; the frame-read ear stays as the fallback and as `?earframes`. Before → after on the click track (120 bpm, kicks and 30 ms hats, node, 48 kHz): kicks dated median 13.9 → 11.3 ms, p95 21.8 → 13.3, spread 15.0 → 4.7; at 30 reads a second 15 of 129 hats were missed, now none. In the app (Chromium): spread 13 to 19 → 5 to 6 ms, every hit heard, desk, phone layout and band. **54i-3b**, owed: the same on WebKit (the Mac app's WKWebView, Safari on a phone), on the Air or the MBP lane once free: `npm run onsettime -- --app` has no WebKit half yet. **54i-3c** (**Shipped 2026-12-17**, #1661, `SortedWindow` in `src/lib/slidingMedian.ts`; `docs/plan/log/2026-12/17-ear-running-median-54i-3c.md`): a hop cost about 0.21 ms in node (4% of the audio thread), most of it the seventeen detectors' medians over a second of 5 ms frames (three times the frames they had); keep a running median, and measure it on a phone. **54i-3d**, open: the hats fire on a kick's beater click a little more often on the audio clock (7 of 43 kicks against 3 at 60 reads, click track), the click being a real high transient; judge on real music whether it matters (54i-7 makes hats texture). | The ear is read 60 times a second on the main thread; 30 ms hats at 30 frames a second fall between reads (measured, 14d). | S to M | 54i-3b: a WebKit check on the Mac |
| 3 | **14t and 54i-4: the bar from what already knows it.** 14t already holds Continue and Song Position Pointer. 54i-4 adds the rest: MIDI time code (ask for SysEx; Chrome prompts for any MIDI now), 14-bit and NRPN controls, Link's phase in the bar, a file analysed ahead. The microphone last. | No published live tracker finds the downbeat better than about 47% of the time (paper); ours is 49% sure at 90 bpm (measured). | S a source; M for all | 13-native-3c (SysEx across the bridge) |
| 4 | **14k's first two fixes:** the remote sends its first change at once and one trailing send (today at least 100 ms passes before anything moves and a flick loses its end); the plate takes coalesced pointer events, with prediction only for the fingertip ring, never for dye or push (a fluid keeps an overshoot as a wrong swirl). | Code; and when commands are lost people feel less in control, beyond the delay itself (paper). | S each | none |
| 5 | **54i-2. Stamp every input where it starts, apply it at a fixed delay** (**Shipped 2026-12-17**, #1665, `npm run inputstamp`-checked; `docs/plan/log/2026-12/17-54i-2-input-delay.md`): MIDI's own `timeStamp` (the Mac app's bridge already delivers CoreMIDI's driver time in it; the page ignores it), the pointer's `timeStamp`, the phone's clock offset. | MIDI clock is timed when the handler runs, pad hits are sampled 30 times a second (code): up to ±16 ms of jitter (guess). A constant lag is one a performer adapts to. | M | none |
| 6 | **10-go: Go on the bar, and a T-bar with soft takeover**, ahead of 27d-c1 to -c3 and the lens sweep. With a mark on the desk when the clock helped. | Launch quantisation is the core gesture of the VJ and DAW tools: it hands the performer's timing error to the clock. Lens controls that move 1 to 5 px are invisible by the plan's own measure. | M | 54i-4 |
| 7 | **14e, with 54i-5 and 54i-6.** 14e already splits the one Beat Lead by source: microphone and system audio need the 60 to 150 ms pipeline lead; MIDI, Link, decks and files need only the rig's display lag. **54i-5** adds the room: the sound's travel (2.9 ms a metre) and the right sign, since a late picture is caught at about 45 ms and an early one only at about 125 (ITU-R BT.1359). **54i-6** calibrates a rig with one flash and one click (the projector flashes at a known audio time, a camera sees it, the microphone hears the PA), stored per rig. | Matters most for Bluetooth and AirPlay speakers and long throws. | 14e M; 54i-5 S; 54i-6 M | 54i-6: owner (phone, projector, room) |
| 8 | **54i-7. Per-hit events only below about 4 Hz; hats and sixteenths become texture.** | Above about 4 Hz people cannot judge whether a sound and a flash are in step (Fujisaki and Nishida 2005). It matches the owner's "less twitch". | S | none |
| 9 | **17g, the door to hear-ahead**; 17a to 17f are a library nothing calls yet (code). Then **54i-8**, Beat This! (small, MIT) run on every file ahead, in the worker on WASM so it never shares the solver's GPU (beat 88.8%, downbeat 77.2%, paper; speed a song unmeasured; its training on copyrighted audio noted in NOTICE), and **54i-9**, the DJ's own prep read through 17f's tags (Serato, Traktor, Rekordbox, Engine: a hand-checked grid and the cue at the drop, with no recognition; each parser library's licence checked first). | Attacks the two measured weak spots, half tempo above 148 bpm and the unsure downbeat, on files. | 17g M; 54i-8 M to L; 54i-9 M | none |
| 10 | **54i-10. The first five minutes**, timed from landing to the first plate that answers sound, each step counted without personal data; one optional "Play to music" button. | No first run exists (code); Source opens at None (the owner's call, kept); a cold Mac can compile for 8.75 s. | S to M | owner's word on the count |
| 11 | **54i-11. Stage mode and one status strip**, desk and phone: a dark desk that does not light the performer's face or shrink the pupil, and one fixed strip for live, armed, what the ear hears, what the wall shows, anything lost. Live against next told by shape or place, not red against violet alone. | 49i set a size floor; nothing limits the desk's light. | M | none |
| 12 | **36c, the practice plate, built with guidance that fades** (guide, then outcome only, then nothing, and a pass the next day without it). | Feedback on every trial helps practice and harms retention (Winstein and Schmidt 1990). | M (as 36c) | none |
| 13 | **54i-12. A performer's guide apart from the developer's:** a two-page gig card and a symptom-to-fix page, both offline in the app. And 49i-guard-3 takes in the Track panel's 9 to 10 px labels. | The guide's "On stage" ends in an `npm run` command. | S | none |

**Rules, not builds.** No madmom, Essentia or MERT models, no RMBG-2.0, nothing under the
S-Lab licence, no separation weights trained only on MUSDB18, and no Splash code
(non-commercial or copyleft licences); spectral flux in their place, DINOv2 before DINOv3.
A model's weights ship inside the app, pinned by commit, never fetched at run time. A drop
predictor stays out of presets: at most a song show's "when", with a confidence floor.

The Mac app, phones and TVs (54n), selling (54p), the plan itself (54h), the ideas, the
owner's tests, what is not being done and the sources are in
`54-gig-instrument-product-2.md`.

- **54n-1b** (S, open): **The way back.** A Mac below 26 stays on Electron, but nothing
  takes a Mac on 26 back to Electron if the native app is bad. A release of Electron with a
  higher version than the native app's would not reach it (the native app has its own feed);
  the way back is a native release, or a page on the site with the last Electron download.
  - 2026-12-24, #2097: group C, the parity rows a show does not play on, out of the set until the shows   are played: 54n-1b, 54n-1c, 54n-1d, 54n-2b, 54n-2d, 54n-6, 54n-7, 54n-8b, 54n-11d, 54n-11e,   54n-11i, 54n-11j, 54n-11k and 54n-13b. The family key left the N line; 54n-4, 54n-11f,   54n-11g and 54n-11h stay in N by their own ids, and 54n-2 stays through tier S.
  - 2026-12-24, #2332: group C, the parity rows a show does not play on, out of the set until the shows   are played: 54n-1b, 54n-1c, 54n-1d, 54n-2b, 54n-2d, 54n-6, 54n-7, 54n-8b, 54n-11d, 54n-11e,   54n-11i, 54n-11j, 54n-11k and 54n-13b. The family key left the N line; 54n-4, 54n-11f,   54n-11g and 54n-11h stay in N by their own ids, and 54n-2 stays through tier S.
  - 2026-12-24, #2467: group C, the parity rows a show does not play on, out of the set until the shows   are played: 54n-1b, 54n-1c, 54n-1d, 54n-2b, 54n-2d, 54n-6, 54n-7, 54n-8b, 54n-11d, 54n-11e,   54n-11i, 54n-11j, 54n-11k and 54n-13b. The family key left the N line; 54n-4, 54n-11f,   54n-11g and 54n-11h stay in N by their own ids, and 54n-2 stays through tier S.

- **54n-1c** (S, open): **The held Mac shown on the profile card.** The state carries `held`
  (the reason) and `handover`; `MacAppCard` does not show them yet, so a held Mac learns why
  only from Check for updates.

- **54n-1d** (S, open): **The hand-over feed is written by hand.** `node
  scripts/handoverfeed.mjs <version> <zip>` writes it; the release workflow does not yet
  publish it as `latest-mac.yml` on the Electron channel, and should only once Gate A passes.

- **54n-2d** (S, open): **The kit at Restart.** The kit on disk can be up to five minutes
  older than the page when the person presses Restart; the app could ask the page for one
  last kit at `before-quit`.

- **54n-13b** (S): the workers line reads the packed site off disk; the page WebKit loads is
  the same bytes (the open line proves index.html byte for byte), but a line that reads the
  chunks the opened page fetched would also prove the served chunks, as desktop's does.

- **54n-A**: Gate A rows still owed after this: 3 minimised wall, 6 packed app, 7 quit frees
  the port, 9 installed copies move over, 11 refused sound says so, 14 second song from files,
  21 full screen with the notch, 22 phone remote and TV via the show server (54n-10), 23 NDI
  Out, 24 RTMPS stream, 25 encoders, 26 record stereo, 29 show.json and license.json carry over
  (54n-2), 31 MIDI ports kept, 32 crash log; and 54n-8, 54n-11.
  - 2026-12-19, #1801: rows 3 and 21 now have their checks written; row 3 waits on the Mac reading.
  - 2026-12-19, #1822: rows 3 and 21 now have their checks written; row 3 waits on the Mac reading.
  - 2026-12-19, #1937: rows 3 and 21 now have their checks written; row 3 waits on the Mac reading.
  - 2026-12-19, #2006: rows 3 and 21 now have their checks written; row 3 waits on the Mac reading.
  - 2026-12-19, #2097: rows 3 and 21 now have their checks written; row 3 waits on the Mac reading.
  - 2026-12-19, #2332: rows 3 and 21 now have their checks written; row 3 waits on the Mac reading.
  - 2026-12-19, #2467: rows 3 and 21 now have their checks written; row 3 waits on the Mac reading.

- **54i-12b** (S, open): the readable and guidenames lines and the Mac phone/layout run, in
  docs/plan/needs/54i-12b-guide-readable.md.
  - 2026-12-21, #1847: readable's line counts the judged elements inside each panel (gig card, symptoms,   track), not the whole page, so a panel that opens empty fails. guidenames' symptom-page floor is   7 of today's 8 paths.
  - 2026-12-21, #1937: readable's line counts the judged elements inside each panel (gig card, symptoms,   track), not the whole page, so a panel that opens empty fails. guidenames' symptom-page floor is   7 of today's 8 paths.
  - 2026-12-22, #1964: (2026-12-22, no code changed): blocked on the owner's decision in `docs/plan/needs/54i-12b-guide-readable.md` ("should `stageMode` survive Back with no `laterWrites` stamp? If yes, add `'stageMode'` to `SETUP_KEYS` (`src/lib/lookFade.ts`) and `SETUP` (`scripts/rowfade.mjs`)"); `stageMode` is currently in `RIG_KEYS` (`src/lib/lookFade.ts:49`), and editing `scripts/rowfade.mjs` is a check change. The other two parts already ran: the `readable` and `guidenames` check lines shipped by #1847 (`e9bae721d`), and the Mac runs are recorded in `22-air-readings.md` (#1888, Air at `801eea047`: `layout` 106/106, `phone` 495/496) and `22-mbp-readings.md` (MBP at `4506f10`: `phone` 601/602), both hitting the same single `44k-10b` failure in `scripts/phoneEarRecord.mjs:163` (`"portrait: with the microphone on, Recalibrate room listens to the room again"`, `"Waiting for audio"`). The owner's yes/no on `stageMode` surviving Back (plus a Claude Code update to `scripts/rowfade.mjs` if yes) and resolving the `phoneEarRecord.mjs:163` macOS failure clear it.
  - 2026-12-21, #2006: readable's line counts the judged elements inside each panel (gig card, symptoms,   track), not the whole page, so a panel that opens empty fails. guidenames' symptom-page floor is   7 of today's 8 paths.
  - 2026-12-22, #2006: (2026-12-22, no code changed): blocked on the owner's decision in `docs/plan/needs/54i-12b-guide-readable.md` ("should `stageMode` survive Back with no `laterWrites` stamp? If yes, add `'stageMode'` to `SETUP_KEYS` (`src/lib/lookFade.ts`) and `SETUP` (`scripts/rowfade.mjs`)"); `stageMode` is currently in `RIG_KEYS` (`src/lib/lookFade.ts:49`), and editing `scripts/rowfade.mjs` is a check change. The other two parts already ran: the `readable` and `guidenames` check lines shipped by #1847 (`e9bae721d`), and the Mac runs are recorded in `22-air-readings.md` (#1888, Air at `801eea047`: `layout` 106/106, `phone` 495/496) and `22-mbp-readings.md` (MBP at `4506f10`: `phone` 601/602), both hitting the same single `44k-10b` failure in `scripts/phoneEarRecord.mjs:163` (`"portrait: with the microphone on, Recalibrate room listens to the room again"`, `"Waiting for audio"`). The owner's yes/no on `stageMode` surviving Back (plus a Claude Code update to `scripts/rowfade.mjs` if yes) and resolving the `phoneEarRecord.mjs:163` macOS failure clear it.
  - 2026-12-21, #2097: readable's line counts the judged elements inside each panel (gig card, symptoms,   track), not the whole page, so a panel that opens empty fails. guidenames' symptom-page floor is   7 of today's 8 paths.
  - 2026-12-22, #2097: (2026-12-22, no code changed): blocked on the owner's decision in `docs/plan/needs/54i-12b-guide-readable.md` ("should `stageMode` survive Back with no `laterWrites` stamp? If yes, add `'stageMode'` to `SETUP_KEYS` (`src/lib/lookFade.ts`) and `SETUP` (`scripts/rowfade.mjs`)"); `stageMode` is currently in `RIG_KEYS` (`src/lib/lookFade.ts:49`), and editing `scripts/rowfade.mjs` is a check change. The other two parts already ran: the `readable` and `guidenames` check lines shipped by #1847 (`e9bae721d`), and the Mac runs are recorded in `22-air-readings.md` (#1888, Air at `801eea047`: `layout` 106/106, `phone` 495/496) and `22-mbp-readings.md` (MBP at `4506f10`: `phone` 601/602), both hitting the same single `44k-10b` failure in `scripts/phoneEarRecord.mjs:163` (`"portrait: with the microphone on, Recalibrate room listens to the room again"`, `"Waiting for audio"`). The owner's yes/no on `stageMode` surviving Back (plus a Claude Code update to `scripts/rowfade.mjs` if yes) and resolving the `phoneEarRecord.mjs:163` macOS failure clear it.
  - 2026-12-21, #2332: readable's line counts the judged elements inside each panel (gig card, symptoms,   track), not the whole page, so a panel that opens empty fails. guidenames' symptom-page floor is   7 of today's 8 paths.
  - 2026-12-22, #2332: (2026-12-22, no code changed): blocked on the owner's decision in `docs/plan/needs/54i-12b-guide-readable.md` ("should `stageMode` survive Back with no `laterWrites` stamp? If yes, add `'stageMode'` to `SETUP_KEYS` (`src/lib/lookFade.ts`) and `SETUP` (`scripts/rowfade.mjs`)"); `stageMode` is currently in `RIG_KEYS` (`src/lib/lookFade.ts:49`), and editing `scripts/rowfade.mjs` is a check change. The other two parts already ran: the `readable` and `guidenames` check lines shipped by #1847 (`e9bae721d`), and the Mac runs are recorded in `22-air-readings.md` (#1888, Air at `801eea047`: `layout` 106/106, `phone` 495/496) and `22-mbp-readings.md` (MBP at `4506f10`: `phone` 601/602), both hitting the same single `44k-10b` failure in `scripts/phoneEarRecord.mjs:163` (`"portrait: with the microphone on, Recalibrate room listens to the room again"`, `"Waiting for audio"`). The owner's yes/no on `stageMode` surviving Back (plus a Claude Code update to `scripts/rowfade.mjs` if yes) and resolving the `phoneEarRecord.mjs:163` macOS failure clear it.
  - 2026-12-25, #2332: phone 1 FAIL (portrait plate keeps 66%, bar 67); layout 106 of 108 (zoom chip outside   the plate at 1024).
  - 2026-12-21, #2467: readable's line counts the judged elements inside each panel (gig card, symptoms,   track), not the whole page, so a panel that opens empty fails. guidenames' symptom-page floor is   7 of today's 8 paths.
  - 2026-12-22, #2467: (2026-12-22, no code changed): blocked on the owner's decision in `docs/plan/needs/54i-12b-guide-readable.md` ("should `stageMode` survive Back with no `laterWrites` stamp? If yes, add `'stageMode'` to `SETUP_KEYS` (`src/lib/lookFade.ts`) and `SETUP` (`scripts/rowfade.mjs`)"); `stageMode` is currently in `RIG_KEYS` (`src/lib/lookFade.ts:49`), and editing `scripts/rowfade.mjs` is a check change. The other two parts already ran: the `readable` and `guidenames` check lines shipped by #1847 (`e9bae721d`), and the Mac runs are recorded in `22-air-readings.md` (#1888, Air at `801eea047`: `layout` 106/106, `phone` 495/496) and `22-mbp-readings.md` (MBP at `4506f10`: `phone` 601/602), both hitting the same single `44k-10b` failure in `scripts/phoneEarRecord.mjs:163` (`"portrait: with the microphone on, Recalibrate room listens to the room again"`, `"Waiting for audio"`). The owner's yes/no on `stageMode` surviving Back (plus a Claude Code update to `scripts/rowfade.mjs` if yes) and resolving the `phoneEarRecord.mjs:163` macOS failure clear it.
  - 2026-12-25, #2467: phone 1 FAIL (portrait plate keeps 66%, bar 67); layout 106 of 108 (zoom chip outside   the plate at 1024).

- **54i-11b** (S, open): `CueRow` (src/components/ui/index.tsx) carries the live/next shape
  cues but is rendered nowhere, so no check can see it: use it or remove it.

- **54i-2d-touch** (S, Claude, open) *A phone fader is stamped at the send, not at the touch.*
  `RemoteControl.tsx` sends its `patch` with no time of its own, so `stampHand` stamps it when it
  is sent; `send(message, at?)` already takes a touch event's `timeStamp` (54i-2g). Pass it, and
  add the patch to the stamped sends `npm run touchtime` lists. Check: `npm run fadertouch`
  (`--owed=first,drag`).
  - 2026-12-25, #2332: `RemoteControl.tsx` still sends `{ type: 'patch', settings: partial }` with no   event `at` argument, so `touchtime` part 4 verifies the send-time wiring (`RIDE_MESSAGES` equals   `['patch']`, `stampHand` stamps it, and `patch` calls `send`) while allowing an optional second   argument once `54i-2d-touch` passes the fader touch's `e.timeStamp`.
  - 2026-12-25, #2467: `RemoteControl.tsx` still sends `{ type: 'patch', settings: partial }` with no   event `at` argument, so `touchtime` part 4 verifies the send-time wiring (`RIDE_MESSAGES` equals   `['patch']`, `stampHand` stamps it, and `patch` calls `send`) while allowing an optional second   argument once `54i-2d-touch` passes the fader touch's `e.timeStamp`.

- **54i-2d-mixed** (S, Claude, open) *A phone patch with more than numbers lands on arrival.*
  A tile that sets a toggle or a pick beside a number goes whole through the 50 ms batch, numbers
  included. Split it: the numbers to the ride with the stamp, the rest to the batch.
  - 2026-12-25, #2467: (stays open): this PR's first head (`afcd22022`) split a mixed phone patch,   numbers to the ride with the stamp and the rest to the batch (`splitRidePatch` in   `src/lib/ride.ts`, the `case 'patch':` in `src/app/useRemote.ts`, and mixed lines in   `npm run touchtime`). `npm run remotestamp` pins that case to the whole-patch `else   queuePatch(message.settings)`, so the split went red there, and it is taken back out here rather   than move a check. What is owed is `docs/plan/needs/54i-2d-mixed-check.md`.
  - 2026-12-26, #2467: asks for the opposite of what `rideOfPatch` in `src/lib/ride.ts` gives its reasons for.   Needs a decision before a check.
  - 2026-12-27, #2557: the item says to split the tile, its numbers to the ride and the rest to the batch. That lands one tile   in two halves, 60 ms apart at the default delay. The check wants the whole tile together at its own moment, so the toggle   waits with its numbers.

- **54i-2d-batch** (S, Claude, idea) *At Input Delay 0 a phone fader waits in the 50 ms batch.*
  A numbers-only patch could go straight to the ride at any delay (V1 latency). Held back here
  because it changes what the default does: its own PR, with its own measure.
  - 2026-12-25, #2467: untouched; at Input Delay 0 a patch is batched whole, as before.

- **54i-2d-daw** (S, Claude, open) *A DAW slot's move carries no stamp.* `onDawSlot` writes the
  ride unstamped, so at an Input Delay above 0 it is held the delay from its arrival. If the
  bridge's line carries a time (13.7b-hostfirst), hand it on.
  - 2026-12-25, #2467: (stays open): the DAW bridge carries no time on its wire today.   `plugin/dawbridge/Source/PluginProcessor.cpp` sends `/chromaglass/bridge/slot` as a plain   `juce::OSCMessage` (no bundle) with `(int32 slot, float32 value)`; `server/dawBridge.js`   discards any `#bundle` tag and emits `{ type: 'daw-slot', slot, value }`;   `server/remote-server.js` forwards it with no `at`; `src/lib/remoteProtocol.ts` declares none;   `useRemote.ts` and `useMidi.ts` take `(slot, value)` only. Stamping it changes the plugin and the   server's protocol: its own task.

- **54i-2d-worker** (S, Claude, open) *A held ride reaches a worker plate a frame and a hop late.*
  The page's `rideFrame` lays the ride each page frame and posts the overlay, and the engine
  applies it on arrival. Send the writes with their stamps and let the engine's own line hold them
  (V1 latency; the native app's engine runs in the helper).

- **54i-2e-skew** (S, Claude, idea) A sender whose clock runs a little fast (under a second) now
  has its every tagged message held by that skew, where before it landed at arrival. A sender
  that tags "now" from its own clock and runs 300 ms fast lands 300 ms late. No way to tell skew
  from a real schedule from the packet alone; the MBP reading in
  `docs/plan/needs/54i-2e-osc-ahead-mbp.md` says whether real senders do this.

- **54i-13e-stalls-b** (S, Claude, idea): a 40 ms stall still slips now and then at the MacBook
  Pro's steps when the jitter is 5 ms or more: 82 of 16240 at 512 frames and 6 at 768 over sixteen
  starts within a packet (17 of 1015 at the worst), 8 and 7 of 1015 with each stall up to half a second late (section
  5b holds each under one in fifty). Raise the floor by a few
  milliseconds only if `lead.underruns` in the app's results ever counts up in a real show; the
  count is in `SystemTapStats.lead` already.

- **54i-13f-b** (S, Claude, gap): the app's results carry the helper's lane but not the page's
  `lead` (clock step, underruns, excess), which is what would say whether a stall was heard. One
  more field in the same results file.

- **54i-13a-loop** (S, Claude, idea): the age reads short by the MediaStreamDestination→Source loop
  in the page (a render quantum or more). A second stamp at the ear worklet's input (its
  `currentTime` against the scheduled buffer's) would measure the loop itself; 13b/c removes it.

- **54r-1n-a** the soak runs from source at the release's commit, not the packed release (the check
  key is CI-only); a packed-app soak needs a check door in a signed build.
  - 2026-12-25, #2332: Not touched. A soak of the packed app needs a check door in a signed build, which is the   native app's code and outside the soak scripts.
  - 2026-12-25, #2467: Not touched. A soak of the packed app needs a check door in a signed build, which is the   native app's code and outside the soak scripts.

- **54r-1n-c** the Measure parts' bound in checks.yml is 35 minutes, not 25, from 12-23: GitHub's
  Linux runners ran every check about 1.7 times slower from the first step (lint 42 s for 31,
  slosh 260 s for 147, desk 194 s for 107), and the logic part was cut at 25 on this PR, on the
  stream sound fix's PR three times, and on five of seven PR runs in that hour, with no check red.
  The checks' own room lines (18 minutes per part, a warning past 21) are unchanged. Bring the
  bound back to 25 once a week of PR runs shows the logic part under 20 minutes again.

- **54r-1n-d** (S, open): nativesoak writes `page.json` only at the end and has no switch to run
  without the stream, so a soak shows nothing about the page until it ends, and a leak cannot be split
  between the plate and the stream in one run. Write the page rows each minute and add a stream-off
  switch.

- **54i-13** (L, Claude Mac, open): **The ear on the audio thread, in Swift.** Compute the ear's bands, flux and onsets on the tap's own queue with vDSP (the same 2048-sample window, the same 17 onset detectors of 54i-3c, the same ChromaEar of 54i-3f) and write `ear` lines straight to the Dawn helper, as Fingers.swift writes `fingers` (13-native-6b-4). The page's ear stays for the web and the phone and is held back while the Swift ear is live, as 13-native-6b-15 holds the 10/s ear back now. Pieces, in order: **54i-13a** (S) stamp first: carry the tap's host time on every `system-audio-pcm` packet and on every `ear` line, and print the tap-to-helper age (min / median / p95 ms) in the helper's readback, so the chain above is measured before anything is moved; **54i-13b** (M) the Swift ear core in ShellCore with a known answer: `cgshell-probe ear` reads the same streams `scripts/eargcchroma.mjs` uses and its bands and onsets agree with the JS ear (onset times within one hop, band levels within 1%, a disagreement line like eargc's); **54i-13c** (M) wire it: the tap queue feeds the Swift ear at 256-frame packets, `ear` lines go to the helper with their host time, the page's port ear is held back. Pass mark for the whole item: on the MacBook Pro, a click track through the tap, tap-to-helper age before (54i-13a's reading) and after, median and p95, printed in the PR; the plate's onset response to the same click lands no later than before on every reading. Dye and physics do not change: only when the ear hears.
  - 2026-12-23, #2097: For 54i-13b, compare Swift's `EarHopReader` / `AudioFeatures` / `ChromaEar` output against `scripts/fixtures/ear/*.json`. Durations of `kick-hats` (1.8 s), `held-chord` (1.4 s), `sine-sweep` (2.2 s), `white-noise` (1.0 s), and `silence-hit` (3.5 s) are sized so every file keeps full-precision doubles for bands, all 17 flux values, slow-hop chroma, and onsets strictly under `npm run sizes`'s 100 KB limit as plain JSON (5 s of `white-noise` with 17 flux values exceeds 400 KB in full-precision JSON). `silence-hit` uses `scripts/onsettime.mjs`'s second-difference high-passed hat so the `hats` onset detector is exercised alongside `kick` and `snare`.
  - 2026-12-23, #2332: For 54i-13b, compare Swift's `EarHopReader` / `AudioFeatures` / `ChromaEar` output against `scripts/fixtures/ear/*.json`. Durations of `kick-hats` (1.8 s), `held-chord` (1.4 s), `sine-sweep` (2.2 s), `white-noise` (1.0 s), and `silence-hit` (3.5 s) are sized so every file keeps full-precision doubles for bands, all 17 flux values, slow-hop chroma, and onsets strictly under `npm run sizes`'s 100 KB limit as plain JSON (5 s of `white-noise` with 17 flux values exceeds 400 KB in full-precision JSON). `silence-hit` uses `scripts/onsettime.mjs`'s second-difference high-passed hat so the `hats` onset detector is exercised alongside `kick` and `snare`.
  - 2026-12-23, #2467: For 54i-13b, compare Swift's `EarHopReader` / `AudioFeatures` / `ChromaEar` output against `scripts/fixtures/ear/*.json`. Durations of `kick-hats` (1.8 s), `held-chord` (1.4 s), `sine-sweep` (2.2 s), `white-noise` (1.0 s), and `silence-hit` (3.5 s) are sized so every file keeps full-precision doubles for bands, all 17 flux values, slow-hop chroma, and onsets strictly under `npm run sizes`'s 100 KB limit as plain JSON (5 s of `white-noise` with 17 flux values exceeds 400 KB in full-precision JSON). `silence-hit` uses `scripts/onsettime.mjs`'s second-difference high-passed hat so the `hats` onset detector is exercised alongside `kick` and `snare`.

- **54i-14** (M, Claude Mac, open): **Hear one app, or everything but ChromaGlass.** The tap hears every process, ChromaGlass's own music and cue sounds included, so a track the app plays is heard twice (from its file read and again from the tap). Build the tap from a process list instead: `CATapDescription(stereoMixdownOfProcesses:)` for one app picked by bundle id (Ableton Live, Spotify, Music, a browser), and `stereoGlobalTapButExcludeProcesses:` with ChromaGlass's own process for "everything else"; the list comes from `kAudioHardwarePropertyProcessObjectList` and each process's `kAudioProcessPropertyBundleID` and `kAudioProcessPropertyIsRunningOutput`. A picker in the Sound panel and on the phone's Sound page (apps playing sound now, then the rest); the choice saves by bundle id and comes back when the app reopens. Pass mark: `cgshell-probe tapone` plays 440 Hz from one process and 660 Hz from another, taps one, and the tapped stream's spectrum holds its own tone at least 40 dB above the other's; the same with "everything but ChromaGlass" while ChromaGlass plays a third tone. The picker on the phone is **54i-14b** (S, Antigravity once the bridge word is fixed): the list arrives as a word the phone can read without the Mac (fixture), so the phone half and its `npm run phone` lines can be built in the cloud.

- **54i-15** (L, Claude Mac, open): **Every input of an interface, each its own ear.** Read the interface natively (an AUHAL input unit or AVAudioEngine on the chosen device, all its channels at the device's own rate) instead of the web view's one mono `getUserMedia` track, and run one ear per chosen channel or pair (kick mic on 1, vocal on 2, a stereo keyboard on 3/4). Each ear's bands drive what the owner maps it to in the Sound panel (a channel's onsets to one stir, its level to one dye, its pitch to one hue), the main ear being the sum as now. Phone: the channel map is readable and switchable from the phone's Sound page. Pass mark: a probe that feeds a made 8-channel device (an aggregate of the tap, or BlackHole 16ch if installed) with a different tone burst on each channel and reads each channel's ear: every burst lands on its own channel's onsets and nowhere else (crosstalk under -40 dB), plus a MacBook Pro reading with a real interface. Depends on 54i-13b (one ear per channel is only cheap in Swift).
  - 2026-12-24, #2130: (each interface channel an ear of its own) still needs its native half; this only   stops input 2 being lost.
  - 2026-12-24, #2332: (each interface channel an ear of its own) still needs its native half; this only   stops input 2 being lost.
  - 2026-12-25, #2332: more than two channels still means the first two; the native multichannel path is that item.
  - 2026-12-24, #2467: (each interface channel an ear of its own) still needs its native half; this only   stops input 2 being lost.
  - 2026-12-25, #2467: more than two channels still means the first two; the native multichannel path is that item.

- **54i-16** (M, Claude Mac + Antigravity, open): **Cues and the song follower on the sound's own clock.** With 54i-13a's host time on every packet, the page can tell when a sound happened, not when its packet arrived: map host time to the AudioContext's clock (`getOutputTimestamp` paired against the packet stream, refitted each second), and let the song follower and cue triggers that listen to the system tap (8e, 17-series) read that time instead of the arrival. The Mac half is 54i-13a; the page half (**54i-16b**, S, Antigravity) is node-testable: a harness that feeds packets with known host times and a jittered arrival (0 to 40 ms) and checks that each packet's derived time lands within 1 ms of its stamp, where arrival time is off by the jitter. Pass mark: that harness, then on the Mac a click through the tap whose follower beat lines up with its host time to within 2 ms across a 3-minute song (median and p95 printed).

- **54i-16b-mac** (S, Claude Mac, open): MacBook Pro click-track reading waiting in
  `docs/plan/needs/54i-16b-taptime-mac.md`.

- **54i-17** (S, Claude Mac, open): **Link's beat against the heard beat.** Link's beat phase (13.5-link) and the ear's downbeat can disagree by however late the ear hears; with 54i-13a's stamps, read both against host time and print their offset when a Link peer plays a click (the native app's helper answers a peer since 54n-9). If the offset is steady, it becomes a Link offset the show can trim. Waits on 54i-13a.

- **54n-11c** — OSC closed (row 15) is named in the native cell only by the rig's "OSC over the network
  changes the plate", which answers OSC, not OSC closed. Owed native lines: a new app listens on no
  port (read the port, not only show.json), a real menu pick opens and closes the socket on
  127.0.0.1 and on 0.0.0.0 without a restart, the menu-written choice survives a relaunch.

- **54n-11d** — the assistant's OSC-in choice follows the menu, the network is not kept, Syphon says so
  (desktop.mjs ~1317): no native line at all; only Electron's main.js calls setAppOutputs.

- **54n-11e** — network off (row 6): "nothing the pages asked for came from outside" has no native line,
  and the refused list is never read.

54n-11f, 54n-11g and 54n-11h are in [`60-native-app.md`](60-native-app.md) since 2026-12-24.

- **54n-11i** — licence (row 5): the native proof is server-level only; no page door, no read of the plate
  refused without a licence, no window-forward read.

- **54n-11j** — NDI (row 23) is proven against a stand-in receiver, not a real one.

- **54n-11k** — workers (row 38) have no native line.

- **54r-1n-h** (M, open, show-critical): the native app's WebKit Malloc still grows about 12 MB a
  look change and never frees it, in one 70 to 85 MB step per six-look cycle. Suspects, first: GPU
  objects built on a look's entry and destroyed on its leave (the back plate's FluidSimulation and
  the soap plate on soap-film, the loop ring, tank, glow and Faraday plates, particles), which
  WebKit may keep after destroy; MacBook Pro arms of two looks each (classic with lava-lamp, with
  ferro-paint) name the look. Then the DOM a Go makes: room film canvases, look thumbs, bead
  canvases.
  - 2026-12-24, #2087: the grid-move suspect is ruled out (above). The solver park built for it is held   on its own branch, unshipped, as a cut in rebuilds per grid move, not as the leak fix.
  - 2026-12-24, #2332: the grid-move suspect is ruled out (above). The solver park built for it is held   on its own branch, unshipped, as a cut in rebuilds per grid move, not as the leak fix.
  - 2026-12-24, #2467: the grid-move suspect is ruled out (above). The solver park built for it is held   on its own branch, unshipped, as a cut in rebuilds per grid move, not as the leak fix.

- **54r-1n-m** (S, open): after Lava Lamp the solver keeps its Lava Lamp fields live in every
  later look, and the ring keeps them too (5 MB a moment where Classic alone would need ~2.6).
  Whether a look that no longer uses a field should keep it is the solver's question, not the
  ring's; held behind the MacBook Pro reading.

- **54r-1n-s2a** (S, Claude, open) the sound mark under the helper is unread: it takes the level
  the page's ear hears, and whether the page keeps that level moving while the helper draws has
  not been seen on a Mac. The trial's page.json settles it; if the level is absent the mark must
  read the helper's ear, not be dropped.

- **54r-1n-s2b** (M, Mac, open, before the 12-30 show) the MacBook Pro's reading with the projector:
  a 20 minute trial, then 180 minutes of `--show --metal --wall`. `docs/plan/needs/54r-1n-s2-wall-mbp.md`.

- **54r-1n-s2c** (S, Claude, open) the new bars are not calibrated on a Mac. The wall read 57.9 and
  59.9 presented a second of 60 on 12-24, and the bar is 57: a run at 57.9 passes with little room,
  so the trial should report each minute's rate before the long run is trusted (13-native-1h-2n is
  the work on the missing refreshes). WebContent's footprint read +87 MB an hour, noisy, on the
  page-plate arm, over the 50 bar: if the Metal arm reads the same, that is a finding about the
  app, and the bar stays.

- **54r-1n-s2d** (S, Claude, open) the memory mark mixes two measures: WebContent and the WebKit GPU
  process by `ps`'s resident size, the helper by its footprint (what Activity Monitor shows).
  Resident size falls when macOS compresses memory, so a leak under pressure can read flat. The app
  could report the footprint of all three, or the soak could read `footprint` for the two WebKit
  processes once a minute if that is shown not to disturb them (heap and vmmap do).

- **54r-1n-s2e** (S, Claude, open) without `--wall-size` the size bar is the display's pixels as
  macOS reports them at the launch, so a projector that linked at 1920x1080 passes at 1920x1080;
  and with two displays besides the laptop's the soak cannot tell which carries the wall, starts
  only if `--wall-size` is given (it has no display to take a size from), and names neither in
  run.json. The app's wall stats could name its screen.

- **54r-1n-s2h** (S, Mac, open) the memory mark fails a process that was read first and is gone
  later, which is right for the page's own WebContent and for the helper, but WebKit also keeps
  spare WebContent processes and retires them, and whether one of those is among the processes
  the soak lists past minute 10 is unread. The trial's minute rows carry `webContentIds` and
  `webGpuIds`: read them before the three hours, and if a spare comes and goes, count only the
  process that holds the page.
  - 2026-12-26, #2467: (2026-12-26, no code changed): blocked on the MacBook Pro 20-minute Metal wall trial (`docs/plan/needs/54r-1n-s2-wall-mbp.md`, `Need: mac`, `Mac: mbp`): this Mac has only its built-in display (0 external displays, so `wallDisplay()` in `scripts/nativesoakPage.mjs` refuses `--wall`) and `CG_DAWN_NODE` is unset (so `scripts/nativesoak.mjs` refuses `--metal`). The page-plate 180-minute show soak in #2394 (`docs/plan/log/2026-12/26-native-show-soak-growth.md`, `--show --minutes 180`, not `--metal --wall`) reported `found in all 179 judged minutes, none replaced` without printing `webContentIds`/`webGpuIds` counts. Cleared by running `npm run nativesoak -- --show --metal --wall --wall-size 3840x2160 --wall-hz 60 --minutes 20` on the MacBook Pro with the projector connected (not mirrored) and `CG_DAWN_NODE` set, reading `webContentIds` and `webGpuIds` in its `minutes.jsonl`, and changing `nativesoak` only if a spare WebContent process comes and goes past minute 10.

- **54r-1n-s2f** (S, Claude, open) no check on a Mac asks `plate-minute` of the real app: the
  counting is held on known answers and the wiring by its text. `macshell`'s part that opens the
  app under the helper (`wallInTheApp`) could ask it after ten seconds and want about 600 frames.

- **54r-1n-s2g** (S, Claude, open) `--wall` sets `CHROMAGLASS_WALL=1`, which no app on main reads
  today: 13-native-1i's open PR keeps a launch that carries a check's question off the projector
  unless the command sets it. If that work lands under another name the soak's wall will not
  open and the run stops in its first minute, saying the wall did not open.

- **54r-1n-s3** (S, Claude, open) the sound mark reads the level the plate's ear hears, not what
  leaves the Mac's output: a muted output or the wrong output device passes it. The app could
  report its output level each minute. The recorder's state cannot be read from the page either,
  so "no recorder" is what the soak did, not what it measured.
  - 2026-12-25, #2332: unchanged, the mark reads the ear and not the Mac's output.
  - 2026-12-25, #2332: (the sound mark reads the ear, not the Mac's output) is unchanged.
  - 2026-12-25, #2467: unchanged, the mark reads the ear and not the Mac's output.
  - 2026-12-25, #2467: (the sound mark reads the ear, not the Mac's output) is unchanged.

- **54r-1n-s4** (S, Claude, open) the sound mark's bar (the level moving at half the looks) and
  the stall's floor are not calibrated on a Mac: the first MacBook Pro trial should report the real
  moved-to-looks ratio and the usual stall of a healthy minute, and the bars follow from those.
  The watch asks for the page's whole debug state twice a second for the whole soak; if that
  shows in the plate's pace or in memory, it should read a narrower state.
  - 2026-12-25, #2332: the stall bar is still uncalibrated; this PR changes what is subtracted from a   probed minute's stall, not the 2 s bar.
  - 2026-12-25, #2332: a healthy ten minutes to set the bars by: stall 0.512 s against 2 s, moving looks   116 to 120 a minute against half, loudest level 74.3 to 84.6 against above zero.
  - 2026-12-25, #2467: the stall bar is still uncalibrated; this PR changes what is subtracted from a   probed minute's stall, not the 2 s bar.
  - 2026-12-25, #2467: a healthy ten minutes to set the bars by: stall 0.512 s against 2 s, moving looks   116 to 120 a minute against half, loudest level 74.3 to 84.6 against above zero.
  - 2026-12-26, #2467: a healthy run's numbers for the bars are in the first table.

- **54r-1n-s5** (S, Claude, open) the stall mark counts frames the plate submitted, not frames
  with a picture in them: the count in `src/gpu/stage.ts` goes up on a frame its painter declined
  too, so a plate that kept submitting black would pass. With the stream on, the keyframe's lit
  plate mark covers that; in show mode nothing reads a pixel. Wants the painted flag (or a count
  of painted frames) in the page's debug state, and the watch reading that instead. Found by the
  check's review, which also found the stall mark passing a minute the watch never looked in
  (fixed here: such a minute, or a stall that is not a number, now fails).
  - 2026-12-25, #2332: the same hole stands on the Metal arm: the count is of frames the helper handed   over, not of what is in them, so a black plate that keeps arriving passes every mark here.
  - 2026-12-25, #2467: the same hole stands on the Metal arm: the count is of frames the helper handed   over, not of what is in them, so a black plate that keeps arriving passes every mark here.

- **54r-0d** (S, Claude with the owner, open) the Air as the backup rig, rehearsed: the native
  app on the Air plays a full set through the projector once before 12-30, with the same kit
  restored from the new Mac's backup, so that a swap of machines on the night is a cable and a
  restore the owner has already done once. Until now the Air was "the rehearsed fallback" for
  the Electron app only, and no item said the native app on it had ever met the projector.

- **54r-0e** (S, Claude, open) the native show survives a pulled projector cable and a sleep:
  with the plate on the projector, the cable is pulled and put back, and the Mac is put to
  sleep and woken, and each time the plate returns to the projector at 4K60 with the look and
  the sound still running and nothing to click. 1.6 covers a knocked cable in the page and
  55-22 covers Electron's window; neither reads the native app's window on Metal, and no item
  reads a sleep at all. Closed by a Mac reading on the new Mac with the projector plugged in.
  - 2026-12-24, #2118: the black wall of the 2026-12-24 dry run had two causes, the helper that failed at open on   the show Mac (13-native-6b-27, its own pull request) and this gap; with both in, a default launch should   light the wall.
  - 2026-12-24, #2122: stays open. The cable half passed on the web view's wall at 30 Hz, and the link runs   3840x2160 at 60 Hz on the new cord. Not reached: a real system sleep (the display was dark 9 s and   keep-awake holds were up), a closed lid, the cable on the Metal wall, and HDR, which macOS still does   not report. The display-sleep case fails on the Metal wall (13-native-1p). Recovery after real sleep   and a closed lid gets its own piece of work once the plate-fed wall has merged. What it waits on is   in docs/plan/needs/54r-0e-sleep-lid-mbp.md and 54r-0e-hdr-owner.md beside it.
  - 2026-12-24, #2332: the black wall of the 2026-12-24 dry run had two causes, the helper that failed at open on   the show Mac (13-native-6b-27, its own pull request) and this gap; with both in, a default launch should   light the wall.
  - 2026-12-24, #2332: the display's sleep passes on the wall as shows play it. A real sleep, a closed lid and the   cable on the plate-fed wall are left, one command each (docs/plan/needs/54r-0e-sleep-lid-mbp.md).
  - 2026-12-24, #2332: stays open. The cable half passed on the web view's wall at 30 Hz, and the link runs   3840x2160 at 60 Hz on the new cord. Not reached: a real system sleep (the display was dark 9 s and   keep-awake holds were up), a closed lid, the cable on the Metal wall, and HDR, which macOS still does   not report. The display-sleep case fails on the Metal wall (13-native-1p). Recovery after real sleep   and a closed lid gets its own piece of work once the plate-fed wall has merged. What it waits on is   in docs/plan/needs/54r-0e-sleep-lid-mbp.md and 54r-0e-hdr-owner.md beside it.
  - 2026-12-25, #2332: a display off is not what did this. 49 offs in the week before, 16 on 2026-12-24 with a   keep-awake hold standing, all came back and none left a report.
  - 2026-12-24, #2467: the black wall of the 2026-12-24 dry run had two causes, the helper that failed at open on   the show Mac (13-native-6b-27, its own pull request) and this gap; with both in, a default launch should   light the wall.
  - 2026-12-24, #2467: the display's sleep passes on the wall as shows play it. A real sleep, a closed lid and the   cable on the plate-fed wall are left, one command each (docs/plan/needs/54r-0e-sleep-lid-mbp.md).
  - 2026-12-24, #2467: stays open. The cable half passed on the web view's wall at 30 Hz, and the link runs   3840x2160 at 60 Hz on the new cord. Not reached: a real system sleep (the display was dark 9 s and   keep-awake holds were up), a closed lid, the cable on the Metal wall, and HDR, which macOS still does   not report. The display-sleep case fails on the Metal wall (13-native-1p). Recovery after real sleep   and a closed lid gets its own piece of work once the plate-fed wall has merged. What it waits on is   in docs/plan/needs/54r-0e-sleep-lid-mbp.md and 54r-0e-hdr-owner.md beside it.
  - 2026-12-25, #2467: a display off is not what did this. 49 offs in the week before, 16 on 2026-12-24 with a   keep-awake hold standing, all came back and none left a report.

- **54r-0e-2** (S, open, read in the code only): while a wall is up the plate is paced by the wall's own
  refresh. If only that one falls silent and the laptop's goes on (a projector that drops its signal with
  the laptop awake), the laptop's asks at 120 a second for frames of 3840x2160. Not seen in any run; a
  cable pulled from the plate-fed wall is where it would show.

- **54r-0e-3** (S, open): the reading listens to the Mac's own sound. An audio interface through a sleep
  is unread, and is worth one run with 14g-1's reconnect in.

- **54i-2e-straddle** (S, idea): a bundle that straddles the cap is split: its first messages wait for
  their time and the rest land on arrival, so a drop can pass the press it belongs to. Judge the cap
  once a bundle, not once a message.

- **54i-2g-2c** (S, Antigravity, open) `padTypesOk` in `checkRemote` (`scripts/touchtime.mjs`)
  cannot see a wrong type being sent: changing the streak send to `type: 'finger'` stayed
  `all ok`, on `main` before #2187 and after it. Match the types inside the `send(...)` calls only,
  and plant that mutation in `--break`.

- **54n-2f** (S, open): `npm run showkitapp` serves on a fixed port, so two runs at once read each
  other's build and one of them reports on the wrong code. Take a free port.

- **54n-4c** (S, open): `scripts/checks.json`'s entry for `npm run controller` and `docs/checks-map.md`'s row do not yet name the two new parts (Local Network Access, the link meter). Left out of this change because many open pull requests edit both files; add the words once they have landed.

- **54n-5b** (M, open): the unreliable channel for continuous controls, the rest of 54n-5's row. Not started, on purpose: it should be judged against what the meter reads in real rooms (reading 7 in the needs file), since on a clean travel router there may be nothing for it to fix.

- **54n-5c** (S, open): the meter's 200 ms late bar and its 30-ping window are first choices, held only by arithmetic; reading 7 in `docs/plan/needs/54n-4-venue-wifi-mac.md` may move them, and the bar is the owner's to move.

- **54r-0f** (S, Claude with the owner, open) the show Mac's desktop is not logged out under a show:
  on 2026-12-25 macOS's window server was killed by its watchdog (idle, the display off without a sleep,
  9 days up, 949 MB), which closed every app for 3 h 38 min. Cause not proven; the app was not running.
  Show day restarts the Mac beforehand and runs nothing else on it. Closes when the rule is on the
  show-day card and the rehearsals pass with no second report.
  - **54r-0f-2** (S, open, not built) a login brings the show back by itself: the native app starts at
    login and reopens the last show and its wall, so a logged-out desktop costs one password and not a
    set-up in the dark.
  - **54r-0f-3** (S, open) the morning again, watched: six starts and exits of the app at 2560x1440
    beside a lab and transcodes, reading the window server's footprint before and after and the report
    folder at the end. With the owner at the laptop, because a kill logs the desktop out and stops every
    job on the Mac. Worth it only if a second report appears.

- **54r-1n-e2** (S, Claude, open) the 5% cap on probed time, the 20 s cap on one hold and the 3 s
  slack between looks are guesses, and so is the list of tools:
  only `heap` and `vmmap` were seen to pause the page (12-23); `leaks`, `stringdups` and
  `malloc_history` are listed because they suspend their target the same way, not because it was
  measured, and `footprint`, `sample`, `spindump` and a debugger are not listed. The Mac reading
  should time each tool's hold on WebContent, and the list and the caps follow from that. If a real
  `heap` on a large page runs past 20 s as `ps` sees it, the probe mark fails an honest probe and
  the bar moves.

- **54r-1n-e3** (S, Claude, open) what the allowance costs, each a place a real fault could hide
  behind a probe: (a) the hold is the tool's whole lifetime as `ps` saw it, a second or two wider
  than the pause, so a probed minute owes fewer frames than it lost time for; a real loss of up to
  a tenth of the un-held seconds beside a probe is not short on frames (the gap and stall marks
  still catch a pause over 2 s); (b) in show mode there is no stream and no gap mark, so only the
  stall and the plate's pace watch a probed minute; (c) a minute's stall is one number, its
  longest, so a second real stall in a minute whose longest was a probe's is not seen; (d) a probe
  shorter than the one-second look is never seen, and its pause fails the minute as before; (e)
  the sound and picture reads and the reconnect count take no allowance, so a probe that lands on
  one can still fail the soak; (f) the gap's place in time is the arrival of the frame that ended
  it, against a length read from the stream's own timestamps.

- **54r-1n-e4** (S, Claude, open) a probe aimed by pid is matched by pid; one aimed by name is
  matched by name, and only when the line holds no bare number, so `heap ChromaGlassNative
  -someflag 3` is not seen and its pause fails the minute as before (the miss is on the strict
  side). With no number on the line, a flag's value that is one of our names counts as the target.
  By name: an app path with a space in it is cut
  at the space in `ps`'s row, another app's WebKit page or GPU process started during the soak
  counts as ours,
  and a tool run as root (`sudo heap`) is assumed to show in an unprivileged `ps`; the Mac reading
  checks the last. When `ps` cannot be read the looks are counted blind, nothing is excused, and
  the probe mark says so.

- **54r-1n-e5** (S, Claude, open, with 54r-1n-s2) the Metal arm of the soak (PR 2162, merged while
  this was being built) has its own marks: the helper's pace and stall, the wall's frames. They
  take no allowance, so a probe on the helper or the page fails a Metal soak as it failed this
  one; the probe is still seen, stamped on the rows and written to `probes.json`, and the help
  says so. To allow it honestly the app's `plate-minute` answer has to say when the helper's
  longest gap was measured (as the page's `stallAt` does), then `metalPaceMark`, the Metal stall
  and `wallFramesMark` can take `probeHold` of the un-held seconds. Swift and a Mac reading, so
  not in this PR.

- **54r-1n-e6** (S, Claude, open) `minutes.jsonl` is stamped as each minute is written, so a probe
  still running at the minute's turn shows there only up to that second; `probes.json` and
  `report.json` are final. The 12-23 minutes had no frame counts recorded, so the made soaks in the
  test lose 7 to 9 s, a little more than the 3 to 6 s seen, to be clear of the bar either way.

- **54r-1n-s11** The Metal wall soak (54r-1n-s2) and the show soak have not yet run with this filter
  on a Mac for longer than a short trial: read the new mark's line in the first long run.
  - 2026-12-25, #2332: Still owed: the own-process mark line read in a long run on a Mac   (`docs/plan/needs/54r-1n-s11-mbp.md`).
  - 2026-12-25, #2467: Still owed: the own-process mark line read in a long run on a Mac   (`docs/plan/needs/54r-1n-s11-mbp.md`).

- **54r-1n-s12** The 25% memory mark of the page-plate soak adds up whatever processes it finds each
  minute, so a WebKit process replaced halfway takes its growth with it (a made run: a GPU process
  leaking 900 MB/h, replaced at minute 100, reads +5%). The Metal arm's mark fails on a replaced
  process. Making this one as strict waits on seeing whether WebKit retires processes in a long run.
  - 2026-12-25, #2332: Not closed. The line now says when a process was replaced; whether that should fail the   25% mark waits on the long run.
  - 2026-12-25, #2467: Not closed. The line now says when a process was replaced; whether that should fail the   25% mark waits on the long run.

- **54r-1n-s14** A probe aimed by name (`heap com.apple.WebKit.WebContent`) while another app's page is
  also running is still counted as the soak's: ownership is settled for process ids only. Which
  process the tool reads in that case is not known here; a Mac can say.

- **54r-1n-s15** The look marks pass a look one row read correctly even if later rows in its time read
  another: a look that did not stay is not a failure. It was so before this change.

- **54r-1n-s9** (S, AG) the soak's `songs` list in page.json misses a change the app makes by itself:
  it named one song while the rows show two. The list is written only where the soak starts the next
  song, and the app's own player most likely got there first. Take it from the rows' `song.src`.

- **54r-1n-s7** (S, AG) the soak's show marks pass on a song that never ends: the silent soak's clock ran
  from 60 s to 10,864 s on songs of a few minutes. The rows now carry the song's length (`d`), so a mark
  can fail a clock past it. Not added here, because it is a new bar and wants a Mac row to set it by.

- **54r-4h** A recording made on the page with the engine in its worker holds the canvas it started on (`src/app/useRecording.ts` takes `#liquid-canvas` once, for its capture track). After a crash the plate moves to a new canvas and the take goes on filming the old one, still. It was frozen before this too, with the plate. Give the recorder the new canvas's track, or end the take and say so.

- **54r-4i** While the plate is dark after a crash in worker mode, the output panel's small preview takes the new canvas's unset size and reads 2:1 until the first frame (`OutputPanel.tsx`). Cosmetic.

- **54r-6e** (S, open) the offline copy's count has two readings that look worse than they are:
  a file the worker skipped at install leaves "N of M so far" until the next deploy, and a page
  open across a deploy reads "0 of N so far" until the new worker installs. Both are honest and
  both want a sentence of their own.

- **54r-6f** (S, open) no browser check drives the list on a live page: the model is held by
  `showready`, the panel by `panelkinds`, the phone card's place by `switches` and `phone`
  walking the sheet. A page check that plants a silent ear and reads `ready-line-sound` turn
  red would close the wiring.
  - 2026-12-25, #2332: `remotesongs` now drives the list on a live page (seven lines, and the wall's line   turning with the test pattern), through the remote. The silent ear is still not planted.
  - 2026-12-25, #2467: `remotesongs` now drives the list on a live page (seven lines, and the wall's line   turning with the test pattern), through the remote. The silent ear is still not planted.

- **54n-4d** A page at a plain `http` address may not hold the screen awake, so the iPad needs Auto-Lock at Never until it
  runs the app.

- **54r-1n-g3** (S, open): `nativesoak`'s mark "every look the soak went to was on the glass" cannot
  pass with `--look-minutes 1`. It wants a row between one look change and the next, and with one
  row a minute there is none: 0 of 21 seen, though the rows do show each look on the plate.

- **54n-11l** (S, N, open): a page that takes 150 ms or more a frame can have up to four of the
  wall's asks waiting, not two, because an ask still owed after a quarter of a second is counted as
  declined. The room then sees a moment about half a second old. Seen in made timings only
  (`cgshell-probe pageask`), not on a Mac, and not held by a check.

- **54n-11m** (XS, N, open): the page's plate in the Dock holds about 30 to 31 a second whatever it
  ran at before, so the check's 80% of the rate before can go red on a good day (81% in one run).
  Why it settles at 30 was not read.

- **54r-1n-v** (S, open): Oil and Water, asked for at 721 s and due until 1081 s, was on the plate at
  901 s, but the rows at 961, 1021 and 1081 s say `classic`. The look mark passed, because it needs
  only one row with the right look. Find what put Classic back, and have the mark read every row.

- **54r-1n-w** (S, open, after the shows): the page's untagged memory rose about 10 MB an hour for
  three hours and had not levelled. Name what holds it, with allocation stacks in a run that is not
  meant to pass.

- **54n-2j** (S, new): a hand-over that is refused whole (a kit from a newer version, or one that cannot be
  read) is also only said to the console: the new app starts empty with no word why. Read in
  `src/lib/handoverKit.ts`, not measured.
  - 2026-12-26, #2493: still open. `takeHandoverKit` now takes a `say`, which is the way to put a kit refused whole on   the screen; today that is still only in the console.

- **54n-2k** (S, bug, open): the old app writes its show for the hand-over at each step of the download, over
  the file before it. If the song memory cannot be read at one of those writes, a kit with no songs replaces a
  good one, and neither app says so: `exportShowKit` now returns `missed`, but the hand-over writer does not
  look at it. Measured on the new app's side: a kit with no
  songs gave 14 looks, 0 songs and no box. The write is read in `src/lib/handoverKit.ts`. A write short of songs should keep the kit before.
