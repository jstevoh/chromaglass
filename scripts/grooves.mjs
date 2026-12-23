/**
 * Does the liquid run through the grooves in the glass? — `npm run grooves`
 *
 * Grooved Glass (PLAN 59-9; wgsl/fluid/shared.ts grooved()) presses winding
 * channels into the glass. Nothing is painted and no force is added, so what
 * there is to ask is whether the gap has the channels and whether the thin
 * gap's own law then sends the liquid along them.
 *
 *   1. Plain glass is untouched: with the dial left out and with it at 0 the
 *      gap is the cover's in every cell, and the same push leaves the same
 *      velocities, bit for bit.
 *   2. At 1 the channels are 1.65 of the cover's gap and the land 0.35, and
 *      the mean is still the cover's to 0.5%: the glass holds the liquid it
 *      held.
 *   3. Every channel runs out to the rim. The cells deeper than the cover's
 *      gap, inside the dish, are split into connected bodies. Each one opens
 *      on the outer ring, and each that comes further in than 0.8 of the
 *      radius opens at two places or more (one lying along the rim touches it
 *      in a single stretch): a closed pool would hold its liquid still.
 *   4. Pushed evenly (the same velocity laid in every cell, every step), the
 *      liquid in the channels goes at least three times as fast as on the
 *      land. On plain glass the same two sets of cells go at one speed
 *      (within 2%), which is the control: the push itself favours neither.
 *   5. The dye goes with it and none is lost: a drop laid across several
 *      channels is drawn out along the push further than the same drop on
 *      plain glass (its spread along the push, at least 1.25 times), its dye
 *      within 3% of what was laid.
 *   6. Turned on in the middle of a show the gap is the one a plate laid with
 *      it has, and turned off again it is plain, both to 1e-6: new glasses,
 *      laid by difference, and nothing left behind.
 *   7. Oil laid over the channels keeps its volume (Σ c·h, 0.2%) and nothing
 *      runs away: the edges of the channels bend every meniscus over them
 *      (domeCurve), which is the strongest pull a rest gap has laid. Asked at
 *      192² and at 128². At 192² alone, with a bar of 2%, this passed on
 *      software (0.9943) while Metal kept 0.9135 (59-13): the packed oil the
 *      relaxation has to share out differs with the grid and the adapter. At
 *      128² the same fault loses 8% on software too, so a session without a
 *      graphics chip can see it.
 *
 * No canvas: any adapter that computes. About four minutes on software WebGPU.
 */
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const N = 192;
const COVER = 0.03;
const { page, close } = await openLab();
const gpuErrors = [];
page.on('console', (q) => { if (/gpu error|device lost|validation/i.test(q.text())) gpuErrors.push(q.text().slice(0, 200)); });
try {
  const r = await page.evaluate(async ({ N }) => {
    const base = { thinGap: 1, gapThickness: 0.45, gapSpring: 0 };
    const out = {};
    const gap = async () => { const s = await lab.squeeze(); if (!s || s.n !== N) throw new Error('grooves: no gap to read'); return s.gap; };
    const push = async (over, steps, v) => { for (let k = 0; k < steps; k++) { lab.vel(0.5, 0.5, 50, [0, v, 0, 0]); lab.flush(); await lab.step(1, over); } };
    for (const [name, g] of [['absent', undefined], ['plain', 0], ['grooved', 1]]) {
      const over = g === undefined ? base : { ...base, glassGrooves: g };
      await lab.create(N, N);
      await lab.step(2, over);
      const h = await gap();
      await push(over, 20, 0.5);
      out[name] = { gap: h, vel: await lab.field('vel') };
    }
    for (const [name, g] of [['plainDrop', 0], ['groovedDrop', 1]]) {
      const over = { ...base, glassGrooves: g };
      await lab.create(N, N);
      await lab.step(2, over);
      lab.dye(0.5, 0.4, 0.09, [1, 0.5, 0], 1); lab.flush();
      const read = async () => {
        const d = await lab.field('dye');
        const n = Math.round(Math.sqrt(d.length / 4));
        let w = 0, y = 0, yy = 0;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = d[(i + j * n) * 4 + 3], v = (j + 0.5) / n; w += a; y += a * v; yy += a * v * v; }
        y /= w;
        return { total: w / (n * n), y, spread: Math.sqrt(Math.max(0, yy / w - y * y)) };
      };
      await lab.step(1, over);
      const from = await read();
      await push(over, 150, 0.35);
      out[name] = { from, to: await read() };
    }
    await lab.create(N, N);
    await lab.step(4, { ...base, glassGrooves: 0 });
    await lab.step(2, { ...base, glassGrooves: 1 });
    out.turnedOn = await gap();
    await lab.step(2, { ...base, glassGrooves: 0 });
    out.turnedOff = await gap();
    out.oil = [];
    for (const N of [192, 128]) {
      const over = { ...base, glassGrooves: 1, oilTension: 0.9, oilBodies: 0, diff: 0 };
      await lab.create(N, N);
      lab.solver().layOil(() => 0);
      await lab.step(4, over);
      lab.solver().layOil((x, y, n) => Math.max(0, Math.min(1, 0.5 + (0.12 * n - Math.hypot(x - 0.5, y - 0.5) * n) / 2)));
      const volume = async () => {
        const m = await lab.chemistry('mix'), h = (await lab.squeeze()).gap;
        let v = 0;
        for (let k = 0; k < m.n * m.n; k++) {
          const i = k % m.n, j = (k - i) / m.n;
          v += Math.max(0, m.data[k * 4]) * h[Math.min(N - 1, Math.floor((i + 0.5) * N / m.n)) + Math.min(N - 1, Math.floor((j + 0.5) * N / m.n)) * N];
        }
        return v;
      };
      const from = await volume();
      await lab.step(150, over);
      const v = await lab.field('vel');
      let fastest = 0, bad = 0;
      for (let k = 0; k < v.length; k += 4) { const s = Math.hypot(v[k], v[k + 1]); if (Number.isFinite(s)) fastest = Math.max(fastest, s); else bad++; }
      out.oil.push({ N, from, to: await volume(), fastest, bad });
    }
    return out;
  }, { N });

  const inside = (i, j, most) => Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5) <= most;
  const cells = (most, want) => { const c = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (inside(i, j, most) && want(i + j * N)) c.push(i + j * N); return c; };
  const mean = (list, of) => list.reduce((s, k) => s + of(k), 0) / list.length;

  const off = Math.max(...r.plain.gap.map((h) => Math.abs(h - COVER)), ...r.absent.gap.map((h) => Math.abs(h - COVER)));
  const differ = r.plain.vel.filter((v, k) => v !== r.absent.vel[k]).length;
  check('1. plain glass is untouched, the dial at 0 or left out', off < 1e-7 && differ === 0 && r.plain.vel.some((v) => v > 0.1),
    `the gap ${off.toExponential(1)} off the cover's at most, ${differ} velocities of ${r.plain.vel.length} differ`);

  const g = r.grooved.gap;
  const all = cells(0.5, () => true);
  const lo = Math.min(...all.map((k) => g[k])) / COVER, hi = Math.max(...all.map((k) => g[k])) / COVER, m = mean(all, (k) => g[k]) / COVER;
  check('2. at 1 the channels are 1.65 of the cover\'s gap, the land 0.35, and the mean the cover\'s', Math.abs(hi - 1.65) < 0.01 && Math.abs(lo - 0.35) < 0.01 && Math.abs(m - 1) < 0.005,
    `${lo.toFixed(3)} to ${hi.toFixed(3)}, mean ${m.toFixed(4)}`);

  // 3. The channels as bodies: 4-connected cells over the cover's gap, and how many separate stretches of the dish's edge each touches.
  const deep = new Set(cells(0.48, (k) => g[k] > COVER));
  const seen = new Set();
  const bodies = [];
  for (const k0 of deep) {
    if (seen.has(k0)) continue;
    const stack = [k0], rim = [];
    seen.add(k0);
    let size = 0, near = 1;
    while (stack.length) {
      const k = stack.pop(), i = k % N, j = (k - i) / N;
      size++;
      near = Math.min(near, Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5));
      if (!inside(i, j, 0.465)) rim.push(Math.atan2(j - N / 2, i - N / 2));
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = i + di + (j + dj) * N; if (deep.has(q) && !seen.has(q)) { seen.add(q); stack.push(q); } }
    }
    rim.sort((a, b) => a - b);
    // Stretches: a gap of more than six cells' angle starts a new one, the circle closed.
    const step = 6 / (0.47 * N);
    let ends = rim.filter((a, n) => n && a - rim[n - 1] > step).length;
    if (rim.length && rim[0] + 2 * Math.PI - rim[rim.length - 1] > step) ends++;
    bodies.push({ size, ends, near });
  }
  const long = bodies.filter((b) => b.near < 0.4);
  check('3. every channel runs from rim to rim, none a closed pool', long.length >= 6 && long.every((b) => b.ends >= 2) && bodies.every((b) => b.ends >= 1),
    `${long.length} channels, ends on the rim ${long.map((b) => b.ends).join(' ')}; ${bodies.length - long.length} more along the edge`);

  const chan = cells(0.35, (k) => g[k] > COVER * 1.6), land = cells(0.35, (k) => g[k] < COVER * 0.4);
  const speed = (v) => (k) => Math.hypot(v[k * 4], v[k * 4 + 1]);
  const at = (v) => mean(chan, speed(v)) / mean(land, speed(v));
  const grooved = at(r.grooved.vel), plain = at(r.plain.vel);
  check('4. the channels run at least three times as fast as the land under an even push; on plain glass the same cells go at one speed', grooved >= 3 && Math.abs(plain - 1) < 0.02,
    `${grooved.toFixed(2)} times (${mean(chan, speed(r.grooved.vel)).toFixed(3)} against ${mean(land, speed(r.grooved.vel)).toFixed(3)}); plain ${plain.toFixed(3)}`);

  const kept = (d) => d.to.total / d.from.total;
  const longer = r.groovedDrop.to.spread / r.plainDrop.to.spread;
  check('5. a drop is drawn out along the channels and keeps its dye', longer >= 1.25 && Math.abs(kept(r.groovedDrop) - 1) < 0.03,
    `spread along the push ${longer.toFixed(2)} times plain glass's (${r.groovedDrop.from.spread.toFixed(4)} → ${r.groovedDrop.to.spread.toFixed(4)}, plain → ${r.plainDrop.to.spread.toFixed(4)}); dye kept ${kept(r.groovedDrop).toFixed(4)}, plain ${kept(r.plainDrop).toFixed(4)}`);

  const on = Math.max(...r.turnedOn.map((h, k) => Math.abs(h - g[k]))), back = Math.max(...r.turnedOff.map((h) => Math.abs(h - COVER)));
  check('6. turned on in a show the gap is the one laid with it, turned off it is plain', on < 1e-6 && back < 1e-6, `${on.toExponential(1)} and ${back.toExponential(1)} gap units off`);

  check('7. oil over the channels keeps its volume, and nothing runs away', r.oil.length === 2 && r.oil.every((o) => o.from > 10 && Math.abs(o.to / o.from - 1) < 0.002 && o.bad === 0 && o.fastest < 2),
    r.oil.map((o) => `${o.N}²: volume ${(o.to / o.from).toFixed(4)} of what was laid, fastest ${o.fastest.toFixed(3)}, ${o.bad} not a number`).join('; '));
  check('no GPU error', gpuErrors.length === 0, gpuErrors[0] ?? '');
} finally {
  await close();
}
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
