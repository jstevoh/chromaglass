# 14g-1f: detect and notch steady 50 or 60 Hz input hum

Ships: 14g-1f

What was missing. With Source on Audio input, nothing on the desk's Sound panel or the phone's sound
sheet said the input carried steady 50 or 60 Hz mains hum. On the MacBook Pro USB interface reading
(`docs/plan/log/2026-12/25-14g-1-interface-reading.md`), steady 30, 60, 90 and 120 Hz line noise at
-39 to -42 dBFS (~11 dB under the songs) compressed the kick band's dB rise (30–120 Hz, two bins in
the 1024-pt FFT) and cost half the kicks: 48 of 96 heard in the app, 55 of 108 in node, 108 of 108
once the hum was 10 dB lower.

What ships.
- `src/lib/earHum.ts`: pure `HumWatch` detector running a two-pass boxcar (triangular) decimator down
  to ~3 kHz and Blackman-windowed Goertzel probes on 16384-sample windows (32768 above 56 kHz,
  ~0.11 ms/call at 48 kHz, ~0.13 ms at 44.1 kHz) for disjoint 50 Hz (`50, 100, 150, 200 Hz`) and
  60 Hz (`60, 120, 180, 30, 90 Hz`) families against ±7 Hz neighbours. A 15th-percentile floor over
  4 s tracks steady hum underneath music; triggers only above -60 dBFS when the fundamental is
  >= 12 dB over neighbours with at least one family member >= 10 dB, or the fundamental alone is
  >= 22 dB over neighbours. Holds 4 s after the last positive read.
- `src/lib/earSides.ts`: `connectSides` reads each side's unfiltered analyser buffer (staggered by
  half `HUM_READ_S`) and, where `createBiquadFilter` exists, crossfades a 5-slot `Q = 20` notch bank
  (`HUM_FADE_S = 0.25 s`) tuned to only the detected steady lines. Clean inputs stay bypassed
  (`dry = 1, wet = 0`). The node mock in `scripts/earsides.mjs` (no `sampleRate` or
  `createBiquadFilter`) continues to exercise `SideBalance` and `ClipWatch` unchanged.
- `src/hooks/useInputFacts.ts`, `src/hooks/useAudioAnalyzer.ts`, `src/components/InputFactsNote.tsx`:
  optional `humHz?: 50 | 60 | null` on `InputFacts` and `inputFacts(stream, clipping, humHz = null)`,
  rendered on both the desk Sound panel (`sound-input-facts-hum`) and the phone sound sheet
  (`phone-sound-input-facts-hum`) as `Hum: steady <50|60> Hz hum on the input. Check the ground or
  cable; the ear is notching it out.`

Measured (node, `scratch/` scripts).
- Kick recovery on real songs with added hum (`Q = 20` notch bank, `EarHopReader` at 48 kHz):
  - `2-werq.opus`: clean 22, +60fam -11 dB `17 → 20`, +60fam -6 dB `4 → 20`, +50fam -6 dB `2 → 21`
  - `6-give-it-up.opus`: clean 36, +60fam -11 dB `18 → 29`, +60fam -6 dB `4 → 29`, +50fam -6 dB `1 → 30`
  - `7-funkorama.opus`: clean 33, +60fam -11 dB `22 → 29`, +60fam -6 dB `8 → 28`, +50fam -6 dB `10 → 31`
- Simulated band (48 s, 106 kicks, 30/60/90/120 Hz hum): -6 dB `94 → 106`, -4 dB `66 → 106`, -2 dB
  `48 → 106`, 0 dB `25 → 106`; clean band 106/106 untouched, `60→50 Hz` kick track 31/31 at both
  44.1 and 48 kHz.
- Hum detection: all 12 fixture/bundled songs + simulated band + silence + -70 dBFS hiss + DC +
  sustained A1 (55 Hz), B1 (61.7 Hz), B1+B2 report `null`; 30/60/90/120 and 50/100/150 (including
  ±0.15 Hz drift, pure 50/60 Hz, single-side hum, 44.1/48/96 kHz, and -11 dB under music) are caught
  in ~2.1 s and clear ~4.5 s after the hum stops. Crossfading the notch bank in under a held chord
  fires 0 false hits.

## Notes
- **14g-1f**: check owed in `scripts/earsides.mjs` (`HumWatch` detection, false-positive rejection,
  hold/clear, notch crossfade with a `createBiquadFilter` mock) and `scripts/inputpick.mjs` (60 Hz
  hum stand-in warning on desk and phone, cleared when stopped).
- **14g-1f**: a continuous 8 s pure tone at G1 (49.0 Hz) sits 1.0 Hz from 50 Hz and is reported as
  50 Hz hum (expected inside a 0.34 s window). A real USB interface reading on the MacBook Pro is
  still needed to confirm the live warning and kick recovery on the actual hardware hum.
