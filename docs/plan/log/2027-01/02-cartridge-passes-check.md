# 34a-30, 34a-32b, 34a-32d: a check for passes that remember the last frame, and for what a cartridge is handed

Ships: 34a-32b, 34a-32d

Checks and docs only. Nothing in `src/` changes, so no look draws or starts differently.

**What it holds today** (`npm run cartridgepasses`, 3 s on software WebGPU, 23 lines). `npm run cartridgenames` holds that a number a cartridge reads is declared and placed, and not that it carries what it says. Here the app's own pass is handed a different number in every field and a lens reads each back, its 32 bits written out as the four bytes of a pixel: the 32 values of `U`, 64 dials, 38 answers from the helpers, the solver's fields and the noise, the plate pixel for pixel the right way up, `uv` from the top left, `prevFrame` one frame behind. The cartridge file kept from 2027-01-02 opens by the app's own reader with its knob and slider as `param(0)` and `param(1)`. A cartridge with no passes is compiled from the same text, behind one group of fourteen places, with five textures (six with `prevFrame`) and one timed render pass, and asks the device for nothing while it runs. A cartridge that is on stays on while the next one compiles, and when the next one has a mistake in it.

**What it waits for** (eleven owed lines, 34a-30, Antigravity's to build): `order`, `float`, `clear`, `reads`, `swap`, `plan`, `cost`, `file`, `studio`, `wired`, `level`, each explained at the top of `scripts/cartridgepasses.mjs`. An owed line that misses in any other way than it does with nothing built fails, and so does one that passes.

**How it was proved.** A trial build of the whole feature was made outside the branch and thrown away: 34 of 34 lines pass on it, and `npm run cartridge` (96), `cartridgenames` (15) and `tunnelsteady` (6) stay green. Thirty-three faults planted in it one at a time each turn a line red, and two right builds written another way (the two keys of an entry in the other order, `cs.passes ?? []` in the frame) pass. Fifteen of the faults came from a review of the first version, which passed on all of them: among those, `U.res` giving a small pass its own size, `prevFrame` empty inside a pass, a counter kept when the picture changed by one pixel, the lens going dark at each switch, a shader that fails to compile taking the playing one's passes with it, a late compile putting its passes into the cartridge after it, and a noise texture never filled.

## Found

- **34a-30**: the design, as the check now holds it. In the file, `"passes": [{ "name": "trail", "size": "full" | "half" | "quarter" }]` (no size is full), up to four. In the shader, `fn trail(uv: vec2f) -> vec4f`, read anywhere as `cg_trail`. `U.res` stays the picture's size in every pass; a pass's own is `textureDimensions(cg_trail)`. Two textures a pass, `rgba16float`, all of them within 256 MiB or every pass goes a size smaller together (two full passes fit a 4K wall at full size, four go to half).
- **34a-30**, a trap the trial fell in: every pass is timed under a name of its own (`cartridge 0`, `cartridge 1`, made once and not each frame). `GpuProfiler` keeps its milliseconds by name and averages a name it meets twice in a frame, so passes of 8, 1, 1 and 1 ms under one name read as 2.48 ms and not 11, and the quality governor would never step down for them.
- **34a-30b** (idea): the Cartridge Studio plays a cartridge's passes too. 34a-30 only makes it keep them when it saves.
- **34a-30c** (S, open, after the 01-19 show): `prevFrame` is not emptied when one cartridge replaces another, so a cartridge that builds on its last picture starts from the other one's (measured: a counter started on top of a ramp stood at 6 and 15 after five frames, where 5 and 10 were drawn). Passes start from nothing. Emptying `prevFrame` too changes the first second of every lens look that uses it, so it waits and is judged by eye.

## Notes

- **34a-32b**: the pass is covered. What the app puts into those fields each frame (`src/engine/frame/draw.ts`) is not read; three are known to be wrong there (34a-32c).
- **34a-32d**: done except the sentence for a file made for a newer app, which is the owed line `level` and is built with 34a-30.
