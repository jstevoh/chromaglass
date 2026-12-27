#!/usr/bin/env node
/**
 * The lamps round the dish, and the drum's torch (PLAN 62-4): `npm run edgelight`.
 *
 * What was asked, for a dark room: black drops and bubbles lit from the side,
 * so only their rims show, and a drum that sends one ring of light round one
 * rim. Three things can go wrong with that. The dish can be lit, so the picture
 * is a dim plate and not rims on black. The light can be painted: an outline
 * drawn round every drop looks the same on both sides, where a lamp at one side
 * lights oil on the side away from it and air on the side facing it. And the
 * music can flash the room. So this looks for all three.
 *
 *   A. The song (lib/edgeLamp.ts and engine/frame/edgelight.ts, in Node). Loud
 *      music walks the lamps round faster than quiet, and a part that comes
 *      forward takes light from the others and adds none. No thirtieth of a
 *      second of a loud song moves the picture by 2% of white. A drum's torch
 *      goes once round one rim and to a new rim the next time, and lights the
 *      other rims next to nothing. The same at 30, 60 and 120 frames a second.
 *
 *   B. The plate (the lab, the real shaders). At 0 it is, to the byte, what a
 *      build without a line of this draws. With one lamp at the right, level
 *      water and the level middle of an oil drop are exactly black; the oil's
 *      left rim shines and its right one is black; a bubble's right wall shines.
 *      Turned round to the left, all three change sides. With the three lamps
 *      a dish of drops and bubbles reads 3 to 10% of white, and one drum, drawn
 *      frame by frame, is a light that runs once round one bubble.
 *
 * `--fault=strobe` (the lamps on the kick), `--fault=deaf` (they walk on a
 * timer), `--fault=stuck` (the torch goes to the same rim every time) and
 * `--fault=flood` (a torch with no hood, held high) must each go red.
 * `--node` stops before the lab.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const FAULT = process.argv.find((a) => a.startsWith('--fault='))?.slice(8) ?? '';
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

const lawsOut = `node_modules/.cache/edgelight-laws-${process.pid}.mjs`;
await build({
  stdin: { contents: "export * from './src/lib/edgeLamp.ts'; export { makeEdgeWalk } from './src/engine/frame/edgelight.ts'; export { pupilPass, BUBBLE_NA } from './src/lib/bubbleOptics.ts'; export { LAMP_SLANT, LAMP_SPAN } from './src/gpu/wgsl/plateEdgeLight.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
(await import('node:fs')).rmSync(lawsOut, { force: true });
const encode = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// ── The dish: rims of every size, with the same dice every run ─────
const SIZE = 192;
let q = 7; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
const BUBBLES = [];
// None touching another: two bubbles that touch are one bubble within the second.
while (BUBBLES.length < 24) {
  const b = { x: (0.22 + 0.56 * R()) * SIZE, y: (0.32 + 0.36 * R()) * SIZE, r: (0.006 + 0.02 * R() * R()) * SIZE };
  if (BUBBLES.every((o) => Math.hypot(o.x - b.x, o.y - b.y) > o.r + b.r + 0.008 * SIZE)) BUBBLES.push(b);
}

/**
 * How bright each rim is as shown, 0 to 1, worked out here from the lamps and
 * the lens alone: thirty-two places round it, each at four slopes, a lamp seen
 * where its disc and the lens's overlap. The picture is these over black, so
 * their mean is the picture's times the share of it that is rims. `into` is each
 * place by itself, thirty-two to a rim.
 */
const PLACES = 32;
const rimsOf = (e, into) => {
  let all = 0;
  BUBBLES.forEach((b, n) => {
    let sum = 0;
    for (let k = 0; k < PLACES; k++) {
      let here = 0;
      const a = k * 2 * Math.PI / PLACES, dx = Math.cos(a), dy = Math.sin(a), px = b.x / SIZE + dx * b.r / SIZE, py = b.y / SIZE + dy * b.r / SIZE;
      for (const bend of [0.8, 1.6, 2.4, 3.2]) {
        const c = [0, 0, 0];
        for (let i = 0; i < L.EDGE_LIGHTS; i++) {
          const o = i * 4, tx = e.at[o] - px, ty = e.at[o + 1] - py, far2 = tx * tx + ty * ty, s = 1 + far2 / Math.max(e.at[o + 2] ** 2, 1e-6);
          if (!(e.light[o] + e.light[o + 1] + e.light[o + 2] > 0)) continue;
          const along = (tx * dx + ty * dy) / Math.sqrt(Math.max(far2, 1e-12));
          const w = L.LAMP_SPAN ** 2 * L.pupilPass(Math.sqrt(Math.max(0, L.LAMP_SLANT ** 2 - 2 * L.LAMP_SLANT * along * bend + bend * bend)), L.LAMP_SPAN) / (s * (e.at[o + 3] ? s : 1));
          for (let q = 0; q < 3; q++) c[q] += e.light[o + q] * w;
        }
        const top = Math.max(...c), h = top > 0.7 ? (0.7 + 0.3 * (1 - Math.exp(-(top - 0.7) / 0.3))) / top : 1;
        here += luma(encode(c[0] * h), encode(c[1] * h), encode(c[2] * h)) / 4;
      }
      if (into) into[n * PLACES + k] = here;
      sum += here / PLACES;
    }
    all += sum;
  });
  return all / BUBBLES.length;
};

// ── The song: half a minute quiet, half a minute loud; a kick on one and three, a snare on two and four ──
const QUIET = 30, END = 60, BEAT = 60 / 122, SHOT = { cx: 0.5, cy: 0.5, zoom: 1 }, CANVAS = { width: 1600, height: 900 };
const onset = () => ({ at: null, last: 0, strength: 0 });
/** The song played through the engine's own walk, at `fps`. `every(e, t, i)` is called with each frame. */
const play = (fps, every, { from = 0, to = END, drums = true, loudFrom = QUIET, drive = 0.6, tilt = null } = {}) => {
  const e = L.edgeLamp(), walk = L.makeEdgeWalk(e), onsets = { kick: onset(), snare: onset() };
  const settings = { edgeLamp: 1, audioImpact: drive };
  let beatWas = -1;
  for (let i = 0; i < Math.round((to - from) * fps); i++) {
    const t = from + i / fps, n = Math.floor(t / BEAT + 1e-6), kick = Math.exp(-(t - n * BEAT) * 10), loud = t >= loudFrom ? 1 : 0.3;
    if (drums && n !== beatWas && n > 0) { const o = n % 2 ? onsets.snare : onsets.kick; o.at = n * BEAT; o.last = 0.5 + 0.5 * loud; }
    beatWas = n;
    const part = tilt ?? [0.4 + 0.5 * kick, 0.5 + 0.2 * Math.sin(t * 1.7), 0.35 + 0.4 * kick];
    // As the ear hands them over: `levels01` divides by 70.
    const audio = { bass: 70 * loud * part[0], mid: 70 * loud * part[1], treble: 70 * loud * part[2], energy: loud * 0.6, features: { onsets } };
    if (FAULT === 'deaf') audio.bass = audio.mid = audio.treble = 21;
    if (FAULT === 'stuck') e.rim.fill(-1), e.dice = 48271;
    walk(settings, audio, 1 / fps, SHOT, 0, CANVAS, BUBBLES, [], SIZE);
    if (FAULT === 'strobe') for (let k = 0; k < 12; k++) e.light[k] *= 0.3 + loud * kick;
    if (FAULT === 'flood') for (const o of [12, 16]) { e.at[o + 2] = 0.5; e.at[o + 3] = 0; }
    every?.(e, t, i);
  }
  return e;
};

// ── A. The song ────────────────────────────────────────────────────
{
  /** How far each lamp walks over ten seconds, radians, without its turns lost. */
  const walked = (a, b) => { const sum = [0, 0, 0]; let was = null; play(30, (e, t) => { if (was && t >= a && t < b) for (let i = 0; i < 3; i++) { let d = e.angle[i] - was[i]; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); sum[i] += Math.abs(d); } was = [...e.angle]; }, { to: b }); return sum; };
  const quiet = walked(15, 25), loud = walked(45, 55);
  check('loud music walks every lamp round faster than quiet', loud.every((v, i) => v > 1.5 * quiet[i]), `degrees in ten seconds: quiet ${quiet.map((v) => (v * 57.3).toFixed(0)).join(', ')}, loud ${loud.map((v) => (v * 57.3).toFixed(0)).join(', ')}`);

  // A part that comes forward, held: whose light it is, and how much there is of it all together.
  const share = (tilt) => { const e = play(30, null, { to: 8, loudFrom: 0, drums: false, tilt }); const p = [0, 1, 2].map((i) => Math.max(e.light[i * 4], e.light[i * 4 + 1], e.light[i * 4 + 2])); return { p, all: p.reduce((a, v, i) => a + v / [1, 0.85, 1][i], 0) }; };
  const low = share([1, 0.1, 0.1]), high = share([0.1, 0.1, 1]), none = share([0, 0, 0]);
  check('the bass takes the light for its own lamp and the treble for its own', low.p[0] > 1.8 * high.p[0] && high.p[2] > 1.8 * low.p[2], `the bass's lamp gives ${low.p[0].toFixed(2)} in a bass passage and ${high.p[0].toFixed(2)} in a bright one, the treble's ${low.p[2].toFixed(2)} and ${high.p[2].toFixed(2)}`);
  check('and there is no more light for it', Math.abs(low.all / none.all - 1) < 0.01 && Math.abs(high.all / none.all - 1) < 0.01, `all three lamps together ${low.all.toFixed(3)} and ${high.all.toFixed(3)}, against ${none.all.toFixed(3)} with silence`);

  /*
    The flash. The rims' mean over a loud stretch, drums and all, two frames of
    sixty apart. A night look's picture is at most a tenth of white, so a change
    in the rims' mean is that share of a tenth, at the most the limit allows.
  */
  const m = []; play(60, (e, t) => { if (t >= 40 && t < 56) m.push(rimsOf(e)); }, { to: 56 });
  const mid = m.reduce((a, v) => a + v, 0) / m.length; let most = 0;
  for (let i = 2; i < m.length; i++) most = Math.max(most, Math.abs(m[i] - m[i - 2]));
  check('no thirtieth of a second of a loud song moves the whole picture by 2% of white', most / mid * 0.1 < 0.02, `the rims' light moves by at most ${(100 * most / mid).toFixed(1)}% of itself, ${(10 * most / mid).toFixed(2)}% of white on a picture at a tenth of white`);
}
/** Every torch of a stretch of song: which rim it went to, how far round it went, and the most it added at any place on each rim. */
const torches = [];
{
  let on = null; const now = new Float64Array(BUBBLES.length * PLACES), was = new Float64Array(BUBBLES.length * PLACES);
  play(60, (e, t) => {
    for (let j = 0; j < 2; j++) {
      const o = (L.EDGE_LAMPS + j) * 4, lit = e.light[o + 1], started = e.since[j] >= 0 && e.since[j] < 1.5 / 60;
      if (started) { on = { j, n: BUBBLES.indexOf(e.on[j]), turned: 0, a: null, gain: new Float64Array(BUBBLES.length) }; torches.push(on); }
      const T = torches.findLast((x) => x.j === j);
      if (!T || !(lit > 0)) continue;
      const a = Math.atan2(e.at[o + 1] - e.rim[j * 3 + 1], e.at[o] - e.rim[j * 3]);
      if (T.a !== null && e.since[j] <= L.TURN_S + 1e-6) { let d = a - T.a; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); T.turned += d; }
      T.a = a;
      // This torch alone, over the lamps as they stand.
      rimsOf({ at: e.at, light: Float32Array.from(e.light, (v, k) => (k >= 12 ? 0 : v)) }, was);
      rimsOf({ at: e.at, light: Float32Array.from(e.light, (v, k) => (k >= 12 && Math.floor(k / 4) !== 3 + j ? 0 : v)) }, now);
      for (let k = 0; k < now.length; k++) { const n = Math.floor(k / PLACES); T.gain[n] = Math.max(T.gain[n], now[k] - was[k]); }
    }
  }, { from: 0, to: 14, loudFrom: 0 });
  torches.pop(); // the last may be cut short
  const turns = torches.map((T) => Math.abs(T.turned) / (2 * Math.PI));
  check('every drum swings its torch once round one rim', torches.length >= 24 && torches.every((T) => T.n >= 0) && Math.min(...turns) > 0.85 && Math.max(...turns) < 1.05, `${torches.length} drums, ${Math.min(...turns).toFixed(2)} to ${Math.max(...turns).toFixed(2)} of a turn each`);
  const same = torches.filter((T, i) => i && torches[i - 1].n === T.n).length, places = new Set(torches.map((T) => T.n)).size;
  check('and the next one goes to another rim', same === 0 && places >= 8, `${same} of ${torches.length} went back to the rim before, ${places} rims of ${BUBBLES.length} in all`);
  const own = torches.map((T) => T.gain[T.n]), rest = torches.map((T) => { const x = [...T.gain]; x.splice(T.n, 1); return x.reduce((a, v) => a + v, 0) / x.length; });
  const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  check('it is that rim\'s light and next to nobody else\'s', Math.min(...own) > 0.15 && avg(rest) < 0.1 * avg(own), `the wall it passes brightens by ${(100 * avg(own)).toFixed(0)}% of white (${(100 * Math.min(...own)).toFixed(0)}% for the least drum), the other rims by ${(100 * avg(rest)).toFixed(1)}% at their brightest`);
  let any = 0; play(60, (e) => { any += e.light[13] + e.light[17]; }, { to: 6, loudFrom: 0, drive: 0 });
  check('with Sound Drive at 0 no torch is lit', any === 0);
}
{
  // Where the lamps are and what the torches give, every half second, at three frame rates.
  const at = (fps) => {
    const out = [], arcs = [0, 1].map(() => ({ light: 0, turn: 0, a: null }));
    play(fps, (e, t, i) => {
      if (i % (fps / 2) === fps / 2 - 1) out.push([...e.angle]);
      arcs.forEach((T, j) => {
        const o = (L.EDGE_LAMPS + j) * 4; T.light += e.light[o + 1] / fps;
        const a = e.light[o + 1] > 0 ? Math.atan2(e.at[o + 1] - e.rim[j * 3 + 1], e.at[o] - e.rim[j * 3]) : null;
        if (a !== null && T.a !== null && e.since[j] > 1.5 / fps) { let d = a - T.a; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); T.turn += Math.abs(d) / (2 * Math.PI); }
        T.a = a;
      });
    }, { to: 45 });
    return Object.assign(out, { arcs });
  };
  const [a, b, c] = [30, 60, 120].map(at); let most = 0;
  b.forEach((v, k) => v.forEach((x, i) => { for (const o of [a[k][i], c[k][i]]) { let d = o - x; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); most = Math.max(most, Math.abs(d)); } }));
  check('30, 60 and 120 frames a second walk alike', most < 0.05, `the lamps are at most ${(most * 57.3).toFixed(2)} degrees apart in 45 seconds`);
  const apart = (of) => Math.max(...[0, 1].flatMap((j) => [a, c].map((x) => Math.abs(of(x.arcs[j]) / of(b.arcs[j]) - 1))));
  const lit = apart((T) => T.light), gone = apart((T) => T.turn);
  check('and swing their torches alike', lit < 0.08 && gone < 0.1, `the light they give is within ${(100 * lit).toFixed(1)}% and the way they go within ${(100 * gone).toFixed(1)}%`);
}
{
  // The fewest rims there can be, and a closeup of a full dish, whose whole frame is a few rims wide: a drum is still seen.
  const drums = (rims, zoom) => {
    const e = L.edgeLamp(); e.view.zoom = zoom; let lit = 0;
    for (let n = 0; n < 24; n++) { if (L.swingTorch(e, n % 2, 1, rims, [], SIZE)) lit++; for (let i = 0; i < 40; i++) L.stepEdge(e, 1 / 60, null, SIZE); }
    return lit;
  };
  const mid = [{ x: 0.5 * SIZE, y: 0.5 * SIZE, r: 0.02 * SIZE }, { x: 0.55 * SIZE, y: 0.5 * SIZE, r: 0.015 * SIZE }];
  const got = [['one bubble', drums(mid.slice(0, 1), 1)], ['two', drums(mid, 1)], ['a closeup at 4', drums(mid, 4)], ['no bubble', drums([], 1)]];
  check('a dish with one rim still answers every drum, and one with none stays dark', got[0][1] === 24 && got[1][1] === 24 && got[2][1] === 24 && got[3][1] === 0, `of 24 drums: ${got.map(([k, v]) => `${k} ${v}`).join(', ')}`);
  // The dial taken to 0 in the middle of a turn and brought back: the old drum is over.
  const e = L.edgeLamp(), walk = L.makeEdgeWalk(e), go = (dial) => walk({ edgeLamp: dial, audioImpact: 0.6 }, null, 1 / 60, SHOT, 0, CANVAS, mid, [], SIZE);
  go(1); L.swingTorch(e, 0, 1, mid, [], SIZE); for (let i = 0; i < 6; i++) go(1);
  const before = e.light[13]; go(0); go(1);
  check('a dial at 0 puts the torches down', before > 0.1 && e.light[13] === 0, `the torch gave ${before.toFixed(2)} before and ${e.light[13].toFixed(2)} when the dial came back`);
}

const done = () => { const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} ok`); process.exit(bad.length ? 1 : 0); };
if (FAULT || process.argv.includes('--node')) done();

// ── B. The plate ───────────────────────────────────────────────────
const { openLab } = await import('./lab.mjs');
let cut = 0;
/** The plate with every line of the side lamps taken out: what the dial at 0 must draw to the byte. */
const BEFORE = {
  name: 'before-edgelight',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/](display|layer0|detail|derive|bubblesDrops)\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const was = readFileSync(a.path, 'utf8');
      let out = was
        // The blocks, by their own indent to the brace that closes them, and the one-line one.
        .replace(/^([ \t]*)if \(U\.edgeLamp > 0\.001[^\n]*\{\n(?:(?!\1\}\n)[^\n]*\n)*\1\}\n/gm, () => { cut++; return ''; })
        .replace(/^[ \t]*if \(U\.edgeLamp > 0\.001\) \{.*\}[ \t]*\n/gm, () => { cut++; return ''; })
        .replaceAll(' || U.edgeLamp > 0.001', () => { cut++; return ''; });
      if (/U\.edgeLamp/.test(out)) throw new Error(`edgelight: the control left a line of it in ${a.path}`);
      return { contents: out, loader: 'ts' };
    });
  },
};
/** One plain white lamp at (x, y), and no other light. */
const one = (x, y) => ({ at: [x, y, L.LAMP_UP, ...new Array(17).fill(0)], light: [3, 3, 3, ...new Array(17).fill(0)] });
// One drum, frame by frame: the lamps held where they are and the kick's torch walked round a bubble by its own law.
const LAID = [[0.32, 0.6, 0.022], [0.44, 0.36, 0.016], [0.6, 0.62, 0.026], [0.68, 0.45, 0.014], [0.5, 0.52, 0.012], [0.37, 0.45, 0.018]];
const swing = (() => {
  const e = L.edgeLamp(), rims = LAID.map(([x, y, r]) => ({ x: x * SIZE, y: y * SIZE, r: r * SIZE })), frames = [];
  // The lamps' own slow walk is left out: over half a second it brightens every rim a little, and the reading is of the torch.
  const T = 4 * 3, keep = () => frames.push({ at: [...(frames[0] ?? e).at.slice(0, T), ...e.at.slice(T)], light: [...(frames[0] ?? e).light.slice(0, T), ...e.light.slice(T)] });
  L.stepEdge(e, 1 / 30, null, SIZE); keep();
  L.swingTorch(e, 0, 1, rims, [], SIZE); const n = rims.indexOf(e.on[0]);
  for (let i = 0; i < 15; i++) { L.stepEdge(e, 1 / 30, null, SIZE); keep(); }
  return { frames, n };
})();
const scene = async ({ SIZE, right, left, LAID, frames, full }) => {
  const PX = 480, cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: LAID.length }, base = { lampGround: 1, oilBodies: 1 };
  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
  const shot = async (set, c = {}) => new Uint8ClampedArray(await lab.render(PX, { ...base, ...set }, { ...cam, ...c }));
  const mean = (p) => { let m = 0; for (let i = 0; i < p.length; i += 4) m += 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]; return m / (255 * PX * PX); };
  await lab.create(SIZE);
  const oil = [0.5, 0.45, 0.07], dye = [0.36, 0.7];
  lab.solver().addMix(oil[0], oil[1], oil[2], { oil: 1 });
  lab.dyeDisc(dye[0], dye[1], 0.05, [0.05, 0.6, 1.6], 0.5);
  lab.flush(); await lab.step(3, { oilTension: 0.9 });
  const list = [LAID.length ? 0.33 : 0, 0.36, 0.028, 1];
  lab.solver().setBubbles(new Float32Array(list), 1, new Float32Array(4)); lab.flush(); await lab.step(1, { oilTension: 0.9 });
  const lone = { bubbles: 1 };
  const off = await shot({ edgeLamp: 0 }, lone);
  const off2 = await shot({ edgeLamp: 0, layerCount: 2, lampGround: 0.4 }, { ...lone, backPlate: true, backRotation: 0.7 });
  const near = await shot({ edgeLamp: 0 }, { ...lone, zoom: 4, macroAmount: 1 });
  const hashes = [hash(off), hash(off2), hash(near)];
  if (!full) return { hashes };
  // A closeup at the dial's first hair: the plate reads its slope another way from there on, and the picture must not jump.
  const hair = await shot({ edgeLamp: 0.002 }, { ...lone, zoom: 4, macroAmount: 1 });
  let jump = 0; for (let i = 0; i < hair.length; i++) jump = Math.max(jump, Math.abs(hair[i] - near[i]));
  // A place in the dish as a place in the picture: the frame shows the dish's middle two thirds, and its rows run down.
  const up = (x, y) => [(0.5 + 1.5 * (x - 0.5)) * PX, (0.5 - 1.5 * (y - 0.5)) * PX];
  /* The brightest channel over a third of a rim, the third that faces `to` radians in the dish. */
  const side = (p, [x, y, r], a0, from, till) => {
    let s = 0, n = 0;
    for (let k = -8; k <= 8; k++) for (let q = from; q <= till; q += 0.04) {
      const a = a0 + k * Math.PI / 24, [i, j] = up(x + r * q * Math.cos(a), y + r * q * Math.sin(a)), o = 4 * (Math.round(i) + Math.round(j) * PX);
      s += Math.max(p[o], p[o + 1], p[o + 2]); n++;
    }
    return s / n;
  };
  const top = (p, x, y, r = 4) => { const [i, j] = up(x, y); let m = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const o = 4 * (Math.round(i) + a + (Math.round(j) + b) * PX); m = Math.max(m, p[o], p[o + 1], p[o + 2]); } return m; };
  const read = (p) => ({ water: Math.max(top(p, 0.72, 0.7, 12), top(p, 0.7, 0.28, 12)), middle: top(p, oil[0], oil[1], 6),
    oil: [side(p, oil, 0, 0.7, 1.3), side(p, oil, Math.PI, 0.7, 1.3)], air: [side(p, [0.33, 0.36, 0.028], 0, 0.8, 1), side(p, [0.33, 0.36, 0.028], Math.PI, 0.8, 1)] });
  const R = read(await shot({ edgeLamp: 1 }, { ...lone, edges: right })), Lf = read(await shot({ edgeLamp: 1 }, { ...lone, edges: left }));
  /* An oil bead, close to, on clear water: a small one, a ball, and one wide enough to lie flat, whose lens pushes nothing sideways and so cannot say which way its middle is. */
  const bead = async (rad, edges) => {
    const f = new lab.BeadField(SIZE); f.beads.push({ age: 5, seed: 0.5, x: 0.72 * SIZE, y: 0.7 * SIZE, r: rad * SIZE }); f.dirty = true;
    const p = await shot({ edgeLamp: 1, beads: 0.8, beadDrops: 0 }, { ...lone, cx: 0.72, cy: 0.7, zoom: 3, edges, beadMask: f });
    const half = (to) => { let s = 0, n = 0; for (let k = -8; k <= 8; k++) for (let q = 0.4; q <= 1; q += 0.04) {
      const a = to + k * Math.PI / 24, w = rad * q * 1.5 * 3 * PX, o = 4 * (Math.round(PX / 2 + w * Math.cos(a)) + Math.round(PX / 2 - w * Math.sin(a)) * PX);
      s += Math.max(p[o], p[o + 1], p[o + 2]); n++; } return s / n; };
    return [half(0), half(Math.PI)];
  };
  const beads = [];
  for (const rad of [0.008, 0.018]) beads.push([rad, await bead(rad, right), await bead(rad, left)]);
  // The dish of drops and bubbles, and one drum on it.
  for (const [x, y, r] of [[0.28, 0.42, 0.04], [0.7, 0.6, 0.05], [0.42, 0.64, 0.045], [0.62, 0.33, 0.035]]) lab.solver().addMix(x, y, r, { oil: 1 });
  lab.solver().setBubbles(new Float32Array(LAID.flatMap((b) => [...b, 1])), LAID.length, new Float32Array(LAID.length * 4)); lab.flush(); await lab.step(2, { oilTension: 0.9 });
  const means = [], arcs = []; let rest = null;
  for (const f of frames) {
    const p = await shot({ edgeLamp: 1 }, { edges: f });
    means.push(mean(p));
    if (!rest) { rest = p; continue; }
    // Where this frame is brighter than the lamps alone: the middle of it, weighed by how much, and how much of it is off the bubble the torch is on.
    let sx = 0, sy = 0, s = 0; const near = new Float64Array(LAID.length + 1);
    for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
      const o = 4 * (i + j * PX), d = p[o + 1] - rest[o + 1]; if (d < 6) continue;
      const x = 0.5 + (i / PX - 0.5) / 1.5, y = 0.5 - (j / PX - 0.5) / 1.5;
      let at = LAID.length; for (let n = 0; n < LAID.length; n++) if (Math.hypot(x - LAID[n][0], y - LAID[n][1]) < LAID[n][2] * 1.1 + 0.004) at = n;
      near[at] += d; if (at < LAID.length) { sx += d * x; sy += d * y; s += d; }
    }
    arcs.push({ x: sx / Math.max(s, 1e-9), y: sy / Math.max(s, 1e-9), s, near: [...near] });
  }
  // The dish as the look fills it, for how dark the room is: nine drops and twenty-six bubbles, laid by a fixed draw.
  let q = 7; const any = () => (q = q * 16807 % 2147483647) / 2147483647;
  await lab.create(SIZE);
  for (let i = 0; i < 9; i++) lab.solver().addMix(0.25 + 0.5 * any(), 0.25 + 0.5 * any(), 0.02 + 0.045 * any(), { oil: 1 });
  lab.flush(); await lab.step(8, { oilTension: 0.9 });
  const many = []; for (let i = 0; i < 26; i++) many.push(0.2 + 0.6 * any(), 0.2 + 0.6 * any(), 0.004 + 0.02 * any() ** 2, 1);
  lab.solver().setBubbles(new Float32Array(many), 26, new Float32Array(26 * 4)); lab.flush(); await lab.step(1, { oilTension: 0.9 });
  const party = mean(await shot({ edgeLamp: 1 }, { bubbles: 26, edges: frames[0] }));
  return { hashes, jump, beads, R, L: Lf, means, arcs, party };
};
const run = async (opts, full) => { const { page, close } = await openLab(opts); try { return await page.evaluate(scene, { SIZE, right: one(1.12, 0.5), left: one(-0.12, 0.5), LAID, frames: swing.frames, full }); } finally { await close(); } };
const [out, before] = await Promise.all([run({}, true), run({ plugins: [BEFORE], tag: 'before-edgelight' }, false)]);
if (process.env.EDGE_RAW) console.log(JSON.stringify(out));
const hex = (h) => h.map((v) => v.toString(16));
check('at 0 it is the plate to the byte without a line of it: one plate, two, and a closeup', out.hashes.every((h, i) => h === before.hashes[i]) && cut >= 7, `now ${hex(out.hashes)}, before ${hex(before.hashes)}, ${cut} pieces cut`);
check('and a closeup does not jump as the dial leaves 0', out.jump <= 6, `at most ${out.jump} of 255 between 0 and 0.002`);
const n0 = (v) => v.toFixed(0), pair = (p) => `right ${n0(p[0])}, left ${n0(p[1])}`;
check('level water and the level middle of a drop are exactly black', [out.R, out.L].every((r) => r.water === 0 && r.middle === 0), `water ${out.R.water} and ${out.L.water}, the drop's middle ${out.R.middle} and ${out.L.middle} of 255`);
check('oil shines on the side away from the lamp', out.R.oil[1] > 40 && out.R.oil[1] > 8 * out.R.oil[0] && out.L.oil[0] > 40 && out.L.oil[0] > 8 * out.L.oil[1], `of 255, lamp at the right: ${pair(out.R.oil)}; at the left: ${pair(out.L.oil)}`);
check('and air on the side facing it', out.R.air[0] > 40 && out.R.air[0] > 4 * out.R.air[1] && out.L.air[1] > 40 && out.L.air[1] > 4 * out.L.air[0], `of 255, lamp at the right: ${pair(out.R.air)}; at the left: ${pair(out.L.air)}`);
check('a small oil bead and a flat one shine on the side away from it, as a drop does', out.beads.every(([, r, l]) => r[1] > 15 && r[1] > 2 * r[0] && l[0] > 15 && l[0] > 2 * l[1]), out.beads.map(([rad, r, l]) => `${rad} across the dish: lamp at the right ${pair(r)}, at the left ${pair(l)}`).join('; '));
check('a dish of drops and bubbles is nearly black', out.party > 0.03 && out.party < 0.10, `mean ${(100 * out.party).toFixed(1)}% of white with nine drops and twenty-six bubbles, ${(100 * out.means[0]).toFixed(1)}% with five and six`);
{
  let most = 0; for (let i = 1; i < out.means.length; i++) most = Math.max(most, Math.abs(out.means[i] - out.means[i - 1]));
  check('a drum moves the whole picture by under 2% of white in a thirtieth of a second', most < 0.02, `at most ${(100 * most).toFixed(2)}%`);
  const lit = out.arcs.filter((a) => a.near[swing.n] > 0.1 * Math.max(...out.arcs.map((b) => b.near[swing.n]))), [bx, by] = LAID[swing.n];
  let turned = 0; lit.forEach((a, i) => { if (!i) return; let d = Math.atan2(a.y - by, a.x - bx) - Math.atan2(lit[i - 1].y - by, lit[i - 1].x - bx); d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); turned += d; });
  const own = out.arcs.reduce((s, a) => s + a.near[swing.n], 0), all = out.arcs.reduce((s, a) => s + a.near.reduce((x, v) => x + v, 0), 0);
  check('and is one light, once round one bubble', lit.length >= 8 && Math.abs(turned) > 0.75 * 2 * Math.PI && Math.abs(turned) < 1.4 * 2 * Math.PI && own > 0.8 * all, `${(Math.abs(turned) / (2 * Math.PI)).toFixed(2)} of a turn over ${lit.length} frames, ${(100 * own / all).toFixed(0)}% of the new light on that bubble`);
}
done();
