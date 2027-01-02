# 63-rev-past512: the check follows the editor's words, not only the sum behind them

Ships: none

The fix for groups that run past channel 512 (63-rev-past512) was held by a line that calls `rigOverflow` directly. Nothing held the rest of the road: with the show server's answer leaving `overflow` out, the rig editor said nothing and `npm run reviewfaults` still read 37 passed, 0 failed. No script drew the rig editor at all.

Three lines follow it from end to end: the server is given the rig, its answer goes over the wire as JSON, and the editor draws the rig that answer carries, as the desk and as the phone. The group that runs over reads "1 of 3 fit in channels 1–512" and the one beside it has no such words; the words go once the group is cut to what fits; and a saved rig file does not carry them. 40 passed, 0 failed. Each of these breaks turns them red: the server's answer without `overflow`, `rigFromEcho` dropping it, the editor's row taken out, and the rig's own clean-up keeping the entry.

## Found

- **19ak-97z** (S): `Measure` was red on three pull requests between 3:41 and 3:57 AM PT on 2027-01-02 (the lights one twice) with nothing wrong in them: GitHub answered HTTP 403 to `pulls/<n>/commits` while `pulls/<n>` in the same step was read. `scripts/checkguard-api.mjs` could list the pull request's own commits from git when GitHub refuses (a fetch of its head without what the base already has gives the same list), and its error could quote GitHub's reason, which is thrown away today.
