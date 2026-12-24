# 54i-13f and 54i-13e-stalls: the app reports its own sound timing, and the 10 s stall has its cause

Ships: 54i-13f, 54i-13e-stalls

**54i-13f.** `tapAge` (how old the tap's sound is when the helper's ear hears it) only left the Dawn
helper on a `read` reply, which carries pixels and which the app never asks for, so every reading on
the MacBook Pro so far was a local stderr print. The helper now answers the word `{"lane":true}`
with its lane (`fingers` with `tapAge` and `earHop`) and reads no pixels to do it: 0.57 ms an ask
alone and 0.94 ms median with other words beside it (20 of 20 answered), against a 2 ms bar. The
app asks every five seconds and writes the answer, its age and the count of answers in its results
file (`lane`, `laneAge`, `laneAnswers`). `npm run enginehop` went from 37 to 40 ok lines and
`npm run enginewire` holds the word on both sides (138 of 138). On the MacBook Pro `npm run
enginehop` passed at this change's head (40 ok lines; 20 asks answered in 0.53 ms at the median,
1.07 ms at the most).

**The reading on the MacBook Pro (12-24, at b93a555, one hold of the lock, no local print or
patch).** With no page (`npm run dawnplate -- --app --seconds 60`, a click track playing) the run
passed, the helper lived all 60 s, and the results held `laneAnswers` 12 (bar 11 to 14) and
`laneAge` 4.98 s (bar under 6): the app asks every five seconds and writes what it hears back.
Driven by the page with the Mac's sound as its source, the results carried `lane.fingers` with
nothing added to the code, which is what 54i-13f was for:

| about | `laneAnswers` | `laneAge` | `tapAge` min / median / p95 (n) | `earHop` median / p95 |
| --- | --- | --- | --- | --- |
| 20 s | 4 | 4.99 s | 46.60 / 58.62 / 111.24 ms (939, the start) | 1.00 / 2.19 ms |
| 40 s | 8 | 4.98 s | 46.59 / 46.89 / 64.72 ms (2000) | 0.99 / 1.66 ms |
| 65 s, the helper's end | 14 | 3.89 s | median 78.85, p95 287.11 ms | 1.06 / 1.61 ms |

So the one steady window reads a median of 46.9 ms, beside 202.1 ms before 54i-13e (12-23) and the
52.8 ms 54i-13e's own reading took with a local print. It is not a clean reading: the helper ended
with code 11 about 65 s into that run, after 325 frames, and again 15 s into a second (68 frames,
before the track began), both with 13-native-9e's signature, and `tapAge` rose in the seconds
before the first one while `earHop` stayed near 1 ms, so the extra age was upstream of the ear's
stamp. After the helper died `laneAnswers` stood still at 14 and `laneAge` grew to 14.96 s, which
is what the age is there to show. The owner was at the Mac with a USB interface plugged in and
music playing through the hold, and another native app may have been open in its first minutes,
so the rise before the crash is not laid at this change. What is still owed, one page-driven run
the helper lives through, is in `docs/plan/needs/54i-13f-lane-mbp.md`.

**54i-13e-stalls.** 54i-13e's log left one limit: a 40 ms stall of the bridge every 10 s underran 3
times in 8 at 128-frame clock steps, put down to the jitter and to the 15 s window holding too few
stalls. Neither is the cause. With the jitter taken out altogether 70 of 290 stalls still underran,
every fourth one. 10 s is 468.75 packets, so each stall starts a quarter of a packet later on the
packet grid: three in four land 5.3 ms shallower than the one before and the fourth 16 ms deeper.
The window keeps the queue the guard (10 ms and the clock's step) and the 2 ms deadband above the
shallowest stall it holds, and when the fourth comes it holds only the one before: 14.7 ms at 128
frames, under 16. A floor of 12 ms (16.7 ms) ended it: 0 of 290 at every jitter to 14 ms, 2 at 19.

The MacBook Pro's clock steps 512 to 768 frames (read 12-24), where the guard and deadband come to
22.7 to 28 ms, over the 16 ms, so the walk alone no longer underruns there (0 of 290 with no
jitter at each of sixteen starts within a packet) and nothing was built. What is left is the jitter
on top of the walk: the packet a stall catches can arrive later than the one the last stall caught.
`npm run taplead` section 5b pins it: at 512 and 768 frames, the first stall started at each
sixteenth of a packet, 7 jitters from 2 to 19 ms, 5 seeds each, 300 s a run (1015 stalls a start),
no more than one stall in fifty underruns after the first. The worst start reads 17 of 1015 at 512
frames and 6 at 768, and 5 and 15 of the 16 starts read none; over all sixteen starts it is 82 of
16240 at 512 frames (none at 2 ms of jitter, 11 to 17 of 2320 at each jitter from 5 ms up) and 6 of
16240 at 768 (none under 17 ms). Two controls underrun on the same stalls: a 4 s window (369 of 1015 at 512 frames, 85 at 768)
and the rule itself at 128 frames (221 of 1015, the limit that stays).

The section's first draft started every stall on the 10.000 s mark and read 0 of 1015 at both steps,
"held at every jitter". The check's review moved the start through a packet and showed that was one
lucky phase, so the line became the sweep above with a bar it can state honestly.

**Tried and not built: a packet more floor.** `makeTapLead({ floor: LEAD_FLOOR_S + 21.33 ms })`
ends the underruns at every clock step and jitter (82 to 0 of 290 at 128 frames and 19 ms jitter;
0 after the first on the grid and off it), and costs 21.3 ms of delay in every show: the MacBook
Pro's 52.8 ms would read about 74. An earlier trial of a deeper restart after an underrun cut the
128-frame case from 89 to 25 of 290 and changed little at 512 and 768 frames. Not built, because
the MacBook Pro showed no underrun in 320 s and does not step 128 frames, and latency is what
54i-13e was for.

## Found

- **54i-13e-stalls-b** (S, Claude, idea): a 40 ms stall still slips now and then at the MacBook
  Pro's steps when the jitter is 5 ms or more: 82 of 16240 at 512 frames and 6 at 768 over sixteen
  starts within a packet (17 of 1015 at the worst), 8 and 7 of 1015 with each stall up to half a second late (section
  5b holds each under one in fifty). Raise the floor by a few
  milliseconds only if `lead.underruns` in the app's results ever counts up in a real show; the
  count is in `SystemTapStats.lead` already.
- **54i-13f-b** (S, Claude, gap): the app's results carry the helper's lane but not the page's
  `lead` (clock step, underruns, excess), which is what would say whether a stall was heard. One
  more field in the same results file.

## Notes

- **13-native-9e**: two more on the MacBook Pro on 12-24, unlocked, the owner at the machine, in
  `--from-page` runs of the built app with the Mac's sound as the source: after 325 frames (about
  65 s) and after 68 frames (about 15 s). Same stack (`EXC_BAD_ACCESS` in `AsyncRunner::Reject`,
  `Deferred::Reject`, `ConcludeDeferred`); reports node-2026-12-24-133021 and -133117 .ips in
  ~/Library/Logs/DiagnosticReports. So the lock screen is not what brings it on. The no-page run
  (`dawnplate -- --app`, 60 s, 7054 frames) lived. After the helper died the page's sound source
  read "microphone" and the tap stopped: a show would lose its sound with its plate.

- **54i-13e**: its log's "the window must have seen three of them" for the 10 s stall is superseded
  by the cause above; `src/lib/tapLead.ts` and `scripts/taplead.mjs` now say it.
