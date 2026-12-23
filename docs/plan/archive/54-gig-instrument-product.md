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
