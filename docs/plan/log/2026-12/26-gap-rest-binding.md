# 19ak-89: clearing a plate works again, and a check counts every dispatch's textures

Ships: 19ak-89

38w-19e (the held press's cover) gave the glass gap's kernel, `squeezeUpdate`, a fourth texture to read. Its callers in the step were given it. `layGapRest` in `src/gpu/fluid/core.ts`, which lays the gap back at rest when a plate is cleared and before a first lift, was not. WebGPU calls a bind group one texture short invalid and then drops the whole command buffer it sits in, every other pass included, with a console message and no throw. So since 11:30 PM Pacific on 12-25 every clear of the plate on Latest was refused: dye, motion, oil and gap all stayed as they were. Found by the lab's console while looking into a bubble fault, not by a check.

The fix is the missing texture, twice (the at-rest arguments use nothing of what it holds).

Why nothing caught it: the typecheck can't tie a string of WGSL to a list of textures, a pull request's checks have no GPU, and the lab checks that did clear a plate read the picture rather than the console. New: `npm run bindcount` (node only, in every pull request's logic shard) reads each `this.run(...)` out of the solver with TypeScript's own parser and holds its number of textures to the kernel's own bindings. It reads 194 of the 196 dispatches; before the fix it says 2 are short, `core.ts:1204` and `core.ts:1205`, after it 0.

## Found

- **19ak-89** (S, done): the gap laid at rest binds what its kernel reads; `npm run bindcount`.
- **19ak-90** (S, open): a lab check should fail on a GPU validation error in the console. The lab prints `[gpu error]` lines and carries on, so any harness built on it can pass on a plate that refused a command buffer. Make the lab's runner count them and each check's exit code carry them, with the harnesses that provoke one on purpose named.
- **19ak-91** (S, open): `bindcount` follows only `this.run`. The pressed, two-target, booked and slump dispatches (`runPressed`, `run2`, `runBooked`, `runSlump`, about 20 calls) and the plate's own bind groups are not counted yet.
