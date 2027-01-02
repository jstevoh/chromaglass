/**
 * Bubbles against bubbles: a stretched one is as long as it is drawn, and the strongest
 * raft presses none into another (PLAN 38h-16ba, 38h-22b).
 *
 *   npm run bubblecrowd                              (every line has to hold)
 *   npm run bubblecrowd -- --owed=shape,deep,length  (the red lines that wait for their fix)
 *
 * **shape.** Two bubbles that have just joined, and one a flow draws out, are drawn and take
 * up liquid as an ellipse, but touch their neighbors as the circle of the same area. So
 * one stretched half as long again runs two or three millimeters into the bubble off its
 * end before either gives, and pushes away the one beside its waist that it has not reached.
 * Along the two axes an ellipse's reach is just its half length and its half width, r(1 + s)
 * and r/(1 + s), so there the check needs no law but that. The neighbor is a circle. It is put
 * where the ellipse overlaps it by a cell and the circle is short of it, then where the
 * circle overlaps it and the ellipse is short, and the shape is held for the whole run, as
 * a steady flow holds it.
 *
 * What touching does is what it does today for two round ones, which is held too: they push
 * each other apart, and if they are kept together the film between them drains and they join.
 *
 * **length.** When two join, what is there at that moment is one pocket as long as the two were
 * end to end, and it starts as an ellipse that long of their area together. The length was
 * worked out from the two circles, so a stretched one that joins at its end comes out
 * shorter than the pair was: stretched by 0.53, where the pair's own length is 0.69. Two round
 * ones have it right, and are held. The length is typed here from the half length of the
 * ellipse and the circle's radius, at the distance they were kept. One that joins at its waist
 * makes a T, which no ellipse is, so it is not asked.
 *
 * **deep.** With Bubble Raft at its end, about 32 times nature, 128 bubbles lie in one raft.
 * At 0.8 none overlaps another (`npm run bubbledrift`); at 1 a pair or two do for a moment.
 * The bar is bubbledrift's own, a fiftieth of the smaller one's radius on any step.
 *
 * The Physical light's reading of the same ellipse (`airThickness`, in the shader) is not
 * covered here. Nothing is drawn: this is the field's own arithmetic, in node.
 */
import { build } from 'esbuild';

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const CAN_OWE = ['shape', 'deep', 'length'];
for (const id of owed) if (!CAN_OWE.includes(id)) { console.error(`no owed line is called "${id}" (${CAN_OWE.join(', ')})`); process.exit(2); }

let passed = 0; let failed = 0; let waiting = 0;
const check = (name, ok, detail) => {
  if (ok) passed += 1; else failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) { check(name, ok, detail); return; }
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; it misses in a way the owed fault does not`);
  else { waiting += 1; console.log(`  owed ${name} — ${detail}`); }
};

await build({ stdin: { contents: "export { BubbleField } from './src/lib/bubbles'; export { makeRng } from './src/lib/rng';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: 'node_modules/.cache/bubblecrowd.mjs', logLevel: 'error' });
const { BubbleField, makeRng } = await import('../node_modules/.cache/bubblecrowd.mjs');
const DT = 1 / 60; const still = () => [0, 0];

/** Two bubbles on a flat dish: one of 6 cells stretched by `s` along `turn`, and a round one of 4 off it at `apart` cells, `off` round from the stretch. The field goes through its pairs in the order they were laid, so `first` says which that is. */
const pair = (s, turn, off, apart, keep, first = true) => {
  const N = 192; const f = new BubbleField(N, makeRng(7, 'pair'));
  f.liquid({ thinGap: 1, viscosity: 'normal', gapThickness: 0.45, bubbleWobble: 0, bubbleDrift: 0, bubbleRaft: 0, bubbleMelt: 0 });
  const put = (x, y, r) => { f.spawn(x, y, 2, 1, 0); const b = f.bubbles.at(-1); Object.assign(b, { x, y, r, age: 2, inject: 0 }); return b; };
  const round = () => put(96 + apart * Math.cos(turn + off), 96 + apart * Math.sin(turn + off), 4);
  let a; let c;
  if (first) { a = put(96, 96, 6); c = round(); } else { c = round(); a = put(96, 96, 6); }
  const from = [a.x, a.y, c.x, c.y];
  // Held in shape every step, and with `keep` in place too, so that the film between them has its time.
  let joined = 0; let k = 0;
  for (; k < (keep ? 1200 : 30) && f.bubbles.length === 2; k++) {
    a.sx = s * Math.cos(turn); a.sy = s * Math.sin(turn);
    if (keep) [a.x, a.y, c.x, c.y] = from;
    f.step(DT, still, 0, 0);
  }
  if (f.bubbles.length === 1) joined = k * DT;
  // The one that is left is stretched along the line the two lay on, or it is stretched wrong.
  const l = f.bubbles[0]; const along = l.sx * Math.cos(turn + off) + l.sy * Math.sin(turn + off); const across = l.sy * Math.cos(turn + off) - l.sx * Math.sin(turn + off);
  return { joined, along: Math.abs(along), across: Math.abs(across), went: joined ? NaN : Math.hypot(c.x - a.x, c.y - a.y) - apart };
};
const S = 0.5; const R = 6; const C = 4; const Q = Math.PI / 2;
const ENDS = R * (1 + S) + C - 1; const WAIST = R / (1 + S) + C + 1; const ROUND = R + C;
const f2 = (v) => v.toFixed(2);
const said = (p) => (p.joined ? `joined after ${p.joined.toFixed(1)} s` : `moved ${f2(p.went)} cells apart`);

{
  const [near, far, kept, clear] = [pair(0, 0, 0, ROUND - 1, false), pair(0, 0, 0, ROUND + 1, false), pair(0, 0, 0, ROUND - 1, true), pair(0, 0, 0, ROUND + 1, true)];
  check('two round bubbles push apart where they overlap and join if they are kept together, and a cell clear of each other they do neither',
    near.went > 0.2 && Math.abs(far.went) < 0.001 && kept.joined > 0 && !clear.joined, `a cell in: ${said(near)}, kept there ${said(kept)}; a cell clear: ${said(far)}, kept there ${clear.joined ? said(clear) : 'they stay two'}`);
}
{
  // Along the grid's own line and at a slant, so an answer that only knows x and y does not pass; the slant with the round one first, so one that stretches only the first of a pair does not.
  const runs = [[0, true], [0.6, false]].map(([turn, first]) => ({ end: pair(S, turn, 0, ENDS, false, first), endKept: pair(S, turn, 0, ENDS, true, first), waist: pair(S, turn, Q, WAIST, false, first), waistKept: pair(S, turn, Q, WAIST, true, first) }));
  owedCheck('shape', 'and a stretched one does both where its ellipse overlaps the other, and neither where it does not (38h-16ba)',
    runs.every((r) => r.end.went > 0.2 && r.endKept.joined > 0 && Math.abs(r.waist.went) < 0.02 && !r.waistKept.joined),
    ENDS > ROUND && WAIST < ROUND && runs.every((r) => Math.abs(r.end.went) < 0.001 && !r.endKept.joined && r.waist.went > 0.2 && r.waistKept.joined > 0),
    runs.map((r, i) => `stretched ${i ? 'at a slant' : 'along the grid'}, a cell into its end: ${said(r.end)}, kept there ${r.endKept.joined ? said(r.endKept) : 'they stay two'}; a cell clear of its waist: ${said(r.waist)}, kept there ${r.waistKept.joined ? said(r.waistKept) : 'they stay two'}`).join('; '));
}

{
  // Read on the step they join, with the ellipse at three stretches and both orders, so that a number put in for one of them does not pass.
  // It goes a little of the way back to round in the step before the two are looked at, so the length is of what one on its own is left with.
  const left = (s) => {
    const f = new BubbleField(192, makeRng(7, 'pair')); f.liquid({ thinGap: 1, viscosity: 'normal', gapThickness: 0.45, bubbleWobble: 0, bubbleDrift: 0, bubbleRaft: 0, bubbleMelt: 0 });
    f.spawn(96, 96, 2, 1, 0); const b = f.bubbles[0]; Object.assign(b, { x: 96, y: 96, r: R, age: 2, inject: 0, sx: s, sy: 0 });
    f.step(DT, still, 0, 0);
    return b.sx;
  };
  const joins = (s, turn, first) => {
    const dist = R * (1 + s) + C - 1; const p = pair(s, turn, 0, dist, true, first);
    return { s, p, want: (dist + R * (1 + left(s)) + C) / (2 * Math.hypot(R, C)) - 1, circles: (dist + R + C) / (2 * Math.hypot(R, C)) - 1 };
  };
  const near = (r, to) => r.p.joined > 0 && Math.abs(r.p.along - to) < 0.02 && r.p.across < 0.02;
  const tell = (r) => (r.p.joined ? `${f2(r.p.along)} for ${f2(r.want)}` : 'they stay two');
  const round = [joins(0, 0, true), joins(0, 0.6, false)];
  check('two round bubbles that join start as long as they were end to end', round.every((r) => near(r, r.want)), `stretched by ${round.map(tell).join(', ')} (within 0.02)`);
  const runs = [joins(0.25, 0.6, true), joins(S, 0, true), joins(S, 0.6, false)];
  owedCheck('length', 'and so does a stretched one that joins at its end (38h-16ba-2)', runs.every((r) => near(r, r.want)), runs.every((r) => near(r, r.circles)),
    `${runs.map((r) => `one stretched by ${r.s} joins and is stretched by ${tell(r)}`).join('; ')} (within 0.02)`);
}

/** A crowd of 128 on the curved dish, twenty seconds to gather, and what overlaps on any step of the next ten: bubbledrift's own crowd and bar, at another dial. */
const crowd = (dial, seed) => {
  const cells = 512; const cell = 0.2 / cells; const mid = cells / 2;
  const f = new BubbleField(cells, makeRng(seed, 'crowd'));
  f.liquid({ bubbleDrift: dial, bubbleRaft: dial }); f.gapCurve = 0.5;
  let s = seed; const random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  while (f.bubbles.length < 128) {
    const turn = 2 * Math.PI * random(); const out = 0.42 * cells * Math.sqrt(random()); const r = (1 + 3 * random()) * 1e-3 / cell;
    const x = mid + out * Math.cos(turn); const y = mid + out * Math.sin(turn);
    if (!f.bubbles.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r + 0.3)) continue;
    f.spawn(x, y, 2, 1, 0); Object.assign(f.bubbles.at(-1), { x, y, r, inject: 0 });
  }
  for (let k = 0; k < 1200; k++) f.step(DT, still, 0, 0, 0);
  let most = 0; let deepest = 0;
  for (let k = 0; k < 600; k++) {
    f.step(DT, still, 0, 0, 0);
    let pairs = 0;
    for (let i = 0; i < f.bubbles.length; i++) for (let j = i + 1; j < f.bubbles.length; j++) {
      const b = f.bubbles[i]; const c = f.bubbles[j]; const least = Math.min(b.r, c.r);
      const into = b.r + c.r - Math.hypot(b.x - c.x, b.y - c.y);
      if (into > 0.02 * least) pairs += 1;
      deepest = Math.max(deepest, into / least);
    }
    most = Math.max(most, pairs);
  }
  // The largest set that touch, one to the next.
  const left = new Set(f.bubbles); let raft = 0;
  for (const first of f.bubbles) {
    if (!left.delete(first)) continue;
    const found = [first];
    for (const b of found) for (const c of left) if (Math.hypot(b.x - c.x, b.y - c.y) < b.r + c.r + 0.1) { left.delete(c); found.push(c); }
    raft = Math.max(raft, found.length);
  }
  return { most, deepest, raft, there: f.bubbles.length };
};
/** How far two small bubbles well apart close in two steps, in cells, at a setting of Bubble Raft. */
const pull = (dial) => {
  const f = new BubbleField(192, makeRng(7, 'pull'));
  f.liquid({ thinGap: 1, viscosity: 'normal', gapThickness: 0.45, bubbleWobble: 0, bubbleDrift: 0, bubbleRaft: dial, bubbleMelt: 0 });
  for (const x of [91, 101]) { f.spawn(x, 96, 2, 1, 0); Object.assign(f.bubbles.at(-1), { x, y: 96, r: 2, age: 2, inject: 0 }); }
  const apart = () => f.bubbles[1].x - f.bubbles[0].x;
  for (let k = 0; k < 2; k++) f.step(DT, still, 0, 0);
  const from = apart();
  for (let k = 0; k < 2; k++) f.step(DT, still, 0, 0);
  return from - apart();
};
{
  // A crowd that is pulled less presses less, so the top of the dial has to go on pulling. The speed grows at least as fast as the
  // force does, 10 to the 3 times the dial (the films' drag grows slower than the speed), so the force's own ratio is the least it may be.
  const [half, most, top] = [0.5, 0.8, 1].map(pull);
  check('the top of Bubble Raft still pulls: two bubbles apart close at least as much faster as the dial says the force grows', top / most > 10 ** 0.6 && top / half > 10 ** 1.5,
    `at 1 they close ${(top / most).toFixed(1)} times as fast as at 0.8 (at least ${(10 ** 0.6).toFixed(1)}) and ${(top / half).toFixed(0)} times as fast as at 0.5 (at least ${(10 ** 1.5).toFixed(0)})`);
}
{
  const runs = [7, 11, 23].map((seed) => crowd(1, seed));
  const gathered = runs.every((r) => r.raft > 100 && r.there === 128);
  owedCheck('deep', '128 bubbles in one raft with Bubble Raft at its end: none pressed into another, in three crowds (38h-22b)', gathered && runs.every((r) => r.most === 0),
    gathered && runs.some((r) => r.most > 0) && runs.every((r) => r.most < 6 && r.deepest < 0.15), runs.map((r) => `a raft of ${r.raft}, ${r.most} pairs overlap at worst, the deepest by ${(100 * r.deepest).toFixed(1)}% of a radius`).join('; '));
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
