# 13-electron-off: no new Electron builds, and the order it leaves in

Ships: 13-electron-off

The owner, 2027-01-01: "yes" to stopping new Electron builds now and planning the removal for after the show. That evening a release run had built and published an Electron app beside the native one (`desktop-v1.3.4038` with `native-v1.3.4038`), because `desktop.yml` builds the Electron app whenever its `release` box is ticked and also whenever no box is ticked at all.

What changed: `desktop.yml`'s `build` and `release` jobs now run only while the repository variable `ELECTRON_BUILDS` is `on`. It is not set, so they are off, and only the owner turns it on. A run by hand that would have built the Electron app runs a new job, `electron-stopped`, which builds nothing and leaves a warning saying what to tick for a native release. The native build, the native release, `promote` and the public `downloads` job are not touched and do not read the switch. Nothing is deleted: the code, the checks, the releases, the feed and the installed copies are as they were. `docs/handoff.md` has the rule for both tools ("Mac releases are the native app only"), `docs/ci.md` and `desktop/README.md` say the same, and the plan has a new section, "Taking the Electron app out" (`docs/plan/60-native-app-2.md`), with the order of the removal and what has to be true first.

Measured: `node scripts/macretry.mjs --selftest` went from 26 lines to 29, all ok. The three new lines compare each condition whole and each job's `needs`, because the one review pass of the first version (which only looked for the switch's words) got six of ten edits through green: the switch left only in a trailing comment on `release`, an earlier `&&` turned to `||`, a folded condition on `native`, and `build` added to what `native`, `native-release` or the notice waits on. Each of those six now fails one line, as do the switch taken off both Electron jobs and the notice at once (two lines) and the switch read in the `native` job's environment (one line); the workflow was put back after each and reads 29 ok. A native-only release run had already been seen to finish with both Electron jobs skipped and the public downloads green (the run for native 1.3.4036, 2026-12-31), which is the state every release run is in from now on.

## Found

- **13-electron-off-b** (XS, owner, open): whether a repository variable named `ELECTRON_BUILDS` already existed could not be read from a cloud session (the variables are not readable there). The name was made up for this change, so it is almost certainly unset; a glance at the repository's Actions variables confirms it.
- **13-electron-off-c** (XS, Claude, open): `promote` can still make the held draft `desktop-v1.3.4026` live, which would hand the site's button an older app. It is left able to (a promote is also how a rollback is made); `docs/handoff.md` says never to. A guard that refuses to promote an Electron draft older than the live one would be the check for it.
- **13-electron-off-d** (S, Claude, open): `npm run quick` does not run "The Mac app's updates" (`npm run updates`) for a change to `desktop.yml`, though that check reads the workflow's lines whole. It went red on this PR's first run on its one line about the release job's condition (the clause this PR adds), which the quick run in a cloud session had no way to show first; the line now compares the new condition whole (the old line, an `||` before the switch and the run-on-main clause dropped each read red). Give `scripts/updates.mjs` a reach row for `.github/workflows/desktop.yml`, and look at the other scripts that read the workflow (`macshell-plate.mjs` does, for the native release's condition).

## Notes

- **13-native-6g-2**: now has a place in an order, as part of 13-electron-out-5.
- **13-native-4d-4**: the same; it ends with `desktop/libndi.js` moving or going.
