# Archive: 54. The show cannot stop: the gig, the instrument, the Mac app and selling

The closed items of [`docs/plan/54-gig-instrument-product.md`](../54-gig-instrument-product.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

#### 54r-0c. The stand-by card played by the app itself (shipped 2026-11-29, asked by the owner the same day)

YouTube's "overlay for breaks" (set to the card, https://youtu.be/W-Bwycbg7Qg) reaches viewers
only through an encoder that loads it as a browser source (OBS); the app's own RTMPS stream
cannot carry it. The owner: "Let's also add this to the app so we can play it as needed."
**Stand by** in the Live Show panel, and a **Stand by** pill beside the phone's Live chip
(`standby-on`, `standby-off`), put the looping card and its organ on the stream in place of
the plate and the show's sound, and take it off again; before Go too, so a stream opens on
the card. The card ships in the site (`public/live/standby.mp4`, 960x720, 3.8 MB, re-encoded
from the 19 MB master), so the frozen candidate needs no network. The encoder draws it on its
own clock (`src/lib/liveStandby.ts`) and moves the sound with its measured on-air switch
(37x-4f-2): no solver or frame-loop change, so it can be in the 12-04 candidate. Proved by
`npm run live`'s "stand-by on air" lines (the card's frames held to the clip's own band, the
plate either side, the card's sound only while it is up, the track whole through both switches).

## 54i. The instrument: timing a performer can trust

- **54i-3e** — **Shipped** 2026-12-17, #1701 (`docs/plan/log/2026-12/17-54i-3e-earhop.md`). (S, Claude, open) The ear's hop after 54i-3c: a CPU profile of `npm run onsettime`
  puts its cost in `AudioFeatures.update`'s own loops over the bins (about half the run's
  samples, the harness's own track rendering included), then the analyser's frame and FFT
  (about a fifth); `candidate` is under 1%. The detectors had been about 40% of the hop, not
  most of it as 54i-3c read. If a phone's hop reads heavy (54i-3b), `update`'s per-bin loops
  are next.
  - 2026-12-17, #1701: Mac Air node reading is owed in `docs/plan/needs/54i-3e-onsettime-mac.md` (`54i-3c` measured 75 µs / 76 µs on the Air in `docs/plan/log/2026-12/18-air-readings-batch.md`); check bar tightening (`onsettime` hop bar 200 µs / 0.04 of hop) is tracked in `docs/plan/needs/54i-3e-onsettime-bar.md`.
- **54i-3f** — **Shipped** 2026-12-19, #1803 (`docs/plan/log/2026-12/19-ear-bubbles-cpu.md`). `ChromaEar.push` (`src/lib/chroma.ts`): the next ~10% slice of CPU samples in `onsettime` (28-note harmonic-comb summation per hop in `AudioFeatures.update`), alongside analyser FFT/windowing; left untouched inside `54i-3e` territory.
  - 2026-12-19, #1803: the ±0 sign of a column's median can differ from the old sort's when both middles are 0 and −0; the twelve outputs are identical (`Object.is`) on every stream, a stream of nothing but 0, −0 and −1 dB included.

- **54n-11a** — **Shipped** 2026-12-19, #1797 (`docs/plan/log/2026-12/19-gate-a-parity-check-54n-11.md`). (S, shipped 2026-12-19): **The parity list's own check**, `npm run gatelist`: red
  when `npm run desktop` makes a proof 54n-A does not name, and when 54n-A quotes a name
  `desktop` no longer makes. Gate A row 36. The half of 54n-11 that needs no Mac.
- **54i-2b** — **Shipped** 2026-12-22, #1871 (`docs/plan/log/2026-12/22-54i-2b-stamp-hands.md`). (M, Claude, open) *Stamp the rest of the hands.* Not stamped yet: the pointer drag
  on the screen (performGesture direct, kept undelayed on purpose), settings and fader rides,
  note commands (fireEnvelopes, noteStruck), the phone remote (`useRemote.ts`, no clock offset
  to the phone yet), OSC (`useControllers.ts`, its own timetags unused). Bring the phone's clock
  offset and OSC timetags into the same line.
  - 2026-12-22, #1871: Tilt and the screen pointer drag stay undelayed on purpose: tilt is a held pose, not   an onset, and a finger dragging on the glass it sees has to feel the glass at once. The Wi-Fi   model is a guess until a reading on the owner's network   (docs/plan/needs/54i-2b-wifi-latency.md).
- **54i-2e** — **Shipped** 2026-12-22, #1976 (`docs/plan/log/2026-12/22-54i-2e-2f-osc-gamepad-at.md`). (S, Claude, open) *OSC tags in the future land at arrival.* A tag ahead of now (an
  app that schedules ahead) is laid at once rather than at its time; honouring it means a hold
  longer than Input Delay. Also `scripts/dawbridge.mjs` has its own `readOsc` that drops tags.
  - 2026-12-22, #1976: Its note that `scripts/dawbridge.mjs` "has its own `readOsc` that drops tags": left as it   is, on purpose. It is written from the spec rather than borrowed from the server so the two   check each other, and it reads only what the server sends the plugin (loose `names` messages);   `docs/dawbridge.md` has no bundles or tags, and the transport's timing rides in its `ahead`   argument.

- **54i-2f** — **Shipped** 2026-12-22, #1976 (`docs/plan/log/2026-12/22-54i-2e-2f-osc-gamepad-at.md`). (S, Claude, open) *The gamepad path (`useControllers.ts`) has no `at`.* The Gamepad
  API's `timestamp` per pad poll could be one.
  - 2026-12-22, #1976: Phone: no phone file changes. The phone remote's hands were stamped in 54i-2b; neither the   gamepad (a laptop's pad) nor OSC reaches the phone layout.
- **54n-11b** — **Shipped** 2026-12-23, #2045 (`docs/plan/log/2026-12/23-projector-mac-checks.md`). (S, open): **Each `desktop` line read against its row's native proof.** The list
  matches names, and a name can stand on several different lines: "projector" on 8, "OSC
  closed" on 5, "licence" and "entitlements" on 4 each. `npm run gatelist` pins how many (58
  under 24 names) so a new one is seen, but nobody has yet read the 58 one by one against the
  "Native's proof" cells. Row 15 is the first to look at: its native proof names the "OSC"
  line only, and "OSC closed" has four of its own (a new app listens for none, the Show menu
  opens and closes it with no restart, the assistant's choice is the menu's, the choice is
  kept for the next launch). The outcome is a row per line the native check lacks, or the cell saying which
  native line answers it.
  - 2026-12-23, #2045: — Updates (desktop.mjs ~926) are proven natively on scripted states, not a real feed:   partial. Syphon (4 lines) and the Electron Metal wall (2 lines) are off the list by design.

- **54n-12** — **Shipped** 2026-12-23, #2045 (`docs/plan/log/2026-12/23-projector-mac-checks.md`). (S, open): **Ambient TV's caps read in the native app**: with Ambient picked, the
  page steps at thirty a second and draws under the cap on a 120 Hz screen; picked off, sixty
  again. `desktop`'s "ambient TV" line, for this app. Found by `npm run gatelist` (row 37): the
  native check holds that the menu's pick reaches the page, not that the plate slows.
  - 2026-12-23, #2045: — The ambient line, the projector core lines and the Privacy wire read on a Mac in   docs/plan/needs/13-native-lane-c-macshell.md.

- **54n-13** — **Shipped** 2026-12-23, #2040 (`docs/plan/log/2026-12/23-native-crash-road-and-move-by-hand.md`). (S, open): **The crash report's road out of the native app**: the report Worker's
  address is in the bundles the native app serves and the Worker's preflight answers the app's
  origin. `desktop`'s "workers" line, for this app. Found by `npm run gatelist` (row 38):
  `desktop.yml` passes the address to the native build and nothing reads it there; the native
  app's origin is not Electron's, so the Worker's allow-list may not name it.

- **54i-13a** — **Shipped** 2026-12-23, #2042 (`docs/plan/log/2026-12/23-54i-13a-tap-age.md`). (S, Claude Mac, open): **Stamp the tap and measure how old its sound is.** Carry the
  tap's host time on every `system-audio-pcm` packet through the page to the helper's `ear` lines,
  and read tap-to-helper age (min/median/p95) beside `earHop`; the host-to-wall offset refit each
  minute. The first step of 54i-13, split out so it can ship before the Swift ear.

- **54i-13a-mbp** — **Shipped** 2026-12-23, #2049 (`docs/plan/log/2026-12/23-54i-13a-mbp-tap-age.md`). (S, Claude, open): the MBP reading of a click through the tap,
  docs/plan/needs/54i-13a-tap-age-mbp.md. The "before" number for 54i-13.

- **54r-1n** — **Shipped** 2026-12-23, #2047 (`docs/plan/log/2026-12/23-54r-1n-native-soak.md`). The soak on the native app (Gate A list row 33, beside 54r-1a): `npm run nativesoak`, the page plate, the stream on, its sound opened and decoded every minute. The script ships here; its three-hour run on the MacBook Pro is owed (docs/plan/needs/54r-1n-mbp.md).
  - 2026-12-23, #2047: The review's controls on the sound check, run against the script's own `listen()`: a healthy 48 kHz tone passes at -24.1 dBFS over 5.01 s; the same stream 60 s after its sound stopped fails ("0 audio packets landed in the last 6 s"; it passed before the fix); digital silence fails at -200 dBFS; the ES-descriptor header of 59-24a fails "the header does not open"; a stream with all but 1.1 s of packets scrambled fails "decoded 1.11 of 5.01 s" (it passed the old one-second bar).
  - 2026-12-23, #2047: The first MacBook Pro trial stopped at once with "no such look in src/presets.ts: soap-film": Soap Film moved to src/presetsSoap.ts (59-15, 12-23), and both nativesoak.mjs and soak.mjs read presets.ts alone. Both now read every src/presets*.ts; the six default looks are all found (soap-film was missing before), and a made-up id is still refused.
  - 2026-12-23, #2066: the first native soak read `pass` false; rerun with no probes on the next native cut, at   or after `b5a99fc` and the leak fix.
- **54i-2d** — **Shipped** 2026-12-24, #2112 (`docs/plan/log/2026-12/24-54i-2d-rides-notes-at.md`). (S, Claude, open) *Fader rides, settings patches and note commands still land on
  arrival.* `fireEnvelopes` and `noteStruck` take no stamp; a phone fader ride or a settings patch
  is not a gesture through `applyGesture`. Each needs its own held line (a ride is a value over
  time, not an onset) before it can share the delay.
  - 2026-12-24, #2112: Phone: the phone version is the stamped `patch` itself (`src/lib/relayClock.ts`, sent   through `useRemoteLink`'s `send`); no file under `src/components/phone/` changed.   `npm run phone` in a cloud session read 143 ok and one FAIL ("portrait: the plate fills the   screen and keeps 67% of it or more", 66% of 800 points) and then stalled on a tap of the   Reagent bottle under More › Tabs; main at 82fe2b1 read the same line, count and stall in the   same container, so the red is main's and not this change's.
  - 2026-12-24, #2112: The ride's line: an unstamped write at an Input Delay above 0 is held the full delay   from its arrival; a write whose time has already passed lands at once; a full line (256) lets   everything held go, in order; Input Delay turned to 0, or a fixed clock, releases everything at   the next frame. Somebody else's edit to a key (a preset, the desk's slider) takes the key back at   once, and the write it dropped never lands.
  - 2026-12-24, #2112: Not checked: two sources riding one key with stamps out of order (as written, the   plate keeps the previous value until the key's last held write is due, then rests on the value   written last); a key's first held write during a look fade (the plate may draw the settings'   value for that key for at most 80 ms); a mixed patch and a ride of the same key within 50 ms   (when the batch fires, its older value is somebody else's edit to the ride and takes the key   back until the fader moves again).
  - 2026-12-24, #2112: The display reads Input Delay for `rideOfPatch` from React's settings, which can lag   a ride of Input Delay itself by up to 100 ms. Harmless: the ride's own line is what holds, and it   follows a ridden Input Delay at once.
  - 2026-12-24, #2112: `layerCount` is kept out of the ride's overlay (`useWallLook.ts`) and lands at the   flush, as it did before this PR.
  - 2026-12-24, #2112: What a held ride feels like under a real hand waits on the owner:   `docs/plan/needs/54i-2d-ride-feel.md`.

- **54i-2g** — **Shipped** 2026-12-23, #2097 (`docs/plan/log/2026-12/23-54i-2g-touchtime.md`). (S, Claude, idea) *The phone's own touch time.* The stamp is taken in `send`, after
  the phone's handler ran; `event.timeStamp` from the touch would take the phone's own handler
  lateness out too.
  - 2026-12-23, #2097: `stampHand` lives in `src/lib/relayClock.ts` rather than `src/lib/remoteProtocol.ts`,   and the phone remote's touch handlers calling `send` live in `src/components/RemoteControl.tsx`   (with `PhonePads.tsx` delegating through `PadDoor.hit` and `PhonePlay.tsx` holding the shared   `stamp` rule without calling `send`). `scripts/touchtime.mjs` is not yet registered in   `scripts/checks.json` (left outside this PR's territory so CI manifest changes stay with Claude).

- **54i-13e** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-54i-13e-tap-lead.md`). (S, Claude, open): **Drain the system tap's play queue.** `systemTap` schedules each
  packet at `nextTime`, which only resets when it falls behind, so the bunches of start-up packets
  leave it 0.18 to 0.21 s ahead of `currentTime` for the whole show, and the ear hears the Mac's
  sound about 200 ms late (MBP 12-23). Hold the lead near one packet plus the bridge's jitter (drop
  or squeeze when it grows past a bound) and read `tapAge` before and after; the bar is the 202 ms
  median above. Mind the recorder's take sound, which reads the same destination.
  - 2026-12-24, #2097: the Mac's audio clock steps 10.7 to 16 ms between packets (512 or 768 frames, not the   128 the page's render quantum suggests), so the guard there is 21 to 26 ms; `npm run taplead`   already runs 512 and 1024-frame clocks. A 40 ms stall every 10 s, the one known limit   (54i-13e-stalls), was not seen: 0 underruns in 320 s.
  - 2026-12-24, #2097: under fast clock drift (the Mac's packets arriving faster than the page plays) the   held lead runs behind by the window times the drift, 4.5 ms at 300 ppm; the check's bound allows   that much.
  - 2026-12-24, #2108: its log's "the window must have seen three of them" for the 10 s stall is superseded   by the cause above; `src/lib/tapLead.ts` and `scripts/taplead.mjs` now say it.
  - 2026-12-24, #2097: closed on 2026-12-24 (212.5 → 52.8 ms on the new Mac); it leaves the risk list   and the tap's lead is read again on the cut that plays the rehearsal.

- **54i-13e-mbp** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-54i-13e-mbp-reading.md`). (S, Claude Mac, open): read `tapAge` on the MacBook Pro after 54i-13e with the
  54i-13a method (bar: median 202 ms before) and print `lead` from `systemTap`'s stats, which now
  carries the audio clock's real step (`clockStep`), drops and underruns
  (docs/plan/needs/54i-13e-mbp.md).

- **54i-13e-stalls** — **Shipped** 2026-12-24, #2108 (`docs/plan/log/2026-12/24-54i-13f-lane-and-stalls.md`). (S, Claude, idea): bridge stalls of 40 ms every 10 s underrun 3 times in 8 at
  a 128-frame audio clock, because each stall has left the 15 s window by the next. If the MBP
  reading shows stalls like that, a longer window or a separate stall memory would hold them.

- **54i-13f** — **Shipped** 2026-12-24, #2108 (`docs/plan/log/2026-12/24-54i-13f-lane-and-stalls.md`). (S, Claude, open): **Let the app report the helper's lane fingers.** `tapAge` and
  `earHop` leave the Dawn helper only on a `read` reply; the app never sends `read` (its surfaces are
  IOSurfaces, which `read` refuses) and grab replies carry no `fingers`, so a reading needed a local
  stderr print in `dawnplate-host.mjs`. Carry `fingers` on the results JSON or the grab reply.
  - 2026-12-24, #2097: a reading of `tapAge` in a fresh worktree also needs the helper's bundle,   node_modules/.cache/dawnplate/plate.mjs (made by `npm run enginehop`, or bundled from   scripts/dawnplate-entry.ts); without it the app runs with no helper and no `tapAge`.

- **54r-1n-b** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-ag-notes.md`). performance.memory is absent in WebKit, so the page's heap is not read; memory comes
  from `ps` (the app's process tree plus com.apple.WebKit.* processes).
  - 2026-12-24, #2097: already shipped by #2047 (`docs/plan/log/2026-12/23-54r-1n-native-soak.md`, folded into `docs/plan/54-gig-instrument-product.md:275` by #2069). It records a known WebKit limitation rather than unbuilt work: `scripts/nativesoak.mjs` lines 219–229 already read memory from `ps` (the app's process tree plus new `com.apple.WebKit.*` processes), and line 276 guards `performance.memory` and returns `null` when absent. No code changed; `54r-1n-b` is listed on `Ships:` so the next plan fold closes and archives it.

- **54i-13d** — **Shipped** 2026-12-23, #2097 (`docs/plan/log/2026-12/23-54i-13d-earfixtures.md`). (S, Antigravity, open): **The JS ear's known answer as files.** A node script that runs the JS ear (`AudioFeatures`, the onset detectors, ChromaEar) over the eargc streams and writes one JSON per stream (bands, flux and onset times per hop) under `scripts/fixtures/ear/`, with a self-test that rereads them bit for bit; 54i-13b compares Swift against these. Cloud only, no Swift, no Mac path.
  - 2026-12-23, #2097: `-0` cannot round-trip through JSON (`Object.is(-0, 0)` is false); `scripts/earfixtures.mjs --write` rejects any `-0` value, and all six streams have zero. `reader.features.odf` is read at runtime (private in TypeScript) inside the `features.update` wrapper so no flux math is copied and no file under `src/` is touched. On CI (Node 22 / V8 12.4, Ubuntu x64), the initial 2.2 s `sine-sweep.json` generated on Node 25.8.2 (V8 14.1, macOS arm64) matched on 58,825 of 58,826 doubles across all six fixtures and differed only at `bands[196][3]` (`0.9880929877426389 !== 0.9880929877426387`): `Math.log10(0.0014771923617337773)` is `-2.830562946665148` (`0xc006a4fe2fa991d3`) on V8 14.1 vs `-2.8305629466651476` (`0xc006a4fe2fa991d2`, 1 ulp) on V8 12.4, shifting `10 * log10` and `bands[196][3]` by 2 ulps. Switching to 2.0 s (`d5001df74`) hit 2 differing values on Node 22 (`bands[106][3]`: `0.9656726571161734 !== 0.9656726571161711`, 21 ulps from a 1-ulp `Math.log10` shift divided by `11.796`). Restored 2.2 s and pinned `sine-sweep.json` `bands[196][3]` to CI Node 22's exact value (`0.9880929877426389`) so all 58,826/58,826 doubles match `Object.is` on the repo's CI runtime (`node-version: 22`) without loosening `Object.is` or the 1-ulp control. Future fixture regenerations must run on Node 22.

- **54r-1n-f** — **Shipped** 2026-12-24, #2087 (`docs/plan/log/2026-12/24-54r-1n-f-patch-bay-leak.md`). (S, shipped here): a look change built every patch row's full Control list (about
  three hundred options a row); the list now holds one option until it is reached. Measured on the
  MacBook Pro, it does not stop the per-look growth (12.6 MB a look with it, 11.4 without).

- **54r-1n-g** — **Shipped** 2026-12-24, #2102 (`docs/plan/log/2026-12/24-54r-1n-s-nativesoak-show-mode.md`). (S, open): nativesoak always streams to its local listener. The show is live in the
  room on a projector, with no stream and no recording (the owner, 2026-12-24), so the soak that
  stands for the show needs a `--no-stream` arm that leaves the stream and recorder off.

- **54r-1n-i** — **Shipped** 2026-12-24, #2087 (`docs/plan/log/2026-12/24-54r-1n-i-keep-scratch.md`). (S, shipped here): the ring's keep made and destroyed about nine textures and nine
  read buffers every 3 s in Lava Lamp, which WebKit kept; it now reuses the solver's scratch.
  The MacBook Pro LAVA arm at this PR's head is owed (docs/plan/needs/54r-1n-i-keep-mbp.md).

- **54r-1n-l** — **Shipped** 2026-12-24, #2087 (`docs/plan/log/2026-12/24-54r-1n-l-keep-memory.md`). (S, shipped here): the ring's keep sliced ~5 MB of fresh copies every 3 s in every
  look once Lava Lamp had run. MacBook Pro LAVA arm at this head owed
  (docs/plan/needs/54r-1n-i-keep-mbp.md).

- **54r-1n-s** — **Shipped** 2026-12-24, #2102 (`docs/plan/log/2026-12/24-54r-1n-s-nativesoak-show-mode.md`). (S, Claude, shipped here) show mode for the native soak (`--show`): no stream, no
  recorder, judged on the page's own frames (no stall over 2 s), the level the plate's ear hears,
  and memory. The MacBook Pro's run is in `docs/plan/needs/54r-1n-s-mbp.md`.

- **54r-1n-n** — **Shipped** 2026-12-25, #2087 (`docs/plan/log/2026-12/25-54r-1n-n-lava-hold.md`). (S, shipped here): Lava Lamp on hold. Bring it back with `LAVA_ON_HOLD = false`
  after 54r-1n-m, and put it back in the soak and jitter defaults.
  - 2026-12-25, #2087: not held, on purpose: the site's films and TV loops (recorded media of the look) and a look a   person saved from Lava Lamp in Your presets (their own copy of its settings).

#### 54r-0c. The stand-by card played by the app itself (shipped 2026-11-29, asked by the owner the same day)

- **54r-0c-2** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-0c-2-standby-on-the-wall.md`). (open, S): the card on the wall and the projector window too (today it is on the
  stream only; an in-room show would want it there), and Stand by for the owner's assistant
  (`show_action` in `mcp/chromaglass-mcp.js` and the relay's list in `server/assistant.js`).

- **54r-0c-2a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-6a-ready-on-the-remote.md`). (open, S): Stand by has no action in the MIDI map, so a controller button cannot
  press it; the desk, the phone, OSC and the assistant can. A show played from a controller wants it
  beside Blackout.

## 54i. The instrument: timing a performer can trust

- **54i-2c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54i-2c-pad-hit-path.md`). (S, Claude, open) *Drive the app's own path.* Nothing yet drives useMidi's `ev.at` →
  usePadHits → the worker's `at` → `releaseHeld` at the frame head in a browser: `inputstamp`
  runs the two halves in node. A deploy check that sends a stamped note through the MIDI bridge
  hook at Input Delay 80 and reads the frame it lands on, with a `--break` that drops `at` in useMidi.
  - 2026-12-25, #2332: `padlanding` needs a display and is in the `show` shard, so main's Mac run reads it; no pull request's CI does.

- **54i-2e-cap** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54i-2c-pad-hit-path.md`). (S, Claude, idea) Past `OSC_HELD_MAX` held messages a tagged one lands at
  arrival; no line drives that path yet (remotestamp only bounds the constant). A line that sends
  257 tagged messages and reads the 257th's arrival would.

- **54r-1n-e** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-1n-e-soak-probes.md`). (S, open): `heap` and `vmmap` on WebContent pause the page for seconds, and the soak
  reads that as frame and gap FAILs (minutes 75, 90 and 178 tonight). Say so in nativesoak's help and
  have the soak mark the minutes a probe ran, so a probe never fails a soak that should pass.

- **54r-1n-j** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-1n-j-k-keep-dispose.md`). (S, open): the bead fold's bind group in `mixCarried` (inputs.ts) is still made
  per keep through kit's `bindGroup`; it is not a GPU memory object, but WebKit may keep its
  proxy too. Cache it if the LAVA arm still grows.
  - 2026-12-25, #2332: was written to wait for the Lava Lamp arm. It is closed without one: the group is   gone whatever that arm says. No memory reading was taken on a Mac, so this claims the   counts above and not a slower growth.

- **54r-1n-k** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-1n-j-k-keep-dispose.md`). (S, open): a solver disposed while a keep's map is in flight (a grid move)
  destroys the pool's mapped buffer, so that keep rejects and the ring loses one moment, then
  keeps again 3 s later. Harmless, but the ring's age line will show one gap.

- **54r-1n-s2** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-1n-s2-metal-wall-soak.md`). (M, Claude, open, before the 12-30 show if the show plays the Metal plate) the soak
  plays the page plate (`CG_METAL_PLATE=0`) and a normal launch plays the Metal plate
  (`PlateChoice.onByDefault`), so show mode does not yet soak the plate a show is drawn by. The
  page has no count of the frames the Metal plate showed, and the memory mark does not add the
  helper's memory. A Metal arm needs both from the app: the helper's frame count on the page's
  debug state (or printed by the app each minute), and the helper's footprint in the minute's row.
  - 2026-12-25, #2332: a reviewing pass, before any Mac had run the new marks, found nine ways they   passed while measuring nothing, and each is closed here with a known answer that fails   without its fix (104 lines in `npm run nativesoakpage`, 87 before; removing any one of   seventeen guards turns a line red): memory readings that stop at minute 45 of 180 (now   nine tenths of the minutes are owed); a process replaced each hour, hiding 200 MB an hour   (now the process read first must last); a display falling from 60 Hz to 30 with no   `--wall-hz` (the bar is the launch's refresh or the highest seen); minutes never counted, and   one fourteen-minute reading passing on its average (the minutes asked are owed, a reading   over 90 s is not a minute); a wall presenting with none of the plate's surfaces (the count is   the fewer of presented and surfaces); a size bar that vanished on an unreadable size (it   fails, and `--wall` refuses with no size); `--metal` without `--show` passing a silent show   (sound is judged in every Metal run); and `--fps` 30 letting a helper at 27 of its 60 pass   (60 under `--metal`).

- **54r-1n-g2** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-1n-s13-soak-judges-its-own.md`). the looks mark and the stand-in's look check miss a look when the Go and the minute's
  row fall in the same 5 s pass (1-minute looks); the stand-in uses 2-minute Gos. Same cause as
  54r-1n-p.

- **54r-1n-p** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-1n-s13-soak-judges-its-own.md`). (S, open): nativesoak's looks mark fails runs that change looks as asked. At
  `--look-minutes 1` it read "0 of 21 seen": the only row it reads in the window from a look's time
  plus 10 s to the next look is taken just as the next look is set (around `nativesoak.mjs:354`), so
  it never sees the look it waits for. At `--look-minutes 0` it reads "0 of 0" and fails. Read the
  look from the row nearest the end of each window, and pass a run that asked for no looks.

- **54i-2g-2** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54i-2g-2-touchtime-holes.md`). (S, open): Close the seven source-wiring holes in `scripts/touchtime.mjs` part 4
  (comment stripping, `const at = e.timeStamp;` in `padSend`, exact 7 `send(` calls ending
  `, at);`, `PhonePlay`'s `onStart`/`f.dragAt` stamps, literal 13-type `HAND_MESSAGES`, 54i-2d's
  `patch` send, and standing controls) and register `npm run touchtime` in `scripts/checks.json`
  and `docs/checks-map.md`.
  - 2026-12-25, #2332: `25-54i-2g-2-touchtime-holes.md` lists the item under both `Ships:` and Found as   open; it shipped with #2187 (seven planted mutations go red that stayed green before).

- **54n-4b** — **Shipped** 2026-12-25, #2364 (`docs/plan/log/2026-12/25-ipad-by-cable.md`). (S, open): the Phone · iPad panel draws its code from the first address the show server lists (`info.hosts[0]`, `src/components/desk/DeskPanels.tsx`; the server lists every non-internal IPv4). A laptop on two networks at once may draw the address the phones cannot reach. Until it is fixed the rule is one network on the laptop (`docs/venue-wifi.md`). The fix: prefer the address on the interface that has no default route to the internet when there is a choice, or draw one code per address with the interface's name under it; a check with a made `remote-info.json` of two hosts.
  - 2026-12-25, #2364: Built. The IPv6 door and the name are held by planted values, because a cloud machine has no Mac   name and no iPad; the reading on a real Mac and iPad is `docs/plan/needs/54n-4b-ipad-by-cable.md`.
  - 2026-12-25, #2335: it matters more for an iPad on a cable, whose own address is a 169.254 one and may change at every   replug. Next PR.

- **54n-4b-2** — **Shipped** 2026-12-25, #2364 (`docs/plan/log/2026-12/25-ipad-by-cable.md`). (S, next PR) the controller has no watchdog on a dead link: a pulled cable leaves its socket "open"
  until TCP gives up, minutes later, with the remote still saying "Linked".

- **54r-1n-t** — **Shipped** 2026-12-25, #2331 (`docs/plan/log/2026-12/25-54r-1n-t-keep-that-throws.md`). A throw inside a ring keep leaves the ring stopped. `liquidRing.ts` clears its busy mark
  in `then` with no `catch`, so a keep that throws (no memory for the copy) would leave
  that plate's ring keeping nothing for the rest of the show, and an unhandled rejection.
  Not seen happening; read in the code. Clear the mark in `finally`, with a check that a
  keep which throws is followed by one that lands.
  - 2026-12-25, #2331: was read in the code and has still not been seen in a show. The check makes   the throw itself; no Mac was run out of memory for it.

- **54r-1n-s10** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-1n-s10-soak-own-processes.md`). The native soak's memory marks summed every WebKit process that appeared after the app
  started, so another app on the same Mac could fail a soak. Found by the 12-24 show soak; fixed here.

- **54r-1n-s13** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-1n-s13-soak-judges-its-own.md`). The probe watcher (54r-1n-e) still takes any WebKit process that began after the soak
  as the soak's, so a heap or vmmap aimed at another app's page would have this soak's seconds excused.
  The memory marks no longer go by that list; the watcher could ask launchd the same way they do.

- **54r-1n-s6** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-1n-s6-mbp-reading.md`). (S, Claude, code shipped here, open until the MacBook Pro's reading) the native app's
  ear reads 0 while a shelf song plays.
  - 2026-12-25, #2332: the open pull request 2082 (the stream's resampler making NaN) is a different fault, after the ear's   source and only with the stream on. A native stream reading silent may have had both.

- **54r-4g** — **Shipped** 2026-12-25, #2352 (`docs/plan/log/2026-12/25-54r-4g-worker-new-canvas.md`). With the engine in its worker, a crashed GPU process leaves the plate black for good, though the log says it came back. The browser gives the worker's canvas no animation frame after the first few on the new device: three frames of ours, then none in the next five minutes, while its timers and messages go on. A page with none of our code does the same (a transferred WebGPU canvas cleared to a colour each frame: frame 169 at the crash, 200 at the end, still there 8 s later, white on the screen). Tried on that page: drawing from a timer (494 frames drawn, the screen still white), a resize, `unconfigure()` on the loss: none helps. A new canvas transferred to the same worker does: 1491 frames, and the colour on the screen. `device.destroy()` alone does not cause it, nor does a canvas drawn by the page. The fix is for the page to put a new canvas in place and hand it to the worker on a loss (`plateWorker.ts`, `workerHost.ts`, `LiquidVisualizer.tsx`, the first two held today by open pull request 2260). Headless Chromium on Linux; whether a Mac's Chrome does it is owed (`docs/plan/needs/54r-4b-dark-seconds-mac.md`). It has to be closed before the worker is the engine's default place. Until then `node scripts/crash.mjs --worker` is red where the browser does this, by name.

- **54r-6a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-6a-ready-on-the-remote.md`). (S, open) the remote controller page has no Ready list. It is a different page, so
  it needs the report sent over the link: an optional `ready` on `RemoteState`, filled in
  `src/app/remoteSnapshot.ts` beside the wall's test state, drawn near `remote-wall-test` in
  `src/components/RemoteControl.tsx`. The phone on the show's own page has it now.

- **54r-6b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-6a-ready-on-the-remote.md`). (S, open) Ready is not on a shipped tab. It follows Live Show: an own panel reached
  from the panel browser and search. Putting it on Setup's Load-in deck is a one-line change to
  `DEFAULT_TABS` and wants the owner's eye on the deck's width first.

- **54r-6d** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-6a-ready-on-the-remote.md`). (S, open) `MidiNow.input` reports a chosen controller that is unplugged as `all`, so
  the remote and the assistant cannot tell "listening to all" from "the chosen one is gone".
  Only the Ready list reads `midiChosenGone()`. Carry it on `MidiNow`.

- **54r-6g** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-54r-6g-lib-readme-split.md`). (S, open) `src/lib/README.md` is 102,440 bytes on main, 40 over the 102,400 byte limit (two merges each fitted alone), so `npm run sizes` is red on any pull request that resizes it; this one was red at 102,791 and again at 103,083 as main moved under it. This PR leaves that file as main has it and puts the Ready list's two modules and their words in `src/lib/show/`, the first folder under `src/lib` with a README of its own, which `npm run readmes` already reads. Split `src/lib/README.md` as a pure move in a PR of its own, by its bold paragraphs, either into folders like this one or into files beside it that `scripts/readmedrift.mjs` learns to read.

#### 54r-0c. The stand-by card played by the app itself (shipped 2026-11-29, asked by the owner the same day)

- **54r-0c-2d** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-54r-0c-2d-setup-plate-bar.md`). (new, S): at 1280×800 the plate drops 36 px on Setup and is 36 px shorter than on
  Perform (356,222 550×234 against 356,186 550×270), so it jumps when the tab is changed. By
  reading, not by bisecting: the Stand by button (54r-0c-2) made Setup's plate bar one button too
  wide for one row there, and it wraps. `npm run layout` is red on it, 107/108, on main as well as here, with the same numbers;
  layout runs only in the nightly sweep, so that change's own checks could not say so.
  - 2026-12-26, #2467: `npm run layout` could not run here because `reelreader` run `51915159728` held the Mac runner lock past 15 minutes. Confirm the `scripts/layoutDock.mjs:125` line passes at 1280×800 and 1440×900 (and check with Stand by pressed to `Back to show`, and with Blackout pressed to `Blacked out` at 1280×800).

- **54r-0c-2e** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-54r-0c-2efg-standbypress.md`). (new, S): a second press of Stand By inside the moment the card takes to start asks for
  it up again rather than down, because "up" is read once the card is playing.
  Reproduced 12-26 on all three buttons (the pad, Load-in's bar, the Live Show panel), and the card
  it leaves up is a frozen one (54r-0c-2f); a clip that failed to load once never plays again (54r-0c-2g).
  All three are in `setStandby` (`src/lib/liveStandby.ts`) and the buttons' `!standby.on`, one fix.
  "On" asked twice must stay on. Check: `npm run standbypress` (`--owed=pad,bar,panel,frozen,retry`).
  - 2026-12-26, #2467: the phone's pill is covered by `npm run standbypress` too.
  - 2026-12-26, #2467: reproduced, check written, `npm run standbypress -- --owed=pad,bar,panel,frozen,retry`.   One fix can take 2f and 2g with it. Not covered: the phone's own pill, which asks for on or off by   name from what it last heard.

## 54i. The instrument: timing a performer can trust

- **54i-2d-osc** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-54i-2d-remote-stamps.md`). (S, Claude, open) *An OSC or Art-Net setting is an unstamped patch.* Only hands
  get the relay's `at`. OSC has a timetag (`oscHandAt`); Art-Net has none and can only be stamped
  on its arrival at the relay.

- **54n-2e** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-restore-count-report-picture-corded-dishes.md`). (S, open): the song memory goes in after the stores, and each of its writes swallows
  its own failure (`musicDb.ts`), so a restore whose songs did not all arrive still says
  "Restored". Read in the code, not seen happen. Count the songs that went in and say the number. Check: `npm run restoresongs`
  (`--owed=refused,late,desk,prints`).

- **54r-4f** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-54r-4f-gpuladder.md`). Two crashes of the GPU process close together make Chrome refuse the page an adapter for 120.2 s (measured 2026-12-25). The rebuild ladder's eight asks run for 121 s, so it is saved by 0.8 s; and if the first device was also short-lived the 1 s ask is already spent, the ladder ends at 120 s, and the show lands on the "GPU stopped" page just as the GPU is back (Try again works at once there). One more ask at the ladder's end would cover it, at the price of that page coming 30 s later when the GPU is really gone. Check: `npm run gpuladder` (`--owed=last`); a ninth ask passes it. `scripts/crash.mjs` section 6 spells out the waits (`2 4 8 16 30 30 30`), so the same change turns that line red until it is moved, with the change named under "Check changes".
  - 2026-12-26, #2467: the price is the one the item named: with the GPU gone for good, "The GPU stopped" comes 30 s later than it did (151 s, was 121 s). `node scripts/crash.mjs` whole, on the page and with `--worker`, has not run on a Mac with this change; main's `tools` shard is the first to, and docs/plan/needs/55-20-crash-mac.md now names the new waits.
  - 2026-12-26, #2478: already landed on `origin/main` while this branch was open (`RECOVERY_TRIES = 9`); `recoveryRemainingMs` picked up the 150 s ladder with no extra edit.
  - 2026-12-26, #2467: check written, `npm run gpuladder -- --owed=last`. It asks for 5 s to spare, because 120.2 s is one   reading on one machine.

- **54r-6c** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-ag-notes.md`). (S, open) the iPhone and iPad app's keep-awake reading is unknown to the page, so
  Awake reads grey there. The bridge could report the idle timer's state.
  - 2026-12-26, #2467: already shipped by #2363 (`9dcade6d6`, 16 h after #2196 filed it at `b879cc075`): `ios/App/App/ShowShell.swift:35-41` adds `ShowShellPlugin.keepAwake` (sets `UIApplication.shared.isIdleTimerDisabled = on` and resolves `["on": on]`), `src/lib/iosShell.ts:17,37-50` adds `isIosApp()` and `holdScreen(want, onHeld)`, and `src/hooks/useWakeLock.ts:62-68` sets `supported = isIosApp() || !!api()` and calls `holdScreen(want, setHeld)`, so `src/app/useDeskHandlers.ts:257-262` publishes `{ supported: true, held }` and `awakeLine` (`src/lib/show/showReady.ts:278-293`) reads `ok` or `warn` instead of grey (`unknown`). Note: `ShowShell.swift` resolves `["on": on]` rather than reading back `UIApplication.shared.isIdleTimerDisabled` and `iosShell.ts` ignores the resolved payload (`.then(() => true, () => false)`); real-device idle-timer testing waits on `docs/plan/needs/12-ctl-find-ipad.md`, and Android's wake lock is tracked separately as `12-ctl-android-awake`.

- **54r-6h** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-54r-6h-remote-displays-offline.md`). (new, S): with the show's page closed the remote's header still says it is linked, and the
  rest of the page keeps its last values. The relay's `displays` count is there to read; only the Ready
  card reads it so far.
  - 2026-12-26, #2467: check owed — `scripts/remotesongs.mjs` checks that `remote-ready` disappears when the display closes and returns when it reopens, but does not yet assert that `remote-link-banner` moves to `data-phase="offline"` / `"Offline"`, Draw sets `data-linked="false"` with `draw-picture` hidden, live/NDI/plateLost cards hide, and controls disable (nor the 2-displays-to-1 case).
  - 2026-12-26, #2487: the check it owed is the same script: Offline said, Draw unlinked with no picture, and one of   two displays closing leaves the phone linked.

- **54r-6i** — **Shipped** 2026-12-26, #2505 (`docs/plan/log/2026-12/26-54r-6i.md`). (new, S): when the remote is offline (`!connected`, whether the socket dropped or the last display closed), `MixerPanel`, `PhoneLookBuild`, `PhoneCutGels`, `PhoneSlitScan`, `PhoneVideoLoop`, `PhoneVideoSignal`, and `SongScore` on `RemoteSongs` do not receive a `disabled` prop, so their controls remain clickable while the rest of the remote is disabled.
  - 2026-12-26, #2505: pre-existing unrelated failures observed while checking: `desk` `64/65` (`sound|mid|turbulenceScale|all on classic → pop-mandala`), `decks` `11/12` (`the Go wired false`), `mixer` `68/69` (shader blend level `0.002`).
  - 2026-12-26, #2505: baseline `npm run phone` hit `TypeError: Cannot read properties of undefined (reading 'x')` at `scripts/phone.mjs:1427` once; after the edits `npm run phone` completed `515/515 passed`.
  - 2026-12-26, #2505: full `npm run quick` (`306 to run here, 190 on the Mac only`) was not run locally because `AutomationLanes.tsx` marks every app check reachable; the targeted checks above and PR CI cover the changed paths.
  - 2026-12-26, #2519: reviewed and merged as it stood. No code of the app's changes here.
  - 2026-12-26, #2487: check written, `npm run offlineremote -- --owed=looks,mixer,hold,score`. Logo hold   (`src/components/phone/PhoneInkTitle.tsx`) has the same fault and is in it.

- **54r-6k** — **Shipped** 2026-12-27, #2529 (`docs/plan/log/2026-12/27-54r-6k-song-named-before-the-band.md`). (S, new): a song named by hand while the room has been silent for five seconds is dropped within
  about half a second, because naming it does not start the silence count again (`manualTag` and
  `lastLoudMsRef` in `src/hooks/useMusicIntelligence.ts`). Somebody who names the first song before the band
  starts loses it, and its score and lanes with it. Read in the code, and seen here as a score that never came
  to the phone in 3 runs of 8 that named the song late, and left it at once in a fourth; not yet tried by hand on a show.
  - 2026-12-27, #2529: the first sound over the silence floor starts the song, so a cough or a line check does too, and five   seconds of silence after it end the song. That is how a song already playing ended before; naming it again, or a   nudge on the score, puts it right.

- **54r-1n-u** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-54r-1n-u-memory-in-use.md`). (S, open): `nativesoak`'s memory mark reads resident memory, and that can hide growth.
  In this run the page's footprint rose 38% between the mark's own two windows (555 to 766 MB) while
  the mark read +17% for everything together. Resident memory fell in all three processes at minute
  120, probably macOS compressing it (a guess). The soak should print each process's footprint beside
  the mark. Whether footprint is also judged, and at what bar, is the owner's call.
  - 2026-12-26, #2467: now measured both ways. On the same files the mark read +17% and then +35%, while page   and GPU footprint together rose about 22% and then 8%: the mark passed the run that grew more and   failed the run that grew less. Proposed: judge footprint at the same 25%, and print resident memory   beside it. Both runs would pass, the first with little room. The app's own process was not sampled   for footprint, so the soak has to read that too. This changes what a red check measures, so it   waits for the owner's own answer; nothing in the check is changed here.

- **54n-2i** — **Shipped** 2026-12-26, #2493 (`docs/plan/log/2026-12/26-songs-lost-are-said.md`). (S, open): the first start of the native app copies the old app's show over by the same
  restore (`src/lib/handoverKit.ts`), and a song lost there is said only in the console, which nobody
  playing a show reads. Say it on the screen, as a restore by hand does.
  - 2026-12-26, #2484: check written, `npm run handovertold -- --owed=told,prints`. A box, or words that stay five   seconds after the page starts again, both pass.

- **54r-6j** — **Shipped** 2026-12-26, #2519 (`docs/plan/log/2026-12/26-54r-6j-offline-remote-check.md`). (S, new): with two show pages up, closing one can take the song score off the phone's Songs
  page though the song still plays on the other. Seen in 2 runs of 5 in software, not traced.

- **54n-2g** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-restore-count-report-picture-corded-dishes.md`). (S, gap): on the phone a restore that lost songs restarts the page 0.7 s after its words, too
  short to read a count. Once 54n-2e says the number, a restore that is short should wait to be read.
  - 2026-12-26, #2484: already fixed and held by `npm run restoresongs` ("the phone holds the page on a short   restore until it is read"). It can be marked done.

- **54n-2h** — **Shipped** 2026-12-26, #2493 (`docs/plan/log/2026-12/26-songs-lost-are-said.md`). (S, bug): a backup made while the song memory refuses to be read holds no songs and says
  nothing. `getAllSongMaps` and `getAllFingerprints` answer a failure with an empty list, so the backup's
  own catch never runs. Read in the code, not seen happen.
  - 2026-12-26, #2484: check written, `npm run backupsongs -- --owed=phone,desk`. `getAll…` in `musicDb.ts` must go   on answering an empty list to its other callers.

- **54r-0c-2f** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-54r-0c-2efg-standbypress.md`). (S): "on" asked twice while the card is starting (a phone that repeats itself, the
  engine's recovery after a press) leaves the card up with its clip paused: a still on the wall and no
  music on the stream. Check: `npm run standbypress` (`frozen`). [S]

- **54r-0c-2g** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-54r-0c-2efg-standbypress.md`). (S): a stand-by clip that failed to load once never plays again until the page is
  reloaded, whatever is pressed: the kept video element refuses every play until it is told to load
  again. Check: `npm run standbypress` (`retry`). [S]
  - 2026-12-26, #2467: fixed in both places that keep a video element, the desk's and the wall's.
