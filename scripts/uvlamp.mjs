#!/usr/bin/env node
/**
 * The black light and the dyes that glow in it (PLAN 62-1): `npm run uvlamp`.
 *
 * What was asked (the owner, 2026-12-27): looks for a dark club and a living
 * room at night, one of them glowing ink in black. A picture of that is easy to
 * paint (raise the saturation, drop the floor) and wrong in a way anyone who
 * has stood under a black light sees: the yellow bottle glows GREEN, the pink
 * one orange, the cyan one blue, clear water is black, and a deep pool of pink
 * turns redder because it swallows its own yellow. So this holds the plate to
 * measured spectra, not to a mood:
 *
 *   A. The law, in numbers (node). The shader runs on six wavelength bands
 *      (lib/blackLight.ts). They are worked out here again from the measured
 *      tables (lib/inkSpectraData.ts) and must equal the numbers shipped; and
 *      over 400 random layers of the three inks the bands' glow is within a
 *      tenth of the full 241-wavelength sum (`inkLight`, which `npm run
 *      blacklight` holds to the physics). Three bands read 39% off at worst and
 *      four 9%, so a cheaper or a painted model fails here.
 *
 *   B. Off is off (the lab, the real shaders). UV Lamp 0 is the plate to the
 *      byte that a control build draws with every line of the black light taken out.
 *
 *   C. The plate glows what the law says. Four pools (yellow, pink, cyan, grey)
 *      are photographed under the white lamp, their absorbance read off that
 *      picture, and the law's glow for that absorbance compared with the picture
 *      under UV Lamp 1: so the colour and the level both have to be right, end
 *      to end, and neither can be a tint. Clear water and grey stay black.
 *
 *   D. Two plates. The same pools with a back plate glow no differently where
 *      the back dish is clear, and a back pool under a clear front one shows its glow.
 *
 *   E. Past one tube a deep pool keeps its colour: at 3 no pool goes white.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

// ── A. The law ─────────────────────────────────────────────────────
const lawsOut = 'node_modules/.cache/uvlamp-laws.mjs';
await build({
  stdin: { contents: "export * from './src/lib/blackLight.ts'; export { inkLight } from './src/lib/inkSpectra.ts'; export { INK_SPECTRA_DATA } from './src/lib/inkSpectraData.ts'; export { cie, planck } from './src/lib/filmTable.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
const INKS = ['fluorescein', 'rhodamineB', 'quinine'];
const NM = Array.from({ length: 241 }, (_, i) => 300 + 2 * i);
{
  const data = INKS.map((k) => L.INK_SPECTRA_DATA[k]);
  // The tables' molar absorption (per M per cm, base ten) as an amount: 1e-5 M cm, natural log.
  const per = (ink, i) => data[ink].abs[i] * Math.LN10 * 1e-5 * L.AMOUNT_PER_ABS[ink];
  const line = NM.map((nm) => Math.exp(-0.5 * ((nm - L.UV_NM) / (L.UV_WIDTH / 2.3548)) ** 2));
  const lineSum = line.reduce((a, v) => a + v, 0);
  const uv = INKS.map((_, k) => line.reduce((a, g, i) => a + g * per(k, i), 0) / lineSum);
  // A watt at a wavelength as linear sRGB, on the scale where the 5500 K lamp is (1, 1, 1).
  let white = [0, 0, 0], power = 0;
  for (const nm of NM) { if (nm < 380) continue; const p = L.planck(nm, 5500), x = L.cie(nm); white = white.map((v, q) => v + p * x[q]); power += p; }
  const to = [0.9505 / white[0], 1 / white[1], 1.089 / white[2]];
  const rgbOf = (nm) => { const [x, y, z] = L.cie(nm).map((v, q) => v * to[q] * power); return [3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.204 * y + 1.057 * z]; };
  const ems = data.map((d) => d.ems), total = ems.map((e) => e.reduce((a, v) => a + v, 0));
  let worstAbs = 0, worstLight = 0;
  for (let b = 0; b < L.BAND_EDGES.length - 1; b++) {
    const inBand = NM.map((nm, i) => [nm, i]).filter(([nm]) => nm >= L.BAND_EDGES[b] && nm < L.BAND_EDGES[b + 1]);
    const weight = (i) => ems.reduce((a, e, k) => a + e[i] / total[k], 0);
    const sum = inBand.reduce((a, [, i]) => a + weight(i), 0);
    INKS.forEach((_, k) => {
      const took = inBand.reduce((a, [, i]) => a + weight(i) * per(k, i), 0) / sum;
      worstAbs = Math.max(worstAbs, Math.abs(took - L.BAND_ABS[k][b]));
      for (let c = 0; c < 3; c++) {
        const gives = inBand.reduce((a, [nm, i]) => a + ems[k][i] / total[k] * data[k].quantumYield * 0.5 * L.UV_NM / nm * rgbOf(nm)[c], 0);
        worstLight = Math.max(worstLight, Math.abs(gives - L.BAND_LIGHT[k][b][c]));
      }
    });
  }
  const worstUv = Math.max(...uv.map((v, k) => Math.abs(v - L.UV_ABS[k])));
  check('the bands shipped are the measured tables\', worked out again', worstAbs < 2e-3 && worstLight < 2e-3 && worstUv < 2e-3,
    `off by at most ${worstAbs.toFixed(4)} in what they take, ${worstLight.toFixed(4)} in what they give, ${worstUv.toFixed(4)} at the tube`);

  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let worst = 0, at = null;
  for (let n = 0; n < 400; n++) {
    const on = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1]][n % 6];
    const inks = on.map((o) => o ? 0.05 * 120 ** rnd() : 0);
    const full = L.inkLight(Object.fromEntries(INKS.map((k, q) => [k, inks[q] * L.AMOUNT_PER_ABS[q]])), { nm: L.UV_NM, width: L.UV_WIDTH }).glow.map((v) => Math.max(0, v));
    // Red, green, blue absorbance is the inks backwards: the brightener takes red, the pink green, the yellow blue.
    const ours = L.blackLight([inks[2], inks[1], inks[0]]).glow;
    const e = Math.max(...full.map((v, c) => Math.abs(v - ours[c]))) / (Math.max(...full) + 0.002);
    if (e > worst) { worst = e; at = inks; }
  }
  check('its glow is within a tenth of the full spectrum\'s over 400 random layers', worst < 0.1, `worst ${(100 * worst).toFixed(1)}% at inks ${at.map((v) => v.toFixed(2))}`);
  const soot = L.blackLight([1, 1, 1]), clear = L.blackLight([0, 0, 0]);
  check('soot and clear water give no light, and soot stops the tube', Math.max(...soot.glow, ...clear.glow) === 0 && clear.left === 1 && Math.abs(soot.left - Math.exp(-1)) < 1e-9);
}

// ── B-E. The real shaders ──────────────────────────────────────────
/** The plate with every line of the black light taken out: what UV Lamp 0 must draw to the byte. */
let cut = 0;
const BEFORE = {
  name: 'before-uv-lamp',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/](display|layer0|layer1|shared|detail)\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const lines = readFileSync(a.path, 'utf8').split('\n');
      const out = lines.filter((l) => !/^\s*if \(U\.uvLamp > 0\.001\) \{.*\}\s*(\/\/.*)?$/.test(l)).map((l) => l.replace(' || U.uvLamp > 0.001', ''));
      cut += lines.length - out.length + lines.filter((l) => l.includes(' || U.uvLamp > 0.001')).length;
      if (/U\.uvLamp/.test(out.join('\n'))) throw new Error(`uvlamp: the control left a line of the black light in ${a.path}`);
      return { contents: out.join('\n'), loader: 'ts' };
    });
  },
};
const POOLS = [
  { name: 'yellow', at: [0.32, 0.32], abs: [0.03, 0.08, 1.2] },
  { name: 'pink', at: [0.68, 0.32], abs: [0.05, 1.2, 0.05] },
  { name: 'cyan', at: [0.32, 0.68], abs: [1.2, 0.15, 0.05] },
  { name: 'grey', at: [0.68, 0.68], abs: [0.8, 0.8, 0.8] },
];
const scene = async ({ pools, amount, full }) => {
  const SIZE = 400, N = 256;
  const cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
  // Saturation is the operator's grade over the finished picture: at 1, so what is read is the light.
  const shot = async (set, c = cam) => new Uint8ClampedArray(await lab.render(SIZE, { lampGround: 1, saturationBoost: 1, ...set }, c));
  // The dish's y runs up and the picture's down.
  const mean = (p, [u, v], r = 5) => {
    const s = [0, 0, 0]; let n = 0;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const k = 4 * (Math.round(u * SIZE) + i + (Math.round((1 - v) * SIZE) + j) * SIZE); for (let c = 0; c < 3; c++) s[c] += p[k + c]; n++; }
    return s.map((x) => x / n);
  };
  const read = (p) => ({ pools: pools.map((q) => mean(p, q.at)), clear: mean(p, [0.5, 0.5]) });
  await lab.create(N);
  const water = full ? read(await shot({})) : null;
  for (const q of pools) lab.dyeDisc(q.at[0], q.at[1], 0.11, q.abs, amount);
  lab.flush(); await lab.step(2);
  const off = await shot({ uvLamp: 0 });
  const back = { ...cam, backPlate: true, backRotation: Math.PI / 4 };
  const off2 = await shot({ uvLamp: 0, layerCount: 2 }, back);
  const hashes = [hash(off), hash(off2)];
  if (!full) return { hashes };
  const on = await shot({ uvLamp: 1 });
  /*
    The back plate is the same dish turned an eighth, so its pools stand on the
    axes where the front one is clear: 0.5 ± 0.2546 along x and y.
  */
  const two = await shot({ uvLamp: 1, layerCount: 2 }, back);
  const d = Math.hypot(0.18, 0.18);
  return {
    hashes, water, off: read(off), on: read(on), two: read(two),
    axes: [[0.5 - d, 0.5], [0.5 + d, 0.5], [0.5, 0.5 - d], [0.5, 0.5 + d]].map((at) => mean(two, at)),
    three: read(await shot({ uvLamp: 3 })),
    half: read(await shot({ uvLamp: 0.5 })),
  };
};
const run = async (opts, args) => {
  const { page, close } = await openLab(opts);
  try { return await page.evaluate(scene, { pools: POOLS, amount: 0.15, ...args }); } finally { await close(); }
};
const [out, before] = await Promise.all([run({}, { full: true }), run({ plugins: [BEFORE], tag: 'before-uv-lamp' }, { full: false })]);
const lin = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const f = (a) => a.map((v) => v.toFixed(0)).join(',');
if (process.env.UVLAMP_RAW) console.log(JSON.stringify(out));
check('UV Lamp 0 is the plate to the byte without the black light, one plate and two', out.hashes[0] === before.hashes[0] && out.hashes[1] === before.hashes[1] && cut >= 5,
  `now ${out.hashes.map((h) => h.toString(16))}, before ${before.hashes.map((h) => h.toString(16))}, ${cut} lines cut`);
POOLS.forEach((pool, k) => {
  // The plate writes light with a 2.2 power, so that is how its absorbance is read back.
  const abs = out.off.pools[k].map((v, c) => Math.max(0, -Math.log(Math.max(v, 1) / out.water.pools[k][c]) * 2.2));
  const m = L.blackLight(abs);
  const light = m.glow.map((v, c) => v * L.UV_EXPOSURE + L.UV_LEAK[c] * m.left);
  // Past 0.7 the plate holds the brightest channel under white and keeps the colour (plateBlackLight.ts).
  const top = Math.max(...light), held = top > 0.7 ? 0.7 + 0.3 * (1 - Math.exp(-(top - 0.7) / 0.3)) : top;
  const want = light.map((v) => v * held / top);
  const got = out.on.pools[k].map(lin);
  const off = Math.max(...want.map((v, c) => Math.abs(v - got[c])));
  check(`the ${pool.name} pool glows what the law says of its own absorbance`, off < 0.01 + 0.1 * Math.max(...want),
    `took ${abs.map((v) => v.toFixed(2))}; law ${want.map((v) => v.toFixed(3))}, plate ${got.map((v) => v.toFixed(3))} (levels ${f(out.on.pools[k])})`);
});
const [y, p, c, g] = out.on.pools;
// In light, not in display levels: the ratios are the dyes' own.
const [yl, pl, cl] = [y, p, c].map((a) => a.map(lin));
check('yellow glows green, pink orange, cyan blue', yl[1] > 0.2 && yl[1] > 2 * yl[0] && yl[1] > 10 * yl[2] && pl[0] > 0.2 && pl[0] > 1.3 * pl[1] && pl[1] > 5 * pl[2] && cl[2] > 0.2 && cl[2] > 3 * cl[1] && cl[1] > cl[0],
  `in light: yellow ${yl.map((v) => v.toFixed(2))}; pink ${pl.map((v) => v.toFixed(2))}; cyan ${cl.map((v) => v.toFixed(2))}`);
check('clear water and soot stay black', Math.max(...out.on.clear) < 20 && Math.max(...g) < 20 && Math.min(...out.off.clear) > 150, `clear ${f(out.on.clear)}, soot ${f(g)}; under the white lamp clear reads ${f(out.off.clear)}`);
check('a back pool under clear water shows its glow', out.axes.filter((a) => Math.max(...a) > 60).length >= 3, `the four back pools ${out.axes.map(f).join(' | ')}`);
check('and a clear back dish leaves the front pools as they were', out.on.pools.every((a, k) => a.every((v, q) => Math.abs(v - out.two.pools[k][q]) < 12)), `front pools ${out.two.pools.map(f).join(' | ')}`);
const hue = (a) => { const top = Math.max(...a.map(lin)); return a.map((v) => lin(v) / top); };
check('three tubes are brighter and no pool goes white', out.three.pools.slice(0, 3).every((a, k) => Math.max(...a) > Math.max(...out.on.pools[k]) && Math.max(...a) <= 255 && hue(a).every((v, q) => Math.abs(v - hue(out.on.pools[k])[q]) < 0.05)),
  out.three.pools.map(f).join(' | '));
check('half way is both lamps at half', Math.abs(lin(out.half.clear[1]) - 0.5 * lin(out.off.clear[1])) < 0.03, `clear water ${f(out.half.clear)} of ${f(out.off.clear)}`);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} ok`);
process.exit(failed.length ? 1 : 0);
