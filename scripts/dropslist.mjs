/**
 * A drop in Drops mode is as round, and its dark ring as dark, as its size says (PLAN 38r-2c).
 *
 *   npm run dropslist [-- --owed=band,round,cake]     (the lab on software WebGPU, about a minute)
 *
 * The oil's drops are drawn two ways. As rings (Drops at 0) the plate reads
 * the list itself, each drop's centre and radius, exactly, at the screen's
 * own pixels (38h-17). With Drops up it reads a picture of the drops, 512
 * texels across the whole plate, because a wall pressed flat, a drop carried
 * inside another and a drop drawn out by a merge take more than one drop to
 * draw. Under the real 2 mm gap a round drop is at most 0.005 of the plate
 * across its radius: two and a half of that picture's texels. The lens finds
 * a drop's middle and its size from the dome's slope, so out of the picture
 * it finds neither, and the drop comes out a soft grey lump with a few dark
 * corners where it should be a lit disc in a round black ring.
 *
 * `npm run droplens` asks how the lens itself should look, and asks it of the
 * list; only its pressed pair is drawn from the picture. This check asks the
 * same drop of both ways, and what the picture is there for.
 *
 * ── The drop is one with no dye in its oil ──
 *
 * With its colour white the dyed drop's absorption is nothing and so is its
 * glow (bubblesDrops.ts, the Drops block), which leaves the clear drop's
 * light to the last factor: the two modes are then one picture by
 * arithmetic, and what differs between them is only how the drop was read.
 * That is the control in each line below: the same drop, the same frame, as
 * a ring. A line whose ring is out of place fails as itself, owed or not.
 *
 * ── What is read ──
 *
 * Ninety-six rays out from the drop's laid centre, its brightness over the
 * same frame with no drop, and where along each it first falls under a half.
 * All of them, and not the one row droplens reads, because the picture's
 * drop is a different shape along each: in the projector's view at 10.4x
 * between 12 and 34 of the 96 found a dark ring at all, depending on where in
 * a texel the drop happened to sit, and a single row can land on one that
 * did. For the same reason the ball is laid in two places in its texel.
 *
 * Owed (`--owed`), each red on main at the 38r-2c commit:
 *  - `band`: a ball nine tenths of the half gap across its radius, as the
 *    projector throws it. The aperture says its dark ring starts at 0.712 of
 *    its radius (halfPoint below, from the shader's own constants); the list
 *    reads 0.715 on every ray, the picture 0.82 to 0.85 on a quarter of them.
 *  - `round`: the same ball in the closeup, where the ring is the camera's
 *    and dark enough in both. How far its start wanders round the drop: 0.000
 *    of the radius from the list, 0.11 from the picture.
 *  - `cake`: the big drop pressed flat, whose dark band is the last 0.04 of
 *    its radius. A big drop is not drawn any better: 28 rays of 96.
 *
 * And what the picture does today and a list has to go on doing, which the
 * rings' own reading (`beadRingsAt`) does not: turned over to that, Drops
 * passes all three lines above and fails the first three of these. (The
 * colour stays the picture's either way, so it is the light that is asked.)
 *  - two drops pressed together meet along a straight wall half way between
 *    them, where rings lie one over the other;
 *  - a drop carried inside another has its own dark edge, and its own colour;
 *  - a drop drawn out by a merge is longer one way than the other;
 *  - and each is the colour of its own dye.
 *
 * `--owed=…` prints a line that is still red without failing the run, and
 * fails if the line passes (take it out of the list) or misses in some other
 * way than the one it is owed for.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openLab } from './lab.mjs';
import { plateSource } from './plateSource.mjs';

const IDS = ['band', 'round', 'cake'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail) => { if (ok) passed++; else failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };
/** `asBefore`: the ring reads right and the drop misses the way it did when this was written. Any other miss fails. */
const owe = (id, name, ok, asBefore, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

/*
  Where a drop's dark band is half dark, from the shader's own constants, as
  droplens works it out (its header has the optics): the core of the curved
  part ends where the light it bends leaves the projector's aperture, and the
  band's inner edge is softened over the scale the drop is read at. That
  scale is a pixel of the frame here, never a texel of the picture: it is
  what the drop should come to, not what the picture allows.
*/
const plateSrc = plateSource(
  (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'),
  fileURLToPath(new URL('..', import.meta.url)),
) + '\n' + readFileSync(new URL('../src/gpu/wgsl/plateTransmit.ts', import.meta.url), 'utf8');
const constant = (name) => {
  const m = plateSrc.match(new RegExp(`const ${name}: f32 = ([0-9.]+);`));
  if (!m) throw new Error(`no ${name} in the plate's source`);
  return Number(m[1]);
};
const NA = constant('DROP_NA'), NW = constant('N_WATER'), NO = constant('N_OIL'), HALF_GAP = constant('DROP_HALF_GAP');
const X = NA / (2 * NW * (1 - NW / NO)), CORE = X / Math.sqrt(1 + X * X);
const halfPoint = (R, zoom) => {
  const edge = Math.min(1 / 512, 1 / (1.5 * 512 * zoom));
  const flat = Math.min(0.95, Math.max(0, 1 - HALF_GAP / R));
  const soft = Math.min(0.3, Math.max(0.02, 0.7 * edge / Math.max((1 - flat) * R, edge)));
  let lo = -1, hi = 1;
  for (let k = 0; k < 40; k++) { const z = (lo + hi) / 2, u = (z + 1) / 2; if (u * u * (3 - 2 * u) < 0.5 / 0.85) lo = z; else hi = z; }
  return flat + (CORE + soft * lo) * (1 - flat);
};

const { page, close } = await openLab({ tag: 'dropslist' });
try {
  const m = await page.evaluate(async (HALF) => {
    const N = 192, S = 512, L = 768, RAYS = 96;
    /*
      One grey dye all over, as droplens lays it: near 135 in every channel,
      clear of both ends, so half as bright and a third brighter both show.
      On a dye grid four times the default, painted cell for cell.
    */
    await lab.create(N, L);
    const dye = new Float32Array(L * L * 4);
    for (let i = 0; i < L * L; i++) { dye.fill(0.6 * 1.44, i * 4, i * 4 + 3); dye[i * 4 + 3] = 1.44; }
    lab.addDye(dye); lab.flush(); await lab.step(2);

    /*
      The field as the app hands it over (setBeads), with Drops where the
      setting puts it. Not a picture made here with rasterDrops: a fix that
      reads the list would never see one.
    */
    const field = (beads, drops) => {
      const f = new lab.BeadField(N);
      f.drops = drops;
      for (const b of beads) f.beads.push({ age: 5, seed: 0.5, color: [1, 1, 1], ...b });
      f.dirty = true;
      return f;
    };
    // The closeup's own paint detail off, as droplens has it: it is laid over the whole frame, drop or none.
    const BARE = { macroCells: 0, macroLacing: 0, macroDepth: 0, macroEdgeDetail: 0, macroRelief: 0 };
    const lum = (p, i) => 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
    const draw = (beads, drops, cam, set) => lab.render(S, { beads: beads ? 0.8 : 0, beadDrops: drops, ...set }, beads ? { ...cam, beadMask: field(beads, drops) } : cam);

    /*
      Brightness over the plain frame's, at a point in pixels from the
      frame's middle (where the camera puts the drop's centre), read between
      its four pixels.
    */
    const over = (on, off, dx, dy) => {
      const x = S / 2 - 0.5 + dx, y = S / 2 - 0.5 + dy, x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0;
      let a = 0, b = 0;
      for (const [i, j, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) {
        const k = ((y0 + j) * S + x0 + i) * 4;
        a += w * lum(on, k); b += w * lum(off, k);
      }
      return a / Math.max(24, b);
    };
    /*
      Down each ray to the rim: where it first falls under a half, as a
      fraction of the laid radius, for the rays that do. Stopped at the rim
      so that nothing past the drop can pass for its ring. `mid` is the
      drop's inner half on average, so that a drop dark all over, which would
      cross a half on every ray, is seen for what it is.
    */
    const rays = (on, off, rad) => {
      const at = []; let mid = 0, c = 0;
      for (let a = 0; a < RAYS; a++) {
        const cs = Math.cos(2 * Math.PI * a / RAYS), sn = Math.sin(2 * Math.PI * a / RAYS);
        let prev = null;
        for (let t = 0; t <= rad; t += 0.25) {
          const f = over(on, off, t * cs, t * sn);
          if (t < rad / 2) { mid += f; c++; }
          if (f < 0.5) { at.push((prev ? t - 0.25 * (0.5 - f) / (prev - f) : t) / rad); break; }
          prev = f;
        }
      }
      return { n: at.length, mean: at.reduce((p, q) => p + q, 0) / at.length, spread: at.length ? Math.max(...at) - Math.min(...at) : NaN, mid: mid / c };
    };
    /** One drop of radius R laid (fx, fy) of a texel into its texel of the picture, as a ring and in Drops. */
    const both = async (R, zoom, macro, fx, fy) => {
      const x = (153 + fx) / 512, y = (128 + fy) / 512;
      const cam = { zoom, macroAmount: macro, view: true, cx: x, cy: y }, set = macro ? BARE : {};
      const off = await draw(null, 0, cam, set), bead = [{ x: x * N, y: y * N, r: R * N }];
      const rad = R * 1.5 * S * zoom;
      return { ring: rays(await draw(bead, 0, cam, set), off, rad), drop: rays(await draw(bead, 1, cam, set), off, rad) };
    };

    const Rs = 0.9 * HALF, Rb = 7 / N, ZS = 3 * (3 / N) / Rs;
    const out = { Rs, Rb, ZS, RAYS };
    out.ballA = await both(Rs, ZS, 0, 0.25, 0.25);
    out.ballB = await both(Rs, ZS, 0, 0, 0);
    out.close = await both(Rs, ZS, 1, 0.75, 0.5);
    out.cake = await both(Rb, 3, 0, 0.25, 0.25);

    /*
      What the picture is for, in one frame: two drops of a size pressed
      0.3 of a radius into each other, one drop with another inside it, and
      one drawn out along x by a merge, all well inside the frame (3x shows
      42.7 cells across). A full green against a full red, so a point's
      colour is which of the two it is more of.
    */
    const G = [0.2, 0.9, 0.2], D = [0.9, 0.2, 0.2], r = 5, half = 0.85 * r;
    const cx = 0.4 * N, cy = 0.42 * N;
    const cam = { zoom: 3, macroAmount: 0, view: true, cx: 0.4, cy: 0.42 };
    const crowd = [
      { x: cx - half, y: cy - 9, r, color: G }, { x: cx + half, y: cy - 9, r, color: D },
      { x: cx - 9, y: cy + 8, r: 6, color: G, inner: { dx: 1, dy: 0, r: 2.5, seed: 0.5, color: D, age: 0 } },
      { x: cx + 9, y: cy + 8, r, color: G, sx: 0.4, sy: 0 },
    ];
    const on = await draw(crowd, 1, cam, {});
    const off = await draw(null, 0, cam, {});
    const perCell = 1.5 * S * 3 / N;
    // The frame comes back top row first and the plate's y runs up.
    const px = (x, y) => (Math.round(S / 2 - (y - cy) * perCell) * S + Math.round(S / 2 + (x - cx) * perCell)) * 4;
    /** Green less red at a point in cells: over 0 the green dye, under it the red one. */
    const green = (x, y) => { const i = px(x, y); return on[i + 1] - on[i]; };
    const changed = (x, y) => { const i = px(x, y); return Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 24; };
    /** Along a row, where the green turns to red, in cells from the pair's middle. */
    out.wall = [-0.4, -0.2, 0, 0.2, 0.4].map((f) => {
      const y = cy - 9 + f * r;
      for (let x = -half; x <= half; x += 0.1) if (green(cx + x, y) <= 0) return x;
      return NaN;
    });
    /*
      And where the row is darkest within a cell of the middle: the colour
      is the picture's in any case (beadColour), so a lens that read the
      two as circles laid one over the other would still turn from green to
      red in the right place, with its dark line somewhere else.
    */
    out.dark = [-0.4, -0.2, 0, 0.2, 0.4].map((f) => {
      let at = NaN, d = Infinity;
      for (let x = -1; x <= 1.001; x += 0.05) { const v = lum(on, px(cx + x, cy - 9 + f * r)); if (v < d) { d = v; at = x; } }
      return at;
    });
    /*
      The carried drop's own edge, the same way: down 32 rays from its
      middle, across its rim, how many pass a pixel under 0.7 of its flat
      top. Its host's top is brighter than its own, so only a dark ring dips.
    */
    out.ring = 0;
    for (let a = 0; a < 32; a++) {
      let d = Infinity;
      for (let t = 2; t <= 2.8; t += 0.05) d = Math.min(d, lum(on, px(cx - 8 + t * Math.cos(Math.PI * a / 16), cy + 8 + t * Math.sin(Math.PI * a / 16))));
      if (d < 0.7 * lum(on, px(cx - 8, cy + 8))) out.ring++;
    }
    out.inner = { host: green(cx - 9 - 3, cy + 8), carried: green(cx - 9 + 1, cy + 8) };
    const reach = (dx, dy) => { let t = 0; while (t < 2 * r && changed(cx + 9 + t * dx, cy + 8 + t * dy)) t += 0.1; return t; };
    out.oval = { along: reach(1, 0), across: reach(0, 1), r };
    out.dye = { left: green(cx - half - 1, cy - 9), right: green(cx + half + 1, cy - 9), oval: green(cx + 9, cy + 8), plain: off[px(cx, cy) + 1] - off[px(cx, cy)] };
    out.lap = r - half;
    return out;
  }, HALF_GAP);

  const f = (v) => (Number.isFinite(v) ? v.toFixed(3) : 'nowhere');
  const say = (s) => `${s.n} of ${m.RAYS} rays, at ${f(s.mean)} of the radius on average`;
  /*
    Lit inside, its ring found on every ray but a few, where the aperture
    says. The bar on the place is droplens's own, 0.03 of the radius. Ninety
    of ninety-six: the fault leaves at most 35, the list misses none.
  */
  const right = (s, says) => s.n >= 90 && s.mid > 0.9 && s.mid < 1.1 && Math.abs(s.mean - says) <= 0.03;
  const lost = (s) => s.n > 0 && s.n < 60 && s.mid > 0.9 && s.mid < 1.1;

  const ball = halfPoint(m.Rs, m.ZS), cake = halfPoint(m.Rb, 3);
  owe('band', 'a round drop in Drops mode has a dark ring all the way round, where the aperture puts it',
    [m.ballA, m.ballB].every((b) => right(b.ring, ball) && right(b.drop, ball)),
    [m.ballA, m.ballB].every((b) => right(b.ring, ball) && lost(b.drop)),
    `the aperture says ${f(ball)}; in Drops ${say(m.ballA.drop)}, and laid elsewhere in its texel ${say(m.ballB.drop)}; as a ring ${say(m.ballA.ring)}`);
  /*
    The camera's ring starts where the lens turns the plate over, which has
    no number of its own here, so the ring's place is the control's.
  */
  const c = m.close, near = c.drop.n >= 90 && Math.abs(c.drop.mean - c.ring.mean) <= 0.03, held = c.ring.n >= 90 && c.ring.spread <= 0.01;
  owe('round', 'and in the closeup its ring is round',
    held && near && c.drop.spread <= 0.03,
    held && near && c.drop.spread > 0.06,
    `starts ${f(c.drop.spread)} of the radius nearer the middle on one side than on another (bar 0.03), as a ring ${f(c.ring.spread)}; at ${f(c.drop.mean)} and ${f(c.ring.mean)} on average`);
  owe('cake', 'a big drop pressed flat has its thin dark band all the way round',
    right(m.cake.ring, cake) && right(m.cake.drop, cake),
    right(m.cake.ring, cake) && lost(m.cake.drop),
    `the aperture says ${f(cake)}; in Drops ${say(m.cake.drop)}; as a ring ${say(m.cake.ring)}`);

  /*
    Straight, and half way, in the light as in the colour. The dark line may
    sit to one side by the band's own width, 0.28 of a cell (0.29 of half the
    gap); rings lie one over the other, and their line is the upper one's
    edge, 0.75 of a cell off in the middle row.
  */
  const cells = (a) => a.map((x) => (Number.isFinite(x) ? x.toFixed(1) : 'nowhere')).join(', ');
  check('two drops pressed together meet along a straight wall half way between them',
    m.wall.every((x) => Math.abs(x) <= 0.3) && m.dark.every((x) => Math.abs(x) <= 0.4),
    `green turns to red ${cells(m.wall)} cells from the middle, down five rows (bar 0.3), and its dark line is at ${cells(m.dark)} (bar 0.4; one laid over the other would be ${m.lap.toFixed(2)} off)`);
  /*
    The picture finds the carried drop's ring on some rays and not others,
    as it does every ring (8 of 32 when this was written): an eighth of them
    is enough to say it is drawn, and the rings' reading has none.
  */
  check('a drop carried inside another shows its own colour and its own edge', m.inner.host > 40 && m.inner.carried < -40 && m.ring >= 4,
    `green over red: ${m.inner.host} in the drop, ${m.inner.carried} in the one it carries (bar 40 each way); dark at its edge on ${m.ring} of 32 rays (bar 4)`);
  check('a drop drawn out by a merge is longer one way than the other',
    Math.abs(m.oval.along / m.oval.r - 1.4) <= 0.1 && Math.abs(m.oval.across / m.oval.r - 1 / 1.4) <= 0.1,
    `${(m.oval.along / m.oval.r).toFixed(2)} of its radius along and ${(m.oval.across / m.oval.r).toFixed(2)} across (laid 1.40 and 0.71)`);
  check('each drop is the colour of its own dye', Math.abs(m.dye.plain) < 20 && m.dye.left > 40 && m.dye.oval > 40 && m.dye.right < -40,
    `green over red: ${m.dye.left} and ${m.dye.oval} in the green drops, ${m.dye.right} in the red one, ${m.dye.plain} on the plate`);
} finally { await close(); }
console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
