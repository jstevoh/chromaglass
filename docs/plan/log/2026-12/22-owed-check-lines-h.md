# The rest of the owed check lines (wgsl pipelines, renders wait, heat, sound words, knocked cable, fingers)

Ships: 19ai-8, 19aa-14b, 38f-3b, 14ae-4, 14g, 14v-12b, 9p

Seven items waited on a check line nobody had written. One PR writes them; each prints ` ok ` or
` FAIL` with its bar, and a control beside it wherever a line could pass on nothing. The one
that measured red on main (9p's far labyrinth) lands as an owed line, with what it measured.

- **19ai-8** `npm run wgsl` now builds a pipeline for every compute entry and for every
  vertex x fragment pair, `layout: 'auto'`, so a shader the parser accepts but the driver refuses
  is red (292 compute and 84 render built, 368 shaders). The entry scan counts balanced parens
  (the first regex read 3 of about 376); a guard says "read N entry points of M declared". Two
  red controls (a reserved word, an over-limit workgroup) print `control ok:`.
- **19aa-14b** `node scripts/renders.mjs` (both checks.json entries): `open()` waited for 15
  frames a second of the plate, which the check's own held windows (45 frames in 10 s = 4.5 a
  second) never reach; the floor is now 5 a second (`PLATE_UP_PER_S`), with a fake plate and
  five controls for the wait itself. 47/47.
- **38f-3b** `npm run bodydecay` reads the squeeze and air bindings it had left out (8/8);
  `scripts/heat.mjs` gains line 10b (the lamp warms a cell at I a / C of its own gap whatever
  the glass pressed it to, the cover's height or an air pocket; the cover is moved to 85 ml and to
  30 ml and its gap is read back at 2.69 mm and 0.95 mm, the law's own, so the cover really moved) and an extension of line 8
  (half the dark dye takes its own Beer-Lambert share, law 0.622, measured 0.623, 10% bar).
  18/18.
- **14ae-4** `npm run soundwords` (new, browser2): 27/27 on the words the Sound sheet and the
  phone use for each state.
- **14g** `npm run knocked` (new, browser2): a source knocked out of the desk, the phone or the
  projector comes back by its id once, a source the performer picked is not taken up again, a
  second screen that goes does not move the show; AudioContext closes counted by bundling
  `songMap.ts`, with a control that strips the close (0 counted). 26/26. Headless Chromium cannot
  unplug a cable: the harness raises the three events an unplug raises.
- **14v-12b** `scripts/intro.mjs` stays on a plain launch: one run plain 16/16 with no "device
  lost" line, one run with `{ present: true }` 15/16 (the plate's first step moves from 16 s to
  39 s and line 4 goes red), so the comment above the launch says why and when to try present.
- **9p** `npm run fingers`: a magnet half way up the spike ramp (found in the page from
  SPIKE_ONSET, SPIKE_FULL and fieldOnAxis) keeps 8 short fingers on the first circle and none
  beyond, bar 3 and none (mass kept); and the far labyrinth, `--owed=far`, below.

## Found

- **9p**: with the hand's magnet held, a maze look's labyrinth 0.34 or more from the hand is
  0.0191 wide against 0.0324 with no magnet (0.59, more edge: 0.0528 against 0.0374 a cell),
  one reading each on main under SwiftShader. The suspect is `phaseMu`
  (`src/gpu/wgsl/fluid/labyrinth.ts`), where `close = spikesClose(A.a)` is one value for the
  plate and takes the separating `repel` out of the chemical potential everywhere. Not isolated:
  no run kept `close` on and took the magnet's far field away. The fix (src, not this PR): keep
  the uniform coil's share `A.b.z` in `.g`, or gate by `sat` (`close * sat`), not by local
  `|Bz|` (near zero at r 0.18 to 0.25, inside the finger zone). When it is built, take `far` out
  of `--owed` in scripts/checks.json (the line then says it is no longer owed).
- **14g**: no check can pull a real USB cable in a cloud session; the owner's Mac run of an
  actual unplug is still the proof of the three events.
- **9p**: the fingers harness: one case is about 50 minutes under SwiftShader with two lab runs side by side
  (the far line is two lab runs of 76 minutes together): the check is a plate-shard
  read on main, not a PR check.

## Notes

- **19ai-8**: closed by the pipeline line; a shader a driver refuses now fails `npm run wgsl`.
- **38f-3b**: closed by heat 10b and the line 8 extension, and the bodydecay reads.
- **14v-12b**: closed as "plain launch is right"; if a Linux sweep ever prints "device lost",
  try present there.
- **9p**: the check half is written (ramp line plus the owed far line); the far fix is the open
  part, above, and its needs file is gone because it is buildable work, not a wait.
