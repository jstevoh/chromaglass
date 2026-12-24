# 54i-13e: the Mac tap's play queue drains to a packet plus the jitter

Ships: 54i-13e

The MacBook Pro reading of 54i-13a (12-23) found the native app hears the Mac's sound about 202 ms
late, and that about 170 ms of it is `systemTap`'s own play queue: each packet was scheduled at
`nextTime`, which reset only when it fell behind, so the bunches of start-up packets left it 0.18 to
0.21 s ahead of `currentTime` for the whole show. The queue is now held by `src/lib/tapLead.ts`: it
keeps the least lead the last 15 s of packets needed, and holds that least lead at a guard (10 ms
plus the audio clock's own step). Past the guard by more than a packet it drops the packet; past it
by a little it plays packets 0.3 % fast (5 cents) until it is back, and 0.3 % slow when under. A
packet that arrives after its time restarts the queue one packet past the guard, so a stalled
bridge underruns once rather than each time. The heard clock (`tapClock.ts`) takes the rate, so a
squeezed packet's heard time is still right to well under a millisecond.

`npm run taplead` (new, shard logic) runs packets with the bridge's measured spread (24 to 43 ms
old on arrival, start-up bunches of six) through the old rule and through `tapLead` at 128, 512 and
1024-frame audio clocks. The old rule holds 210.7 ms; `tapLead` holds a median of 56.0 to 61.3 ms,
under the bound of a packet plus the jitter plus the guard, with no gaps, no overlaps, no
underruns, 3 to 7 start-up drops and none after 12 s. Clock drift of 100 and 300 ppm either way,
a 150 ms stall, and 40 ms stalls every 2, 3 and 5 s all hold, with at most one underrun per run.
Each guard was taken out once to see the check go red: the clock-step guard (7 lines), the settle
(3), the rate in the heard clock (1), drops (9), the stretch (7), the restart past the guard (1)
and a 4 s window (2). The recorder's take sound reads the same destination, so a take hears the
same few start-up holes and the same 5-cent squeeze. No phone version: there is no control.

## Found

- **54i-13e-mbp** (S, Claude Mac, open): read `tapAge` on the MacBook Pro after 54i-13e with the
  54i-13a method (bar: median 202 ms before) and print `lead` from `systemTap`'s stats, which now
  carries the audio clock's real step (`clockStep`), drops and underruns
  (docs/plan/needs/54i-13e-mbp.md).
- **54i-13e-stalls** (S, Claude, idea): bridge stalls of 40 ms every 10 s underrun 3 times in 8 at
  a 128-frame audio clock, because each stall has left the 15 s window by the next. If the MBP
  reading shows stalls like that, a longer window or a separate stall memory would hold them.

## Notes

- **54i-13e**: under fast clock drift (the Mac's packets arriving faster than the page plays) the
  held lead runs behind by the window times the drift, 4.5 ms at 300 ppm; the check's bound allows
  that much.
