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
