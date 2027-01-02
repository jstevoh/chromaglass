# 54. The show cannot stop: the gig, the instrument, the Mac app and selling (continued)

Part 2 of 2 of §54; it begins at 54n. The section starts in `54-gig-instrument-product.md`,
which has the first show (54r-0), the gig (54r) and the instrument's timing (54i).

## 54n. The Mac app, phones and TVs

*From the UI red team (§55, 2026-12-05), Mac app items read in the code and to be checked on
the Mac first: 55-17, 55-18, 55-19, 55-23, 55-30 and 55-32; tier locks 55-21 and 55-29 sit
with §54p.*

| # | Step | Why (evidence) | Size | Needs |
|---|---|---|---|---|
| 1 | **Gate A written as a parity list plus the soak.** What a Pro buyer has in the Electron build must be in the Mac app before it takes the download: NDI (13.3-7), OSC, Art-Net, Link, record and stream (13-native-5), system audio, updates (13-native-4), and 14s. | NDI shipped only in Electron; a buyer must not lose a feature by updating. Native work also grows as it goes: four PRs wrote twelve new items. | ~~S to write, by 2026-12-06~~ **written 2026-11-29: 54n-A below, 36 rows, 22 owed**; L to pass, by about 2027-01-03, rechecked against the list and held (54r-0b: the launch show plays in the Mac app, so this is a line of "Now") | 54r-1 |
| 1b | **13-native-6, the plate on the app's own Metal surface, named as the Mac app's next step after Gate A** (the owner, 2026-11-29), with 13-native-7 (each display's clock, EDR and P3 out) and 13-native-8 (Syphon and NDI from the surface) behind it, to Gate B. So that it is not blocked the day Gate A passes, 50c's remaining moves go first in "Next in", then 50d = 52-12. On the way: 13-native-1c (the GPU queue when the show is GPU-bound), 13-native-1e and 13.8d (the wall's clock). | Today the page reads each frame back and the app copies it to the Metal wall: 38.9 of 60 frames a second presented with headroom (13-native-1e), 11 to 14 a second and about 270 ms late when the show is GPU-bound at 512² (13-native-1b's measurements, the Air), and about 55 ms of fixed lead from the display link (13.8d). On the app's own surface the projector, NDI and Syphon take the same frame with no copy. | P; engine, so twice the calendar | Gate A; 50c, 50d = 52-12 |
| 2 | **54n-1. A version gate on the hand-over.** The hand-over takes Electron's bundle id, so every install updates into it, and the Mac app needs macOS 26 (its Info.plist already says so; the Swift package still says 14). Left: gate the update feed on the system's version, and keep a way back. | A bad update would land on every installed Mac at once. | S | none |
| 3 | **54n-2. Everything backed up to one file**: every preset, map, set and room setting. **Shipped 2026-11-29**: Set › Back up everything / Restore from backup… and the phone's More › Backup (`src/lib/showKit.ts`, `PhoneBackup.tsx`); 32 stores copied as their own strings, 25 left on the machine with a reason, the song memory merged; a first kit (#1114) still reads, as a merge. `npm run showkit` (26 lines: every key in `src/` accounted for, byte-identical onto a wiped machine and one with its own show, no secret in the file) and `npm run showkitapp` (10: the phone's and the desk's buttons, a real download and file chooser, a no writes nothing, the reload keeps it). | Named in §13 with no id. It is the gig backup and the Electron-to-native migration at once. | S to M | none |
| 3b | **54n-2b. The 12-06 export, round-tripped in the Electron app on the Air** before the set is exported from the candidate: export, a fresh profile, import, the show the same by eye and by `npm run showkit`'s key list. Then what the page cannot carry, by hand from the bring-up card (project files, private): the licence (sign in), each stream key (the Keychain, `desktop/keys.js`), the show key and OSC choice (userData/show.json, so the phone pairs again), the screen-recording grant. | The checks run in Node and Chromium; the Electron and WebKit storage of a real install has not been through it. | S | the Air |
| 3c | **54n-2c. The Mac app reads an Electron backup at first launch** (part of 13-native-handover): today the person exports from Electron and imports in the Mac app by hand; the hand-over could do it once, itself, from Electron's page storage. | 54n-2 makes the file; nothing moves it for them. | S to M | 13-native-handover |
| 4 | ~~**13-native-4, Sparkle,**~~ built to the vendor's rules: no XPC services (they are for sandboxed apps), the key off the command line, signed deltas, an update deferred while a show is live. **Shipped 2026-12-11** (PR #1443) but signed deltas, now 13-native-4c. | Vendor docs. | M | none |
| 5 | ~~**54n-3. Every video encoder in the Mac app given a bitrate and frame rate**~~ **Shipped** (2026-11-29, with 13-native-5, PR #1178): every encoder in `src/` already set both; `npm run macshell` now lists every encoder site (`scripts/macshell-live.mjs` `ENCODER_SITES`) and fails on one unlisted or a rule broken, and on a Mac probes the stream's encoders in the web engine for frames out. With a line in `npm run macshell`. | A realtime WebKit encoder set up without them outputs nothing and reports nothing (WebKit 264894): the TV feed and the stream would go black silently. | S | none |
| 6 | **39e and 13-exit restated for the Mac app** (a Swift host and a Node helper, not Electron's main process). | They still read "the main process's log". 12-mas, the Mac App Store, stays not for now. | S | none |
| 7 | **54n-4. Venue Wi-Fi written down** (**Shipped** 2026-12-25, `docs/plan/log/2026-12/25-54n-4-venue-wifi.md`): a travel router or the Mac's own network, QR first; one Local Network Access line in `npm run controller`. Then **54n-5**, a round-trip and loss meter on the remote, and only after it an unreliable data channel for continuous controls. | Guest networks isolate clients; Chrome now prompts when a public page reaches a private address (vendor). | S; 54n-5 S then M | none |
| 8 | **54n-6. Game Mode eligibility declared** for the Mac app. | Vendor; it may not reach WebKit's GPU process. | S | none |
| 9 | **12-ship: the free iPhone and iPad app to TestFlight**, when the owner says go. The phone is the controller and unlocks nothing (the Mac holds the key), which keeps it clear of in-app purchase rules. | The owner: a free iPhone and iPad app, yes. | as written | owner's go |
| 10 | **54n-7. The site says plainly that Windows is the web for now.** | The Mac is leaving Electron while 13-win-app planned to ship it; nothing says so. | S | none |
| 11 | ~~**54n-8. The native app asks for the local network in its own words.**~~ **Shipped** (2026-12-05): its `Info.plist` has `NSLocalNetworkUsageDescription` in Electron's wording, and `npm run macshell` (part 0b, in CI's `--core` too) holds that every `…UsageDescription` Electron's build declares is in the native plist naming ChromaGlass, read from both files, the reader proven on a copy with the local network's sentence cut out. The line from another machine is 54n-8b. | Found writing 54n-A (row 18): the Electron build declares it (`desktop/electron-builder.config.cjs`), the native plist did not. | S | none |
| 11b | **54n-8b. The packed app asked the Local Network question for itself, and a packet from a second machine reaching it**: OSC, Art-Net, the phone's page and Link from another Mac or a phone on the same Wi-Fi, with the app's own grant and once with it refused. | Found shipping 54n-8: `macshell`'s rig lines send to the Mac's own network address, the nearest one Mac comes, and a debug build run from a terminal is asked about as the terminal, so what macOS does for a packed app never asked is still unmeasured. | S | 13-native-4, a second machine |
| 12 | ~~**54n-9. The rig's lines run on the native app**~~ **Shipped** (2026-12-05): `npm run macshell` part 3 plays the rig at the native app (`scripts/macshell-rig.mjs`): a minted Pro key, OSC over the network changing the plate, the plate's colours to an Art-Net fixture, a desk's fader in, a MIDI fader and a DAW's clock through CoreMIDI and the controller's ring lit back, an OSC blackout held black on the rig, and a stand-in Live on the Mac's network pinged by the helper's Link peer, the page on its tempo and beat. Air, 2026-12-05 at de17178: `macshell` 143 of 146, all 13 rig lines green (MIDI clock 120.00 for 120.00; Link 123.000 BPM, the beat 0.4 ms apart; blackout held 29 frames); the 3 reds are the take's Duration (#1190) and 13-native-1g. On the way it found the page timing MIDI clock by delivery, not by each pulse's stamp (the native app read 105.8 and 200 BPM for 120): `useMidi.ts` now takes the stamp, with a `npm run rig` line that reads 133.16 BPM without it. New check doors, debug builds only: `CHROMAGLASS_CHECK_STORAGE` (what the page keeps, before its first line) and fixed ids on the check's MIDI ports. | Found writing 54n-A (rows 15 to 17): the native check proved the OSC menu and `show.json`, never a message reaching the plate; Art-Net and Link had no native line at all. | S | 54n-8 |
| 13 | **54n-10. The native show window joins the show server as the display**, and a phone's change reaches the plate: `desktop`'s second "show server" line, for this app. | Found writing 54n-A (row 22): the helper's server is proven to answer, the show window joining it is not. | S | none |
| 14 | **54n-11. The parity list held by a check**: a line that reads `npm run desktop`'s proof names and fails on any that 54n-A does not name, plus native lines for the two things no check holds in either app (the Mac kept awake through a show; closing the show with a projector open quits and frees the port). | Found writing 54n-A (rows 4, 7, 36): the list is otherwise true only on the day it was written. | S | none |

**Parked, kept in the plan.** Windows and Linux builds (13-win-smoke, 13-win-app,
13-win-sign; the owner, 2026-11-28: sales first). An iPad as the paid instrument would
meet the in-app purchase rules the controller app avoids, so that is decided before it is
built (13.4-ipad, 13.7-ipad).

### 54n-A. Gate A's parity list (written 2026-11-29; row 1's first half)

What a Pro buyer has in the Electron download today, each with the line that proves it
there and the line that proves it, or will, in the native app. It was read from the code
and the checks, not from memory: Electron's bridge (`desktop/preload.cjs`), its main
process's menus and handlers (`desktop/main.js`), its build's Info.plist strings
(`desktop/electron-builder.config.cjs`), `npm run desktop`'s proofs (`scripts/desktop*.mjs`),
against the native app's sources (`mac/Sources/ChromaGlassNative/`) and the three parts of
`npm run macshell` (`scripts/macshell*.mjs`), with their `OWED` and `MENU_OWED` lists.

Why a list and not "the desktop check passes": `npm run desktop` proves eighteen things
about the Electron app (twenty-four names by `npm run gatelist`'s count, 2026-12-19, which
reads them from the scripts), but a buyer also has things no line there proves (the Mac kept
awake, Link, Art-Net, a second song from files), and the native app's own check already
proves some of the eighteen another way. A row is the buyer's thing; its check is
whichever line would go red if the native app lost it. **Gate** says whether the row must
be done before the download changes: *yes* where a buyer who updates would lose
something, *after* where neither app has it or it waits on something the buyer does not
yet use. Size is the ledger's (S under a day, M a few days, L a week or more).

**Running the show**

| # | What the buyer has | Electron's proof | Native today | Native's proof | Item | Size | Gate |
|---|---|---|---|---|---|---|---|
| 1 | The show opens from the app's own server, on its licence, and the plate draws lit and moving | `desktop`: "opens", "lit plate" | done | `macshell`: "the app opens the show", "lit plate … in the native app", the helper's server lines | 13-native step 1 | shipped | yes |
| 2 | A covered show keeps drawing | `desktop`: "not throttled" | done | `macshell` windows part: "not throttled" | 13-native-2b | shipped | yes |
| 3 | A minimised show: the wall carries on | none | unproven (the page stops, as in a browser) | a real cast open, the show minimised, the wall's frame count rising | 13-native-2c | S | yes |
| 4 | The Mac stays awake through a show | none (`powerSaveBlocker` in `main.js`) | done in code (`AppDelegate.swift`, `beginActivity`) | none in either app: a line in 54n-11 | 54n-11 | S | yes |
| 5 | The licence: Free, Home and Pro gates, no key taken from the environment of a packed app | `desktop`: the "licence" lines | done | `macshell` host part: the licence door lines | 13-native-2a | shipped | yes |
| 6 | The packed app: its own frozen site inside (a deploy cannot change it), plays with the network off, its version stamped on the page, its icon, no debugger door, hardened-runtime entitlements | `desktop`: "network off", "version", "icon", "no debugger", "entitlements" | partly (2026-12-11, 13-native-4): Node, server and site packed inside and the site served frozen, no debugger door, hardened-runtime entitlements (`node scripts/macpack.mjs --check`); the page's own lines owed, 13-native-4d | the same five lines run on the packed native app | 13-native-4a, 13-native-node | M | yes |
| 7 | Closing the show, with a projector open, quits the app and frees its port | `desktop`: "quits" | partly: the helper follows the app when it is killed | the same sequence on the native app (54n-11) | 54n-11 | S | yes |
| 8 | Updates found and offered, never during a show; a signed, notarized build | `desktop`: "updates"; `npm run updates` | **done 2026-12-11** (PR #1443): `npm run macshell`'s updater lines, `updates` off `OWED`; signed and notarized in `desktop.yml`'s native job; the first release and an update round trip, 13-native-4e | `npm run updates` on the new updater; `updates` off `OWED` | 13-native-4 | M | yes |
| 9 | Installed copies move over by themselves, and a Mac below macOS 26 is never handed the native app | n/a | owed | the update feed gated on the system's version, tried on a throwaway copy | 54n-1, 13-native-handover | S | yes |

**Sound and control**

| # | What the buyer has | Electron's proof | Native today | Native's proof | Item | Size | Gate |
|---|---|---|---|---|---|---|---|
| 10 | System audio with no picker | `desktop`: "system audio" (`desktop-audio.mjs`) | done (CoreAudio tap) | `macshell` host part: "the tone this script is playing is in what the page heard" | 13-native-3 | shipped | yes |
| 11 | The page says so when macOS refused the system's sound | none (Electron's picker asks) | owed: a refused tap delivers silence and says nothing | a refused tap read from `SystemSound.stats` and shown on the page | 13-native-3a | S | yes |
| 12 | MIDI in and out, ports kept across unplugging | the engine's own Web MIDI | done (CoreMIDI shim) | `macshell` host part: the CoreMIDI lines | 13-native-3 | shipped | yes |
| 13 | System exclusive, for a controller that needs it | Chromium asks | refused, as a browser refuses it unasked | a sysex round trip with the permission question | 13-native-3c | S | after (no controller in the guide needs it) |
| 14 | A set played from files: the second song is heard | Chromium's `captureStream` | unproven, likely deaf at song two (`useSoundSource.ts`) | two files played in the native app, the ear's level after the second starts | 14s | S to confirm, M to fix | yes |
| 15 | OSC in (Pro): the menu, the port kept in `show.json`, and a message changing the plate | `desktop`: "OSC", "OSC closed" | done (54n-9) | `desktop`'s "OSC" line (UDP to `/chromaglass/setting/…`, the plate changes) on the native app | 54n-9 | shipped | yes |
| 16 | Art-Net out and in (Pro) | `npm run rig` (in Chromium, not the app) | done (54n-9) | `npm run rig`'s Art-Net lines with the page in the native app | 54n-9 | shipped | yes |
| 17 | Ableton Link (Pro): tempo and bar from the room | `npm run link` (the server's peer alone) | done (54n-9; another machine is 54n-8b) | `npm run link`'s peer answered from the native app's helper on the Mac's network | 54n-8, 54n-9 | shipped | yes |
| 18 | The local network at all: phones, TVs, OSC, Link and Art-Net, with macOS's Local Network question worded for ChromaGlass | the build's `NSLocalNetworkUsageDescription` | done (54n-8): the sentence is in the native `Info.plist`; a packed app's own grant from another machine is 54n-8b | `macshell` holds that the native plist carries every usage string Electron's build declares | 54n-8 | shipped | yes |
| 19 | Assistant Control (Home and Pro) in the Show menu, with its asks and notices | the menu item; `main.js`'s confirm, notify and dialog hooks | owed (on `MENU_OWED`) | `MENU_OWED` empty of it; the assistant's confirm answered in the native app | 44l-1c | S | yes |

**Outputs**

| # | What the buyer has | Electron's proof | Native today | Native's proof | Item | Size | Gate |
|---|---|---|---|---|---|---|---|
| 20 | A second screen gets the show with no click, filling it, no pointer on the wall | `desktop`: the "projector" lines | done on made-up displays | `macshell` windows part; a real wall unseen by any check | 13-native-2b; 13-native-2d | 2d S (the new Mac or a display plug) | yes |
| 21 | One screen, "Make it full screen", read as filled on a laptop with a notch | Chromium | owed: the chip and the hint stay up over a filled window | the notch case in `macshell`'s windows part | 13-native-2f | S | yes |
| 22 | The phone remote and TV link through the show server, the show window joined as the display | `desktop`: "show server" (both lines) | the server runs and Show Server Details prints the phone's link; the show window joining as the display is unproven | `desktop`'s "show window joined it as the display" on the native app, and a phone's change reaching the plate | 54n-10 | S | yes |
| 23 | NDI Out (Pro), with its menu items, About and trademark line | `desktop`: "NDI out" (`desktop-ndi.mjs`) | owed (`ndi` on `OWED`, three items on `MENU_OWED`) | `desktop-ndi.mjs`'s line on the native app; `OWED` and `MENU_OWED` without them | 13.3-7 (13.3-8's size fix, #1138, lands in Electron first) | M | yes |
| 24 | The live stream over RTMPS, landscape and portrait, stream keys kept safe on the Mac | `desktop`: "live" (via the Keychain on the Mac runner) | owed (`live` on `OWED`) | `desktop`'s "live" line on the native app; `live` off `OWED`; ten minutes to `scripts/rtmpListener.mjs` with skew and drops printed | 13-native-5 | M to L | yes |
| 25 | Every encoder outputs something (WebKit's realtime encoder is silent without a bitrate and frame rate) | n/a (Chromium) | owed | a `macshell` line per encoder | 54n-3 | S | yes, with 24 |
| 26 | Record a take that plays, in stereo | `npm run record` (Chromium) | unproven in WebKit; the system tap reaches the recorder folded to one channel | a take made in the native app plays, two channels | 13-native-5, 13-native-3b | with 24 | yes |
| 27 | Filming a window (`lib/filmCapture.ts`) | Electron's source picker (`pickSource.js`) | refused by the engine's own rule | a real click's request answered, then a film made | 13-native-3e | S | yes, with 24 |
| 28 | Files handed over (takes, presets, reports) saved to Downloads | Chromium | done | `macshell` windows part: the saved-file lines | 13-native-2b | shipped | yes |

**Moving over (13-native-handover)**

| # | What the buyer has | Electron's proof | Native today | Native's proof | Item | Size | Gate |
|---|---|---|---|---|---|---|---|
| 29 | `show.json` and `license.json` carry over | n/a | owed | a throwaway copy of an Electron install updated into the native app, both files read | 13-native-handover | S | yes |
| 30 | The page's storage carries over: user presets, MIDI and sound-learn maps, the set list, the room's settings | n/a | **the open question**: it lives in Chromium's profile, which the Mac's web engine cannot read | the route proposed here: 54n-2's one file, written by the last Electron release on its way out and opened by the native app on its first launch; a round trip on a throwaway copy, identical | 54n-2, 13-native-handover | M (after 54n-2) | yes |
| 31 | The MIDI ports a performer chose are still chosen | n/a | owed: a port's id is CoreMIDI's here and Chromium's hash there | the saved port found by its name once | 13-native-3d | S | yes |
| 32 | When it crashes or quits, the log says why | `desktop`: "a window gone" (its second half: a main-process error goes to the log, not a box, with the show still serving); Electron's main-process log | owed (39e and 13-exit still read Electron's main process) | the restated lines (54n's row 6) | 39e, 13-exit | S | yes |

**The gate's own run**

| # | What | Proof | Item | Size | Gate |
|---|---|---|---|---|---|
| 33 | The soak on the native app, the stream on | 54r-1a's `npm run soak` against the native app, every mark printed | 54r-1 | S (Air 3 h) | yes |
| 34 | The owner plays a set on it | the owner | 54r-0b | owner | yes |
| 35 | As fast as Chromium on the same looks | `13-native-speed` (2026-11-29): even at 256², the performer's measures even at 512² | 13-native-speed; 13-native-speed-2 (rerun cool and on the new Mac) | S | after |
| 36 | The list stays true | 54n-11: a line that fails when `desktop` gains a proof the list does not name | 54n-11 | S | yes |

**Found by the check that holds this list (54n-11, 2026-12-19)**

| # | What the buyer has | Electron's proof | Native today | Native's proof | Item | Size | Gate |
|---|---|---|---|---|---|---|---|
| 37 | Ambient TV: the plate steps thirty times a second and draws no faster than sixty on a 120 Hz screen, holding the rung it opened on | `desktop`: "ambient TV" | partly: the Show menu's pick reaches the page and ticks (`macshell` host part, "Ambient picked in the menu reaches the page and ticks"); the step rate and the draw cap are not read in the native app | the step rate at 30 and the draws under the cap with Ambient on, 60 again with it off, read from the page in the native app | 54n-12 | S | yes |
| 38 | A crash report can leave the app: the report Worker's address is in the build the app serves, and the Worker answers the app's origin | `desktop`: "workers" | unproven: `desktop.yml` hands the native build the address, and no line reads it from what the native app serves or asks the Worker from its origin | `desktop`'s "workers" line with the page in the native app | 54n-13 | S | yes |

**Not on the list, and why.** Syphon (13.2) is owed in Electron too (`DESKTOP_OWED: syphon`
in `desktop.yml`, which is why `desktop`'s "Syphon out" has no row), so no buyer has it to
lose; it comes with 13-native-8. The Metal
projector is the native app's alone (13-native-1b, a choice off by default), so its open
items, 13-native-1c, 13-native-1d and 13-native-1e, and 13.8d (the wall's clock) improve on
Electron rather than match it. Electron's own Metal wall (13.8a, `desktop`'s "Metal wall") is a road under test that
the page is told is not there. The first half of `desktop`'s "a window gone" (a show or a
hide sent to a destroyed window is dropped) guards a fault in Electron's own windows that
the native app has no code to have; its second half is row 32. 13-popup is a bug in Electron. 54n-6 (Game Mode) and
13-native-6 to 13-native-8 are beyond parity.

**The items the native PRs found, placed** (54n's row 1 counted twelve; there are fifteen ids). On the gate: 13-native-2c, 2d, 2f, 3a, 3b,
3d, 3e, 4a and 13-native-node. After it: 13-native-1c, 1d and 1e (the Metal projector) and
3c (system exclusive). Not the native app's: 13-popup. 13-native-speed-2 is a rerun, after.

**Found writing it** (new items, rows below the table): 54n-8 (row 18), 54n-9 (rows 15 to
17), 54n-10 (row 22) and 54n-11 (rows 4, 7 and 36). Found by 54n-11's check on its first run
(2026-12-19): 54n-12 (row 37) and 54n-13 (row 38), two proofs `desktop` makes that the
list written by hand had missed, and five it named without quoting (rows 10, 23, 32 and
the two in "Not on the list").

**Tally.** 38 rows (36 as written; 37 and 38 found by `npm run gatelist`, both owed, both S; the counts that follow are 2026-12-05's and the plan run recounts them). Done: 10 (1, 2, 5, 10, 12, 15 to 18, 28; 15 to 18 by 54n-8 and
54n-9, 2026-12-05). Done with a line still owed: 4 (4, 7, 20, 22). Owed: 20 (was 22). After the gate: 2 (13, 35). Of the owed, six are M or more: the
packed app (6), updates (8), NDI (23), the stream (24, with rows 25 to 27 riding on it),
14s's fix if the confirming run finds it deaf (14), and the storage (30), the one whose
design is not yet written.

**The date, rechecked (2026-11-29).** The gate's estimate, about 2027-01-03, holds, with
about a week of slack and two things that could take it. The three M to L builds are
each a thread and an afternoon or two of the Air, and fit between 12-02 and 12-20 around
the rehearsal show's Air days (12-01, 12-04's soak, 12-05, 12-10); the S rows go beside them
in any order, two or three to a PR. What could move it:

- **Row 30, the storage.** Its route needs a last Electron release that writes the file,
  and no release goes out between the candidate and the show (since 2026-12-08: 12-23 to
  12-30). So that release is either before 12-23 or 12-31 at the earliest, after 54n-2,
  with the hand-over tried on a throwaway copy before 01-07 (the gate is now about 01-10,
  for the launch show of 01-19). If the file cannot be written by Electron on its
  way out (an update that replaces the app before it runs once more), the fallback is the
  native app reading Chromium's storage itself, which is L and would move the gate.
- **Row 8, signing on macOS 26.** `desktop.yml` builds on `macos-15`; the native app needs
  macOS 26's SDK to build and macOS 26 to run its check. Whether a hosted runner offers it
  is not checked here; if not, the release is built on the Air's runner, which the
  rehearsals also need.

The owner's set (row 34) and the native soak (row 33) then fall between 12-24 and 01-02.

## 54p. Selling it

| # | Step | Why (evidence) | Size | Needs |
|---|---|---|---|---|
| 1 | **54p-1. Lemon Squeezy to Stripe's Managed Payments** (decided 2026-11-29: Managed Payments, which stays merchant of record as the store is today, and launch, 37f, goes straight onto it). The provider's migration tools are dated 2026-12-02; the build starts the day they arrive. **Prepared 2026-11-29:** the events and signatures mapped and the build cut into 8 PRs, 54p-1a to 54p-1h below. Then: a `Stripe-Signature` verifier; the completed-checkout and refund events mapped; both stores run for a month; keys sold before stay valid offline; a security review. | Lemon Squeezy stops processing on 2027-03-31 and no plan item named Stripe (verified). Checkout links and the licence Worker are built around Lemon Squeezy's signatures and events (code). | L. The estimate red team's count is 6 to 10 PRs and 3 to 4 weeks with Stripe's own onboarding (23.17, licences, took 9 PRs over 24 days); the scale says 4 to 9 weeks; then a month with both stores open. **Mid-December is the latest start that ends before 2027-03-31.** | the owner's sign-in to Stripe when the tools arrive; a security review |
| 2 | **54p-2. A bar for calling a build gig-ready:** crash-free show sessions at 99.5%, reported per build. Adopted 2026-11-29 (the plan's call at the owner's word; the bar is a label and can move). | Without 54r-2 there is no number at all; it is the one reliability figure a buyer would feel. The app is already sold, so the bar labels a build; it does not stop sales. | S | owner's call; 54r-2 |
| 3 | **54p-3. NDI's attribution checklist**: the trademark line in About, the SDK's licence file beside the binaries, the EULA's terms. | Vendor terms; NDI Out is live for Pro. | S | none |
| 4 | **54p-4. Why WebGPU failed, counted privately**, and the six TV loops played behind the "needs WebGPU" notice. | The only reach figure is an undated survey; a visitor who cannot run the plate sees a refusal. | S each | owner's word on the count |
| 5 | **Features named by what they do.** "The show hears the bar", "reads your DJ cues", "a look from a picture". The public site never says AI. | The owner's standing rule for chromaglass.art. | none | none |
| 6 | **54p-6. The Lemon Squeezy webhook carries no timestamp**, so a captured signed `order_created` could be sent again later. The `refunded:<order>` marker and the revoked-key check limit what a replay can file; Stripe's 5-minute window (54p-1b) closes it for new orders. Fix for the old door: remember each delivered order id and refuse a second filing that differs. | `verifyWebhookHmac` in `server/license-worker.js` checks only the HMAC of the body (code, 2026-11-29). The `ts=` it reads for Paddle's format has no age check either. | S | a security review (payments) |
| 7 | **54p-7. The Stripe door takes any sender's address.** Stripe's page asks for both a signature check and an allow-list of its published webhook addresses; 54p-1b does the first. Adding the second on Cloudflare means reading `CF-Connecting-IP` against Stripe's list (it changes, so fetched and kept, or built in and checked weekly), and a wrong list would refuse real orders, so it is weighed in 54p-1e's security review, not added blind. | Stripe's "Verify events are sent from Stripe" (read 2026-12-05); `server/stripe-webhook.js` reads no address (code). | S | a security review (payments) |
| 8 | **54p-8. A 100% off code on Stripe files nothing.** A session with `payment_status: no_payment_required` is held (`no payment`), as Lemon Squeezy never filed an order nobody paid for; a giveaway is the owner's to file by hand today. If the owner wants codes for press or friends, file them from a list of the owner's own promotion codes instead, so a leaked code cannot mint keys. | `fileStripeCheckout` in `server/stripe-checkout.js` (code, 2026-12-05). | S | the owner's word on giveaways |
| 9 | ~~**54p-9. A refund before the paid event (54p-1d) has no `stripe-order` to read.**~~ **Shipped 2026-12-05 in 54p-1d:** the refund and the door's test-mode rule read `held:key_<pi>` after `stripe-order:<pi>` (`stripeOrderFor` in `server/stripe-refund.js`; `npm run stripe-refund` 4). 54p-1c writes `stripe-order:<pi>` only when it files; a held order (unpaid, unknown link) leaves only `held:key_<pi>`, which carries the email. 54p-1d should read the hold too, or 1c write the order for held sessions, so a sandbox refund of a held order passes the door's test-mode rule and a live one finds the buyer. | `server/stripe-checkout.js`, `stripeTestModeAllowed` in `server/stripe-webhook.js` (code, 2026-12-05). | S | none |

### 54p-1's build (prepared 2026-11-29)

The Worker is deployed by hand from the Mac, never by a merge, so 54p-1b to 54p-1d can merge before the show without changing what is live. Every one is `review-owed`. New Stripe code goes in modules beside the Worker (`server/stripe-*.js`), since `license-worker.js` is 40 KB. Keys sold before need nothing: a key is an Ed25519 token our Worker signs and the app checks offline, and no part of it names the store. The signing key is not rotated during the move, and Lemon Squeezy's `/webhook` stays open until it stops on 2027-03-31, for refunds of its orders and for Mac builds that still carry its links.

| Lemon Squeezy today | Stripe Managed Payments |
|---|---|
| `X-Signature`: hex HMAC-SHA256 of the body, `WEBHOOK_SECRET` | `/stripe/webhook`, `Stripe-Signature: t=,v1=`: HMAC-SHA256 of `t.body` with `STRIPE_WEBHOOK_SECRET`; 5-minute window; any `v1` (two while a secret rolls); event ids remembered 30 days (retries run 3 days, unordered) |
| `order_created`, `status: paid`; `pending`/`failed` held | `checkout.session.completed` with `payment_status: paid`; `unpaid` held until `checkout.session.async_payment_succeeded`; `async_payment_failed` files nothing |
| `first_order_item.product_id` against `LS_*_PRODUCT_IDS` | the session's `payment_link` against built-in ids and `STRIPE_*_LINKS` (no API key); unknown link held |
| `user_email`; key id `key_<order>` | `customer_details.email`; key id `key_<payment_intent>`, with `stripe-order:<pi>` so a refund finds the email |
| `checkout[email]` prefill | `prefilled_email`; `locked_prefilled_email` for Upgrade and the pack, which must match the Home key's email |
| `meta.test_mode` filed only for `TEST_MODE_EMAILS` | `livemode: false`, the same rule and list |
| `order_refunded`, `refunded` vs `partial_refund` | `charge.refunded`, `refunded: true` vs false; found by `payment_intent` |
| no chargebacks | `charge.dispute.closed`, `status: lost`, as a full refund |

| # | Step | Check | Merges |
|---|---|---|---|
| 54p-1a | `chromaglass.art/buy/<tier>` addresses for every Buy button, `pro.html` and the phone's TV link, forwarding to today's checkouts with the email kept, so a store change needs no Mac app release | `tiers`, `signin`, `presskit` match the new addresses as strictly as today's | after the show |
| 54p-1b | The Stripe door: signature, window, rolled secrets, dedupe, test-mode rule, 64 KB cap; every event answered 200, nothing filed. **Built 2026-12-05** in `server/stripe-webhook.js`, routed from `license-worker.js`; 22 lines green, each of 8 mutants of the door (no window, past-only window, no dedupe, no test-mode rule, first `v1` only, no cap, body-only HMAC, no order lookup) turns at least one red. Merges after its review; deploys nothing | new `npm run stripe-webhook` (good, bad, stale, rolled, replayed, oversize, test mode, idle, nothing filed) | by 12-12 |
| 54p-1c | Paid checkout files Home, Pro, Upgrade, Pack, the filing code shared by both stores; held orders. **Built 2026-12-05** in `server/stripe-checkout.js` (the product by the session's Payment Link against `STRIPE_*_LINKS`, key `key_<pi>`, `stripe-order:<pi>` as `{ email, keyId, kind }`; unpaid, no payment, unknown or missing link, subscription, no email held; `async_payment_succeeded` files and clears the hold) and `server/license-filing.js` (`fileNewKey`, `fileUpgrade`, `orderRefunded`, `holdRecord`, now called by Lemon Squeezy's door too). Two old-door bugs found and fixed on the way, both stores: a store order's paid event sent again after an Upgrade or a pack signed the Home back over the Pro key (packs gone), and an Upgrade sent twice upgraded the Pro over itself so `replaces` lost the Home. 20 lines green, each of 9 mutants turns one red; `license-worker` 62/62 with the new 13r. Merges after its review; deploys nothing | new `npm run stripe-checkout` (`license-worker`'s filing cases with sandbox events, plus a Lemon Squeezy Home upgraded on Stripe) | by 12-12 |
| 54p-1d | Refunds (full, partial, before the paid event, upgrade puts the Home back, pack) and lost disputes. **Built 2026-12-05** in `server/stripe-refund.js` (`charge.refunded` acts only at `refunded: true`; `charge.dispute.closed` only at `lost`, never on a dispute opening; the order found by `stripe-order:<pi>`, then `held:key_<pi>` (54p-9), then the charge's email, the checkout's email first because the card's may differ) and `refundOrder` in `server/license-filing.js`, Lemon Squeezy's refund moved there unchanged and now called by both doors, so an Upgrade refunded on either store gives back a Home bought on either. The door's test-mode rule reads the hold too. One old-door bug fixed on the way, both stores: the same refund twice wrote a bare `{ id, revoked }` over the revoked record, losing its email, order and token. The review of #1209's notes folded in: a Lemon Squeezy Upgrade sent twice (13s), the resent Home answered with the key's tier (13t), a direct upgrade of a key already Pro writes nothing (13u). 15 lines green, each of 14 mutants turns at least one red; `license-worker` 65/65, `stripe-webhook` 22/22 (7b now a partial refund, so the door's line reads the door alone), `stripe-checkout` 20/20. Merges after its review; deploys nothing | new `npm run stripe-refund` (full, partial, before the paid event, a held order, upgrade, both stores both ways, packs, disputes, twice, another card email, a stranger) and `license-worker` 13s to 13u | by 12-12 |
| 54p-1e | The security review's fixes; a sandbox Worker with its own KV first, then the live Worker deployed with the door idle | each product bought with the sandbox card and refunded, in the PR | 12-15 |
| 54p-1f | Terms and privacy name Stripe and Link; the sheet's Orders link goes to Link, Lemon Squeezy's kept to 03-31; phone sheet the same | `tiers`, `signin`, `npm run phone` | 12-19 |
| 54p-1g | The switch: buy addresses to Stripe's live links, live link ids built in, one real purchase and refund | `tiers`, `signin`, `presskit`; the live round in the PR | 2027-01-12, before the launch show |
| 54p-1h | The old door retired after Lemon Squeezy stops; the owner's direct revoke stays | `license-worker` | April 2027 |

Decided 2026-11-29 (the plan's calls at the owner's word; all reversible): Stripe prices Home $29, Upgrade $170, Pro $199, the same as the live Lemon Squeezy checkout since 11-29; buy links through `chromaglass.art/buy/<tier>` (54p-1a); the switch on 2027-01-12. To confirm on the sandbox when the tools arrive: that `charge.refunded` and `charge.dispute.closed` reach the endpoint under Managed Payments, where Stripe handles refunds and disputes as the merchant of record (54p-1d acts on them); that a Payment Link's completed event carries `payment_link` and `payment_intent` under Managed Payments (if not, 54p-1c reads the session's line items with a restricted read-only key), and whether the tool copies the Upgrade and the Moiré Pack as their own products. The owner's part: the Stripe sign-in and the tool, the tax code Downloadable Software (`txcd_10202000`), the business verification, a typed OK and the typed secret for each Worker deploy, and Lemon Squeezy's order history exported before 03-31.

## 54h. The plan itself

- **54h-1. A ranked "Now" in place of "This week"**: done with this section (`PLAN.md`). The
  sprint of 2026-11-21 ended on 11-28 and nothing replaced it, which is how Wave 1 slipped.
- **54h-2. The judging backlog, skipped** (the owner, 2026-11-29: "Skip the judging for
  everything that's sitting around. Just get everything merged and live"). `docs/judging.md`
  runs to §165 and 63 plan items read "not yet judged". All are taken as they shipped; a PR
  that was held for the owner's eyes merges in its own thread; and from here judging never
  holds a merge. A red check is not a judging hold: its cause is still fixed, and a change
  to a check's bar is still the owner's own answer. ~~Left *(S, one PR)*: mark the 63 in
  their sections as "not judged, taken as shipped 2026-11-29" so `planarchive.mjs` can move
  the ones that are otherwise closed.~~ **Done** 2026-11-29: every open item in the live
  sections that names a judging was read (about 140 blocks, the 53 and 54 sections left out).
  34 whose only owed work was the owner's judging are struck and marked "not judged, taken as
  shipped 2026-11-29 (54h-2)", and `planarchive.mjs` moved them (38 blocks with two shipped
  parents and two QA items it found closed, 22 KB, 2177 ids before and after); two shipped
  lines that only owed a sitting (13.4's maps, 37x-11's film) say the same where they stand,
  as do the 20 "not yet judged" notes in PLAN.md's ledger. 29 items that still owe code
  besides a judging keep their place with the judging marked "judging skipped 2026-11-29,
  54h-2". The rest were left as they were: a red check, a check's bar, a choice or an account
  step put to the owner, or work not built yet.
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
- **54h-8. Who plays the gig, and when: answered** (the owner, 2026-11-29). The new Mac is
  the default show rig from its arrival, with the Air as the fallback, and the first show
  is the online one of 2026-12-30 (54r-0; about 2026-12-13 until the owner moved it on
  2026-12-08), which is stage R's deadline.

## Ideas for later, ranked by impact for the cost

Each is new, has no date and enters "Now" only by the owner's pick. The long builds that
need the owner's rig sit at the end.

| Id | Idea | For whom | Size |
|---|---|---|---|
| 54x-1 | **Rewind breath:** "Back 5 s" crossfades the plate to a snapshot kept at a low rate. Any accident dissolves in a phrase. | every performer | M |
| 54x-3 | **A live tempo stage with a prior and a "how sure" value** (real-time PLP on spectral flux). | fewer half-tempo errors live | M |
| 54x-4 | **A felt beat, and arm and fire confirmed without looking** (the phone, Pencil Pro). | eyes stay on the wall | S |
| 54x-5 | ~~**Protocol completions:** OSCQuery, Art-Net's ArtSync and sACN, MPE in.~~ **Shipped** (ArtSync & sACN in `63-5` #2675; OSCQuery 1.0 + `_oscjson._tcp.local` & MIDI MPE in #2680). | VDMX, vvvv, lights, Seaboard and Push players | M |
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

Also, for 54r-0 and "Now": a pre-mortem of the first show and a read of the plan from a
buyer's seat, both of 2026-11-29 (the project's shared files).

The non-visuals red team and research report with its notes (engine, instrument and
product, sound and show control, performer interaction, platforms), and its check of the
estimates against 1,033 merged PRs, 2026-11-29: in the project's files, not this repository.
