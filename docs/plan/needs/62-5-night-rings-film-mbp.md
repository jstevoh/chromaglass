# 62-5: a film of Night Rings on a real GPU
Need: mac
Mac: mbp
Item: 62-5
Run: Night Rings in the Mac app at the show's plate size, a minute of a song with a plain kick and snare (scripts/appfilm.mjs, look `night-rings`), beside a quiet twenty-four seconds from one touch and two minutes left alone
Waits: the Mac's queue, behind the week's Metal readings and the crash and memory runs; nothing holds the merge of the build
Added: 2027-01-02

`npm run nightrings` measures Night Rings on software WebGPU at 128², and the two-minute unattended lab reading measured mean luminance only (6.60% at 30 s, 5.76% at 60 s, 5.75% at 120 s, ~70–73% under 4%). That does not say how luminol-blue wave fronts on black read on a real GPU and a dark wall, or whether the look feels alive or cluttered over a song.

The questions for the owner's eyes:

- Does the fixed blue `(0.02, 0.20, 1.0)` with gain `1.1` read as chemiluminescent blue without washing out or clipping on a real display (and is `62-5e`, a spectral luminol curve, worth replacing it with)?
- One touch re-fires by itself by 24 s (`62-5b`): should the kick and snare places keep firing on their own during quiet bars, or rest until the next hit?
- Are the rings round and the dark behind them clean at show size? Both were faults in the gel's step, fixed and measured in the lab at 256² (`npm run nightrings`), never seen on a wall.
- With `automateRate: 0`, does `stepRest`'s reagent drop (at most every 75 s while Evolve is on and silent, `62-5c`) start unwanted rings between songs?
