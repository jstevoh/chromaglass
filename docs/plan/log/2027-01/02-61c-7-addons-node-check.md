# 61c-7: the add-on wall's own check runs again

Ships: none

`node --experimental-strip-types scripts/addons.mjs --node` stopped at its first line of the page's list on main since #2777: `src/app/addonsNow.ts` asks `../lib/midi` for the dials' names, and plain Node does not add a file's ending as the app's build does. The app itself was never affected. The file is named whole now.

With that alone, 1 of 138 lines still failed: the copy with "the server is told, though it spoke" taken out is a copy of `src/app` by itself, so `../lib/` was not beside it and the copy never reached its line. The check now answers such a copy from the real `src/lib`. 138 of 138 pass, and that fault is caught by its own line again.

Reported from #2746, the first pull request since whose files run this check.

## Found
- **19ak-20e**: #2777's own checks could not see this: the check waits for main unless a diff changes its script or a file that four checks or fewer read (`scripts/prchecks.mjs`), and `src/app/addonsNow.ts` is read by more. A file the check loads by path could count as its own.
