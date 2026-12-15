#!/usr/bin/env node
/**
 * A drop inside another drop keeps the water between them (PLAN 47z-1d).
 *
 *   npm run compounddrop                    (every line; red on main until 47z-1d is built)
 *   npm run compounddrop -- --owed=ring     (as checks.json runs it until then)
 *
 * What was reported. The Splodascope, after the owner's photograph of one
 * (red, yellow, green and pink oil in cobalt water), lays some of its big
 * drops as compound drops: a drop of one oil in a hole of water in a drop
 * of another, a big drop that swallowed a smaller one through a film that
 * held (`splodascopeDiscs`, src/lib/oilLay.ts: the hole SPLOD_GAP wider than
 * the drop in it). Measured 2026-11-28 at 192² under the look's Film Hold,
 * the water ring between the two collapsed (its emptiest point's oil 0 laid,
 * 0.058 at 60 steps, 0.983 at 180), the two oils became one body, and where
 * they met the plate went dark: each oil's colour multiplying the other's.
 *
 * The phenomenon. Two bodies of oil in water join only when the water film
 * between them drains thin enough to rupture (47z-3, `npm run filmwait`:
 * Reynolds' squeeze film, a wait of μ·R²/(h·σ) and only while something
 * presses them together). A drop sitting in a hole of another is pressed by
 * nothing: no flow, no bowed glass, no stir. The ring of water round it is
 * a film of SPLOD_GAP, about four cells here, far thicker than any film
 * that ruptures, so on a still plate it stays, as the photograph's nested
 * drops stay for the length of a show. And if two oils do meet, the light
 * through the cell where they meet goes through one or the other, side by
 * side across the gap (47z-1, packDyeBodies), never through both: the
 * meeting is no darker than the darker oil.
 *
 * What is laid. 192², the Splodascope's own oil, Oil Bodies, Film Hold,
 * Thickness and plate (bowed glass off, nothing stirring), at thirty steps
 * a second (the app's slow rate, as `npm run filmwait`). A host drop of
 * radius R_HOST at the middle with the look's red in its oil; a hole of
 * radius R_HOLE cut in it, off centre as the lay sets one; in the hole a
 * drop SPLOD_GAP smaller with the look's yellow in its oil; the water's
 * cobalt wash round them and in the ring, each liquid's colour in its own
 * liquid as seedPreset lays it.
 *
 * The ring is read round its middle circle (R_HOLE − SPLOD_GAP/2 from the
 * hole's centre) at 96 angles, the oil at each by bilinear read: its
 * emptiest point (printed) and its FULLEST, the one the lines read. Asked:
 *
 *   0. the plate is the one measured: a thin gap with the mix live, the
 *      look's Film Hold above 0, the lay's own dye amounts (WASH, BODY,
 *      pinned), the ring laid open all round (fullest under 0.3), both drops
 *      whole (over 0.9 at their middles), each liquid drawn lit (over 0.2) and the inner drop told from
 *      the water (by over 0.05), no GPU errors (held)
 *   1. the control sees a join: with Film Hold 0 the ring closes somewhere
 *      (its fullest point past JOINED, 0.5: a neck of oil between the two
 *      drops, as `npm run filmwait` reads a pair's contact) within CONTROL_S
 *      (4 s; main 3 s) (held: so a ring that stays open below is the hold's
 *      and the film's, not a read blind to a join)
 *   2. [ring] the ring stays open: under the look's Film Hold, at every read
 *      to T_HOLD (40 s), no point of it past JOINED, and both drops whole at
 *      every read (over 0.9 of the oil laid inside the hole's circle and
 *      outside it: a drop that dissolved leaves water on the circle and
 *      would read open). Main keeps it to 10 s
 *      (fullest 0.14) and closes it from 28 s (0.96 by 36 s), so a shorter
 *      window would pass main's fault
 *   3. [dark] where the two oils meet is no darker than the darkest liquid:
 *      at T_EARLY (10 s) and at T_HOLD, each with the ring still open (its
 *      emptiest point under 0.1: a band filled with oil has no water left
 *      to be dark, and would pass), drawn with the look's settings (its two refraction
 *      stand-ins off, as `npm run dropcolour` draws), the darkest pixel of the
 *      ring's band all round (the inner drop's edge to the hole's, one pixel
 *      past each, 192 angles) is at least EDGE (0.6, dropcolour's) of the
 *      darkest of the three liquids' own luminance (7×7 pixels of the open
 *      water, the host, the inner drop). Main: 0.467 of the darkest liquid at
 *      10 s (0.22 against the host's 0.47) while still open, 0.388 at 40 s:
 *      the ring's water drawn deeper cobalt than the same wash in the open
 *   4. every arm keeps its oil: Σc within 0.5% (held)
 *
 * Owed lines print as owed while what they ask for is measured absent in
 * main's own way: the ring held to T_EARLY (fullest under 0.3) and a neck
 * from 20 s on (ring); the open ring's band at T_EARLY between 0.3 and 0.55 of
 * the darkest liquid, main's 0.47 (dark). Any other way of failing is red,
 * not owed. Decided from the measurement, not the source. The PR
 * that builds 47z-1d takes its ids out of --owed in scripts/checks.json and
 * never edits a line or a bar. About thirteen minutes on SwiftShader.
 */
import { openLab } from './lab.mjs';

const IDS = ['ring', 'dark'];
const N = Number(process.env.COMPOUND_N) || 192;
const RATE = 30;
const STEP_S = 1, T_HOLD = Number(process.env.COMPOUND_T) || 40, CONTROL_S = 4, T_EARLY = 10;
/*
  The lay's own amounts, pinned (found in review: line 3 compares luminances,
  so under Beer's law the band's ratio to the water's moves with the dye laid,
  and a look laid paler would pass it with nothing fixed): SPLOD_WASH and
  SPLOD_BODY_DYE in src/lib/oilLay.ts as splodascopeCell hands them, 2026-12-15.
*/
const WASH = 0.18, BODY = 1.2;
const JOINED = 0.5, EDGE = 0.6;
// The lay's numbers (src/lib/oilLay.ts): a big drop of the crowd's top end, its hole about half of it, set off its middle.
const R_HOST = 0.11, R_HOLE = 0.055, HOLE_OFF = 0.02;
const SIZE = 384;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const absent = { ring: false, dark: false };
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const { page, close } = await openLab();
const gpuErrors = [];
page.on('pageerror', (e) => gpuErrors.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) gpuErrors.push(m.text().slice(0, 200)); });
const arms = [];
try {
  const arm = (hold, tMax, draw) => page.evaluate(async ({ N, RATE, STEP_S, R_HOST, R_HOLE, HOLE_OFF, hold, tMax, draw, SIZE, JOINED, T_EARLY, TRACE }) => {
    await lab.create(N, N);
    const look = lab.look('splodascope'), s = look.settings;
    const over = { thinGap: 1, advection: s.advection, plateCurve: 0, depthDrag: s.depthDrag, turbScale: 0,
      platePressure: s.platePressure, oilTension: s.oilTension, oilBodies: 1, diff: s.diffusionRate,
      gapThickness: s.gapThickness, filmHold: hold ?? s.filmHold, dt: 0.004 * 60 / RATE, magnetSeconds: 1 / RATE };
    // SPLOD_GAP (src/lib/oilLay.ts): the hole a water film wider than the drop in it.
    const GAP = 0.02;
    const hx = 0.5 + HOLE_OFF, hy = 0.5, rIn = R_HOLE - GAP;
    const sv = lab.solver();
    // As layCrowd lays a compound drop: the host, the hole cut in it (oil −1), the drop in the hole.
    sv.addMix(0.5, 0.5, R_HOST, { oil: 1 });
    sv.addMix(hx, hy, R_HOLE, { oil: -1 });
    sv.addMix(hx, hy, rIn, { oil: 1 });
    // Each liquid's colour in its own liquid, at the lay's amounts (splodascopeCell): the look's first dye the water's, its second the host's, its third the inner drop's.
    const cell = lab.splodascopeCell(0.5, 0.5, N, [{ x: 0.5, y: 0.5, r: R_HOST, oil: 1, dye: 1 }]);
    const body = cell.dye, wash = lab.splodascopeCell(0.5, 0.5, N, []).water;
    const ab = (c) => [c.r, c.g, c.b].map((v) => -Math.log(Math.max(0.002, v)));
    const [water, host, inner] = [look.dyes[0], look.dyes[1], look.dyes[2]].map(ab);
    const cov = (x, y, cx, cy, r) => Math.max(0, Math.min(1, (r - Math.hypot(x - cx, y - cy)) * N + 0.5));
    const d = new Array(N * N * 4).fill(0), od = new Array(N * N * 4).fill(0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N, y = (j + 0.5) / N, k = (i + j * N) * 4;
      const cIn = cov(x, y, hx, hy, rIn), cHost = cov(x, y, 0.5, 0.5, R_HOST) * (1 - cov(x, y, hx, hy, R_HOLE));
      const put = (to, amt, a) => { for (let ch = 0; ch < 3; ch++) to[k + ch] += amt * a[ch]; to[k + 3] += amt; };
      const w = Math.max(0, 1 - cIn - cHost);
      if (w > 0) put(d, wash * w, water);
      if (cHost > 0) put(od, body * cHost, host);
      if (cIn > 0) put(od, body * cIn, inner);
    }
    lab.addDye(d);
    lab.addOilDye(od);
    lab.flush();
    await lab.step(1, over, true);
    const at = (f, x, y) => {
      const u = x * N - 0.5, v = y * N - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
      const g = (p, q) => f[(Math.min(N - 1, Math.max(0, p)) + Math.min(N - 1, Math.max(0, q)) * N) * 4];
      return (1 - a) * (1 - b) * g(i, j) + a * (1 - b) * g(i + 1, j) + (1 - a) * b * g(i, j + 1) + a * b * g(i + 1, j + 1);
    };
    const ring = (f) => {
      const rr = R_HOLE - GAP / 2;
      let lo = Infinity, hi = -Infinity;
      for (let k = 0; k < 96; k++) { const t = k / 96 * 2 * Math.PI, c = at(f, hx + rr * Math.cos(t), hy + rr * Math.sin(t)); lo = Math.min(lo, c); hi = Math.max(hi, c); }
      return { lo, hi };
    };
    const total = (f) => { let t = 0; for (let q = 0; q < N * N; q++) t += f[q * 4]; return t; };
    const first = await sv.readField('mix', 'gpu');
    const start = ring(first), oil0 = total(first);
    /*
      Both drops still there (found in review: a ring read on a middle circle
      stays water if the inner drop dissolves into the host or the host's rim
      pulls back): the oil inside the hole's circle and outside it, each as a
      share of what was laid there. A drop that drifts inside its hole keeps
      its share; one that ripens away, or a host that gives its oil up, does
      not. (Read by cell positions instead, one and a half cells inside the
      drop's edge, main's drop drifting toward the wall before the neck read
      as gone.)
    */
    const split = (f) => {
      let inside = 0, outside = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const c = f[(i + j * N) * 4];
        if (Math.hypot((i + 0.5) / N - hx, (j + 0.5) / N - hy) < R_HOLE) inside += c; else outside += c;
      }
      return [inside, outside];
    };
    const laid = split(first);
    const whole = (f) => { const [a, b] = split(f); return Math.min(a / laid[0], b / laid[1]); };
    const middles = [at(first, ((0.5 - R_HOST) + (hx - R_HOLE)) / 2, hy), at(first, hx, hy)];
    const light = async () => {
      const px = await lab.render(SIZE, { ...s, rotationSpeed: 0, boundaryContrast: 0, edgeRelief: 0 }, { zoom: 1 });
      const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      const L = (i) => 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]);
      const idx = (u, v) => (Math.min(SIZE - 1, Math.max(0, Math.round(v * SIZE - 0.5))) * SIZE + Math.min(SIZE - 1, Math.max(0, Math.round(u * SIZE - 0.5)))) * 4;
      const patch = (u, v) => { let t = 0; for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) t += L(idx(u + di / SIZE, v + dj / SIZE)); return t / 49; };
      const liquids = { water: patch(0.5, 0.5 - R_HOST - 0.04), host: patch(((0.5 - R_HOST) + (hx - R_HOLE)) / 2, hy), inner: patch(hx, hy) };
      let darkest = Infinity, where = null;
      for (let k = 0; k < 192; k++) {
        const a = k / 192 * 2 * Math.PI;
        for (let r = rIn - 1 / SIZE; r <= R_HOLE + 1 / SIZE; r += 0.5 / SIZE) {
          const i = idx(hx + r * Math.cos(a), hy + r * Math.sin(a)), v = L(i);
          if (v < darkest) { darkest = v; where = { deg: Math.round(k / 192 * 360), r: +(r / R_HOLE).toFixed(3), rgb: [px[i], px[i + 1], px[i + 2]] }; }
        }
      }
      return { liquids, darkest, where };
    };
    const reads = [];
    let t = 0, last = first, joinedAt = null;
    const lights = [];
    while (t < tMax - 1e-9) {
      const n = Math.round(STEP_S * RATE);
      await lab.step(n, over);
      t += n / RATE;
      last = await sv.readField('mix', 'gpu');
      const r = ring(last);
      reads.push({ t, ...r, whole: whole(last) });
      if (draw && Math.abs(t - T_EARLY) < 1e-6) lights.push({ t, open: r.lo, ...(await light()) });
      if (joinedAt === null && r.hi > JOINED) joinedAt = t;
      if (TRACE) console.log(`compounddrop hold ${hold} t ${t}: ring emptiest ${r.lo.toFixed(3)} fullest ${r.hi.toFixed(3)}`);
    }
    /*
      The light through the dyes alone, as `npm run dropcolour` draws it (the
      look's two refraction stand-ins off: the boundary line and the edge
      relief, whose dark rim is 47z-4's meniscus lens and not a dye). Read in
      linear light: each liquid's own (7×7 pixels at the water outside the
      host, the host between its rim and the hole, the inner drop's middle)
      and the darkest pixel of the band from the inner drop's edge to the
      hole's, one pixel past each, all round.
    */
    if (draw) lights.push({ t, open: reads.at(-1).lo, ...(await light()) });
    return { hold: over.filmHold, lookHold: s.filmHold, start, middles, reads, joinedAt, kept: total(last) / oil0, thin: sv.thinGapLive, mix: sv.mixLive, lights, wash, body };
  }, { N, RATE, STEP_S, R_HOST, R_HOLE, HOLE_OFF, hold, tMax, draw, SIZE, JOINED, T_EARLY, TRACE: !!process.env.LAB_ALL });
  const run = async (label, hold, tMax, draw) => {
    const a = await arm(hold, tMax, draw);
    // Each arm printed as it lands: a long run that is stopped still says what it saw.
    console.log(`  ${label} (Film Hold ${a.hold}): the ring's emptiest/fullest point by second ${a.reads.map((r) => `${r.t.toFixed(0)}:${r.lo.toFixed(2)}/${r.hi.toFixed(2)}`).join(' ')}`);
    arms.push(a);
    return a;
  };
  const control = await run('control', 0, CONTROL_S, false);
  const held = await run("with the look's Film Hold", null, T_HOLD, true);

  const first = held.lights[0], end = held.lights.at(-1);
  const seen = (l) => l.liquids.water > 0.2 && l.liquids.host > 0.2 && l.liquids.inner > 0.2 && Math.abs(l.liquids.inner - l.liquids.water) > 0.05;
  check("0. the plate is the one measured: a thin gap with the mix live, the look's Film Hold above 0 and its lay's own dye (the water's wash and the oils' body as pinned here), the ring laid open all round, both drops whole, each liquid drawn lit and the inner drop told from the water, nothing wrong on the GPU",
    held.lookHold > 0 && arms.every((a) => a.thin && a.mix && a.start.hi < 0.3 && a.middles.every((c) => c > 0.9)) && !gpuErrors.length
      && Math.abs(held.wash - WASH) < 1e-6 && Math.abs(held.body - BODY) < 1e-6 && held.lights.length === 2 && held.lights.every(seen),
    gpuErrors[0] ?? `the look's Film Hold ${held.lookHold}; wash ${held.wash}, body ${held.body} (pinned ${WASH}, ${BODY}); the ring laid ${held.start.lo.toFixed(3)}..${held.start.hi.toFixed(3)}; middles and rims ${held.middles.map((c) => c.toFixed(2)).join(', ')}; the liquids drawn ${held.lights.map((l) => `${l.t} s ${['water', 'host', 'inner'].map((k) => l.liquids[k].toFixed(3)).join('/')}`).join(', ')}`);
  check(`1. the control sees a join: with Film Hold 0 the ring closes somewhere (its fullest point past ${JOINED}, a neck of oil between the drops) within ${CONTROL_S} s`,
    control.joinedAt !== null, control.joinedAt !== null ? `at ${control.joinedAt.toFixed(0)} s` : `fullest ${control.reads.at(-1).hi.toFixed(3)} at ${CONTROL_S} s`);
  const fullest = Math.max(...held.reads.map((r) => r.hi)), wholeLeast = Math.min(...held.reads.map((r) => r.whole));
  const early = held.reads.find((r) => Math.abs(r.t - T_EARLY) < 1e-6);
  /*
    Main's signature (found in review: absent as the opposite of ok would
    print a hold made a no-op, a neck at 3 s as the control's, as owed): the
    ring held to T_EARLY (fullest under 0.3) and closed after 20 s. Anything
    else that closes it is a regression and red.
  */
  absent.ring = held.joinedAt !== null && held.joinedAt >= 20 && !!early && early.hi < 0.3;
  owedCheck('ring', `2. the ring stays open on a still plate: under the look's Film Hold, at every read to ${T_HOLD} s, no point of it past ${JOINED} (no neck of oil between the two drops), and both drops whole all the while (each keeps over 0.9 of the oil laid inside the hole's circle and outside it)`,
    held.joinedAt === null && wholeLeast > 0.9,
    `fullest at most ${fullest.toFixed(3)}${held.joinedAt !== null ? `; a neck from ${held.joinedAt.toFixed(0)} s` : ''}; the drops at least ${wholeLeast.toFixed(3)}`);
  const ratio = (l) => l.darkest / Math.min(l.liquids.water, l.liquids.host, l.liquids.inner);
  const said = (l) => `at ${l.t} s (the ring's emptiest ${l.open.toFixed(3)}): darkest ${l.darkest.toFixed(4)} (${l.where.rgb.join(', ')}) at ${l.where.deg}°, ${l.where.r} of the hole's radius, ${ratio(l).toFixed(3)} of the darkest liquid (water ${l.liquids.water.toFixed(4)}, host ${l.liquids.host.toFixed(4)}, inner ${l.liquids.inner.toFixed(4)})`;
  // Main's: the ring's water 0.47 of the darkest liquid at T_EARLY, while open (0.39 at T_HOLD).
  absent.dark = !!first && first.open < 0.1 && ratio(first) >= 0.3 && ratio(first) <= 0.55;
  owedCheck('dark', `3. where the two oils meet is no darker than the darkest liquid: at ${T_EARLY} s and at ${T_HOLD} s, with the ring still open (its emptiest point under 0.1, so there is water there to judge), the darkest pixel of the ring's band all round is at least ${EDGE} of the darkest liquid's own luminance (the light through one liquid or the other, side by side, never both)`,
    held.lights.length === 2 && held.lights.every((l) => l.open < 0.1 && ratio(l) >= EDGE),
    held.lights.map(said).join('; '));
  const drift = Math.max(...arms.map((a) => Math.abs(a.kept - 1)));
  check('4. every arm keeps its oil: Σc within 0.5%', drift < 5e-3, `largest drift ${(drift * 100).toFixed(3)}%`);
} finally {
  await close();
}
const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
