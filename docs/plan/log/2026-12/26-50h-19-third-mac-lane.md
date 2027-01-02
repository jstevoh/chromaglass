# 50h-19: a lane for a third Mac
Ships: none

A third Mac is to take one node part of the nightly sweep. The calendar named two Macs, and the
probe refuses a runner the calendar does not name, so it could not have been given anything. It now
has a lane, `third` (runner and only label `owner-mac-c`), with no hold dates. Nothing goes to it
until `HOME_PARTS` names it, and nothing runs on it while the repository is public.

The fallback was there already and is now checked for this case: named first with the Air second,
`sound2` goes to the third Mac when it is online, to the Air when it is not, to GitHub's Linux when
neither is. `node scripts/homeparts.mjs --selftest`: 23 lines before, 27 after, all ok. The
case for a Mac the calendar does not know used this runner's name, so it has another one now.

## Found
- **50h-19** (S, open): a third Mac as a spare runner for the nightly sweep's `sound2`, once the
  repository is private. The lane is in; its first green part is owed
  (`docs/plan/needs/50h-19-third-mac-first-part.md`). Whether an account nobody is signed in to on
  screen can use the GPU is not known, so it is given no part that draws and no Mac shard.
- **50h-20** (S, open): a Mac that goes offline between the probe and the job's start leaves the
  part queued for up to a day and the sweep unfinished. A part still queued some minutes after the
  probe should be handed to GitHub's Linux by the run itself.
