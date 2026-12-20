# 52-4b: pass marks for the back plate's per-band lights and the held press's dome film

Ships: none

Two photoreal items had no pass mark a builder could run in the cloud, so the plan feed
skipped them. Each now has one, run by the deploy's `plate` shard with its line owed until the
item is built.

`npm run backband` (new, scripts/backband.mjs) is surface.mjs (f)'s tilted top on the black
ground: the back disc is seen by its edge, ring and wall light as well as its dye. On the lamp's
white ground the fringe reads 1.00 of Cauchy's (0.258 px at 512 px); on black it reads 0.65
(0.168 px), because those lights are read at the green ray. Controls: the white ground within
20%, a level top reads 0.000 px, and the green image moves by its own ray (14.61 px against
14.71). checks.json runs it with `--owed=fringe`.

`npm run heldpress` gains its rim line: on every plate, the cells of a held press's squeeze film
still closing at 240 held steps must close at under 0.6 of that rate at 360 (Stefan's law: the
closing rate falls as t^-3/2, to 0.54 of itself), or have stopped on the floor. Control: the Thin
Gap's 0.6 dome under the same press, 120 cells at -1.683 a second then the same cells at -0.857,
0.51 of it. checks.json runs it with `--owed=rim`.

## Found
(none)

## Notes
- **52-4b**: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black
  ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes
  layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray
  (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes
  `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on
  SwiftShader in about a minute.
- **38w-19e**: pass mark `npm run heldpress`, its rim line. Measured while writing it: the fault
  is not the dome's. The same two rim cells close at -0.098 a second at 240 held steps and -0.093
  at 360 (0.95 of it) on the 0.2 dome, the 0.6 dome and the flat plate at a pressure of 0.4, though
  their gaps differ (thinnest 0.018 to 0.023). A draining film's rate follows its own thickness;
  one rate on three plates is a rate the press writes at its rim. The builder finds that write
  (gap.ts and the press's squeeze path), makes the rim drain as a squeeze film does, and takes
  `rim` out of `--owed` in scripts/checks.json; every other heldpress line stays as it is.
