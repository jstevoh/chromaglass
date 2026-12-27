#!/usr/bin/env node
/**
 * Whether the glitter and the dye are seen through one lens in the closeup (PLAN 38q-2g).
 *
 *   npm run onelens
 *   npm run onelens -- --owed=specks     (while it is not built)
 *
 * In the closeup with a camera lens picked, the dye goes out of focus as that lens at its stop
 * would have it (`closeupLensUniforms`, src/lib/closeupLens.ts): the lens's own f-number, opened or
 * closed by Depth, or the explicit f-number when one is set. The glitter lying in the same dye is
 * blurred by the same thin-lens law in its own shader (src/gpu/wgsl/glint.ts), but from another
 * f-number, the Lens Stop dial. So one picture is taken through two lenses at once: a macro lens
 * wide open at f/1.4 melts the back dye, and the flakes beside it stay the small sharp discs of
 * whatever the dial was left at, or the other way about.
 *
 * The plate's real numbers are filled here with no GPU (`fillPlateUniforms`), and the two stops are
 * read from them. The glitter's is handed over as it is (`lensStop`). The dye's is not, so it is
 * worked back from the disc the back layer was given: a sheet dz off the focal plane spreads over a
 * disc of radius 0.5 dz m / (N (1 + m)), and dz and m are known, so N is what is left. The two must
 * agree, and both must be the f-number typed here for each case, so the glitter cannot be made to
 * agree by moving the dye's lens instead.
 *
 * True today and held: Classic, and the plate view, keep the Lens Stop dial for the glitter; a
 * projector lens with no camera lens keeps its own f-number; and the camera pass, which has a lens of
 * its own, keeps that.
 *
 * With Depth at 0 the dye is given no blur at all, so there is no stop to agree with. The glitter
 * still has a lens there: the dial, as today, or the lens as marked. What it may not be is the 0 that
 * says "no depth of field" to the dye, which the glitter's shader takes for a lens wide open.
 *
 * Not asked, and said so: the way in, where the dye's disc is eased from nothing; and whether the shaders draw
 * the discs these numbers ask for, which is `npm run stillcloseup` for the dye. That the glitter's
 * shader reads this number and no other is held by reading it for the name, the last line.
 *
 * `--owed=specks` prints those lines without failing the run while the glitter still follows the
 * dial, and fails the run once they pass, so it comes out with the fix.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';

const IDS = ['specks'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, the glitter left on the dial. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

for (const k of ['GPUBufferUsage', 'GPUTextureUsage', 'GPUShaderStage', 'GPUMapMode', 'GPUColorWrite']) globalThis[k] ??= new Proxy({}, { get: () => 1 });
mkdirSync('node_modules/.cache', { recursive: true });
const OUT = 'node_modules/.cache/onelens.mjs';
await build({
  stdin: { contents: "export { fillPlateUniforms } from './src/gpu/plateUniforms.ts'; export { UniformPack } from './src/gpu/uniforms.ts'; export { PLATE_LAYOUT } from './src/gpu/wgsl/plateFields.ts'; export { DEFAULT_SETTINGS } from './src/types.ts';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: OUT, logLevel: 'warning',
});
const { fillPlateUniforms, UniformPack, PLATE_LAYOUT, DEFAULT_SETTINGS } = await import(`../${OUT}`);

/*
  The scene, typed and not read back from the code under test. A 36 mm sensor takes in 1.5 plate
  widths over the zoom, so at 6x on a 0.2 m dish the magnification is 0.036 * 1.5 * 6 / 0.2 = 1.62.
  Back Depth 1 is 75 mm, so 0.03 is 2.25 mm: deep enough for a disc at every stop below, and shallow
  enough that the widest (f/1.4, 0.89 of a cell) is well inside the 2.5 cells it is clamped at,
  past which no stop could be worked back. Focus in the middle of the gap puts the front dye on the
  focal plane and the back plate its whole Back Depth under it.
*/
const N = 256, ZOOM = 6, DISH_M = 0.2, M = (0.036 * 1.5 * ZOOM) / DISH_M, BACK = 0.03, DZ_M = BACK * 0.075;
/** Where the Lens Stop dial is left: none of the stops asked for below. */
const DIAL = 9;
const view = (set, macroAmount) => ({
  settings: { ...DEFAULT_SETTINGS, macroMode: true, macroDepth: 0.5, projectorFocus: 0.5, backDepth: BACK, layerCount: 2, lensStop: DIAL, ...set },
  time: 0, shot: { cx: 0.5, cy: 0.5, zoom: ZOOM }, macroAmount, isDarkBlend: false, flowRate: 1, cellClock: 0,
  rotations: [0, 0], harmony: [0, 1, 2, 3], lamp: { x: 0.5, y: 0.5, x2: 0.5, y2: 0.5 }, magnets: [], gelAngle: 0, kaleidoPhase: 0,
  layer1: { zoom: 1, dx: 0, dy: 0 }, bubbles: { count: 0, strength: 0 }, bubblePack: { packed: new Float32Array(160), shape: new Float32Array(160) },
  dimmerGain: 1, filmLevel: 0.05, filmGain: 3, mark: null, film: { kind: 'none', video: null },
});
const F = (name) => PLATE_LAYOUT.byName.get(name).offset / 4;
/** The two stops one frame is drawn at: the glitter's, and the dye's worked back from the back layer's disc (0 for none). */
const stops = ({ set = {}, amount = 1, ...ctx }) => {
  const pack = new UniformPack(PLATE_LAYOUT), fluid = () => ({ gpu: { N, grainMix: 0 } });
  fillPlateUniforms(pack, { view: view(set, amount), fluids: [fluid(), fluid()], width: 1024, height: 1024, derived: true, grid: N, cameraOn: false, ...ctx });
  const back = new Float32Array(pack.bytes)[F('closeLens') + 1];
  return { specks: pack.scalar('lensStop'), dye: back > 0 ? (0.5 * DZ_M * M) / (1 + M) / DISH_M / back : 0 };
};
const near = (a, b) => Math.abs(a - b) < 0.01 * b;
const f = (v) => (v ? `f/${v.toFixed(2)}` : 'no stop');
/** A lens of the owner's own, f/2, to ask that the number comes from the lens and not from a list of names. */
const OWN = { focalLengthMm: 100, fNumber: 2, sensorWidthMm: 36, closeFocusM: 0.3, magnification: 1 };

const CASES = [
  ['the macro lens as marked', { cameraLens: 'macro_1_1' }, 2.8],
  ['a stop wider, Depth at 1', { cameraLens: 'macro_1_1', set: { macroDepth: 1 } }, 1.4],
  ['a stop closed, Depth at 0.25', { cameraLens: 'macro_1_1', set: { macroDepth: 0.25 } }, 5.6],
  ['the f-number set to 4', { cameraLens: 'macro_1_1', projectorLensDials: { fNumber: 4 }, set: { macroDepth: 1 } }, 4],
  ['a lens of the owner\'s own, f/2', { cameraLens: OWN }, 2],
  ['a projector lens on the wall as well', { cameraLens: 'macro_1_1', projectorLens: 'fast', set: { macroDepth: 1 } }, 1.4],
];
console.log('\nThe closeup, a camera lens picked: one stop for the glitter and the dye');
for (const [name, ctx, want] of CASES) {
  const got = stops(ctx);
  check(`the dye is taken at ${f(want)}: ${name}`, near(got.dye, want), f(got.dye));
  const before = ctx.projectorLens ? stops({ ...ctx, cameraLens: undefined }).specks : DIAL;
  owing('specks', `and the glitter with it: ${name}`, near(got.specks, want), `${f(got.specks)} for the dye's ${f(got.dye)}, the dial at ${f(DIAL)}`, near(got.specks, before));
}

console.log('\nEverywhere else the glitter keeps the lens it had');
const keeps = (name, ctx, want) => { const got = stops(ctx); check(name, near(got.specks, want), `${f(got.specks)}, for ${f(want)}`); };
keeps('Classic: the Lens Stop dial', { cameraLens: 'classic', set: { macroDepth: 1 } }, DIAL);
keeps('no lens picked: the Lens Stop dial', { set: { macroDepth: 1 } }, DIAL);
keeps('the plate view, a camera lens picked: the Lens Stop dial', { cameraLens: 'macro_1_1', amount: 0, set: { macroDepth: 1 } }, DIAL);
{
  const got = stops({ cameraLens: 'macro_1_1', set: { macroDepth: 0 } }).specks;
  check('Depth at 0, a camera lens picked: the dial or the lens as marked, and never no stop at all', near(got, DIAL) || near(got, 2.8), `${f(got)}, for ${f(DIAL)} or ${f(2.8)}`);
}
keeps('a projector lens and no camera lens: that lens\'s own', { projectorLens: 'fast', set: { macroDepth: 1 } }, 2);
keeps('the camera pass on, which has its own lens: that one\'s', { cameraLens: 'macro_1_1', cameraOn: true, set: { macroDepth: 1 } }, 2.8);

console.log('\nAnd the glitter is drawn from the number read here');
const glint = readFileSync('src/gpu/wgsl/glint.ts', 'utf8');
const reads = glint.match(/let stop = [^;]*;/g) ?? [];
check('the glitter\'s shader takes its stop from lensStop, once', reads.length === 1 && reads[0].includes('U.lensStop'), reads.join(' ') || 'no stop found');

console.log(`\n${passed} passed, ${failed} failed, ${waiting} owed`);
process.exit(failed ? 1 : 0);
