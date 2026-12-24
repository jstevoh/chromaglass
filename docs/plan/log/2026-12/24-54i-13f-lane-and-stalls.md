# 54i-13f and 54i-13e-stalls: the app reports its own sound timing, and the 10 s stall has its cause

Ships: 54i-13f, 54i-13e-stalls

**54i-13f.** `tapAge` (how old the tap's sound is when the helper's ear hears it) only left the Dawn
helper on a `read` reply, which carries pixels and which the app never asks for, so every reading on
the MacBook Pro so far was a local stderr print. The helper now answers the word `{"lane":true}`
with its lane (`fingers` with `tapAge` and `earHop`) and reads no pixels to do it: 0.57 ms an ask
alone and 0.94 ms median with other words beside it (20 of 20 answered), against a 2 ms bar. The
app asks every five seconds and writes the answer, its age and the count of answers in its results
file (`lane`, `laneAge`, `laneAnswers`). `npm run enginehop` went from 37 to 40 ok lines and
`npm run enginewire` holds the word on both sides (138 of 138).

**54i-13e-stalls.** 54i-13e's log left one limit: a 40 ms stall of the bridge every 10 s underran 3
times in 8 at 128-frame clock steps, put down to the jitter and to the 15 s window holding too few
stalls. Neither is the cause. With the jitter taken out altogether 70 of 290 stalls still underran,
every fourth one. 10 s is 468.75 packets, so each stall starts a quarter of a packet later on the
packet grid: three in four land 5.3 ms shallower than the one before and the fourth 16 ms deeper.
The window keeps the queue the guard (10 ms and the clock's step) and the 2 ms deadband above the
shallowest stall it holds, and when the fourth comes it holds only the one before: 14.7 ms at 128
frames, under 16. A floor of 12 ms (16.7 ms) ended it: 0 of 290 at every jitter to 14 ms, 2 at 19.

The MacBook Pro's clock steps 512 to 768 frames (read 12-24), where the guard and deadband come to
22.7 to 28 ms, so the rule as it stands already holds this stall there and nothing was built.
`npm run taplead` section 5b pins it: at 512 and 768 frames, 7 jitters from 2 to 19 ms, 5 seeds
each, 300 s a run (1015 stalls a step), 0 underruns after the first stall. Two controls underrun on
the same stalls: a 4 s window (369 of 1015 at 512 frames, 85 at 768) and the rule itself at 128
frames (221 of 1015, the limit that stays).

**Tried and not built: a packet more floor.** `makeTapLead({ floor: LEAD_FLOOR_S + 21.33 ms })`
ends the underruns at every clock step and jitter (82 to 0 of 290 at 128 frames and 19 ms jitter;
0 after the first on the grid and off it), and costs 21.3 ms of delay in every show: the MacBook
Pro's 52.8 ms would read about 74. An earlier trial of a deeper restart after an underrun cut the
128-frame case from 89 to 25 of 290 and changed little at 512 and 768 frames. Not built, because
the MacBook Pro showed no underrun in 320 s and does not step 128 frames, and latency is what
54i-13e was for.

## Found

- **54i-13e-stalls-b** (S, Claude, idea): stalls that do not keep time still slip now and then at
  the MacBook Pro's steps: with each stall up to half a second late, 12 of 1015 underrun at 512
  frames and 6 at 768 (section 5b holds it under one in fifty). Raise the floor by a few
  milliseconds only if `lead.underruns` in the app's results ever counts up in a real show; the
  count is in `SystemTapStats.lead` already.
- **54i-13f-b** (S, Claude, gap): the app's results carry the helper's lane but not the page's
  `lead` (clock step, underruns, excess), which is what would say whether a stall was heard. One
  more field in the same results file.

## Notes

- **54i-13e**: its log's "the window must have seen three of them" for the 10 s stall is superseded
  by the cause above; `src/lib/tapLead.ts` and `scripts/taplead.mjs` now say it.
