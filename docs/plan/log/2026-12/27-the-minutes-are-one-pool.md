# Before the repository is private: the free minutes are one pool, and they reset on the first

Ships: none

**What was found.** The plan for going private let four app builds stay on GitHub's machines and kept
`HOME_OFF` as the way back, both on the plan's included minutes. GitHub's own pages say those minutes
are shared by every private repository of the account and fill again on the first of the month at
00:00 UTC. Another private repository can empty them first. From then on a job sent
to GitHub's machines from any private repository ends red in seconds with no log.

**What it changes.** A pull request's checks and a publish don't touch the pool: `npm run homeruns`
works out every `runs-on:` line, and all but the four app builds go to our Macs. Two things do:

- the iPhone and Android builds would not start while the pool is empty (19ak-96g);
- `HOME_OFF` was never a way back for a day. The jobs of one evening were added up: at that pace a
  full month's minutes last about ten hours. `docs/mac-runner.md` now says so, and what a refused
  job looks like.

**The date.** The first day of a fresh pool is the earliest sensible one. Before it, the switch would
be made with no fallback and no app builds.

Sources: https://docs.github.com/en/billing/concepts/product-billing/github-actions and
https://docs.github.com/en/billing/concepts/billing-cycles, read 2026-12-26.

## Found
- **19ak-96g** (S, open, before the switch): the iPhone build runs on GitHub's Mac at about ten times
  the price of its Linux, on any pull request that moves the lockfile. Once private it can empty the
  pool alone. Make it run by hand only while the repository is private, or put Xcode on one of our
  Macs. The Android build is small and can stay.
- **19ak-96h** (S, open, before the switch): nobody has seen a job on our own Mac start while the
  pool is empty. GitHub's page says such jobs are free and says nothing about this case. Prove it
  with one job from a private repository whose pool is empty, and read whether it starts.

## Notes
- **19ak-98**: `HOME_OFF` is for one job or an hour, not for a day.
