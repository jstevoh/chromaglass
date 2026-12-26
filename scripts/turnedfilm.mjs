#!/usr/bin/env node
/**
 * A film poured on a turned dish lands level, and so does its motion (PLAN 37x-12e-j).
 *
 *   npm run turnedfilm                          (an adapter that computes: PW_WEBGPU=1, set by the script)
 *   npm run turnedfilm -- --node                (the app's side only, under a second)
 *   npm run turnedfilm -- --owed=film,flow,door,pass,passflow   (while it is not built)
 *
 * The plate is drawn turned by the dish's turn, so what is laid square on the
 * grid comes out tipped. A still was fixed for that on 2026-12-26 (37x-12e-i,
 * read on the owner's Mac: tipped by about sixty degrees, the turn the dish had
 * made since it opened), and the log of that fix asked whether a film has the
 * same fault. It has. `pourVideoFrameCpu` and the solver's own two passes
 * (`videoSample`, `videoFlow`) both lay the frame's square on the grid's and
 * know nothing of the turn, so a poured film leans further as the dish goes
 * round, and what moves up the screen in the film pushes the liquid sideways.
 *
 * The way to the turn is the still's: `plate.plateAngle`, which the frame sets
 * on the FluidSimulation. The passes are handed it as `pourVideo`'s fourth
 * argument, `pourVideo(src, fresh, dt, angle)`, in radians. Both halves are
 * asked, since the show runs the passes and the check of the passes against
 * the loop (`npm run videoflow`) only ever pours on a dish at rest.
 *
 *   `film`      the loop's dye, carried to the screen as the plate shader
 *               carries it (uvToFluid: the fluid under a point of the screen
 *               is that point turned by minus the turn), is the level film's;
 *   `flow`      so is its flow, the arrows turned as well as their places: a
 *               fix that lays the frame level and leaves the arrows in the
 *               film's axes, or turns only the arrows, is still wrong;
 *   `door`      the app's door hands the solver's pass the turn;
 *   `pass`      the pass's dye lands level, given it;
 *   `passflow`  and its flow.
 *
 * Asked inside the dish's circle: a square film turned has corners outside
 * the grid and gaps where the grid has corners outside the film. The dye's bar
 * is 8%, the flow's 45%. A trial fix read 0.2% for the dye. Its flow read 37%
 * by the loop, taking the nearest pixel, and 17% by the passes, with the
 * sampler: the flow is a change over a gradient taken across two cells of whole
 * bytes, so a resampled frame's arrows jitter. The fault itself reads about
 * 200%, and level frames with their arrows left in the film's axes 68% at the
 * mildest turn asked. The controls are what the same measure reads for a film
 * poured as if at rest, which must be far past
 * them, and round them a dish at rest takes the loop it always took, number
 * for number.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails it once that line passes, so it comes out with the fix.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const IDS = ['film', 'flow', 'door', 'pass', 'passflow'];
const nodeOnly = process.argv.includes('--node');
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, a film poured as if the dish were at rest. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};
const pct = (v) => `${(100 * v).toFixed(1)}%`;

// The engine names WebGPU's flags the moment it is read; node has none.
for (const k of ['GPUTextureUsage', 'GPUBufferUsage', 'GPUShaderStage', 'GPUMapMode']) globalThis[k] ??= new Proxy({}, { get: () => 1 });
const out = `node_modules/.cache/turnedfilm-${process.pid}.mjs`;
await build({
  stdin: {
    contents: "export { FluidSimulation } from './src/sim/fluidSimulation'; export { pourVideoFrame, pourVideoFrameCpu } from './src/lib/videoFlow'; export { GRID_SIZE } from './src/sim/constants';",
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const { FluidSimulation, pourVideoFrame, pourVideoFrameCpu, GRID_SIZE: L } = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
(await import('node:fs')).rmSync(out, { force: true });

// ── The film ──
/*
  Two frames, smooth and with no line of symmetry: a wash whose colour leans one
  way across and another up, so tipping it by any turn shows, and two blobs, one
  crossing to the right and one rising. The wash keeps a slope under every cell:
  the flow is a change over a gradient, and on a flat patch it is noise.
*/
const frame = (k) => {
  const d = new Uint8ClampedArray(L * L * 4), u = 1 / L;
  const blob = (x, y, cx, cy, r) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r));
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const X = (x + 0.5) * u, Y = (y + 0.5) * u, i = (y * L + x) * 4;   // rows count down, as a frame's do
    const a = blob(X, Y, 0.34 + 0.035 * k, 0.36, 0.11), b = blob(X, Y, 0.62, 0.68 - 0.035 * k, 0.09);
    d[i] = 15 + 125 * X + 105 * a; d[i + 1] = 15 + 125 * (1 - Y) + 100 * b; d[i + 2] = 15 + 130 * X * Y + 80 * a; d[i + 3] = 255;
  }
  return d;
};
const frames = [frame(0), frame(1)];
/*
  A still with an edge, a card lying aslant, and the same card moved two cells.
  A dish that turns under a still has nothing moving on the screen to push with.
  A fix that turns each frame as it comes in and keeps the last one at its own
  old turn sees the card's edge sweep between the two, and stirs the liquid all
  night under a picture that stands still.
*/
const card = (dx) => {
  const d = new Uint8ClampedArray(L * L * 4), c = Math.cos(0.35), s = Math.sin(0.35), soft = (v) => 1 / (1 + Math.exp(-2 * v));
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const X = x - L * 0.56 - dx, Y = y - L * 0.45, i = (y * L + x) * 4, u = c * X - s * Y, v = s * X + c * Y;
    const l = 20 + 200 * soft(L * 0.2 - Math.abs(u)) * soft(L * 0.13 - Math.abs(v));
    d[i] = d[i + 1] = d[i + 2] = l; d[i + 3] = 255;
  }
  return d;
};
const cards = [card(0), card(2)];
const SWEEP = [30, 31];   // degrees, a fast dish's turn between two frames
const pushed = (g) => g.vel.reduce((sum, v) => sum + Math.abs(v), 0);
const STILL = 0.05;
const restful = (who, turning, moving) => check(`${who}, a still with an edge on a turning dish pushes nothing: under ${pct(STILL)} of what it pushes moved two cells`, pushed(moving) > 100 && pushed(turning) < STILL * pushed(moving), `${pct(pushed(turning) / pushed(moving))} at a degree a frame`);
const DEGREES = [60, -90, 137, 180, 400];
const rad = (d) => (d * Math.PI) / 180;

// ── The measure ──
/** What the grid holds as the screen has it, a cell of screen to each of its own, places and arrows both turned. */
const onScreen = ({ dye, vel }, a) => {
  const o = { dye: new Float64Array(L * L * 4), vel: new Float64Array(L * L * 2) }, c = Math.cos(-a), s = Math.sin(-a), mid = L / 2;
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const px = x + 0.5 - mid, py = y + 0.5 - mid;
    if (px * px + py * py > (0.46 * L) ** 2) continue;
    const j = Math.floor(s * px + c * py + mid) * L + Math.floor(c * px - s * py + mid), i = y * L + x;
    for (let k = 0; k < 4; k++) o.dye[i * 4 + k] = dye[j * 4 + k];
    // The grid's arrow on the screen is turned by the dish's turn, the other way from the lookup.
    o.vel[i * 2] = c * vel[j * 2] + s * vel[j * 2 + 1];
    o.vel[i * 2 + 1] = -s * vel[j * 2] + c * vel[j * 2 + 1];
  }
  return o;
};
const apart = (p, q) => { let off = 0, all = 0; for (let i = 0; i < p.length; i++) { off += Math.abs(p[i] - q[i]); all += Math.abs(q[i]); } return off / all; };
/** Each turn's reading: the film poured on a dish so turned, and the level film shown tipped by it. */
const read = (pours, level) => {
  const flat = onScreen(level, 0);
  return DEGREES.map((d, k) => {
    const got = onScreen(pours[k], rad(d)), as0 = onScreen(level, rad(d));
    return { d, dye: apart(got.dye, flat.dye), vel: apart(got.vel, flat.vel), dye0: apart(as0.dye, flat.dye), vel0: apart(as0.vel, flat.vel) };
  });
};
const DYE = 0.08, FLOW = 0.45;
const list = (rows, k) => rows.map((r) => `${r.d}° ${pct(r[k])}`).join(', ');
/** The miss owed for: at every turn it reads what a film poured as if at rest reads. */
const atRest = (rows, k) => rows.every((r) => Math.abs(r[k] - r[`${k}0`]) < 0.02);
const lines = (rows, ids, who) => {
  check(`control: ${who}, a film poured as if the dish were at rest is far off at every turn, dye and flow`, rows.every((r) => r.dye0 > 2 * DYE && r.vel0 > 4 * FLOW), `dye ${list(rows, 'dye0')}; flow ${list(rows, 'vel0')}`);
  owing(ids[0], `${who}, a film lands level on the screen however far the dish has turned: its dye under ${pct(DYE)} off (37x-12e-j)`, rows.every((r) => r.dye < DYE), list(rows, 'dye'), atRest(rows, 'dye'));
  owing(ids[1], `${who}, and what moves in it pushes the way it moves on the screen: its flow under ${pct(FLOW)} off (37x-12e-j)`, rows.every((r) => r.vel < FLOW), list(rows, 'vel'), atRest(rows, 'vel'));
};

// ── The app's side: its own call, on a solver with no pass ──
/** The real FluidSimulation's methods over a grid that keeps what it is handed, as `injectImage` is asked in videoflow. */
const plate = (plateAngle, gpu = null) => {
  const p = Object.create(FluidSimulation.prototype), dye = new Float64Array(L * L * 4), vel = new Float64Array(L * L * 2);
  for (const [k, v] of Object.entries({
    size: L, plateAngle, gpu, dye, vel,
    addDensity(x, y, a, r, g, b) { const i = (y * L + x) * 4; dye[i] += a * r; dye[i + 1] += a * g; dye[i + 2] += a * b; dye[i + 3] += a; },
    addVelocity(x, y, vx, vy) { const i = (y * L + x) * 2; vel[i] += vx; vel[i + 1] += vy; },
  })) Object.defineProperty(p, k, { value: v, writable: true });
  return p;
};
const SRC = { width: L, height: L };
const pour = (p) => { const state = { source: null, prev: null }; for (const f of frames) pourVideoFrame(p, SRC, state, () => f, 1 / 60); return p; };
const level = pour(plate(0));
/** The two frames, each with the dish at its own turn. */
const pourAt = (fs, turns) => { const p = plate(0), state = { source: null, prev: null }; fs.forEach((f, k) => { p.plateAngle = rad(turns[k]); pourVideoFrame(p, SRC, state, () => f, 1 / 60); }); return p; };
{
  const was = plate(0);
  pourVideoFrameCpu(was, frames[0], null, L, 1 / 60);
  // The loop as it is today, written out, so a dish at rest is held to it and not to whatever it becomes.
  const ref = { dye: new Float64Array(L * L * 4), vel: new Float64Array(L * L * 2) };
  const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2], scale = (1 / 60) * 60;
  frames.forEach((d, k) => {
    for (let y = 1; y < L - 1; y++) for (let x = 1; x < L - 1; x++) {
      const i = ((L - 1 - y) * L + x) * 4, c = y * L + x, l = lum(d, i), a = (l / 255) * (0.15 * scale);
      if (l > 15) { ref.dye[c * 4] += a * (d[i] / 255); ref.dye[c * 4 + 1] += a * (d[i + 1] / 255); ref.dye[c * 4 + 2] += a * (d[i + 2] / 255); ref.dye[c * 4 + 3] += a; }
      if (!k) continue;
      const diff = l - lum(frames[0], i);
      if (Math.abs(diff) <= 10) continue;
      const gx = lum(d, i + 4) - lum(d, i - 4), gy = lum(d, i - L * 4) - lum(d, i + L * 4), g2 = gx * gx + gy * gy;
      if (g2 > 1) { ref.vel[c * 2] += -diff * gx / g2 * (0.8 * scale); ref.vel[c * 2 + 1] += -diff * gy / g2 * (0.8 * scale); }
    }
  });
  let moved = 0, arrows = 0;
  for (let i = 0; i < ref.dye.length; i++) if (ref.dye[i] !== level.dye[i]) moved++;
  for (let i = 0; i < ref.vel.length; i++) { if (ref.vel[i] !== level.vel[i]) moved++; if (ref.vel[i]) arrows++; }
  check('a film poured on a dish at rest is the pour it was, number for number, dye and flow', moved === 0 && arrows > 1500, `${moved} numbers differ; ${arrows} of flow`);
}
lines(read(DEGREES.map((d) => pour(plate(rad(d)))), level), ['film', 'flow'], 'by the loop');
restful('by the loop', pourAt([cards[0], cards[0]], SWEEP), pourAt(cards, [0, 0]));

// ── The door: what the solver's pass is handed ──
{
  const handed = DEGREES.map((d) => {
    const calls = [];
    const p = plate(rad(d), { pourVideo: (...a) => { calls.push(a); return true; } });
    const state = { source: null, prev: null };
    const by = frames.map((f) => pourVideoFrame(p, SRC, state, () => f, 1 / 60));
    return { d, calls, by };
  });
  check('control: a solver with a pass is handed both frames, the first fresh and the second not', handed.every((h) => h.by.every((b) => b === 'gpu') && h.calls.length === 2 && h.calls[0][1] === true && h.calls[1][1] === false));
  // Any whole turn more or less is the same dish.
  const told = (h) => h.calls.every((c) => typeof c[3] === 'number' && Math.abs(Math.sin((c[3] - rad(h.d)) / 2)) < 1e-6);
  owing('door', 'the app hands the solver\'s pass the turn of the dish with each frame, its fourth argument, in radians (37x-12e-j)', handed.every(told),
    handed.map((h) => `${h.d}° ${typeof h.calls[0][3] === 'number' ? `handed ${(h.calls[0][3] * 180 / Math.PI).toFixed(0)}°` : 'not handed'}`).join(', '), handed.every((h) => h.calls.every((c) => c.length === 3)));
}

// ── The solver's own passes ──
if (!nodeOnly) {
  const { openLab } = await import('./lab.mjs');
  const { page, close } = await openLab();
  try {
    const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
    const got = await page.evaluate(async ({ frames, pours, L }) => {
      const canvases = frames.map((b) => {
        const c = document.createElement('canvas');
        c.width = c.height = L;
        c.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(atob(b), (ch) => ch.charCodeAt(0)), L, L), 0, 0);
        return c;
      });
      await lab.create(128);
      const s = lab.solver();
      /** The dye or the flow the pass holds for the next flush, a cell of the pour's grid each. */
      const readTex = async (tex) => {
        const row = Math.ceil(L * 16 / 256) * 256;
        const buf = s.device.createBuffer({ size: row * L, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const enc = s.device.createCommandEncoder();
        enc.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: row }, [L, L]);
        s.device.queue.submit([enc.finish()]);
        await buf.mapAsync(GPUMapMode.READ);
        const p = new Float32Array(buf.getMappedRange().slice(0)), o = new Float32Array(L * L * 4);
        buf.unmap(); buf.destroy();
        for (let y = 0; y < L; y++) o.set(p.subarray(y * row / 4, y * row / 4 + L * 4), y * L * 4);
        let bin = '';
        const u = new Uint8Array(o.buffer);
        for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768));
        return btoa(bin);
      };
      const out = [];
      for (const { of, at } of pours) {
        // The flush takes what the last turn held, so each pour's two frames start from nothing.
        const A = L * L;
        s.applyDeltas(new Float32Array(A * 4), new Float32Array(A * 4), new Float32Array(A).fill(1), 0.01, null, null, null, new Uint8Array(L));
        const ok = [s.pourVideo(canvases[of[0]], true, 1 / 60, at[0]), s.pourVideo(canvases[of[1]], false, 1 / 60, at[1])];
        out.push({ ok, dye: await readTex(s.videoDye.read), vel: await readTex(s.videoVel.read) });
      }
      return out;
    }, {
      frames: [...frames, ...cards].map(b64), L,
      pours: [...[0, ...DEGREES].map((d) => ({ of: [0, 1], at: [rad(d), rad(d)] })), { of: [2, 2], at: SWEEP.map(rad) }, { of: [2, 3], at: [0, 0] }],
    });
    const grids = got.map((g) => {
      const f = (b) => { const u = Buffer.from(b, 'base64'); return new Float32Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)); };
      const v = f(g.vel), vel = new Float64Array(L * L * 2);
      for (let i = 0; i < L * L; i++) { vel[i * 2] = v[i * 4]; vel[i * 2 + 1] = v[i * 4 + 1]; }
      return { dye: f(g.dye), vel };
    });
    check('control: the solver took every frame, and at rest its flow is the loop\'s', got.every((g) => g.ok[0] && g.ok[1]) && apart(grids[0].vel, level.vel) < 1e-3, `flow ${pct(apart(grids[0].vel, level.vel))} from the loop's`);
    // The pass keeps absorbance where the loop hands colour, so its dye is held to its own at rest.
    lines(read(grids.slice(1, -2), grids[0]), ['pass', 'passflow'], 'by the solver\'s passes');
    restful('by the solver\'s passes', ...grids.slice(-2));
  } finally { await close(); }
}

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
