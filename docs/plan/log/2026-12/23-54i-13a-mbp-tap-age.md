# How old the Mac tap's sound is on the MacBook Pro, and the line that lost it (54i-13a)

Ships: 54i-13a-mbp

The first reading of 54i-13a on the MacBook Pro (build cb5a277, debug, 48 kHz stereo, 12-23 12:06 to
12:30 PM PT, under maclock) answers the need it left: the Mac tap's sound is about 202 ms old when the
plate's helper hears the ear's reading of it, and almost all of that is the page's own play queue.

Steady state, four 5 s windows after start, n 1267: `tapAge` min 201.3, median 202.1, p95 203.4 to
203.9 ms; `earHop` (page stamp to helper) min 1.2, median 2.2, p95 2.6 ms. A second run read median
212.8 ms (earHop 1.45, n 886). With start-up counted p95 is 400 to 900 ms: lines in the first 5 s are
up to 1.1 s old. Where it goes: a packet is 24 to 43 ms old reaching the page (21.3 ms of packet and
the bridge); `systemTap`'s queue (`nextTime - currentTime`) then sits 0.18 to 0.21 s ahead. It starts
at the first chunk's 60 ms, grows while start-up packets come in bunches and never drains, because
`nextTime` only resets when it falls behind; its size differs run to run. The ear and the lane add
about 2 ms. So nearly 170 ms is the queue, not the ear's thread: draining it (54i-13e) is worth more
than moving the ear into Swift (54i-13b/c), and is cheaper. `npm run macshell` 290 of 298, both new
lines ok (the probe's `pcm --host --split --wall` and the bridge's fourth argument); the 8 reds are
window, focus and full-screen lines (key window false, app not active), the lock screen's doing.
Full `npm run enginehop` on Dawn all ok, tap age read for 12 of 12 stamped lines, median 30.15 ms.

The reading also found that 54i-13a as merged gave the app no tap age at all. `plateWorker.ts`'s
`wireEar` rebuilt each `ear` line from type, at, bands and reading and dropped `heard`: all 3072 Mac
ear lines carried it in, the port had the clock, ear and tap shared one context, and the helper got
none. `enginehop` missed it because its lane lines feed the helper directly. The wire form now lives
in `src/engine/messages.ts` as `wireEar`, beside `wireReading`, and keeps `heard` when the line has
one; `plateWorker` posts through it. The numbers above were read with that one-line fix applied
locally. Check: `npm run enginehop -- --lane-only` gains one line ("the Mac ear's line keeps its heard
on the wire"), all ok; with the `heard` spread taken out it reads FAIL, undefined against 40010.000.

## Found

- **54i-13e** (S, Claude, open): **Drain the system tap's play queue.** `systemTap` schedules each
  packet at `nextTime`, which only resets when it falls behind, so the bunches of start-up packets
  leave it 0.18 to 0.21 s ahead of `currentTime` for the whole show, and the ear hears the Mac's
  sound about 200 ms late (MBP 12-23). Hold the lead near one packet plus the bridge's jitter (drop
  or squeeze when it grows past a bound) and read `tapAge` before and after; the bar is the 202 ms
  median above. Mind the recorder's take sound, which reads the same destination.
- **54i-13f** (S, Claude, open): **Let the app report the helper's lane fingers.** `tapAge` and
  `earHop` leave the Dawn helper only on a `read` reply; the app never sends `read` (its surfaces are
  IOSurfaces, which `read` refuses) and grab replies carry no `fingers`, so a reading needed a local
  stderr print in `dawnplate-host.mjs`. Carry `fingers` on the results JSON or the grab reply.

## Notes

- **13-native-9e**: the Dawn helper died with SIGSEGV (exit 11) in 3 of 4 app runs on the MacBook Pro
  12-23, 15 to 25 s in, `EXC_BAD_ACCESS` in dawn.node `AsyncRunner::Reject` → `Promise::Deferred::Reject`;
  seen only with the screen on the lock screen, unlocked not tried. Crash reports are on the MBP in
  ~/Library/Logs/DiagnosticReports (node-2026-12-23-120924, -122255, -122808 .ips). In the app the
  page's `getDisplayMedia` loopback reads "refused", so the PCM tap alone carries the sound.
