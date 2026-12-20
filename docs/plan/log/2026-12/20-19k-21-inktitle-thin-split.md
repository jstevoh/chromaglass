# 19k-21: inktitle's thin gap in two parts, and stills for the stacked looks

Ships: 19k-21, 19ak-67e, 34b-1s

`npm run inktitle -- --thin` was cut at its 16-minute timeout on lab6 on 5 of the last 10 deploys
(the 4342591 deploy of 12-20 again, inside its fourth arm). It steps 21 s of plate across four arms
(control 1 s, lively 12 s, the dial's top 2 s, 0.01 6 s) and main's slow runner reads about a
minute of wall time per second of plate, so the whole cannot fit 16 minutes. 19k-21 said what to
do: split the thin arms into two checks so each has room, never raise the timeout. The lines read
disjoint arms, so `--thin --part=flow` runs control and lively (hold, padded, kept for lively) and
`--thin --part=still` runs the dial's top and 0.01 (lands, sweep, kept for both); no `--part` runs
all four as before; a bare `--part`, an unknown name or `--part` without `--thin` fails. No arm,
second or bar moved. Each arm prints when it is done.

Measured in a cloud session (software adapter, sharing the box with a lookstills run): still 3/3
in 6 min 31 s (top done at 2.3 min, 0.01 at 6.5); flow 3/3 in 9 min 59 s (control 1.0, lively
10.0). In checks.json the flow part keeps the old check's name and moves alone to a new part
lab45 (minutes 14, timeout 20, inside the job's 25); the new still entry stays in lab6 (minutes
8.5, timeout 13; lab6 13 in all, inside the 18 part room).

looksgrid (34b-1) was red since #1813: the two stacked looks shipped with no still. Their first
stills drew the front solver only (renderLook forced one layer), so Lava Lamp over Moiré Star came
out as Lava Lamp's still again, 13.9 apart under the check's 20. `scripts/lookstills-entry.ts` now
runs a stacked look's back look on a second solver as the app runs the back plate (layer 1, the
back look's own settings, seeds and hands) and the plate composites both (multiply, Two
Projectors); every other look runs as before.

## Found
- **19ak-67e** (S, Claude, shipped here) lab6 `inktitle --thin` at its 16-minute timeout: split
  into `--part=flow` (lab45) and `--part=still` (lab6).
- **34b-1s** (S, Claude, shipped here) stills for the stacked looks draw both plates.
- **19k-21b** (S, Claude, open) Both parts' minutes are estimates from a contended cloud run scaled
  to main's runner: set them from the first deploy.

## Notes
- **19k-21** shipped as the split it named. Each part's timeout is sized to its own arms (flow 20
  for 13 s of plate, still 13 for 8 s), as smear's parts were, not raised to fit the whole run.
