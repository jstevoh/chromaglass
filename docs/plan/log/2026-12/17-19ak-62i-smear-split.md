# 19ak-62 i: the smear check in two parts, each inside its time

Ships: 19ak-62i

`npm run smear` (53-4) was cut at its 24-minute timeout on 10 of the last 11 deploys, in lab33
alone since 19ak-57. It had grown from 19.5 minutes on main (19ak-57 a-2) as the carry's steps
and the grid filter got dearer, and it printed nothing until the whole run finished, so a cut run
named no case.

Measured in a cloud session (4 cores, software adapter, the two parts adding to 28.1 minutes): LeVeque's swirl 256² 30 s,
512² 115 s, 768² 278 s, the no-limiter mutant 24 s, 7.5 minutes; Zalesak's slotted disc 54 s,
287 s, 846 s, mutant 50 s, 20.6 minutes (32 steps a grid against 16). Each pattern's lines read
only its own three grids and its own mutant run, so the check now takes `--part=leveque` or
`--part=zalesak` (no `--part` runs both, as before) and prints the same 13 lines per part, none
dropped and no bar moved. Rows now print the moment a case finishes. In checks.json: the swirl
joins lab36 (minutes 7, 17.4 in all, inside the 18 part room), the slotted disc is alone in
lab33 (minutes 20, timeout 24 inside the job's 25).

Checks (cloud): `node scripts/smear.mjs --part=leveque` 13/13 and `--part=zalesak` 13/13;
`npm run checks`, `npm run lint`, `npm run sizes` pass.

## Found
- **19ak-62i** (S, Claude, shipped here) 19ak-62's i as its own row: the smear check cut at its
  24-minute timeout, now `--part=leveque` in lab36 and `--part=zalesak` in lab33.
- **19ak-62i-2** (S, Claude, open) The slotted disc alone is about 17 to 20 minutes on main's slow runner,
  768² most of them; if the carry grows again this part meets the bound next, and the only cut left
  that keeps the three-grid shrink lines whole is a cheaper 768² (fewer steps), which changes what
  is measured. Both parts' minutes are estimates from the cloud run scaled to main's runner: set
  them from the first deploy.

## Notes
- **19ak-62** i (now 19ak-62i): the brief's "split or shorten without dropping a read" took the
  split, since each pattern's lines read only its own grids and mutant. Rows print as cases finish.
