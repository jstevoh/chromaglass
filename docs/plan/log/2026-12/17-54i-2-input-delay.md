# 54i-2: every pad hit and controller gesture stamped where it began, landed at a fixed delay

Ships: 54i-2

**What was wrong.** A gesture landed on the plate when it reached the engine: a MIDI note when
the page's handler ran (CoreMIDI's own `timeStamp`, which the Mac app's bridge already carries,
was dropped), then at the next frame head. The lag was short but it wobbled with the main
thread's lateness and the frame grid. A constant lag is one a performer adapts to (Stetson et
al. 2006); a varying one is not.

**What changed.** `src/lib/inputStamp.ts` trusts a stamp (missing, future or over a second old
becomes now) and keeps a stamp-ordered ring; `src/engine/heldGestures.ts` holds every gesture
that comes through `applyGesture` until its stamp plus **Input Delay** (new setting, Sound,
0–80 ms, MIDI-learnable, default 0 = today's behaviour) and releases the due ones at the frame
head before the steps. MIDI channel messages and the clock carry `timeStamp` through
`MidiEvent.at`; pad onsets pass it to `applyGesture(g, at)`; the worker's message `at` reaches
the plate. Delay back to 0 flushes the held ones first, in order; a full ring lays a gesture
at once (late, never lost); a fixed clock (render) lays at once. Nothing allocates per frame.
The phone gets the slider with the Sound section.

**Measured** (`npm run inputstamp`, 2000 modelled hits at 8/s, at every phase of 60 Hz frames,
main thread late 1–9 ms, one in seven 8–30 ms; the lateness model is a guess until 54i-1 films
it): today mean 15.4 ms, sd 7.4, 5–95% spread 25.1 ms; stamped at 40 ms: mean 48.4, sd 4.8,
spread 14.8 (the frame's own quantisation); at 25: mean 33.4, spread 15.1; at 60: mean 68.4,
spread 15.0. `--break` (stamps dropped) reads spread 25.8 at 40 and fails 3 lines. The check also
drives the render's fixed clock (laid at once), a full line (the 257th laid at once, none lost)
and counts every hit laid exactly once.

## Found

- **54i-2b** (M, Claude, open) *Stamp the rest of the hands.* Not stamped yet: the pointer drag
  on the screen (performGesture direct, kept undelayed on purpose), settings and fader rides,
  note commands (fireEnvelopes, noteStruck), the phone remote (`useRemote.ts`, no clock offset
  to the phone yet), OSC (`useControllers.ts`, its own timetags unused). Bring the phone's clock
  offset and OSC timetags into the same line.
- **54i-2c** (S, Claude, open) *Drive the app's own path.* Nothing yet drives useMidi's `ev.at` →
  usePadHits → the worker's `at` → `releaseHeld` at the frame head in a browser: `inputstamp`
  runs the two halves in node. A deploy check that sends a stamped note through the MIDI bridge
  hook at Input Delay 80 and reads the frame it lands on, with a `--break` that drops `at` in useMidi.

## Notes

- **54i-2** The "30 Hz sampling" in its reason is only a held pad's pour (PAD_TICK_HZ); pad
  onsets already went out at once. The default stays 0 until the owner chooses 25 or 40
  (docs/plan/needs/54i-2-input-delay.md). `rowfade`'s named setup list gains `inputDelay` (a
  Back leaves it, like `beatLead`).
