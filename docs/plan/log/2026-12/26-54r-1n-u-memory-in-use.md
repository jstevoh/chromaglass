# 54r-1n-u: the native soak judges memory in use, not memory already freed

Ships: 54r-1n-u

Two three-hour show soaks of the same app and site files disagreed on one mark: resident memory grew
17% in the first and 35% in the second, against a limit of 25%. Resident memory still counts what a
process has freed and macOS has not taken back. By macOS's own figure for memory in use (footprint,
what Activity Monitor calls Memory) the page and its GPU process grew about 22% and about 8%.

**The owner decided it on 12-26: judge memory really in use, same 25% limit, and still print the old
number.** So the mark now adds up the footprint of the app, everything under it and its own WebKit
processes, minutes 10 to 40 against the last 30, as before. Resident is in the table and on the
mark's line and decides nothing.

What it does that the old mark did not:

- A judged minute with no footprint fails the mark and names the process that could not be read. It is
  never skipped, and never added up without that process, which would look like memory falling.
- A run under an hour is still not judged on growth, but does fail on a missing reading, so a tool that
  gives nothing is found in a trial and not after three hours.
- `footprint` is asked without stopping the soak's other work, and the stream's counts for the minute
  are taken before it is.
- A run of an hour or more needs all thirty minutes in both windows, so one that stopped at minute 151
  is not judged on a single minute. Growth is compared before rounding: 25.4% is over.
- `footprint` puts a `Shared with <name> [number]:` line inside a process's own part when it is asked
  about several at once. Read as the start of the next process, it gave each figure to a neighbour and
  could add up the wrong ones. Seen on the MacBook Pro's real output before any soak ran on it.
- An answer cut off part way is asked for again and never used, and a minute with the app itself not
  found has no figure (only `caffeinate`, which launches it, would have been read).

One gap stays, as before this change (54r-1n-s12): a WebKit process replaced in the middle of a run
starts small again and takes its growth out of the sum. The mark's line says "replaced" when that
happens, and a soak whose line says so is not a clean pass.

Checked by `npm run nativesoakpage`: 22% and 8% in use pass, 31% in use with resident flat fails, one
unread minute fails. On a Mac the same command also asks the real tool about a process holding 300 MB,
about caffeinate, and about one that has ended.

## Notes

- **13-native-11** the soak half of the native cut's gate is still open. It needs one three-hour `--show`
  run judged this way, on the build that plays the next rehearsal. The owner set rehearsals aside until
  about 01-10, so the run waits for that week: `docs/plan/needs/54r-1n-u-mbp.md`. A pass is
  not given: the first soak's 22% is three points under the limit. Nor are 22% and 8% exactly what this
  mark would have read, because neither soak sampled the app's own footprint (its resident memory held
  between 165 and 208 MB).
