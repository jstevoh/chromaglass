#!/usr/bin/env node
/**
 * Texture views are made again before WebKit's lists on them grow (`src/gpu/viewRenew.ts`).
 *
 *   npm run viewrenew               (the bookkeeping: any machine, a second)
 *   npm run viewrenew -- --lab      (the liquid: the lab on any adapter, PW_WEBGPU=1 off a Mac)
 *   npm run viewrenew -- --plate    (the same with the plate drawn too: a Mac's GPU)
 *
 * Two four-minute films ended with the GPU process out of address room: WebKit writes the number of
 * every command encoder on every texture view it used and never takes it off. The Mac reading is
 * `npm run gpugrow`. This is the part any machine can run: a stand-in GPU that keeps its books the way
 * WebKit's source does (a view's list is emptied only by losing the view; a buffer's is not modelled,
 * since that one is taken off when the work is done), driven through the real module for as many
 * pictures as the films had.
 *
 * What has to hold: no view's list passes the limit, however long it is drawn with; every pass is
 * bound to the very textures, buffers and offsets the caller named, at every picture; a caller's
 * description comes back as it was given. The control is the same run with renewing off, which has to
 * grow by one number a picture, or the stand-in would pass a module that did nothing.
 *
 * `--lab` asks a real WebGPU the other half: the solver run in two pages, one left alone and one that
 * makes its groups and views again after one or two uses, so every one of them is replaced several
 * times over. The dye and the velocity have to be the same to the bit after every step, and the
 * device has to refuse nothing. One page's steps differ from each other, so two pages that agree are
 * agreeing about a moving liquid. `--plate` draws the app's whole chain of passes over it as well and
 * holds the pictures to the same; SwiftShader dies on that chain (as `npm run framegroups` does
 * there, PLAN.md 38q-2j), so it is a Mac's.
 */
import { build } from 'esbuild';

const PICTURES = 14_400; // four minutes at 60 a second, the films that died
const out = await build({ entryPoints: ['src/gpu/viewRenew.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const code = `data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`;

// Written here and not read from the module, or a limit raised by mistake would raise the bar with it.
const LIST_MOST = 512;

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); };

const done = () => { console.log(failed ? `viewrenew: ${failed} failed` : 'viewrenew: ok'); process.exit(failed ? 1 : 0); };

const plate = process.argv.includes('--plate');
if (plate || process.argv.includes('--lab')) {
  const { openLab } = await import('./lab.mjs');
  const FRAMES = 12, SIZE = 160;
  const run = async (renew) => {
    const { page, close } = await openLab({ entry: 'scripts/lab-chain.ts' });
    try {
      return await page.evaluate(async ({ renew, plate, frames, size }) => {
        if (renew) lab.renewViews(1, 2);
        await lab.create(128);
        const device = lab.solver().device, refused = [];
        device.addEventListener('uncapturederror', (e) => refused.push(e.error.message));
        lab.dye(0.35, 0.4, 0.15, [1.4, 0.5, 0.2], 3);
        lab.dye(0.65, 0.6, 0.15, [0.2, 0.6, 1.5], 3);
        lab.vel(0.5, 0.5, 0.3, [30, -20, 0, 0]);
        lab.flush();
        const hash = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
        const id = plate ? await lab.chainOpen() : -1, rows = [];
        for (let k = 0; k < frames; k++) {
          const before = lab.viewTally().renewed;
          await lab.step(1, { particles: 0.6 });
          const stepped = lab.viewTally().renewed;
          const row = { dye: await hash(new Float32Array(await lab.field('dye'))), vel: await hash(new Float32Array(await lab.field('vel'))), stepped: stepped - before };
          if (plate) {
            const { error, lit } = await lab.chainDraw(id, size, 'cached');
            Object.assign(row, { picture: await hash(lab.chainPixels(id)), lit, drawn: lab.viewTally().renewed - stepped });
            if (error) refused.push(error);
          }
          rows.push(row);
        }
        await device.queue.onSubmittedWorkDone();
        return { rows, refused, tally: lab.viewTally() };
      }, { renew, plate, frames: FRAMES, size: SIZE });
    } finally { await close(); }
  };
  const left = await run(false), again = await run(true);
  const least = (f) => Math.min(...again.rows.slice(2).map(f));
  console.log(`  ${FRAMES} steps${plate ? ` and pictures at ${SIZE} px` : ''}: ${again.tally.groups} groups made by the page, ${again.tally.renewed} renewals, ${again.tally.most} uses at most`);
  check('control: the page left alone renews nothing', !left.tally.on && left.tally.renewed === 0, `${left.tally.renewed} renewals`);
  check('every step renews', least((r) => r.stepped) > 0, `${least((r) => r.stepped)} at the least once warm`);
  if (plate) {
    check('every drawing renews', least((r) => r.drawn) > 0, `${least((r) => r.drawn)} at the least once warm`);
    check('the picture is lit', left.rows.every((r) => r.lit > 0.05), `${Math.min(...left.rows.map((r) => r.lit)).toFixed(2)} at the least`);
  }
  for (const what of ['dye', 'vel', ...(plate ? ['picture'] : [])]) {
    const kinds = new Set(left.rows.map((r) => r[what])).size, off = left.rows.filter((r, k) => r[what] !== again.rows[k][what]).length;
    check(`the ${what === 'vel' ? 'velocity' : what} is the same to the bit with its views made again`, !off && kinds === FRAMES, `${off} of ${FRAMES} differ; ${kinds} different ones in a page`);
  }
  const refused = [...left.refused, ...again.refused];
  check('the device refuses nothing', !refused.length, refused[0]?.slice(0, 160) ?? 'no validation error');
  done();
}

let copy = 0;
/** A run of its own: fresh GPU classes, and a fresh copy of the module over them. */
async function run(renew) {
  let encoders = 0, longest = 0;
  const seen = (view, encoder) => { view.list.add(encoder.id); longest = Math.max(longest, view.list.size); };
  class View { constructor(texture, desc) { this.texture = texture; this.desc = desc; this.list = new Set(); } }
  globalThis.GPUTexture = class { constructor(name) { this.name = name; } createView(desc) { return new View(this, desc); } };
  globalThis.GPUDevice = class { createBindGroup(desc) { return { desc }; } };
  class Pass {
    constructor(encoder) { this.encoder = encoder; this.bound = []; }
    setBindGroup(index, group, ...offsets) {
      this.bound.push({ index, group, offsets });
      for (const e of group?.desc.entries ?? []) if (e.resource instanceof View) seen(e.resource, this.encoder);
    }
  }
  globalThis.GPUComputePassEncoder = class extends Pass { setBindGroup(...a) { return super.setBindGroup(...a); } };
  globalThis.GPURenderPassEncoder = class extends Pass { setBindGroup(...a) { return super.setBindGroup(...a); } };
  globalThis.GPUCommandEncoder = class {
    constructor() { this.id = ++encoders; }
    beginRenderPass(desc) { this.drew = desc.colorAttachments.map((a) => a && { ...a }); for (const a of this.drew) if (a) seen(a.view, this); return new GPURenderPassEncoder(this); }
  };
  const m = await import(`${code}#${++copy}`);
  m.renewViews(renew);

  const device = new GPUDevice(), buffer = { buffer: 'args' }, layout = { layout: 'one' };
  const a = new GPUTexture('a'), b = new GPUTexture('b'), target = new GPUTexture('target');
  const whole = { dimension: '2d-array' };
  // The lens's passes draw into one mip or layer at a time, so a target keeps its description too.
  const mip = { baseMipLevel: 1, mipLevelCount: 1 }, side = new GPUTexture('side');
  const va = a.createView(), vb = b.createView(whole), vt = target.createView(mip), vs = side.createView(mip);
  // Two groups share a view, as the group cache's do, and the pair is turned round every picture.
  const one = device.createBindGroup({ label: 'one', layout, entries: [{ binding: 0, resource: buffer }, { binding: 1, resource: va }, { binding: 2, resource: vb }] });
  const two = device.createBindGroup({ label: 'two', layout, entries: [{ binding: 0, resource: va }] });
  const plain = device.createBindGroup({ label: 'buffers', layout, entries: [{ binding: 0, resource: buffer }] });
  const kept = { colorAttachments: [{ view: vt, loadOp: 'load', storeOp: 'store' }, null, { view: vs, loadOp: 'clear', storeOp: 'store' }] };
  const wrong = new Set();
  const same = (group, names) => group.desc.layout === layout && group.desc.entries.map((e) => e.resource instanceof View ? e.resource.texture.name + (e.resource.desc?.dimension ?? '') : e.resource.buffer).join() === names;
  const offsets = new Uint32Array([256, 512]);
  const frames = [];
  let before = 0;
  for (let k = 0; k < PICTURES; k++) {
    const enc = new GPUCommandEncoder();
    const c = new GPUComputePassEncoder(enc);
    c.setBindGroup(0, one); c.setBindGroup(1, two, [256]); c.setBindGroup(2, plain); c.setBindGroup(3, two, offsets, 1, 1); c.setBindGroup(1, null);
    const [p, q, r, s, t] = c.bound;
    if (!same(p.group, 'args,a,b2d-array') || !same(q.group, 'a') || r.group !== plain || !same(s.group, 'a') || t.group !== null) wrong.add('a texture');
    if (c.bound.map((x) => x.index).join() !== '0,1,2,3,1' || p.offsets.length || q.offsets[0]?.[0] !== 256 || q.offsets.length !== 1 || s.offsets[0] !== offsets || s.offsets[1] !== 1 || s.offsets[2] !== 1) wrong.add('an offset');
    const r2 = enc.beginRenderPass(kept);
    const [d, none, e] = enc.drew;
    if (d.view.texture !== target || none !== null || e.view.texture !== side || d.loadOp !== 'load' || e.loadOp !== 'clear') wrong.add('a target');
    if (d.view.desc !== mip || e.view.desc !== mip) wrong.add('a target\'s mip');
    if (kept.colorAttachments[0].view !== vt || kept.colorAttachments[2].view !== vs) wrong.add('the caller\'s description');
    r2.setBindGroup(0, one);
    if (!same(r2.bound[0].group, 'args,a,b2d-array')) wrong.add('a texture in a render pass');
    const now = m.viewTally().renewed;
    if (now > before) frames.push(now - before);
    before = now;
  }
  return { longest, wrong: [...wrong], renewed: m.viewTally().renewed, busiest: Math.max(0, ...frames), m, longestFrom: () => { longest = 0; return () => longest; } };
}

const keep = await run(false), renewed = await run(true);
console.log(`  ${PICTURES} pictures, a view's longest list: kept ${keep.longest}, renewed ${renewed.longest} (${renewed.renewed} renewals, ${renewed.busiest} at most in one picture)`);
check('control: with views kept for good, a list grows by one number a picture', keep.longest === PICTURES && keep.renewed === 0, `${keep.longest} after ${PICTURES}`);
check('no view\'s list passes the limit', renewed.longest <= LIST_MOST, `longest ${renewed.longest}, ${LIST_MOST} allowed`);
check('every pass was given the textures, offsets and targets the caller named', !renewed.wrong.length && !keep.wrong.length, [...renewed.wrong, ...keep.wrong].join(', ') || `${PICTURES * 6} bindings and ${PICTURES} pairs of targets read`);

// Many groups made at one moment, as a new size makes them, must not all come due on one picture, and
// every one of them has to be renewed: one left out would grow by itself for as long as it is drawn with.
{
  const device = new GPUDevice(), t = new GPUTexture('t'), longest = renewed.longestFrom();
  const many = Array.from({ length: 512 }, () => device.createBindGroup({ layout: {}, entries: [{ binding: 0, resource: t.createView() }] }));
  let before = renewed.m.viewTally().renewed, worst = 0;
  for (let k = 0; k < 1100; k++) {
    const pass = new GPUComputePassEncoder(new GPUCommandEncoder());
    for (const g of many) pass.setBindGroup(0, g);
    const now = renewed.m.viewTally().renewed;
    worst = Math.max(worst, now - before); before = now;
  }
  check('512 groups made at once are renewed over many pictures', worst > 0 && worst <= 8, `${worst} at most in one picture`);
  check('and not one of the 512 is left out', longest() <= LIST_MOST, `longest list ${longest()} after 1100 pictures`);
}

// Which browsers: the ones built on WebKit, and no other.
const on = renewed.m.viewsKeepEncoders;
const agents = [
  ['Safari on a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15', true],
  ['the Mac app\'s web view', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)', true],
  ['Chrome on an iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/150.0.0.0 Mobile/15E148 Safari/604.1', true],
  ['Chrome on a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', false],
  ['Firefox', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:150.0) Gecko/20100101 Firefox/150.0', false],
  ['the Metal helper (Node)', 'Node.js/24', false],
];
const misread = agents.filter(([, ua, want]) => on(ua) !== want).map(([n]) => n);
check('it is on in WebKit and off elsewhere', !misread.length, misread.join(', ') || agents.map(([n, , w]) => `${n} ${w ? 'on' : 'off'}`).join(', '));

// And the app turns it on: the page's own way to the GPU, asked for in each browser and refused an adapter.
{
  const wired = await build({ stdin: { contents: `export { requestGpu } from './src/gpu/device.ts'; export { viewTally } from './src/gpu/viewRenew.ts';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node' });
  const page = `data:text/javascript;base64,${Buffer.from(wired.outputFiles[0].text).toString('base64')}`;
  const renewals = async (userAgent) => {
    globalThis.GPUTexture = class { createView(desc) { return { desc }; } };
    globalThis.GPUDevice = class { createBindGroup(desc) { return { desc }; } };
    globalThis.GPUComputePassEncoder = class { setBindGroup() {} };
    globalThis.GPURenderPassEncoder = class { setBindGroup() {} };
    globalThis.GPUCommandEncoder = class { beginRenderPass() {} };
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent, gpu: { requestAdapter: async () => null } } });
    const m = await import(`${page}#${++copy}`);
    await m.requestGpu();
    const group = new GPUDevice().createBindGroup({ layout: {}, entries: [{ binding: 0, resource: new GPUTexture().createView() }] });
    for (let k = 0; k < 600; k++) new GPUComputePassEncoder().setBindGroup(0, group);
    return m.viewTally().renewed;
  };
  const got = [];
  for (const [name, ua, want] of agents) got.push({ name, want, n: await renewals(ua) });
  check('asking for the GPU turns it on in WebKit and nowhere else', got.every((g) => (g.n > 0) === g.want), got.map((g) => `${g.name} ${g.n}`).join(', '));
}
done();
