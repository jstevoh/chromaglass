# The tap's sound carries when it was heard (54i-13a)

Ships: 54i-13a

To move the ear into Swift (54i-13b/c) we need to know what it would save: how old the Mac's own
sound is by the time the plate's helper hears the ear's reading of it. Nothing measured that. The
tap's callback has the host time each buffer was heard, and the packer threw it away.

Now `PcmPacker` keeps an anchor (the newest callback's first frame and host time) and stamps each
1024-frame packet with its first frame's host time, counted back from that anchor, and
`SystemSound` sends the wall clock less the host clock, refit each minute. The bridge hands the page
a fourth argument `{host, wall}` only when a packet has a stamp (old payloads give the same three
arguments). `systemTap` keeps each buffer's scheduled context time beside its wall stamp in a
`HeardClock` (`src/lib/tapClock.ts`), bound to the context in a WeakMap, so the ear's port maker
(`useAudioAnalyzer` → `plateWorker` → `macEar.port`) finds it without a new prop through `App()`.
Each Mac `ear` line then carries `heard` on the page's clock, and the Dawn helper reads
`tapAge` = now − heard beside `earHop`.

Checks: `npm run enginehop -- --lane-only` 0 → 4 new lines, all ok (the clock's known answers to
1e-3 ms, a gap and a pushed-out packet read null, the line's `heard` 40010.000 want 40010.000, none
without a clock); the full `npm run enginehop` (Mac, Dawn) reads `tapAge` = `earHop` + 30 ms for
lines stamped 30 ms back, and none for lines with no stamp; `npm run macshell` (Mac) feeds 2100
frames stamped at 5 s in chunks of 300 and wants two packets at 5 s and 5 s + 21333333 ns, the wall
offset added.

54i-16b (the AG harness for cues on the tap's host time) builds on this stamp: the wire shape is
`host` (ns) and `hostToWallMs` on the payload, `{host, wall}` on the page. No phone version: the
tap is the Mac app's alone, nothing a phone sees changed.

## Found
- **54i-13a** (S, Claude Mac, open): **Stamp the tap and measure how old its sound is.** Carry the
  tap's host time on every `system-audio-pcm` packet through the page to the helper's `ear` lines,
  and read tap-to-helper age (min/median/p95) beside `earHop`; the host-to-wall offset refit each
  minute. The first step of 54i-13, split out so it can ship before the Swift ear.
- **54i-13a-mbp** (S, Claude, open): the MBP reading of a click through the tap,
  docs/plan/needs/54i-13a-tap-age-mbp.md. The "before" number for 54i-13.
- **54i-13a-loop** (S, Claude, idea): the age reads short by the MediaStreamDestination→Source loop
  in the page (a render quantum or more). A second stamp at the ear worklet's input (its
  `currentTime` against the scheduled buffer's) would measure the loop itself; 13b/c removes it.

