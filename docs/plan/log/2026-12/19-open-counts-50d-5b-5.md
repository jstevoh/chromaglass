# 50d-5b-5: the plain open carries the page's press counts, so a Dawn helper opened mid-show starts where the page stands

Ships: 50d-5b-5

**50d-5b-5.** The worker's open already carried the page's seed, clear and drain counts, and the
engine's inbox seeds both its counters and its "last acted on" values from them, so an engine
opened with the page's counts has nothing pending. The plain `OpenMsg` (the one the Mac app's Dawn
helper takes) had no counts: `wireOf` dropped them and `openApp` wrote zeros, so a helper opened
mid-show counted from zero where the page counted from, say, 3, 5 and 7, and its counters never
met the page's. `OpenMsg` now has `counts: OpenCounts` (the type moved to `messages.ts`, and
`inbox.ts` re-exports it, so no importer changes), `wireOf` sends it, and `openApp` takes it from
the line (an older page's line without it falls back to zeros). The Swift app edits the open's
dictionary in place and the host passes it through whole, so no native change is needed.

`npm run enginestate` has the proof: a page open with counts 3, 5, 7 goes through `wireOf`, JSON
and `makeInbox`, and the helper reads 3, 5, 7 with nothing pending, equal to the worker's open; its
control is the line without counts (as the wire used to send it), which opens at 0, 0, 0 against
the page's 3, 5, 7. `npm run enginewire` now holds the open's counts unchanged across the wire and
fails an open whose counts were dropped.

## Found
- **50d-5b-6** (S) `scripts/enginehelper.mjs` builds three `open` literals without counts and leans
  on the `openApp` fallback to zeros; give them the page's counts once #1728 (which touches that
  file) has merged.

## Notes
- **50d-5b-5**: no needs file, since nothing waits on the Mac or the native lane: the Swift host
  edits the open's dictionary in place and keeps the counts.
