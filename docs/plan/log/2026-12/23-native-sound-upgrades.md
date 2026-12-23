# What sound can do now the Mac app is native (54i-13 to 54i-17)

Ships: none

The owner asked what sound gains from going native. Five things, scoped here with pass marks, in
the owner's order: latency first. Read against the code as it stands on main (fda70ed):

- System sound on the native app is a Core Audio process tap
  (`mac/Sources/ChromaGlassNative/SystemSound.swift`, `CATapDescription(stereoGlobalTapButExcludeProcesses: [])`)
  that hears every process, ChromaGlass's own included. `PcmPacker` (ShellCore/Pcm.swift) folds it to
  stereo and gathers 1024-frame packets (21.3 ms at 48 kHz), which go to the page as base64 floats by
  `evaluateJavaScript` on the main thread (`system-audio-pcm`, bridge.js `onSystemAudioPcm`).
  `src/lib/systemTap.ts` lays each packet into the page's AudioContext as a buffer source, the first
  60 ms ahead and later ones at least 5 ms ahead, and the AudioWorklet ear (54i-3) reads it from there
  through a 2048-sample window. Since 13-native-6b-15 the page forwards the worklet's bands to the
  Dawn helper as `ear` lines; `npm run enginehop` timed that last hop at 0.41 / 4.13 / 91.51 ms
  (min / median / p95) in the cloud.
- So a kick on the Mac reaches the plate through a packet gather (up to 21 ms), a main-thread hop
  (unbounded under load), base64 decode, a scheduling lead (5 to 60 ms), the worklet's window, the
  port to the page and the page's line to the helper. None of that chain is stamped end to end today:
  the tap's host time (`AudioTimeStamp.mHostTime`, read in `heard`) goes to the recorder's
  `onSamples` but not into the page's packets.
- Microphone and interface input on the native app is the web view's `getUserMedia` with
  `channelCount: 1` (src/app/useSoundSource.ts): a multi-input interface arrives as one mono mix.
- Ableton Link already shipped (13.5-link, server/abletonLink.js; the native app's helper answers a
  peer, 54n-9). What is left of it is 54n-8b (a peer on another machine) and 54i-17 below.

Antigravity can build 54i-13d, 54i-14b and 54i-16b (node and phone, no Swift); every other piece is
Swift on the Mac path. No phone version in this PR: it changes no feature, and each item names its
phone half.

## Found
- **54i-13** (L, Claude Mac, open): **The ear on the audio thread, in Swift.** Compute the ear's bands, flux and onsets on the tap's own queue with vDSP (the same 2048-sample window, the same 17 onset detectors of 54i-3c, the same ChromaEar of 54i-3f) and write `ear` lines straight to the Dawn helper, as Fingers.swift writes `fingers` (13-native-6b-4). The page's ear stays for the web and the phone and is held back while the Swift ear is live, as 13-native-6b-15 holds the 10/s ear back now. Pieces, in order: **54i-13a** (S) stamp first: carry the tap's host time on every `system-audio-pcm` packet and on every `ear` line, and print the tap-to-helper age (min / median / p95 ms) in the helper's readback, so the chain above is measured before anything is moved; **54i-13b** (M) the Swift ear core in ShellCore with a known answer: `cgshell-probe ear` reads the same streams `scripts/eargcchroma.mjs` uses and its bands and onsets agree with the JS ear (onset times within one hop, band levels within 1%, a disagreement line like eargc's); **54i-13c** (M) wire it: the tap queue feeds the Swift ear at 256-frame packets, `ear` lines go to the helper with their host time, the page's port ear is held back. Pass mark for the whole item: on the MacBook Pro, a click track through the tap, tap-to-helper age before (54i-13a's reading) and after, median and p95, printed in the PR; the plate's onset response to the same click lands no later than before on every reading. Dye and physics do not change: only when the ear hears.
- **54i-13d** (S, Antigravity, open): **The JS ear's known answer as files.** A node script that runs the JS ear (`AudioFeatures`, the onset detectors, ChromaEar) over the eargc streams and writes one JSON per stream (bands, flux and onset times per hop) under `scripts/fixtures/ear/`, with a self-test that rereads them bit for bit; 54i-13b compares Swift against these. Cloud only, no Swift, no Mac path.
- **54i-14** (M, Claude Mac, open): **Hear one app, or everything but ChromaGlass.** The tap hears every process, ChromaGlass's own music and cue sounds included, so a track the app plays is heard twice (from its file read and again from the tap). Build the tap from a process list instead: `CATapDescription(stereoMixdownOfProcesses:)` for one app picked by bundle id (Ableton Live, Spotify, Music, a browser), and `stereoGlobalTapButExcludeProcesses:` with ChromaGlass's own process for "everything else"; the list comes from `kAudioHardwarePropertyProcessObjectList` and each process's `kAudioProcessPropertyBundleID` and `kAudioProcessPropertyIsRunningOutput`. A picker in the Sound panel and on the phone's Sound page (apps playing sound now, then the rest); the choice saves by bundle id and comes back when the app reopens. Pass mark: `cgshell-probe tapone` plays 440 Hz from one process and 660 Hz from another, taps one, and the tapped stream's spectrum holds its own tone at least 40 dB above the other's; the same with "everything but ChromaGlass" while ChromaGlass plays a third tone. The picker on the phone is **54i-14b** (S, Antigravity once the bridge word is fixed): the list arrives as a word the phone can read without the Mac (fixture), so the phone half and its `npm run phone` lines can be built in the cloud.
- **54i-15** (L, Claude Mac, open): **Every input of an interface, each its own ear.** Read the interface natively (an AUHAL input unit or AVAudioEngine on the chosen device, all its channels at the device's own rate) instead of the web view's one mono `getUserMedia` track, and run one ear per chosen channel or pair (kick mic on 1, vocal on 2, a stereo keyboard on 3/4). Each ear's bands drive what the owner maps it to in the Sound panel (a channel's onsets to one stir, its level to one dye, its pitch to one hue), the main ear being the sum as now. Phone: the channel map is readable and switchable from the phone's Sound page. Pass mark: a probe that feeds a made 8-channel device (an aggregate of the tap, or BlackHole 16ch if installed) with a different tone burst on each channel and reads each channel's ear: every burst lands on its own channel's onsets and nowhere else (crosstalk under -40 dB), plus a MacBook Pro reading with a real interface. Depends on 54i-13b (one ear per channel is only cheap in Swift).
- **54i-16** (M, Claude Mac + Antigravity, open): **Cues and the song follower on the sound's own clock.** With 54i-13a's host time on every packet, the page can tell when a sound happened, not when its packet arrived: map host time to the AudioContext's clock (`getOutputTimestamp` paired against the packet stream, refitted each second), and let the song follower and cue triggers that listen to the system tap (8e, 17-series) read that time instead of the arrival. The Mac half is 54i-13a; the page half (**54i-16b**, S, Antigravity) is node-testable: a harness that feeds packets with known host times and a jittered arrival (0 to 40 ms) and checks that each packet's derived time lands within 1 ms of its stamp, where arrival time is off by the jitter. Pass mark: that harness, then on the Mac a click through the tap whose follower beat lines up with its host time to within 2 ms across a 3-minute song (median and p95 printed).
- **54i-17** (S, Claude Mac, open): **Link's beat against the heard beat.** Link's beat phase (13.5-link) and the ear's downbeat can disagree by however late the ear hears; with 54i-13a's stamps, read both against host time and print their offset when a Link peer plays a click (the native app's helper answers a peer since 54n-9). If the offset is steady, it becomes a Link offset the show can trim. Waits on 54i-13a.

## Notes
- **54i-3** The JS ear stays the ear for the web, the phone and Electron; 54i-13 is the native app's alone and must agree with it (54i-13b's known answer), so a look behaves the same on every platform.
- **54i-2** Input stamping (54i-2, 2b, 2e, 2f) stamped hands; 54i-13a and 54i-16 do the same for sound.
- **13-native-film-1d** (a stepped take has no sound) is not this work: the take and stream's sound are another thread's (13-native-9 area). 54i-14's process list must not change what `onSamples` hands the recorder without that thread.
