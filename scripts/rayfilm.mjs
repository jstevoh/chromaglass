#!/usr/bin/env node
/**
 * A film of the plate drawn by rays, made by the app's own path (PLAN 52-13d).
 *
 *   node scripts/rayfilm.mjs <out folder> [--frames n] [--size px] [--tier still] [--seed n] [--stir k] [--whole]
 *
 * A Mac with ray tracing, under the Mac lock on the owner's (`maclock.mjs run`).
 *
 * Why not a screen recording of the app. The Rays setting draws the projector
 * drawn by Metal, a window of the app's own on the wall; a film of it would be
 * a film of a screen, through the screen's own scaling and colour, and on the
 * owner's Mac it would need a second display or the rehearsal window over the
 * show. What reaches that window is fully known: the page's fields, written by
 * `encodeRayFields` (src/lib/rays.ts), read by `RayFields`, drawn by
 * `RayRenderer` with the motion handed over and finished by its `tone`, as
 * RayShow.swift does each frame. So this runs the real solver in the lab, on
 * the Mac's GPU, writes each frame's fields with that same encoder, and has
 * `cgray-probe livefilm` draw them in order with one renderer (the denoiser's
 * history kept across frames, as on the wall). Only the frame door's trip
 * between the page and the app is left out, and `npm run macshell` holds that.
 *
 * Beside it, the plate shader's own picture of every frame, from the same lab,
 * so the two can be judged side by side and read by reelreader: twice, as every
 * look ships it (Lamp Ground 0, the dye glowing on black) and on the lamp
 * (Lamp Ground 1, the lamp under the dish shining up through the dye, clear
 * liquid the lamp's white). Bright field is the second, optically: a projector
 * throws its lamp through the clear dish. The first films set the rays' bright
 * field only against the first, and read its white ground as washed out against
 * a black one (PLAN 52-13q); `plate-lamp` is the like-for-like.
 *
 * The plate: dye stirred into a slow turn by the lab's velocity, a raft of
 * bubbles laid through the solver's own bubble list and carried by the same
 * flow each frame (the app's BubbleField advects them; here they ride the
 * velocity read back, by the same displacement the motion vectors use).
 *
 * The stir. The first film laid the turn once, before the first frame, and the
 * dish's viscosity had nearly stopped it by frame 15: reelreader read the plate
 * film as frozen after 0.4 s and the rays at a flow speed of 0.2 against real
 * shows' 2 to 8 (PLAN 52-13u). A hand on the dish keeps pushing, so this lays
 * the same ring of tangential pushes again before every frame, at `--stir`
 * times the first push (1 by default). Measured in the lab over 60 frames, the
 * dish's mean speed fell from 0.0006 to 0.0002 with no stir and held at 0.0009
 * to 0.0011 with one (0.35, 1.5 and 3 all landed there: a push sets the
 * liquid's speed where it lands, it does not add to it). And four steps a
 * frame, not two: a show steps 120 times a second and films at 30.
 *
 * The framing (PLAN 52-13l). The fields carry the plate's own view, as the
 * show's page sends it: the lab's render is the plate at rest (Macro Zoom 1,
 * centred, unturned) on a square, so two thirds of the dish each way, and the
 * rays frame the same. `--whole` films the rays' old framing, the whole dish
 * and its margin, for a before.
 *
 * Writes: fields/*.bin, plate/frame-*.png, plate-lamp/, rays-bright/, rays-dark/,
 * rays-gels/ (PNGs), plate.mp4, plate-lamp.mp4, rays-bright.mp4, rays-dark.mp4,
 * rays-gels.mp4, side-by-side.mp4 (plate | bright), lamp-side-by-side.mp4
 * (plate on the lamp | bright), grid.mp4 (plate and bright over dark and gels),
 * and summary.json (the probe's timings).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

const out = process.argv[2];
if (!out) { console.error('usage: node scripts/rayfilm.mjs <out folder> [--frames n] [--size px] [--tier still] [--seed n] [--stir k] [--whole]'); process.exit(1); }
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const FRAMES = Number(arg('--frames', 180)), STIR = Number(arg('--stir', 1)), SIZE = Number(arg('--size', 720)), TIER = arg('--tier', 'still'), SEED = Number(arg('--seed', 11));
const N = 256, L = 192, STEPS = 4, DISH = 0.2;
// The dye's travel per unit of velocity per step: the solver's `advect` at the lab's dt and Advection (lib/detailFlow.ts, stepDisplacement).
const TRAVEL = STEPS * 0.004 * 1 * ((N - 2) / N);
const LAMPS = ['bright', 'dark', 'gels'];
for (const d of ['fields', 'plate', 'plate-lamp', ...LAMPS.map((l) => `rays-${l}`)]) mkdirSync(`${out}/${d}`, { recursive: true });

const raysLib = 'node_modules/.cache/rayfilm-rays.mjs';
await build({ stdin: { contents: "export * from './src/lib/rays.ts';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: raysLib, logLevel: 'warning' });
const { encodeRayFields, rayView } = await import(`../${raysLib}`);
// The lab's plate at rest on its square (lab-entry.ts render: shot centred, zoom 1, no turn), as the page's draw reads it.
const VIEW = process.argv.includes('--whole') ? undefined : rayView({ width: SIZE, height: SIZE, cx: 0.5, cy: 0.5, zoom: 1, rotation: 0 });

// A raft, as scripts/rayscene.mjs lays one, over the middle of the dish: discs dropped at random, kept where they touch no other.
let seed = SEED >>> 0;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const raft = [];
const radii = Array.from({ length: 110 }, () => (0.0006 + 0.0034 * rnd() ** 2.2) / DISH).sort((a, b) => b - a);
for (const r of radii) for (let t = 0; t < 400; t++) {
  const x = 0.5 + (rnd() - 0.5) * 0.5, y = 0.5 + (rnd() - 0.5) * 0.5;
  if (raft.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r + 0.0006)) { raft.push({ x, y, r }); break; }
}

const { page, close } = await openLab();
try {
  await page.evaluate(async ({ N, L }) => {
    await lab.create(N, L);
    lab.dyeDisc(0.42, 0.5, 0.12, [0.95, 0.25, 0.55], 1.4);
    lab.dyeDisc(0.58, 0.52, 0.1, [0.15, 0.55, 0.95], 1.2);
    lab.dyeDisc(0.5, 0.4, 0.07, [0.98, 0.8, 0.2], 1.0);
    // A slow turn about the middle: the lab's velocity laid as a ring of tangential pushes.
    globalThis.turn = (g) => { for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; lab.vel(0.5 + 0.22 * Math.cos(a), 0.5 + 0.22 * Math.sin(a), 0.09, [-Math.sin(a) * 0.6 * g, Math.cos(a) * 0.6 * g, 0, 0]); } lab.flush(); };
    turn(1); await lab.step(20);
  }, { N, L });
  for (let f = 0; f < FRAMES; f++) {
    const got = await page.evaluate(async ({ raft, STEPS, SIZE, STIR }) => {
      if (STIR > 0) turn(STIR);
      const list = raft.flatMap((b) => [b.x, b.y, b.r, 1]);
      lab.solver().setBubbles(new Float32Array(list), raft.length, 0.25, new Float32Array(raft.length * 4));
      await lab.step(STEPS, { bubbleClear: 1 });
      const [dye, vel] = [await lab.field('dye'), await lab.field('vel')];
      const shot = async (over) => {
        const px = new Uint8ClampedArray(await lab.render(SIZE, over, { bubbles: 0.8 }));
        const c = new OffscreenCanvas(SIZE, SIZE); c.getContext('2d').putImageData(new ImageData(px, SIZE, SIZE), 0, 0);
        const buf = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
        let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        return btoa(s);
      };
      return { dye, vel, png: await shot({}), lampPng: await shot({ lampGround: 1 }) };
    }, { raft, STEPS, SIZE, STIR });
    const side = Math.round(Math.sqrt(got.dye.length / 4)), dye = new Float32Array(got.dye), vel = new Float32Array(got.vel);
    const packed = new Float32Array(raft.flatMap((b) => [b.x, b.y, b.r, 1]));
    const body = encodeRayFields({ frame: f + 1, lamp: 'dark', heights: null, dye: { side, data: dye }, vel: { side, data: vel }, travel: TRAVEL, bubbles: { packed, count: raft.length }, dyeStrength: 2.2, view: VIEW });
    writeFileSync(`${out}/fields/${String(f).padStart(4, '0')}.bin`, body);
    writeFileSync(`${out}/plate/frame-${String(f).padStart(4, '0')}.png`, Buffer.from(got.png, 'base64'));
    writeFileSync(`${out}/plate-lamp/frame-${String(f).padStart(4, '0')}.png`, Buffer.from(got.lampPng, 'base64'));
    // The raft rides the flow: each bubble moved by the velocity under it, by the travel the motion vectors use.
    for (const b of raft) {
      const i = (Math.min(side - 1, Math.floor(b.y * side)) * side + Math.min(side - 1, Math.floor(b.x * side))) * 4;
      b.x = Math.min(0.98, Math.max(0.02, b.x + vel[i] * TRAVEL)); b.y = Math.min(0.98, Math.max(0.02, b.y + vel[i + 1] * TRAVEL));
    }
    if (f % 30 === 0) console.log(`frame ${f} of ${FRAMES}`);
  }
} finally { await close(); }

execFileSync('swift', ['build', '--product', 'cgray-probe'], { cwd: 'mac', stdio: ['ignore', 'ignore', 'inherit'] });
const summary = { frames: FRAMES, size: SIZE, tier: TIER, bubbles: raft.length, stir: STIR, view: VIEW ?? 'whole dish' };
for (const lamp of LAMPS) {
  const r = spawnSync('mac/.build/debug/cgray-probe', ['livefilm', `${out}/fields`, '--tier', TIER, '--size', `${SIZE}x${SIZE}`, '--lamp', lamp, '--out', `${out}/rays-${lamp}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
  summary[lamp] = JSON.parse(r.stdout);
}
const mp4 = (dir, file) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/frame-%04d.png`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', file]);
mp4(`${out}/plate`, `${out}/plate.mp4`); mp4(`${out}/plate-lamp`, `${out}/plate-lamp.mp4`); for (const l of LAMPS) mp4(`${out}/rays-${l}`, `${out}/rays-${l}.mp4`);
const enc = ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18'];
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/plate.mp4`, '-i', `${out}/rays-bright.mp4`, '-filter_complex', 'hstack=inputs=2', ...enc, `${out}/side-by-side.mp4`]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/plate-lamp.mp4`, '-i', `${out}/rays-bright.mp4`, '-filter_complex', 'hstack=inputs=2', ...enc, `${out}/lamp-side-by-side.mp4`]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/plate.mp4`, '-i', `${out}/rays-bright.mp4`, '-i', `${out}/rays-dark.mp4`, '-i', `${out}/rays-gels.mp4`, '-filter_complex', 'xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0', ...enc, `${out}/grid.mp4`]);
writeFileSync(`${out}/summary.json`, JSON.stringify(summary, null, 2));
console.log(`wrote ${out}: ${readdirSync(`${out}/fields`).length} fields, plate.mp4, ${LAMPS.map((l) => `rays-${l}.mp4`).join(', ')}, side-by-side.mp4, grid.mp4; ${JSON.stringify(summary)}`);
