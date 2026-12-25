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
