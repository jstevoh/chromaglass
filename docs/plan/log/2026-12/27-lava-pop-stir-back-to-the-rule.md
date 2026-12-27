# 38h-16al: Lava Pop's stir is the rule's own again, and the culprit walk runs

Ships: none

"The music stirs only through a cord" (`npm run musicstir`) was red on main, 24 of 27, six runs of main in a row from
1bcc777. One look failed it: Lava Pop, `classic` in the code. PR 2449 took the mids' stir on it from 0.38 to 1 to give a
calm dish some movement, and a later fix for its fade left it at 0.6. The check asks 0.38 there, from the one rule every
look's stir is laid by (`stirCordDepth`, `src/lib/stir.ts`), so that a song stirs a dish as much as it did before the
stir had a cord. The two other red lines were red because the first was: the looks they name, Bass Drop (0.89) and Mushy
Mushy (0.86), are inside the bar.

Lava Pop's stir over the check's song, against what it was before the cord (the bar is 0.75 to 1.25), and in its loudest
twentieth: 4.73 and 6.74 at 1; 1.72 and 2.03 at 0.6; 0.94 and 1.02 at 0.38. So the crowd's pass (`src/presetsCrowd.ts`)
leaves that cord alone now. 27 of 27, and the same with the look's Plate Shape at 0.05, which PR 2512 may give it.
`npm run desk` 67 of 67. `npm run crowdapp` asks 0.38 in both its arms. No bar moved.

`npm run culprit -- --check '<name>'` stopped with "jobName is not defined" on every check: the function became
`jobNames`, a list, and one caller kept the old name. The self-test tested the walk's parts and never the walk. It now
walks a made check through from the runs to the printed lines, once for a Linux job and once for a Mac's; with the old
line put back both fail. The real walk of this red names PR 2476 and PR 2449 as the two merges that touch what it reads.

## Notes
- **38h-16al**: the movement Lava Pop had at a stir of 1 (0.66 %/s after a minute) is not to be had from the stir. PR 2512
  looks for it in a glass roll. The drops at 0.38 with the snare's palm have not been counted in the app
  (docs/plan/needs/38h-16al-crowd-at-the-rules-stir.md).
