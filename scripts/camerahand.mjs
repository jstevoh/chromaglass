#!/usr/bin/env node
/**
 * The closeup camera answers a hand (PLAN.md 27d, "Camera controls feel weak").
 *
 *   npm run camerahand      (node only; the real MacroCamera, as `steadycam` runs it)
 *
 * What was reported (the owner, 2026-10-22): "the camera controls don't really
 * do much". Measured on the closeup's controls at 1440 px, 60 frames a second:
 *
 *   - Chase Speed in Hold took 0.37 s to cover nine tenths of an aim jump at
 *     0 and 0.18 s at 1, and nothing once the aim stopped: a twofold throw.
 *     In Follow the frame tracks a drifting drop the same at 0, 0.4 and 1,
 *     because the lead (lib/macroCamera.ts leadTarget) cancels the lag, so
 *     it is Hold's answer that Chase can be.
 *   - Macro Zoom's slider was linear over 1x..16x: 1x to 4x, where the closeup
 *     lives, was the first fifth of the travel, and 8x to 16x, where the
 *     solver's grid is a dozen cells across, was the last half. (27h-1, #626,
 *     put a squared curve on it while this was open; line 2 holds it.)
 *   - Music Sync does nothing to the frame in Hold and Follow while Frame Sway
 *     is 0 (the owner's rule: the frame is moved by a hand), and says nothing.
 *   - The only pan was Alt-drag.
 *
 * What is asked, and what each line can and cannot catch:
 *   1. Chase's throw: Hold's 90% time is over 2 s at 0, under 0.1 s at 3, and at
 *      the default 0.4 is the 0.27 s it always was (a look that left Chase alone
 *      moves as before). The control: the measure reads the analytic time for
 *      the rate it was handed, ln(10) / rate, so a harness that measured
 *      nothing would not agree with it.
 *   2. Zoom's travel. Until 2026-12-22 this line held the squared curve on a
 *      1x..16x slider. The owner chose two scales that day (PLAN 58, 58-1):
 *      Regular, the whole dish at 1x..2x, and Macro, the engine's 8x..16x,
 *      each ridden by the same short 1..2 zoom, with a cut between them. So
 *      the line now asks: the setting table's travel (the desk, the phone,
 *      the remote and a MIDI fader all read it) is 1..2 with both ends there,
 *      a value goes out and back unchanged, Macro's 1..2 is the engine's
 *      8..16 and Regular's is 1..2, the switch keeps the zoom inside the mode
 *      and nothing rides past a mode's ends; and a look saved before the two
 *      scales loads where the owner said it should, read through the real
 *      cleanSettings and lookOf: 1x and 1.6x as Regular 1 and 1.6, 3.5x and
 *      16x as Macro 1 and 2. Four inputs that land on four different answers,
 *      so a mapping that returned one value for all could not pass.
 *   3. The arrows pan by the frame, not the plate (a tap at 8x is half a tap
 *      at 4x), a Shift is a frame, a held key is slower than a tap, the aim
 *      stays on the plate; and the key handler (`macroKey`) pans only while
 *      the closeup is in, from where the camera looks, and still zooms on + and -.
 *   4. Music Sync's label is true: through a song in Hold at Frame Sway 0 the
 *      shot is identical at Sync 0 and 1, and with Frame Sway up it is not.
 *      The panel greys the slider with that reason in exactly those two cases.
 *   5. The phone's remote has Chase Speed beside Music Sync and Shot Length.
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const out = 'node_modules/.cache/camerahand-lib.mjs';
await build({
  stdin: {
    contents: [
      "export { MacroCamera, holdRate, panAim, macroKey } from './src/lib/macroCamera.ts';",
      "export { LEARNABLE_SETTINGS, curveOf, handValueAt, travelOf } from './src/lib/midi.ts';",
      "export { withScaleZoom, withPlateScale, plateScaleOf, scaleZoomOf } from './src/lib/plateScale.ts';",
      "export { cleanSettings } from './src/lib/userPresets.ts';",
      "export { lookOf } from './src/lib/lookFade.ts';",
    ].join('\n'),
    resolveDir: '.', loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
  define: { 'import.meta.env.DEV': 'false' },
});
const L = await import(`../${out}`);

const SIZE = 192, FPS = 60, DT = 1 / FPS, W = 1440, H = 900;
const spanX = W / (W * 1.5), spanY = H / (W * 1.5);
const field = () => {
  const f = { density: new Float32Array(SIZE * SIZE), vx: new Float32Array(SIZE * SIZE), vy: new Float32Array(SIZE * SIZE), size: SIZE };
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) { const d = (i - 96) ** 2 + (j - 96) ** 2; if (d < 900) f.density[j * SIZE + i] = 3 * Math.exp(-d / 40); }
  return f;
};
const base = { zoom: 4, chase: 0.4, hold: 5, sync: 0.5, sway: 0, mode: 'hold', aimX: 0.35, aimY: 0.5, spanX, spanY, floor: 0, energy: 0, bass: 0, treble: 0, beat: false };

// ── 1. Chase's throw ───────────────────────────────────────────────────
const ninety = (chase) => {
  const f = field(), c = new L.MacroCamera();
  let s;
  for (let i = 0; i < 12 * FPS; i++) s = c.update(f, DT, { ...base, chase });
  const x0 = s.cx;
  for (let i = 0; i < 12 * FPS; i++) {
    s = c.update(f, DT, { ...base, chase, aimX: 0.65 });
    if (Math.abs(s.cx - x0) >= 0.9 * 0.3) return (i + 1) * DT;
  }
  return Infinity;
};
const t0 = ninety(0), t4 = ninety(0.4), t1 = ninety(1), t3 = ninety(3);
check('1a. Chase 0 glides: nine tenths of an aim jump takes over 2 s', t0 > 2, `${t0.toFixed(2)} s`);
check('1b. Chase 3, the top of the dial, snaps: under 0.1 s, and 1 is quicker than the default', t3 < 0.1 && t1 < t4, `${t3.toFixed(3)} s at 3, ${t1.toFixed(3)} s at 1`);
check('1c. the default 0.4 still answers in the 0.27 s it did (within a frame or two)', Math.abs(t4 - 0.27) < 0.04, `${t4.toFixed(3)} s`);
check('1d. the throw is over thirty fold (it was twofold: 0.37 s at 0 to 0.18 s at 1)', t0 / t3 > 30, `${(t0 / t3).toFixed(0)}x`);
const analytic = (c) => Math.log(10) / L.holdRate(c);
check('1e. control: the measured time is the ease\'s own, ln 10 over its rate, at four settings',
  [[0, t0], [0.4, t4], [1, t1], [3, t3]].every(([c, t]) => Math.abs(t - analytic(c)) < 2 * DT + 0.03 * analytic(c)),
  [[0, t0], [0.4, t4], [1, t1], [3, t3]].map(([c, t]) => `${c}: ${t.toFixed(3)} vs ${analytic(c).toFixed(3)}`).join(', '));
check('1f. a Chase that is not a number is the default\'s, not a stuck camera', Math.abs(L.holdRate(NaN) - L.holdRate(0.4)) < 1e-9);

// ── 2. Zoom's travel, inside each scale (58-1) ─────────────────────────
const zs = L.LEARNABLE_SETTINGS.find((s) => s.key === 'macroZoom');
const curve = L.curveOf('macroZoom');
const at = (t) => L.handValueAt(t, zs.min, zs.max, curve);
check('2a. Macro Zoom\'s travel in the setting table is the zoom inside a scale, 1x to 2x, so every control rides the same short travel',
  zs.min === 1 && zs.max === 2, `${zs.min} .. ${zs.max}, curve ${curve}`);
check('2b. both ends are there: travel 0 is 1x, travel 1 is 2x', at(0) === 1 && at(1) === 2, `${at(0)} .. ${at(1)}`);
const trip = [1, 1.2, 1.5, 1.6, 2].map((z) => [z, at(L.travelOf(z, zs.min, zs.max, curve))]);
check('2c. a value goes out and back unchanged (a look saved at 1.6x reads 1.6x)',
  trip.every(([z, b]) => Math.abs(b - z) < 0.01), trip.map(([z, b]) => `${z}→${b.toFixed(3)}`).join(', '));
const R = { plateScale: 'regular' }, M = { plateScale: 'macro' };
const engine = [
  ['Regular 1', L.withScaleZoom(R, 1).macroZoom, 1], ['Regular 1.5', L.withScaleZoom(R, 1.5).macroZoom, 1.5], ['Regular 2', L.withScaleZoom(R, 2).macroZoom, 2],
  ['Macro 1', L.withScaleZoom(M, 1).macroZoom, 8], ['Macro 1.5', L.withScaleZoom(M, 1.5).macroZoom, 12], ['Macro 2', L.withScaleZoom(M, 2).macroZoom, 16],
  ['Regular asked 5', L.withScaleZoom(R, 5).macroZoom, 2], ['Macro asked 0.2', L.withScaleZoom(M, 0.2).macroZoom, 8],
  ['Regular 1.5 switched to Macro', L.withPlateScale({ plateScale: 'regular', macroZoom: 1.5 }, 'macro').macroZoom, 12],
  ['Macro 12 switched to Regular', L.withPlateScale({ plateScale: 'macro', macroZoom: 12 }, 'regular').macroZoom, 1.5],
];
const engineOff = engine.filter(([, got, want]) => Math.abs(got - want) > 1e-9);
check('2d. Macro\'s 1..2 is the engine\'s 8x..16x and Regular\'s is 1x..2x, the switch keeps the zoom inside the mode, and nothing rides past a mode\'s ends',
  engineOff.length === 0, engineOff.length ? engineOff.map(([n, g, w]) => `${n}: ${g} (${w} wanted)`).join(', ') : engine.map(([n, g]) => `${n} ${g}`).join(', '));
// The owner's mapping for looks saved before the two scales (12-22): at or
// under 2x a look is Regular at its zoom, past 2x it is Macro at a eighth of
// it, held to 1..2. Read through the code that loads them, not plateScale.ts
// alone, so a save path that skipped the mapping shows here.
const legacy = [[1, 'regular', 1, 1], [1.6, 'regular', 1.6, 1.6], [3.5, 'macro', 1, 8], [16, 'macro', 2, 16]];
const read = (load) => legacy.map(([mz, scale, z, engineZ]) => {
  const s = load({ macroZoom: mz, macroMode: mz > 1.05 });
  return { mz, scale, z, engineZ, got: [L.plateScaleOf(s), L.scaleZoomOf(s), s.macroZoom] };
});
const say = (rows) => rows.map((r) => `${r.mz}x → ${r.got[0]} ${r.got[1]} (engine ${r.got[2]}; ${r.scale} ${r.z} wanted)`).join(', ');
const mapped = (rows) => rows.every((r) => r.got[0] === r.scale && Math.abs(r.got[1] - r.z) < 1e-9 && Math.abs(r.got[2] - r.engineZ) < 1e-9);
const saved = read((raw) => L.cleanSettings(raw)), shipped = read((raw) => L.lookOf(raw));
check('2e. a look saved before the two scales loads where the owner said: 1x and 1.6x as Regular 1 and 1.6, 3.5x and 16x as Macro 1 and 2',
  mapped(saved), say(saved));
check('2f. and a built-in look the same way, through lookOf', mapped(shipped), say(shipped));
const named = L.lookOf({ plateScale: 'regular', macroZoom: 2, macroMode: true });
check('2g. a look that names its scale keeps it: Regular at 2x stays Regular at 2x',
  L.plateScaleOf(named) === 'regular' && named.macroZoom === 2, `${named.plateScale} ${named.macroZoom}`);

// ── 3. The arrows ──────────────────────────────────────────────────────
const mid = { x: 0.5, y: 0.5 };
const tap4 = L.panAim(mid, { dx: 1, dy: 0 }, 4).x - 0.5, tap8 = L.panAim(mid, { dx: 1, dy: 0 }, 8).x - 0.5;
const shift4 = L.panAim(mid, { dx: 1, dy: 0 }, 4, { big: true }).x - 0.5, held4 = L.panAim(mid, { dx: 1, dy: 0 }, 4, { repeat: true }).x - 0.5;
check('3a. a tap moves a quarter of the frame, and the frame\'s share holds at any zoom (8x is half of 4x)',
  Math.abs(tap4 - (2 / 3) / 4 / 4) < 1e-9 && Math.abs(tap8 * 2 - tap4) < 1e-9, `${tap4.toFixed(4)} at 4x, ${tap8.toFixed(4)} at 8x`);
check('3b. Shift moves a whole frame, and a held key is much slower than a tap', Math.abs(shift4 - (2 / 3) / 4) < 1e-9 && held4 < tap4 / 5, `${shift4.toFixed(4)}, held ${held4.toFixed(4)}`);
const edge = L.panAim({ x: 0.99, y: 0.01 }, { dx: 1, dy: -1 }, 2, { big: true });
check('3c. the aim stays on the plate', edge.x === 1 && edge.y === 0, `${edge.x}, ${edge.y}`);
check('3d. up is up and down is down: the aim\'s y grows downward, as the plate\'s uv does', L.panAim(mid, { dx: 0, dy: -1 }, 4).y < 0.5 && L.panAim(mid, { dx: 0, dy: 1 }, 4).y > 0.5);
const press = (key, cur, extra = {}) => {
  const got = { zoom: [], aim: [], prevented: false };
  L.macroKey({ key, repeat: false, shiftKey: false, preventDefault: () => { got.prevented = true; }, ...extra }, cur, { macroCentre: () => ({ x: 0.2, y: 0.8 }) },
    (d) => got.zoom.push(d), (x, y) => got.aim.push([x, y]));
  return got;
};
const inHold = { macroZoom: 4, macroCamera: 'hold', macroAimX: 0.5, macroAimY: 0.5 };
const right = press('ArrowRight', inHold), up = press('ArrowUp', inHold);
check('3e. an arrow with the closeup in pans the aim by a tap and keeps the page from scrolling',
  right.aim.length === 1 && Math.abs(right.aim[0][0] - 0.5 - tap4) < 1e-9 && right.aim[0][1] === 0.5 && right.prevented && up.aim[0][1] < 0.5);
check('3f. with the plate at 1x the arrows do nothing and are left to the page', (() => { const g = press('ArrowLeft', { ...inHold, macroZoom: 1 }); return g.aim.length === 0 && !g.prevented; })());
check('3g. in Follow or Auto a pan starts from where the camera is looking, not the stored aim', (() => { const g = press('ArrowRight', { ...inHold, macroCamera: 'follow' }); return Math.abs(g.aim[0][0] - 0.2 - tap4) < 1e-9 && Math.abs(g.aim[0][1] - 0.8) < 1e-9; })());
check('3h. + and - still zoom', press('+', inHold).zoom[0] === 1 && press('=', inHold).zoom[0] === 1 && press('-', inHold).zoom[0] === -1 && press('_', inHold).zoom[0] === -1);
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
check('3i. the app hands its keys to macroKey with the settings, the visualizer, the zoom and the aim',
  /macroKey\(e, settingsRef\.current, visualizerRef\.current, zoomMacro, aimMacro\)/.test(app));

// ── 4. Music Sync's label ──────────────────────────────────────────────
const song = (sway, sync) => {
  const f = field(), c = new L.MacroCamera(), EVERY = 30, shots = [];
  for (let i = 0; i < FPS * 12; i++) {
    const since = (i % EVERY) * DT;
    shots.push(c.update(f, DT, { ...base, mode: 'hold', aimX: 0.5, zoom: 6, sync, sway, beat: i % EVERY === 0, bass: 0.9 * Math.exp(-since / 0.25),
      treble: 0.85 * Math.exp(-((i % 15) * DT) / 0.12), energy: 0.7 }));
  }
  return shots;
};
const diff = (a, b) => a.reduce((m, s, i) => Math.max(m, Math.abs(s.cx - b[i].cx), Math.abs(s.cy - b[i].cy), Math.abs(s.zoom - b[i].zoom)), 0);
const still = diff(song(0, 0), song(0, 1)), swayed = diff(song(1, 0), song(1, 1));
check('4a. Hold at Frame Sway 0: Music Sync 0 and 1 give the same shot, frame for frame', still === 0, `max difference ${still}`);
check('4b. with Frame Sway up they do not (so the slider is live there, and the panel must not grey it)', swayed > 0.001, `max difference ${swayed.toFixed(4)}`);
const panel = readFileSync(new URL('../src/components/settings/LookSections.tsx', import.meta.url), 'utf8');
check('4c. the panel greys Music Sync in Hold and Follow with Frame Sway at 0, naming why',
  /disabled=\{\(settings\.macroCamera \?\? 'hold'\) !== 'auto' && \(settings\.frameSway \?\? 0\) <= 0\.001 && 'needs Frame Sway'\}\s+label="Music Sync"/.test(panel));

// ── 5. The phone's remote ──────────────────────────────────────────────
const remote = readFileSync(new URL('../src/components/RemoteControl.tsx', import.meta.url), 'utf8');
check('5. the remote has Chase Speed with the closeup\'s other sliders', /<Slider label="Chase Speed" field="macroChase"/.test(remote));

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length} of ${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
