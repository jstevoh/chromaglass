#!/usr/bin/env node
/**
 * Foam Coarsening: a packed foam ages as a real one does.
 *
 *   npm run foamage                      (sixty seconds of plate, twice: the Mac's job)
 *   npm run foamage -- --seconds 20      (a third of it, for a cloud session)
 *   npm run foamage -- --dump f.json     (keep both runs' samples)
 *   npm run foamage -- --from f.json     (ask the same of kept samples, no lab)
 *
 * PLAN 53-21. The owner read our foam as illustrated: its cells are laid and
 * then only relax their corners (npm run foam), where a real foam never stops
 * changing. Gas is a little soluble in the films, and a cell behind a film
 * that bulges away from it is at the higher pressure (Laplace), so gas seeps
 * through each film from the cell it bulges out of into the one it bulges
 * into. With every corner at 120° the bulges of an n-sided cell's films add
 * to a turning of (n - 6)·π/3 whatever its size or shape, which is von
 * Neumann's law (1952): dA/dt = K·(π/3)·(n - 6). Cells of under six sides
 * shrink until they are gone, cells of over six grow, six-sided ones hold,
 * and since the foam's area is kept the mean cell's area climbs in a straight
 * line once the foam has forgotten how it was laid. src/gpu/fluid/foamGas.ts
 * builds the seeping itself (a dissolved-gas field pinned to each cell's own
 * pressure, carried through the water of the films, and the oil that stands
 * in for the gas moved by its gradient across each film, pair by pair so none
 * is made); nothing in it knows a cell's side count. This asks whether the
 * law comes out.
 *
 * One plate, 384², laid as the app lays Foam Cells and as scripts/foam.mjs
 * does (seed 7, about forty cells), stepped twice from the same lay: once
 * with Foam Coarsening at 1 and once, the control, with the dial at 0. The
 * control is not ceremony. Films pop on their own in this foam (four in four
 * seconds on the foam check's plate, PLAN 47z-7) and the rim's cells leak
 * oil (the foam check's oil line is red on main for it), so a falling cell
 * count alone says nothing about gas: every claim here is the coarsening
 * run against the control, or a count of cells that shrank away rather than
 * merged. Cells are read from the oil field at INTERVALS + 1 evenly spaced
 * moments (flood fill of oil at half or more, specks under SPECK cells
 * dropped); a cell's sides are the neighbours it faces along at least SIDE
 * of its edge pixels within REACH (a film is four cells across), and it is
 * interior when at least INNER of its edge faces another cell, so the rim's
 * cells, which face the open rim and have no honest side count, are left out
 * of the law. A cell is followed from one sample to the next by its centre:
 * its successor is the cell standing on its centre whose own centre lies in
 * its old ground. A cell with no successor that was small is counted as
 * shrunk away, at the rate that took all of it; a successor that gained most
 * of a lost neighbour's area is a popped film, and both are left out, since
 * a pop is the film's failure and not the gas's work.
 *
 * Asked:
 *
 *   1. a foam is laid: at least CELLS cells, at least INTERIOR of them interior
 *   2. the dial at 0 runs nothing: the control has no live gas field, and its
 *      cells stay (at most CONTROL_SHRUNK shrink away), so what follows is the
 *      gas's doing
 *   3. the foam coarsens: at least SHRUNK cells shrink away with the dial up,
 *      and the mean cell ends at least GROWN of the control's
 *   4. cells of under six sides shrink while cells of over six grow: the mean
 *      rate of the interior cells' areas, sample to sample, is negative for
 *      n < 6 and positive for n > 6, on at least RATES readings each, and the
 *      rate climbs with n (a straight-line fit's slope, von Neumann's K·π/3,
 *      is positive with a correlation of at least CORR)
 *   5. the same reading on the control finds no such law (its slope under
 *      CONTROL_SLOPE of the coarsening run's), so 4 is not the lay relaxing
 *   6. the mean cell's area grows in a straight line: a line through the
 *      samples explains at least LINEAR of its variance, and climbs
 *   7. no oil is made or lost by the gas: the coarsening run's oil (the sum of
 *      share times gap, which is what the pass conserves pair by pair) stays
 *      within OIL of the control's at every sample
 *   8. the oil share stays a share: within SHARE of 0..1 throughout
 *
 * A pass that only deleted small cells would pass 3 and fail 7; one that
 * shrank every cell by its size and not its sides would fail 4's n > 6 half
 * and its fit; a dial that did nothing fails 3 and 4.
 *
 * Measured: see the numbers at the foot of this comment, filled from the
 * run that set the bars.
 */
import fs from 'node:fs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
};

const N = 384;
const SEED = 7;
const SECONDS = +arg('seconds', 60);
const INTERVALS = 12;
// The labelling: a speck is smaller than any cell that is still a cell (the lay's are about 2,500
// grid cells), a film is four cells across so a neighbour is within seven, and four edge pixels
// are a side and not a corner's touch.
const SPECK = 30;
const REACH = 7;
const SIDE = 4;
const INNER = 0.9;
// Following a cell: one that goes with no successor is "shrunk away" only if it was under this
// share of the mean cell (a large cell cannot have seeped away in one interval; it merged), and
// a successor that took this share of a lost neighbour's area took it through a popped film.
const SMALL = 0.6;
const POP = 0.6;

const CELLS = 20;
const INTERIOR = 8;
const CONTROL_SHRUNK = 1;
const SHRUNK = 3;
const GROWN = 1.08;
const RATES = 6;
const CORR = 0.3;
const CONTROL_SLOPE = 0.35;
const LINEAR = 0.8;
const HALVES = 2;
const OIL = 0.01;
const SHARE = 0.05;

/** One run in the lab: lay the foam, step it, and return the oil at each sample. */
async function runs() {
  const { openLab } = await import('./lab.mjs');
  const out = {};
  // The coarsening run first, so a session that reads the log sees the law's numbers before the
  // control's hour; one lab at a time, since two share the same four cores.
  for (const [key, dial] of [['gas', 1], ['control', 0]]) {
    const t0 = Date.now();
    const { page, close } = await openLab();
    try {
      out[key] = await page.evaluate(async ({ N, SECONDS, SEED, INTERVALS, dial }) => {
        await lab.create(N, N);
        const { settings: s, dyes } = lab.look('foam-cells');
        const over = { thinGap: 1, advection: s.advection, plateCurve: s.plateCurve, depthDrag: s.depthDrag,
          platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: s.oilBodies, diff: s.diffusionRate,
          filmHold: s.filmHold, ...(dial ? { foamCoarsen: dial } : {}) };
        const seeds = lab.foamSeeds(SEED, dyes.length, N);
        const sv = lab.solver();
        sv.layOil((x, y, n) => lab.foamCell(x, y, n, seeds).oil);
        const ab = (c) => [c.r, c.g, c.b].map((v) => -Math.log(Math.max(0.002, v)));
        const d = new Array(N * N * 4).fill(0);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const cell = lab.foamCell((i + 0.5) / N, (j + 0.5) / N, N, seeds), k = (i + j * N) * 4;
          const put = (amt, a) => { for (let ch = 0; ch < 3; ch++) d[k + ch] += amt * a[ch]; d[k + 3] += amt; };
          if (cell.oil < 1) put(lab.foamWash * (1 - cell.oil), ab(dyes[0]));
          if (cell.cell >= 0) put(lab.foamCellDye * cell.oil, ab(dyes[seeds[cell.cell].dye]));
        }
        lab.addDye(d); lab.flush();
        const total = SECONDS * 60, samples = [];
        let done = 0;
        for (let k = 0; k <= INTERVALS; k++) {
          // The first sample is after one step, as the foam check's is: the lay as the solver holds it.
          const at = k === 0 ? 1 : Math.round((total * k) / INTERVALS);
          await lab.step(at - done, over, done === 0); done = at;
          const mix = (await lab.chemistry('mix')).data;
          const sqz = await sv.readSqueeze();
          const gas = await sv.readFoamGas();
          let oil = 0, vol = 0, lo = 9, hi = -9, bits = '';
          for (let q = 0; q < N * N; q++) {
            const c = mix[q * 4];
            oil += c; vol += c * (sqz ? sqz.gap[q] : 1);
            if (c < lo) lo = c; if (c > hi) hi = c;
            bits += c >= 0.5 ? '1' : '0';
          }
          let glo = 0, ghi = 0;
          if (gas) for (let q = 0; q < N * N; q++) { if (gas[q] < glo) glo = gas[q]; if (gas[q] > ghi) ghi = gas[q]; }
          samples.push({ at, oil, vol, lo, hi, live: !!gas, glo, ghi, gapped: !!sqz, bits });
        }
        return samples;
      }, { N, SECONDS, SEED, INTERVALS, dial });
    } finally {
      await close();
    }
    console.log(`  (${key}: ${SECONDS} s of plate in ${((Date.now() - t0) / 60000).toFixed(1)} min)`);
    const dump = arg('dump', null);
    if (dump) fs.writeFileSync(dump, JSON.stringify({ N, seconds: SECONDS, ...out }));
  }
  return out;
}

/** The cells of one sample: flood fill of the oil, then each cell's area, centre, sides and how much of its edge faces a cell. */
function cells(bits) {
  const n = N, lab = new Int32Array(n * n).fill(-1), list = [];
  const oil = (q) => bits.charCodeAt(q) === 49;
  for (let q = 0; q < n * n; q++) {
    if (lab[q] >= 0 || !oil(q)) continue;
    const id = list.length, st = [q], cs = [q]; lab[q] = id;
    while (st.length) {
      const v = st.pop(), x = v % n, y = (v - x) / n;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
        const r = xx + yy * n; if (lab[r] < 0 && oil(r)) { lab[r] = id; st.push(r); cs.push(r); }
      }
    }
    list.push(cs);
  }
  const out = [];
  for (let id = 0; id < list.length; id++) {
    const cs = list[id]; if (cs.length < SPECK) continue;
    let sx = 0, sy = 0, edge = 0, faced = 0;
    const touch = new Map();
    for (const q of cs) {
      const x = q % n, y = (q - x) / n; sx += x; sy += y;
      let isEdge = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= n || yy >= n || lab[xx + yy * n] !== id) isEdge = true;
      }
      if (!isEdge) continue;
      edge++;
      let best = -1, bd = 1e9;
      for (let dy = -REACH; dy <= REACH; dy++) for (let dx = -REACH; dx <= REACH; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
        const l = lab[xx + yy * n]; if (l < 0 || l === id || list[l].length < SPECK) continue;
        const dd = dx * dx + dy * dy; if (dd < bd && dd <= REACH * REACH) { bd = dd; best = l; }
      }
      if (best >= 0) { faced++; touch.set(best, (touch.get(best) ?? 0) + 1); }
    }
    out.push({ id, area: cs.length, x: sx / cs.length, y: sy / cs.length,
      sides: [...touch.values()].filter((c) => c >= SIDE).length, inner: faced / edge });
  }
  return { lab, cells: out, by: new Map(out.map((c) => [c.id, c])) };
}

/**
 * Follow every cell of one run from sample to sample. Returns, per interval, each interior cell's
 * side count at the interval's start and its area's rate over it (grid cells² a second), and the
 * counts of cells that shrank away and of films that popped.
 */
function follow(samples) {
  const frames = samples.map((s) => cells(s.bits));
  const at = (f, x, y) => f.by.get(f.lab[Math.round(x) + Math.round(y) * N]) ?? null;
  const rates = [];
  let shrunk = 0, popped = 0;
  for (let k = 0; k + 1 < frames.length; k++) {
    const a = frames[k], b = frames[k + 1], dt = (samples[k + 1].at - samples[k].at) / 60;
    const mean = a.cells.reduce((x, c) => x + c.area, 0) / Math.max(1, a.cells.length);
    // each cell's successor, and each later cell's claimants
    const next = new Map(), claim = new Map();
    for (const c of a.cells) {
      const s = at(b, c.x, c.y);
      if (!s) continue;
      const back = at(a, s.x, s.y);
      if (back && back.id === c.id) next.set(c.id, s);
      else claim.set(s.id, [...(claim.get(s.id) ?? []), c]);   // c's ground now belongs to a cell that is not c
    }
    // a successor that gained most of a lost claimant's area swallowed it through a popped film
    const merged = new Set();
    for (const c of a.cells) {
      const s = next.get(c.id); if (!s) continue;
      for (const lost of claim.get(s.id) ?? []) if (s.area - c.area >= POP * lost.area) { merged.add(c.id); merged.add(lost.id); popped++; }
    }
    for (const c of a.cells) {
      if (merged.has(c.id)) continue;
      const s = next.get(c.id);
      const interior = c.inner >= INNER;
      if (s) { if (interior) rates.push({ k, sides: c.sides, rate: (s.area - c.area) / dt, area: c.area }); continue; }
      if (c.area <= SMALL * mean) { shrunk++; if (interior) rates.push({ k, sides: c.sides, rate: -c.area / dt, area: c.area, gone: true }); }
      else popped++;
    }
  }
  const mean = (f) => f.cells.reduce((x, c) => x + c.area, 0) / Math.max(1, f.cells.length);
  return { frames, rates, shrunk, popped, counts: frames.map((f) => f.cells.length), means: frames.map(mean),
    interior: frames.map((f) => f.cells.filter((c) => c.inner >= INNER).length) };
}

/** A least-squares line through (x, y): slope, intercept, and the correlation. */
function line(xs, ys) {
  const n = xs.length; if (n < 2) return { slope: 0, at: 0, r: 0 };
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); syy += (ys[i] - my) ** 2; }
  return { slope: sxx ? sxy / sxx : 0, at: my - (sxx ? sxy / sxx : 0) * mx, r: sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0 };
}

/** The law's reading of one run: the mean rate by side count, and the line through rate against sides. */
function law(rates) {
  const by = new Map();
  for (const r of rates) { const g = by.get(r.sides) ?? { n: 0, sum: 0 }; g.n++; g.sum += r.rate; by.set(r.sides, g); }
  const group = (test) => { const rs = rates.filter((r) => test(r.sides)); return { n: rs.length, mean: rs.length ? rs.reduce((a, r) => a + r.rate, 0) / rs.length : 0 }; };
  return { by: [...by.entries()].sort((a, b) => a[0] - b[0]).map(([sides, g]) => ({ sides, n: g.n, mean: g.sum / g.n })),
    under: group((n) => n < 6), six: group((n) => n === 6), over: group((n) => n > 6),
    fit: line(rates.map((r) => r.sides - 6), rates.map((r) => r.rate)) };
}

const f1 = (v) => v.toFixed(1), f3 = (v) => v.toFixed(3);

/**
 * The asks, each a function of the samples so the marks below can put made foams to the very
 * same questions the plate is put to. Each returns whether it holds and the line that says why.
 */
const asks = {
  laid: (gas) => {
    const first = gas.frames[0];
    return { ok: first.cells.length >= CELLS && gas.interior[0] >= INTERIOR,
      detail: `${first.cells.length} cells, ${gas.interior[0]} interior (at least ${CELLS} and ${INTERIOR})` };
  },
  stays: (data, ctl) => {
    const ctlLive = data.control.some((s) => s.live), gasLive = data.gas.slice(1).every((s) => s.live);
    return { ok: !ctlLive && gasLive && ctl.shrunk <= CONTROL_SHRUNK,
      detail: `control's gas field ${ctlLive ? 'live' : 'never made'}, the coarsening run's ${gasLive ? 'live' : 'not live'}; ${ctl.shrunk} of the control's cells shrank away (at most ${CONTROL_SHRUNK})` };
  },
  coarsens: (gas, ctl) => {
    const last = gas.means.length - 1, grown = gas.means[last] / ctl.means[last];
    return { ok: gas.shrunk >= SHRUNK && grown >= GROWN,
      detail: `${gas.shrunk} cells shrank away (at least ${SHRUNK}; the control ${ctl.shrunk}); ${gas.counts[0]} cells to ${gas.counts[last]} against the control's ${ctl.counts[last]}; the mean cell ends ${grown.toFixed(2)} of the control's (at least ${GROWN})` };
  },
  law: (gl) => ({
    ok: gl.under.n >= RATES && gl.over.n >= RATES && gl.under.mean < 0 && gl.over.mean > 0 && gl.fit.slope > 0 && gl.fit.r >= CORR,
    detail: `under six ${f1(gl.under.mean)} cells²/s on ${gl.under.n} readings, six ${f1(gl.six.mean)} on ${gl.six.n}, over six ${f1(gl.over.mean)} on ${gl.over.n} (at least ${RATES} each); ${f1(gl.fit.slope)} cells²/s per side, correlation ${gl.fit.r.toFixed(2)} (at least ${CORR})` }),
  noLaw: (cl, gl) => ({ ok: cl.fit.slope <= CONTROL_SLOPE * gl.fit.slope,
    detail: `the control's line ${f1(cl.fit.slope)} cells²/s per side against ${f1(gl.fit.slope)} (at most ${CONTROL_SLOPE} of it)` }),
  straight: (ts, means) => {
    // A line through the whole run, and the same line's slope over each half: a foam that grows as
    // the square root of time (a froth whose films thicken) or as its square (one that runs away)
    // is still mostly "explained" by a line, so the halves are asked to agree as well.
    const fit = line(ts, means), h = Math.floor(ts.length / 2);
    const a = line(ts.slice(0, h + 1), means.slice(0, h + 1)).slope, b = line(ts.slice(h), means.slice(h)).slope;
    const ratio = a > 0 ? b / a : Infinity;
    return { ok: fit.slope > 0 && fit.r * fit.r >= LINEAR && ratio >= 1 / HALVES && ratio <= HALVES,
      detail: `${f1(means[0])} to ${f1(means[means.length - 1])} cells², ${f1(fit.slope)} cells²/s, a line explains ${(fit.r * fit.r * 100).toFixed(0)}% (at least ${LINEAR * 100}%); the second half's slope is ${Number.isFinite(ratio) ? ratio.toFixed(2) : 'no multiple'} of the first's (between ${(1 / HALVES).toFixed(2)} and ${HALVES})` };
  },
  kept: (data) => {
    const gapped = data.gas.every((s) => s.gapped) && data.control.every((s) => s.gapped);
    let worst = 0, worstAt = 0;
    data.gas.forEach((s, k) => { const off = s.vol / data.control[k].vol - 1; if (Math.abs(off) > Math.abs(worst)) { worst = off; worstAt = s.at / 60; } });
    return { ok: gapped && Math.abs(worst) <= OIL,
      detail: `${gapped ? '' : 'no gap read; '}the coarsening run's oil×gap is at most ${(worst * 100).toFixed(2)}% off the control's (at ${worstAt.toFixed(1)} s; within ${OIL * 100}%); the control itself ${f3(data.control[0].vol)} to ${f3(data.control[data.control.length - 1].vol)}` };
  },
  share: (data) => {
    const lo = Math.min(...data.gas.map((s) => s.lo)), hi = Math.max(...data.gas.map((s) => s.hi));
    return { ok: lo >= -SHARE && hi <= 1 + SHARE, detail: `${lo.toFixed(4)}..${hi.toFixed(4)} (within ${SHARE} of 0..1)` };
  },
};

/**
 * A made foam with a planted answer, as the samples a run would give: a power diagram (each
 * cell the ground nearer its seed than any other, by distance squared less the seed's weight)
 * with FILM pixels of water along every wall and a round rim. Between samples each seed's
 * weight moves by `rate` times (its sides less six), the sides counted here from the diagram's
 * own walls at that moment and not by cells() above, and a seed that has lost all its ground
 * is gone. So rate > 0 is von Neumann's foam, rate < 0 its reverse (the few-sided cells
 * growing), rate 0 a foam that stands; `pop` takes one wall out half way, the way a film that
 * breaks does; `leak` loses that share of the oil×gap against the control.
 */
function made({ rate = 0, pop = false, leak = 0 } = {}) {
  const n = N, R = 0.47 * n, FILM = 4, PITCH = 56, T = 12, WALL = 6;
  let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const seeds = [];
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
    const x = n / 2 + (i + (j & 1) / 2) * PITCH + (rnd() - 0.5) * 44, y = n / 2 + j * PITCH * 0.866 + (rnd() - 0.5) * 44;
    if (Math.hypot(x - n / 2, y - n / 2) < R + PITCH / 2) seeds.push({ x, y });
  }
  const inDish = (x, y) => Math.hypot(x - n / 2, y - n / 2) <= R;
  const owner = (ws) => {       // each pixel's nearest and second-nearest live seed by power distance
    const one = new Int16Array(n * n), two = new Int16Array(n * n), gapTo = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let a = -1, b = -1, da = Infinity, db = Infinity;
      for (let k = 0; k < seeds.length; k++) {
        if (ws[k] === null) continue;
        const d = (x - seeds[k].x) ** 2 + (y - seeds[k].y) ** 2 - ws[k];
        if (d < da) { b = a; db = da; a = k; da = d; } else if (d < db) { b = k; db = d; }
      }
      const q = x + y * n; one[q] = a; two[q] = b;
      gapTo[q] = b < 0 ? Infinity : (db - da) / (2 * Math.hypot(seeds[a].x - seeds[b].x, seeds[a].y - seeds[b].y));
    }
    return { one, two, gapTo };
  };
  // a diagram's own sides: per seed, the neighbours it shares at least WALL pixels of wall with
  const count = (o) => {
    const walls = new Map(), held = seeds.map(() => 0);
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
      if (!inDish(x, y)) continue;
      const q = x + y * n; held[o.one[q]]++;
      for (const r of [q + 1, q + n]) if (o.one[q] !== o.one[r]) {
        const key = Math.min(o.one[q], o.one[r]) * 1000 + Math.max(o.one[q], o.one[r]);
        walls.set(key, (walls.get(key) ?? 0) + 1);
      }
    }
    const sides = seeds.map(() => 0);
    for (const [key, len] of walls) if (len >= WALL) { sides[Math.floor(key / 1000)]++; sides[key % 1000]++; }
    return { sides, walls, held };
  };
  const paint = (o, k, popped) => {
    let bits = '', oil = 0;
    for (let q = 0; q < n * n; q++) {
      const x = q % n, y = (q - x) / n;
      let on = inDish(x, y) && o.gapTo[q] >= FILM / 2;
      if (!on && popped && inDish(x, y)
        && ((o.one[q] === popped[0] && o.two[q] === popped[1]) || (o.one[q] === popped[1] && o.two[q] === popped[0]))) on = true;
      bits += on ? '1' : '0'; if (on) oil++;
    }
    return { at: Math.max(1, Math.round(60 * SECONDS * k / T)), oil, vol: 1000, lo: 0, hi: 1, live: false, glo: 0, ghi: 0, gapped: true, bits };
  };
  const ws = seeds.map(() => 0);
  const o0 = owner(ws), c0 = count(o0);
  let popped = null;          // the longest wall between two cells with a full ring of neighbours: the film that breaks
  if (pop) { let best = 0; for (const [key, len] of c0.walls) { const a = Math.floor(key / 1000), b = key % 1000; if (len > best && c0.sides[a] >= 5 && c0.sides[b] >= 5 && Math.hypot(seeds[a].x - n / 2, seeds[a].y - n / 2) < R / 2) { best = len; popped = [a, b]; } } }
  const still = paint(o0, 0, null), gas = [];
  let o = o0, c = c0;
  for (let k = 0; k <= T; k++) {
    if (k > 0) {
      for (let i = 0; i < seeds.length; i++) if (ws[i] !== null) ws[i] = c.held[i] === 0 ? null : ws[i] + rate * (c.sides[i] - 6) / T;
      if (rate !== 0) { o = owner(ws); c = count(o); }
    }
    const s = paint(o, k, k > T / 2 ? popped : null);
    gas.push({ ...s, vol: 1000 * (1 - leak * k / T), live: k > 0 });
  }
  return { N: n, seconds: SECONDS, sides: c0.sides, nearest: (x, y) => o0.one[Math.round(x) + Math.round(y) * n],
    gas, control: gas.map((g) => ({ ...still, at: g.at })) };
}

/**
 * The marks (`npm run foamage -- --marks`, node only, a pull request's own): the asks above put
 * to made foams whose answers are planted, so a reading of the plate means what it says. The
 * law's foam must pass the law; its reverse, a foam that stands and a foam whose only change is
 * a broken film must each fail it by name; and the straight line must refuse a square root and
 * a square.
 */
function marks() {
  const read = (d) => { const gas = follow(d.gas), ctl = follow(d.control); return { d, gas, ctl, gl: law(gas.rates), cl: law(ctl.rates) }; };
  const yes = read(made({ rate: 2600 })), no = read(made({ rate: -2600 })), still = read(made({ rate: 0 })), film = read(made({ rate: 0, pop: true }));
  // cells() against the diagram's own count: every inner cell's sides as planted
  const f0 = yes.gas.frames[0], inner = f0.cells.filter((c) => c.inner >= INNER);
  let agree = 0;
  for (const c of inner) { const want = yes.d.sides[yes.d.nearest(c.x, c.y)]; if (c.sides === want) agree++; }
  check('made foam: the cells and their sides are read as planted', inner.length >= INTERIOR && agree >= 0.9 * inner.length,
    `${f0.cells.length} cells, ${inner.length} inner, ${agree} with the planted side count (at least 90%)`);
  const l = asks.law(yes.gl), c = asks.coarsens(yes.gas, yes.ctl);
  check("made foam: von Neumann's foam passes the law and coarsens", l.ok && c.ok && asks.noLaw(yes.cl, yes.gl).ok, `${l.detail}; ${c.detail}`);
  const r = asks.law(no.gl);
  check('made foam: the reverse (few-sided cells growing) fails the law', !r.ok && no.gl.fit.slope < 0, r.detail);
  const s = asks.law(still.gl), sc = asks.coarsens(still.gas, still.ctl);
  check('made foam: a foam that stands fails the law and does not coarsen', !s.ok && !sc.ok && still.gas.shrunk === 0, `${s.detail}; ${sc.detail}`);
  const p = asks.law(film.gl), pc = asks.coarsens(film.gas, film.ctl);
  check('made foam: a broken film is a pop, not a cell shrunk away, and no law', film.gas.popped >= 1 && film.gas.shrunk === 0 && !p.ok && !pc.ok,
    `${film.gas.popped} popped, ${film.gas.shrunk} shrank away; ${film.gas.counts[0]} cells to ${film.gas.counts[film.gas.counts.length - 1]}`);
  const ts = [...Array(13).keys()].map((k) => k * SECONDS / 12);
  const lin = asks.straight(ts, ts.map((t, k) => 2500 + 40 * t + (k % 2 ? 25 : -25)));
  const root = asks.straight(ts, ts.map((t) => 2500 + 600 * Math.sqrt(t / SECONDS)));
  const square = asks.straight(ts, ts.map((t) => 2500 + 600 * (t / SECONDS) ** 2));
  const flat = asks.straight(ts, ts.map((t, k) => 2500 + (k % 2 ? 25 : -25)));
  check('made series: a straight line passes; a square root, a square and no growth fail', lin.ok && !root.ok && !square.ok && !flat.ok,
    `line ${lin.ok ? 'ok' : 'FAIL'}, root ${root.ok ? 'ok' : 'FAIL'}, square ${square.ok ? 'ok' : 'FAIL'}, flat ${flat.ok ? 'ok' : 'FAIL'}`);
  const leak = made({ rate: 2600, leak: 0.03 });
  const k = asks.kept(leak), k0 = asks.kept(yes.d);
  check('made foam: a run that loses 3% of its oil against the control fails the oil line', !k.ok && k0.ok, k.detail);
}

if (process.argv.includes('--marks')) {
  marks();
} else {
  const from = arg('from', null);
  const data = from ? JSON.parse(fs.readFileSync(from, 'utf8')) : await runs();
  const seconds = data.seconds ?? SECONDS;
  if (!data.gas || !data.control) { console.log('FAIL the samples hold no control run'); process.exit(1); }

  const gas = follow(data.gas), ctl = follow(data.control);
  const gl = law(gas.rates), cl = law(ctl.rates);

  console.log(`\nFoam Coarsening, ${seconds} s of a ${N}² plate, seed ${SEED}\n`);
  for (const [name, run, f] of [['coarsening', data.gas, gas], ['control', data.control, ctl]]) {
    console.log(`  ${name}:`);
    run.forEach((s, k) => console.log(`    ${(s.at / 60).toFixed(1).padStart(5)} s  ${String(f.counts[k]).padStart(3)} cells (${String(f.interior[k]).padStart(2)} interior)  mean area ${f1(f.means[k]).padStart(7)}  oil ${f1(s.oil)}  oil×gap ${f3(s.vol)}  share ${s.lo.toFixed(4)}..${s.hi.toFixed(4)}${s.live ? `  gas ${s.glo.toExponential(2)}..${s.ghi.toExponential(2)}` : ''}`));
    console.log(`    ${f.shrunk} cells shrank away, ${f.popped} lost to popped films`);
    const l = name === 'control' ? cl : gl;
    for (const g of l.by) console.log(`    ${g.sides} sides: ${String(g.n).padStart(3)} readings, mean ${f1(g.mean).padStart(7)} cells²/s`);
    console.log(`    line: ${f1(l.fit.slope)} cells²/s per side, correlation ${l.fit.r.toFixed(2)}`);
  }
  console.log('');

  const ask = (name, a) => check(name, a.ok, a.detail);
  ask('a foam is laid', asks.laid(gas));
  ask('with the dial at 0 nothing runs and the cells stay', asks.stays(data, ctl));
  ask('the foam coarsens', asks.coarsens(gas, ctl));
  ask('cells of under six sides shrink while cells of over six grow', asks.law(gl));
  ask('the control shows no such law', asks.noLaw(cl, gl));
  ask('the mean cell grows in a straight line', asks.straight(data.gas.map((s) => s.at / 60), gas.means));
  ask('no oil made or lost by the gas', asks.kept(data));
  ask('the oil share stays a share', asks.share(data));
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
