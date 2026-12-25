# 13-native-9c-sound-d: the stream's resampler stops making NaN

Ships: 13-native-9c-sound-d

The native soak (two 20-minute arms at 4a9e799, which carries 13-native-9c-sound) still read the
native stream's sound at -200 dBFS, exact zeros, with the worklet reader in. The cloud repro
(Chromium with `MediaStreamTrackProcessor` and the element's `captureStream` taken away, the
road WebKit takes) showed the reader was the worklet, without an error, and real sound (peak
0.62 to 0.80) reached the `AudioEncoder`, but about one chunk in 130 began with a NaN. The
reader's context and the encoder run at different rates, so every chunk goes through
`fitChunk` (`src/lib/liveAudioSwitch.ts`), and its next start was worked out as
`pos + count * step - n`: equal in exact arithmetic to where the counting loop stopped, but the
loop adds `step` one at a time and the product rounds differently, so now and then the next
start was 0.9999999999993 instead of at least 1, the cubic read `h[-1]` (undefined) and the
chunk's first sample was NaN. Apple's AAC encoder, which the native app streams with, is very
likely silent from the first NaN on (that is the reading the MBP rerun owes), and the first
came within about 3 s, so the whole soak was silent. Now the next start is the loop's own end
less the chunk's length, which is never under 1. The repro then gave 0 NaN in 690 chunks
(before: about 1 in 130).

`scripts/nativesoak.mjs`'s minute rows now carry the encoder's `audioReader` and `audioError`,
so a silent soak says which reader it had.

Checks: `npm run liveaudioread` 20/20 (5 new lines: no non-finite sample in 20,000 chunks at
four rate pairs with ragged lengths and skips, no start under 1, a 1 kHz sine fitted 44.1 to
48 kHz within 0.0005 of the true sine (worst 4.7e-5), 128- and 1024-frame chunks the same to
3e-8, and a control with the old start rule that does make NaN, 14 in 2,000 chunks).

## Found

- **13-native-9c-sound-d** (S, Claude, shipped here) the stream's resampler made a NaN about one
  chunk in 130 when the sound's rate and the encoder's differ (the native app's worklet road),
  and the native stream's AAC went silent; the next start is now the counting loop's own end.
- **13-native-9c-sound-e** (S, Claude, open) a belt for the show: the encoder could refuse, and
  count in its state, any sample that is not a finite number before it reaches the AAC encoder,
  so one bad sample from any source (a film's sound, a future reader) never silences a set.

## Notes

- **13-native-9c-sound** its MBP reading (`docs/plan/needs/13-native-9c-sound-mbp.md`) and the
  native soak's sound line wait on a build from this commit, not 4a9e799.
