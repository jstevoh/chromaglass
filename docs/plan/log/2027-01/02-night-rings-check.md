# 62-5: Night Rings has lines to measure it by, red until it is built

Ships: none

62-5 said "the chemical clock as thin blue waves on black; a hit starts a new ring at one place", which nobody could build to: how thin, how blue, how black, and what a hit may do to the picture were not written anywhere. `npm run nightrings` (`scripts/nightrings.mjs`) writes them, and the build is handed to the second tool by that check being red on main (`docs/handoff.md`).

The physics it asks for is chemiluminescence. With luminol in the gel and the lamp out, a Belousov-Zhabotinsky dish gives light only where luminol is being oxidised, and that is where the activator (bromous acid) is: in the wave front, a few cells wide. Today's picture is drawn from the catalyst, which is a broad band behind the front, under a lamp. So the check reads the activator out of the gel and asks the light to sit on it.

What it holds today (never owed, the controls): a touch in the gel is a ring 0.150 to 0.154 of the plate out twelve seconds on, its crest 0.76 and 5 cells wide at half, nothing ahead of it; and under the lamp that dish is 50.9% of white.

What is owed, three words the build takes out of `--owed` in `scripts/checks.json`:

- `look`: a Night look `night-rings` named Night Rings with `clockGlow` 1, the clock running, no squeeze on the beat and no kick bloom; exactly one live kick cord and one live snare cord to `areaPour`, on activator places a quarter of the plate apart and in the frame; `nightOn` leaves a dish lit by its own light alone and half way takes half.
- `plate`: the dial at 0 is the plate to the byte without a line of it (one plate and two); a dish at rest is exactly black with dye and oil in it; the light's crest within 2 gel cells of the activator's and no wider than its band; blue (red at most a quarter of blue, green at most 0.7); exactly black ahead of the wave and at most a fifth of the crest half way in; three places left to run are 3 to 10% of white with 60% of the picture under 4%; a thirtieth of a second moves the picture by under 0.4% of white and a new touch by under 2%.
- `hit`: every cord the look has, under a loud song with a kick and a snare landing together, lights the two places and next to nothing else, moves the picture by under 2% of white, and twelve seconds on each is a ring with a dark middle.

Proof the lines can be met, and for a fair reason: a trial build (a `clockGlow` uniform, light in proportion to the activator with the lamp out, a trial look with two places) turned all 15 lines green in 2 min 39 s; the trial is not in this PR. Four planted faults each turn it red: `--fault=still` (the gel never stepped: red today on the control, 0.002 of the plate out), `--fault=lit` (the lamp left on: 9 lines), `--fault=flood` (a touch a third of the plate wide: 23.09% of white), `--fault=press` (Chemical Clock's squeeze on the beat: the look line). On main: `npm run nightrings -- --owed=look,plate,hit` → `2/2 ok, 11 owed`, exit 0; with nothing owed, 11 FAIL.

The review of the check built two wrong looks that passed its first draft, and both are red now: a kick cord that can never open (the harness applies no masters, so the kick's bloom, which Kick Bloom at 0 silences in the app, dropped at the kick's place instead: 15/15 before, now "0 drops at the kick's place"), and a hats cord to a third place (the song played had no hats: 15/15 before, now "1 anywhere else"). A look with a dial nothing draws stayed owed for good; it is now 11 FAIL under `--owed`. The light's place is read at the middle of its run at half height, so a crest with a shoulder on it is not read at its edge; the two cells it must be within are what tells the activator from the catalyst sharpened, and are never raised. The control that cuts the dial out stops on an `else`, lets a comment name the dial, and a scan of `src/gpu/wgsl` fails a read of the dial outside a function named for it.

## Found

- **62-5b** (S, open): the place the clock is touched at fires again by itself. One touch is a second ring by 24 s, so a song with few kicks still fills the dish; whether Night Rings wants that or a place that rests until the next hit is the owner's to judge from a film.
- **62-5c** (S, open): two of the app's own hands add activator with no drum: the automation's dose at a place (`doseArea`, `src/gpu/frame/stepEvolve.ts`) and the reagent drop at rest (`src/gpu/frame/stepRest.ts`). `npm run nightrings` plays neither, so whether Night Rings, left alone, fills with rings nobody played is not measured yet; the build says what it found, and a line for it is owed if it does. (The music's own `stream` and `swell` cords do not: a following cord lays nothing at a reagent place, `src/lib/areaCords.ts`, and in the trial the only drops were the kick's and the snare's.)
- **62-5d** (S, open): `scripts/nightlamp.mjs` pins the looks lit by their own light as exactly `edge-light,embers,glow-ink`. The Night Rings build adds a fourth and must move that pin in the same PR.

## Notes

- **62-5**: its check is on main and red as owed (`npm run nightrings -- --owed=look,plate,hit`); the build is the second tool's. The setting's name (`clockGlow`), the look's id (`night-rings`) and its name are fixed by the check. The brief for the build is in the feed.
