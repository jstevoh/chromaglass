#!/usr/bin/env node
/**
 * A drop inside another drop keeps the water between them (PLAN 47z-1d).
 *
 *   npm run compounddrop                    (every line, as checks.json runs it since 47z-1d was built)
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
 * radius R_HOST at the middle with the look's second dye (its yellow) in
 * its oil; a hole of radius R_HOLE cut in it, off centre as the lay sets
 * one; in the hole a drop SPLOD_GAP smaller with the look's third dye (its
 * green) in its oil; the water's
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
 *      would read open). Before 2026-12-15 main kept it to 10 s
 *      (fullest 0.14) and closed it from 28 s (0.96 by 36 s), so a shorter
 *      window would pass that fault
 *   3. where the two oils meet is no darker than the darkest liquid:
 *      at T_EARLY (10 s) and at T_HOLD, each with the ring still open (its
 *      emptiest point under 0.1: a band filled with oil has no water left
 *      to be dark, and would pass), drawn with the look's settings (its two refraction
 *      stand-ins off, as `npm run dropcolour` draws), the darkest pixel of the
 *      ring's band all round (the inner drop's edge to the hole's, one pixel
 *      past each, 192 angles) is at least EDGE (0.6, dropcolour's) of the
 *      darkest of the three liquids' own luminance (7×7 pixels of the open
 *      water, the host, the inner drop). Held since the picture is read
 *      where the liquids are (below): 0.971 at 10 s on main and after.
 *      What this line can see with this lay (found in review): the darkest
 *      liquid is the cobalt water (0.225) and both oils pass the green the
 *      water passes, so the water's own colour handed over twice in the
 *      ring would read about a half and fail, but an edge drawn through the
 *      water and an oil together reads about 0.92 by Beer's law and would
 *      pass. The colour that was wrong where the drops meet is lines 5 and
 *      6's; a lay whose oil darkens the water is PLAN 47z-1d-dark
 *   4. every arm keeps its oil: Σc within 0.5% (held)
 *   5c. the colour reader is not blind (held): each cell's oil colour is
 *      split by least squares into so much of the inner drop's dye and so
 *      much of the host's (their two absorbances, as laid). Read back on the
 *      lay it finds each drop's own amount within 2%, the two together the
 *      field's amount channel within 1%, and under 0.005 on the wrong side;
 *      with a tenth of the inner drop's colour moved out to the host round
 *      the hole, in the reading and not on the plate, it says 0.100, and
 *      with a twentieth of that amount of the host's put inside the ring it
 *      says 0.050 (each within 0.005), both over line 5's bar
 *   5. each drop keeps its own colour: at T_EARLY and at T_HOLD the inner
 *      drop's dye found outside the hole's circle, and the host's dye found
 *      inside the ring's middle circle, are each under LEAK (0.02) of the
 *      inner drop's dye as laid; and so is either drop's dye left in water
 *      anywhere (cells under a tenth oil: 0.012 at 10 s, 0.016 at 40 s
 *      with the oil's own flux, 0.004 and 0.003 with the guess before it;
 *      colour that left the inner drop and never reached the host is on neither side of the circles, and with the partition's
 *      levelling and drift both off a fifth of the drop's colour sat
 *      there); and nothing is lost on the way (each drop's dye whole
 *      within LEAK of the inner drop's, the two together the field's own
 *      amount within 1%). Main: 0.236 out at 10 s and 0.418 at 20 s,
 *      2.5% of the drop's colour every second across four cells of open
 *      water, and 0.055 in at 10 s; with only the levelling's gate (below)
 *      0.036 out at 10 s, still red; with the drift up the pull as well
 *      0.001 at 10 s but 0.050 at 40 s, and with the stray colour leaving
 *      by one face 0.029 at 40 s, both still red; built (the face chosen
 *      by whose colour it is), 0.000 out and in at 10 s, 0.001 out and
 *      0.000 in at 40 s
 *   6. the host round the hole is drawn the host's own colour: at T_EARLY
 *      and at T_HOLD the darkest pixel of the host from 2.5 to 5 cells
 *      outside the hole's edge, all round, is at least HALO (0.9) of the
 *      host's own luminance (the 7×7 patch of line 3). Main: 0.676 at 10 s,
 *      0.643 at 20 s, a halo of the inner drop's colour over the host's
 *      ((101, 191, 0) on a host of (255, 193, 0)): this is the dark place
 *      "where they meet" once the ring holds; with only the gate 0.848;
 *      built 0.976 at 10 s and 0.941 at 40 s (the guess before it 0.963
 *      and 0.978)
 *
 * Where the picture is read, and what the first writing of line 3 compared.
 * The lab's picture at zoom 1 is not the plate edge to edge: the plate
 * shader's uvToFluid (src/gpu/wgsl/plate/lighting.ts) shows the middle two
 * thirds of a square plate, so a point of the plate at x is drawn at
 * 0.5 + (x − 0.5)·VIEW of the picture, VIEW 1.5. Lines 0 and 3 were written
 * reading the picture at the plate's own coordinates. So their "water" was
 * 7×7 pixels of the host (0.54 where the open water is 0.225), their "host"
 * a patch of the host two and a half cells from the hole (0.51, inside
 * main's halo, where the host is 0.59), and their band a circle of two
 * thirds the radius, off centre, lying over the ring's water on one side.
 * What line 3 then called dark, 0.467 of the darkest liquid, was the ring's
 * water (0.219) against that patch of host: water against oil, and no
 * reading of the ring against the open water at all. Read where the liquids are (found building 47z-1d,
 * 2026-12-25), the ring's water is drawn as the open water is, 0.219 against
 * 0.225, on main as after; nothing was dark there. So line 3 stays as it was
 * asked, with its bar, reads the right pixels, and is held; and what was
 * wrong, which it could not see from any pixels, is asked by lines 5 and 6.
 *
 * What was wrong. The oil's colour is carried by bodyPartition
 * (src/gpu/wgsl/fluid/oil.ts). Two of its terms treated the ring as oil.
 * Its levelling evens the colour per unit of oil between neighbours, and the
 * phase field's tail in the ring (0.004 to 0.016 of oil in every cell of
 * open water between the drops) made that a bridge. And its drift sends oil
 * colour stranded in water up the blurred oil field, which between a small
 * drop and a big one leans to the big one (0.406 on the host's side of the
 * ring's middle against 0.386 on the drop's, the drop under two cells away).
 * A dye that dissolves in oil and not in water goes back into the oil it
 * touches; how big the body beyond is does not come into it.
 *
 * That was first repaired in the partition (stray colour sent out by one
 * face, chosen by whose colour it was), and since 47z-1d-carry the repair is
 * gone and lines 5 and 6 hold the law itself: the oil's colour moves with
 * the oil that crosses each face (src/gpu/wgsl/fluid/oilDyeCarry.ts), and
 * what the grid leaks is returned up the oil's own slope, not the blurred
 * one. `npm run oildyecarry` asks that law its known answers.
 *
 * Owed lines print as owed while what they ask for is measured absent in
 * main's own way: the ring held to T_EARLY (fullest under 0.3) and a neck
 * from 20 s on (ring). Any other way of failing is red, not owed. Decided
 * from the measurement, not the source. Nothing is owed now: the ring was
 * built 2026-12-15 and the colour 2026-12-25. About seventeen minutes on
 * SwiftShader.
 */
import { openLab } from './lab.mjs';

const IDS = ['ring'];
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
// Line 5's bar, as a share of the inner drop's dye laid; line 6's, of the host's own luminance.
const LEAK = 0.02, HALO = 0.9, STRAY_OIL = 0.1;
// The lay's numbers (src/lib/oilLay.ts): a big drop of the crowd's top end, its hole about half of it, set off its middle.
const R_HOST = 0.11, R_HOLE = 0.055, HOLE_OFF = 0.02;
const SIZE = 384;
// How much bigger the lab's picture draws the plate at zoom 1 (uvToFluid, src/gpu/wgsl/plate/lighting.ts: the middle two thirds of a square plate fill it).
const VIEW = 1.5;

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
const absent = { ring: false };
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
  const arm = (hold, tMax, draw) => page.evaluate(async ({ N, RATE, STEP_S, R_HOST, R_HOLE, HOLE_OFF, hold, tMax, draw, SIZE, VIEW, JOINED, T_EARLY, TRACE, STRAY_OIL }) => {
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
    let putIn = 0, putHost = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N, y = (j + 0.5) / N, k = (i + j * N) * 4;
      const cIn = cov(x, y, hx, hy, rIn), cHost = cov(x, y, 0.5, 0.5, R_HOST) * (1 - cov(x, y, hx, hy, R_HOLE));
      const put = (to, amt, a) => { for (let ch = 0; ch < 3; ch++) to[k + ch] += amt * a[ch]; to[k + 3] += amt; };
      const w = Math.max(0, 1 - cIn - cHost);
      if (w > 0) put(d, wash * w, water);
      if (cHost > 0) put(od, body * cHost, host);
      if (cIn > 0) put(od, body * cIn, inner);
      putIn += body * cIn; putHost += body * cHost;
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
    /*
      Whose dye is where (lines 5 and 5c). The oil's colour field holds, per
      cell, the dye's absorbance times its amount in three channels and the
      amount in the fourth, and the two drops were laid with two different
      absorbances, so a cell's three channels say how much of each drop's dye
      is in it: the least-squares split into the two vectors (two unknowns,
      three channels; the amount channel is left out of the fit, so that the
      two found adding up to it is a check on the split and not its doing).
      Counted: the inner drop's dye in all and outside the hole's circle, the
      host's in all and inside the ring's middle circle (where the control
      puts some, and where the ring's own water is: host dye there has left
      the host).
    */
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const aa = dot(inner, inner), bb = dot(host, host), abv = dot(inner, host), det = aa * bb - abv * abv;
    const tell = (f, m) => {
      const o = { innerAll: 0, innerOut: 0, hostAll: 0, hostIn: 0, amount: 0, stray: 0 };
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = (i + j * N) * 4, c = [f[k], f[k + 1], f[k + 2]], far = Math.hypot((i + 0.5) / N - hx, (j + 0.5) / N - hy);
        const ca = dot(c, inner), cb = dot(c, host), x = (ca * bb - cb * abv) / det, y = (cb * aa - ca * abv) / det;
        o.innerAll += x; o.hostAll += y; o.amount += f[k + 3];
        if (far >= R_HOLE) o.innerOut += x;
        if (far < R_HOLE - GAP / 2) o.hostIn += y;
        // Either drop's dye in a cell that is water (under a tenth oil, the mix m's own reading), wherever it is: sizes, not signed, so that one dye's excess cannot hide the other's.
        if (m[k] < STRAY_OIL) o.stray += Math.abs(x) + Math.abs(y);
      }
      return o;
    };
    const colour0 = Array.from(await lab.field('oilDye'));
    const laidDye = tell(colour0, first);
    /*
      The reader's known answers (line 5c), made in the reading and never on
      the plate. Out: every cell inside the hole's circle gives up a tenth of
      its colour, and a tenth of the inner drop's dye is put, evenly, on the
      host's cells from 2 to 5 cells outside the hole's edge, where main's
      halo is. In: a twentieth of the inner drop's amount, of the host's dye,
      is put evenly on the cells inside the ring's middle circle.
    */
    const moved = (out) => {
      const f = colour0.slice(), cells = [];
      let wet = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = (i + j * N) * 4, far = Math.hypot((i + 0.5) / N - hx, (j + 0.5) / N - hy);
        if (out && far < R_HOLE) for (let ch = 0; ch < 4; ch++) f[k + ch] *= 0.9;
        if (out ? far >= R_HOLE + 2 / N && far < R_HOLE + 5 / N : far < R_HOLE - GAP / 2) cells.push(k);
      }
      const amt = (out ? 0.1 : 0.05) * laidDye.innerAll / cells.length, v = out ? inner : host;
      for (const k of cells) { for (let ch = 0; ch < 3; ch++) f[k + ch] += amt * v[ch]; f[k + 3] += amt; if (first[k] < STRAY_OIL) wet += amt; }
      // wet: how much of what was put landed on water, which the reader's stray count must find (line 5c).
      return { ...tell(f, first), wet };
    };
    const told = { put: [putIn, putHost], laid: laidDye, out: moved(true), in: moved(false), dyes: [] };
    const light = async () => {
      const px = await lab.render(SIZE, { ...s, rotationSpeed: 0, boundaryContrast: 0, edgeRelief: 0 }, { zoom: 1 });
      const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      const L = (i) => 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]);
      // The pixel that draws the plate's point (x, y), and one pixel's width on the plate (see "Where the picture is read" above).
      const pic = (x) => 0.5 + (x - 0.5) * VIEW, PX = 1 / (SIZE * VIEW);
      const idx = (x, y) => (Math.min(SIZE - 1, Math.max(0, Math.round(pic(y) * SIZE - 0.5))) * SIZE + Math.min(SIZE - 1, Math.max(0, Math.round(pic(x) * SIZE - 0.5)))) * 4;
      const patch = (x, y) => { let t = 0; for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) t += L(idx(x + di * PX, y + dj * PX)); return t / 49; };
      const liquids = { water: patch(0.5, 0.5 - R_HOST - 0.04), host: patch(((0.5 - R_HOST) + (hx - R_HOLE)) / 2, hy), inner: patch(hx, hy) };
      const band = (r0, r1) => {
        let darkest = Infinity, where = null;
        for (let k = 0; k < 192; k++) {
          const a = k / 192 * 2 * Math.PI;
          for (let r = r0; r <= r1; r += 0.5 * PX) {
            const i = idx(hx + r * Math.cos(a), hy + r * Math.sin(a)), v = L(i);
            if (v < darkest) { darkest = v; where = { deg: Math.round(k / 192 * 360), r: +(r / R_HOLE).toFixed(3), rgb: [px[i], px[i + 1], px[i + 2]] }; }
          }
        }
        return { darkest, where };
      };
      /*
        Line 6's band: the host round the hole, from 2.5 cells outside the
        hole's edge (nearer, the pixel is part water through the interface's
        own width and reads 0.92 of the host with nothing wrong) to 5 cells
        (the host is under 7 cells thick where the hole sits nearest its rim).
      */
      return { liquids, ...band(rIn - PX, R_HOLE + PX), halo: band(R_HOLE + 2.5 / N, R_HOLE + 5 / N) };
    };
    const dyeNow = async (t) => told.dyes.push({ t, ...tell(await lab.field('oilDye'), last) });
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
      if (draw && Math.abs(t - T_EARLY) < 1e-6) { lights.push({ t, open: r.lo, ...(await light()) }); await dyeNow(t); }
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
    if (draw) { lights.push({ t, open: reads.at(-1).lo, ...(await light()) }); await dyeNow(t); }
    return { hold: over.filmHold, lookHold: s.filmHold, start, middles, reads, joinedAt, kept: total(last) / oil0, thin: sv.thinGapLive, mix: sv.mixLive, lights, wash, body, told };
  }, { N, RATE, STEP_S, R_HOST, R_HOLE, HOLE_OFF, hold, tMax, draw, SIZE, VIEW, JOINED, T_EARLY, STRAY_OIL, TRACE: !!process.env.LAB_ALL });
  const run = async (label, hold, tMax, draw) => {
    const a = await arm(hold, tMax, draw);
    // Each arm printed as it lands: a long run that is stopped still says what it saw.
    console.log(`  ${label} (Film Hold ${a.hold}): the ring's emptiest/fullest point by second ${a.reads.map((r) => `${r.t.toFixed(0)}:${r.lo.toFixed(2)}/${r.hi.toFixed(2)}`).join(' ')}`);
    arms.push(a);
    return a;
  };
  const control = await run('control', 0, CONTROL_S, false);
  const held = await run("with the look's Film Hold", null, T_HOLD, true);

  const seen = (l) => l.liquids.water > 0.2 && l.liquids.host > 0.2 && l.liquids.inner > 0.2 && Math.abs(l.liquids.inner - l.liquids.water) > 0.05 && l.liquids.host - l.liquids.water > 0.2;
  check("0. the plate is the one measured: a thin gap with the mix live, the look's Film Hold above 0 and its lay's own dye (the water's wash and the oils' body as pinned here), the ring laid open all round, both drops whole, each liquid drawn lit, the inner drop told from the water and the host over 0.2 brighter than it (the patches are on their liquids: read at the plate's own coordinates the two were 0.03 apart), nothing wrong on the GPU",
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
  check(`3. where the two oils meet is no darker than the darkest liquid: at ${T_EARLY} s and at ${T_HOLD} s, with the ring still open (its emptiest point under 0.1, so there is water there to judge), the darkest pixel of the ring's band all round is at least ${EDGE} of the darkest liquid's own luminance (the light through one liquid or the other, side by side, never both)`,
    held.lights.length === 2 && held.lights.every((l) => l.open < 0.1 && ratio(l) >= EDGE),
    held.lights.map(said).join('; '));
  const drift = Math.max(...arms.map((a) => Math.abs(a.kept - 1)));
  check('4. every arm keeps its oil: Σc within 0.5%', drift < 5e-3, `largest drift ${(drift * 100).toFixed(3)}%`);
  /*
    Lines 5c and 5, both as shares of the inner drop's dye as the reader
    finds it laid: the smaller body's, so that the same amount of dye
    changing sides reads the same whichever way it went (as a share of the
    host's own, seven times as much, main's 0.055 inwards would read 0.007).
  */
  const { put, laid, out, in: into, dyes } = held.told;
  const share = (v) => v / laid.innerAll;
  check(`5c. the colour reader is not blind: on the lay it finds each drop's own dye within 2%, the two together the field's amount within 1% and under 0.005 on the wrong side; a tenth of the inner drop's dye moved out to the host in the reading reads 0.100, a twentieth of it of the host's put inside the ring 0.050 (each within 0.005), both over ${LEAK}, and what of that landed on the ring's water (over 0.002) is counted as stray (within a twentieth of it)`,
    Math.abs(laid.innerAll / put[0] - 1) < 0.02 && Math.abs(laid.hostAll / put[1] - 1) < 0.02 && Math.abs((laid.innerAll + laid.hostAll) / laid.amount - 1) < 0.01
      && Math.abs(share(laid.innerOut)) < 0.005 && Math.abs(share(laid.hostIn)) < 0.005
      && Math.abs(share(out.innerOut) - 0.1) < 0.005 && Math.abs(share(into.hostIn) - 0.05) < 0.005 && share(out.innerOut) > LEAK && share(into.hostIn) > LEAK
      && share(into.wet) > 0.002 && Math.abs(into.stray - laid.stray - into.wet) < 0.05 * into.wet,
    `laid ${put.map((v) => v.toFixed(1)).join(' and ')}, found ${laid.innerAll.toFixed(1)} and ${laid.hostAll.toFixed(1)} (the amount channel ${laid.amount.toFixed(1)}), on the wrong side ${share(laid.innerOut).toFixed(4)} out and ${share(laid.hostIn).toFixed(4)} in; moved out reads ${share(out.innerOut).toFixed(4)}, put in reads ${share(into.hostIn).toFixed(4)}; stray on the lay ${share(laid.stray).toFixed(4)}, with ${share(into.wet).toFixed(4)} put on the ring's water ${share(into.stray).toFixed(4)}`);
  check(`5. each drop keeps its own colour: at ${T_EARLY} s and at ${T_HOLD} s the inner drop's dye outside the hole's circle and the host's dye inside the ring's middle circle are each under ${LEAK} of the inner drop's dye as laid, and so is either drop's dye left in water anywhere (cells under ${STRAY_OIL} oil), with none lost (a dye that dissolves in oil does not cross four cells of open water, and does not stay in it)`,
    dyes.length === 2 && dyes.every((r) => share(r.innerOut) < LEAK && share(r.hostIn) < LEAK && share(r.stray) < LEAK
      && Math.abs(share(r.innerAll - laid.innerAll)) < LEAK && Math.abs(share(r.hostAll - laid.hostAll)) < LEAK && Math.abs((r.innerAll + r.hostAll) / r.amount - 1) < 0.01),
    dyes.map((r) => `at ${r.t} s ${share(r.innerOut).toFixed(4)} out, ${share(r.hostIn).toFixed(4)} in, ${share(r.stray).toFixed(4)} in water (the drop's dye ${share(r.innerAll - laid.innerAll).toFixed(4)} and the host's ${share(r.hostAll - laid.hostAll).toFixed(4)} from their laid, as shares of the drop's; the two ${((r.innerAll + r.hostAll) / r.amount).toFixed(4)} of the field's amount)`).join('; '));
  const haloOf = (l) => l.halo.darkest / l.liquids.host;
  check(`6. the host round the hole is drawn the host's own colour: at ${T_EARLY} s and at ${T_HOLD} s the darkest pixel of the host from 2.5 to 5 cells outside the hole's edge, all round, is at least ${HALO} of the host's own luminance (no halo of the inner drop's colour over the host's)`,
    held.lights.length === 2 && held.lights.every((l) => haloOf(l) >= HALO),
    held.lights.map((l) => `at ${l.t} s ${haloOf(l).toFixed(3)} of the host's ${l.liquids.host.toFixed(4)}: ${l.halo.darkest.toFixed(4)} (${l.halo.where.rgb.join(', ')}) at ${l.halo.where.deg}°, ${l.halo.where.r} of the hole's radius`).join('; '));
} finally {
  await close();
}
const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
