# The step's stages stop making functions

Ships: 46v-2

`step` in `src/gpu/fluid.ts` made fifty function objects every step: forty-three
`stage('…', (pass) => …)` arrows, the `stage` helper itself, two `built`, the phase's `adv`, the
grain's `crossed`, a `some` and a `forEach`, each over a heap context for the locals it closed over.
It now makes none. `stage(label)` is a method on the core that hands back the pass to dispatch into:
the step's one shared pass in a show, and, timed stage by stage (`stageTimings`), a pass of the
stage's own, begun as the one before it is ended, with `step` ending the last. A stage is an `if`
around its body, so a stage with nothing to do still opens no pass.

No pure move was needed first: `fluid.ts` came out smaller, 98,838 to 98,191 bytes. The helper and
its two fields went to `src/gpu/fluid/core.ts` beside `stageTimings` (67,055 to 69,060 bytes).

Measured with `npm run encode -- --owed=h2c2` (software WebGPU), main against this:

- at 512², thirty steps: 24.9 to 24.3 KB allocated a step, the solver's `step` itself 2.0 to 1.7 KB;
- at 128², six hundred steps: 12.3 to 11.1 KB a step, the solver's `step` itself 2.1 to 1.6 KB.

That is 0.5 KB a step out of `step` and about 1.2 KB out of the whole step, less than the 2.4 to
3.1 KB the item expected: most of what the sampler files under `step` was never the arrows, and
0.5 KB of it is not the solver's at all but the lab's own `step`, which spreads its settings every
step and reads under the same name (the check now finds the solver's by where it starts in the
bundle).

`npm run encode` holds it with nine new lines (32 in all): the source of `step` makes no function
and names at least forty stages, and `stage` in the core makes none either (control: one arrow
put back is counted, and one `bind`); the solver's `step` allocates under 2.5 KB a step and more
than nothing (control: 430 arrows a step made on purpose in a function read 20 KB under it);
timed stage by stage, the thin gap and the open plate make the dispatches the show's one pass
makes (172 and 165 a step), exactly one pass for each stage asked (thirteen a step, the stages
those two plates reach), one open at a time, every one ended and not one of them empty (controls:
the first stage asked twice reads one empty pass each time, and a pass left open is the
validation error the line listens for). The timed mode had no check before.
`node scripts/samelook.mjs` reads the six looks the same as main, to the pixel (0.00 % of pixels
past 2 of 255 at 5, 20 and 60 steps).

## Found
- **46v-3** (S, open): what the solver's `step` still allocates itself, 1.6 KB a step.
  No function is left in it, so it is the array literals and argument lists its dispatches are
  written with. `ENCODE_LINES=1 npm run encode` names the function and line; a longer run
  (`ENCODE_GRID=128 ENCODE_STEPS=600`) is the reading to trust, since thirty steps are about a hundred
  samples and good to 0.2 KB.
- **46v-4** (S, open): `stepParticles` in `src/gpu/fluid/passes.ts` still makes one arrow a call
  when `stageTimings` is on (`(label) => this.profiler.pass(label)`). Timed runs only, so it costs
  a show nothing; left alone here.

## Notes
- **53-12d-6** no longer waits on this: `fluid.ts` is free again, with 4,209 bytes under its ceiling.
