# src/lib/copies

The wall's picture copied for something that is not the wall (a pad, a TV, NDI Out, the Live
Show), where the engine draws on another thread. The taps themselves are `../frameTaps.ts` and the
module each one feeds; this folder carries them across to the engine's web worker
(`?engine=worker`, PLAN 50d-5e-8). It has a README of its own because `../README.md` is at the size
a file may be (`npm run sizes`); `npm run readmes` holds its exports to this file.

## Files

- `frameCopies.ts`: the two halves. The page's: `carryFrameCopies(tell)` looks every
  `COPY_WANTS_MS` at what is wanted and tells the worker when it changes (`FrameCopyWants`, null for
  nothing; answers its own undo), and `keepFrameCopies(canvas, stack)` makes the copies of one drawn
  frame off the page's canvas. The engine's: `holdFrameCopies(wants, say)` holds what the page wants,
  `sayFrameDrawn(stackCanvas)` tells the page after each draw (`SayFrameDrawn`, at most two frames
  unanswered), `frameCopied()` counts an answer, and `copyHeld('tv' | 'ndi')` is the range's and the
  frame's own question.
- `everyRefresh.ts`: who holds the show's gate to every refresh, `holdEveryRefresh(who, on)`
  (also exported by `../drawGate.ts`, which reads it) and `everyRefreshHeld()`, which the page reads
  to tell a worker's gate.

## Contracts

- The words these travel in are `copies`, `copied` and `copyFrame` in `src/engine/workerLane.ts`:
  plain data, and one bitmap where the stream takes the stacked picture.
- The worker's own modules say nothing is wanted, always: only what `holdFrameCopies` holds is true
  there. On the page nothing is ever held, so `sayFrameDrawn` does nothing.
- Checked by `npm run framecopies` (no browser).
