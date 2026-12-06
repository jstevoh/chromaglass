#!/usr/bin/env node
/**
 * The species poll in a render: does a render wait for it, and does a new
 * render start its own count (PLAN 19ak-35b)?
 *
 * Why this exists. `npm run render-app` renders one seed twice and holds the
 * two films to the same frames. On the owner's Air every merge up to #1234
 * passed it and every merge from #1234 on drew 240 of 240 frames apart. #1234
 * changed only who answers "is this a thin gap?" before a new solver's first
 * step: the look's own pours now lay their liquids as a thin gap's are laid,
 * so a render's new solver has a species field from its first frame, and the
 * species poll (src/sim/speciesPoll.ts) reads it back once a second. That read
 * was the one GPU read a render did not wait for (gpu/kit.ts waits for the
 * rings' readbacks after each frame and nothing else), so its answer, the
 * poured share Evolve doses against and the species the bubbles take their
 * surface tension from, landed on whichever step the GPU finished it by. And
 * its count to the next read, and a read the live show left in flight, were
 * carried into the render from whatever came before it.
 *
 * What this measures, in node, with a solver whose reads land when it says:
 *   1. with tracking on (a render), `readbacksLanded` does not settle until
 *      the poll's answer has been handed over: the share is on the liquid and
 *      the snapshot in `latest` when the wait ends, however late the GPU is;
 *   2. live (tracking off), nothing waits: the show never pays for the poll;
 *   3. a clear in the middle of a read lets the next poll start at once, on
 *      the same step every time, and the stale read's answer is thrown away
 *      when it lands, and does not end the new read's turn early;
 *   4. the liquid's clear forgets the GPU's last share.
 * Each is checked against a control: the untracked chain (as the poll was)
 * settles the wait with nothing handed over, so (1) can tell the two apart.
 */
// The poll's module pulls in the solver's, which names WebGPU's flag tables as
// it loads; node has none, and nothing here touches a GPU, so any number does.
for (const name of ['GPUTextureUsage', 'GPUBufferUsage', 'GPUMapMode', 'GPUShaderStage', 'GPUColorWrite']) {
  globalThis[name] ??= new Proxy({}, { get: () => 0 });
}
const { SpeciesPoller } = await import('../src/sim/speciesPoll.ts');
const { trackReadbacks, readbacksLanded } = await import('../src/gpu/kit.ts');
const { LiquidPhase } = await import('../src/lib/liquidPhase.ts');

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};
const tick = (ms) => new Promise((r) => setTimeout(r, ms));

/** A solver whose species reads land when `land()` is called, in order. */
function fakeSolver(share = 0.25) {
  const pending = [];
  let asked = 0;
  const read = () => { asked++; return new Promise((res) => pending.push(res)); };
  return {
    get asked() { return asked; },
    land() { for (const r of pending.splice(0)) r(); },
    // Both of the poll's calls share one GPU read, as RimRead's `reading` does.
    speciesShare() { const p = this._p ??= read().then(() => { this._p = null; return share; }); return p; },
    speciesSnapshot() { return this.speciesShare().then(() => ({ L: 1, data: new Float32Array(4), poured: { sigma: 0.07, rho: 1000 } })); },
  };
}
const liquidOf = () => new LiquidPhase(4);

// 1. A render waits for the whole chain.
{
  const poll = new SpeciesPoller(), g = fakeSolver(), liquid = liquidOf();
  trackReadbacks(true);
  for (let s = 0; s < 60; s++) poll.poll(true, g, liquid);
  check('the poll asks on its sixtieth step', g.asked === 1, `${g.asked} reads asked`);
  let settled = false;
  const wait = readbacksLanded().then(() => { settled = true; });
  await tick(20);
  check('a render does not settle while the read is out', !settled);
  setTimeout(() => g.land(), 30);
  await wait;
  check('when it settles the share is on the liquid', liquid.gpuShare === 0.25, `gpuShare ${liquid.gpuShare}`);
  check('and the snapshot is the latest', !!poll.latest && poll.latest.poured.rho === 1000);
  trackReadbacks(false);

  // Control: the chain as it was, untracked, lets the same wait settle with nothing handed over.
  const g2 = fakeSolver(), liquid2 = liquidOf(), poll2 = new SpeciesPoller();
  trackReadbacks(true);
  const bare = Promise.all([g2.speciesShare(), g2.speciesSnapshot()]).then(([share]) => { liquid2.gpuShare = share; });
  await readbacksLanded();
  check('control: an untracked read leaves the wait settled with no share', liquid2.gpuShare === null && !poll2.latest);
  g2.land(); await bare;
  trackReadbacks(false);
}

// 2. Live: nothing waits.
{
  const poll = new SpeciesPoller(), g = fakeSolver(), liquid = liquidOf();
  for (let s = 0; s < 60; s++) poll.poll(true, g, liquid);
  let settled = false;
  await Promise.race([readbacksLanded().then(() => { settled = true; }), tick(50)]);
  check('live, the show does not wait for the read', settled && liquid.gpuShare === null);
  g.land(); await tick(5);
  check('live, the read still lands', liquid.gpuShare === 0.25);
}

// 3. A clear mid-read: the next poll starts on its own count, and the stale answer is dropped.
{
  const steps = () => {
    const poll = new SpeciesPoller(), liquid = liquidOf();
    const live = fakeSolver(0.9);
    for (let s = 0; s < 60; s++) poll.poll(true, live, liquid);   // the live show's read, left in flight
    poll.clear();
    const fresh = fakeSolver(0.25);
    let at = -1;
    for (let s = 1; s <= 60 && at < 0; s++) { poll.poll(true, fresh, liquid); if (fresh.asked) at = s; }
    return { poll, liquid, live, fresh, at };
  };
  const a = steps(), b = steps();
  check('after a clear the first read is asked on step 60, every time', a.at === 60 && b.at === 60, `steps ${a.at}, ${b.at}`);
  a.live.land(); await tick(5);
  check('the stale read is thrown away when it lands', a.liquid.gpuShare === null && a.poll.latest === null, `gpuShare ${a.liquid.gpuShare}`);
  // The stale read's end must not free the turn of the read in flight: a 61st..120th step asks nothing new.
  for (let s = 0; s < 60; s++) a.poll.poll(true, a.fresh, a.liquid);
  check('and its end does not start a second read over the one in flight', a.fresh.asked === 1, `${a.fresh.asked} reads`);
  a.fresh.land(); await tick(5);
  check('the fresh read lands', a.liquid.gpuShare === 0.25);
  b.live.land(); b.fresh.land();
}

// 4. The liquid's clear forgets the GPU's share.
{
  const liquid = liquidOf();
  liquid.gpuShare = 0.4;
  liquid.clear();
  check('the liquid\'s clear forgets the GPU\'s last share', liquid.gpuShare === null);
}

console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
