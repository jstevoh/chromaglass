# The how-to-press hints stop after a person's first three starts

Ships: none

The owner, on the native app, 2026-12-24: the tips on how to press the screen at every start
are annoying, so show them the first few times a person uses the app, then stop.

Both surfaces already had a cap (the phone's gesture hint three visits, the desk's three
lines one), and both kept it only in the page's storage. The native app's view can come up
with that storage empty: a check's launch uses a throwaway store, and the page's origin moves
when its first port is taken, and storage is per origin. Each such start was a first visit.

Now one rule, `src/lib/startHints.ts`, serves both: a person's first three starts draw them,
counted by the larger of the page's storage and the app's own count (`starts` in `show.json`,
`StartCount.swift`, handed to the page by the bridge). A check's or measuring launch is told
1000 and writes nothing. A machine that already saw the desk's lines counts as done.

`npm run starthints` (in the logic shard): with the page's storage empty at every launch, the
old keys alone drew at 10 of 10 starts, and the native count draws at 3 of 10. `npm run
macshell -- --core` drives the Swift count (`scripts/macshell-starts.mjs`), and `npm run
deskreach` now expects the desk's lines on starts 1 to 3 and not on the 4th.

## Found
- **55-4d** (S, open): a way to bring the how-to-press hints back on purpose (Help or Settings), for a person who missed them or hands the machine to someone new.

## Notes
- **55-4a**: the desk hint's line is in `scripts/deskreachDeck.mjs` (run by `npm run deskreach`): drawn inside the preview, gone at the first press, drawn again on starts 2 and 3, gone on the 4th.
