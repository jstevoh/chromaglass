# 54i-13a: how old the tap's sound is when the helper hears it, on the MacBook Pro
Need: mac
Mac: mbp
Item: 54i-13a-mbp
Run: npm run macshell; the native app with the Metal plate, System audio on, a click track playing
Waits: a reading on the MBP of a click through the tap, the "before" number for 54i-13
Added: 2026-12-23

54i-13a stamps each `system-audio-pcm` packet with the host time the tap heard its first frame
(`SystemSound.swift` `heard`, `Pcm.swift` `host`) and the wall clock less the host clock, refit each
minute. The page keeps the stamp beside each buffer it schedules (`src/lib/systemTap.ts`,
`src/lib/tapClock.ts`) and the Mac ear puts it on every `ear` line as `heard`; the Dawn helper reads
`tapAge` (min, median, p95 ms) beside `earHop` in its `lane.fingers`. The node half is proved in the
cloud (`npm run enginehop -- --lane-only`: the tap clock and the `heard` line; the full
`npm run enginehop` reads `tapAge` back on Dawn, a Mac run).

On the MBP, under maclock: `npm run macshell` first (the probe's `pcm --host --split --wall` line
and the bridge's fourth argument). Then a build of this commit with the Metal plate under the page,
System audio on, a click track (one click a beat at 120 bpm, `afplay` in a loop) for two minutes;
read the helper's last `fingers.tapAge` and `fingers.earHop`. Write min, median and p95 of both
here with the build, the date and the sample rate. tapAge is the "before" number 54i-13b/c (the ear
in Swift on the tap's own queue) must beat. Known short by the MediaStreamDestination→Source loop
(a render quantum or more, `tapClock.ts`'s header): that loop is part of what 13b/c removes, so the
number is a floor on today's age, not the whole of it.
