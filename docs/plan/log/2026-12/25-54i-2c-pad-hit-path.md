# 54i-2c, 54i-2e-cap: a pad hit's time, checked through the app's own path

Ships: 54i-2c, 54i-2e-cap

**What was wrong.** Input Delay (54i-2) lays a hit at the time it was made plus a fixed delay, and
that time is handed along by five hands: the MIDI driver's stamp into `useMidi`'s `ev.at`,
`usePadHits`, the wall's handle, the hop to the engine's worker, and the plate's held line.
Each hand is one optional argument, and dropping it is silent: the plate falls back to the moment
the hit arrived. `npm run inputstamp` proves both ends in node and nothing drove the middle.
On the relay, no line drove the cap on OSC messages timed ahead (`OSC_HELD_MAX`, 256) either, and
writing one found a real fault: each held message had a timer of its own, a timer's wait is cut
to whole milliseconds, and so messages due within the same few milliseconds left the server out
of the order they were sent in (all five runs on the old server; none was lost). A dye drop could
land before the press that chose its colour.

**What changed.** `npm run padlanding` drives the built app at Input Delay 80, with its engine on
the page and then in its worker. A controller's note through the browser's MIDI port, and a phone's
pad through the real show server, each made 60 ms before it arrived, go in beside one with no
time of its own; the check asks for the frames itself and each hit must land on the first
frame at or past its due. The plate keeps the last 16 hits it laid and the last 64 frame heads for it
(`chromaglassDebug().landed()`). `--break` drops the note's time in `useMidi`, `--break hop` drops
it on the way to the worker. The show server's messages timed ahead now wait in one line in the
order of their times (`makeOscLine` in `server/osc.js`) with one timer for its head.

**Measured.** In a cloud session on software WebGPU: the page lays the stamped note 32.2 ms after it
arrived and the unstamped one 92.1 ms after; the worker 30.7 and 91.8; the phone's pad 32.7 and
90.8, then 30.5 and 90.5. All 16 lines ok. With `--break`, 3 of 8 lines fail on the page and 3 of 8 in
the worker, the phone's staying green; with `--break hop`, 6 of 8 in the worker. `npm run
remotestamp`: the 257th message timed ahead lands on arrival, the 256 before it leave in order
0.6 to 3.7 ms after their times, and one tagged 100 ms ahead passes one already waiting for 400. A
server with no cap, one that never gives a place back, one that drops past the cap, one timer
a message, a line that is not sorted, one that does not re-arm for a sooner message and one that
lets a single message go per timer each fail a line.

## Found

- **54i-2e-straddle** (S, idea): a bundle that straddles the cap is split: its first messages wait for
  their time and the rest land on arrival, so a drop can pass the press it belongs to. Judge the cap
  once a bundle, not once a message.

## Notes

- **54i-2c** `padlanding` needs a display and is in the `show` shard, so main's Mac run reads it; no pull request's CI does.
