# 13-native-6b-8, 54i-3e and 55-26: the MacBook Pro's readings of 2026-12-19

Ships: 13-native-6b-8, 54i-3e

The MacBook Pro (Apple M5 Max, Metal) took the needs that only it was waiting on, in one session
under maclock at `main` `bde6fb7`, plugged in at 100%, GPU at 0% before every run. The screen was
**locked** at every check, so the two readings that need a window seen or presented were not taken
or did not stand: 13-native-6b-7a (the Dawn wall's presentation rate) was skipped, and
`npm run readable` failed (below). 15e-9 was left to the Air's batch. The settled need files
(13-native-6b-8, 54i-3e's Mac row) are deleted here.

**13-native-6b-8, the show held from the desk, on Metal.** `npm run enginehelper`: exit 0, 25 ok,
0 FAIL. "the show held from the desk stops the step: 40 frames on, its clock reads 0.0059 s and the
solver has taken 6 steps, below the bare run's 0.0118 s and 12 steps after 6 (a bare run's reached
0.0404 s and 41 steps in 40, bar ≥ 0.0323 s over ≥ 24 steps), still drawn." The new bar (the
running clock read from steps) holds on Metal. The control lines were ok this time too: the 1.21
level red that 13-native-6b-6a recorded on 2026-12-18 did not come back in this run.

**54i-3e, the onset worklet's hop cost on a Mac.** `npm run onsettime`: 15 of 15 ok. At 48 kHz,
46 µs a hop of 5.33 ms (0.9%) over 4500 hops; at 44.1 kHz, 44 µs of 5.80 ms (0.8%) over 4134 hops.
The bar is under 10% of the hop (`scripts/onsettime.mjs`). For the open bar question
(`docs/plan/needs/54i-3e-onsettime-bar.md`, the owner's answer): the Air read 75 and 76 µs
(1.4% and 1.3%) after 54i-3c, so the MacBook Pro sits at about 0.6 of the Air; the bar is left as
it is.

**55-26, the pin button, qa half.** `npm run qa`: 143 of 143 ok in 206 s, with both pin lines:
"a setting deep in the panel offers to go on the desk — 1 pin button" and "and says so once it is
on — pin "Pinned to Rides", Rides aria-checked=true". `npm run readable` failed twice the same way
(exit 1, not a flake) before it reached the pin button, so 55-26 stays open on readable alone; its
need file is rewritten to say so.

## Found

- **55-26a** (S, open): `npm run readable` on the MacBook Pro: after the two self-test lines, `reset()`
  (`scripts/readable.mjs:372`, from `walkClosed` at :261 and :377) times out at 60 s waiting for
  `getByTestId('perform-desk')` to be visible after the reload. Seen only with the screen locked;
  take it unlocked before treating it as a bug in readable's reload.

## Notes

- **13-native-6b-7a**: skipped again for the lock. The run script left on that Mac from 2026-12-18
  does not build the app; `swift build` in `mac/` comes first (added to the need file).
