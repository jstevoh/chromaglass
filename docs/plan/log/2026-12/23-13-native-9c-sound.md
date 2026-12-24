# 13-native-9c-sound: the native app's stream carries its sound

Ships: 13-native-9c-sound

The owner, 12-23: get native going on sound first. The native Mac app's stream went out with an
audio track of zeros. The live encoder (`src/lib/liveStream.ts`) read its sound with
`MediaStreamTrackProcessor`, and WebKit has that only for video: `start()` with a sound source
threw, and switching a source on air fell back to the silent track (`liveSilence.ts`) without a
word, so the stream looked live and was mute. Chromium has the processor, so every cloud check
passed.

Now `src/lib/liveAudioRead.ts` opens the track's reader: the processor where there is one, else
a MediaStreamAudioSourceNode into an AudioWorklet (`cg-live-tap`, loaded from a Blob URL) that
posts 1024-frame planar chunks counted in the context's frames, turned into `AudioData` in a
ReadableStream so the encoder's pump is unchanged. Stamps are counted from one mapping of the
context's clock onto `performance.now()` and walked toward it by at most 0.1 ms a chunk past a
5 ms deadband (jitter swallowed, a sound card's drift followed). They are stamped at the
rendering, not at the output mapping: on the output mapping the click came 69 ms after the
flash against the ±30 ms the sync line allows; at the rendering, 20 ms. A source whose reader
fails or gives nothing in 3 s leaves the stream on its silent track and says why: the encoder's
`audioError` (and `audioReader`: processor, worklet or silence), the Live Show panel's line, the
desk's On air pill in trouble, and the phone's live chip's `!` and label.

Checks: `npm run liveaudioread` 15/15 (new, logic shard: the tap against a made worklet scope,
the clock against made mappings, a control for each). `PW_WEBGPU=1 npm run live -- --no-processor
--seconds 12` 51/51 (new lab entry; the tone at 220 Hz, every packet decoded, the click +19..+21
ms, the source opened on air stepping in on the clock), and `npm run live` 51/51 with the
processor (click −5..−1 ms, the new reader line says processor).

## Found

- **13-native-9c-sound** (S, Claude, shipped here) The native app's stream carries its sound:
  the worklet reader in `src/lib/liveAudioRead.ts` where WebKit has no audio track processor,
  and the silent-sound word on the Live Show panel, the On air pill and the phone's live chip.
- **13-native-9c-sound-b** (S, Claude, open) the worklet's stamps run about 20 ms later than the processor's on the
  same lab (Chromium); within the bar, but the remaining lead is likely the gap between the
  rendering and `currentTime` read on the main thread. Read WebKit's on the MBP before tuning.
- **13-native-9c-sound-c** (S, Claude, open) the take's sound (`SurfaceRecorder`, 9b) and the stream's are now two
  readers of two taps; one tap for both would keep a take and the stream in step.

## Notes

- **13-native-9c** the stream still encodes in the page; riding the surface encoder is open.
