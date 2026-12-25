# Measure's node parts can run on the owner's Macs, behind a switch

Ships: 50h-4b, 19ak-84

**The nightly sweep can now send a Measure part to one of the owner's Macs, and does not unless a
variable says so.** The owner asked on 2026-12-25 whether the Linux checks could go onto the Air and the
MacBook Pro now, and be tested: it is the second condition for making the repository private (50h-4,
19ak-70), when GitHub's free minutes end and the Macs become the whole capacity. The repository variable
`HOME_PARTS` maps a runner's own label to the parts it takes
(`{"owner-mac-a":["sound2"]}`); unset, empty or `{}` is off, and
`gh variable set HOME_PARTS --body '{}'` is the way back.

- *Who reads it.* Only main's `sweep.yml`, in a new job `Which Measure parts the owner's Macs take`
  (`scripts/homeparts.mjs`). It gives a part to a Mac when exactly one runner carries the label, online,
  and the hold calendar does not hold that Mac in the next fourteen hours; anything else stays on
  GitHub's with its reason in a warning, and a probe that fails sends everything to GitHub's.
  `checks.yml` takes the answer as a `home` input and routes `measure-part` by it, never on a pull
  request. `deploy.yml` is untouched: a deploy's parts stay GitHub's.
- *Pull requests stay on GitHub's while the repository is public.* A public repository must not run
  what a pull request wrote on the owner's machines, so the route has three locks: `sweep.yml` asks only
  on `refs/heads/main`, `checks.yml` ignores the input on `pull_request`, and the runner's own hook
  refuses every workflow but main's.
- *On the Mac.* The part's checks run inside `maclock run --priority film`: one at a time, behind every
  waiting reading and show job, 90 minutes at most for its turn. It writes no deploy mark, so it never
  holds the head of the queue as the GPU shards did on 2026-12-23. Nothing is installed by a job: Node
  is the runner's own 22, `ffmpeg` is the Mac's.
- *Which parts.* The three that open no page. A part that draws is refused on a Mac by its first step
  and by the probe: it is measured on Linux's SwiftShader and needs a Linux container there (50h-4c).

**Measured natively on the Air (M4, 10 cores), 2026-12-25, Node 22.23.4, each part one turn in the
Mac's lock while another thread's readings shared the queue:**

| Part | Checks | On the Air | GitHub's (mean) | Result |
|---|---|---|---|---|
| `sound2` | 14 | 6 min 17 s | 11.1 min | 14 of 14 green |
| `sound` | 12 | 5 min 14 s | 9.6 min | 11 of 12: `earfixtures` red (50h-4d) |
| `logic` | 167 | not timed | 18.5 min | stopped at 75 of 167: 74 green, `macguard` red by the hang below; the turn held two readings about 12 minutes, so it was ended |

`npm ci` took 58 s. So `sound2` goes home first; `sound` waits for 50h-4d, and `logic` for a whole
green run of its own on a Mac with nothing in line (50h-4f).

**The trial found a guard check that waited on the Mac it ran on, and that is fixed here.** `npm run
macguard` is one of `logic`'s checks. Its `macdeploy` selftest runs `macbusy.sh` to read its marks back,
and gave it made-up marks but the Mac's real `film.lock`. Inside a part's turn in the lock that step
waited for the lock its own turn held (up to `macbusy`'s 90 minutes), with two readings in line behind
it; by hand beside them it sat in `filmturn --hold`. Measured on the Air with the lock held and two
readings waiting: stuck past 5 minutes before (stopped by hand, the check red at 5 min 23 s), `macguard
exit 0 in 60s` after. The selftest now reads a made-up lock in its own folder, as `filmturn`'s and
`macbusy`'s selftests already did. On GitHub's machines the file never existed, so nothing showed.

**The manifest's rule about `checks.yml` is kept, by a multi-line step.** `scripts/checks.mjs` requires
that no single-line `run:` in `checks.yml` runs a check's script, and that the `--ci` line for a part
stays as written. The Mac's step runs the same `node scripts/checks.mjs --ci "$PART"` inside the lock, in
a `run: |` block the rule does not read; the hosted step keeps its line to the letter. The rule is not
loosened, but it does not see the second step either: `homeparts`' selftest pins that step's text
instead.

**The cap on the Mac's cores is one job per runner and the lock, nothing more.** The part is not
reniced or paused. Whether that is enough beside a timed reading on the MacBook Pro is not measured.

## Found
- **50h-4b** (M, shipped here): *Some Measure parts on the owner's Macs at night, behind a switch.*
  The main-only half of 50h-4: the repository variable `HOME_PARTS` names which of `logic`, `sound`
  and `sound2` the nightly sweep sends to which Mac's own label; off by default, off again with
  `gh variable set HOME_PARTS --body '{}'`. Each part takes a turn in the Mac's lock at film
  priority, behind readings and shows. Pull requests and deploys stay on GitHub's.
- **50h-4c** (M, open): *The Measure parts that draw need a Linux container on the Macs.* 52 of the 55
  parts. Waits on the owner's word to install one (`docs/plan/needs/50h-4c-linux-container-on-the-macs.md`).
- **50h-4d** (S, open): *`npm run earfixtures` is red on Apple silicon, on CI's own Node.* On the Air
  under Node 22.23.4, `sine-sweep`'s `bands[196][3]` reads 0.9880929877426387 against the fixture's
  0.9880929877426389; the other values match. The comment in `scripts/earfixtures.mjs` lays this to
  Node 25's V8; it is the processor, not the Node version (the same value differs on 22). So `sound`
  cannot go to a Mac, and the check is red for anyone who runs it on one. Whether the fixture should
  hold per architecture or the one `Math.log10` should be replaced by arithmetic that is exact on both
  is the item's question.
- **50h-4e** (S, open): *The Air's installed job-started hook is from 2026-12-11 and refuses
  `sweep.yml`.* It must be refreshed from main (`bash scripts/macrunner-setup.sh`) before any nightly
  job can run there; nothing says so when a Mac's hook falls behind main's.
- **50h-4f** (S, open): *`logic` has not run whole on a Mac.* The trial's `logic` turn was ended at 75
  of 167 checks (74 green, `macguard` red by the hang this PR fixes) because it held two readings
  about 12 minutes; both had left the line by the time the lock was free, so they may have given up
  their wait. Run `logic` whole on the Air with nothing in line, with this PR's fix in, and name it in
  `HOME_PARTS` only when it is green there. Other selftests among its 167 may read the Mac's real
  state the way `macdeploy`'s did.

- **19ak-84** (S, shipped here): *main's manifest check was red: lab48 held 18.4 minutes of checks against its 18.* Each
  of the day's merges fitted the part when its own PR ran; together they overfilled it, and `npm run checks` went red
  on main and on every branch that took main in. `caustics` (2.2 min) moves from lab48 to lab21, which leaves lab48 at
  16.2 and lab21 at 14.8. Nothing guards two PRs filling the same part at once: a part's room is only read per PR.

## Notes
- **50h-4**: its "after the repository goes private" half (pull requests' jobs on a light runner)
  still waits; 50h-4b is the main-only half, which needs no second runner because the lock orders it.
- **19ak-70**: with GitHub Pro's forty jobs at once the Macs are extra capacity until the repository
  is private, and the whole capacity after.
