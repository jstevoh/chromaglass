# 53-20e: the plate's soap film hangs by its own soap, and a dial says how far it gives

Ships: 53-20e

The film on the plate could not stretch. Its tension was the pressure that keeps every patch its
size, so a film of even thickness had nothing to hang by and the mean weight was taken out of the
push by hand. A real film hangs because its soap is spread thinner at the top than at the foot:
thinner soap pulls harder, and the difference carries the weight. The model has had that since
53-20c; the plate had not.

The elastic step is now on the GPU (`src/gpu/wgsl/soapFilmElastic.ts`): one implicit solve a step
for the soap per area, the faces' speeds read off it, then today's carry of the liquid and today's
black spots. **Film Stretch** (`soapFilmElastic`, 0 to 100, default 0) is the film's softness.
0 is today's film to the bit: the same dispatches, and the new pipelines are only ever built
behind the show. Above 0 the elasticity is 0.4 N/m times ten to the minus dial over forty: ten
times stiffer than a real film just off 0, a real one (0.04 N/m) at 40, and 0.0013 N/m at 100,
past any soap. It is beside Film Lamp on the settings sheet, the desks, MIDI, the remote and the
phone's Sound sheet.

Three things the port had to do its own way, each measured against the model:

- The film stores how far the soap is from even, not the soap itself. The part that drives the
  flow is about 2e-7 of the whole, one or two steps of a 32-bit float.
- The solve is a fixed count of sweeps (20 to 280, from the slowest wave the grid holds) and starts
  from the last step's answer, because a shader cannot ask whether it has converged.
- The film's total soap is put back every 40 sweeps. The sweeps cannot find it themselves.

That last one was a fault in the model too. At the plate's longest step (0.25 s) a stiff film's
solve ran all 2,000 of its sweeps, left 2e-3 over, and the next step doubled it: the soap strayed
by 1.88e-1 where the film should sit within a few parts in a thousand. `soaptension` has a plate-sized film at that
step now: 9/10 with the fix taken out, 10/10 with it (4.66e-4).

Measured (cloud, software WebGPU for the two GPU checks):

- `npm run soapgpu`: 33/42 on the film as it was, 42/42 now. A real film against the model:
  first-step flow 97.7% off before, 0.09% now at 1/60 s; 48.4% before, 0.61% now at 0.25 s. A torn
  film 471.9% off before, 3.2% now.
- `npm run soapplate`: 40/40. On the plate the film's pull carries its weight within 4.34% (bar 5%) at 40
  and 3.94% at 70; its top is 0.9775 of its foot against the law's 0.9777, and 0.8807 against 0.8817
  at 70. Dial 0 and no dial at all differ by 0 nm; before the dial was wired, 40 and no dial did too.
- Two ways of breaking it, each read red: a film turned to 0 and back up keeps a stretch it no
  longer has (100.1%, now 6.2%), and a redipped frame keeps the old film's soap (16.2%, now 2.41%).
- `npm run phone`: the slider is hidden on a look with no film, works on Soap Film, and stays for a
  faint film (Soap Film at 0.2). It first asked for half a film or more, so a phone lost the dial
  on a faint film the plate still drew and the desk still offered.
- What `soapgpu` cannot tell by thickness: a stiff film's (0.4 N/m) is only 1.6% off the film that
  cannot stretch, because a film that stiff hardly stretches. Its flow tells them apart; the other
  three films' thickness lines now also fail if the unstretching film would pass them.

## Found
- **53-20g** (S, open): black film stands still in a film that can stretch. The elastic step of the
  model leaves its black cells where they are and closes the faces beside them, so with Film
  Stretch up the black spots do not rise and the top black band does not grow by gathering them
  (`blackMove` runs only in the film that cannot stretch). A real black spot is lighter than the film round
  it and floats up through it. First the model (`src/lib/soapFilmElastic.ts`), with a line in
  `soaptension`, then the GPU copy with one in `soapgpu`.
- **50e-7j** (S, open): `npm run halves` is red here on two "reach:" lines about `specOut`/`px0` and `dyeThrough` in the
  main display shader, which this piece does not touch. The check landed with #2324 and #2316, #2322
  and #2326 changed that shader after it. Read from
  the history, not rerun on main: find which merge it was, then teach the split those inputs.

## Notes
- **32j**: the plate's film has an elasticity of its own now (53-20e), default 0. A Mac reading and
  the owner's eyes on the dial are in `docs/plan/needs/`.
