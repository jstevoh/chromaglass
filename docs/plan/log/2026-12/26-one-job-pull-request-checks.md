# 19ak-20b: a pull request is one job of about six minutes
Ships: 19ak-20b

A push to a pull request started up to nine jobs, and pull requests took about two thirds of the
repository's Linux time. A private repository pays for that time, so it had to shrink first. The
minutes were not where the catches were: of `logic`'s 197 checks 174 take three minutes between
them, and `sound` and `sound2` were red ten times in 1,609 runs.

A pull request is now one job, `Measure`. It runs the quick checks of `logic`, the slow ones that
hold the rest (the typecheck, the build, the manifest, that every script parses, the Mac's guard)
and any other slow check the diff is about. The others wait for `Main checks`, which runs all of
them for each batch of merges. No check's bar, input or timeout changed.

| | before | after |
|---|---|---|
| jobs a push starts | up to 9 | 1 |
| checks when the change reaches everything | 230 | 174 |
| their time, sum of medians | 3,013 s | 300 s |
| the checks on 2 cores under a 7 GB cap | | 7 min 14 s, 3.1 GB at most |

A waiting check still runs on a pull request that changes its entry, its script, a file that at
most four checks read, or (for a sound check) the sound code it reads. Replayed over the last 250
merges, that adds nine seconds or less for three in four, 67 s at the ninetieth percentile, and more than four
minutes for three.

Taking a check off pull requests is now a change to name in the body (`npm run checkguard`):
a pull request could otherwise break a check, mark it in the same diff and read as green.

Drafts are not skipped. A draft here is a pull request waiting for its checks, and a skipped
`Measure` would read as green.

## Found
- **19ak-20b** (S, gap): a pull request's checks are one job of about six minutes, with the slow
  and sound checks left to main unless the diff is about them (`scripts/prchecks.mjs`).
- **19ak-20c** (S, open): `npm run liquids` holds a step to 4.0 ms by the clock, on the mean of 240
  steps. On two cores it read 4.10 once and 2.85, 2.07 and 2.02 alone, so a stall on a shared machine
  reads as a slow step. Nothing was changed here; read the step so that a stall cannot fail it, and the
  bar stays.

## Notes
- **19ak-20**: a pull request no longer runs all of `logic`, `sound` and `sound2`; see above.
