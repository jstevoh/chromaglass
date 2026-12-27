#!/usr/bin/env node
/**
 * The oil beads over a look's own colours: that each one is a drop of dyed oil,
 * and that the crowd of them stands out no more than the empty circles it
 * replaced.
 *
 *   npm run beadstand      (any adapter that computes: scripts/lab.mjs)
 *
 * Reported: thin, even circles with nothing inside them, scattered over every
 * look, drawing the eye (PLAN 38h-16bq). A still at Oil Beads 0 has none of
 * them, so they are the beads. Every look laid clear oil (`beadDrops` 0): a
 * drop of clear oil passes the lamp through its middle exactly as the plate
 * beside it does, and turns it out of the projector's aperture at its edge, so
 * the only mark it leaves is its edge. That is true of clear oil. What was
 * wrong is that a light show's oil is not clear: the filmed shows measured on
 * 2026-12-26 have no such circle in them, because the oil is the part that is
 * dyed. So the looks dye it (`beadDrops` 1), and lay less of it (half the
 * dial), because a coloured body is one more thing to look at and the owner's
 * verdict on the round things on the plate was that they already shout.
 *
 * Two questions, and the second is the one that can go wrong quietly:
 *
 * 1. Is the drop's middle its own colour? The mean colour difference between
 *    the plate with the beads and the same plate without them, over the middle
 *    half of every bead wide enough to have one, as a share of the same
 *    difference over its edge. An empty circle has a share near nothing. A share
 *    alone would pass on beads too faint to see, because the dial cancels in it,
 *    so the middle has also to be off the plate by an amount (`SEEN`), and most
 *    beads have to have a body one by one, not the three widest for all of them.
 * 2. Does the crowd stand out more than it did? Three readings against the
 *    plate without beads: how far the lightness moves (rms), how far the
 *    colour moves (rms over the three channels), and how hard the lines are
 *    (the mean gradient of what the beads added). Each is held at or under the
 *    same reading of the circles as they were, laid at the dial they had then
 *    (`WAS`) on the same plate from the same seed. The old picture is drawn
 *    afresh in the same run, so the bar moves with the shader and is nobody's
 *    remembered number; and it is first shown to stand out at all, or "no more
 *    than nothing" would pass on a plate with no beads in it. The dyed beads are
 *    also drawn at the old dial, and have to fail: that is what says laying less
 *    was needed, and that the readings can tell when a crowd is too much.
 *
 * The plate is fourteen pools of the look's own dyes, not the look's own lay, and
 * the readings are three crowds of beads pooled (`SEEDS`). It says what the beads
 * do over those colours; it does not say what a whole look is like to watch.
 *
 * And two that need no picture. Every look that lays beads dyes them, but for
 * the ones listed in CLEAR with the reason: a look made later with the old habit
 * goes red here by name. And no look, and no stage of a show the app ships, lays
 * more than was measured quiet (`LOUDEST`, `LOUDEST_STAGE`), because only three
 * looks are drawn and the rest are held by their dial.
 */
import { openLab } from './lab.mjs';

/** Grid cells across, pixels across, and steps the plate settles for. */
const N = 256, SIZE = 384, SETTLE = 12;
/** Seconds the beads drift and join for before the picture, at the app's thirty ticks. */
const BEAD_TICKS = 240;
/**
 * Crowds of beads read on each plate, pooled. One was not enough: a look lays
 * fifteen to fifty beads and only the few widest carry the colour, so with one
 * seed the same dial read 1.72 on one amount and 0.98 on the next, which was the
 * luck of one drop and not the look.
 */
const SEEDS = [91, 4021, 77003];
/** The dial each look had when its beads were empty circles. */
const WAS = { 'oil-and-water': 0.18, 'classic': 0.18, 'acid-trip': 0.4 };
/** Looks whose beads are clear oil on purpose. */
const CLEAR = {
  'macro-bead': 'the closeup down a camera, where a clear drop is a lens with the colours under it turned over inside it (npm run droplens), not a circle',
};
/** A middle at least this share of its edge is a body with a colour; an empty circle reads under EMPTY. */
/*
  It was half until 38r-2c drew the drops from their list. The edge it divides by was read off a
  picture coarser than the screen, which smeared the dark ring wider and fainter than the aperture
  makes it; drawn sharp the ring is real and darker, and the middles did not move (Classic's 5.07
  of 255 before, 5.08 after, its edge 9.14 and 11.81). Oil Beads came down from 0.08 to 0.07 with
  it, so the crowd's lightness stands out no more than it did (0.75 before and after), but a dial
  scales middle and edge alike and cannot mend a share. The owner's answer, 2026-12-27. The
  circles this is here to refuse read 0.09 to 0.14.
*/
const BODY = 0.4, EMPTY = 0.25;
/** A bead counts as dyed from here: at a tenth of the dye it is still a circle. */
const DYED = 0.5;
/** How far off the plate, of 255, a bead's middle has to be to be a colour anybody sees. */
const SEEN = 4;
/** The most Oil Beads a look lays (acid-trip's, drawn below), and a stage of a show, which builds past its look on purpose. */
const LOUDEST = 0.2, LOUDEST_STAGE = 0.4;

let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); };

const { page, close } = await openLab();
try {
  const looks = await page.evaluate(() => lab.lookIds().map((id) => {
    const s = lab.look(id).settings;
    return { id, beads: s.beads ?? 0, drops: s.beadDrops ?? 0 };
  }));
  const oiled = looks.filter((l) => l.beads > 0);
  const empty = oiled.filter((l) => !(l.drops >= DYED) && !CLEAR[l.id]);
  check('every look that lays oil beads dyes them', oiled.length > 20 && empty.length === 0,
    `${oiled.length} of ${looks.length} looks lay beads, ${empty.length} of them as empty circles${empty.length ? ` (${empty.slice(0, 6).map((l) => l.id).join(', ')}${empty.length > 6 ? ', ...' : ''})` : ''}`);

  const loud = oiled.filter((l) => l.beads > LOUDEST && !CLEAR[l.id]);
  check('no look lays more of them than was measured quiet', loud.length === 0,
    `the most is ${Math.max(...oiled.filter((l) => !CLEAR[l.id]).map((l) => l.beads))}, at most ${LOUDEST}${loud.length ? ` (${loud.map((l) => `${l.id} ${l.beads}`).join(', ')})` : ''}`);
  const stages = (await page.evaluate(() => lab.showStages())).filter((s) => s.settings.beads > 0);
  const over = stages.filter((s) => s.settings.beads > LOUDEST_STAGE || (s.settings.beadDrops ?? 1) < DYED);
  check('no stage of a show does either', stages.length > 0 && over.length === 0,
    `${stages.length} stages lay beads, the most ${Math.max(0, ...stages.map((s) => s.settings.beads))}, at most ${LOUDEST_STAGE}${over.length ? ` (${over.map((s) => `${s.show}, ${s.stage}`).join('; ')})` : ''}`);

  for (const [id, was] of Object.entries(WAS)) {
    const r = await page.evaluate(async ({ id, was, N, SIZE, SETTLE, BEAD_TICKS, SEEDS, BODY }) => {
      await lab.create(N);
      // One seeded stream for the plate, and the same one again for each crowd
      // of beads, so the two pictures differ by the beads and nothing else.
      const real = Math.random;
      let s = 7;
      const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 9; i++) rnd();
      Math.random = rnd;
      try {
        const look = lab.look(id), set = { ...look.settings, rotationSpeed: 0 };
        const absorb = (c) => [c.r, c.g, c.b].map((v) => -Math.log(Math.max(0.02, v)));
        for (let i = 0; i < 14; i++) lab.dye(0.1 + 0.8 * rnd(), 0.1 + 0.8 * rnd(), 0.10 + 0.14 * rnd(), absorb(look.dyes[i % look.dyes.length]), 0.5);
        lab.flush(); await lab.step(SETTLE);

        const crowd = (amt, drops, seed) => {
          s = seed;
          // A field also draws a map of thick and thin patches, seeded from the page's show
          // seed, and a page draws that from the machine's own random source when it loads.
          // Left alone, the same three seeds laid 3 wide drops on one run and 11 on the next,
          // so every number below was a different crowd's. Pinned, two runs print the same.
          lab.setShowSeed(seed);
          const f = new lab.BeadField(N, { float: rnd });
          f.drops = drops;
          if (drops > 0) f.setPalette(look.dyes);
          const [count, scale] = lab.beadPopulation(amt, false);
          f.populate(count, scale, undefined, true);
          for (let i = 0; i < BEAD_TICKS; i++) f.step(1 / 30, () => [0, 0], 0, 0);
          return f;
        };
        const shoot = async (beads, beadDrops, f) => lab.render(SIZE, { ...set, beads, beadDrops },
          { zoom: 1, cx: 0.5, cy: 0.5, bubbles: 0, ...(f ? { beadMask: f } : {}) });
        const bare = await shoot(0, 0, null);
        // The view shows two thirds of the plate across (uvToFluid divides by
        // 1.5), so a grid cell is this many pixels, about the picture's middle,
        // and the plate's y runs up the picture. Tried all sixteen ways of laying
        // the beads on the picture: this one reads 75 on their rims, the next 3.
        const k = SIZE * 1.5 / N, sx = (b) => (b.x - N / 2) * k + SIZE / 2, sy = (b) => SIZE / 2 - (b.y - N / 2) * k;
        const lum = (p, i) => 0.2126 * p[4 * i] + 0.7152 * p[4 * i + 1] + 0.0722 * p[4 * i + 2];

        const read = (px, f) => {
          const d = new Float32Array(SIZE * SIZE), dc = new Float32Array(SIZE * SIZE);
          let q = 0, qc = 0, g = 0;
          for (let i = 0; i < d.length; i++) {
            d[i] = lum(px, i) - lum(bare, i); q += d[i] * d[i];
            let c = 0;
            for (let k = 0; k < 3; k++) c += (px[4 * i + k] - bare[4 * i + k]) ** 2;
            dc[i] = Math.sqrt(c / 3); qc += c / 3;
          }
          for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
            const i = y * SIZE + x;
            g += Math.hypot(d[i + 1] - d[i - 1], d[i + SIZE] - d[i - SIZE]);
          }
          // Middle and edge of every bead with at least four pixels of radius,
          // and none inside another: under that the two are the same few pixels.
          let mid = 0, midN = 0, rim = 0, rimN = 0, wide = 0, solid = 0;
          for (const b of f.beads) {
            const R = b.r * k;
            const X = sx(b), Y = sy(b);
            if (b.tiny || R < 4 || X < R || Y < R || X > SIZE - R || Y > SIZE - R) continue;
            wide++;
            let m = 0, mN = 0, e = 0, eN = 0;
            for (let y = Math.floor(Y - R); y < Y + R; y++) {
              for (let x = Math.floor(X - R); x < X + R; x++) {
                const t = Math.hypot(x + 0.5 - X, y + 0.5 - Y) / R;
                if (t < 0.5) { m += dc[y * SIZE + x]; mN++; }
                else if (t > 0.75 && t < 1) { e += dc[y * SIZE + x]; eN++; }
              }
            }
            mid += m; midN += mN; rim += e; rimN += eN;
            if (m / mN >= BODY * e / eN) solid++;
          }
          return { n: f.beads.length, wide, solid, light: q / d.length, colour: qc / d.length, lines: g / d.length, mid, midN, rim, rimN };
        };
        // The crowds of one setting as one reading: every bead's pixels count
        // once, and the squares are averaged before the root is taken.
        const pool = async (beads, drops) => {
          const sum = {};
          for (const seed of SEEDS) {
            const f = crowd(beads, drops, seed), one = read(await shoot(beads, drops, f), f);
            for (const key of Object.keys(one)) sum[key] = (sum[key] ?? 0) + one[key];
          }
          const each = SEEDS.length;
          return { n: sum.n, wide: sum.wide, solid: sum.solid, light: Math.sqrt(sum.light / each), colour: Math.sqrt(sum.colour / each), lines: sum.lines / each,
            mid: sum.mid / Math.max(1, sum.midN), rim: sum.rim / Math.max(1, sum.rimN) };
        };
        const circles = await pool(was, 0);
        const now = await pool(set.beads, set.beadDrops ?? 0);
        const heavy = await pool(was, set.beadDrops ?? 0);
        return { circles, now, heavy, dial: set.beads, drops: set.beadDrops ?? 0 };
      } finally { Math.random = real; }
    }, { id, was, N, SIZE, SETTLE, BEAD_TICKS, SEEDS, BODY });

    const { circles: c, now: w, heavy: h } = r;
    const share = (o) => o.mid / o.rim;
    console.log(`\n${id}: Oil Beads ${r.dial}, dyed ${r.drops} (${w.n} beads, ${w.wide} wide); the circles were ${was} clear (${c.n}, ${c.wide} wide)`);
    // The control: each of the three readings must see the circles before it can say the drops
    // are quieter than them. The faintest circles are Oil & Water's, whose lines read 0.18 with
    // the crowds pinned, and the drops that replace them there 0.05, so the bar on
    // lines stands between the two.
    check('the old beads are empty circles that stand out', c.wide >= 5 && share(c) < EMPTY && c.light > 0.5 && c.lines > 0.15 && c.rim > 5,
      `middle ${c.mid.toFixed(2)} of 255 off the plate, edge ${c.rim.toFixed(2)} (share ${share(c).toFixed(2)}, under ${EMPTY})`);
    check('the beads have coloured bodies', w.wide >= 8 && share(w) >= BODY && w.mid >= SEEN,
      `middle ${w.mid.toFixed(2)} off the plate (at least ${SEEN}), edge ${w.rim.toFixed(2)} (share ${share(w).toFixed(2)}, at least ${BODY})`);
    check('and so do most of them one by one', w.solid / w.wide >= 0.5 && c.solid / c.wide < 0.5,
      `${w.solid} of ${w.wide}; of the circles, ${c.solid} of ${c.wide}`);
    for (const [key, what] of [['light', 'their lightness'], ['colour', 'their colour'], ['lines', 'their lines']]) {
      check(`${what} stands out no more than the circles did`, w[key] > 0 && w[key] <= c[key], `${w[key].toFixed(2)} against ${c[key].toFixed(2)}`);
    }
    check('the same dyed beads at the old dial would have been too much', h.colour > c.colour,
      `colour ${h.colour.toFixed(2)} against the circles' ${c.colour.toFixed(2)} (lightness ${h.light.toFixed(2)} against ${c.light.toFixed(2)})`);
  }
} finally { await close(); }
console.log(failed ? `\nbeadstand: ${failed} failed` : '\nbeadstand: every line ok');
process.exit(failed ? 1 : 0);
