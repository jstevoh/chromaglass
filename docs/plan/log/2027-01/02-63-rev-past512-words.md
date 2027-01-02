# 63-rev-past512: the check follows the editor's words, not only the sum behind them

Ships: none

The fix for groups that run past channel 512 (63-rev-past512) was held by a line that calls `rigOverflow` directly. Nothing held the rest of the road: with the show server's answer leaving `overflow` out, the rig editor said nothing and `npm run reviewfaults` still read 37 passed, 0 failed. No script drew the rig editor at all.

Three lines follow it from end to end: the server is given the rig, its answer goes over the wire as JSON, and the editor draws the rig that answer carries, as the desk and as the phone. The group that runs over reads "1 of 3 fit in channels 1–512" and the one beside it has no such words; the words go once the group is cut to what fits; and a saved rig file does not carry them. 40 passed, 0 failed. Each of these breaks turns them red: the server's answer without `overflow`, `rigFromEcho` dropping it, the editor's row taken out, and the rig's own clean-up keeping the entry.

`Measure` was red on this work three times with nothing wrong in it. Twice GitHub answered HTTP 403 when asked for the pull request's commits. The fallback to git that #2799 brought then died: git 2.56.1, which GitHub's machines run, crashes on a fetch with parts left out when a fetched commit's parent is one the two-deep checkout holds without its own parents, which is any branch that has just brought main in. Built here, 2.56.1 dies the same way on this branch's merge, and git 2.43 reads it. `scripts/checkguard-api.mjs` now fetches the history into an empty repository of its own: 6 commits, 4 of them its own, as GitHub lists them, in 0.3 s on both. The made repository in `npm run checkguard` has that shape now, so the old command is red there under 2.56.1.
