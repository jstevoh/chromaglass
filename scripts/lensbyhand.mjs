/**
 * Five Physics Lenses worked by hand (PLAN 34a-22l), for `npm run lensreal`, group 9.
 *
 * Schlieren, mica, pearls, odd viscosity and opal read only what the solver
 * already has. Each one's law is written in its own file's header
 * (src/gpu/wgsl/lenses/), and here it is worked again on a plate the check
 * laid itself (scripts/lab-lay.ts): from the slopes, the flow and the dye that
 * were laid, never read back. Where a law has a second road it is taken, so
 * that the lens and the check do not share one person's algebra: the mica
 * flakes are turned by their equation of motion, step by step, where the
 * lens has the answer in closed form; the pearls' focus is a lens-maker's.
 *
 * A lens that is not built yet has its lines printed as owed. Each case is
 *   { name, lay, over, at, hand, tol, tells }
 * `lay` the plate (lab-lay.ts), `over` the draw's own settings, `at` which
 * texels, `hand` the colour by hand at one of them, `tol` the largest miss
 * allowed in any channel, and `tells` a line the whole case must also pass,
 * from the hand's own numbers: that the case shows something at all. `whole`
 * the most any texel of the picture may differ from the plate's, and `all` the
 * largest miss anywhere where the plate is even (`tol` if it does not say).
 */

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const TURN = { rotation: 0.7, zoom: 1.6, cx: 0.45, cy: 0.55 };

/** A plate direction as the room sees it, and back. The display reads the plate through the turn backwards (src/gpu/plate.ts: the view's `turn` is minus the plate's rotation), so the plate itself is seen turned by the rotation and a picture's offset goes back by minus it. */
const room = (o, [x, y]) => { const c = Math.cos(o.rotation ?? 0), s = Math.sin(o.rotation ?? 0); return [c * x - s * y, s * x + c * y]; };
const plateward = (o, [x, y]) => { const c = Math.cos(o.rotation ?? 0), s = Math.sin(o.rotation ?? 0); return [c * x + s * y, c * y - s * x]; };
/** Where a texel of an S by S picture is on the plate, and the texel over a plate place. */
export const plateUv = (o, S, [x, y]) => plateward(o, [(x + 0.5) / S - 0.5, (y + 0.5) / S - 0.5]).map((v, i) => v / (1.5 * (o.zoom ?? 1)) + [o.cx ?? 0.5, o.cy ?? 0.5][i]);
const texelOver = (o, S, uv) => room(o, [uv[0] - (o.cx ?? 0.5), uv[1] - (o.cy ?? 0.5)]).map((v) => (v * 1.5 * (o.zoom ?? 1) + 0.5) * S - 0.5);

/** The laid plate's own numbers at a place, from what was laid. */
function laidAt(K, L, uv) {
  const p = uv.map((v) => (v - 0.5) * K.dishM), [sx, sy] = L.slope ?? [0, 0], [nx, ny] = L.index ?? [0, 0];
  const water = L.depth + sx * p[0] + sy * p[1], n = 1.333 + nx * p[0] + ny * p[1];
  let oil = L.oil ?? 0, drop = [0, 0], inside = false;
  const c = L.cap;
  if (c) {
    const d = [p[0] - c.x, p[1] - c.y], r2 = d[0] ** 2 + d[1] ** 2;
    if (r2 < c.rim ** 2) { inside = true; oil += (c.rim ** 2 - r2) / (2 * c.R); drop = d.map((v) => -v / c.R); }
  }
  // The water bends by its own top, which the oil sits on; the oil by its own thickness; the index by the water's depth.
  const bend = [0, 1].map((i) => (n - 1) * [sx, sy][i] + (K.oilN - 1) * drop[i] + water * [nx, ny][i]);
  return { uv, p, water, oil, inside, liquid: water + oil, bend, slope: [sx + drop[0], sy + drop[1]] };
}

/** The laid dye's density at a place: what was laid grows by its square root. */
const dyeAt = (L, uv) => (L.dye ?? [0, 0, 0, 0]).map((v) => v * (1 + (L.dyeRamp ?? [0, 0]).reduce((s, r, i) => s + r * (uv[i] - 0.5), 0)) ** 2);
/** What the dye lets through, `passes` times. */
const through = (K, L, at, passes) => dyeAt(L, at.uv).slice(0, 3).map((d) => Math.exp(-K.dyeNat * passes * d * at.liquid / K.restM));
/** The laid flow's gradient at a place, per second: a straight flow times a ramp, by the product rule. */
const flow = (K, L, uv) => {
  const G = L.flow ?? [0, 0, 0, 0], r = L.flowRamp ?? [0, 0], q = uv.map((v) => v - 0.5), s = 1 + r[0] * q[0] + r[1] * q[1];
  return G.map((g, i) => K.flowUv * (g * s + (G[i < 2 ? 0 : 2] * q[0] + G[i < 2 ? 1 : 3] * q[1]) * r[i % 2]));
};

/* ── Schlieren ─────────────────────────────────────────────────────────── */
function schlieren(K, c, uv) {
  const at = laidAt(K, c.lay, uv), [gain, knife] = c.params, e = room(c.over, at.bend);
  const I = clamp01(0.5 + gain * (e[0] * Math.cos(knife) + e[1] * Math.sin(knife)));
  return through(K, c.lay, at, 1).map((t) => t * I);
}

/* ── Mica ──────────────────────────────────────────────────────────────── */
/**
 * Where the flakes point and how alike, from Jeffery's equation itself: one
 * flake is carried by small steps until it stops or has gone round a whole
 * turn. Where it stops every flake does. Where it goes round, the time it
 * spends at each angle is the share of the flakes found there, so the mean of
 * exp(2ip) over its turn is theirs. The lens's law is the closed form of this.
 */
function flakes(K, L, uv) {
  const [ux, uy, vx, vy] = flow(K, L, uv), r = K.mica.aspect, lambda = (1 - r * r) / (1 + r * r);
  const e1 = (ux - vy) / 2, e2 = (uy + vx) / 2, w = (vx - uy) / 2, rate = Math.hypot(e1, e2, w);
  if (!(rate > 1e-12)) return { order: 0, angle: 0, shear: 0 };
  const turn = (p) => w - lambda * (e2 * Math.cos(2 * p) - e1 * Math.sin(2 * p));
  const dt = 0.002 / rate;
  let p = 0.3, c = 0, s = 0, t = 0;
  for (let i = 0; i < 200000; i++) {
    const a = turn(p), b = turn(p + a * dt / 2), d = turn(p + b * dt / 2), f = turn(p + d * dt), step = dt * (a + 2 * b + 2 * d + f) / 6;
    c += Math.cos(2 * p + step) * dt; s += Math.sin(2 * p + step) * dt; t += dt;
    p += step;
    if (Math.abs(p - 0.3) >= Math.PI) return { order: Math.hypot(c, s) / t, angle: Math.atan2(s, c) / 2, shear: 2 * Math.hypot(e1, e2) };
  }
  return { order: 1, angle: p, shear: 2 * Math.hypot(e1, e2) };
}
function mica(K, c, uv) {
  const M = K.mica, at = laidAt(K, c.lay, uv);
  const F = (c.lay.flowRamp ? null : c.flakes) ?? (c.flakes = flakes(K, c.lay, uv)), rate = F.shear * c.params[0], order = F.order * rate / (rate + M.forget);
  // The lean that throws the lamp straight up, and the angle a flake leaning the same way at another bearing misses it by.
  const lean = (Math.PI / 2 - M.elevation) / 2, normal = (b) => [Math.sin(lean) * Math.cos(b), Math.sin(lean) * Math.sin(b), Math.cos(lean)];
  const lamp = normal(0), glint = (b) => {
    const miss = (x) => { const v = normal(x); return v[0] * lamp[0] + v[1] * lamp[1] + v[2] * lamp[2]; };
    return Math.exp(-(1 - Math.max(miss(b), miss(b + Math.PI))) / (1 - Math.cos(M.spread)));
  };
  let mean = 0;
  for (let i = 0; i < 720; i++) mean += glint(2 * Math.PI * (i + 0.5) / 720) / 720;
  const seen = room(c.over, [Math.cos(F.angle), Math.sin(F.angle)]);
  const I = M.grey * (1 - order + order * glint(Math.atan2(seen[1], seen[0]) - M.bearing) / mean);
  return through(K, c.lay, at, 2).map((t) => t * I);
}

/* ── Pearls ────────────────────────────────────────────────────────────── */
function pearls(K, c, uv, plate) {
  const P = K.pearls, at = laidAt(K, c.lay, uv), [Z] = c.params;
  if (!(at.oil > P.skin)) return null;
  const land = uv.map((v, i) => v + Z * at.bend[i] / K.dishM);
  // A dome of oil is a lens of focal length R / (n - 1): it squeezes the light by 1 - Z / f both ways. Tilt alone squeezes nothing.
  const squeeze = at.inside ? (1 - Z * (K.oilN - 1) / c.lay.cap.R) ** 2 : 1;
  const gather = Math.min(P.limit, 1 / Math.max(squeeze, 1e-9));
  return plate(texelOver(c.over, c.size, land)).map((v) => v * gather);
}

/* ── Odd viscosity ─────────────────────────────────────────────────────── */
function odd(K, c, uv) {
  const at = laidAt(K, c.lay, uv), G = flow(K, c.lay, uv), turn = c.params[0] * (G[2] - G[1]) * at.liquid / K.restM;
  const T = through(K, c.lay, at, 1), out = [0, 0, 0];
  // Malus: the light through a second polariser 45 degrees on, the plane turned toward it.
  K.bands.nm.forEach((nm, b) => { const I = Math.cos(Math.PI / 4 - turn * (K.odd.nm / nm) ** 2) ** 2; for (let k = 0; k < 3; k++) out[k] += K.bands.rgb[b][k] * I; });
  return out.map((v, k) => v * T[k]);
}

/* ── Opal ──────────────────────────────────────────────────────────────── */
function opalNm(K, c, uv) {
  const O = K.opal, at = laidAt(K, c.lay, uv), [lift, twist] = c.params;
  // Snell into the liquid crystal at the surface's own tilt, then Bragg at the angle inside.
  const inside = Math.asin(Math.sin(Math.atan(lift * Math.hypot(...at.slope))) / O.n), pitch = O.hostNm / O.n / (1 + twist * dyeAt(c.lay, uv)[3]);
  return { nm: O.n * pitch * Math.cos(inside), wide: O.dn * pitch };
}
function opal(K, c, uv) {
  const { nm, wide } = opalNm(K, c, uv), out = [0, 0, 0];
  // A bell `wide` across at half its height is a half at half of that from its middle.
  K.bands.nm.forEach((b, i) => { const g = 2 ** -(((b - nm) / (wide / 2)) ** 2); for (let k = 0; k < 3; k++) out[k] += K.bands.rgb[i][k] * g * K.opal.light / 2; });
  return out;
}

const WORKS = { schlieren, mica, pearls, oddviscosity: odd, opal };

/** Five places spread over the plate. */
const FIVE = [[128, 128], [70, 90], [190, 60], [60, 200], [200, 180]];
const sum = (v) => v[0] + v[1] + v[2];
const spread = (rows) => Math.max(...rows.map(sum)) - Math.min(...rows.map(sum));

/**
 * Whether a case's plate is the same all over and only the lens is drawn: then
 * the whole picture is one colour, the hand's, and the check asks it of every
 * texel. Five texels cannot see what is painted between them.
 */
export const even = (c) => c.lens !== 'pearls' && !['slope', 'cap', 'index', 'flowRamp', 'dyeRamp'].some((k) => c.lay[k]) && (c.over.mix ?? 1) === 1;

/** The dials each lens is to rest at, from its own law's constants: what the app draws it with (engine/frame/draw.ts). `detailOnly` is the knife's: the Lens Detail dial is not to turn it. */
export const restingDials = (K) => ({
  schlieren: { params: [K.schlieren.gain, K.schlieren.knife], detailOnly: true }, mica: { params: [K.mica.gain], detailOnly: false },
  pearls: { params: [K.pearls.throw], detailOnly: false }, oddviscosity: { params: [K.odd.gain], detailOnly: false },
  opal: { params: [K.opal.lift, K.opal.twist], detailOnly: false },
});

/**
 * Every case, by lens. The dials the cases are drawn with are numbers of their
 * own and not the lens's resting ones, so whoever tunes those on a real look
 * leaves these lines asking what they asked. K is what the page says the lenses are built with (lab-lens.ts, `five`). */
export function byHandCases(K) {
  const D = 0.002, dyed = [0.05, 0.12, 0.02, 0.1], M = K.mica;
  const S = { gain: 40, knife: 0.6 }, P = { throw: 0.006 }, O = { gain: 0.25 }, L = { lift: 1, twist: 1 };
  // The last two plates of each lens are another plate at every place, deeper than rest and sloping, so one that reads anything at the pixel instead of at the liquid under it is off.
  const varied = { depth: 0.0028, dyeRamp: [0.9, -0.7] }, stirred = { ...varied, slope: [0.006, -0.004], flowRamp: [0.8, 0.6] };
  const cases = [];
  const add = (lens, kind, params, name, lay, over = {}, more = {}) => cases.push({ lens, kind, name, lay, over, params: more.params ?? params, at: FIVE, tol: 0.003, ...more, hand: WORKS[lens] });
  const finish = (lens, kind, params, lay, more = {}) => {
    add(lens, kind, params, 'on a turned, zoomed, moved plate, mixed 0.6 over it as light, the room at 0.7', lay, { ...TURN, mix: 0.6, lamp: 0.7 }, more);
    add(lens, kind, params, 'on Physical, mixed 0.6: the chain\'s light, not encoded', lay, { physical: true, mix: 0.6 }, more);
  };

  const sch = (...a) => add('schlieren', 1, [S.gain, S.knife], ...a);
  sch('a level dish is the bench\'s even grey', { depth: D });
  sch('a tilted dish, dyed, is brighter by its tilt across the knife', { depth: D, slope: [0.02, 0.006], dye: dyed });
  sch('tilted the other way it is darker', { depth: D, slope: [-0.02, -0.006] });
  const along = [-Math.sin(S.knife) * 0.02, Math.cos(S.knife) * 0.02];
  sch('a tilt along the knife\'s edge changes nothing', { depth: D, slope: along });
  sch('tilted past the whole source it is full light and no more', { depth: D, slope: [0.12, 0.08] });
  sch('a level dish whose index rises (a warm side) bends light too', { depth: D, index: [4, 1.5] });
  // Off its own axis, and near enough to it that the knife cuts some of the source and not all: 8 texels is 4 mm of the dish.
  sch('a cap of oil bends light by its own thickness and index', { depth: D, cap: { x: 0, y: 0, R: 0.2, rim: 0.03 } }, {}, { at: [[128, 128], [124, 130], [133, 126], [130, 133]], tells: (h) => [spread(h) > 0.3, `the hand's brightness spans ${(spread(h) / 3).toFixed(3)}`] });
  finish('schlieren', 1, [S.gain, S.knife], { ...varied, slope: [0.02, -0.004], dye: dyed });

  const mic = (...a) => add('mica', 0, [1], ...a);
  // A gradient of 3 in the solver's units over the plate is 0.8 a second: a firm stir.
  const G = 3, pure = (deg) => { const a = 2 * deg * Math.PI / 180; return [G * Math.cos(a), G * Math.sin(a), G * Math.sin(a), -G * Math.cos(a)]; };
  mic('flakes in a still dish point every way: the even grey', { depth: D, dye: dyed });
  mic('so do flakes in a flow that only turns', { depth: D, flow: [0, -G, G, 0] });
  const lampDeg = M.bearing * 180 / Math.PI;
  mic('a stretch across the lamp stands the flakes to it: bright', { depth: D, flow: pure(lampDeg + 90) }, {}, { tells: (h) => [h[0][0] > 2 * M.grey, `by hand ${h[0][0].toFixed(3)}, the even grey ${M.grey}`] });
  mic('a stretch toward the lamp turns them from it: dark', { depth: D, flow: pure(lampDeg) }, {}, { tells: (h) => [h[0][0] < M.grey / 2, `by hand ${h[0][0].toFixed(3)}, the even grey ${M.grey}`] });
  for (const off of [62, 104, 123]) mic(`a stretch ${off} degrees from the lamp`, { depth: D, flow: pure(lampDeg + off) });
  // Turned on so the gradient falls near the lamp, where the picture is steepest in the angle: the squeezing axis is 45 degrees off it.
  const shear = (deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), g = 2 * G; return [-g * c * s, g * c * c, -g * s * s, g * c * s]; };
  // Plain shear is where a flake only just stops, and there its angle goes as the square root of what is left: the velocity's half floats, 0.3% of a difference over two of its cells, are 2 degrees of the flake in the worst texel of the picture (0.052 of light). The five texels keep the common bar.
  for (const off of [-90 + 14, -90 - 22]) mic(`plain shear, its gradient ${off + 90} degrees from the lamp: the flakes lie in the stream's sheets`, { depth: D, flow: shear(lampDeg + off) }, {}, { all: 0.06 });
  mic('a stretch with half as much spin turns the flakes on from the squeezing axis', { depth: D, flow: pure(lampDeg + 70).map((v, i) => v + [0, -G / 2, G / 2, 0][i]) });
  mic('twice as much spin as stretch: they tumble, and are a little alike', { depth: D, flow: pure(lampDeg + 50).map((v, i) => v + [0, -2 * G, 2 * G, 0][i]) });
  mic('a slow flow lines up fewer than it loses', { depth: D, flow: pure(lampDeg + 90).map((v) => v * 0.05) });
  mic('the dial: a flow that counts a tenth as much', { depth: D, flow: pure(lampDeg + 90) }, {}, { params: [0.1] });
  finish('mica', 0, [1], { ...stirred, flow: pure(lampDeg + 75), dye: dyed });

  const prl = (...a) => add('pearls', 8, [P.throw], ...a);
  const cap = (R, rim = 0.016, x = 0.004, y = -0.003) => ({ depth: D, cap: { x, y, R, rim } });
  const about = [[128, 128], [122, 121], [135, 124], [124, 133], [131, 119]];
  prl('no oil: the lens is the plate, to the bit', { depth: D, slope: [0.02, 0.01], dye: dyed }, {}, { at: FIVE, whole: 0 });
  prl('an even film of oil is the plate too', { depth: D, oil: 1e-4 }, {}, { tol: 0.002, whole: 0.002 });
  prl('a cap of oil gathers light as its focal length says', cap(0.05), {}, { at: about, tol: 0.006, tells: (h, p) => [sum(h[0]) > 1.1 * sum(p[0]), `brighter than the plate ${(sum(h[0]) / sum(p[0])).toFixed(3)} times by hand`] });
  prl('with a longer throw it gathers more, and from further', cap(0.05), {}, { at: about, params: [0.03], tol: 0.012, tells: (h, p) => [sum(h[0]) > 1.6 * sum(p[0]), `${(sum(h[0]) / sum(p[0])).toFixed(3)} times by hand`] });
  prl('at the focus it is as bright as the lamp is small, and no more', cap(0.05), {}, { at: about, params: [0.05 / (K.oilN - 1)], tol: 0.05 });
  prl('a tilted sheet of oil moves the picture and gathers nothing', { depth: D, slope: [0.12, -0.09], oil: 2e-4 }, {}, { params: [0.12], tol: 0.006 });
  prl('on a turned, zoomed, moved plate, mixed 0.6 over it as light, the room at 0.7', cap(0.04), { ...TURN, mix: 0.6, lamp: 0.7 }, { at: [[186, 125], [177, 134], [195, 116], [192, 137]], params: [0.02], tol: 0.012 });
  prl('on Physical, mixed 0.6: the chain\'s light, not encoded', cap(0.04), { physical: true, mix: 0.6 }, { at: about, params: [0.02], tol: 0.012 });

  const od = (...a) => add('oddviscosity', 7, [O.gain], ...a);
  const turn = (v) => [0, -v / 2, v / 2, 0];
  od('a still dish is an even grey', { depth: D });
  od('so is one that only stretches: that is not turning', { depth: D, flow: pure(25) });
  od('a dish turning one way is bright', { depth: D, flow: turn(4), dye: dyed }, {}, { tells: (h) => [Math.abs(h[0][0] - 0.5) > 0.1, `by hand ${h[0].map((v) => v.toFixed(3)).join(' ')}`] });
  od('turning the other way it is as dark', { depth: D, flow: turn(-4) });
  od('turned far, the bands part into colours', { depth: D, flow: turn(14) }, {}, { tells: (h) => [Math.max(...h[0]) - Math.min(...h[0]) > 0.2, `by hand ${h[0].map((v) => v.toFixed(3)).join(' ')}`] });
  od('twice the depth turns it twice as far', { depth: 2 * D, flow: turn(3) });
  od('plain shear turns at half its rate, and shows', { depth: D, flow: [0, 4, 0, 0] });
  finish('oddviscosity', 7, [O.gain], { ...stirred, flow: turn(4), dye: dyed });

  const op = (...a) => add('opal', 5, [L.lift, L.twist], ...a);
  const dope = (a) => [0.3, 0.1, 0.2, a];
  op('undyed, its colour is past the red an eye sees: dark', { depth: D }, {}, { tells: (h) => [sum(h[0]) / 3 < 0.15, `by hand ${h[0].map((v) => v.toFixed(3)).join(' ')}`] });
  for (const a of [0.22, 0.42, 0.68]) op(`dyed ${a}: the helix tightens`, { depth: D, dye: dope(a) }, {}, { nm: true, tells: (h) => [Math.max(...h[0]) - Math.min(...h[0]) > 0.2, `by hand ${h[0].map((v) => v.toFixed(3)).join(' ')}`] });
  op('the thick of a dye is past the violet: dark again', { depth: D, dye: dope(1.4) }, {}, { tells: (h) => [sum(h[0]) / 3 < 0.15, `by hand ${h[0].map((v) => v.toFixed(3)).join(' ')}`] });
  op('a real tilt moves the colour toward blue', { depth: D, slope: [0.3, 0.2], dye: dope(0.42) }, {}, { nm: true });
  op('and a lifted one further', { depth: D, slope: [0.3, 0.2], dye: dope(0.42) }, {}, { params: [3, L.twist], nm: true });
  op('the twist dial', { depth: D, dye: dope(0.42) }, {}, { params: [L.lift, 0.6 * L.twist], nm: true });
  finish('opal', 5, [L.lift, L.twist], { ...varied, slope: [0.3, -0.1], cap: { x: 0.01, y: -0.02, R: 0.4, rim: 0.12 }, dye: dope(0.5) });
  return cases;
}

/** The finished colour by hand at a texel: the lens's light over the plate's. `plate(x, y)` is the plate's picture between its texels, as light. */
export function byHand(K, c, texel, plate) {
  const under = plate(texel), lens = c.hand(K, c, plateUv(c.over, c.size, texel), plate);
  if (!lens) return { under, colour: c.over.physical ? under : under.map((v) => v ** (1 / 2.2)), lens: under };
  const m = c.over.mix ?? 1, light = lens.map((v, k) => under[k] + (v - under[k]) * m);
  return { under, lens, colour: c.over.physical ? light : light.map((v) => Math.max(0, v) ** (1 / 2.2)), nm: c.nm ? opalNm(K, c, plateUv(c.over, c.size, texel)).nm : undefined };
}
