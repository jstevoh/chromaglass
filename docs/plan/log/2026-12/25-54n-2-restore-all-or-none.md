# A restore from a backup is all of the file or none of it (54n-2)

Ships: none

54n-2 (Back up everything, Restore from backup…) and 54n-2c (the Mac app taking the Electron
app's show) were already on main. Reading the restore again before the backup Mac's dress run
found two faults, both when the page's storage is near its ceiling (about 5 MB an origin).

1. **Half of each show.** `restoreInto` wrote the stores one after another and stopped at the first
   one the storage refused. The message said the file did not restore; the machine held some of the
   file's stores and some of its own. Now every value is worked out first, and a refusal puts back
   what was here, and the message says the show here is untouched.
2. **A show that fits was turned away.** A big new store was written while a big old one further down
   the list was still there. Now what goes is cleared first, then what shrinks is written, then
   what grows, so the storage never holds more than the larger of the two shows.

| `npm run showkit`, a storage with a ceiling | before | after |
|---|---|---|
| a file too big, the refusal in each of 36 places: machines left with some of each show | 35 | 0 |
| one big store replaced by another, every pair: turned away though it fits | 630 of 1,296 | 0 |
| the big store changing places, every pair: turned away though it fits | 630 of 1,260 | 0 |

In Chromium (`npm run showkitapp`, the phone's More sheet with the browser's own storage filled to
5.2 M characters): before, the set was the file's and the rest the machine's own; after, every store
is the machine's own, the sheet says so, and the page does not start again.

The desk, the phone and the hand-over at the Mac app's first launch all go through this one function.

## Found
- **54n-2e** (S, open): the song memory goes in after the stores, and each of its writes swallows
  its own failure (`musicDb.ts`), so a restore whose songs did not all arrive still says
  "Restored". Read in the code, not seen happen. Count the songs that went in and say the number.
- **54n-2f** (S, open): `npm run showkitapp` serves on a fixed port, so two runs at once read each
  other's build and one of them reports on the wrong code. Take a free port.

## Notes
- **54n-2c**: the hand steps in `docs/plan/needs/54n-2c-mac.md` are still owed, and a fourth is
  added: one restore in the real native app. Nothing here was run in WebKit.
