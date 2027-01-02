#!/usr/bin/env node
/**
 * Night: the gel and the grey glass over the lens (PLAN 62-3): `npm run nightlamp`.
 *
 * What was asked (the owner, 2026-12-27): "the visuals are really bright and
 * fun colors. I love them. However, imagine a dark club or living room at
 * night." One dial that makes any look a night look, and the bright look back
 * exactly when it is off.
 *
 * It could go wrong quietly in four ways, so each has its line. The dial could
 * change the bright picture (off must be the plate to the byte that a build
 * without a word of this draws). It could warm by a tint somebody liked and
 * not by a lamp (the colour is worked out here again, from Planck's law and
 * the eye's curves out of a different file). It could leave the logo at full,
 * the brightest thing in a dark room. And it could wear off at the first look
 * change, or be moved by the music.
 *
 *   A. The law, in plain Node. The light left on white, the gel's colour
 *      against a blackbody's, that nothing is ever brighter for it, that a
 *      look already warm is moved only what is left of the way.
 *   B. The room's setting. A look change and a Back keep it, the sound and
 *      Evolve cannot reach it, and the two looks lit by their own light are
 *      shown as they are made.
 *   C. The plate (the lab, the real shaders): off to the byte, on as the law
 *      says at every pixel, by Classic light and Physical, through the camera
 *      and the effects' chain, and over the logo.
 *
 * `--fault=tint` (a grey glass and no gel), `--fault=bright` (a gel that
 * keeps its red at full), `--fault=under` (the glass under the logo, not over
 * it) and `--fault=chain` (the chain's finish without it) must each go red.
 * `--node` stops before the lab.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const FAULT = process.argv.find((a) => a.startsWith('--fault='))?.slice(8) ?? '';
if (FAULT && !['tint', 'bright', 'under', 'chain'].includes(FAULT)) throw new Error(`nightlamp: no fault called ${FAULT}`);
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const done = () => { const good = results.filter(Boolean).length; console.log(`\n${good}/${results.length} ok`); process.exit(good === results.length ? 0 : 1); };

const lawsOut = `node_modules/.cache/nightlamp-laws-${process.pid}.mjs`;
await build({
  stdin: {
    contents: `export * from './src/lib/nightLamp.ts'; export { lampTint, warmthKelvin, LAMP_WARMTH_MAX } from './src/lib/lampKelvin.ts';
      export { cie, planck } from './src/lib/filmTable.ts'; export { PRESETS } from './src/presets.ts'; export { DEFAULT_SETTINGS } from './src/types.ts';
      export { RIG_KEYS, SETUP_KEYS, isRoomKey, targetLook } from './src/lib/lookFade.ts'; export { DRIFTABLE } from './src/lib/drift.ts';
      export { soundMappable, LEARNABLE_SETTINGS } from './src/lib/midi.ts'; export { PATCH_TARGETS } from './src/lib/sceneMap.ts';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
(await import('node:fs')).rmSync(lawsOut, { force: true });
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const f3 = (a) => a.map((v) => v.toFixed(3)).join(', ');
/** The law under test, with the fault asked for in it. */
const glass = (n, w = 0) => {
  const g = L.nightGlass(n, w);
  if (n > 0 && FAULT === 'tint') return Array(3).fill(3 ** -n);
  if (n > 0 && FAULT === 'bright') return g.map((v) => v / g[0]);
  return g;
};

// ── A. The law ─────────────────────────────────────────────────────
{
  const STEPS = Array.from({ length: 41 }, (_, i) => i / 20), WARM = [0, 0.5, 1, 2, L.LAMP_WARMTH_MAX];
  // Each look's own white, which is what its Lamp Warmth makes of white.
  let off = 0;
  for (const w of WARM) for (const n of STEPS) { const t = L.lampTint(w), g = glass(n, w); off = Math.max(off, Math.abs(luma(t.map((v, c) => v * g[c])) / luma(t) * 3 ** n - 1)); }
  check('white is left a third of its light at 1 and a ninth at 2, in even steps between, on any lamp', off < 1e-6, `${(100 * luma(glass(1))).toFixed(1)}% and ${(100 * luma(glass(2))).toFixed(1)}%; off the law by at most ${off.toExponential(1)} over ${WARM.length * STEPS.length} settings`);

  /*
    The colour, from the other file's Planck and eye (lib/filmTable.ts): the
    gel's square is the whole shift from the neutral lamp to the flame, since
    it is laid half as thick (Beer's law).
  */
  const body = (K) => { const x = [0, 0, 0]; for (let nm = 380; nm <= 780; nm += 5) { const p = L.planck(nm, K), e = L.cie(nm); for (let q = 0; q < 3; q++) x[q] += p * e[q]; } return [3.2406 * x[0] - 1.5372 * x[1] - 0.4986 * x[2], -0.9689 * x[0] + 1.8758 * x[1] + 0.0415 * x[2], 0.0557 * x[0] - 0.204 * x[1] + 1.057 * x[2]]; };
  const shift = (from, to) => { const a = body(from), b = body(to), s = b.map((v, c) => Math.max(0, v / a[c])); return [s[1] / s[0], s[2] / s[0]]; };
  const gel = (n, w = 0) => { const g = glass(n, w); return [(g[1] / g[0]) ** 2, (g[2] / g[0]) ** 2]; };
  const one = gel(1), flame = shift(6500, 2200), two = gel(2), coal = shift(6500, 1650);
  check('its colour at 1 is half a gel to a flame at 2200 K, and at 2 to an ember at 1650 K', Math.abs(one[0] / flame[0] - 1) < 0.1 && Math.abs(one[1] - flame[1]) < 0.01 && Math.abs(two[0] / coal[0] - 1) < 0.15 && Math.abs(two[1] - coal[1]) < 0.01,
    `the whole gel's green and blue for each part of red: ${f3(one)} (a blackbody ${f3(flame)}), ${f3(two)} (${f3(coal)}); white in light at 1: ${f3(glass(1))}`);

  let rise = 0, jump = 0, top = 0;
  for (const w of WARM) for (let i = 1; i < STEPS.length; i++) {
    const a = glass(STEPS[i - 1], w), b = glass(STEPS[i], w);
    for (let c = 0; c < 3; c++) { rise = Math.max(rise, b[c] - a[c]); top = Math.max(top, b[c]); }
    jump = Math.max(jump, luma(a) ** (1 / 2.2) - luma(b) ** (1 / 2.2));
  }
  check('no colour is ever brighter for it, and no step of the dial jumps', rise <= 0 && top < 1 && jump < 0.03, `each step takes from red, green and blue alike or leaves them, the most any keeps is ${(100 * top).toFixed(1)}%, the largest step ${(100 * jump).toFixed(1)}% of white as shown`);

  // A halogen look goes to the same flame, and so is moved less than a plain one.
  const warm = L.LAMP_WARMTH_MAX, k0 = L.warmthKelvin(warm), h = gel(1, warm), left = shift(k0, 2200);
  check('a look already on a halogen is moved only what is left of the way to the flame', Math.abs(h[0] / left[0] - 1) < 0.1 && Math.abs(h[1] - left[1]) < 0.02 && h[1] > 2 * one[1],
    `from ${k0.toFixed(0)} K: green and blue for each part of red ${f3(h)} (a blackbody ${f3(left)}), a plain look's ${f3(one)}`);
  check('off is no glass at all', glass(0).every((v) => v === 1) && L.nightGain({}).every((v) => v === 1) && L.nightReadout(0) === 'Off' && L.nightReadout(1) === '2200 K · 33%', `reads "${L.nightReadout(0)}", "${L.nightReadout(1)}", "${L.nightReadout(2)}"`);
}

// ── B. The room's setting ──────────────────────────────────────────
{
  const on = { ...L.DEFAULT_SETTINGS, night: 1 };
  const lost = L.PRESETS.filter((p) => L.targetLook(on, p.settings).night !== 1).map((p) => p.id);
  check('every shipped look laid with Night on leaves it on', lost.length === 0 && L.PRESETS.length > 50 && L.RIG_KEYS.has('night') && L.SETUP_KEYS.has('night') && L.isRoomKey('night'), `${L.PRESETS.length} looks${lost.length ? `, lost by ${lost.join(', ')}` : ''}; a Back leaves it too`);
  const learn = L.LEARNABLE_SETTINGS.find((s) => s.key === 'night');
  check('a controller can learn it, and the sound and Evolve cannot reach it', learn?.max === L.NIGHT_MAX && learn.min === 0 && !L.soundMappable('night') && !L.DRIFTABLE.includes('night') && !L.PATCH_TARGETS.some((t) => t.key === 'night'), 'none of the sound\'s targets or Evolve\'s dials is it');
  // Through the look change, so a look is asked as the app lays it.
  const kept = L.PRESETS.filter((p) => L.nightOn(L.targetLook(on, p.settings)) < 1);
  const same = kept.filter((p) => L.nightGain(L.targetLook(on, p.settings)).every((v) => v === 1));
  check('Glow Ink, Embers, Edge Light and Night Rings, lit by their own light, are shown as they are made, and every other look is a night look', same.map((p) => p.id).sort().join() === 'edge-light,embers,glow-ink,night-rings' && kept.length === same.length, `left alone: ${same.map((p) => p.name).join(', ')}; part way: ${kept.filter((p) => !same.includes(p)).map((p) => p.name).join(', ') || 'none'}`);
}
if (process.argv.includes('--node')) done();

// ── C. The plate ───────────────────────────────────────────────────
const { openLab } = await import('./lab.mjs');
const NIGHT = ' * U.nightLamp;';
const cut = new Set();
/** The finish with one thing about Night changed; a rewrite that finds nothing to change is an error, not a pass. */
const rewrite = (name, file, from, to) => ({
  name,
  setup(b) {
    b.onLoad({ filter: file }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const was = readFileSync(a.path, 'utf8'), now = was.replace(from, to);
      if (now === was) throw new Error(`nightlamp: ${name} found nothing to change in ${a.path}`);
      cut.add(name);
      return { contents: now, loader: 'ts' };
    });
  },
});
const FINISH = /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]finish\.ts$/;
const BEFORE = rewrite('before-night', FINISH, NIGHT, ';');
const FAULTS = {
  under: rewrite('under-the-logo', FINISH, `markLayer(color * U.dimmer, uvScreen, U.markOn, markTex)${NIGHT}`, 'markLayer(color * U.dimmer * U.nightLamp, uvScreen, U.markOn, markTex);'),
  chain: rewrite('chain-without', /src[\\/]gpu[\\/]post\.ts$/, 'view.nightLamp?.[0] ?? 1, view.nightLamp?.[1] ?? 1, view.nightLamp?.[2] ?? 1', '1, 1, 1'),
};
const scene = async ({ full, warm }) => {
  const SIZE = 320, cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
  const logo = new OffscreenCanvas(64, 64), g = logo.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  await lab.create(256);
  // Six dyes over the dish, a full screen of colour and clear lamp between, from pale to nearly black.
  const pools = [[0.3, 0.35, [0.05, 0.6, 1.6]], [0.5, 0.35, [1.6, 0.3, 0.05]], [0.7, 0.35, [0.3, 1.5, 0.2]], [0.3, 0.65, [2.5, 2.4, 2.2]], [0.5, 0.65, [1.4, 1.1, 0.1]], [0.7, 0.65, [0.1, 0.2, 0.9]]];
  for (const [x, y, abs] of pools) lab.dyeDisc(x, y, 0.085, abs, 0.6);
  lab.flush(); await lab.step(2);
  const LOGO = { markMix: 1, markX: 0.5, markY: 0.5, markScale: 0.2 };
  const WAYS = {
    'Classic light': [{}, cam], 'Physical light': [{ lightModel: 1 }, cam], 'a halogen look': [{ lampWarmth: warm }, cam],
    'the effects\' chain': [{}, { ...cam, chain: true }], 'the camera, Physical': [{ camera: 1, lightModel: 1 }, { ...cam, chain: { sensor: true, grain: false } }],
    'the logo over it': [LOGO, { ...cam, mark: logo }],
  };
  const out = {};
  for (const [name, [set, c]] of Object.entries(WAYS)) {
    const shot = async (more) => new Uint8ClampedArray(await lab.render(SIZE, { lampGround: 1, ...set, ...more }, c));
    const off = await shot({ night: 0 });
    out[name] = { hash: hash(off) };
    if (!full) continue;
    out[name].on = {};
    for (const n of [0.5, 1, 2]) {
      const on = await shot({ night: n });
      // By what each pixel was, so the law can be asked at every brightness: the mean of what it became, and how many.
      const by = [0, 1, 2].map(() => Array.from({ length: 256 }, () => [0, 0]));
      let brighter = 0;
      for (let i = 0; i < off.length; i += 4) for (let q = 0; q < 3; q++) { const b = by[q][off[i + q]]; b[0] += on[i + q]; b[1]++; if (on[i + q] > off[i + q] + 1) brighter++; }
      const k = 4 * (SIZE / 2 + (SIZE / 2) * SIZE);
      out[name].on[n] = { by: by.map((h) => h.map(([s, m]) => [m ? s / m : 0, m])), brighter, mid: [[...off.slice(k, k + 3)], [...on.slice(k, k + 3)]] };
    }
  }
  if (full) {
    const own = async (set) => { const a = await lab.render(SIZE, { lampGround: 1, ...set, night: 0 }, cam), b = await lab.render(SIZE, { lampGround: 1, ...set, night: 2 }, cam); const p = new Uint8ClampedArray(a); let top = 0; for (let i = 0; i < p.length; i += 4) top = Math.max(top, p[i], p[i + 1], p[i + 2]); return [hash(p), hash(new Uint8ClampedArray(b)), top]; };
    // Level dye shows nothing to a lamp at the side, and black is black at any Night: the drop is what there is to dim.
    lab.solver().addMix(0.5, 0.5, 0.06, { oil: 1 }); lab.flush(); await lab.step(2);
    out.own = { 'UV Lamp': await own({ uvLamp: 1 }), Firelight: await own({ fireLamp: 1 }), 'Edge Lamps': await own({ edgeLamp: 1 }) };
    // A dish with no activator in the gel is black under Clock Glow at any Night: touch the gel so the wave front is what there is to dim.
    lab.solver().addRxn(0.5, 0.5, 0.04, { bz: 0.9 }); lab.flush(); await lab.step(2, { bzReaction: 0.78 });
    out.own['Clock Glow'] = await own({ clockGlow: 1, bzReaction: 0.78 });
  }
  return out;
};
const run = async (opts, full) => { const { page, close } = await openLab(opts); try { return await page.evaluate(scene, { full, warm: L.LAMP_WARMTH_MAX }); } finally { await close(); } };
// Side by side: each has its own page and its own bundle, and one alone leaves half the machine idle.
const [now, before] = await Promise.all([run(FAULTS[FAULT] ? { plugins: [FAULTS[FAULT]], tag: `night-${FAULT}` } : {}, true), run({ plugins: [BEFORE], tag: 'before-night' }, false)]);
const ways = Object.keys(before);
check('off is the plate to the byte that a build without it draws, every way it is drawn', ways.every((w) => now[w].hash === before[w].hash) && cut.has('before-night') && new Set(ways.map((w) => before[w].hash)).size >= 4,
  `${ways.filter((w) => now[w].hash === before[w].hash).length} of ${ways.length} the same: ${ways.join(', ')}`);
for (const w of ways) {
  let worst = 0, at = '', shades = 0, brighter = 0;
  for (const n of [0.5, 1, 2]) {
    const gain = glass(n, w === 'a halogen look' ? L.LAMP_WARMTH_MAX : 0).map((v) => v ** (1 / 2.2)), on = now[w].on[n];
    brighter += on.brighter;
    // A shade is judged where fifty pixels of it stand, so the dither's level either way averages out. White is the lamp and anything over it, so 255 is asked only under Classic's clamp.
    on.by.forEach((h, c) => h.forEach(([mean, m], v) => { if (m < 50 || v < 3) return; shades++; const d = Math.abs(mean - v * gain[c]); if (d > worst) { worst = d; at = `${'RGB'[c]} ${v} at Night ${n} became ${mean.toFixed(1)}, the law ${(v * gain[c]).toFixed(1)}`; } }));
  }
  check(`on, every shade is the law's: ${w}`, worst < 1.2 && shades > 60 && brighter === 0, `${shades} shades, off by at most ${worst.toFixed(2)} of 255 (${at}); ${brighter} pixels brighter`);
}
const logo = now['the logo over it'].on[1].mid;
check('and a white logo is a night\'s white too', logo[0].every((v) => v > 250) && Math.abs(luma(logo[1].map((v) => (v / 255) ** 2.2)) - 1 / 3) < 0.02, `${logo[0].join(',')} becomes ${logo[1].join(',')}, ${(100 * luma(logo[1].map((v) => (v / 255) ** 2.2))).toFixed(0)}% of its light`);
check('a dish lit by the black light, by the fire, from its sides or by its own clock is the same bytes at Night 2', Object.values(now.own).every(([a, b, top]) => a === b && top > 60) && now.own['UV Lamp'][0] !== now.own.Firelight[0], Object.entries(now.own).map(([k, [a, b, top]]) => `${k} ${a.toString(16)} ${b.toString(16)}, its brightest ${top}`).join('; '));
done();
