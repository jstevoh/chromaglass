#!/usr/bin/env node
/*
  The bead mask a look opens with is built before the show, not on its first
  frame (gpu/opening.ts `beadRings` and `beadDrops`, gpu/beadMask.ts).

  What was wrong. The plate asked for the rings' kernel ahead of every show
  and left the drops' three for behind it, which was right while Drops was 0
  in nearly every look. On 2026-12-26 beads became dyed drops by default
  (38h-16bq, #2420), and nothing said the list was now backwards: every look
  waited for a kernel it never ran and built the three it did run on its
  first frames. `npm run startup` reads that on a Mac, in the slowest of its
  parts, and said so a day later among forty other reds. This says it in a
  second, in every pull request, with no GPU.

  How. For every built-in look, the app's own `openingOf` says what the look
  opens with, `BeadMask.prepare` says what that has built ahead, and the app's
  own `BeadMask.draw` is driven once with that look's beads and a pipeline
  cache that only writes down what it is asked for. The two lists are held
  against each other both ways: nothing asked for on the frame that was not
  built ahead, and nothing built ahead that is not asked for (each one is a
  wait before the first step, `npm run openingtime`).

  The control is the old list, rings ahead and drops behind: it must fail on
  every look with drops, or this reads nothing.
*/
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { openingOf } from '../src/gpu/opening.ts';
import { BeadMask } from '../src/gpu/beadMask.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// Node has no WebGPU, and BeadMask needs only its flags and something to hand back.
globalThis.GPUBufferUsage ??= { UNIFORM: 64, COPY_DST: 8, STORAGE: 128 };
const device = { createBuffer: (d) => ({ size: d.size, destroy() {} }), queue: { writeBuffer() {} } };
const disposer = { track: (x) => x, release() {} };
const pass = { setPipeline() {}, setBindGroup() {}, dispatchWorkgroups() {}, end() {} };
const encoder = { beginComputePass: () => pass };

/** What the first drawing of these beads asks the pipeline cache for. */
const asks = (s) => {
  if (!(s.beads > 0)) return [];
  const names = [];
  const mask = new BeadMask(device, { computePipeline: (name) => { names.push(name); return null; } }, disposer);
  const bead = { x: 0.5, y: 0.5, r: 0.02, wob: 0, vx: 0, vy: 0, life: 1, dye: 0 };
  // The pack's shape is all `draw` reads: whether it is the drops' wide one, and its size.
  mask.packer = { packBeads: (_b, _g, S, drops) => ({ S, nTiles: 1, wide: drops > 0, amount: 1, beads: new Float32Array(16), n: 1, tiles: new Uint32Array(4), tileWords: 2, cuts: new Float32Array(4), nCuts: 0 }) };
  mask.set({ beads: [bead], grid: 128, size: 512, drops: s.beadDrops ?? 0 });
  mask.draw(encoder, {});
  return names;
};
/** What the plate has built ahead of the show for this opening. */
const ahead = (open) => BeadMask.prepare({ computePrep: (name, _code, later) => ({ name, later }) }, open).filter((p) => !p.later).map((p) => p.name);

const looks = PRESETS.map((p) => ({ id: p.id, s: { ...DEFAULT_SETTINGS, ...p.settings } }));
const read = (listFor) => looks.map(({ id, s }) => {
  const want = asks(s), have = listFor(s);
  return { id, drops: s.beads > 0 && s.beadDrops > 0, late: want.filter((n) => !have.includes(n)), idle: have.filter((n) => !want.includes(n)) };
});
const now = read((s) => ahead(openingOf(s)));
const old = read(() => ['beadRings']);
const say = (rows, key) => {
  const bad = rows.filter((r) => r[key].length);
  return `${bad.length} of ${rows.length} looks${bad.length ? `: ${bad.slice(0, 4).map((r) => `${r.id} (${r[key].join(', ')})`).join('; ')}` : ''}`;
};
const withDrops = now.filter((r) => r.drops).length;

check('no look builds its bead mask on its first frame', now.every((r) => !r.late.length), `asked for and not built ahead: ${say(now, 'late')}; ${withDrops} looks open with drops`);
check('and none waits before the show for a bead mask it does not draw', now.every((r) => !r.idle.length), `built ahead and not asked for: ${say(now, 'idle')}`);
for (const [what, s, want] of [
  ['rings (Drops 0)', { beads: 0.3, beadDrops: 0 }, 'beadRings'],
  ['drops', { beads: 0.3, beadDrops: 1 }, 'beadDrops, beadHoles, beadFinish'],
  ['no beads', { beads: 0, beadDrops: 1 }, ''],
]) {
  const st = { ...DEFAULT_SETTINGS, ...s }, a = asks(st).sort().join(), h = ahead(openingOf(st)).sort().join();
  check(`a plate with ${what} has built ahead what it draws with`, a === h && a === want.split(', ').sort().join(), `asks for ${a || 'nothing'}, built ahead ${h || 'nothing'}`);
}
check('control: the old list, the rings ahead and the drops behind, is caught on every look that opens with drops',
  withDrops > 0 && old.filter((r) => r.drops).every((r) => r.late.length === 3), `asked for and not built ahead: ${say(old, 'late')}`);

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
