/**
 * A drop of oil under Bubble Glow: the lens that lets in more of a bubble's bent light
 * lets in more of a drop's (PLAN 38h-16au).
 *
 *   npm run dropglow               (every line has to hold)
 *   npm run dropglow -- --owed=wide  (the red line that waits for its fix)
 *
 * A drop on the plate has a black edge on the wall because its curved part bends light
 * further aside than the projector's lens can take in. Bubble Glow past its middle opens
 * that lens, from the 0.25 of a real one to 0.95 (lib/bubbleGlow.ts), and a bubble's
 * dark ring fills. But there is one lens in front of the plate, not one for bubbles and
 * one for oil: the drop beside a glowing bubble goes on being drawn through the real one,
 * and keeps its black edge at every setting.
 *
 * How far out a drop lets light through is worked out here from Snell's law and nothing
 * of the shader's: a ray that crosses a ball of oil in water at a share t of its radius
 * turns by 2(asin t − asin(t·n_water/n_oil)), leaves the water by n·sin, and reaches the
 * wall if that is inside the lens's aperture. At 0.25 that is 0.73 of the radius, at
 * 0.6 it is 0.96 and at 0.95 all of it. The shader's thin-lens form of the same law says
 * 0.71, 0.92 and 0.97, so either will do: the bar is a twelfth of the radius each way.
 *
 * What is read is a share of the drop's area rather than an edge: how much of the light
 * the drop lets by against how much falls on it. A black edge from t out takes 1 − t² of
 * it, whatever softening is drawn at the band, so the share gives t. The band is not quite
 * black (0.15 of the screen's value is left, a sixtieth of the light, LAMP_STRAY_FLOOR),
 * which is taken off.
 *
 * The drop is a ball, narrower than the gap, so all of it is curved. It is laid by hand
 * on an even field of dye, twice: as a clear bead, which the plate draws from the app's
 * own list at the screen's sharpness, and as a drop of oil with a dye of its own (Drops,
 * on in every look), which it reads from a mask three pixels soft here. The reach is read
 * off the first; the second has only to lose its dark edge too.
 */
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const CAN_OWE = ['wide'];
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

// The dial's own aperture is the app's: what the dial means is not in question, only which lens the drop is seen through.
await build({ entryPoints: ['src/lib/bubbleGlow.ts'], bundle: true, format: 'esm', platform: 'node', outfile: 'node_modules/.cache/dropglow.mjs', logLevel: 'error' });
const { bubbleNa } = await import('../node_modules/.cache/dropglow.mjs');

const N_WATER = 1.333; const N_OIL = 1.47;
/** The share of a ball's radius inside which its light reaches a lens of this aperture. */
const reach = (na) => {
  let t = 0;
  while (t < 1 && N_WATER * Math.sin(2 * (Math.asin(t) - Math.asin((t * N_WATER) / N_OIL))) < na) t += 0.0005;
  return Math.min(t, 1);
};
/** 0.55 is there for the reach alone: at 0.75 and 1 nearly all of the drop is in, so a jump to that would pass for a lens that opens. */
const DIALS = [0, 0.5, 0.55, 0.75, 1];
/** How far the read reach may be from the traced one, as a share of the radius. */
const NEAR = 0.08;

const { page, close } = await openLab();
const read = await page.evaluate(async ({ DIALS }) => {
  const SIZE = 256; const N = 256; const DISH = 200; const ZOOM = 12;
  /** The drop's radius: under the 1 mm half gap, so it is a ball. */
  const MM = 0.9;
  const ppm = (SIZE * ZOOM * 1.5) / DISH;
  const LOOK = { lampGround: 1, saturationBoost: 1, iridescence: 0, layerCount: 1, bubbleTint: 0, beads: 1 };
  await lab.create(N); lab.dyeDisc(0.5, 0.5, 0.45, [0.4, 0.3, 0.15], 0.4); lab.flush(); await lab.step(2);
  /** One drop in the middle, old enough to have faded in: clear oil in the app's own list, or a drop of dyed oil in its mask. */
  const lay = (drops) => {
    const field = new lab.BeadField(N);
    field.drops = drops;
    field.beads.push({ x: N / 2, y: N / 2, r: (MM * N) / DISH, age: 5, seed: 0.5, color: [0.99, 0.99, 0.99] });
    field.dirty = true;
    return field;
  };
  const shot = async (bubbleGlow, beadDrops, field) => {
    const p = await lab.render(SIZE, { ...LOOK, bubbleGlow, beadDrops, ...(field ? {} : { beads: 0 }) },
      { zoom: ZOOM, cx: 0.5, cy: 0.5, view: true, macroAmount: 0, bubbles: 0, keepPlate: true, ...(field ? { beadMask: field } : {}) });
    return Array.from({ length: SIZE * SIZE }, (_, i) => (p[4 * i + 1] / 255) ** 2.2);
  };
  const out = [];
  for (const drops of [0, 1]) {
    const field = lay(drops);
    for (const bubbleGlow of DIALS) {
      const on = await shot(bubbleGlow, drops, field); const off = await shot(bubbleGlow, drops, null);
      /** The share of the light behind it the drop lets by, between two shares of its radius. */
      const lets = (from, to) => {
        let a = 0; let b = 0;
        for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
          const r = Math.hypot(x + 0.5 - SIZE / 2, y + 0.5 - SIZE / 2) / ppm / MM;
          if (r >= from && r < to) { a += on[y * SIZE + x]; b += off[y * SIZE + x]; }
        }
        return a / b;
      };
      out.push({ drops, middle: lets(0, 0.5), whole: lets(0, 1), edge: lets(0.8, 0.9) });
    }
  }
  return out;
}, { DIALS });
await close();
const n = (v) => v.toFixed(2);
/** What of the light the band keeps (LAMP_STRAY_FLOOR, lib/bubbleOptics.ts), and the reach the clear bead's mean says. */
const FLOOR = 0.015;
const [bead, dyed] = [0, 1].map((drops) => read.filter((r) => r.drops === drops));
const got = bead.map((r) => Math.sqrt(Math.max(0, Math.min(1, (r.whole / r.middle - FLOOR) / (1 - FLOOR)))));
const want = DIALS.map((d) => reach(bubbleNa(d)));
const at = (list) => list.map((i) => `out to ${n(got[i])} of its radius at ${DIALS[i]}, traced ${n(want[i])}; the dyed drop's edge is ${n(dyed[i].edge / dyed[i].middle)} of its middle`).join('; ');

check('both drops are drawn and clear in the middle, at every setting of the dial', read.every((r) => r.middle > 0.85 && r.middle < 1),
  read.map((r) => n(r.middle)).join(', ') + ' of the light behind them');
check('with a real lens, up to the dial\'s middle, a drop lets light through as far out as Snell\'s law says and is dark past it',
  [0, 1].every((i) => Math.abs(got[i] - want[i]) < NEAR && bead[i].edge < 0.05 && dyed[i].edge < 0.5 * dyed[i].middle), at([0, 1]));
owedCheck('wide', 'past it the lens is wider, for a drop as for a bubble, and the dark edge draws back (38h-16au)',
  [2, 3, 4].every((i) => Math.abs(got[i] - want[i]) < NEAR) && [3, 4].every((i) => bead[i].edge > 0.8 * bead[i].middle && dyed[i].edge > 0.8 * dyed[i].middle),
  [2, 3, 4].every((i) => Math.abs(got[i] - got[1]) < 0.02), at([2, 3, 4]));

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
