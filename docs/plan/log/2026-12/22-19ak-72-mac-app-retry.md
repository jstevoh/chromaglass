# 19ak-72: a pull request's Mac app job that GitHub never gave a Mac is asked for again

Ships: 19ak-72

Reported 2026-12-22: a pull request's "Native Mac app (packed, checked)" job was cancelled eleven
times after about twenty minutes in the queue, with no step run, while its Electron job passed.
Measured over that day's `desktop.yml` runs: 68 jobs cancelled before their first step; 64 carry
GitHub's own annotation "The job was not acquired by Runner of type hosted even after multiple
attempts" (beside its notice of capacity constraints on macOS arm64), two were a newer push
replacing an older one, two have no annotation. Of 61 pull request runs, the native job (macos-26)
passed 48 times and was cancelled 37; the Electron job (macos-15) passed 55 and was cancelled 29.
At each of the 64 cancels the repository was running 0 (50 times), 1 (14) or 2 (4) Mac jobs; its
peak that day was 5, for 8 minutes. So not our concurrent-job limit, the runner labels, the
concurrency group (per pull request) or the owner's runner hook (no pull request job asks for it):
GitHub's macOS arm64 pool gave up after a median 15 minutes (3 to 34).

- **`macretry.yml` + `scripts/macretry.mjs`.** On every completed `Mac app` run of a pull request,
  a five-minute Linux job (main's script, never the branch's; token reads and re-runs Actions only)
  asks for the jobs again when every job that did not pass was never acquired, or for the one
  never-acquired job alone beside a real failure. Left as they are: a failure, a newer push's
  cancel, a cancel by hand, a job that began, a closed or moved-on pull request, a release run,
  and a third attempt. `--dry` against live runs: 51087046406 and 51082705728 (attempt 2) re-run,
  51086412842 (PR moved on) and 51086672617 (no open PR) left. Selftest in `npm run macguard`.

## Found

- **19ak-72** (S, open): a pull request's Mac app job that GitHub cancels because it never got a
  Mac is asked for again by `macretry.yml`, up to three attempts, only at the open pull request's head.
- **19ak-72a** (S, open): confirm on the next not-acquired cancel after merge that a re-run made with
  `GITHUB_TOKEN` completes into a new `workflow_run` event, so a second shortage is met too; if it
  does not chain, the one re-run still stands and the cap is simply never reached.
- **19ak-72b** (S, idea): Antigravity's foreman also re-runs red PR runs by hand up to attempt 3;
  with this in place it can leave a not-acquired cancel to `macretry.yml`.
- **19ak-72c** (S, idea): `npm run planlog` passed with two log entries naming the same new id
  (`21-19ak-71-pr-salvage.md` shipped 19ak-71 and this entry first named itself 19ak-71 too,
  both merged 12-22 within a minute). It could fail when two entries each add the same id
  under `## Found`, so the 10:17 PM fold never merges two items into one.

## Notes

- **19ak-70b**: the Nightly sweep's first slot (2026-12-22 11:17 UTC) did not fire; this thread
  watches the 2026-12-23 slot and starts it by hand once if it skips again.
