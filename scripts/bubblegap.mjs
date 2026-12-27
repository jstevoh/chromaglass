/**
 * A bubble under the curved dish: it goes by the gap where it is, not by the dish's one
 * rest gap (PLAN 38h-20c).
 *
 *   npm run bubblegap                         (every line has to hold)
 *   npm run bubblegap -- --owed=volume,climb  (the red lines that wait for their fix)
 *
 * The two glasses of the default dish stand 3 mm apart in the middle and 1 mm at the rim.
 * Air that is carried from one to the other is the same air.
 *
 * **volume.** A bubble pressed flat holds the area it covers times the gap, less the round
 * of its edge, so carried from the rim to the middle it draws in to about 1/√3 of its width,
 * and carried back it spreads again. Its radius stays as it was today, so it gains three times
 * its air on the way in and loses it on the way out. The volume is worked out here from the
 * shape itself: a flat disc, and round it a half ring whose radius is half the gap (Pappus),
 * or a ball where it is narrower than the gap. A ball touches one glass at most and has to
 * keep its radius, so a law that scales every bubble by the gap is wrong too, and is caught.
 *
 * **climb.** Tip the plate and air climbs, at Δρ·g·sin θ·b²/12μ: the liquid has to come back
 * past it between the glasses, and in a gap three times as wide it does so nine times as
 * easily. Today a bubble at the rim climbs as fast as one in the middle.
 *
 * The gap law is stated here and not read from the app: 3 mm in the middle, falling with
 * the square of the distance to 1 mm at the rim. A line holds the app's own packed share of
 * the column to it, so if the dish changes its shape that line says so first.
 *
 * Nothing is drawn: this is the field's own arithmetic, in node.
 */
import { build } from 'esbuild';

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const CAN_OWE = ['volume', 'climb'];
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

await build({ entryPoints: ['src/lib/bubbles.ts'], bundle: true, format: 'esm', platform: 'node', outfile: 'node_modules/.cache/bubblegap.mjs', logLevel: 'error' });
const { BubbleField } = await import('../node_modules/.cache/bubblegap.mjs');

const N = 192; const DT = 1 / 60; const MM = 200 / N;
/** The gap in mm at a place along the middle line, in cells: the default dish, or a flat one, of `rest` mm. */
const gapAt = (x, curve, rest = 2) => rest - 4 * curve * (((2 * x) / N - 1) ** 2 - 0.5);
/** The air in a bubble of radius `r` mm in a gap of `g` mm, in mm³. */
const volume = (r, g) => {
  const h = g / 2;
  if (r <= h) return (4 / 3) * Math.PI * r ** 3;
  return 2 * h * Math.PI * (r - h) ** 2 + Math.PI ** 2 * h * h * (r - h) + (4 / 3) * Math.PI * h ** 3;
};
/** A dish with one bubble of `mm` radius at `x` on the middle line, full grown and still. */
const lay = (x, mm, curve, rest = 2) => {
  const f = new BubbleField(N);
  f.liquid({ thinGap: 1, viscosity: 'normal', gapThickness: 0.45, bubbleWobble: 0, bubbleDrift: 0, bubbleRaft: 0, bubbleMelt: 0 });
  f.gapCurve = curve; f.gapMetres = rest / 1000;
  f.step(DT, () => [0, 0], 0, 0); // an empty step, so the field has taken the gap before there is a bubble to resize
  f.spawn(x, N / 2, 4, 1, 0);
  const b = f.bubbles[0];
  Object.assign(b, { x, y: N / 2, r: mm / MM, age: 2, inject: 0 });
  return { f, b };
};
/** The app's own share of the column under the bubble, and what the shape above says of it. */
const share = ({ f, b }, curve, rest) => {
  f.pack();
  const r = b.r * MM; const g = gapAt(b.x, curve, rest);
  return [f.packed[3], volume(r, g) / (Math.PI * r * r * g)];
};
/** Carry a bubble along the middle line on an even flow, and say what it was and what it is. */
const carry = (from, to, mm, curve, rest = 2) => {
  const it = lay(from, mm, curve, rest); const { f, b } = it;
  const was = { r: b.r * MM, v: volume(b.r * MM, gapAt(b.x, curve, rest)), g: gapAt(b.x, curve, rest) };
  const flow = [Math.sign(to - from) * 0.01, 0]; let steps = 0; let packs = 0;
  while (f.bubbles.length && (to - b.x) * (to - from) > 0 && steps < 3000) {
    f.step(DT, () => flow, 0, 0); steps += 1;
    if (steps % 60 === 0) { const [a, c] = share(it, curve, rest); packs = Math.max(packs, Math.abs(a - c)); }
  }
  const g = gapAt(b.x, curve, rest);
  return { was, r: b.r * MM, v: volume(b.r * MM, g), g, there: f.bubbles.length === 1 && Math.abs(b.x - to) < 2, packs };
};
const RIM = 0.88 * N; const MID = 0.5 * N;
const two = (v) => v.toFixed(2);
const said = (c) => `${two(c.was.r)} mm in radius in ${two(c.was.g)} mm of gap to ${two(c.r)} mm in ${two(c.g)} mm, holding ${two(c.v / c.was.v)} of its air`;

const flat = [carry(RIM, MID, 3.5, 0), carry(MID, RIM, 6, 0)];
check('on a flat dish a bubble that is carried keeps its width and its air', flat.every((c) => c.there && Math.abs(c.r / c.was.r - 1) < 0.01), flat.map(said).join('; '));
const ball = [carry(RIM, MID, 0.5, 0.5), carry(MID, RIM, 0.5, 0.5)];
check('on the curved one a ball that never fills the gap keeps both too', ball.every((c) => c.there && c.was.r < 0.5 * Math.min(c.was.g, c.g) && Math.abs(c.r / c.was.r - 1) < 0.01), ball.map(said).join('; '));
/** The last one is under a cover raised to 3 mm, where the rim's gap is 2 and the middle's 4. */
const pressed = [carry(RIM, MID, 6, 0.5), carry(MID, RIM, 6, 0.5), carry(RIM, MID, 9, 0.5), carry(RIM, MID, 8, 0.5, 3)];
check('the app\'s dish is the one stated here: the share of its column a bubble fills is the shape\'s own, all the way', [...flat, ...ball, ...pressed].every((c) => c.packs < 0.01),
  `never more than ${Math.max(...[...flat, ...ball, ...pressed].map((c) => c.packs)).toFixed(4)} apart`);
owedCheck('volume', 'and a bubble pressed flat keeps its air, so its width follows the gap (38h-20c)', pressed.every((c) => c.there && Math.abs(c.v / c.was.v - 1) < 0.03),
  pressed.every((c) => c.there && Math.abs(c.r / c.was.r - 1) < 0.01), pressed.map(said).join('; '));

/** How fast a small still bubble climbs on a tipped plate, in mm a second, over its first step. */
const climbs = (x, mm, curve, rest = 2) => {
  const { f, b } = lay(x, mm, curve, rest); const y = b.y; const from = b.x;
  f.step(DT, () => [0, 0], 0, 0.02);
  return Math.hypot(b.x - from, b.y - y) * MM / DT;
};
{
  const even = climbs(RIM, 4, 0) / climbs(MID, 4, 0);
  check('on a flat dish a tipped plate lifts a bubble as fast at the rim as in the middle', climbs(MID, 4, 0) > 0.05 && Math.abs(even - 1) < 0.01, `${climbs(MID, 4, 0).toFixed(2)} mm a second in the middle, ${two(even)} times that near the rim`);
  // Against the flat dish and not only rim against middle: a law scaled to the middle would get that ratio right and both speeds wrong.
  const runs = [[RIM, 2], [MID, 2], [RIM, 3], [MID, 3]].map(([x, rest]) => ({ x, rest, got: climbs(x, 4, 0.5, rest) / climbs(MID, 4, 0, rest), want: (gapAt(x, 0.5, rest) / rest) ** 2 }));
  owedCheck('climb', 'and on the curved one it lifts it by the square of the gap it is in (38h-20c)', runs.every((r) => Math.abs(r.got / r.want - 1) < 0.1), runs.every((r) => Math.abs(r.got - 1) < 0.02),
    runs.map((r) => `${r.x === RIM ? 'near the rim' : 'in the middle'} of a ${r.rest} mm dish it climbs ${two(r.got)} times as fast as under flat glass, and the gap says ${two(r.want)}`).join('; '));
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
