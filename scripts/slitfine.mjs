#!/usr/bin/env node
/**
 * The slit-scan tunnel's near wall keeps a fine stripe a stripe (PLAN 50l-4;
 * src/gpu/wgsl/slitScan.ts; `npm run slitfine`).
 *
 * What was reported: close to the camera the tunnel's wall was drawn in
 * facets. The film the slit exposes is a strip of places round the ring,
 * and the near wall stretches each place over many pixels of the screen: at
 * 1024 places, read with the sampler's straight-line blend, a fine radial
 * line came out as a run of flat-topped steps with corners. The fix was two
 * things, and either alone leaves a fault: the film is 2048 places round
 * (SLIT_WIDE), and it is read through a cubic B-spline across those places
 * (sampleFilmCubicU), which has no corners.
 *
 * What a film of W places does to K stripes round the ring is known: it
 * holds K, and a copy of them at W - K, which the read lets through more or
 * less of. Pick K so that the copy lands on a whole multiple of K and the
 * fault is one line of the stripe's own spectrum, with nothing else there:
 *
 *   - 341 stripes are 3 places each on a 1024 film, whose copy (683) is the
 *     stripe's second harmonic, 6% of the stripe even through the cubic.
 *     On today's film they are 6 places each and the copy is far off.
 *   - 512 stripes are 4 places each on today's film, whose copy (1536) is
 *     the third harmonic: 9% of the stripe through the straight-line blend,
 *     1% through the cubic.
 *
 * So the picture is a fan of stripes, 0.5 + 0.4 sin(K angle), filmed for
 * forty frames through the held tunnel of `npm run cutgels`, and the wall is
 * read along an arc 900 pixels from the middle of a 1920 by 1080 frame (the
 * near wall: a stripe is 10 to 17 pixels there), in eight stretches. In each
 * the stripe's own line is found (the eye drifts, so its place is not known
 * to the pixel), then the harmonic is read as a share of it.
 *
 *   0. the stripes are on the wall: both fans come out with contrast;
 *   1. (the width) 341 stripes keep their second harmonic under 0.015 of
 *      the stripe in every one of the eight stretches (0.003 in the worst
 *      today on software WebGPU);
 *   2. (the read) 512 stripes keep their third harmonic under 0.035 in
 *      every stretch (0.011 in the worst today);
 *   3. the controls: a film 1024 places round fails 1 in every stretch
 *      (0.057 in its best), and the film read with the sampler's straight
 *      line fails 2 in every stretch (0.087 in its best);
 *   4. the film's width is read as a number too. These stripes find a film
 *      1024 places round and no other: one of 1536 puts the copy of 341
 *      stripes at 1195 a turn, far from any harmonic read here, and passes
 *      1 and 2 as 2048 does. So the width the shader is built with is held
 *      at 2048 or more by its own line.
 *
 *   npm run slitfine          (about 2 minutes on software WebGPU)
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';

const W = 1920, H = 1080, FRAMES = 40, ARC = 900, SPAN = Math.PI / 3, STRETCHES = 8;
const WIDTH = { stripes: 341, harmonic: 2, bar: 0.015 }, READ = { stripes: 512, harmonic: 3, bar: 0.035 }, CONTRAST = 15, WIDE_LEAST = 2048;
// The tunnel of cutgels' film checks: held still, the slit halfway out, nothing else in the way.
const HELD = { slitScan: 1, slitShape: 'tunnel', slitSpeed: 1, slitReach: 0, slitAt: 0.5, slitSweep: 0, slitTurn: 0, slitFlash: 0, slitGel: 0, slitShut: 0 };

let failed = 0, lines = 0;
const check = (name, ok, detail) => { lines++; if (!ok) failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name} — ${detail}`); };

/** The faults, written back: each is today's text, found exactly once (scripts/mutants.json holds the same two). */
const FAULTS = {
  narrow: ['export const SLIT_WIDE = 2048, SLIT_ROWS = 2048;', 'export const SLIT_WIDE = 1024, SLIT_ROWS = 2048;'],
  straight: ['    c += sampleFilmCubicU(u, (row + 0.5) / ROWS);', '    c += textureSampleLevel(film, samp, vec2f(u, (row + 0.5) / ROWS), 0.0).rgb;'],
};
function faulty(key) {
  const [find, replace] = FAULTS[key], made = { n: 0 };
  return {
    made,
    plugin: {
      name: `fault-${key}`,
      setup(b) {
        b.onLoad({ filter: /wgsl[\\/]slitScan\.ts$/ }, (a) => {
          const s = readFileSync(a.path, 'utf8');
          if (s.split(find).length !== 2) throw new Error(`slitfine: the ${key} control found its text ${s.split(find).length - 1} times`);
          made.n++;
          return { contents: s.replace(find, replace), loader: 'ts' };
        });
      },
    },
  };
}

/** Film a fan of `stripes` through the tunnel and read the near wall: the stripe's strength and each stretch's harmonic as a share of it. */
async function wall(lab, stripes, harmonic) {
  const packed = await lab.page.evaluate(async ({ W, H, FRAMES, HELD, stripes }) => {
    const L = window.gelLab, pic = `vec3f(0.5 + 0.4 * sin(atan2(p.y, p.x) * ${stripes}.0))`;
    L.cut();
    for (let i = 0; i < FRAMES; i++) await L.frame(W, H, HELD, { seconds: i / 60, pic }, false);
    const px = await L.frame(W, H, HELD, { seconds: FRAMES / 60, pic });
    let t = '';
    for (let i = 0; i < px.length; i += 8192) t += String.fromCharCode(...px.subarray(i, i + 8192));
    return { data: btoa(t), errors: L.errors() };
  }, { W, H, FRAMES, HELD, stripes });
  if (packed.errors.length) throw new Error(`slitfine: the page said ${packed.errors[0]}`);
  const px = Buffer.from(packed.data, 'base64');
  const green = (i, j) => px[(Math.min(W - 1, i) + Math.min(H - 1, j) * W) * 4 + 1];
  const at = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; return (green(i, j) * (1 - fx) + green(i + 1, j) * fx) * (1 - fy) + (green(i, j + 1) * (1 - fx) + green(i + 1, j + 1) * fx) * fy; };
  // Half a pixel a step along the arc, on the frame's right where 900 pixels out is still in it.
  const n = Math.round(ARC * SPAN / 0.5), v = [];
  for (let i = 0; i < n; i++) { const th = -SPAN / 2 + (i + 0.5) / n * SPAN; v.push(at(W / 2 - 0.5 + Math.cos(th) * ARC, H / 2 - 0.5 + Math.sin(th) * ARC)); }
  const len = Math.floor(n / STRETCHES), shares = [], strengths = [];
  for (let k = 0; k < STRETCHES; k++) {
    const seg = v.slice(k * len, (k + 1) * len), mean = seg.reduce((x, y) => x + y, 0) / len;
    // A line's strength in this stretch, under a Hann window, at `f` turns of phase round the whole ring.
    const line = (f) => {
      let s = 0, c = 0, sum = 0;
      for (let i = 0; i < len; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / len), ph = f * (i / n) * SPAN; s += w * (seg[i] - mean) * Math.sin(ph); c += w * (seg[i] - mean) * Math.cos(ph); sum += w; }
      return 2 * Math.hypot(s, c) / sum;
    };
    let strength = 0, own = 0;
    for (let f = stripes * 0.8; f <= stripes * 1.2; f += stripes * 0.002) { const a = line(f); if (a > strength) { strength = a; own = f; } }
    strengths.push(strength);
    shares.push(line(harmonic * own) / Math.max(strength, 1e-6));
  }
  shares.sort((x, y) => x - y);
  return { strength: Math.min(...strengths), share: shares[STRETCHES >> 1], least: shares[0], most: shares[STRETCHES - 1] };
}
const says = (r, m) => `${m.stripes} stripes: harmonic ${m.harmonic} is ${r.least.toFixed(4)} to ${r.most.toFixed(4)} of the stripe over ${STRETCHES} stretches (${r.share.toFixed(4)} in the middle one), the stripe ${r.strength.toFixed(1)} of 255 strong`;

async function film(plugins, tag, measures) {
  const lab = await openLab({ entry: 'scripts/cutgels-entry.ts', plugins, tag });
  try { const out = []; for (const m of measures) out.push(await wall(lab, m.stripes, m.harmonic)); return out; } finally { await lab.close(); }
}

try {
  const [width, read] = await film([], 'today', [WIDTH, READ]);
  check('slitfine 0: both fans of stripes are on the near wall', width.strength > CONTRAST && read.strength > CONTRAST, `the ${WIDTH.stripes} stripes ${width.strength.toFixed(1)} of 255 strong, the ${READ.stripes} ${read.strength.toFixed(1)}`);
  check(`slitfine 1: the film is wide enough (${WIDTH.stripes} stripes keep harmonic ${WIDTH.harmonic} under ${WIDTH.bar} in every stretch)`, width.strength > CONTRAST && width.most < WIDTH.bar, says(width, WIDTH));
  check(`slitfine 2: the film is read without corners (${READ.stripes} stripes keep harmonic ${READ.harmonic} under ${READ.bar} in every stretch)`, read.strength > CONTRAST && read.most < READ.bar, says(read, READ));
  const narrow = faulty('narrow'), [was] = await film([narrow.plugin], 'narrow', [WIDTH]);
  const straight = faulty('straight'), [blend] = await film([straight.plugin], 'straight', [READ]);
  check('slitfine 3: the controls, a film 1024 places round and a film read in straight lines, fail 1 and 2 in every stretch',
    narrow.made.n === 1 && straight.made.n === 1 && was.strength > CONTRAST && was.least >= WIDTH.bar && blend.strength > CONTRAST && blend.least >= READ.bar,
    narrow.made.n !== 1 || straight.made.n !== 1 ? `the controls' edits were made ${narrow.made.n} and ${straight.made.n} times` : `narrow: ${says(was, WIDTH)}; straight: ${says(blend, READ)}`);
  // The width the film is built with, from its own line: the stripes above tell 1024 from 2048 and nothing between.
  const built = Number(/export const SLIT_WIDE = (\d+)/.exec(readFileSync('src/gpu/wgsl/slitScan.ts', 'utf8'))?.[1]);
  check(`slitfine 4: the film is built ${WIDE_LEAST} places round or more`, built >= WIDE_LEAST, Number.isFinite(built) ? `SLIT_WIDE is ${built}` : 'SLIT_WIDE is not a number on its line any more');
} catch (e) {
  check('slitfine ran', false, String(e?.stack ?? e).split('\n').slice(0, 3).join(' | '));
}
console.log(failed ? `\n${failed} of ${lines} FAILED` : `\nall ${lines} hold`);
process.exit(failed ? 1 : 0);
