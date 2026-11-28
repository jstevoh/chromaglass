#!/usr/bin/env node
/**
 * The ring light round the lens, reflected in the ferrofluid's domes
 * (PLAN 9e-2, src/gpu/wgsl/ringLight.ts): the laws, on the CPU.
 *
 *   npm run ringlight      (node only, under a second)
 *
 * The plate drew each dome's top light as an overhead light about 75° across,
 * which whitened the ridges' crests end to end at the liquid's real onset. It
 * is now the reflection of a macro ring light, an annulus of directions round
 * the lens's axis, and each pixel takes the share of its own normals that
 * land on that annulus. What is asserted here is the optics the shader's
 * numbers come from, each against something worked out another way:
 *
 *   1. the leans at which the surface reflects the ring's inner and outer
 *      edges up the axis are the mirror law's, checked by tracing the ray
 *      (Snell at the water's flat top, a mirror at the tipped surface, back
 *      out along the axis) rather than by the formula that made them;
 *   2. a pixel whose normals all face straight up shows the lens and is
 *      black, one whose normals all land on the ring is full, and one tipped
 *      past the ring is black: a point on a peak, not the whole top;
 *   3. a pixel at a sharp top, whose normals spread past the ring, sends the
 *      ring's share of them (the annulus's area over the spread's disc,
 *      worked out in closed form), clipped at full by the exposure; and the
 *      sharper the top, the less it sends, as a smaller mirror would;
 *   4. the shader's WGSL carries the same constants as these laws.
 *
 * The picture side (what the plate draws on the domes the solver raises) is
 * `npm run spikes`, lines 3 and 3b.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

const out = 'node_modules/.cache/ringlight-laws.mjs';
await build({
  stdin: { contents: "export * from './src/gpu/wgsl/ringLight.ts'; export { pupilPass } from './src/gpu/wgsl/lampField.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${out}`).href);
const lit = (lean, spread) => L.ringLit(lean, spread, L.pupilPass);

// 1. Trace a ray from the ring's edge (diameter D at RING_DISTANCE_CM) down
// to a surface at the axis, bend it at the water's flat top, reflect it off
// a surface whose normal leans by `lean`, and ask how far off the vertical
// it leaves: zero means it goes back up the lens's axis.
{
  const trace = (diameterCm, lean) => {
    const th = Math.atan(diameterCm / 2 / L.RING_DISTANCE_CM);
    // Down and inward in air, in the plane of the ring's edge and the axis.
    let d = [-Math.sin(th), -Math.cos(th)];
    // Snell at a flat surface (normal up): the tangential part shrinks by n.
    const tx = d[0] / L.RING_N_WATER; d = [tx, -Math.sqrt(1 - tx * tx)];
    // The mirror, its normal tipped toward the ring by atan(lean).
    const a = Math.atan(lean), nrm = [Math.sin(a), Math.cos(a)];
    const k = 2 * (d[0] * nrm[0] + d[1] * nrm[1]);
    const r = [d[0] - k * nrm[0], d[1] - k * nrm[1]];
    return Math.atan2(r[0], r[1]);   // 0 = straight up
  };
  const offIn = trace(L.RING_INNER_CM, L.RING_LEAN_IN), offOut = trace(L.RING_OUTER_CM, L.RING_LEAN_OUT);
  // The control: the lean the old light was full under misses the axis.
  const offOld = trace(L.RING_OUTER_CM, 0.1);
  check('the surface sends the ring\'s edges back up the lens\'s axis at the leans the shader uses',
    Math.abs(offIn) < 1e-9 && Math.abs(offOut) < 1e-9 && Math.abs(offOld) > 0.01
      && L.RING_LEAN_IN > 0.035 && L.RING_LEAN_IN < 0.045 && L.RING_LEAN_OUT > 0.07 && L.RING_LEAN_OUT < 0.078,
    `lean ${L.RING_LEAN_IN.toFixed(4)} (lens barrel ${L.RING_INNER_CM} cm) to ${L.RING_LEAN_OUT.toFixed(4)} (ring ${L.RING_OUTER_CM} cm) at ${L.RING_DISTANCE_CM} cm; traced back ${offIn.toExponential(1)} and ${offOut.toExponential(1)} rad off the axis, against ${offOld.toFixed(3)} at the old light's 0.1`);
}

// 2. Sharp pixels: lean known exactly (a spread of a hair).
{
  const s = 1e-3, mid = (L.RING_LEAN_IN + L.RING_LEAN_OUT) / 2;
  const flat = lit(0, s), on = lit(mid, s), past = lit(1.3 * L.RING_LEAN_OUT, s), inside = lit(0.8 * L.RING_LEAN_IN, s);
  check('a pixel facing straight up shows the lens (black), one on the ring is full, one past it black',
    flat === 0 && inside === 0 && on === 1 && past === 0,
    `lean 0: ${flat}, 0.8 of the barrel's: ${inside}, mid-ring: ${on}, 1.3 of the ring's: ${past}`);
}

// 3. A sharp top: lean 0 at the pixel's centre, normals spread over a disc
// of radius s. The share on the ring is (b² − a²) / s² once s passes b.
{
  const a = L.RING_LEAN_IN, b = L.RING_LEAN_OUT;
  const rows = [0.08, 0.15, 0.3, 0.6].map((s) => ({ s, got: lit(0, s), want: Math.min(1, (b * b - a * a) / (s * s) * L.RING_EXPOSURE) }));
  const close = rows.every((r) => Math.abs(r.got - r.want) < 1e-3);
  const falls = rows.every((r, i) => i === 0 || r.got <= rows[i - 1].got) && rows[3].got < 0.2;
  // And a pixel just past the ring's outer edge, 0.7 of its spread beyond
  // it: only a sliver of its normals reach back onto the ring, the segment
  // of a disc cut 0.7 of the radius from its centre (the ring's edge nearly
  // straight across so small a disc), times the exposure.
  const part = lit(b + 0.007, 0.01);
  const seg = (Math.acos(0.7) - 0.7 * Math.sqrt(1 - 0.49)) / Math.PI * L.RING_EXPOSURE;
  check('a sharp top sends the ring\'s share of its normals, clipped at full, less the sharper it is',
    close && falls && rows[0].got === 1 && Math.abs(part - seg) < 0.02,
    rows.map((r) => `spread ${r.s}: ${r.got.toFixed(3)} (closed form ${r.want.toFixed(3)})`).join(', ') + `; just past the ring's edge: ${part.toFixed(3)} (a disc's segment ${seg.toFixed(3)})`);
}

// 4. The shader carries the same numbers.
{
  const w = L.RING_LIGHT_WGSL;
  const has = (v) => w.includes(v.toFixed(6));
  check('the shader\'s ringLit carries the laws\' constants',
    has(L.RING_LEAN_IN) && has(L.RING_LEAN_OUT) && has(L.RING_EXPOSURE) && /fn ringLit\(/.test(w) && /fn ringTop\(/.test(w));
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} ok`);
process.exit(failed ? 1 : 0);
