# The disk cleanup clears finished job folders again

Ships: 19ap-3

The always-on Mac was down to 2.4 GB free. The prune (`scripts/diskfloor.mjs`) had run every day and
removed almost nothing, for two reasons:

- The Claude app's Linux VM holds the whole home folder open, so `lsof` named every folder in scratch
  as in use and the prune skipped them all. The VM's files no longer count.
- `git stash list` in a linked worktree prints the main repo's stashes. That repo has some, so no
  worktree ever read as pushed. Only a clone is asked about its stashes now.

What it clears now that it did not before:

- An Antigravity job's folder (`agy-*`, about 630 MB each) goes one hour after its last change once its
  pull request is merged or closed. A job that is queued, running, edited, or has a commit GitHub does
  not have stays.
- A pushed checkout up to two levels down in a plain folder (`<thread>/wt`) goes after three idle days.
- Ignored files that no build makes again (`scratch/`, a local key) move to
  `~/cg-scratch/kept-ignored/` first and stay there 30 days.

git removes a linked worktree itself, without `--force`, so a change made since the check stops it.
The scan also skips host and port names (`lsof -n -P`): those took most of an 11 second scan.

`npm run diskfloor -- --selftest` has 12 new cases, 27/27. A dry run on the real folders listed three
to remove and kept 30 with work that is not on GitHub.

Undo: `CG_DISK_PRUNE=0` turns the prune off, and a `.keep` file protects one folder.

## Found
- **19ap-8** (S, open): `scripts/harnessreap.mjs` leaves its tiny test servers running. About 70
  `node -e … createServer` processes with no parent were on the Mac on 12-24. Stop each one when the
  self-test ends, including when it fails.

## Notes
- **19ap-3** The job in `~/cg-scratch/upkeep` already uses `-mtime -N`.
- **19ap-5** Still open: an empty `lsof` still means the prune removes nothing.
