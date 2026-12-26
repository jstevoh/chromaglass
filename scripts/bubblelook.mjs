#!/usr/bin/env node
/**
 * A bubble on the plate is a hole in the light, not a donut.
 *
 *   npm run bubblelook      (the lab: any adapter that computes; in Measure's lab part)
 *
 * What was reported (2026-10-19): "They are also sometimes creating a donut
 * shape." Rendered in the lab, every bubble big enough to show its band was a
 * dark ring round a dim disc in the dye's own hue. The projected bubble's
 * middle (wgsl/plate.ts, the Bubbles block) was the dye's normalised hue
 * mixed in at 41 to 77 per cent of full strength, so on the dark ground it was
 * a dye-coloured disc inside a black band, on the lamp ground a tinted disc
 * over a white hole, and in clear water a grey one. All eight clarities did
 * it; the id's clarity only moved the brightness. "Sometimes" was size: a
 * small bubble is a dark disc round a pin-point, and one big enough to show
 * its band is the ring.
 *
 * A slab of air does not tint the light that crosses it: the middle is what
 * the plate would show there with no bubble, and the film on the glass
 * carries at most a tenth of the liquid's hue. So the middle is now the plate
 * under it, which on the dark ground is dark (a hole in the dye, its band
 * widening the hole) and on the lamp ground is the lamp, a bright window.
 *
 * Two labs draw the same plates: the shader as it is, and a control built
 * from it with the old middle put back (CONTROL below, an esbuild plugin that
 * must find its one line once, and a bundle that must differ from the plain
 * one). So every run shows the donut is still there to be found with the old
 * line, rather than a bar that no picture could miss. Asked on five bubbles
 * of 3 to 13 cells the lab lays out in one dye, the real solver cutting the
 * air as the app cuts it (bubbleClear 1), each picture against the same plate
 * with the bubbles' drawing at 0 (the two share a time and a dither):
 *
 *   1. the middle of each bubble, a disc of MID_FRAC of its radius, is the
 *      plate there to within a tenth of it (and DITHER levels for the dither
 *      and the film's own breath), on the dark ground and on the lamp ground
 *      (Lamp Ground 1). The control must be over that on every bubble on the
 *      dark ground, and on the lamp ground somewhere, so the bar is one the
 *      old picture failed
 *   2. the band is kept: on the lamp ground a bubble big enough to show it is
 *      less than BAND_DARK of the plate on its meniscus, tilt 0.4 to 0.55 of
 *      the half gap round the rim (BAND_TILT; 0.8 to 0.95 of the radius
 *      before 38h-18, when the band was drawn from three times the gap),
 *      and the share of the bubble's area that is dark falls as the bubble
 *      grows (a pin-point of a small bubble, a window in a big one)
 *   3. nothing else moved: with the bubbles' drawing at 0, and in the closeup
 *      (Macro 1, which draws the camera's bubble), the pictures are the same
 *      bytes as the control's, so the change is only the projector's middle
 *
 * Since 38h-18 the middle is not the plate under it but the window traced
 * through the meniscus (wgsl/bubbleOptics.ts): the ground the look draws
 * on, the lamp through two faces of air, or black where the dye is the
 * light. Line 1 holds of that as it held of the plate (the hole the air
 * cuts is that ground), and the control is the old donut put in the new
 * line's place.
 *
 * Since 38h-19d the window is the lamp on the dye-as-light ground too, as a
 * pocket in black dye is in every real show filmed (the dye fills the gap
 * and air holds none of it): line 1 there reads the middle against the lamp
 * ground's plate under the same bubble (the lamp through the hole), not the
 * dark hole, and the control's donut must miss that.
 *
 * Printed, not judged: each bubble's middle on both grounds, and the picture
 * of the dye ground with the old middle, for the record.
 */
import { openLab } from './lab.mjs';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 256, SIZE = 640, ZOOM = 1.5;
const CELLS = [3, 4.5, 7, 10, 13];
const MID_FRAC = 0.2, DITHER = 3, BAND_DARK = 0.5, BIG_PX = 50;
/*
  The band is the meniscus, half the gap wide round the rim (38h-18): the
  plate's air reads the real half gap (airHalfGap, wgsl/bubbleOptics.ts),
  a millimetre at rest, where it read the drops' tuned one, three times
  that, and the band was a fifth of a big bubble's radius. Line 2 reads it
  where the meniscus has tipped past the lens's aperture, tilt BAND_TILT,
  placed as dropFlat and dropBand place it (plate/view.ts); the lab's
  glasses are at rest.
*/
const BAND_TILT = [0.4, 0.55];
const LIB = 'node_modules/.cache/bubblelook-dish.mjs';
await build({
  stdin: { contents: "export { DISH_GAP_FIELD_UV, DISH_REST_GAP } from './src/lib/turntable.ts';", resolveDir: fileURLToPath(new URL('..', import.meta.url)), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: fileURLToPath(new URL(`../${LIB}`, import.meta.url)), logLevel: 'warning',
});
const DISH = await import(new URL(`../${LIB}`, import.meta.url).href);
const RHO_UV = 0.5 * DISH.DISH_GAP_FIELD_UV * DISH.DISH_REST_GAP;

/*
  The control: the projected middle as it was, the dye's hue mixed in at
  0.25 + 0.55 clarity. Its one line must be found once; a refactor that
  renames it makes the control throw rather than quietly build the fixed
  shader twice.
*/
// The projector's line as it is now (38h-18): each of the eight supersamples (19ak-59)
// inside the rim is the meniscus traced (wgsl/bubbleOptics.ts). The control
// puts the 2026-10 donut back in its place: the dye's normalised hue mixed in
// at 41 to 77 per cent over the liquid read outside the rim (that read is the
// one the old middle's own decode of the plate became when 38h-16 laid the
// liquid column, so the control needs no second decode of its own).
// Since 38h-16b the line reads liqUse and thrUse: a ball narrower than the
// gap shows the liquid in its own column, a pancake the liquid by its rim.
const NEW_LINE = 'cp += projectorFilm(bubbleLight(sk, ball, liqUse, thrUse, bgColor, lampBg * wetTint) * hotSpot, filmC, filmP, iridP);';
const OLD_LINE = 'cp += mix(mix(bgColor, liqB.rgb, liqB.a), mix(tint, vec3f(1.0), 0.18) * (0.95 + 0.55 * dot(rimCol, vec3f(0.299, 0.587, 0.114))), 0.25 + 0.55 * mix(0.3, 0.95, k1));';
const CONTROL = {
  name: 'dye-middle',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]bubblesDrops\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      let s = readFileSync(a.path, 'utf8');
      const found = s.split(NEW_LINE).length - 1;
      if (found !== 1) throw new Error(`bubblelook: the control found ${found} of 1 "${NEW_LINE}" in wgsl/plate/bubblesDrops.ts`);
      return { contents: s.replace(NEW_LINE, OLD_LINE), loader: 'ts' };
    });
  },
};

const measure = (page) => page.evaluate(async ({ N, SIZE, ZOOM, CELLS, MID_FRAC, BAND_DARK, RHO_UV, BAND_TILT, REST_GAP }) => {
  const PER = SIZE * 1.5 * ZOOM; // pixels per plate uv at this zoom (the frame shows 1/1.5 of the plate)
  const pink = [1.2, 0.3, 0.8];
  // A row of bubbles across the middle, left to right, with a gap of GAP px.
  const GAP = 26;
  const rads = CELLS.map((c) => (c / N) * PER);
  const total = rads.reduce((s, r) => s + 2 * r, 0) + GAP * (CELLS.length - 1);
  let x0 = (SIZE - total) / 2;
  const bubs = CELLS.map((c, i) => {
    const cx = x0 + rads[i]; x0 += 2 * rads[i] + GAP;
    return { cells: c, rad: rads[i], px: cx, py: SIZE / 2, u: 0.5 + (cx - SIZE / 2) / PER, v: 0.5 };
  });
  if (total > SIZE - 20) throw new Error(`bubblelook: the row is ${Math.round(total)} px wide for a ${SIZE} px picture`);

  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) { h ^= p[i]; h = Math.imul(h, 16777619); } return h >>> 0; };
  const lum = (p, k) => 0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2];

  const scene = async (lampGround) => {
    await lab.create(N);
    lab.dyeDisc(0.5, 0.5, 0.33, pink, 1.3);
    lab.flush(); await lab.step(10);
    const list = bubs.flatMap((b) => [b.u, b.v, b.cells / N, 1]);
    // Phases spread so every bubble has its own id, hence its own clarity (k1).
    const fing = bubs.flatMap((_, i) => [0, 0, ((i + 0.5) / bubs.length) * Math.PI * 2 * 0.999, 0]);
    lab.solver().setBubbles(new Float32Array(list), bubs.length, 0.25, new Float32Array(fing));
    await lab.step(2, { bubbleClear: 1 });
    // The glasses at rest under the row, as line 2's band is placed for (the shader reads the gap there, airHalfGap).
    const sq = await lab.squeeze();
    const gapAt = sq ? sq.gap[Math.floor(0.5 * sq.n) * sq.n + Math.floor(0.5 * sq.n)] : NaN;
    if (!(Math.abs(gapAt - REST_GAP) <= 0.1 * REST_GAP)) throw new Error(`bubblelook: the gap under the row reads ${gapAt}, not the rest gap ${REST_GAP}`);
    const view = { zoom: ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5 };
    const grab = async (bubbles, macroAmount = 0) => {
      const p = new Uint8ClampedArray(await lab.render(SIZE, { lampGround, bubbleGlow: 0, bubbleTint: 0 }, { ...view, macroAmount, bubbles }));
      if (p.length !== SIZE * SIZE * 4) throw new Error(`bubblelook: a picture came back ${p.length} bytes, not ${SIZE * SIZE * 4}`);
      return p;
    };
    const on = await grab(0.8), off = await grab(0);
    const closeup = await grab(0.8, 1);
    const rows = bubs.map((b) => {
      // mid: mean per channel of |on - off| over the disc; ref: mean of off there.
      let n = 0; const d = [0, 0, 0], r = [0, 0, 0], o = [0, 0, 0];
      let ringN = 0, ringOn = 0, ringOff = 0, dark = 0, area = 0;
      const R = b.rad;
      const flat = Math.min(0.95, Math.max(0, 1 - RHO_UV / (b.cells / N)));
      const bandLo = flat + BAND_TILT[0] * (1 - flat), bandHi = flat + BAND_TILT[1] * (1 - flat);
      // The dye around the hole, bare of bubbles: 1.25 to 1.6 radii out. The
      // dark ground's "middle is the plate" is 0 against 0 on a plate that
      // has no dye at all, so the plate is shown to be lit round each bubble.
      let haloN = 0, halo = 0;
      for (let y = Math.floor(b.py - 1.6 * R); y <= Math.ceil(b.py + 1.6 * R); y++) for (let x = Math.floor(b.px - 1.6 * R); x <= Math.ceil(b.px + 1.6 * R); x++) {
        const rr = Math.hypot(x + 0.5 - b.px, y + 0.5 - b.py) / R;
        if (rr < 1.25 || rr > 1.6 || x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
        halo += lum(off, 4 * (x + y * SIZE)); haloN++;
      }
      for (let y = Math.floor(b.py - R); y <= Math.ceil(b.py + R); y++) for (let x = Math.floor(b.px - R); x <= Math.ceil(b.px + R); x++) {
        const rr = Math.hypot(x + 0.5 - b.px, y + 0.5 - b.py) / R;
        if (rr > 1 || x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
        const k = 4 * (x + y * SIZE);
        if (rr >= bandLo && rr <= bandHi) { ringN++; ringOn += lum(on, k); ringOff += lum(off, k); }
        if (rr > 0.95) continue;
        area++;
        if (lum(on, k) < BAND_DARK * lum(off, k)) dark++;
        if (rr <= MID_FRAC) { n++; for (let c = 0; c < 3; c++) { d[c] += Math.abs(on[k + c] - off[k + c]); r[c] += off[k + c]; o[c] += on[k + c]; } }
      }
      if (n < 0.6 * Math.PI * (MID_FRAC * R) ** 2 || n < 4) throw new Error(`bubblelook: the middle of the ${b.cells} cell bubble picked ${n} pixels`);
      if (ringN < 20) throw new Error(`bubblelook: the ${b.cells} cell bubble's band picked ${ringN} pixels`);
      const mid = d.map((v) => v / n), ref = r.map((v) => v / n);
      return { cells: b.cells, rad: R, mid, ref, on: o.map((v) => v / n), halo: halo / Math.max(haloN, 1), ring: ringOn / Math.max(ringN, 1) / Math.max(ringOff / Math.max(ringN, 1), 1), darkShare: dark / area };
    });
    return { rows, offHash: hash(off), closeupHash: hash(closeup) };
  };
  return { dark: await scene(0), lamp: await scene(1) };
}, { N, SIZE, ZOOM, CELLS, MID_FRAC, BAND_DARK, RHO_UV, BAND_TILT, REST_GAP: DISH.DISH_REST_GAP });

const plain = await openLab();
let now, then;
try { now = await measure(plain.page); } finally { await plain.close(); }
const control = await openLab({ plugins: [CONTROL], tag: 'dye-middle' });
try {
  if (control.js === plain.js) throw new Error('bubblelook: the control built the same bundle as the plain lab (its edit matched nothing)');
  then = await measure(control.page);
} finally { await control.close(); }

const f = (a) => a.map((v) => v.toFixed(0)).join(',');
for (const [name, r] of [['the shader', now], ['the control (the dye\'s hue in the middle)', then]]) {
  console.log(`   ${name}:`);
  for (const g of ['dark', 'lamp']) for (const b of r[g].rows) {
    console.log(`     ${g === 'dark' ? 'dark ground' : 'lamp ground'}, ${String(b.cells).padStart(4)} cells (${b.rad.toFixed(0)} px): the middle ${f(b.mid)} levels from the plate (${f(b.ref)}); dark share ${(100 * b.darkShare).toFixed(0)}%; rim at ${(100 * b.ring).toFixed(0)}% of the plate`);
  }
}

// The plates are what they say, before anything is judged on them: on the
// lamp ground the plate under a bubble is the lamp (bright), on the dark
// ground a hole cut in the dye is dark.
for (const r of [now, then]) {
  for (const b of r.lamp.rows) if (!(Math.min(...b.ref) > 150)) throw new Error(`bubblelook: the lamp ground under the ${b.cells} cell bubble is ${f(b.ref)}, not the lamp`);
  for (const b of r.dark.rows) if (!(b.halo > 80)) throw new Error(`bubblelook: the dye round the ${b.cells} cell bubble is ${b.halo.toFixed(0)} bright, so the plate is empty and a middle that is "the plate" proves nothing`);
  for (const b of r.dark.rows) if (!(Math.max(...b.ref) < 40)) throw new Error(`bubblelook: the hole the ${b.cells} cell bubble cuts is ${f(b.ref)}, not dark (the air missed the dye)`);
}

// 1. the middle is the lamp: on the lamp ground the plate under it (the lamp
// through the hole the air cuts), on the dark ground that same lamp, read off
// the lamp ground's plate under the same bubble (38h-19d), not the hole.
const over = (b) => Math.max(...b.mid.map((m, c) => m - (0.1 * b.ref[c] + DITHER)));
const overDark = (r) => (b, i) => { const lamp = r.lamp.rows[i].ref; return Math.max(...b.on.map((v, c) => Math.abs(v - lamp[c]) - (0.1 * lamp[c] + DITHER))); };
{
  const worst = Math.max(...now.lamp.rows.map(over));
  check(`the middle is the plate, lamp ground (worst ${worst.toFixed(1)} levels past a tenth + ${DITHER} ≤ 0)`, worst <= 0);
  const worstD = Math.max(...now.dark.rows.map(overDark(now)));
  check(`the middle is the lamp, dark ground, as in black dye in a real show (worst ${worstD.toFixed(1)} levels from the lamp ground's plate past a tenth + ${DITHER} ≤ 0)`, worstD <= 0);
}
const ctrlDark = then.dark.rows.map(overDark(then)), ctrlLamp = then.lamp.rows.map(over);
check(`the control is the donut on every bubble, dark ground (least ${Math.min(...ctrlDark).toFixed(1)} levels over > 0)`, Math.min(...ctrlDark) > 0);
check(`and on the lamp ground somewhere (worst ${Math.max(...ctrlLamp).toFixed(1)} levels over > 0)`, Math.max(...ctrlLamp) > 0);

// 2. the band is kept; the dark share falls as the bubble grows.
const big = now.lamp.rows.filter((b) => b.rad >= BIG_PX);
check(`a big bubble keeps its band on the lamp ground (the meniscus at tilt ${BAND_TILT.join(' to ')} at ${big.map((b) => (100 * b.ring).toFixed(0)).join(', ')}% of the plate < ${100 * BAND_DARK}%; ${big.length} bubbles ≥ ${BIG_PX} px)`, big.length >= 2 && big.every((b) => b.ring < BAND_DARK));
const shares = now.lamp.rows.map((b) => b.darkShare);
check(`the dark share falls as the bubble grows (${shares.map((s) => (100 * s).toFixed(0)).join(', ')}%)`, shares.every((s, i) => i <= 1 || s <= shares[i - 1] + 0.03) && shares[0] - shares.at(-1) > 0.2);

// 3. nothing else moved.
for (const g of ['dark', 'lamp']) {
  check(`Bubbles at 0 is the control's picture to the byte, ${g} ground`, now[g].offHash === then[g].offHash);
  check(`and so is the closeup's bubble, ${g} ground`, now[g].closeupHash === then[g].closeupHash);
}

const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} FAIL` : `\nall ${checks.length} ok`);
process.exit(failed ? 1 : 0);
