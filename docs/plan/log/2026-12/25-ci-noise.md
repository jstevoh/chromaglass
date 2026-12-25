# Fewer bookkeeping runs (dev audit fixes 5 and 7)

Ships: none

This is fixes 5 and 7 of the 2026-12-24 dev audit, which have no plan ids of their own.

In the week to 2026-12-24 about half of all workflow runs were bookkeeping or skipped.

- **The hold job no longer runs after every deploy** (1,278 runs in the week). Nothing has
  posted a red `Main not held red` since 19ak-77 and no open PR carried one on 2026-12-25,
  so it runs by hand.
- **`ready.yml`, `closed.yml` and `hold.yml` are one file, `status.yml`.** This starts no
  fewer runs by itself. The closed-PR jobs name their real concurrency groups only on
  `closed`, so a push cannot cancel its own Checks run.
- **A label starts one run, not four.** `gallery`, `showreel`, `pixels` and `controls` are
  called by `labels.yml`; 74 label events in the week made 296 runs, all skipped.
- **The iPhone app no longer builds for `package.json` alone.** The last 40 PR heads it
  built each matched its path list on that file only. `package-lock.json` still counts.
  The one retry the audit asked for on the Mac app job already exists (`macretry.yml`).

Checks: `npm run closedruns`, `npm run mainhold -- --self-test`, `npm run cisecrets`,
actionlint on the changed workflows, `node scripts/reach.mjs --selftest`.

Still owed: fix 4 (batch main's slow checks and make the nightly sweep finish). It waits on
PR 2121 (50h-10).

## Found

- **19ak-81** (XS): `node scripts/reach.mjs --selftest` fails its two "--diff on main" lines on
  main as it stands (the same output with the workflow change stashed). Not fixed here.
