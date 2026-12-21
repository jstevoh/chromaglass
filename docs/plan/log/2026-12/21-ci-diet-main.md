# 19ak-70: main runs what a merge reaches, a nightly sweep runs the rest, no watchdog re-runs

Ships: 19ak-70a, 19ak-70b, 19ak-70c

The owner, 2026-12-21: "are we over testing? question everything". Yes. Measured over the week
of 2026-12-14 to 12-20 (3,192 runs, 19,262 jobs, every job's start to end summed by runner
label): about 290 Linux job-hours a day, 2,055 a week, 67 jobs at once at the peak, 29% of it on
jobs later cancelled. 1,415 hours (69%) were `deploy.yml`'s lab shards (`Checks / Measure · lab*`)
after every one of 184 main deploys: 44 shards of about 13 minutes (median 13.3, p90 18.9), about
9 CPU-hours a merge. 46% of lab shards were cancelled (506 h) and 102 of 184 runs carried a lab
red that an earlier run had already reported. The watchdog added 108 hours, mostly through its
`hosted` re-runs: a `workflow_dispatch` run is not a push, so `reach.mjs` gave each one every part.
PR events were only 245 Linux hours of the week.

- **19ak-70a, a deploy runs only the narrow lab and browser checks its merge reaches.** `reach.mjs`
  on a push now measures the diff from main's base (the last run whose reach answered and none of
  whose lab or browser parts was cancelled, `pickBase`) and `selectMain` in `scripts/checks.mjs`
  keeps the lab and browser checks it reaches only when they are at most a quarter of them
  (`WIDE`); a wider reach, or one the import trace cannot read, waits for the sweep. The node
  parts (`logic`, `sound`, `sound2`) and the `always` checks still run on every deploy. The lab's
  imports are traced with esbuild, installed in `checks.yml`'s reach job at the lockfile's version.
  Replayed on the 235 merges of the week: 157 deferred, 78 narrow, about 4.4 Linux job-hours a day.
- **19ak-70b, the nightly sweep.** `.github/workflows/sweep.yml`, 11:17 UTC (3:17 AM Pacific) and by
  hand: every Measure part on main's head, GitHub's Linux runners, no Mac shard, never cancelled,
  skipped when that tree was already swept green. On a red, `Which merge turned it red` runs
  `npm run culprit -- --reds <run>`: every check the run printed red (up to eight), each walked
  back through deploys and sweeps as one list to its first red. Tried on deploy run 50847196768
  (`--back 25`): it named "Each projector's focus" first red at deploy 1944 (90fface), last green
  1937, seven merges ranked. About 12.6 Linux job-hours a day.
- **19ak-70c, no watchdog.** `deploy.yml`'s `Watchdog` job is gone (`scripts/macwatch.mjs` stays,
  marked not run, with its selftest). A shard taken by a Mac that then sleeps waits for it;
  whoever minds main cancels that run or runs `deploy.yml` by hand with `hosted`.

Estimate, the same week replayed: main about 32 Linux job-hours a day (from about 255), PR runs
about 35 (unchanged), so about 67 in all (from about 290). Main is under the 40 a day this asked
for; the whole is not yet under 70 with room, which 19ak-70d and the home Linux runner take up.

Checks: `node scripts/reach.mjs` 91 ok (the push's deferral, the sweep's every part, its no Mac
shard), `node scripts/checks.mjs --selftest`, `node scripts/culprit.mjs --selftest` (the red names,
deploys and sweeps in one list newest first, the sweep workflow present).

## Found
- **19ak-70** (M, open): the CI diet of 2026-12-21: main's deploys measure what a merge reaches,
  a nightly sweep measures every part, no watchdog re-runs. 70a, 70b, 70c shipped; 70d, 70e open.
- **19ak-70a** (M, open): a deploy runs the lab and browser checks its merge reaches when they are at
  most a quarter of them; the rest wait for the nightly sweep.
- **19ak-70b** (M, open): `sweep.yml`, every Measure part nightly and at the release train's cut,
  never cancelled, `culprit --reds` on a red.
- **19ak-70c** (S, open): `deploy.yml`'s watchdog and its every-part `hosted` re-runs removed.
- **19ak-70d** (S, open): main re-runs `logic`, `sound` and `sound2` that the merge's PR already ran
  on the same tree, about 15 Linux job-hours a day. `deploygate.sh` could trust a PR's green node
  parts when the merged tree equals the PR's head merged onto main's, as it once trusted whole runs.
- **19ak-70e** (S, open): a hand run of `deploy.yml` (and a `hosted` re-run) still runs every part,
  since `reach.mjs` treats any non-push event as a sweep. Rare now; worth a `parts` input if it is not.
- **19ak-70f** (S, open): `mainhold.mjs` reads only `deploy.yml` runs, so since 19ak-70a a lab or
  browser check red on two narrow deploys stays held until a later deploy happens to run it green;
  the nightly sweep's green does not lift it. Read `sweep.yml` runs as results too (the hold is
  advisory, 19am-2, so it only colours open PRs meanwhile).

## Notes
- **19ak-57**: the 44 lab parts are now swept nightly rather than after every merge (19ak-70); a
  deploy runs only the narrow ones it reaches. The lab moving to the Mac's Metal is a separate step.
