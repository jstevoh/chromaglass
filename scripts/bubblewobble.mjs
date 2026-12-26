/**
 * How far a merge and a pop carry the liquid (PLAN 38h-16ax, 38h-16ay).
 *
 * The owner asked that a bubble that joins another, or pops, visibly move the
 * liquid. Neither did. Two pockets that joined became one disc of the same air
 * in a single step, so the plate felt one jump and then nothing: the pocket
 * was packed with its stretch, and the stamp the solver reads threw it away. A
 * popped pocket's air was gone in a step and the liquid that ran in had no
 * weight, so it stopped where it met. What drives both is the same thing, the
 * surface energy the film gives back, and it now reaches the liquid through
 * the sources the solver already had: the merged pocket is stamped as the
 * ellipse it is and rounds as a damped spring (src/lib/bubbleRing.ts), and a
 * popped pocket shuts with the liquid's inertia and heaves a pile that opens
 * and closes the gap (src/lib/bubbleClose.ts). Nothing adds a velocity.
 *
 * The runs (scripts/lab-bubbles.ts): the app's own pocket field stepped at the
 * show's 1/60 s in the thick liquid the look opens on, laid into the solver by
 * the app's own functions, and the flow read after every step on a ring six
 * cells about the pocket, twice a 3 cell pocket's radius. In mm/s: `ring`, the
 * outward flow's four-lobed part along the merged pocket's long axis; `out`,
 * its even part; `near`, the ring's fastest; `fast`, the plate's fastest cell.
 * The pair that joins lies 30 degrees off the grid, because the stamp turns
 * the field's y over and a pair along x would read the same without it. Steps of a merge are counted from
 * the one after the join, because the join itself (two pockets laid as one)
 * moved the plate before this too, and must not carry a line about rounding.
 *
 * Asked:
 *   1. hold: a pocket left alone moves nothing, under STILL_MOST at the
 *      plate's fastest cell (reads 0.02): every other line is over this floor.
 *   2. merge at nature (dial 0.5): the liquid comes in along the long axis
 *      and leaves across it, carried over ROUND_LEAST in eight steps (reads
 *      0.47 mm). Its control stamps the disc again: the whole move goes in
 *      one jolt at the join, and what is left reads 0.089 mm.
 *   3. merge at the top of the dial: the pocket passes round and stretches
 *      the other way, and the flow turns with it. The same pocket at nature
 *      does not: one this big in the thick liquid is overdamped, as a real
 *      one is. That is what the dial past nature is for.
 *   4. merge at 0, which is where the dial rests: the liquid still comes in,
 *      but the join's jolt is under JOLT_SHARE of what the disc's was, which
 *      is what the plate felt before any of this. Read on the ring: at the
 *      pocket's own rim the two are nearer (61 mm/s against 86, printed
 *      beside it), being where the pair's waist fills either way. The owner found moving
 *      bubbles too distracting, so the default has to be the calmer one.
 *   5. pop at 0, where the liquid has no weight: a volume law. What runs in
 *      through the ring until the pocket is shut is the pocket's air, worked
 *      out here from the solid and not read back from the code.
 *   6. pop at nature: it runs in, then heaves back out past HEAVE_LEAST; with
 *      no weight it never comes back. Its control lays no pile and must not
 *      come back either.
 *   7. pop at the top of the dial: the heave comes later than at nature and
 *      throws more liquid back out than FARTHER times nature's (reads 0.59 mm
 *      against 0.24).
 *
 * Run: npm run bubblewobble
 */
import { readFileSync } from 'node:fs';
import { BUBBLE_DIAL_DEFAULTS } from '../src/lib/bubbleDials.ts';
import { openLab } from './lab.mjs';

/** The fastest a plate with one still pocket may run, mm/s. */
const STILL_MOST = 0.1;
/** How far a merge at nature carries the liquid in the eight steps after the join, mm. */
const ROUND_LEAST = 0.25;
/*
  And how far the disc may, mm: under half the line it is the control of. It is
  not nothing. A disc throws the whole of the join into one step (33.2 mm/s,
  against 11.7 for the ellipse) and that flow takes two more to die in the
  thick liquid (3.2, 1.2), which is 0.089 mm.
*/
const ROUND_CONTROL = 0.12;
/** The fastest flow on the ring in a merge at the default, as a share of the disc's at the join. */
const JOLT_SHARE = 0.6;
/** How far past round, in the stretch, the top of the dial carries a merged pocket; and the turned flow, mm/s. */
const PAST_ROUND = 0.05, TURNED_LEAST = 1;
/** How near what runs in at 0 is to the pocket's air, as a share. */
const VOLUME_WITHIN = 0.15;
/** The run in, and the heave back out, of a pop at nature, mm/s. */
const RUN_IN_LEAST = 10, HEAVE_LEAST = 2;
/** How many times farther the top of the dial's heave carries than nature's. */
const FARTHER = 1.25;
/** What a pop with no pile may heave, mm/s. */
const HEAVE_CONTROL = 0.5;
/** The popped pocket's radius and the ring the flow is read on, cells of the 192 (scripts/lab-bubbles.ts). */
const POCKET = 3, RING = 6;

/*
  The controls: a lab built with one line of the app taken back for each. A
  swap whose line is no longer there throws, so a control cannot pass by
  patching nothing. The two share one lab: a merge leaves no hole to pile, and
  a pop has no stretch to stamp, so neither line can reach the other's run.
*/
const takenBack = (name, file, was, now) => ({
  name,
  setup(b) {
    b.onLoad({ filter: file }, (a) => {
      const s = readFileSync(a.path, 'utf8');
      if (s.split(was).length !== 2) throw new Error(`${name}: the line this control takes back has moved (${was})`);
      return { contents: s.replace(was, now), loader: 'ts' };
    });
  },
});
const DISC_STAMP = takenBack('discstamp', /src[\\/]gpu[\\/]air\.ts$/, 'const sh = shape && shape.length >= this.live * 4 ? shape : this.emptyFingers;', 'const sh = this.emptyFingers;');
const NO_PILE = takenBack('nopile', /src[\\/]lib[\\/]bubbleClose\.ts$/, 'const top = pileHeight(c, cell) / DISH_GAP_FIELD_METRES;', 'const top = 0 * pileHeight(c, cell) / DISH_GAP_FIELD_METRES;');

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const software = !process.argv.includes('--gpu');
const pick = (rows, key) => rows.map((r) => r[key]);
const line = (xs) => xs.map((x) => (Math.abs(x) < 0.05 ? '0' : x.toFixed(1))).join(' ');

/** One lab, its runs in turn. Every number is asked to be one: a NaN fails every compare quietly, and passes a line that asks for "never". */
async function runs(tag, plugins, list) {
  const lab = await openLab({ entry: 'scripts/lab-bubbles.ts', plugins, tag, software });
  try {
    const out = {};
    for (const [name, kind, wobble, steps] of list) {
      const got = await lab.page.evaluate(([k, w, o]) => window.bubbleLab.run(k, w, o), [kind, wobble, { steps, at: RING, settle: 6 }]);
      if (got.rows.length !== steps) throw new Error(`${name}: ${got.rows.length} steps came back of ${steps}`);
      for (const r of got.rows) for (const [k, v] of Object.entries(r)) if (!Number.isFinite(v)) throw new Error(`${name}: ${k} is not a number`);
      out[name] = got;
    }
    return out;
  } finally { await lab.close(); }
}

console.log('\nhow far a merge and a pop carry the liquid\n');

/* Two labs at a time, the longest runs apart: four cores hold two. Each run
   stops as soon as what is asked of it has happened. */
const [a, b] = await Promise.all([
  runs('bubblewobble-merge', [], [['merge', 'merge', 0.5, 10], ['mergeTop', 'merge', 1, 24]]).then(async (got) => ({
    ...got, ...(await runs('bubblewobble-ctl', [DISC_STAMP, NO_PILE], [['disc', 'merge', 0.5, 9], ['noPile', 'pop', 0.5, 8]])),
  })),
  runs('bubblewobble-pop', [], [['hold', 'hold', 0.5, 3], ['merge0', 'merge', BUBBLE_DIAL_DEFAULTS.bubbleWobble, 9], ['pop0', 'pop', 0, 6], ['pop', 'pop', 0.5, 14], ['popTop', 'pop', 1, 26]]),
]);
const all = { ...a, ...b };

/** How far the four-lobed flow carried the liquid in along the long axis, mm, over the eight steps after the join. */
const rounded = (r) => -pick(r.rows, 'ring').slice(1, 9).reduce((s, x) => s + x, 0) / 60;

const still = Math.max(...pick(all.hold.rows, 'fast'));
check('a bubble left alone moves nothing', still < STILL_MOST, `${still.toFixed(3)} mm/s at its fastest (under ${STILL_MOST})`);

const carried = rounded(all.merge), disc = rounded(all.disc);
check('a merged bubble draws the liquid in along its length as it rounds', carried > ROUND_LEAST, `${carried.toFixed(2)} mm in the eight steps after the join (over ${ROUND_LEAST}); step by step, mm/s: ${line(pick(all.merge.rows, 'ring'))}`);
check('  control: stamped as a disc again it all goes in one jolt at the join', Math.abs(disc) < ROUND_CONTROL, `${disc.toFixed(3)} mm (under ${ROUND_CONTROL}); step by step: ${line(pick(all.disc.rows, 'ring'))}`);

const least = (r, k) => Math.min(...pick(r.rows, k)), most = (r, k) => Math.max(...pick(r.rows, k));
const turned = (r) => Math.max(...pick(r.rows, 'ring').slice(1));
check('at the top of the dial a merged bubble rings past round', least(all.mergeTop, 's') < -PAST_ROUND && turned(all.mergeTop) > TURNED_LEAST, `stretch to ${least(all.mergeTop, 's').toFixed(2)} (past -${PAST_ROUND}), the flow turned at ${turned(all.mergeTop).toFixed(1)} mm/s (over ${TURNED_LEAST})`);
check('  and at nature, in the thick liquid, it creeps round without ringing', least(all.merge, 's') > -0.01, `stretch never under ${least(all.merge, 's').toFixed(3)}`);

const jolt = most(all.merge0, 'near') / most(all.disc, 'near');
check('at the default a merge jolts the plate less than swapping in a disc did, and still rounds', jolt < JOLT_SHARE && rounded(all.merge0) > ROUND_LEAST, `${most(all.merge0, 'near').toFixed(1)} mm/s on the ring against ${most(all.disc, 'near').toFixed(1)} (under ${JOLT_SHARE * 100}%; at the pocket's rim ${most(all.merge0, 'fast').toFixed(1)} against ${most(all.disc, 'fast').toFixed(1)}), ${rounded(all.merge0).toFixed(2)} mm in the eight steps after`);

/* A pocket of radius R in a gap b, flat between the glasses with its rim a half
   circle of the gap across: its volume is the straight cylinder of radius
   R - b/2 and the rim's half torus. What crosses a ring at radius D as it
   shuts is that volume over 2 pi D b. */
const { cell, gap } = all.pop0;
const R = POCKET * cell, h = gap / 2, core = R - h;
const air = Math.PI * core * core * gap + Math.PI * core * Math.PI * h * h + (4 / 3) * Math.PI * h ** 3;
const owed = air / (2 * Math.PI * RING * cell * gap);
const ranIn = -pick(all.pop0.rows, 'out').reduce((s, x) => s + x, 0) / 60;
check('with no weight, what runs in as a bubble shuts is the air that left', Math.abs(ranIn / owed - 1) < VOLUME_WITHIN, `${ranIn.toFixed(2)} mm through the ring of the ${owed.toFixed(2)} its air makes (within ${VOLUME_WITHIN * 100}%)`);

const heave = (r) => most(r, 'out');
check('a popped bubble pulls the liquid in and it heaves back out', least(all.pop, 'out') < -RUN_IN_LEAST && heave(all.pop) > HEAVE_LEAST, `in at ${(-least(all.pop, 'out')).toFixed(1)} mm/s (over ${RUN_IN_LEAST}), back out at ${heave(all.pop).toFixed(1)} (over ${HEAVE_LEAST}); step by step: ${line(pick(all.pop.rows, 'out'))}`);
check('  with no weight it does not come back', heave(all.pop0) < HEAVE_CONTROL, `${heave(all.pop0).toFixed(2)} mm/s out (under ${HEAVE_CONTROL})`);
check('  control: with no pile laid it does not come back either', heave(all.noPile) < HEAVE_CONTROL && least(all.noPile, 'out') < -RUN_IN_LEAST, `${heave(all.noPile).toFixed(2)} mm/s out (under ${HEAVE_CONTROL}), after ${(-least(all.noPile, 'out')).toFixed(1)} in`);

const when = (r) => pick(r.rows, 'out').indexOf(heave(r));
/* How far the heave carries, mm: what flows back out through the ring, added up,
   and not the farthest the liquid has been, which the run in decides. Nature's
   run is long enough for its heave to have died. */
const thrown = (r) => pick(r.rows, 'out').reduce((s, x) => s + Math.max(0, x), 0) / 60;
check('at the top of the dial the heave is later and carries farther', when(all.popTop) > when(all.pop) && heave(all.popTop) > HEAVE_LEAST && thrown(all.popTop) > FARTHER * thrown(all.pop), `step ${when(all.popTop)} against ${when(all.pop)}, ${thrown(all.popTop).toFixed(2)} mm back out against ${thrown(all.pop).toFixed(2)} (over ${FARTHER} times)`);

const ALL = 11;
const bad = checks.filter((c) => !c.ok).length;
if (checks.length !== ALL) { console.log(`\n${checks.length} lines ran of ${ALL}`); process.exit(1); }
console.log(bad ? `\n${bad} of ${ALL} FAILED` : `\nall ${ALL} passed`);
process.exit(bad ? 1 : 0);
