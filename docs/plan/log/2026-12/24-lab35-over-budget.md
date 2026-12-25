# 53-16a: oilspeckle moved so no lab part runs past 18 minutes

Ships: none

`npm run checks` was red on main: two changes that each fitted put lab35 at 23 minutes (oilspeckle, 6,
from 53-16a, beside driftrate, 6, moved there the same day). oilspeckle is in lab42 now (17 minutes).

## Notes
- **53-16a**: `oilspeckle` runs in lab42.

The same PR's run found main's `macguard` red too, on every PR: the harnesses had asked for a 101st port
(`scripts/wallshape.mjs`), and lsof takes 100 on one `-i`. `harnessreap.mjs` could not look, so no
leftover server was stopped, and `macports.sh`, which throws lsof's errors away, read every port as free.
Both now list every TCP listener and keep the block's ports, each with a check in the selftest.
