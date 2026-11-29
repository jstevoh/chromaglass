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

Rows are in order. An existing id keeps its text in its own section; new work is 54r-N.

| # | Step | Why (evidence) | Size | Needs |
|---|---|---|---|---|
| 1 | **14s, renamed: the second song in WebKit** (the Mac app, iPhone, iPad). Its song-ID half is dropped (Song ID is retired). | Where `captureStream` is missing (WebKit), the sound source falls back to a cached destination whose tracks are stopped when the next file loads (code, `useSoundSource.ts`). A set played from files in the Mac app likely goes deaf at song two. Confirm with one run, then fix. | S to confirm; M to fix (the ledger's size) | a WebKit run: in a cloud session, or the Mac app (Air 0.5 h) |
| 2 | **0.8, the show tag** (19o with 14p), before any paid gig is played from the web. | Main deploys within minutes; `npm run show` pulls main; a service worker swaps code under a live page; thirteen lazy chunks could 404 after a mid-show deploy (code). | S then M | none |
| 3 | **54r-1. A gig soak with pass marks.** Three hours in the Mac app, playing files (catches 14s), a phone linked, MIDI clock in, Record on for an hour (catches 13-recmem), Wi-Fi off for ten minutes. Marks: 99th-percentile frame time flat (under 1% slope an hour), memory under 50 MB an hour, no reloads, no deaf seconds, temperature logged. **54r-1a**, now: the script (`npm run soak`, to be written) and a headless run on the Air that reports every mark, red ones included. **54r-1b**, the pass: on a real projector, after 13-recmem and 13-native-5 (Record in the Mac app). Every release runs it headless; Gate A runs it once on the projector. S7 (an hour on a CI runner with no screen) stays, but is not a gig test. | Nothing today runs longer than 14 s a rung, cold, in Chromium. | 54r-1a S; 54r-1b S | Air 3 h a run; 54r-1b: owner (the projector), 13-recmem, 13-native-5 |
| 4 | **S8-on and 54r-2: crash reports on, and crash-free show sessions counted.** Sessions opened, played over ten minutes and ended cleanly, no personal data. | The live build's chunks lack the report sender's error string, which suggests the report address was unset at build (measured by inference). It is the only reliability number a buyer would feel. | S | owner (a five-minute switch) |
| 5 | **14h, the site works offline**, scoped to the web (the Mac app serves itself). | The service worker precaches nothing; a chunk failure clears every cache without checking the connection; a font import is dropped by the browser; lyrics have no timeout (code). | M | none |
| 6 | **54r-3. Seconds of dark after a GPU loss, measured**, warm and after a GPU-process restart; then shortened: the Mac app's wall holds its last frame, the plate's opening pipelines build first. | Recovery exists and is checked to return within about 30 s, but it recompiles every pipeline (3.4 to 15.5 s cold) and nobody has timed the dark. The one failure an audience is sure to see. | S to measure; M to L to shorten | Air 1 h; 53-12d for the compile |
| 7 | **54r-4. Recovery that keeps the liquid.** Every 2 to 5 s the chemistry fields are read back small into a ring in memory; on a loss a fresh adapter, upload, fade in; three tries, then a loop. Tested with `device.destroy()` and the browser's GPU-crash page. | Today a rebuild keeps the dye and drops the chemistry (27f-9n). The promise a one-laptop artist can be made: never black for more than a second, back as the same liquid. | M to L, after 50c | S16, 27f-9n |
| 8 | **54r-5. Flash Limit off by default, with a warning at the start of a show**, on the desk and the phone, and the public pages' seizure-safety claim replaced by the same warning. | The owner, 2026-11-29: a warning is enough; and on the guard's own card the same day, "Ship it, default off, add a warning". The guard that reads the wall by quarters with the red rule lands as built (14i-guard, 14r, PR #1151); its further work (14r-2, 14r-3, 14r-5 and 14r-6, which that PR writes into §14) is parked. `/pro` and the guide claim more than a guard nobody must switch on can promise. | S | #1151 |
| 9 | **54r-6. A "ready for the show" check**: 14k's pre-show panel given its own id and merged with R4-card, the load-in card. | No ready panel exists (code); the Output panel covers geometry only. | S | none |
| 10 | **14g, split:** the knocked audio cable (both apps) and the web wall; the Mac app's wall half is built and owes a real check (13-native-2d). | The sound source goes to none when its track ends (code). | S each | none |
| 11 | **13-recmem** (Record streams to disk; in "Now"), **S15-b** (a reloaded show resumes the set), **S20**, **S21**, **S7**. | Wave 1's remaining items, unchanged. The S items' text is in `docs/stability-plan.md`. | as written | none |

## 54i. The instrument: timing a performer can trust

The research's plainest lesson: for a stroke locked to the beat, **uneven** delay hurts
more than delay. A percussive instrument was fine at 10 ms with no jitter and "significantly
degraded" at 20 ms or at 10 ± 3 ms (Jack et al. 2016, paper). So most of this list is
scheduling, not speed. Rows 2 to 5 are in the estimate red team's order of impact for the
cost: the ear, the bar, the pointer, then the stamps.

| # | Step | Why (evidence) | Size | Needs |
|---|---|---|---|---|
| 1 | **54i-1. Measure hand-to-light, per path** (`npm run latency`): an APC40 pad, the trackpad, a phone's touch, an iPad's touch and a MIDI clock tick, each to the projector, filmed at 240 frames a second, in Chromium and the Mac app; median, 95th percentile and jitter. Then budgets by gesture. | Nothing in the plan or scripts times it. Dragging under direct touch is the strictest case: differences of 6 to 11 ms are felt (paper). | M | owner (camera, projector); Air 2 h |
| 2 | **54i-3. The ear in an AudioWorklet**, posting onset times on the audio clock every 5 to 10 ms. First the "before" number: a click track and each onset's error. | The ear is read 60 times a second on the main thread; 30 ms hats at 30 frames a second fall between reads (measured, 14d). | S to M | a WebKit check on the Mac |
| 3 | **14t and 54i-4: the bar from what already knows it.** 14t already holds Continue and Song Position Pointer. 54i-4 adds the rest: MIDI time code (ask for SysEx; Chrome prompts for any MIDI now), 14-bit and NRPN controls, Link's phase in the bar, a file analysed ahead. The microphone last. | No published live tracker finds the downbeat better than about 47% of the time (paper); ours is 49% sure at 90 bpm (measured). | S a source; M for all | 13-native-3c (SysEx across the bridge) |
| 4 | **14k's first two fixes:** the remote sends its first change at once and one trailing send (today at least 100 ms passes before anything moves and a flick loses its end); the plate takes coalesced pointer events, with prediction only for the fingertip ring, never for dye or push (a fluid keeps an overshoot as a wrong swirl). | Code; and when commands are lost people feel less in control, beyond the delay itself (paper). | S each | none |
| 5 | **54i-2. Stamp every input where it starts, apply it at a fixed delay**: MIDI's own `timeStamp` (the Mac app's bridge already delivers CoreMIDI's driver time in it; the page ignores it), the pointer's `timeStamp`, the phone's clock offset. | MIDI clock is timed when the handler runs, pad hits are sampled 30 times a second (code): up to ±16 ms of jitter (guess). A constant lag is one a performer adapts to. | M | none |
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

## 54n. The Mac app, phones and TVs

| # | Step | Why (evidence) | Size | Needs |
|---|---|---|---|---|
| 1 | **Gate A written as a parity list plus the soak.** What a Pro buyer has in the Electron build must be in the Mac app before it takes the download: NDI (13.3-7), OSC, Art-Net, Link, record and stream (13-native-5), system audio, updates (13-native-4), and 14s. | NDI shipped only in Electron; a buyer must not lose a feature by updating. Native work also grows as it goes: four PRs wrote twelve new items. | S to write; L to pass | 54r-1 |
| 1b | **13-native-6, the plate on the app's own Metal surface, named as the Mac app's next step after Gate A** (the owner, 2026-11-29), with 13-native-7 (each display's clock, EDR and P3 out) and 13-native-8 (Syphon and NDI from the surface) behind it, to Gate B. So that it is not blocked the day Gate A passes, 50c's remaining moves go first in "Next in", then 50d = 52-12. On the way: 13-native-1c (the GPU queue when the show is GPU-bound), 13-native-1e and 13.8d (the wall's clock). | Today the page reads each frame back and the app copies it to the Metal wall: 38.9 of 60 frames a second presented with headroom (13-native-1e), 11 to 14 a second and about 270 ms late when the show is GPU-bound at 512² (13-native-1b's measurements, the Air), and about 55 ms of fixed lead from the display link (13.8d). On the app's own surface the projector, NDI and Syphon take the same frame with no copy. | P; engine, so twice the calendar | Gate A; 50c, 50d = 52-12 |
| 2 | **54n-1. A version gate on the hand-over.** The hand-over takes Electron's bundle id, so every install updates into it, and the Mac app needs macOS 26 (its Info.plist already says so; the Swift package still says 14). Left: gate the update feed on the system's version, and keep a way back. | A bad update would land on every installed Mac at once. | S | none |
| 3 | **54n-2. Everything backed up to one file**: every preset, map, set and room setting. | Named in §13 with no id. It is the gig backup and the Electron-to-native migration at once. | S to M | none |
| 4 | **13-native-4, Sparkle,** built to the vendor's rules: no XPC services (they are for sandboxed apps), the key off the command line, signed deltas, an update deferred while a show is live. | Vendor docs. | M | none |
| 5 | **54n-3. Every video encoder in the Mac app given a bitrate and frame rate**, with a line in `npm run macshell`. | A realtime WebKit encoder set up without them outputs nothing and reports nothing (WebKit 264894): the TV feed and the stream would go black silently. | S | none |
| 6 | **39e and 13-exit restated for the Mac app** (a Swift host and a Node helper, not Electron's main process). | They still read "the main process's log". 12-mas, the Mac App Store, stays not for now. | S | none |
| 7 | **54n-4. Venue Wi-Fi written down**: a travel router or the Mac's own network, QR first; one Local Network Access line in `npm run controller`. Then **54n-5**, a round-trip and loss meter on the remote, and only after it an unreliable data channel for continuous controls. | Guest networks isolate clients; Chrome now prompts when a public page reaches a private address (vendor). | S; 54n-5 S then M | none |
| 8 | **54n-6. Game Mode eligibility declared** for the Mac app. | Vendor; it may not reach WebKit's GPU process. | S | none |
| 9 | **12-ship: the free iPhone and iPad app to TestFlight**, when the owner says go. The phone is the controller and unlocks nothing (the Mac holds the key), which keeps it clear of in-app purchase rules. | The owner: a free iPhone and iPad app, yes. | as written | owner's go |
| 10 | **54n-7. The site says plainly that Windows is the web for now.** | The Mac is leaving Electron while 13-win-app planned to ship it; nothing says so. | S | none |

**Parked, kept in the plan.** Windows and Linux builds (13-win-smoke, 13-win-app,
13-win-sign; the owner, 2026-11-28: sales first). An iPad as the paid instrument would
meet the in-app purchase rules the controller app avoids, so that is decided before it is
built (13.4-ipad, 13.7-ipad).

## 54p. Selling it

| # | Step | Why (evidence) | Size | Needs |
|---|---|---|---|---|
| 1 | **54p-1. Lemon Squeezy to Stripe's Managed Payments** (decided 2026-11-29: Managed Payments, which stays merchant of record as the store is today, and launch, 37f, goes straight onto it). The provider's migration tools are dated 2026-12-02; the build starts the day they arrive, and before it the migration guide is read and the events and signatures mapped. Then: a `Stripe-Signature` verifier; the completed-checkout and refund events mapped; both stores run for a month; keys sold before stay valid offline; a security review. | Lemon Squeezy stops processing on 2027-03-31 and no plan item named Stripe (verified). Checkout links and the licence Worker are built around Lemon Squeezy's signatures and events (code). | L. The estimate red team's count is 6 to 10 PRs and 3 to 4 weeks with Stripe's own onboarding (23.17, licences, took 9 PRs over 24 days); the scale says 4 to 9 weeks; then a month with both stores open. **Mid-December is the latest start that ends before 2027-03-31.** | the owner's sign-in to Stripe when the tools arrive; a security review |
| 2 | **54p-2. A bar for calling a build gig-ready:** crash-free show sessions at 99.5%, reported per build. Adopted 2026-11-29 (the plan's call at the owner's word; the bar is a label and can move). | Without 54r-2 there is no number at all; it is the one reliability figure a buyer would feel. The app is already sold, so the bar labels a build; it does not stop sales. | S | owner's call; 54r-2 |
| 3 | **54p-3. NDI's attribution checklist**: the trademark line in About, the SDK's licence file beside the binaries, the EULA's terms. | Vendor terms; NDI Out is live for Pro. | S | none |
| 4 | **54p-4. Why WebGPU failed, counted privately**, and the six TV loops played behind the "needs WebGPU" notice. | The only reach figure is an undated survey; a visitor who cannot run the plate sees a refusal. | S each | owner's word on the count |
| 5 | **Features named by what they do.** "The show hears the bar", "reads your DJ cues", "a look from a picture". The public site never says AI. | The owner's standing rule for chromaglass.art. | none | none |

## 54h. The plan itself

- **54h-1. A ranked "Now" in place of "This week"**: done with this section (`PLAN.md`). The
  sprint of 2026-11-21 ended on 11-28 and nothing replaced it, which is how Wave 1 slipped.
- **54h-2. Judging owed, counted and batched; no hard cap** (2026-11-29, the plan's call at
  the owner's word; it can change): `docs/judging.md` runs to
  §165 and 63 plan items are "not yet judged". The owner's eyes are the narrowest queue in
  the project, so work past what can be judged is inventory. A cap of 40 was proposed
  and not adopted: 63 already wait, so it would stop the picture's work the day it began.
  Instead: the count is printed with every week's review, an item overtaken by later work
  is retired with its reason, and what is left reaches the owner as one page a week, filmed,
  the most consequential first.
- **54h-3. Stale items closed with their reasons**, in the sections they live in: Wave
  1.1's "Left: … 14o-count" (archived as parked) and 14h's song-ID timeout (Song ID is
  retired); 39b "switch Feedback on" (the live build already carries the address);
  23.13-mail (the mail records now resolve, measured); Wave 7.5's list of items already
  archived; row 44's "not sold or promoted"; the running order's "as of 2026-09-27".
- **54h-4. The section files over their own size rule split** with `planmove.mjs`: §12
  (49.9 KB), §13 (45.6 KB), §44 (50.3 KB), measured 2026-11-29.
- **54h-5. The running order moved out of `PLAN.md`** at a moment when few PRs are open. It
  is 52 KB of the index's 140 and repeats the Sections table, so every session pays to read
  it twice; every open PR that edits a row would conflict on the day it moves.
- **54h-6.** Every speed number names its engine (Chromium or the Mac app's WebKit) and its
  run length. Every estimate gives PRs and calendar, Mac-hours and the owner flag (§53).
- **54h-7. Three corrections owed in text**, found by the tier red team: a stale list in
  §52's opening (it says no tier turns shading on or off and the GPU is not asked for
  `shader-f16` or an HDR canvas, both since shipped), the comment at `carry.ts:316`, and
  "open" used in two senses.
- **54h-8. Who plays the gig, and when.** Which Mac plays a show once the M5 Max is here,
  and the next gig's date, are the owner's to say; a date would set stage R's deadline.

## Ideas for later, ranked by impact for the cost

Each is new, has no date and enters "Now" only by the owner's pick. The long builds that
need the owner's rig sit at the end.

| Id | Idea | For whom | Size |
|---|---|---|---|
| 54x-1 | **Rewind breath:** "Back 5 s" crossfades the plate to a snapshot kept at a low rate. Any accident dissolves in a phrase. | every performer | M |
| 54x-3 | **A live tempo stage with a prior and a "how sure" value** (real-time PLP on spectral flux). | fewer half-tempo errors live | M |
| 54x-4 | **A felt beat, and arm and fire confirmed without looking** (the phone, Pencil Pro). | eyes stay on the wall | S |
| 54x-5 | **Protocol completions:** OSCQuery, Art-Net's ArtSync and sACN, MPE in. | VDMX, vvvv, lights, Seaboard and Push players | M |
| 54x-6 | **Apple Pencil as the pipette** on an iPad: pressure to depth, tilt to spread, roll to swirl, squeeze to drop. | iPad owners | M to L, owner |
| 54x-7 | **A coupled press and a "craft surface" of four physical rides:** one gesture moves force, area and dwell together, the solver doing the coupling. | skill that lives in timing | M |
| 54x-8 | **A look from a photo:** the palette from a poster, the grade matched. | delight | S to M |
| 54x-9 | **Learn by example:** a few posed controller and plate states, a small local fit between them, so one fader sweeps a chosen path through many settings. | performers | M |
| 54x-10 | **The owner's-hand autopilot:** a small model trained only on the owner's logged sets fills idle phrases, yields in a frame and shows a mark. The reference projects' code licences are unchecked. | rests mid-set; unattended hours | L, after 6-recordset |
| 54x-11 | **Stems for files, offline** (keeping only per-stem readings): kicks found under a bass drone. | sound on files | L |
| 54x-2 | **Fit the wall from the phone:** patterns on the projector, a burst of phone photos, corner pins and overlaps computed in a minute. The method's patent status is checked first. | load-in | L, owner |
| 54x-12 | **Audio notes as voices:** a guitar or piano on the microphone turned into notes (Basic Pitch, Apache-2.0, small enough for the browser) for the shipped notes-as-voices path (24.3). First its live latency and accuracy on one instrument. | players without MIDI | S to M |
| 54x-13 | **Masks from the room camera** (a dancer, the wall, a drum kit), in the Mac app only: the system's own person segmentation first. | areas that follow a person | M, later |

## Tests that are the owner's to design

Psychophysics questions no code reading answers; each settles a decision that is otherwise
a guess. None holds up a build.

- **Latency and agency, per gesture path.** At what added delay is each gesture (land-on, a
  pad on the beat, a slow pour, a flick; direct touch against phone-to-wall) detected, and
  when does the sense of control drop? Does the liquid's own inertia mask it?
- **Jitter against constant lag.** Is a constant 40 ms better than 25 ± 10 ms for strokes
  on the beat? Decides whether 54i-2 may add delay to remove jitter.
- **Sound and picture in a room.** The point of subjective simultaneity for a plate accent
  against a kick, at the desk and 20 m back; how wide for slow swells. Decides 54i-5's
  default lead and whether hats become texture (54i-7).
- **The assist mark and authorship.** When the plate quantises a press or an autopilot
  fills a phrase, does a visible mark keep the performer's sense of authorship calibrated?
- **Guidance that fades** on the practice plate, against full guidance, at 24 hours (36c).
- **The visible hand.** Does a hand's shadow (36d) raise ratings of the same plate?
- **The Stage-mode desk.** At what desk luminance and colour does the wall's dark detail
  stay visible; is live against next read at a glance by protan and deutan viewers?
- **Workload and recovery.** Two VJs, a dark stage, twenty minutes; slips coded from video;
  time to recover from a pulled HDMI, a pulled audio interface and a reload.
- **The first five minutes**, five first-time users thinking aloud.

## Not doing, and why

A WebGL port of a lighter solver (two engines to keep in step, and the thin gap would not
survive it); live source separation (it leaks, and it competes with the solver); a hot-spare
second laptop (the owner, 2026-11-27: no multi-computer linking); camera hand tracking as
a percussive input (50 to 100 ms and fragile under stage light); WebTransport for the
remote; a continuous frame-time controller in place of rungs; a language model loaded by
default (hundreds of megabytes and a fight with the solver for the GPU), or the browser's
built-in one as a dependency (desktop only, 22 GB of free disk); paid model-hosting compute
(a cloud cost); TV stores beyond
Google Play and Apple TV before there are buyers (12-tv-web-0, 12-tv-web, 12-tv-lg,
12-tv-samsung and the Roku, Fire and XR listings stay written, parked: adopted 2026-11-29,
the plan's call at the owner's word); more 120 Hz work before the M5 Max (projectors and the Air are 60 Hz).

## Sources

The non-visuals red team and research report with its notes (engine, instrument and
product, sound and show control, performer interaction, platforms), and its check of the
estimates against 1,033 merged PRs, 2026-11-29: in the project's files, not this repository.
