#!/usr/bin/env node
/**
 * A lost device comes back as the same liquid (PLAN 54r-4, 27f-9n), measured
 * on the GPU solver alone (scripts/lab.mjs, its keep entry scripts/lab-keep.ts).
 *
 *   npm run keepliquid
 *
 * What was wrong, read in the code (27f-9n): a GPU lost mid-show took every
 * texture with it, and the recovery brought back the dye and the flow from
 * their last readback, the only fields that ever cross to the CPU. The oil,
 * soap and acid of the mix, the ferrofluid and the rest lived only on the GPU
 * and were gone: Lava Lamp came back as coloured water. Now the show keeps
 * the solver's own carry, made at 256² on the GPU and read back, every few
 * seconds (gpu/fluid/keep.ts, engine/liquidRing.ts), and a new device's first
 * solver takes it over as it takes a governor's move.
 *
 * What this asks, each with its control:
 *
 *   1. kept: a 384² plate of ferrofluid, oil, soap, acid and dye, stepped,
 *      is read back at 256² with its dye, flow, ferrofluid and mix, every
 *      value a number, in a few megabytes
 *   2. the device destroyed (as `chromaglassDebug().loseDevice()` and a
 *      driver do) and a solver made on a new device at 384²: it takes the
 *      kept liquid over, and the ferrofluid, the oil, the soap and the acid
 *      are the same amounts as before the loss (to 2e-4: the area mean keeps
 *      sums to the rounding), each cell the area mean of the kept field (to
 *      1e-5, worked out here from the kept field's own round trip, so the
 *      kernel is held to the definition), in the same place, and so is the
 *      dye's total. The control: the same loss with nothing laid, today's
 *      recovery, has no ferrofluid and no mix at all
 *   3. laid on another grid (the new device's governor opens on its own
 *      rung, 512² here): the same amounts again
 *   4. the new solver plays on with it: the ferrofluid's stage runs, no
 *      liquid made or lost over 60 steps, and cells move (a field nobody
 *      stepped keeps its total too)
 *   5. a kept moment holding a NaN is passed over by the show's own choice
 *      (`ringLay`) for the clean one before it, so a plate that broke is not
 *      carried onto the next device
 *   6. a keep makes no textures or buffers after the first (54r-1n-i): the
 *      show keeps every 3 s in Lava Lamp, and each keep used to make and
 *      destroy ~9 textures and ~9 read buffers, which WebKit kept (~36 MB a
 *      look in the native app). The control: a move's carry still makes its
 *      own textures every time, so the count is not blind
 *   7. once the ring is full a keep makes no fresh plain memory (54r-1n-l):
 *      after 6 the MacBook Pro still grew ~24 MB a look, and each keep was
 *      still slicing ~5 MB of new ArrayBuffers out of its mapped ranges in
 *      every look once Lava Lamp had run. The ring hands the memory of the
 *      moment that falls off its end to the next keep; the newest moment
 *      must still equal a keep read alone; two plain keeps make their own
 *   8. nor any bind groups after the first (54r-1n-j): the bead fold still
 *      made one a keep, and WebKit may keep its proxy as it kept the rest.
 *      On a thin gap, where there are beads to fold; stood still, then with
 *      a step between keeps and the fields turned to their other ping-pong
 *      side, each side's keep equal to one through new scratch.
 *      The control: a move's carry still makes its own
 *   9. a solver disposed while a keep's maps are pending (a grid move) still
 *      gives the moment, byte for byte a keep read alone, and everything the
 *      keeps made is destroyed after it (54r-1n-k). It used to reject and
 *      the ring lost the moment. The control: the device destroyed instead
 *      gives none, and leaves nothing either
 *  10. a keep that throws (no memory for its copy) is one moment missed: the
 *      next lands, equal to a keep read alone, and nothing rejects uncaught
 *      (54r-1n-t). It used to stop that layer being kept for the show
 *
 * What it is not: the app. Whether the show keeps the ring, lays it on its
 * new device and fades the plate in is `npm run crash`'s line 3 (on a device
 * that presents: the Mac), and its section 8 for a GPU process that crashes.
 * How long the plate is dark the engine times itself (engine/lossDark.ts, `npm
 * run lossdark`); shortening it is 54r-3's, and the pipelines a new device
 * compiles are most of it.
 *
 * No canvas, so it runs on any adapter that computes: Metal on a Mac, a
 * Linux box's software WebGPU anywhere else.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/** The area-weighted mean of an n² field onto m² cells, channel by channel (`ch` values a cell). */
function areaMean(data, n, m, ch = 1) {
  const out = new Float64Array(m * m * ch), r = n / m;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const x0 = i * r, x1 = x0 + r, y0 = j * r, y1 = y0 + r;
    for (let y = Math.floor(y0); y < Math.min(n, Math.ceil(y1)); y++) {
      const wy = Math.min(y1, y + 1) - Math.max(y0, y);
      for (let x = Math.floor(x0); x < Math.min(n, Math.ceil(x1)); x++) {
        const w = (Math.min(x1, x + 1) - Math.max(x0, x)) * wy;
        for (let c = 0; c < ch; c++) out[(i + j * m) * ch + c] += w * data[(x + y * n) * ch + c];
      }
    }
    for (let c = 0; c < ch; c++) out[(i + j * m) * ch + c] /= r * r;
  }
  return out;
}

/** What the plate holds of channel `c` (a share of its area), and where its middle is. */
function amount(data, n, ch = 1, c = 0) {
  let t = 0, cx = 0, cy = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = data[(x + y * n) * ch + c];
    t += v; cx += v * (x + 0.5) / n; cy += v * (y + 0.5) / n;
  }
  return { total: t / (n * n), x: t ? cx / t : 0, y: t ? cy / t : 0 };
}

const rel = (a, b) => Math.abs(a / b - 1);
const pct = (v) => `${(v * 100).toFixed(3)}%`;
const maxOff = (want, got) => { let o = 0; for (let i = 0; i < want.length; i++) o = Math.max(o, Math.abs(want[i] - got[i])); return o; };
const FERRO = { phaseSharp: 0.4, phaseTension: 0.18 };
const MIX = { oilTension: 0.6, surfactantFlow: 0.2, phIndicator: 1 };
const CHANS = ['oil', 'soap', 'acid'];

const { page, close } = await openLab({ entry: 'scripts/lab-keep.ts' });
try {
  /** A plate no look pours: a ferrofluid L and pool, six oil bodies, soap, acid and two dyes, played so the edges are the solver's own. */
  const pour = (N, plate = {}, steps = 40) => page.evaluate(async ({ N, FERRO, MIX, plate, steps }) => {
    await lab.create(N);
    const s = lab.solver();
    for (let k = 0; k < 5; k++) lab.addPhase(0.22 + k * 0.06, 0.3, 0.06, 0.9);
    lab.addPhase(0.7, 0.68, 0.1, 0.9);
    for (let k = 0; k < 6; k++) s.addMix(0.25 + 0.1 * k, 0.45 + 0.07 * (k % 3), 0.04, { oil: 1 });
    s.addMix(0.5, 0.75, 0.08, { soap: 0.8 });
    s.addMix(0.3, 0.8, 0.06, { acid: 0.7 });
    lab.dye(0.4, 0.5, 0.12, [0.9, 0.2, 0.1], 1);
    lab.dye(0.65, 0.35, 0.1, [0.1, 0.3, 0.9], 1);
    lab.flush();
    await lab.step(steps, { ...FERRO, ...MIX, ...plate });
  }, { N, FERRO, MIX, plate, steps });
  const read = () => page.evaluate(async () => ({ phase: await lab.phase(), mix: await lab.chemistry('mix'), dye: await keepLab.dye() }));
  const dyeTotal = (d) => amount(d.data, d.n, 4, 3).total;

  // ── 1. Kept ──────────────────────────────────────────────────────────
  await pour(384);
  const before = await read();
  const kept = await page.evaluate(() => keepLab.keep());
  const G = await page.evaluate(() => keepLab.grid);
  check('kept: the plate read back small, its dye, flow, ferrofluid and mix, every value a number',
    !!kept && kept.n === G && G < 384 && ['dye', 'vel', 'phase', 'mix'].every((f) => kept.fields.includes(f)) && kept.finite && kept.bytes < 16e6
      && kept.mixBeads === kept.folded,
    kept ? `${kept.n}² of ${kept.fields.join(', ')}; ${(kept.bytes / 1e6).toFixed(1)} MB; beads folded ${kept.folded}, kept ${kept.mixBeads}` : 'nothing kept');

  // What a 384² plate kept at 256² and laid at N must hold, cell by cell: the round trip by area.
  const roundTrip = (data, N, ch) => areaMean(Array.from(areaMean(data, 384, G, ch)), G, N, ch);

  // ── 2. Lost, and laid on a new device ────────────────────────────────
  const lost = await page.evaluate(() => keepLab.lose(384));
  const after = await read();
  const ph0 = amount(before.phase.data, 384), ph1 = amount(after.phase?.data ?? [], 384);
  const phOff = after.phase?.n === 384 ? maxOff(roundTrip(before.phase.data, 384, 1), after.phase.data) : Infinity;
  const phMoved = Math.hypot(ph1.x - ph0.x, ph1.y - ph0.y) * 384;
  const was = CHANS.map((_, c) => amount(before.mix.data, 384, 4, c).total);
  const now = CHANS.map((_, c) => (after.mix?.n === 384 ? amount(after.mix.data, 384, 4, c).total : 0));
  // The fourth channel is the trough's bead oil, folded in and laid back by takeOver; the three asked are the mix's own.
  const mixWant = roundTrip(before.mix.data, 384, 4);
  let mixOff = after.mix?.n === 384 ? 0 : Infinity;
  if (after.mix?.n === 384) for (let i = 0; i < mixWant.length; i++) if (i % 4 < 3) mixOff = Math.max(mixOff, Math.abs(mixWant[i] - after.mix.data[i]));
  const dye0 = dyeTotal(before.dye), dye1 = dyeTotal(after.dye);
  // The dye cell by cell too, not its total alone (a dye laid flipped keeps its total). Its texture may be half floats: the bar is theirs.
  const dyeOff = after.dye.n === 384 ? maxOff(roundTrip(before.dye.data, 384, 4), after.dye.data) : Infinity;
  const dyeMax = before.dye.data.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const lostCtl = await (async () => {
    await pour(384);
    await page.evaluate(() => keepLab.keep());
    const r = await page.evaluate(() => keepLab.lose(384, false));
    const f = await read();
    return { r, phase: f.phase ? amount(f.phase.data, f.phase.n).total : 0, mix: f.mix ? amount(f.mix.data, f.mix.n, 4, 0).total : 0, dye: dyeTotal(f.dye) };
  })();
  check('lost and laid on a new device: the ferrofluid, oil, soap and acid the same amounts in the same places, and the dye with them',
    lost.reason === 'destroyed' && lost.other && lost.taken && ph0.total > 0.02 && rel(ph1.total, ph0.total) < 2e-4 && phOff < 1e-5 && phMoved < 1
      && was[0] > 0.01 && was[1] > 0.001 && was[2] > 1e-4 && was.every((w, k) => rel(now[k], w) < 2e-4) && mixOff < 1e-5
      && dye0 > 0.005 && rel(dye1, dye0) < 2e-3 && dyeOff < 2e-3 * Math.max(1, dyeMax) && lost.mixBeads === lost.keptBeads
      && lostCtl.r.other && !lostCtl.r.taken && lostCtl.phase === 0 && lostCtl.mix === 0 && lostCtl.dye === 0,
    `ferrofluid ${pct(ph0.total)} → ${pct(ph1.total)}, each cell within ${phOff.toExponential(1)} of the round trip by area, middle moved ${phMoved.toFixed(2)} cell; `
    + `${CHANS.map((c, k) => `${c} ${pct(was[k])} → ${pct(now[k])}`).join(', ')}, cells within ${mixOff.toExponential(1)}; dye ${pct(dye0)} → ${pct(dye1)}, cells within ${dyeOff.toExponential(1)} (its largest ${dyeMax.toFixed(2)}); `
    + `the control (the same loss, nothing laid): ferrofluid ${pct(lostCtl.phase)}, oil ${pct(lostCtl.mix)}, dye ${pct(lostCtl.dye)}`);

  // ── 3. On another grid ───────────────────────────────────────────────
  await pour(384);
  const b3 = await read();
  await page.evaluate(() => keepLab.keep());
  const l3 = await page.evaluate(() => keepLab.lose(512));
  const a3 = await read();
  const ph3a = amount(b3.phase.data, 384), ph3b = a3.phase?.n === 512 ? amount(a3.phase.data, 512) : { total: 0, x: 0, y: 0 };
  const oil3a = amount(b3.mix.data, 384, 4, 0), oil3b = a3.mix?.n === 512 ? amount(a3.mix.data, 512, 4, 0) : { total: 0, x: 0, y: 0 };
  const ph3 = [ph3a.total, ph3b.total], oil3 = [oil3a.total, oil3b.total];
  const mid3 = Math.max(Math.hypot(ph3b.x - ph3a.x, ph3b.y - ph3a.y), Math.hypot(oil3b.x - oil3a.x, oil3b.y - oil3a.y)) * 256;
  check('laid on the new device\'s own grid (512²): the same amounts in the same places',
    l3.taken && rel(ph3[1], ph3[0]) < 2e-4 && rel(oil3[1], oil3[0]) < 2e-4 && mid3 < 1,
    `ferrofluid ${pct(ph3[0])} → ${pct(ph3[1])}, oil ${pct(oil3[0])} → ${pct(oil3[1])}; their middles moved at most ${mid3.toFixed(2)} of a 256² cell`);

  // ── 4. And plays on ──────────────────────────────────────────────────
  const live = await page.evaluate(() => lab.solver().phaseIsLive);
  await page.evaluate(({ FERRO, MIX }) => lab.step(60, { ...FERRO, ...MIX }), { FERRO, MIX });
  const p4 = await read();
  const ph4 = amount(p4.phase.data, 512).total, oil4 = amount(p4.mix.data, 512, 4, 0).total;
  let moved = 0; for (let i = 0; i < p4.phase.data.length; i++) moved = Math.max(moved, Math.abs(p4.phase.data[i] - a3.phase.data[i]));
  check('the new solver plays on with it: nothing made or lost, and the liquid moves',
    live && rel(ph4, ph3[1]) < 0.005 && rel(oil4, oil3[1]) < 0.005 && moved > 0.01,
    `ferrofluid ${pct(ph3[1])} → ${pct(ph4)}, oil ${pct(oil3[1])} → ${pct(oil4)} over 60 steps; a cell of ferrofluid changing by up to ${moved.toFixed(3)}`);

  // ── 5. A broken moment is not laid ───────────────────────────────────
  // Through the show's own choice (ringLay): the newest moment poisoned, the one before it clean.
  await page.evaluate(() => keepLab.keep());
  const pass = await page.evaluate(() => keepLab.passOver('mix'));
  check('a kept moment holding a NaN is passed over for the clean one before it',
    !!pass && pass.badFinite === false && pass.cleanFinite === true && pass.laid === 1 && pass.given && / 2 ms old/.test(pass.last),
    pass ? `the poisoned moment all numbers: ${pass.badFinite}; the clean one: ${pass.cleanFinite}; laid ${pass.laid} layer: ${pass.last}` : 'no moment kept');

  // ── 6. A keep makes nothing after the first ──────────────────────────
  // PLAN 54r-1n-i. The show keeps every 3 s while Lava Lamp plays; each keep
  // used to make ~9 textures and ~9 read buffers and destroy them, and WebKit
  // kept what was made: the native app grew ~36 MB a look. On a fresh solver
  // the first keep fills the solver's scratch and every later one reuses it.
  // The control is a move's carry, which makes its own textures each time: a
  // count that read 0 there too would be counting nothing.
  await pour(384);
  const made = await page.evaluate(() => keepLab.creates(3));
  const [first, ...later] = made.keeps;
  check('a keep makes no textures or buffers after the first (the solver\'s scratch is reused); a move still makes its own',
    made.keeps.every((k) => k.read) && first.tex > 0 && first.buf > 0 && later.every((k) => k.tex === 0 && k.buf === 0)
      && made.control.given && made.control.tex > 0,
    `textures/buffers per keep ${made.keeps.map((k) => `${k.tex}/${k.buf}`).join(', ')}; a move ${made.control.tex}/${made.control.buf}`);

  // ── 7. A keep makes no fresh memory once the ring is full ────────────
  // PLAN 54r-1n-l. With 6 fixed, the MacBook Pro still grew ~24 MB a look:
  // each keep sliced its fields out of the mapped ranges into new
  // ArrayBuffers (~5 MB a moment after Lava Lamp, every 3 s, in every look).
  // The ring now hands what falls off its end to the next keep. Its first
  // four keeps make their own (three to fill it, the fourth before anything
  // has fallen off), every later one none; the newest moment must match a
  // keep read alone at the same plate byte for byte; and two plain keeps
  // must each make their own, or the 0s above would be counting nothing.
  const rec = await page.evaluate(() => keepLab.recycles(7));
  check('once the ring is full a keep copies into the memory of the moment that fell off, and holds the new moment',
    rec.keeps.every((k) => k.fresh >= 0 && k.fields > 0) && rec.keeps[0].fresh === rec.keeps[0].fields
      && rec.keeps.slice(4).every((k) => k.fresh === 0) && rec.same && rec.held === 3 && rec.spareBytes > 0
      && rec.plain.every((p) => p > 0),
    `fresh buffers per keep ${rec.keeps.map((k) => `${k.fresh}/${k.fields}`).join(', ')}; newest equals a keep alone: ${rec.same}; held ${rec.held}, spare ${(rec.spareBytes / 1e6).toFixed(1)} MB; plain keeps ${rec.plain.join(', ')}`);

  // ── 8. Nor any bind groups ───────────────────────────────────────────
  // PLAN 54r-1n-j. The bead fold bound its own group at every keep, through
  // kit's bindGroup rather than the scratch's. Counted on a fresh solver as
  // it stands, then with a step between keeps and the fields turned to their
  // other ping-pong side each time: both sides' groups are made once, so of
  // eight keeps the first makes some (or no second side was met) and the last
  // four none. And a held group is a held source, so a keep through held
  // groups must equal one through new scratch on each side, byte for byte,
  // where the two sides differ. The move is the control again, and the beads must
  // have been folded at every keep or the pass counted never ran: oil rides
  // on the glass only on a thin gap, so this plate runs thin, as the app's do. Four
  // steps are enough to make every field a keep copies; nothing here reads
  // the flow.
  const THIN = { ...FERRO, ...MIX, thinGap: 1 };
  await pour(384, { thinGap: 1 }, 4);
  const still = await page.evaluate(() => keepLab.creates(3));
  const stepped = await page.evaluate((THIN) => keepLab.creates(8, THIN), THIN);
  const sides = await page.evaluate(() => keepLab.sides());
  check('nor any bind groups, the bead fold\'s included, on either side of a field\'s ping-pong',
    [...still.keeps, ...stepped.keeps].every((k) => k.read && k.folded) && still.keeps[0].group > 1
      && still.keeps.slice(1).every((k) => k.group === 0) && stepped.keeps[0].group > 1 && stepped.keeps.slice(4).every((k) => k.group === 0)
      && !!sides && sides.fields >= 4 && sides.same.every((n) => n === sides.fields) && sides.differ > 0
      && still.control.given && still.control.group > 0,
    `bind groups per keep ${still.keeps.map((k) => k.group).join(', ')}; a step and a turned side between ${stepped.keeps.map((k) => k.group).join(', ')}; a move ${still.control.group}; beads folded ${stepped.keeps.every((k) => k.folded)}; ${sides ? `held groups against new scratch, ${sides.same.map((n) => `${n}/${sides.fields}`).join(' and ')} fields equal on the two sides, which differ in ${sides.differ}` : 'no keep on both sides'}`);

  // ── 9. A solver let go mid-keep still gives its moment ───────────────
  // PLAN 54r-1n-k. A grid move disposes the solver it moved from; a keep
  // whose maps were still pending had its buffers destroyed under it, came
  // back null, and the ring lost a moment just when the plate had changed.
  // The keep must come back whole, equal byte for byte to one read alone,
  // with everything the keeps made destroyed after it. The control is the
  // device itself gone mid-read: no moment then, and nothing left either.
  await pour(384, { thinGap: 1 }, 4);
  const midMove = await page.evaluate(() => keepLab.goneMidRead('solver'));
  await pour(384, { thinGap: 1 }, 4);
  const midLoss = await page.evaluate(() => keepLab.goneMidRead('device'));
  const tell = (r) => (r ? `${r.pending} maps pending, kept ${r.kept}, ${r.same}/${r.fields} fields equal, ${r.left.length} of ${r.made} left, ${r.errors} errors` : 'nothing kept');
  check('a solver let go while its keep is being read still gives the moment, and leaves nothing behind',
    !!midMove && midMove.pending > 0 && midMove.kept && midMove.fields >= 4 && midMove.same === midMove.fields && midMove.made >= 16 && midMove.left.length === 0 && midMove.errors === 0
      && !!midLoss && midLoss.pending > 0 && !midLoss.kept && midLoss.left.length === 0,
    `${tell(midMove)}; the control (the device gone): ${tell(midLoss)}`);

  // ── 10. A keep that throws is followed by one that lands ─────────────
  // PLAN 54r-1n-t. The ring marks a layer busy while its keep is read, and
  // cleared the mark only when the read came back. One that threw (no memory
  // for its copy) left the layer busy for the rest of the show: nothing kept
  // after it, and a GPU lost an hour later would have come back an hour old.
  // The second of four keeps is made to throw at its third field, really in
  // the ring's own read; the first, third and fourth must land, the newest
  // equal in every field to a keep read alone, with no rejection left loose
  // and the failure told in the debug report.
  await pour(384, { thinGap: 1 }, 4);
  const thrown = await page.evaluate(() => keepLab.throwsOnce());
  check('a keep that throws is followed by one that lands, and leaves no rejection uncaught',
    thrown.threw === 1 && thrown.keeps.map((k) => k.landed).join() === 'true,false,true,true' && thrown.keeps.every((k) => k.asked && k.freed)
      && thrown.held === 3 && thrown.fields >= 4 && thrown.same === thrown.fields && thrown.loose === 0
      && thrown.failed === 1 && thrown.failedWith.includes('allocation failed'),
    `throws ${thrown.threw}; keeps ${thrown.keeps.map((k) => (k.landed ? 'landed' : k.asked ? `lost${k.freed ? '' : ', layer left busy'}` : 'never asked')).join(' / ')}; held ${thrown.held}, newest ${thrown.same}/${thrown.fields} fields equal to a keep alone; ${thrown.loose} rejections uncaught; the report says ${thrown.failed} failed (${thrown.failedWith})`);
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok);
console.log(failed.length ? `\n${failed.length} of ${checks.length} failed` : `\nall ${checks.length} ok`);
process.exit(failed.length ? 1 : 0);
