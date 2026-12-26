# Every GitHub job names a Mac to run on, for the day the repository is private
Ships: 19ak-98

A private repository's jobs on GitHub's machines are billed by the minute. Each job that has to keep
working now names two machines and picks by whether the repository is private, so the switch itself moves
them and nothing changes before it. While public every job runs where it ran.

| what | before | now |
|---|---|---|
| jobs billed when private (38 jobs, 17 workflows) | all but the few that already came to a Mac | the 6 app builds that need Xcode or the Android SDK |
| `PR status` jobs on a closed pull request | 2, a minute each at the least | 1 |
| `PR status` starting for a branch it has nothing to say about | about nine in ten starts | none |
| the hook on the runner, private | refused every pull request | takes this repository's own, refuses a fork's (57 known answers) |

- `npm run homeruns` works out each `runs-on:` for every event, public, private, by either of the two flags
  and with `HOME_OFF`; fifteen faults put into the real files are each refused.
- `bash scripts/macrunner-setup.sh <name> --light 2` adds runners for the jobs that draw nothing.
  `scripts/homelock.sh` has the ones that draw wait behind films and readings.
- The publish step left its key in a temporary file, harmless on a machine that is thrown away and readable by
  the next job on a Mac. It is written to the job's own folder and removed, and `homeruns` holds that.
- The Mac apps' own checks now take the Mac's lock. The native one asked for it by a call that stands down
  inside GitHub Actions, so a release's check had been opening the app beside films.
- `ghapi` on macOS: curl there answers a 404 with exit 0 once `--retry` is given, so a missing thing read as
  an empty one. It reads the status code now.
- `docs/mac-runner.md`, "When the repository is private", has the steps, the way back and a show day.

## Found

- **19ak-98** (M, gap): once the repository is private every job is billed unless it runs on the owner's Macs;
  none could. Shipped here.
- **50h-26** (S, gap): the light runners are not installed, and the hook on the Macs is older than main's (on
  2026-12-26 it turned away the nightly sweep's Mac jobs). Both are one run of the setup script per Mac,
  before the switch.
- **50h-27** (S, gap): the site has not been published from macOS. The build passes there; `deploy.yml` by hand
  with `machine: owner-mac-b` is the trial.
- **19ak-99** (M, idea): the four app builds left on GitHub's machines could come home with Xcode and the
  Android SDK on the MacBook Pro. Worth it only if their minutes pass what the plan includes.

## Notes

- **50h-25**: once the repository is private, the job a sweep reads as Linux's (`Measure · labN`) is on a Mac too, so `npm run labhomes -- --agree` would count two Macs as the two places. Write the agreements down before the switch, and from then on only from a run with `HOME_OFF` set.
- **50h-4**: the light runner it waited for is built; what is left is 50h-26.
