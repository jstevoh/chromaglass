# 54r-1n: the soak on the native app, with the stream's sound opened every minute

Ships: 54r-1n

The owner chose 12-23 to play the 12-30 rehearsal on the native app, and the cut needs the
three-hour soak with the stream on that 54r-1a gave the Electron app. `npm run soak` drives
Electron through Playwright, which the native app has no door for; its one way in is
`--check-eval`, a single question that runs and returns. So `scripts/nativesoak.mjs` asks one
long question (songs in turn, Go through six looks every six minutes, the stream's state read
each minute, all of it returned at the end) and watches everything outside the page while it
runs: the stream as it lands on the local RTMP listener, the app's and WebKit's memory and CPU,
and the newest keyframe decoded every five minutes for the lit plate's bars.

What is new against the Electron soak is the sound. 59-24a (PR 2035) found the stream's AAC
header unopenable (WebKit's encoder hands over the whole ES descriptor) while every check
counted audio packets that arrived on time. Here each minute's last five seconds of audio,
with the header, are written as an FLV that ffprobe must open (a sample rate and channels),
ffmpeg must decode (at least a second of samples) and that must be louder than -60 dBFS. A
minute that fails any of the three is a failed minute.

It plays the page plate: a check launch does unless CG_METAL_PLATE=1, and the script sets
CG_METAL_PLATE=0 so a change of that default cannot move it onto the Metal plate, whose stream
is the empty page until 13-native-9c.

## Found
- **54r-1n** The soak on the native app (Gate A list row 33, beside 54r-1a): `npm run nativesoak`, the page plate, the stream on, its sound opened and decoded every minute. The script ships here; its three-hour run on the MacBook Pro is owed (docs/plan/needs/54r-1n-mbp.md).
- **54r-1n-a** the soak runs from source at the release's commit, not the packed release (the check
  key is CI-only); a packed-app soak needs a check door in a signed build.
- **54r-1n-b** performance.memory is absent in WebKit, so the page's heap is not read; memory comes
  from `ps` (the app's process tree plus com.apple.WebKit.* processes).
- **54r-1n-c** the Measure parts' bound in checks.yml is 35 minutes, not 25, from 12-23: GitHub's
  Linux runners ran every check about 1.7 times slower from the first step (lint 42 s for 31,
  slosh 260 s for 147, desk 194 s for 107), and the logic part was cut at 25 on this PR, on the
  stream sound fix's PR three times, and on five of seven PR runs in that hour, with no check red.
  The checks' own room lines (18 minutes per part, a warning past 21) are unchanged. Bring the
  bound back to 25 once a week of PR runs shows the logic part under 20 minutes again.

## Notes

- **54r-1n** The review's controls on the sound check, run against the script's own `listen()`: a healthy 48 kHz tone passes at -24.1 dBFS over 5.01 s; the same stream 60 s after its sound stopped fails ("0 audio packets landed in the last 6 s"; it passed before the fix); digital silence fails at -200 dBFS; the ES-descriptor header of 59-24a fails "the header does not open"; a stream with all but 1.1 s of packets scrambled fails "decoded 1.11 of 5.01 s" (it passed the old one-second bar).
- **54r-1n** The first MacBook Pro trial stopped at once with "no such look in src/presets.ts: soap-film": Soap Film moved to src/presetsSoap.ts (59-15, 12-23), and both nativesoak.mjs and soak.mjs read presets.ts alone. Both now read every src/presets*.ts; the six default looks are all found (soap-film was missing before), and a made-up id is still refused.
