/*
  Bubble Drift and Bubble Raft (PLAN 38h-20, src/lib/bubbleDrift.ts).

  A bubble on a real level plate is not parked. It slides to where the gap is
  wider, because flat it has more surface than it needs; it swims toward
  weaker surface tension (warmer, soapier, more alcohol), because the pull
  along its rim is stronger on one side; and on an open surface it falls
  toward its neighbours and stays with them. The two dials scale those forces
  from none (0) through nature's (0.5) to about 32 times nature's (1).

  What this asks, on the real `BubbleField` and nothing drawn. Each line has a
  control in it that could not pass if the line measured nothing:

    1. Off is off: with both dials at 0 on a tilted gap, a hot side and a
       neighbour in reach, nothing moves, and a field that had the dials up
       and then down again is as still. And each dial moves only its own
       force: crossed, every other line here still passed.
    2. A small ball in a warm gradient goes at Young, Goldstein and Block's
       speed for a bubble, R·|∇σ|/(2μ) (1959), less the glasses' own drag,
       toward the warm side and back again when the warm side changes. The
       dial scales it by three decades from 0 to 1, nature in the middle. A
       flat bubble swims by the band of wall it has and not as a ball would.
    3. Alcohol poured on one side draws a bubble to it, along either axis, at
       the speed its slope gives.
    4. A flat bubble goes to the wide middle of the curved dish. Its force is
       worked out here by a second route, the surface energy of a rounded disc
       of the same volume at two gaps, and compared with the one the speed
       implies, and it comes in alike from the right, above and below. A
       ball, which touches neither glass, does not move.
    5. The pull between two small bubbles falls off with distance as K₁(d/L)
       (Nicolson 1949; Kralchevsky and Nagayama 2000), K₁ from its integral
       here, its size is the one two dimples of that weight should have, and
       it is the same on both.
    6. Seven scattered bubbles end as one raft: every one touching another, all
       seven still there, none pushed into another, and the raft then lies
       still: pulls between bubbles cannot carry the whole of them anywhere.
       With the dial at 0 they stay scattered.
    7. A bubble on the straw does not move, and draws the free one to it.
    8. The path does not depend on the frame rate.
    9. Both dials at the top, a crowded dish in a flow: every number finite,
       every bubble on the plate, none faster than the liquid could be shoved
       aside.
   9c. A crowd of 128 with both dials at 0.8 gathers in one raft, and none of
       it is crushed into another, lying still or stirred.
   10. The app's own frame (`stepPlateBubbles`) hands over the settings, the
       dish's curve and the plate's warmth: drop any and a line here is red.
   11. It can be seen: at nature's own setting a 4 mm bubble halfway out
       travels at least its own radius in ten seconds.

  Node only, a few seconds.
*/
import { build } from 'esbuild';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };

// One bundle, so the field the frame steps is the class made here.
const out = await build({
  stdin: {
    contents: `export { BubbleField } from './src/lib/bubbles';
      export { makeRng } from './src/lib/rng';
      export { pouredOf } from './src/lib/bubbleLiquid';
      export { stepPlateBubbles } from './src/sim/speciesPoll';
      export { DEFAULT_LIQUID_TYPES } from './src/bottles';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'warning',
});
const { BubbleField, makeRng, pouredOf, stepPlateBubbles, DEFAULT_LIQUID_TYPES } =
  await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);

const N = 192, DT = 1 / 60;
const M = 0.2 / N; // metres a cell on the 0.2 m dish
const H = 1e-3; // half the flat 2 mm gap
const still = () => [0, 0];
const field = (settings, curve = 0, rng = undefined) => {
  const f = new BubbleField(N, rng);
  f.liquid(settings);
  f.gapCurve = curve;
  return f;
};
/** A bubble put down whole, of radius `mm` millimetres. */
const put = (f, x, y, mm) => {
  f.spawn(x, y, 2, 1, 0);
  const b = f.bubbles[f.bubbles.length - 1];
  b.x = x; b.y = y; b.r = (mm * 1e-3) / M; b.inject = 0;
  return b;
};
const run = (f, seconds, dt = DT, flow = still) => {
  for (let k = Math.round(seconds / dt); k > 0; k--) f.step(dt, flow, 0, 0, 0);
};
/** Speed over the first step, metres a second: before the bubble has gone anywhere or changed. */
const speed = (f, b) => {
  const x = b.x, y = b.y;
  f.step(DT, still, 0, 0, 0);
  return [((b.x - x) * M) / DT, ((b.y - y) * M) / DT];
};
/** The force the drag says a flat bubble of radius R moving at U feels: the liquid's own, the films on the glass (Bretherton 1961), and the push aside. */
const dragForce = (f, R, h, U) => (6 * Math.PI * f.liquidMu * R * R * U) / h
  + 4.7 * 2 * 1.683 * f.liquidSigma * (R - h) * ((f.liquidMu * U) / f.liquidSigma) ** (2 / 3)
  + 0.5 * 860 * (Math.PI * h * h + 4 * h * (R - h)) * U * U;
const pct = (v) => `${(100 * v).toFixed(1)}%`;

console.log('Bubble Drift and Bubble Raft (PLAN 38h-20)\n');

// ── 1. Off is off ──────────────────────────────────────────────────────────
{
  const travel = (before, now) => {
    const f = field(before, 0.5);
    f.warmth = (x) => x * 0.2;
    const bs = [put(f, 140, 96, 4), put(f, 150, 96, 2), put(f, 60, 60, 0.5)];
    if (before !== now) { run(f, 0.5); f.liquid(now); }
    const from = bs.map((b) => [b.x, b.y]);
    run(f, 3);
    return Math.max(...bs.map((b, i) => Math.hypot(b.x - from[i][0], b.y - from[i][1])));
  };
  const zero = { bubbleDrift: 0, bubbleRaft: 0 }, half = { bubbleDrift: 0.5, bubbleRaft: 0.5 };
  const never = travel({}, {}), off = travel(zero, zero), after = travel(half, zero), on = travel(half, half);
  check('both dials at 0, nothing moves by itself, and turning them back down stops it',
    never === 0 && off === 0 && after === 0 && on > 1,
    `farthest in 3 s: never set ${never}, at 0 ${off}, up then down ${after}, at 0.5 (the control) ${on.toFixed(2)} cells`);

  /*
    Every other line turns up the one dial it is about, or both. A model that
    fed either dial to all three forces passed all of them, so here each dial
    stands alone where only the other's force exists.
  */
  const alone = field({ bubbleRaft: 0.5 }, 0.5);
  alone.warmth = (x) => x * 0.2;
  const [ru, rv] = speed(alone, put(alone, 140, 80, 4));
  const two = field({ bubbleDrift: 0.5 });
  const [du, dv] = (put(two, 99, 96, 0.5), speed(two, put(two, 96, 96, 0.5)));
  check('each dial moves only its own force', ru === 0 && rv === 0 && du === 0 && dv === 0,
    `Rafts alone, one bubble in a warm curved dish ${ru}, ${rv}; Drift alone, two bubbles 3 cells apart on an even one ${du}, ${dv} m/s`);
}

// ── 2. The warm side: Young, Goldstein and Block ───────────────────────────
{
  const perMetre = 100; // K/m: ten kelvin over ten centimetres
  const slopeOfSigma = 1e-4 * perMetre; // liquids lose about 0.1 mN/m a kelvin
  const errs = [], shown = [];
  for (const mm of [0.3, 0.5, 0.8]) {
    const f = field({ bubbleDrift: 0.5 });
    f.warmth = (x) => x * M * perMetre;
    const b = put(f, 96, 96, mm);
    const [u, v] = speed(f, b);
    const R = mm * 1e-3;
    const law = (R * slopeOfSigma) / (2 * f.liquidMu) / (1 + 0.5 * (R / H) ** 2);
    errs.push(Math.abs(u / law - 1) + Math.abs(v / law));
    shown.push(`${mm} mm ${(u * 1e3).toFixed(4)} against ${(law * 1e3).toFixed(4)} mm/s`);
  }
  check('a small ball swims to the warm side at R·|∇σ|/2μ, less the glasses\' drag (within 2%)', Math.max(...errs) < 0.02, `${shown.join(', ')}; worst ${pct(Math.max(...errs))}`);

  const way = (kx, ky) => {
    const f = field({ bubbleDrift: 0.5 });
    f.warmth = (x, y) => (x * kx + y * ky) * M * perMetre;
    return speed(f, put(f, 96, 96, 0.5));
  };
  const back = way(-1, 0), up = way(0, 1), one = way(1, 0), even = way(0, 0);
  check('warm on the other side, or above, turns it; an even plate leaves it',
    back[0] < 0 && Math.abs(back[0] + one[0]) < 1e-9 && Math.abs(up[1] - one[0]) < 1e-9 && Math.abs(up[0]) < 1e-9 && even[0] === 0 && even[1] === 0,
    `x ${(one[0] * 1e3).toFixed(3)}, −x ${(back[0] * 1e3).toFixed(3)}, y ${(up[1] * 1e3).toFixed(3)}, even ${even[0]} mm/s`);

  // The dial's own ramp: a decade and a half either side of nature. A small ball in thick oil goes as the force on it.
  const at = (v) => { const f = field({ bubbleDrift: v }); f.warmth = (x) => x * M * perMetre; return speed(f, put(f, 96, 96, 0.3))[0]; };
  const ramp = [0.25, 0.75, 1].map((v) => [at(v) / at(0.5), 10 ** ((v - 0.5) * 3)]);
  check('the dial runs from a thirtieth of nature to 32 times it (within 3%)', ramp.every(([got, law]) => Math.abs(got / law - 1) < 0.03),
    ramp.map(([got, law], i) => `at ${[0.25, 0.75, 1][i]} ${got.toFixed(3)} times nature (${law.toFixed(3)})`).join(', '));

  /*
    Past the glass the wall that swims is a band one gap tall and not a
    sphere: 2πR·h·|∇σ|, so four times less than a ball's form gives at 4 mm.
    The speed is turned back into a force with the drag's own terms, so this
    line holds the force and says nothing of the drag.
  */
  const flats = [3, 4, 6].map((mm) => {
    const f = field({ bubbleDrift: 0.5 });
    f.warmth = (x) => x * M * perMetre;
    const [u] = speed(f, put(f, 96, 96, mm));
    return dragForce(f, mm * 1e-3, H, Math.abs(u)) * Math.sign(u) / (2 * Math.PI * mm * 1e-3 * H * slopeOfSigma);
  });
  check('a flat bubble swims by the band of wall it has, one gap tall (within 2%)', flats.every((q) => Math.abs(q - 1) < 0.02),
    `force over 2πR·h·|∇σ| at 3, 4 and 6 mm: ${flats.map((q) => q.toFixed(4)).join(', ')}`);
}

// ── 3. Alcohol on one side ─────────────────────────────────────────────────
{
  const L = 64;
  const toward = (amount, along = 'x') => {
    const f = field({ bubbleDrift: 0.5 });
    const behaviour = DEFAULT_LIQUID_TYPES.find((t) => t.id === 'alcohol').behaviour;
    const poured = pouredOf(behaviour, f.liquidSigma);
    const lnNu = Math.log(2.4); // isopropyl alcohol, 2.4 times water's kinematic viscosity
    const data = new Float32Array(L * L * 4);
    // Alcohol to the right (or toward +y), over a front about a centimetre wide.
    for (let iy = 0; iy < L; iy++) for (let ix = 0; ix < L; ix++) {
      const s = amount * Math.min(1, Math.max(0, ((along === 'x' ? ix : iy) - L / 2 + 2) / 4)), at = (ix + iy * L) * 4;
      data[at] = s; data[at + 1] = s * lnNu; data[at + 3] = s * 1.4;
    }
    f.species({ L, data }, poured);
    return { u: speed(f, put(f, 96, 96, 0.8)), drop: f.liquidSigma - poured.sigma };
  };
  /*
    The band is today's reading (17.4 mm/s) and a fifth either side, not a
    law: the front is read through the liquid's own coarse grid. A ball in
    clean oil on that slope gives 11, and alcohol is the thinner liquid. What
    it holds is the size, since "more than nothing" passed a slope 20 times
    too shallow, and the second axis, which nothing read at all.
  */
  const wet = toward(1), side = toward(1, 'y'), dry = toward(0);
  check('alcohol draws a bubble to it, on either axis, at the speed its slope gives (14 to 21 mm/s)',
    wet.drop > 0.002 && wet.u[0] > 14e-3 && wet.u[0] < 21e-3 && Math.abs(side.u[1] / wet.u[0] - 1) < 0.01 && dry.u[0] === 0,
    `${(wet.u[0] * 1e3).toFixed(2)} mm/s along x, ${(side.u[1] * 1e3).toFixed(2)} along y, toward ${(wet.drop * 1e3).toFixed(1)} mN/m less tension; with none poured ${dry.u[0]}`);
}

// ── 4. The wide middle of a curved dish ────────────────────────────────────
{
  /*
    The second route. A flattened bubble is a disc of radius a with a half
    round rim of radius h: area 2πa² + 2π²ah + 4πh², volume
    2πa²h + π²ah² + 4πh³/3. Hold the volume, change the gap, and the surface
    energy σ·area falls as the gap opens; how fast, along the dish, is the
    force. The model takes the other road (the pressure in the bubble on the
    glass it lies against), and the rounded disc is itself a near shape and
    not the exact one, so they agree better the flatter the bubble: 15%.
  */
  const area = (a, h) => 2 * Math.PI * a * a + 2 * Math.PI ** 2 * a * h + 4 * Math.PI * h * h;
  const volume = (a, h) => 2 * Math.PI * a * a * h + Math.PI ** 2 * a * h * h + (4 / 3) * Math.PI * h ** 3;
  const flatFor = (V, h) => {
    const p = Math.PI ** 2 * h * h, q = (4 / 3) * Math.PI * h ** 3 - V;
    return (-p + Math.sqrt(p * p - 8 * Math.PI * h * q)) / (4 * Math.PI * h);
  };
  // The default dish: 2 mm of liquid, bowed by half: 3 mm in the middle, 1 mm at the rim.
  const gapAt = (x) => { const r = Math.abs(x / N - 0.5) * 2; return 2e-3 - 2e-3 * (r * r - 0.5); };
  const errs = [], shown = [];
  for (const mm of [4, 6, 8]) {
    const f = field({ bubbleDrift: 0.5 }, 0.5);
    const x = 96 + 48, b = put(f, x, 96, mm);
    const sigma = f.liquidSigma;
    const [u] = speed(f, b);
    const R = mm * 1e-3, h = gapAt(x) / 2, a = R - h, V = volume(a, h);
    const hOut = gapAt(x + 0.5) / 2, hIn = gapAt(x - 0.5) / 2;
    const byEnergy = (sigma * (area(flatFor(V, hOut), hOut) - area(flatFor(V, hIn), hIn))) / M;
    const U = Math.abs(u), bySpeed = dragForce(f, R, h, U);
    errs.push(Math.abs(bySpeed / byEnergy - 1));
    shown.push(`${mm} mm ${(bySpeed * 1e6).toFixed(1)} against ${(byEnergy * 1e6).toFixed(1)} µN, ${(U * 1e3).toFixed(2)} mm/s inward`);
    if (!(u < 0)) errs.push(Infinity);
  }
  check('a flat bubble is pushed to the wide middle by the surface it would save (within 15%)', Math.max(...errs) < 0.15, `${shown.join('; ')}; worst ${pct(Math.max(...errs))}`);

  const down = (x, y) => { const f = field({ bubbleDrift: 0.5 }, 0.5); return speed(f, put(f, x, y, 6)); };
  const right = down(144, 96), above = down(96, 144), below = down(96, 48);
  check('the push is to the middle whichever side it starts on',
    right[0] < 0 && right[1] === 0 && above[0] === 0 && below[0] === 0 && Math.abs(above[1] - right[0]) < 1e-9 && Math.abs(below[1] + right[0]) < 1e-9,
    `from the right ${(right[0] * 1e3).toFixed(3)}, from +y ${(above[1] * 1e3).toFixed(3)}, from −y ${(below[1] * 1e3).toFixed(3)} mm/s`);

  /*
    Four minutes, not one. The bowl is flat at its lowest point, so the push
    dies away with the distance left, and against films on the glass a speed
    goes as the push to the power 3/2: the distance left falls as one over the
    square of the time, not away to nothing. After a minute 11 cells are left.
  */
  const reach = (mm, curve, x = 144) => { const f = field({ bubbleDrift: 0.5 }, curve), b = put(f, x, 96, mm); run(f, 240); return b.x - 96; };
  const flat = reach(6, 0.5), level = reach(6, 0), ball = reach(0.5, 0.5), left = reach(6, 0.5, 48);
  check('it comes to rest in the middle from either side; a ball, or an even gap, does not move',
    Math.abs(flat) < 4 && Math.abs(left) < 4 && level === 48 && ball === 48,
    `from 48 cells out, after four minutes: 6 mm ${flat.toFixed(1)}, from the other side ${left.toFixed(1)}, even gap ${level}, 0.5 mm ball ${ball}`);
}

// ── 5. The pull between two ────────────────────────────────────────────────
const lengthOf = (f) => Math.sqrt(f.liquidSigma / (860 * 9.81));
{
  // K₁(x) = ∫₀^∞ e^(−x·cosh t)·cosh t dt.
  const K1 = (x) => { let s = 0; const dt = 0.002; for (let t = dt / 2; t < 12; t += dt) s += Math.exp(-x * Math.cosh(t)) * Math.cosh(t) * dt; return s; };
  const pair = (d, a = 0.5, b = 0.5) => {
    const f = field({ bubbleRaft: 0.5 });
    const p = put(f, 96 - d / M / 2, 96, a), q = put(f, 96 + d / M / 2, 96, b);
    const px = p.x, qx = q.x;
    f.step(DT, still, 0, 0, 0);
    return { p: p.x - px, q: q.x - qx, L: lengthOf(f) };
  };
  const near = pair(2e-3), errs = [], shown = [];
  for (const mm of [3, 4, 6, 8]) {
    const far = pair(mm * 1e-3);
    const got = far.p / near.p, law = K1((mm * 1e-3) / near.L) / K1(2e-3 / near.L);
    errs.push(Math.abs(got / law - 1));
    shown.push(`${mm} mm ${got.toFixed(4)} (${law.toFixed(4)})`);
  }
  check('two small bubbles pull as K₁(d/L), so it fades with distance (within 4%)', near.p > 0 && Math.max(...errs) < 0.04,
    `capillary length ${(near.L * 1e3).toFixed(2)} mm; against 2 mm apart: ${shown.join(', ')}; worst ${pct(Math.max(...errs))}`);
  /*
    Its size, not only its shape: each weighs W = ρg·4πR³/3 upward and digs a
    dimple, and the other slides down it at W²·K₁(d/L)/(2πσL). Over the drag
    on a ball between two glasses, 4πμR·(1 + ½(R/h)²). 15%, since the two are
    near enough that their walls' own growth in the step shows.
  */
  {
    const f = field({}), R = 0.5e-3, W = (860 * 9.81 * 4 * Math.PI * R ** 3) / 3;
    const law = (W * W * K1(2e-3 / near.L)) / (2 * Math.PI * f.liquidSigma * near.L) / (4 * Math.PI * f.liquidMu * R * (1 + 0.5 * (R / H) ** 2));
    const got = (near.p * M) / DT;
    check('and as hard as two dimples that size should (within 15%)', Math.abs(got / law - 1) < 0.15,
      `two 0.5 mm balls 2 mm apart: ${(got * 1e6).toFixed(3)} µm/s against ${(law * 1e6).toFixed(3)}, ${(got / law).toFixed(3)} of it`);
  }
  // Unequal: one force on two sizes, so in this thick a liquid speed goes as one over the drag, R·(1 + ½(R/h)²).
  const odd = pair(3e-3, 0.4, 0.8), want = (0.8 * (1 + 0.5 * 0.64)) / (0.4 * (1 + 0.5 * 0.16));
  check('the pull is the same on both, so the small one does the travelling (within 3%)',
    Math.abs(near.p + near.q) < 1e-12 && odd.p > 0 && odd.q < 0 && Math.abs(-odd.p / odd.q / want - 1) < 0.03,
    `equal pair ${near.p.toExponential(3)} and ${near.q.toExponential(3)} cells; 0.4 mm goes ${(-odd.p / odd.q).toFixed(3)} times as far as 0.8 mm, drag says ${want.toFixed(3)}`);
}

// ── 6. A raft ──────────────────────────────────────────────────────────────
{
  // Seven bubbles of 2 to 3 mm, scattered over about 4 cm with 7 mm or more of clear liquid between neighbours.
  const places = [[96, 96, 3], [112, 90, 2], [104, 112, 2.5], [84, 108, 2], [80, 92, 2.5], [94, 79, 2], [120, 106, 2]]
    .map(([x, y, mm]) => [96 + (x - 96) * 0.75, 96 + (y - 96) * 0.75, mm]);
  const gather = (raft, seconds) => {
    const f = field({ bubbleRaft: raft });
    for (const [x, y, mm] of places) put(f, x, y, mm);
    let deepest = 0;
    for (let k = 0; k < seconds / DT; k++) {
      f.step(DT, still, 0, 0, 0);
      for (const a of f.bubbles) for (const b of f.bubbles) if (a !== b) deepest = Math.max(deepest, 1 - Math.hypot(a.x - b.x, a.y - b.y) / (a.r + b.r));
    }
    // How many can be reached from the first by steps between bubbles that touch.
    const bs = f.bubbles, seen = new Set([bs[0]]), queue = [bs[0]];
    while (queue.length) { const a = queue.pop(); for (const b of bs) if (!seen.has(b) && Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r < 0.25) { seen.add(b); queue.push(b); } }
    // Then ten seconds more, to see whether the raft lies still: the farthest any bubble steps in a frame, and ends up.
    const from = new Map(bs.map((b) => [b, [b.x, b.y]]));
    let step = 0;
    for (let k = 0; k < 600; k++) {
      const was = f.bubbles.map((b) => [b, b.x, b.y]);
      f.step(DT, still, 0, 0, 0);
      for (const [b, x, y] of was) step = Math.max(step, Math.hypot(b.x - x, b.y - y));
    }
    const went = Math.max(...bs.map((b) => Math.hypot(b.x - from.get(b)[0], b.y - from.get(b)[1])));
    return { left: bs.length, raft: seen.size, deepest, step, went };
  };
  const on = gather(0.9, 30), off = gather(0, 30);
  check('seven scattered bubbles gather into one raft and stay seven', on.left === 7 && on.raft === 7 && on.deepest < 0.03 && off.raft === 1,
    `after 30 s at 0.9: ${on.left} bubbles, ${on.raft} in one raft, deepest overlap ${pct(on.deepest)}; dial at 0: ${off.left} bubbles, ${off.raft} touching`);

  /*
    A raft with nothing outside it pushing cannot go anywhere: every pull and
    every contact is one bubble on another. The first build shared a contact's
    correction half and half between bubbles whose drags are not the same, so
    the contacts did not cancel, and a finished raft of unequal bubbles swam
    and spun by itself at up to 0.76 cells a frame.
  */
  check('and the finished raft lies still', on.raft === 7 && on.step < 0.01 && on.went < 0.5,
    `in the next 10 s the farthest step is ${on.step.toFixed(4)} cells a frame, and no bubble ends more than ${on.went.toFixed(3)} cells away`);

  const lasts = (raft) => {
    const f = field({ bubbleRaft: raft });
    f.warmth = null;
    put(f, 94, 96, 2); put(f, 94 + (2 * 2e-3) / M, 96, 2);
    let t = 0;
    while (f.bubbles.length === 2 && t < 120) { f.step(DT, still, 0, 0, 0); t += DT; }
    return t;
  };
  const bare = lasts(0), held = lasts(0.5);
  check('two that touch stay two for longer with the dial up', bare > 0 && bare < 60 && held > 3 * bare, `one bubble after ${bare.toFixed(1)} s at 0, ${held >= 120 ? 'not in 120' : held.toFixed(1)} s at 0.5`);
}

// ── 7. On the straw ────────────────────────────────────────────────────────
{
  const f = field({ bubbleDrift: 1, bubbleRaft: 0.75 }, 0.5);
  f.warmth = (x) => x * 0.2;
  const held = put(f, 130, 96, 3), free = put(f, 140, 100, 2);
  let deepest = 0; // the blow marks its bubble every frame, and each step takes the mark off
  for (let k = 0; k < 300; k++) { held.held = true; f.step(DT, still, 0, 0, 0); deepest = Math.max(deepest, 1 - Math.hypot(held.x - free.x, held.y - free.y) / (held.r + free.r)); }
  check('a bubble on the straw stays put and the free one comes to it', held.x === 130 && held.y === 96 && Math.hypot(free.x - 140, free.y - 100) > 2 && deepest < 0.03,
    `held at ${held.x}, ${held.y}; the free one went ${Math.hypot(free.x - 140, free.y - 100).toFixed(1)} cells, overlap at most ${pct(deepest)}`);
}

// ── 8. The frame rate ──────────────────────────────────────────────────────
{
  const at = (fps) => {
    const f = field({ bubbleDrift: 0.6, bubbleRaft: 0.6 }, 0.5);
    f.warmth = (x, y) => y * 0.05;
    const b = put(f, 140, 80, 4), c = put(f, 154, 86, 3);
    run(f, 2, 1 / fps);
    return [b.x, b.y, c.x, c.y];
  };
  const a = at(30), b = at(120), gone = Math.hypot(b[0] - 140, b[1] - 80);
  const off = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(a[2] - b[2], a[3] - b[3]));
  check('30 frames a second and 120 take the same path (within 3% of the way)', gone > 2 && off / gone < 0.03, `${gone.toFixed(2)} cells in 2 s, ${off.toFixed(3)} apart`);
}

// ── 9. The tops ────────────────────────────────────────────────────────────
{
  const f = field({ bubbleDrift: 1, bubbleRaft: 1 }, 1);
  f.warmth = (x, y) => 40 * Math.sin(x / 9) * Math.cos(y / 7);
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let k = 0; k < 90; k++) put(f, 20 + 152 * random(), 20 + 152 * random(), 0.4 + 5 * random());
  const flow = (x, y) => [(96 - y) * 2e-4, (x - 96) * 2e-4];
  let fine = true, fastest = 0;
  const start = f.bubbles.length;
  for (let k = 0; k < 600; k++) {
    const was = new Map(f.bubbles.map((b) => [b, [b.x, b.y]]));
    f.step(DT, flow, 0, 0, 0);
    for (const b of f.bubbles) {
      if (!Number.isFinite(b.x + b.y + b.r) || b.x < 0 || b.y < 0 || b.x > N || b.y > N) fine = false;
      const from = was.get(b);
      if (from) fastest = Math.max(fastest, Math.hypot(b.x - from[0], b.y - from[1]) * M / DT);
    }
  }
  check('both dials at the top in a crowded, stirred, hot dish: finite, on the plate, under 1 m/s', fine && f.bubbles.length > 0 && fastest > 0.01 && fastest < 1,
    `${start} bubbles, ${f.bubbles.length} after 10 s, fastest ${fastest.toFixed(3)} m/s`);
}

// ── 9b. A bubble blown at the open rim ────────────────────────────────────
/*
  A bubble still being blown while it vents at the dish's rim is emptied to a
  radius of exactly 0 and stays in the list while it has air to come. In the
  raft law that was a weight of 0/0, which did two things to the bubbles round
  it: those within the pull's reach stopped dead, and one it touched got a place
  that is not a number. The crowd in 9 is put down whole, so it could see
  neither. Eight are blown on the rim here beside a whole one, spread out (the
  first fault) and close together (the second), and the steps that held an
  empty bubble are counted, since without one this proves nothing.
*/
{
  const rim = (spread) => {
    const f = field({ bubbleRaft: 0.75, bubbleMelt: 0 }, 0, makeRng(1, 'rim')), kept = put(f, 178, 96, 3);
    for (let k = -4; k < 4; k++) f.spawn(96 + 94 * Math.cos(k * spread), 96 + 94 * Math.sin(k * spread), 3, 1, 0);
    let empty = 0, stalled = 0, lost = 0;
    for (let k = 0; k < 600; k++) {
      const x = kept.x;
      f.step(DT, still, 0, 0, 0);
      if (f.bubbles.some((b) => b.r === 0)) { empty++; if (kept.x === x) stalled++; }
      if (!f.bubbles.every((b) => Number.isFinite(b.x + b.y + b.r))) lost++;
    }
    return { empty, stalled, lost, there: f.bubbles.includes(kept) };
  };
  const wide = rim(0.06), close = rim(0.01);
  check('a bubble emptied at the open rim while it is blown leaves the others alone',
    [wide, close].every((r) => r.empty > 0 && r.stalled === 0 && r.lost === 0 && r.there),
    [wide, close].map((r, i) => `${i ? 'close together' : 'spread out'}: ${r.empty} steps held an empty bubble, the whole one stalled on ${r.stalled}, a place was not a number on ${r.lost} of 600`).join('; '));
}

// ── 9c. A crowd in one raft ──────────────────────────────────────────────
/*
  Filmed on the plate with 128 bubbles and both dials at 0.8: nearly all joined
  one raft, its middle was crushed until bubbles lay four cells inside each
  other, it shook, and the colour round it washed out. The largest raft any
  line above has is seven, and seven settle whatever the solve does: a push has
  to pass from the rim to the middle one contact a pass, so it is the width of
  the raft that asks for the passes.

  Real bubbles in a raft press flat against each other a little, no more. So
  once it has gathered: no pair further into each other than a fiftieth of the
  smaller one's radius, on any step rather than at the end, since an overlap
  that comes and goes is caught out between. The same crowd is then stirred,
  since a raft that only holds while nothing touches it is not much of a raft.

  The shaking is not read here. The crushed raft of the old solve trembled no
  more than the sound one does on this bench (0.004 cells a second against
  0.023), so a line for it would have passed on the fault: what shook on the
  film was the crush and the plate's own flow together, and only the crush is
  this file's.

  It runs on the film's own 512 cells and not this file's 192. A force moves a
  bubble a set distance on the dish in a step, which on the finer grid is more
  cells, so the push has more to undo.

  The controls: the crowd did gather (its largest raft is over a hundred), all
  of them are still there, so none was got rid of by merging, and the same
  crowd with the dials at 0 has no raft to crush.
*/
{
  const crowd = (dial, flow) => {
    const cells = 512, cell = 0.2 / cells, mid = cells / 2;
    const f = new BubbleField(cells, makeRng(7, 'crowd'));
    f.liquid({ bubbleDrift: dial, bubbleRaft: dial });
    f.gapCurve = 0.5;
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    while (f.bubbles.length < 128) {
      const turn = 2 * Math.PI * random(), out = 0.42 * cells * Math.sqrt(random()), r = (1 + 3 * random()) * 1e-3 / cell;
      const x = mid + out * Math.cos(turn), y = mid + out * Math.sin(turn);
      if (!f.bubbles.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r + 0.3)) continue;
      f.spawn(x, y, 2, 1, 0);
      Object.assign(f.bubbles.at(-1), { x, y, r, inject: 0 });
    }
    run(f, 20, DT, flow);
    let worst = 0, deepest = 0;
    for (let k = 0; k < 600; k++) {
      f.step(DT, flow, 0, 0, 0);
      let pairs = 0;
      f.bubbles.forEach((b, i) => f.bubbles.slice(i + 1).forEach((c) => {
        const into = b.r + c.r - Math.hypot(b.x - c.x, b.y - c.y), least = Math.min(b.r, c.r);
        if (into > 0.02 * least) pairs++;
        deepest = Math.max(deepest, into / least);
      }));
      worst = Math.max(worst, pairs);
    }
    // The largest set that touch, one to the next.
    const left = new Set(f.bubbles);
    let raft = 0;
    for (const first of f.bubbles) {
      if (!left.delete(first)) continue;
      const found = [first];
      for (const b of found) for (const c of left) if (Math.hypot(b.x - c.x, b.y - c.y) < b.r + c.r + 0.1) { left.delete(c); found.push(c); }
      raft = Math.max(raft, found.length);
    }
    return { worst, deepest, raft, there: f.bubbles.length };
  };
  const stir = (x, y) => [(256 - y) * 7e-5, (x - 256) * 7e-5];
  const said = (c) => `raft of ${c.raft}, ${c.worst} pairs overlap at worst, the deepest ${(100 * c.deepest).toFixed(1)}% of a radius`;
  const quiet = crowd(0.8, still), stirred = crowd(0.8, stir), loose = crowd(0, still);
  for (const [name, c] of [['lying still', quiet], ['stirred', stirred]]) {
    check(`128 bubbles in one raft, ${name}: none crushed into another`,
      c.raft > 100 && c.there === 128 && c.worst === 0, said(c));
  }
  check('  and with the dials at 0 the same crowd has no such raft', loose.raft < 30 && loose.there === 128 && loose.worst === 0, said(loose));
}

// ── 10. The app's own frame ────────────────────────────────────────────────
{
  const frame = (settings, { restCurve = 0, heat = 0 } = {}) => {
    const f = new BubbleField(N), b = put(f, 144, 96, heat ? 0.8 : 6);
    // Velocity's third channel is the plate's warmth in kelvin above the room.
    const view = new Float32Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) view[(x + y * N) * 4 + 2] = heat * x;
    const lead = { thinGap: true, dt: 0.0004, dtSeconds: DT, speciesPoll: { latest: null }, applySquish() {},
      gpu: { restCurve, coverMetres: 0.002, dishMetres: 0.2, rbVelView: view } };
    for (let k = 0; k < 120; k++) stepPlateBubbles(f, lead, { thinGap: 1, advection: 0.45, ...settings }, DT, 0, 0);
    return b.x - 144;
  };
  const curve = frame({ bubbleDrift: 0.5 }, { restCurve: 0.5 }), level = frame({ bubbleDrift: 0.5 });
  const warm = frame({ bubbleDrift: 0.75 }, { heat: 0.2 }), off = frame({ bubbleDrift: 0 }, { restCurve: 0.5, heat: 0.2 });
  check('the app\'s frame hands over the dial, the dish\'s curve and the plate\'s warmth', curve < -1 && level === 0 && warm > 0.3 && off === 0,
    `in 2 s: curved dish ${curve.toFixed(2)}, level ${level}, warm side ${warm.toFixed(2)}, dial at 0 ${off} cells`);
}

// ── 11. Seen from the back of the room ─────────────────────────────────────
{
  const go = (v) => { const f = field({ bubbleDrift: v }, 0.5), b = put(f, 144, 96, 4); run(f, 10); return 144 - b.x; };
  const dial = [0.05, 0.25, 0.5, 0.75, 1].map(go), radius = 4e-3 / M;
  check('at nature\'s setting a 4 mm bubble goes its own radius in ten seconds; the dial runs from a creep to right across',
    dial[2] > radius && dial[0] > 0 && dial[0] < 0.5 && dial.every((d, i) => !i || d > dial[i - 1]) && dial[4] > 40,
    `0.05, 0.25, 0.5, 0.75, 1: ${dial.map((d) => d.toFixed(1)).join(', ')} cells of the 48 to the middle; its radius is ${radius.toFixed(1)}`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
