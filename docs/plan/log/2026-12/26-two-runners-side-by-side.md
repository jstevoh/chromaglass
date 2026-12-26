# Two runners on one Mac no longer turn each other's checks red
Ships: 50h-27, 50h-28

Two light runners are on the MacBook Pro, and it has published the site from macOS (50h-27: 4 min 17 s, both
channels verified). A pull request's checks run there two and four at a time then showed `macguard` and
`checks` red in the copies that came second, with nothing wrong in the commit.

Three self-tests used one fixed thing on the whole machine. `harnessreap` put a server on 34178, in "the third
runner's block, which no Mac uses" (a light runner uses it now). `checks` looked for any `sleep 31.7`.
`ports`, which runs on every diff, used 14357, 24357 and 34357; the Mac's reading had missed it by luck.

| copies red, four at once on Linux | before | after |
|---|---|---|
| `ports` | 6 of 8 | 0 of 16 |
| `macguard`'s `harnessreap` | 6 of 8 | 0 of 24 |
| `checks` self-test | 6 of 8 | 0 of 8 |

- `scripts/spareports.mjs` gives a self-test a set of ports nobody holds, and keeps it by listening on one
  more. A second copy takes the next set. `harnessreap` proves that, and now runs the real scripts in a
  made-up checkout with 150 ports, past the 100 that `lsof` takes at once.
- `harnessreap`'s other servers take a port and keep it, where they were told one that had been let go, and get
  half a minute to start: on a busy machine five seconds was not always enough (1 copy in 16 red on the way).
- `checks` puts its process's number in the length of its sleep, and starts one to show the look finds it.
- How many runners a Mac needs is in `docs/mac-runner.md`: two light ones on the MacBook Pro, none elsewhere.

## Found

- **50h-28** (S, bug): two runners on one Mac turned each other's checks red. Shipped here.
- **50h-29** (S, idea): a fourth runner on one Mac needs the port blocks made narrower: the highest harness
  port in a fifth block of ten thousand passes 49152, where macOS hands out its own. Two are enough today.

## Notes

- **50h-26**: done on the MacBook Pro. The Air still has the older hook (`docs/plan/needs/50h-26-light-runners.md`).
