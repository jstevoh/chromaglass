# 19ak-95: a pull request builds an app only when it changes that app
Ships: 19ak-95

The owner, 2026-12-26, wants the repository private soon and with no bill, and a private
repository's hours on GitHub's machines are counted, a Mac's most of all, and so is what its runs
store. Any change under `src/` packed a Mac app, and every pack was kept for 30 days.

**What stopped, and where it is caught instead**

| No longer happens | Caught instead |
|---|---|
| The Mac app's build on a pull request that changes `src/`, `public/`, `server/`, `index.html`, `vite.config.ts` or `package.json` and none of the app's own files | The release train's held build, packed and checked before any installed copy can receive it; or the workflow run by hand on the branch |
| The Android app's build on a pull request that changes `package.json` alone (every new `npm run` line did) | `package-lock.json` still starts it, so a new or moved dependency still builds it |
| The Mac build's upload from a pull request | A run by hand on the branch keeps its app 3 days (30 before); a release keeps its files for good |
| Android and iPhone files from a pull request past one day | A run by hand keeps them 14 and 7 days, as before |

**Measured.** Of the last 200 pull requests, 139 built the Mac app and 18 would now; 57 built the
Android app and 4 would; the iPhone app's list was already narrow (4). Of the 300 newest
pull-request runs of the Mac build, 287 passed, 9 were cancelled and 2 failed; both failures
(#2355, #2286) changed `mac/`, so the new list would have built them too.

**What it costs, plainly.** A `src/` change that breaks a packed app is found at the next cut, up to
about four days after its merge, instead of on its pull request. The website's own build and checks
on pull requests are unchanged.

## Found
- **19ak-95** (S, done): a pull request builds the Mac, iPhone or Android app only when that app's
  own files change, and what a pull request uploads is dropped or kept one day (above).
- **19ak-95b** (S, open): the full sweep (`sweep.yml`) starts itself every night, about thirteen
  job-hours on GitHub's Linux machines. Its nightly start goes on the day the drawing checks can run
  at night on the owner's Macs or the repository goes private, whichever is first; the release
  train's own start stays. The change is written and held (guard: `npm run sweepdue`).
