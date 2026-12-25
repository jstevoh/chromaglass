# The disk cleanup covers the job folders' own volume

Ships: 19ap-9

A Time Machine local snapshot of the main disk holds every block that is deleted after it was taken, so
clearing finished job folders freed little until the snapshot expired. Leaving a folder out of Time
Machine does not change that: the local snapshot is of the whole volume. New Antigravity job folders on
the always-on Mac now go on an APFS volume of their own (`/Volumes/AgyJobs/jobs`), which shares the
disk's free space and has no snapshots of its own once Time Machine leaves it out.

`scripts/diskfloor.mjs` prunes that folder by the same rules as `~/cg-scratch`. The runner's queue and
running lists, the log and `kept-ignored/` stay in `~/cg-scratch`. A rename between two volumes is
refused, so files to keep are copied there and then removed; a copy that fails leaves the folder as it was.
On a Mac without the volume nothing changes. `CG_JOBS_DIR` names another folder.

`npm run diskfloor -- --selftest` has 7 new cases, 34/34, also with the jobs folder on a real second
volume (`CG_SELFTEST_OTHER_DISK`). With the copy taken out, that run fails.

## Found
- **19ap-9** (S): prune the job folders on their own volume.

## Notes
- **19ap-3** The feeder that makes the job folders is not in this repo. It falls back to `~/cg-scratch`
  when the volume is not mounted.
