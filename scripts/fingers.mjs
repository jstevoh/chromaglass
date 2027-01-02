#!/usr/bin/env node
/**
 * Past the spikes, the magnet pulls a pool's edge out into fingers.
 * Measured on the GPU solver and the plate shader (scripts/lab.mjs).
 *
 *   npm run fingers
 *
 * Reported by the owner: "The ferrofluid magnet still sucks and doesn't make
 * spikes or fingers. It's just a big blob that gets pulled around by the
 * magnet." `npm run spikes` holds the spikes; this holds the fingers
 * (PLAN.md §9i). What the references show (Chemical Bouillon's "Magnetic
 * pattern I", /mnt/project-files/ferrofluid-look/references) is the
 * sunflower: a pool under a magnet whose edge goes out in thin black
 * fingers all round it, with the dish showing between them. Before this, a
 * pool bigger than the spikes' reach (about 0.15 of the plate from a hand's
 * magnet) stayed round past them: on Magnet Garden (the look the Magnet is
 * for) what it pushed out thinned to grey stubs a tenth of the plate long.
 *
 * So, a pool poured bigger than the spikes' reach, the Magnet held close
 * over it the way the tool holds it, six seconds; then the picture the plate
 * draws of it, read on circles round the magnet, 0.06, 0.09, 0.12 and 0.15
 * of the plate outside where the pool's edge was poured (0.12 is seven
 * tenths of the pool's radius; in the references the radial fingers are the
 * outer two fifths of the whole pattern, and this is 0.12 of 0.29). A
 * finger, on a circle, is a run of the picture that is dark (under a fifth
 * of full) where the ferrofluid is (past a fifth full), narrower than 20°;
 * a wider dark run is the pool itself having grown, and counts against it.
 *
 *   1. its edge goes out in fingers all round: at least seven fingers on
 *      the circles 0.09 and 0.12 out, no wide dark run, and spread round, in
 *      at least five of the twelve 30° sectors on the 0.09 circle. With no
 *      magnet, and under a magnet below the spikes' onset (0.8 of it, at
 *      Magnet Garden's depth; until PLAN 38k Garden's own, which the real
 *      onset now puts past it), none on either of those two circles
 *   2. they reach: at least seven on the 0.12 circle
 *   3. they are drawn black with the dish lit between them: on the 0.09
 *      circle the fingers' mean brightness is under 15 % of full and the
 *      gaps' over a third (a picture that came back black, or a plate drawn
 *      upside down against the field, fails here or in 1)
 *      The same is asked of the thin plate (Thin Gap on, the liquid at the
 *      default 0.45), which is how the app runs every look: the other cases run
 *      the deep plate, whose separation is another kernel
 *   4. none of it makes or loses ferrofluid
 *
 * What stood in the gaps (PLAN 9aa-13). Line 3 read 13% from the day a thin film
 * was first drawn as dark as it is (38j): ferrofluid at 2% to 20% of the gap,
 * which the separation step itself was spreading out of the fingers. The well in
 * `phaseMu` (labyrinth.ts) says why, and `npm run ferroedge` holds the same
 * thing on one thread without a GPU. The thin plate read 26% then.
 *
 * Why line 1 starts at the second circle. Until 2026-12-25 it read 0.06 and
 * 0.09, and asked for none on all four circles without a strong magnet. When
 * the labyrinth's walls took their real, thicker wavelength (PLAN 9h), the
 * first circle stopped being a place that says anything about the fingers.
 * Under the hand's magnet it runs through the empty band between the spikes
 * and the drops thrown out past them (0.13 of ferrofluid at most, where a
 * finger needs 0.2), so it reads 0 while the circles beyond it read 9 and 16.
 * Under a magnet below the onset it grazes two of the pool's own rounded
 * lobes at 0.23 and 0.28, just over the count's threshold, and reads 5 with
 * no finger there. So the bar was asking for fingers in a gap, and calling
 * the pool's own outline a finger. The owner saw the stills and chose to
 * start from the second circle: the fingers are asked for at 0.09 and 0.12,
 * and their absence without a strong magnet on the same two. All four are
 * still printed. The first circle is still read by the ramp's line below,
 * whose fingers are short enough to be there and nowhere else.
 *
 * Only on Magnet Garden. The first version of this asked for fingers on
 * Classic's settings too (no Labyrinth, Phase Edge 0.35: ferrofluid dropped
 * on any look), which took giving the hand's magnet a push of its own on
 * every look and easing its pull; on the Mac `npm run ferro` then found a
 * close magnet on Classic no longer gathered scattered drops, which is that
 * tool's job there. Classic is left as it was, and its fingers are PLAN.md
 * §9o. Measured at 384² in a cloud session and the same on the Mac: Magnet
 * Garden 12, 9, 9 and 3 fingers on the four circles in 7 sectors, drawn at
 * 8 % against the gaps' 58 %; main's 6, 3, 1 and 0 in 3 sectors.
 *
 * Read on the picture rather than on the field, because the picture is what
 * the owner sees and the field misleads here: a finger's stem runs about
 * half full, two or three cells across, so on the field past half full a
 * finger is a string of short pieces (26 pieces past half full on the
 * first try, only four of them longer than 0.04), which the plate draws as
 * the one black finger it is. An earlier count of every direction holding
 * any ferrofluid past half full read 16 fingers where the picture has
 * about ten, and would have counted a pool grown by a cell with a ragged
 * rim as 68 (the check-skeptic's control); a circle of the picture cannot.
 *
 * The magnet is at the plate's middle so that all four circles fall inside
 * the picture (the lab draws the plate 1.5 times the frame across, the
 * frame showing the middle two thirds; see spikes.mjs). A finger is only
 * counted where the field under it holds ferrofluid, so the dye's own dark
 * patches do not count and a picture flipped against the field loses its
 * fingers.
 *
 * On 384², the grid the app runs on most machines: at 256 the maze's
 * period is at its twelve-cell floor (fluid.ts, MAZE_PERIOD) and the
 * fingers come out fewer and blunt. About half an hour in a cloud session.
 *
 * The magnet between no spikes and full, and a maze look's labyrinth far
 * from the hand while the hand is held, are measured below (PLAN.md 9p).
 * The second was an owed line (`--owed=far`) until PLAN 9h kept the push
 * out of the separation; it passes since, and is no longer run as owed.
 *
 * The ramp. `spikeAmp` runs from 0 at SPIKE_ONSET to 1 at SPIKE_FULL on the
 * magnet's field on its axis, so a low Tool Amount or a higher Ferrofluid
 * Scale lands between the two cases above. The case here is the magnet whose
 * axis field is half way up the ramp, found in the page from the lab's own
 * SPIKE_ONSET, SPIKE_FULL and fieldOnAxis, as FAR is found: the harness holds
 * no number of its own for the ramp. The pool must neither be left round and
 * smooth (as under the onset) nor take a different shape of finger than the
 * hand's: it keeps a few short fingers, 8 on the first circle (0.06 past the
 * poured edge) and none on the three beyond, where the full magnet's reach
 * 7 or more out to 0.12, with the mass kept. The bar is at least 3 on the
 * first circle and none on the third, whichever of a step in place of the
 * ramp, or no ramp, would break it.
 *
 * The far labyrinth. A maze look (Magnet Garden: Ferro Labyrinth 1) grows its
 * labyrinth out of a push that separates the two phases (labyrinth.ts,
 * `repel`). Near the hand that push is taken away on purpose, where the spikes
 * take over (`close`, from spikesClose), but `close` is one number for the
 * whole plate, so with the hand held the maze of a drop on the far side of the
 * plate (0.34 and more from the hand) loses it as well. The line grows
 * fourteen drops on a ring 0.34 to 0.44 from the hand, holds the hand's magnet
 * at the middle for as many steps as the pour case, and compares the far
 * region's finger width (2A/P, the interface length P past half full, as
 * maze.mjs) with the same plate with no magnet. Measured on main: 0.0324 with
 * no magnet, 0.0191 with the hand held (0.59 of it, with more edge), so the
 * line was red there and owed (`--owed=far`) until PLAN 9h, where it reads
 * 0.85 on a real GPU; the band it asks of is 0.75
 * to 1.33 of the free width. The control is the no-magnet plate itself, which
 * must have grown a labyrinth to compare: a width between 0.25 and 0.75 of the
 * Bond-number wavelength (0.0104 to 0.0313 of the plate at 384²; the owner's answer,
 * 2026-12-25, in place of main's 0.02 to 0.06, see the control below) over 10 to
 * 40% of the region that is also under 0.75 of the width the fourteen drops are
 * laid with (0.0542), because the laid drops alone already read 0.0542 over 25%,
 * inside any bar a labyrinth could be asked for, and a plate that never stepped
 * would otherwise pass as one.
 *
 * `FINGERS_ONLY=ramp,far` runs only those cases (a cloud session needs about
 * ten minutes a case); with it unset every case runs, as checks.json does.
 *
 * `FINGERS_OUT=<folder>` also writes each ring case's picture (1080 px, drawn from
 * the same last step the counts are read on) and `rings.json` (the poured edge and
 * the counts on each circle, and every dark place on it with the ferrofluid there), so a person can see what a number counted. Two
 * readings of the same plate can be the thin-gap labyrinth's own fingers or the
 * hand's spikes, and the counts alone do not say which. Nothing is judged on it:
 * the picture is drawn after the check's own, and the plate is not stepped again.
 */
import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// As spikes.mjs: the Magnet tool in the hand, and Magnet Garden's own.
const HAND = { magnetStrength: 0.9, magnetHeight: 0.15 * 0.9, magnetSeconds: 1 / 60 };
// The control under the onset (spikes.mjs has why it is no longer Magnet
// Garden's own magnet, PLAN 38k): 0.8 of the onset on its axis, at Garden's depth.
let FAR = { magnetStrength: 0, magnetHeight: 0.3 * 0.8, magnetSeconds: 1 / 60 };
const STEPS = 360;
const AT = { x: 0.5, y: 0.5 };
// The pour: 0.9 deep at its middle, falling off as 1 − d² to its rim, so
// past half full out to about 0.165 of the plate: past the spikes' reach.
const POUR = 0.25;
// The phase settings the app runs each look on (LiquidVisualizer: Phase
// Edge as set, else 0.35; the tension 0.45 of Ferrofluid Scale, else of
// 0.4).
const GARDEN = { ferroLabyrinth: 1, phaseSharp: 0.75, phaseTension: 0.3 * 0.45 };
const S = 420;
// Where the ring cases' pictures go (see the header), and their size.
const OUT = process.env.FINGERS_OUT || '';
const BIG = 1080;
if (OUT) mkdirSync(OUT, { recursive: true });

// The wavelength the far region's walls should take, as a share of the plate: the
// solver's own law (`mazePeriodOf`, src/gpu/fluid/mazeBond.ts) at the look's field,
// no finer than the twelve cells the grid can hold, as `thickwalls.mjs` asks it. The
// law is TypeScript, so it is bundled once for node and thrown away, the same way
// that script reads it; only the far line pays for it.
const farWavelength = async (field, n) => {
  const out = path.join(process.cwd(), 'node_modules/.cache', `fingers-lib-${process.pid}.mjs`);
  mkdirSync(path.dirname(out), { recursive: true });
  await build({
    stdin: { contents: "export { mazePeriodOf } from './src/gpu/fluid/mazeBond.ts';", resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
  });
  const { mazePeriodOf } = await import(pathToFileURL(out).href);
  rmSync(out, { force: true });
  return Math.max(12 / n, mazePeriodOf(field));
};
const CIRCLES = [0.06, 0.09, 0.12, 0.15];
// Which cases to run: all, or FINGERS_ONLY=ramp,far (see the header).
const ONLY = (process.env.FINGERS_ONLY || '').split(',').filter(Boolean);
const want = (id) => ONLY.length === 0 || ONLY.includes(id);
if (ONLY.some((id) => !['rings', 'ramp', 'far'].includes(id))) throw new Error(`FINGERS_ONLY names ${ONLY.join(',')}: known are rings, ramp, far`);
// The owed lines, as compounddrop.mjs: `--owed=far` prints the far labyrinth line as
// owed while the labyrinth is measured gone; the PR that builds the fix takes it out
// of --owed in scripts/checks.json.
const IDS = ['far'];
const owedFlag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(owedFlag ? owedFlag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));

if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const owedCheck = (id, name, ok, detail, absent) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

let FAR_READ = null;
const { page, close } = await openLab();
FAR = { ...FAR, magnetStrength: await page.evaluate((h) => 0.8 * lab.SPIKE_ONSET / lab.fieldOnAxis(1, h), FAR.magnetHeight) };
// The magnet half way up the ramp from SPIKE_ONSET to SPIKE_FULL on its axis, at the
// hand's own height.
const ramp = await page.evaluate((h) => ({ on: lab.SPIKE_ONSET, full: lab.SPIKE_FULL, perStrength: lab.fieldOnAxis(1, h) }), HAND.magnetHeight);
const MID = { ...HAND, magnetStrength: (ramp.on + ramp.full) / 2 / ramp.perStrength };
if (!(MID.magnetStrength > 0.001 && Number.isFinite(MID.magnetStrength) && MID.magnetStrength < HAND.magnetStrength))
  throw new Error(`the ramp's middle needs strength ${MID.magnetStrength} (the hand's is ${HAND.magnetStrength}): SPIKE_ONSET ${ramp.on}, SPIKE_FULL ${ramp.full}, field per strength ${ramp.perStrength}`);
if (!(FAR.magnetStrength > 0.001 && Number.isFinite(FAR.magnetStrength))) throw new Error(`the control magnet's strength is ${FAR.magnetStrength}: the lab's SPIKE_ONSET or fieldOnAxis is missing`);
try {
  const run = (over, look) => page.evaluate(async ({ over, look, AT, POUR, STEPS, S, BIG }) => {
    await lab.create(384);
    const cols = [[0.02, 0.36, 2.0], [2.0, 0.4, 0.48], [0.02, 0.8, 1.05]];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) lab.dye(0.12 + i * 0.25, 0.12 + j * 0.25, 0.16, cols[(i + j) % 3], 1.3);
    lab.flush(); await lab.step(2);
    lab.addPhase(AT.x, AT.y, POUR, 0.9);
    const before = await lab.phase();
    for (let k = 0; k < STEPS; k += 4) await lab.step(4, { phaseDisplace: 1, magnetX: AT.x, magnetY: AT.y, ...over });
    const after = await lab.phase();
    const px = await lab.render(S, lab.look(look).settings, {});
    let png = '';
    if (BIG) {
      const big = await lab.render(BIG, lab.look(look).settings, {});
      const c = document.createElement('canvas');
      c.width = c.height = BIG;
      c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(big), BIG, BIG), 0, 0);
      png = c.toDataURL('image/png').split(',')[1];
    }
    return { n: after.n, before: Array.from(before.data), after: Array.from(after.data), px: Array.from(px), png };
  }, { over, look, AT, POUR, STEPS, S, BIG: OUT ? BIG : 0 });

  // The fingers on a circle `off` outside the poured edge.
  const circle = ({ n, after: d, px }, edge0, off) => {
    const r = edge0 + off, M = 1440;
    const at = [];
    for (let i = 0; i < M; i++) {
      const a = i / M * 2 * Math.PI, u = AT.x + r * Math.cos(a), v = AT.y + r * Math.sin(a);
      // The plate's (u, v), y up, to the picture's pixel, rows down.
      const x = Math.floor((0.5 + (u - 0.5) * 1.5) * S), y = Math.floor((0.5 - (v - 0.5) * 1.5) * S);
      if (x < 0 || y < 0 || x >= S || y >= S) throw new Error(`circle ${off} leaves the picture`);
      const k = (x + y * S) * 4, L = (px[k] + px[k + 1] + px[k + 2]) / 3 / 255;
      const c = d[Math.floor(u * n) + Math.floor(v * n) * n];
      at.push({ dark: L < 0.2 && c > 0.2, L, c });
    }
    // Start on a lit sample, so no run is split across the start.
    const start = at.findIndex(q => !q.dark);
    const fingers = [];
    let wide = 0, len = 0, litL = 0, lit = 0, darkL = 0, dark = 0;
    for (let k = 0; start >= 0 && k <= M; k++) {
      const i = (start + k) % M, q = at[i];
      if (k < M && q.dark) { len++; darkL += q.L; dark++; continue; }
      if (len > 0) { if (len > M * 20 / 360) wide++; else fingers.push(i - len / 2); }
      len = 0;
      if (k < M) { litL += q.L; lit++; }
    }
    if (start < 0) wide = 1;
    const sectors = new Set(fingers.map(i => Math.floor(((i + M) % M) / (M / 12)))).size;
    return { fingers: fingers.length, wide, sectors, dark: dark ? darkL / dark : 1, lit: lit ? litL / lit : 0, places: placesOf(at) };
  };

  // Every dark place on a circle and how much ferrofluid is in it, for `rings.json`
  // only: no bar reads it. The count above says how many runs of samples passed, not
  // which dark spot they came from or how far over the 0.2 they were, and both
  // decide what a count means. Five "fingers" under the onset turned out to be the
  // edges of two of the pool's own lobes at 0.23 and 0.28, each split wherever the
  // ferrofluid dipped back under 0.2, while the dark glass between the dye patches
  // held 0.15 at most and never counted. The angle is in degrees from the right,
  // turning up; `counted` is how many of the place's samples passed the count's test.
  const placesOf = (at) => {
    const M = at.length, start = at.findIndex(q => q.L >= 0.2), places = [];
    let run = [];
    for (let k = 0; start >= 0 && k <= M; k++) {
      const q = at[(start + k) % M];
      if (k < M && q.L < 0.2) { run.push(q); continue; }
      if (run.length) places.push({
        deg: +((((start + k - run.length / 2) % M) / M) * 360).toFixed(1), width: +(run.length / M * 360).toFixed(2),
        peak: +Math.max(...run.map(p => p.c)).toFixed(3), mean: +(run.reduce((t, p) => t + p.c, 0) / run.length).toFixed(3),
        counted: run.filter(p => p.dark).length,
      });
      run = [];
    }
    return places;
  };

  const cases = [
    ['Magnet Garden, no magnet', { ...GARDEN, magnetStrength: 0 }, 'magnet-garden'],
    ['Magnet Garden, the hand\'s magnet', { ...GARDEN, ...HAND }, 'magnet-garden'],
    ['Magnet Garden, a magnet under the onset', { ...GARDEN, ...FAR }, 'magnet-garden'],
    ['Magnet Garden on the thin plate, the hand\'s magnet', { ...GARDEN, ...HAND, thinGap: 1, gapThickness: 0.45 }, 'magnet-garden'],
    ['Magnet Garden, a magnet half way up the ramp', { ...GARDEN, ...MID }, 'magnet-garden'],
  ];
  // The four rings cases belong to 'rings', the ramp's middle to 'ramp'.
  const group = (name) => (name.includes('half way up the ramp') ? 'ramp' : 'rings');
  const got = {};
  for (const [name, over, look] of cases) {
    if (!want(group(name))) continue;
    const t0 = Date.now();
    const f = await run(over, look);
    let area0 = 0, mass0 = 0, mass = 0;
    for (let i = 0; i < f.n * f.n; i++) { if (f.before[i] > 0.5) area0++; mass0 += f.before[i]; mass += f.after[i]; }
    // Where the poured pool's edge was: the radius of a disc of its area
    // past half full.
    const edge0 = Math.sqrt(area0 / Math.PI) / f.n;
    const on = CIRCLES.map(off => circle(f, edge0, off));
    got[name] = { edge0, on, mass, mass0 };
    if (OUT) {
      writeFileSync(path.join(OUT, `${name.replace(/[^a-z]+/gi, '-').toLowerCase()}.png`), Buffer.from(f.png, 'base64'));
      writeFileSync(path.join(OUT, 'rings.json'), JSON.stringify(got, null, 1));
    }
    console.log(`  ${name}: fingers ${on.map((c, i) => `${c.fingers}${c.wide ? ` (+${c.wide} wide)` : ''} at +${CIRCLES[i]}`).join(', ')} past the poured edge (${edge0.toFixed(3)}); ` +
      `${on[1].sectors} of 12 sectors; drawn at ${(on[1].dark * 100).toFixed(0)}% against the gaps' ${(on[1].lit * 100).toFixed(0)}%; mass ${mass0.toFixed(0)} → ${mass.toFixed(0)} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  console.log('');
  const none = got['Magnet Garden, no magnet'], own = got['Magnet Garden, a magnet under the onset'];
  const garden = got['Magnet Garden, the hand\'s magnet'];
  const thin = got['Magnet Garden on the thin plate, the hand\'s magnet'];
  const mid = got['Magnet Garden, a magnet half way up the ramp'];
  const counts = (m) => m.on.map(c => c.fingers + c.wide).join('/');
  if (want('rings')) {
    // The circles 0.09 and 0.12 out, where the fingers are; why not 0.06 is in the header.
    const reach = (m) => m.on.slice(1, 3);
    check('held close, the magnet pulls the pool\'s edge out in fingers all round',
      reach(garden).every(c => c.fingers >= 7 && c.wide === 0) && garden.on[1].sectors >= 5 &&
        [none, own].every(m => reach(m).every(c => c.fingers + c.wide === 0)),
      `${counts(garden)} on the circles 0.06/0.09/0.12/0.15 out, in ${garden.on[1].sectors} sectors; ${counts(none)} with no magnet, ${counts(own)} under a magnet at 0.8 of the onset (judged on 0.09 and 0.12)`);
    check('and they reach out',
      garden.on[2].fingers >= 7,
      `${garden.on[2].fingers} 0.12 past the poured edge`);
    check('drawn black, with the dish lit between them',
      garden.on[1].dark < 0.15 && garden.on[1].lit > 1 / 3,
      `fingers ${(garden.on[1].dark * 100).toFixed(0)}%, gaps ${(garden.on[1].lit * 100).toFixed(0)}%`);
    check('and on the thin plate the look runs on, the dish is lit between them too',
      thin.on[1].fingers + thin.on[2].fingers > 0 && thin.on[1].dark < 0.15 && thin.on[1].lit > 1 / 3,
      `${counts(thin)} on the four circles; fingers ${(thin.on[1].dark * 100).toFixed(0)}%, gaps ${(thin.on[1].lit * 100).toFixed(0)}%`);
  }
  if (mid) {
    console.log(`  half way up the ramp: ${counts(mid)} fingers on the four circles in ${mid.on[1].sectors} sectors`);
    // Half way between SPIKE_ONSET and SPIKE_FULL on the magnet's own axis the spikes are
    // partly raised (spikeAmp 0.5): measured on the lab's 384 cells, 8 fingers on the
    // first circle (0.06 out), none on the 0.09, 0.12 or 0.15, no blob, the pool's mass
    // kept. So the ramp is neither off (the control under the onset draws none) nor
    // full (the hand's draws 7 or more out to 0.12): a few short fingers. The bar asks
    // for at least 3 on the first circle (8 measured) and none that reach the third,
    // which the full magnet's must (the 'and they reach out' line), so a step in place
    // of a ramp, either way, turns it red.
    check('half way up the ramp the fingers stand, short, and no blob forms',
      mid.on[0].fingers >= 3 && mid.on[0].wide === 0 && mid.on[2].fingers + mid.on[2].wide === 0,
      `${counts(mid)} on the circles 0.06/0.09/0.12/0.15 out`);
  }
  const drift = Math.max(0, ...Object.values(got).map(m => Math.abs(m.mass / m.mass0 - 1)));
  if (Object.keys(got).length) check('and none is made or lost', drift < 0.005, `worst ${(drift * 100).toFixed(3)}%`);

  // The far labyrinth (PLAN 9p): fourteen drops on a ring 0.34 to 0.44 from the hand,
  // grown by the maze look's own settings for as many steps as the pour, with the
  // hand's magnet held at the middle and with none. The region read is every cell
  // 0.34 or more from the hand and 0.03 in from the plate's edge.
  const FAR_FROM = 0.34, EDGE = 0.03;
  const farRun = (over) => page.evaluate(async ({ over, STEPS, AT, FAR_FROM, EDGE }) => {
    await lab.create(384);
    for (let k = 0; k < 14; k++) {
      const a = k * 2.399963229728653, rad = FAR_FROM + 0.1 * ((k * 0.6180339887) % 1);
      lab.addPhase(AT.x + Math.cos(a) * rad, AT.y + Math.sin(a) * rad, 0.088, 0.9);
    }
    lab.flush();
    const before = await lab.phase();
    for (let k = 0; k < STEPS; k += 4) await lab.step(4, { phaseDisplace: 1, magnetX: AT.x, magnetY: AT.y, ...over });
    const after = await lab.phase();
    const read = (f) => {
      const n = f.n, d = f.data;
      const inside = (x, y) => Math.hypot((x + 0.5) / n - AT.x, (y + 0.5) / n - AT.y) >= FAR_FROM && x >= EDGE * n && y >= EDGE * n && x < (1 - EDGE) * n && y < (1 - EDGE) * n;
      let area = 0, edge = 0, cells = 0, mass = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (!inside(x, y)) continue;
        cells++; mass += d[x + y * n];
        const v = d[x + y * n] > 0.5; if (v) area++;
        if (x + 1 < n && inside(x + 1, y) && v !== (d[x + 1 + y * n] > 0.5)) edge++;
        if (y + 1 < n && inside(x, y + 1) && v !== (d[x + (y + 1) * n] > 0.5)) edge++;
      }
      return { width: edge ? 2 * area / edge / n : NaN, cover: area / cells, edge: edge / cells, mass };
    };
    return { start: read(before), end: read(after) };
  }, { over, STEPS, AT, FAR_FROM, EDGE });
  if (want('far')) {
    const lam = await farWavelength(GARDEN.ferroLabyrinth, 384);
    const t0 = Date.now();
    const free = await farRun({ ...GARDEN, magnetStrength: 0 });
    const held = await farRun({ ...GARDEN, ...HAND });
    const f = (r) => `width ${r.end.width.toFixed(4)} (from ${r.start.width.toFixed(4)}), cover ${(r.end.cover * 100).toFixed(1)}%, interface ${r.end.edge.toFixed(4)} a cell`;
    console.log(`  far region, no magnet: ${f(free)}\n  far region, the hand's magnet held: ${f(held)} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    FAR_READ = { free, held };
    // Measured once on main under SwiftShader (the two runs took 4601 s): with no
    // magnet the fourteen drops grow into a labyrinth 0.0324 wide (from 0.0542) over
    // 23% of the region; with the hand's magnet held the same region reads 0.0191 wide
    // over 19%, with more edge (0.0528 against 0.0374 a cell), 0.59 of the free width.
    // Far from the hand the magnet's field is a small share of the look's own, so the
    // labyrinth should be about the free one's. The suspect is `phaseMu`
    // (src/gpu/wgsl/fluid/labyrinth.ts): `close = spikesClose(A.a)` is one value for
    // the plate, so with the hand's magnet held the separating `repel` is taken out of
    // the chemical potential everywhere, the uniform coil's share included. That is a
    // suspect, not isolated: no run took the magnet's far field away and left `close`
    // on, and one reading per arm is one reading.
    // The control comes first and is never owed: the free run is a labyrinth (a width
    // between 0.25 and 0.75 of the wavelength the field sets, cover between 10 and
    // 40%), or the ratio below is of nothing.
    // The width's bars were 0.02 to 0.06 of the plate until PLAN 9h, set around the
    // 0.0324 main grew. That 0.0324 was not the ferrofluid's own scale: main ran the
    // plain capillary step on top of the maze's own tension, with no repulsion to
    // match, and the walls coarsened to about twice what the magnetic Bond number
    // asks (docs/plan/log/2026-12/25-9h-thickwalls.md). With the walls at the
    // wavelength the same free region reads 0.0180 over 21.0% on a real GPU (Metal,
    // 2026-12-25): a labyrinth by its cover, by its share of the laid width (0.33)
    // and by `npm run thickwalls`, and under the old floor of 0.02. So the floor
    // pinned the fault, not the labyrinth. The owner's answer (2026-12-25, on the
    // before and after film) was to move it to the band `thickwalls` holds its walls
    // to: 0.25 to 0.75 of `mazePeriodOf`'s wavelength, the same 2A/P width against
    // the same length. At 384² and the look's field that is 0.0104 to 0.0313 of the
    // plate (a wavelength of 16.0 cells), and it is asked of the solver's own law
    // and not written as two numbers, so a change to the gap, the dish or the Bond
    // number moves the bars with the walls. The control for the move is main: its
    // 0.0324 is over 0.75 of the wavelength, so the walls 9h replaced now fail this
    // line as too wide, where they passed the old one. The line proper asks the held region's width to stay within 0.75 to 1.33
    // of the free one's. It is owed only for the fault measured: a ratio between 0.45
    // and 0.7 with the held region still a labyrinth's cover (10 to 40%); a held region
    // gone to specks (a ratio near 0.1) or coarsened to blobs (above 1.45) is some
    // other fault, so that line fails and does not hide as owed. A reading between 0.7
    // and 0.75 is the margin: it fails too, neither owed nor passing.
    // The control also asks the free region to have moved: the fourteen drops laid on
    // the plate read 0.0542 wide over 25% before one step (rebuilt from the splat law
    // in node for the skeptic pass), which is inside the bars on width and cover, so a
    // dead solver would pass them and make the ratio below 1.00; under 0.75 of the laid
    // width is the change a labyrinth makes (measured 0.60).
    check('the free far region grows a labyrinth, the control for the next line',
      free.end.width > 0.25 * lam && free.end.width < 0.75 * lam && free.end.cover > 0.1 && free.end.cover < 0.4 &&
        free.end.width < 0.75 * free.start.width,
      `width ${free.end.width.toFixed(4)}, ${(free.end.width / lam).toFixed(2)} of the ${lam.toFixed(4)} wavelength (needs 0.25 to 0.75), from ${free.start.width.toFixed(4)} laid (needs under 0.75 of it), cover ${(free.end.cover * 100).toFixed(1)}%`);
    const ratio = held.end.width / free.end.width;
    owedCheck('far', 'a labyrinth far from the held hand magnet is the one it grows with none',
      ratio >= 0.75 && ratio <= 1.33,
      `held width ${held.end.width.toFixed(4)} against ${free.end.width.toFixed(4)}: ${ratio.toFixed(2)} of it (the band is 0.75 to 1.33); the repel is suspected gone plate-wide while close is 1`,
      ratio > 0.45 && ratio < 0.7 && held.end.cover > 0.1 && held.end.cover < 0.4);
  }
} finally {
  await close();
}
const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
