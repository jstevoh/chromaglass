#!/usr/bin/env node
/**
 * The oil beads' domes and the bubbles' caps are in the one surface, in metres (PLAN 52-4a).
 *
 *   npm run domesurface                       (every line; red on main until 52-4a is built)
 *   npm run domesurface -- --owed=bead,cap    (as checks.json runs it until then)
 *
 * The phenomenon. A drop of oil in water between two glasses is round
 * wherever its tension can make it so. A drop wider than the gap is pressed
 * into a pancake: flat against both glasses, its rim a half round of the
 * gap's half-height ρ (Hele-Shaw drops; the oil does not wet glass under
 * water, so it meets each glass at a tangent). So the oil a vertical ray
 * crosses at a distance d from its centre is the whole gap g out to R − ρ,
 * then 2√(ρ² − (d − R + ρ)²) to its edge R, and its volume is that profile
 * turned round the axis. A bubble smaller than the gap is a sphere: the air
 * a ray crosses is its chord, 2√(r² − d²), and the air is 4/3·πr³, not a
 * column the gap's height. Those are the heights a ray is bent by at the
 * oil's underside and the air's cap (Snell at each interface, 52-6).
 *
 * Where it is. The surface pass (src/gpu/wgsl/plateSurface.ts, 52-4) writes
 * each cell's oil from the solver's SurfaceHeight or the view's oil share,
 * and its liquid as the column less the bubbles' air share (`liquid =
 * h·(1 − air)`): every bubble a pancake spanning the gap. The oil beads
 * (Macro Bead, src/lib/beads.ts, drawn as a mask whose dome is in drop
 * radii, src/gpu/wgsl/dropLens.ts) are not in it at all: they bend light by
 * their own UV push. Measured 2026-12-13 on SwiftShader: under a bead the
 * surface's oil is 0, and a bubble under half the gap across fills its
 * column with air, 4 mm at its middle where its diameter is 2.4 or 3.6.
 *
 * What is held, on the lab's plate under Light = Physical (a 512 grid, 0.39
 * mm a cell, the surface read back as the display reads it), the top laid
 * level as the view's gap (surface.mjs's way), the solver's own oil and
 * SurfaceHeight at nothing:
 *
 *   0. the control: an oil layer laid as the solver's SurfaceHeight (a disc
 *      1 mm deep under the 2 mm gap, off the plate's middle) comes back as
 *      the surface's oil within 2% and none at its mirror, and a bubble far
 *      wider than the gap (a pancake) empties its column of liquid at its
 *      middle (under 5% left): the read sees both words in metres, the
 *      right way round (held: 52-4 did these)
 *   0b. and the beads reach the plate: zoomed PIC_ZOOM times onto each over a
 *      dye disc, the picture with them differs from the one without, and
 *      zoomed onto its mirror (the same dye, no bead) it does not (held: so
 *      an owed bead line is the surface's, not a mask never handed over)
 *   1. [bead] a bead's oil is its pancake's volume: two beads (radii R_BIG
 *      and R_SMALL cells, both wider than the 2 mm gap), the oil summed over
 *      each is the profile above turned round its axis, within VOL_TOL
 *   2. [bead] pressed flat with a round rim: inside R − ρ less a cell, every
 *      cell's oil is the gap within 5%; at R − ρ/2 it is √3·ρ within 10% of
 *      the gap (a cylinder with no round rim is 13% over); and the oil stays
 *      in its footprint: past R + 2 cells under 2% of the gap
 *   3. [cap] a bubble smaller than the gap is a sphere: on a 4 mm gap, two
 *      bubbles (1.2 and 1.8 mm), the air a ray crosses at the middle is the
 *      diameter 2r within CHORD_TOL (6%) of it (main's: the whole 4 mm)
 *   4. [cap] and round: at half the radius it is the chord √3·r, within 6%
 *      of 2r (a column 2r high is 13% over). Read inside the stamp's soft
 *      rim, not as a volume (found in review: the stamp's rim is soft over a
 *      third of a small bubble's radius, so a volume measures the softness,
 *      and a column 2r high on it came within 2% of the sphere's)
 *
 * Owed lines print as owed while, measured, the beads leave no oil in the
 * surface (under 1% of the gap at their centres) and the small bubbles'
 * middles are still all air across the gap (over 90% of it); decided from the
 * measurement, so a build anywhere in the chain is seen. The PR that builds
 * 52-4a takes "bead" and "cap" out of --owed in scripts/checks.json and
 * never edits a line or a bar.
 */
import { openLab } from './lab.mjs';

const IDS = ['bead', 'cap'];
const N = 512;
const DISH = 0.2, dx = DISH / N;
const R_BIG = 16, R_SMALL = 7;     // bead radii, cells (6.3 mm and 2.7 mm against a 1 mm half-gap)
const CAP_R = [0.0012, 0.0018], R_PAN = 0.008; // bubble radii, metres: two under the 4 mm gap's half, one far over it
const CHORD_TOL = 0.06;
const VOL_TOL = 0.1;
const PIC = 128;
/*
  How close 0b looks. It was three, as beadround.mjs reads beads, while the
  drops' meniscus was half the old 6 mm gap: then the seven-cell bead was
  mostly dome and bent the dye across its whole face. Under the real 2 mm gap
  (DROP_HALF_GAP 0.005, PLAN 38r-2) both beads are pancakes, flat on top, and
  a flat layer of oil bends nothing: only the rim's meniscus, half the gap
  wide, changes the picture, so at three the seven-cell bead's rim was a
  thin ring in a frame mostly bare dye and its average fell from 0.24 to
  0.11 of a level, under the 0.15 bar, though the bead was there (its mirror
  still read 0.00). Six puts the frame's edge at 1.8 of the big bead's
  radius, so it still holds the whole bead, and the rim four times the share
  of the frame. The bar is the same; the mirror's tenth of it is the same.
*/
const PIC_ZOOM = 6;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const absent = { bead: true, cap: true };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

// Where each thing is laid, as plate fractions.
// Nothing on a mirror line of anything else, so a read turned or flipped finds nothing where it looks (found in review).
const BEADS = [{ u: 0.3, v: 0.35, r: R_BIG }, { u: 0.7, v: 0.62, r: R_SMALL }];
const DISC = { u: 0.35, v: 0.4, r: 0.06, depth: 0.001 };
const CAPS = [{ u: 0.3, v: 0.3, r: CAP_R[0] }, { u: 0.3, v: 0.7, r: CAP_R[1] }], PAN = { u: 0.7, v: 0.4 };

const { page, close } = await openLab();
let r;
try {
  r = await page.evaluate(async ({ N, DISH, BEADS, DISC, CAPS, PAN, R_PAN, PIC, PIC_ZOOM }) => {
    await lab.create(N);
    const solver = lab.solver();
    const device = solver.device;
    const dx = DISH / N;
    const GAP_M = lab.DISH_GAP_METRES / lab.DISH_REST_GAP;
    const view = device.createTexture({ size: [N, N], format: 'rgba32uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    // The top laid level as the gap between the glasses (the view's last word, 0 to 0.06 gap units in sixteen bits), as surface.mjs lays it.
    const top = (g) => {
      const w = new Uint32Array(N * N * 4), v = Math.max(0, Math.min(65535, Math.round(65535 * (g / GAP_M) / 0.06)));
      for (let q = 0; q < N * N; q++) w[q * 4 + 3] = v;
      device.queue.writeTexture({ texture: view }, w, { bytesPerRow: N * 16 }, [N, N]);
      solver.viewTex = view;
    };
    const oil = (f) => {
      const d = new Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[y * N + x] = f ? f((x + 0.5) / N, (y + 0.5) / N) : 0;
      lab.setSurfaceHeight(d);
    };
    lab.surfaceLevelling(false);
    const g0 = lab.DISH_GAP_METRES;
    const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, keepPlate: true };
    const phys = { lightModel: 1 };
    const out = { g0 };
    /*
      The bubbles are stamped into the air field by a step, which also writes
      the solver's own view: so the step comes first, and the level top laid
      after it is the one every render below reads (a laid view has no
      storage use, and a step after it is refused by the GPU).
    */
    // Dye for a bead to bend (a bead over plain water shows nothing): a wash, and a small disc on each bead and on its mirror alike.
    lab.dyeDisc(0.5, 0.5, 0.45, [1.2, 0.3, 0.8], 1.3);
    for (const b of BEADS) for (const v of [b.v, 1 - b.v]) lab.dyeDisc(b.u, v, 0.02, [0.1, 1.2, 0.2], 2);
    lab.flush();
    solver.setBubbles(new Float32Array([...CAPS.flatMap((c) => [c.u, c.v, c.r / DISH, 1]), PAN.u, PAN.v, R_PAN / DISH, 1]), 3, 0.25, new Float32Array(12));
    await lab.step(1);
    // 0a. the control's oil disc.
    top(g0);
    oil((u, v) => (Math.hypot(u - DISC.u, v - DISC.v) < DISC.r ? DISC.depth : 0));
    // Beads off by name: the kept plate keeps a mask once handed one, and the settings' default draws beads (found in review).
    await lab.render(64, { ...phys, beads: 0 }, plain);
    out.disc = await lab.plateSurface();
    // 1, 2. the beads, a field handed to the plate as the app hands it (beadround.mjs's way).
    oil(null);
    const f = new lab.BeadField(N);
    for (const b of BEADS) f.beads.push({ x: b.u * N, y: b.v * N, r: b.r, age: 5, seed: 0.5 });
    f.dirty = true;
    await lab.render(64, { ...phys, beads: 0.8, beadDrops: 0, bubbles: 0 }, { ...plain, beadMask: f });
    out.beads = await lab.plateSurface();
    /*
      That the beads reach the plate at all: a picture zoomed PIC_ZOOM times onto
      each bead, and onto its mirror across the plate's middle row, with the
      beads and without (zoomed, as beadround.mjs reads them: at the plate's
      whole width a bead draws nothing the picture keeps). Fresh plates, so
      the kept one's surface is not touched.
    */
    const pic = async (u, v, on) => new Uint8ClampedArray(await lab.render(PIC, { ...phys, beads: on ? 0.8 : 0, beadDrops: 0, bubbles: 0 },
      { zoom: PIC_ZOOM, macroAmount: 0, cx: u, cy: v, ...(on ? { beadMask: f } : {}) }));
    const differ = (a, b) => { let t = 0; for (let k = 0; k < a.length; k++) if (k % 4 !== 3) t += Math.abs(a[k] - b[k]); return t / (a.length * 0.75); };
    out.seen = [];
    for (const b of BEADS) out.seen.push({ at: differ(await pic(b.u, b.v, true), await pic(b.u, b.v, false)), mirror: differ(await pic(b.u, 1 - b.v, true), await pic(b.u, 1 - b.v, false)) });
    // 0b, 3, 4. the bubbles, on a 4 mm gap: one smaller than it, one far wider.
    top(2 * g0);
    await lab.render(64, { ...phys, bubbles: 1, beads: 0 }, { ...plain, bubbles: 1, airField: true });
    out.bubbles = await lab.plateSurface();
    out.gBubble = 2 * g0;
    return out;
  }, { N, DISH, BEADS, DISC, CAPS, PAN, R_PAN, PIC, PIC_ZOOM });
} finally { await close(); }

const half = (v) => {
  const e = (v >> 10) & 31, f = v & 1023, s = v & 0x8000 ? -1 : 1;
  return e === 0 ? s * f * 2 ** -24 : e === 31 ? NaN : s * (1 + f / 1024) * 2 ** (e - 15);
};
const tagBits = new Uint32Array(new Float32Array([3.0e38]).buffer)[0];
for (const [what, w] of [['the disc', r.disc], ['the beads', r.beads], ['the bubbles', r.bubbles]]) {
  if (!w || w[0] !== tagBits || w[1] !== N) {
    check(`under Physical a surface is written for ${what}, ${N} a side`, false, w ? `tag ${w[0] === tagBits ? 'ok' : w[0]}, side ${w[1]}` : 'no surface buffer');
    console.log('\nno surface to measure'); process.exit(1);
  }
}
const cell = (words, x, y) => {
  const k = (1 + y * N + x) * 4;
  const w = (i, hi) => half(hi ? words[k + i] >>> 16 : words[k + i] & 0xffff);
  return { h: w(1, 0), liquid: w(1, 1), oil: w(3, 1) };
};
/* Sum a word over the cells within `reach` metres of (u, v), in metres³ (each cell dx² of plate), and the cells by their distance. */
const around = (words, u, v, reach, pick) => {
  let sum = 0;
  const at = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot((x + 0.5) / N - u, (y + 0.5) / N - v) * DISH;
    if (d > reach) continue;
    const val = pick(cell(words, x, y));
    sum += val * dx * dx;
    at.push({ d, val });
  }
  return { sum, at };
};
const pct = (v) => `${(v * 100).toFixed(1)}%`;
const mm3 = (v) => `${(v * 1e9).toFixed(2)} mm³`;

// 0. the control
const g0 = r.g0, gB = r.gBubble;
const discOil = around(r.disc, DISC.u, DISC.v, DISC.r * DISH * 0.8, (c) => c.oil);
const discWorst = Math.max(...discOil.at.map((p) => Math.abs(p.val / DISC.depth - 1)));
const discMirror = around(r.disc, 1 - DISC.u, 1 - DISC.v, DISC.r * DISH * 0.5, (c) => c.oil).at.reduce((m, p) => Math.max(m, p.val), 0);
const beadSeen = r.seen;
const pan = around(r.bubbles, PAN.u, PAN.v, dx, (c) => c.liquid / c.h);
const panLeft = Math.max(...pan.at.map((p) => p.val));
check('the control: an oil disc laid as SurfaceHeight comes back as the surface\'s oil within 2% (and none at its mirror), and a bubble far wider than the gap empties its middle\'s column (under 5% liquid left)',
  discWorst < 0.02 && discMirror < 0.02 * DISC.depth && panLeft < 0.05, `disc ${(DISC.depth * 1000).toFixed(1)} mm, worst cell ${pct(discWorst)} off, ${(discMirror * 1000).toFixed(3)} mm at its mirror; the ${(R_PAN * 1000).toFixed(0)} mm bubble's middle keeps ${pct(panLeft)} of its liquid`);
check('and the beads are drawn where they were laid: the picture with them differs from the bare one zoomed on each bead by over 0.15 of a level on average, and zoomed on its mirror by under a tenth of that (so an owed bead line is the surface\'s, not beads that never reached the plate)',
  beadSeen.every((b) => b.at > 0.15 && b.mirror < 0.1 * b.at), beadSeen.map((b, i) => `R ${BEADS[i].r} cells: ${b.at.toFixed(2)} at it, ${b.mirror.toFixed(2)} at its mirror`).join('; '));

// 1, 2. the beads
const rho = g0 / 2;
const pancake = (R, d) => (d <= R - rho ? g0 : d < R ? 2 * Math.sqrt(Math.max(0, rho * rho - (d - R + rho) ** 2)) : 0);
const pancakeVol = (R) => { let v = 0; const steps = 4000; for (let i = 0; i < steps; i++) { const d = (i + 0.5) * R / steps; v += pancake(R, d) * 2 * Math.PI * d * (R / steps); } return v; };
const beadReads = BEADS.map((b) => {
  const R = b.r * dx;
  const all = around(r.beads, b.u, b.v, R + 4 * dx, (c) => c.oil);
  const centre = around(r.beads, b.u, b.v, dx, (c) => c.oil).at.reduce((m, p) => Math.max(m, p.val), 0);
  const flat = all.at.filter((p) => p.d < R - rho - dx).map((p) => Math.abs(p.val / g0 - 1));
  const spill = all.at.filter((p) => p.d > R + 2 * dx).map((p) => p.val / g0);
  // The rim's round: the oil at R − ρ/2, read bilinearly round the bead (√3·ρ for a half-round rim, the whole gap for a cylinder).
  let rim = 0;
  for (let k = 0; k < 32; k++) {
    const a = (2 * Math.PI * k) / 32, d = (R - rho / 2) / DISH, gx = (b.u + d * Math.cos(a)) * N - 0.5, gy = (b.v + d * Math.sin(a)) * N - 0.5;
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0, o = (x, y) => cell(r.beads, x, y).oil;
    rim += ((o(x0, y0) * (1 - fx) + o(x0 + 1, y0) * fx) * (1 - fy) + (o(x0, y0 + 1) * (1 - fx) + o(x0 + 1, y0 + 1) * fx) * fy) / 32;
  }
  return { R, rim, vol: all.sum, want: pancakeVol(R), centre, flatWorst: flat.length ? Math.max(...flat) : Infinity, spill: spill.length ? Math.max(...spill) : 0 };
});
absent.bead = beadReads.every((b) => b.centre < 0.01 * g0);
owedCheck('bead', `each bead's oil in the surface is its pancake's volume (flat on both glasses, a half-round rim of the ${(rho * 1000).toFixed(1)} mm half-gap), within ${VOL_TOL * 100}%`,
  beadReads.every((b) => Math.abs(b.vol / b.want - 1) <= VOL_TOL),
  beadReads.map((b) => `R ${(b.R * 1000).toFixed(2)} mm: ${mm3(b.vol)} against ${mm3(b.want)}`).join('; '));
owedCheck('bead', 'pressed flat with a round rim: inside R − ρ every cell\'s oil is the gap within 5%, at R − ρ/2 it is √3·ρ within 10% of the gap (a cylinder\'s is 13% over), and none spills past R + 2 cells (under 2% of the gap)',
  beadReads.every((b) => b.flatWorst <= 0.05 && Math.abs(b.rim - Math.sqrt(3) * rho) <= 0.1 * g0 && b.spill < 0.02),
  beadReads.map((b) => `R ${(b.R * 1000).toFixed(2)} mm: centre ${(b.centre * 1000).toFixed(3)} mm of ${(g0 * 1000).toFixed(1)}, worst flat cell ${pct(b.flatWorst)} off, rim ${(b.rim * 1000).toFixed(2)} mm against ${(Math.sqrt(3) * rho * 1000).toFixed(2)}, spill ${pct(b.spill)}`).join('; '));

// 3, 4. the small bubbles' caps
/*
  The air a ray crosses, read bilinearly between cell centres (the surface's
  own cells) at a distance d from a bubble's centre, the mean over sixteen
  directions. The bubble's stamp is soft over its outer part (air.ts: never
  softer than a texel and a half, so a third of these radii and more), so
  its shape is read inside that: the middle and half its radius (found in
  review: a volume reads the stamp's soft rim, and a column 2r high on it
  came within 2% of the sphere's).
*/
const airAt = (u, v, d) => {
  let t = 0;
  for (let k = 0; k < 16; k++) {
    const a = (2 * Math.PI * k) / 16, gx = (u + (d / DISH) * Math.cos(a)) * N - 0.5, gy = (v + (d / DISH) * Math.sin(a)) * N - 0.5;
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const at = (x, y) => { const c = cell(r.bubbles, x, y); return c.h - c.liquid; };
    t += (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  }
  return t / 16;
};
const caps = CAPS.map((c) => ({ r: c.r, mid: airAt(c.u, c.v, 0), half: airAt(c.u, c.v, c.r / 2) }));
absent.cap = caps.every((c) => c.mid > 0.9 * gB);
owedCheck('cap', `a bubble smaller than the gap is a sphere: its middle's air is its diameter 2r, within ${CHORD_TOL * 100}% of it (two bubbles on the ${(gB * 1000).toFixed(0)} mm gap)`,
  caps.every((c) => Math.abs(c.mid - 2 * c.r) <= CHORD_TOL * 2 * c.r),
  caps.map((c) => `r ${(c.r * 1000).toFixed(1)} mm: ${(c.mid * 1000).toFixed(2)} mm against ${(2 * c.r * 1000).toFixed(1)}`).join('; '));
owedCheck('cap', `and round: at half its radius the air is the chord √3·r, within ${CHORD_TOL * 100}% of 2r (a column 2r high is 13% over)`,
  caps.every((c) => Math.abs(c.half - Math.sqrt(3) * c.r) <= CHORD_TOL * 2 * c.r),
  caps.map((c) => `r ${(c.r * 1000).toFixed(1)} mm: ${(c.half * 1000).toFixed(2)} mm against ${(Math.sqrt(3) * c.r * 1000).toFixed(2)}`).join('; '));

const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
