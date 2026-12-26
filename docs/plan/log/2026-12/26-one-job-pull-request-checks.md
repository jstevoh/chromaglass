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

A waiting check still runs on a pull request that changes its entry, its script, a file that at
most four checks read, or (for a sound check) the sound code it reads. Replayed over the last 250
merges, that adds nothing for three in four, 67 s at the ninetieth percentile, and more than four
minutes for three.

Drafts are not skipped. A draft here is a pull request waiting for its checks, and a skipped
`Measure` would read as green.

## Found
- **19ak-20b** (S, gap): a pull request's checks are one job of about six minutes, with the slow
  and sound checks left to main unless the diff is about them (`scripts/prchecks.mjs`).

## Notes
- **19ak-20**: a pull request no longer runs all of `logic`, `sound` and `sound2`; see above.
