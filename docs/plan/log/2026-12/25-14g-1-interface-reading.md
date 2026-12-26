# 14g-1: a USB interface read in the native app with music on it

Ships: none

The owner fed a two-input USB interface from a second Mac's USB audio cable and asked for it to be
tried. Read on the MacBook Pro in the native debug app (43cd06b7), on its own data folder, with
test tones, two songs and a made drum pattern whose every hit is known. No app code changed.

**Both inputs arrive.** A tone in one side read 27 dB or more under itself on the other. The two inputs were
0.7 dB apart. The picker listed the interface by name, and picking it closed the built-in microphone and
opened the interface. The page's audio graph saw two channels.

**The readout.** The Sound panel said "Input: 48 kHz, channels not reported". WebKit gives
`sampleRate` and leaves `channelCount` out of the track's settings, though both channels are there.

**Hum took half the kicks.** With the player silent the inputs still carried -39 to -42 dBFS RMS, the
same on both, strongest at 30, 60, 90 and 120 Hz: line noise, about 11 dB under the songs. The kick's
band is 30 to 120 Hz. In 48 s of the pattern (120 bpm, 96 kicks) the app heard 48, exactly every
other one, the ones with a clap on them. The same ear run in node on the recording:

| what the ear was given | beats heard, of 108 |
|---|---|
| the pattern as it arrived | 55 |
| the pattern averaged over 52 bars, so the hum falls away | 108 |
| that with the recorded hum put back | 5 |
| that with the hum 10 dB lower | 108 |
| that with the hum 20 dB lower | 108 |

So the ear is right on a clean feed and the hum is what loses the kick. The last four rows
are a tiled average of the recording, not a new one.

**The looks follow it.** Takes of about 32 s made with Record while the songs came in on the interface:

| look | `npm run beatlock` beat | clap | reelreader's hits read |
|---|---|---|---|
| Galaxy | 2.50x | 3.12x | 45 of 66 answered, strong |
| Saffron Lace | 1.42x | 1.68x | 43 of 63 answered, clear |

The projector took the show full screen, a USB camera opened as the Motion camera at 640x480, 30 a
second, and an APC40 mkII was found and laid out by itself (118 bindings). No hand was on it.

## Found

- **14g-1f** (S, open): nothing on the Sound panel says the input is humming. A steady 50 or 60 Hz
  family 10 dB or so under the music costs the kicks, and the level looks healthy meanwhile. Say it
  as the clipping is said, and try whether the ear can let a steady hum go before it looks for a kick.

## Notes

- **14g-1c**: on the native app, "channels not reported" is the normal answer. The two channels can be
  read off the audio graph instead. The clipping warning is still unread on a real interface.
- **14g-1**: a restart, the pulled cable, the delay against System audio, and System audio itself are
  still to read. `--check-eval` keeps nothing between launches, so the restart needs the app opened by hand.
