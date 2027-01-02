# 62-6: Black Mirror has lines to measure it by, red until it is built

Ships: none

62-6 said "ferrofluid spikes in the dark with small moving glints, no other light", and nothing said how small, how dark, how slow or what a drum does. `npm run blackmirror` (`scripts/blackmirror.mjs`, about 75 seconds) writes those lines, and the build is handed to the second tool by that check being red on main (`docs/handoff.md`). The owner found the first two night looks very fast, so slowness is measured here from the start.

The physics it asks for is a black mirror and a few small lamps far off. Ferrofluid sends back a few percent of what falls on it, so a level pool sends every lamp past the eye and is black; a magnet brought up under the glass stands the surface in spikes (Rosensweig), and each spike has one small patch of slope a lamp that turns it into the eye. So the lit slopes are a few small patches, the same on every spike. A shaded relief of the same spikes lights half of all the slopes there are, and the check tells the two apart by that.

What it holds today (never owed, the controls): the spikes the plate draws are the ones laid (4.99 of a level pool's depth at the highest), today's lamp lights them (0.72% of white), and the Magnet tool's magnet is past the onset by this check's sum and by the solver's. The spikes are laid and not grown, because a software GPU takes about seven seconds a step with a magnet under the plate; `npm run spikes` holds how they grow.

What is owed, three words the build takes out of `--owed` in `scripts/checks.json`:

- `look`: a Night look `black-mirror` named Black Mirror with `glintLamp` 1 and ferrofluid, no other own lamp and no bubbles, nothing pressing the glass, no cord on the light, the ferrofluid or the plate's one magnet; `nightOn` leaves it as made.
- `plate`: the dial at 0 is the plate to the byte without a line of it (one plate and two); at 1 a level pool, water, dye and oil are exactly black; under 2% of the light is on slopes under 3 degrees; over 80% of it is in six patches of slope 0.1 about, where the same light turned evenly to every side has under 60%; over 90% of the picture is black and it is under 2% of white; a thirtieth of a second moves under 2% of the light, and twenty seconds puts over 10% of it somewhere else.
- `hit`: played through the app's own music and magnet steps: with no music a few spikes at one place, walking under 0.06 of the plate a second; a kick and a snare each stand spikes at a place of their own within 0.3 s, a quarter of the plate apart; each is up for one to six seconds and takes at least 0.7 s of that to sink; under a loud song no place in the dish stands or falls more than once in two seconds, under 30% of the dish stands, four magnets at most.

Proof the lines can be met: a trial build, not in this PR, turned all 17 green. Planted faults on it, each red: `--fault=flat` (no spikes laid: 10/17, red on main too), `lit` (13/17), `flood` (15/17), `still` (16/17), `fast` (29.85% of the light moved in a thirtieth), `short` (5/8 of the Node part), `press` (7/8). A shaded relief in place of the lamps read 27.6% in the six patches. On main: `npm run blackmirror -- --owed=look,plate,hit` gives `4/4 ok, 13 owed`, exit 0.

The check also caught the trial itself: with the dial at 1 the plate's own gloss still came through the separate specular pass, and the patches read 62.1% until it was put out (95.5% after).

The review of the check built four wrong looks that its first draft passed, and each is red now: a grey ring on every side of every spike, with no lamp (17/17 before; the even-turned light and "somewhere else" lines), a third magnet fluttering on the hats (111 times in fourteen seconds, where only the drums' two places had been counted), a look whose drums never reach the app's magnet step (the harness handed it every ref; it now hands it what `src/engine/mount.ts` names), and a look with UV Lamp at 0.5 as well. It also found a fair build that would have been red, drums as strong as the Magnet tool's own, and the drum's own place is now read without the ground between two magnets.

## Found

- **62-6b** (S, open): a kick on every beat at 120 to the minute comes back before its spikes have sunk, so in the trial the kick's place stood all song (its field between 17.7 and 25.4 onsets) and only breathed. Slow was asked for; whether the kick should be seen more than that is the owner's to judge from the film.
- **62-6c** (S, open): `scripts/nightlamp.mjs` pins the looks lit by their own light by name. The build adds Black Mirror and must move that pin in the same PR (62-5d is the same for Night Rings).

## Notes

- **62-6**: its check is on main and red as owed (`npm run blackmirror -- --owed=look,plate,hit`); the build is the second tool's. The setting's name (`glintLamp`), the look's id (`black-mirror`) and its name are fixed by the check. The brief for the build is in the feed.
