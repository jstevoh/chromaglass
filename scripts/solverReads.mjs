/*
  Which settings the fluid solver reads, taken from its source text, for `npm run panel`'s per-plate lines.
  Beside panel.mjs because that file is past its size.

  `solver` is the FluidSimulation class, which runs to the end of its own file (src/sim/, PLAN 19ai-3).

  The plate's own dish counts too. The frame turns each plate's dish from that plate's settings,
  `patch.layer(l).rotationSpeed`, outside the solver's class: since PLAN 22j the solver has no use for the
  motor at all (it used to stir the current with it). One plate's motor is still that plate's, so a key the
  frame reads per plate counts as the solver's would.

  `readsBeside` is what the step reads in src/gpu/besidePlate.ts (`besideStep(settings, layer)`, handed that
  plate's own settings): the solver's file is past its size, so a new plate's setting is read there. It is
  kept apart because besideStep also reads values that belong to the whole picture or the bottom plate (the
  water glass, the soap film): it answers "is this offered setting read?", and must not make the check ask
  for those to be offered per plate.
*/
export function solverReads(sim, frame, beside) {
  const cls = sim.indexOf('class FluidSimulation {');
  const solver = cls < 0 ? '' : sim.slice(cls);
  const readsInSolver = new Set([
    ...[...solver.matchAll(/settings\.([A-Za-z0-9_]+)/g)].map(m => m[1]),
    ...[...frame.matchAll(/patch\.layer\(l\)\.([A-Za-z0-9_]+)/g)].map(m => m[1]),
  ]);
  const readsBeside = new Set([...beside.matchAll(/\bs\.([A-Za-z0-9_]+)/g)].map(m => m[1]));
  return { solver, readsInSolver, readsBeside };
}
