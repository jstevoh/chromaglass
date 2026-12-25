#!/usr/bin/env node
/**
 * The lamp's light traced through the liquid to the wall (PLAN 31s-2).
 *
 *   npm run caustics
 *   npm run caustics -- --first-order   (control: the old law, which cannot fold, gather or lose light, fails 3, 4, 7, 10, 8, 6, 12, 13 and 14's four)
 *
 * The trace (src/gpu/caustic.ts) is handed a path you know (the derive pass's
 * .w, OPL less 1.333 in rest gaps of DISH_GAP_METRES) through the lab's
 * `caustics` hook, which runs the plate's own PlateCaustics and reads back the
 * light the display reads. Every trace's shape (m, its texels, the header's
 * dz) is checked before a line reads it. Then against the optics:
 *
 *   1. A flat path lights the wall evenly: every texel within 1% of the lamp.
 *   2. Light is kept: a dome of path in the middle moves light, and the
 *      wall's total is within 1% of the plate's.
 *   3. A plano-convex lens of radius of curvature Rc and index step dn
 *      (oil in water, 0.137) brings its light to a point at f = Rc / dn: over
 *      a sweep of dz, the centre's light peaks within 10% of f, and at f,
 *      where it lands whole triangles between texels, its light is all
 *      still on the wall (within 1%).
 *   4. Past focus the map folds: a ridge whose curvature falls off outward,
 *      as a drop's edge does, throws lines of light where the fold predicts
 *      (0.40 of its width at c = 2, within 0.04), brighter than the band
 *      inside and the dark outside.
 *   5. Nothing is drawn twice: three domes of 1, 2 and 4 cells (the widths
 *      the flower ghosted, PLAN 15g-15, 31s-8) light three peaks, one on
 *      each dome (within a texel and a half), no more.
 *   7. A rippled layer A sin(kx) (PLAN 47j) lights the wall by the exact
 *      law I = 1/|1 - c sin kx|, c = z k^2 A, within 6%; its rays first
 *      cross (one bright line a period becomes two) between c 0.9 and 2,
 *      as that law has them at 1, the pair standing where the law draws
 *      it (within a texel); its light is kept within 2%.
 *  10. A ray bent past the head lens (PROJECTOR_NA) reaches no wall: a
 *      pancake of oil, its meniscus bending its rays 0.8 rad, keeps the light
 *      the aperture passes, worked out vertex by vertex, and none of its rim
 *      lands further in than a passing ray can carry it.
 *   8. The back plate: two layers traced at once land each in its own half
 *      of the buffer, the lens as layer 1 lighting as it does alone.
 *   9. The derive pass writes an oil layer's height h (31s-1) as path in
 *      the units lines 1 to 8 hand the trace: dn h / DISH_GAP_METRES, within
 *      5% (with the h term gone from surfacePath it reads 0 and fails), and
 *      at full precision, not a half (PLAN 31s-2g: the derive pass's r32float
 *      target, which the trace reads; read as the rgba16float .w it fails).
 *   6. The display reads it: the lab plate with dyed water and oil drops
 *      at Focus 0.8, drawn with the trace and again with it taken out (the
 *      first-order fallback), differs by 8+ levels over 1% of the plate
 *      (a header the display refused, or binding 27 left blank, draws the
 *      fallback both times), and at Focus 0.5 nothing is traced.
 *  11. The head's own rack traces too (PLAN 52-8): racked Up or Down at
 *      Focus 0.5 the plate stands over 1% off its own first-order fallback.
 *  12. The back plate's clear oil casts its own light (PLAN 52-8c): a clear
 *      drop on a lit ground, drawn again as the back plate a quarter turn
 *      round, lights the wall where the turned drop stands, apart from the
 *      front's, and off the fallback there.
 *  13. Under the dark-field ring the back plate casts none of its own
 *      (PLAN 52-8c's edge, 47b-11): there the lens's focus blur is the back
 *      plate's whole defocus, so the same clear drop under the same rack
 *      lights the wall under the bulb and leaves it as it was under the ring.
 *  14. Under Light = Physical (PLAN 52-4d) the rays are bent at the layer's
 *      real surfaces (src/gpu/surface.ts), not by the path's gradient, and
 *      land in the tail of the surface buffer, past both layers' cells. A
 *      dome in the top glass must focus as a water lens (f = Rc / (nW - 1))
 *      and a dome of oil under a level top as an oil-in-water one
 *      (f = Rc / 0.137): at half f upstream, 0.3 f and half f the middle of
 *      each stands at the lens law 1 / (1 - z/f)^2, read back as a focal
 *      length within 6% of its own, and gathers 8+ lamps at f; the tail's
 *      shape and light are right; the oil's dome stands off the middle and
 *      is read where it stands; taken out, at rest after a traced frame and
 *      under Classic the tail is empty or absent; and the display draws a
 *      different plate with the trace than without (over 1% of it).
 *
 * The lamp's disc (LAMP_HALF_ANGLE) is a choice of lamp, not a law: line 7's
 * target draws through the same disc, so a wrong angle is not caught here
 * (docs/judging.md §153 asks it of the owner's eyes).
 */
import { openLab } from './lab.mjs';

const firstOrder = process.argv.includes('--first-order');
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// The constants the trace is built on (src/gpu/wgsl/caustic.ts, src/lib/turntable.ts).
const PLATE = 0.2;
const GAP = 0.002;
const DEFOCUS = 0.183;
const DN = 0.137;
const NA = 0.25; // PROJECTOR_NA (src/gpu/wgsl/caustic.ts), the head lens's half angle
const LAMP = 0.02; // LAMP_HALF_ANGLE
const SPLAT_FROM = 1.0, SPLAT_FULL = 2.0; // CAUSTIC_SPLAT_FROM, _FULL
const SIZE = 512; // the derive pass's texture; the trace's m is half (256)
/** Line 7: at c = 2 the fold pair of a period lands (2 sqrt 3 - 2 pi / 3) / k apart, k a period of 64 texels: 13.96 texels. */
const FOLD_PAIR = (2 * Math.sqrt(3) - 2 * Math.PI / 3) * 64 / (2 * Math.PI);

const { page, close } = await openLab();
try {
  await page.evaluate(async () => { await lab.create(64); });
  /*
    Run a path through the trace. With --first-order, the same path's light
    by the old law, 1 - dz lap(OPL) (the shadowgraph's first order, read off
    the texture the trace reads), as a control: it cannot fold or gather
    light into a point, so lines 3 and 4 must fail on it.
  */
  /*
    Every trace is checked for its shape before a line reads it: an empty or
    short light (m 0, or NaN) would make line 1's worst texel -Infinity and
    pass, and a header whose dz is not the one asked is a trace the display
    would not read (wgsl/caustic.ts, tracedLight).
  */
  const trace = async (paths, dz, back) => {
    const r = await rawTrace(paths, dz, back);
    const f32 = new Float32Array([dz])[0];
    if (!r || r.m !== SIZE / 2 || r.light.length !== r.m * r.m || r.dz !== f32 || r.light.some((v) => !Number.isFinite(v))) {
      throw new Error(`the trace came back malformed: m ${r?.m}, ${r?.light?.length} texels, dz ${r?.dz} for ${f32}`);
    }
    return r;
  };
  const rawTrace = (paths, dz, back) => page.evaluate(async ({ paths, size, dz, firstOrder, k, back }) => {
    if (!firstOrder) return lab.caustics(paths, size, dz, back ?? undefined);
    const m = size / 2;
    const at = (i, j) => {
      let s = 0;
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
        const x = Math.min(size - 1, Math.max(0, 2 * i + a)), y = Math.min(size - 1, Math.max(0, 2 * j + b));
        s += paths[y * size + x];
      }
      return s / 4;
    };
    const light = [];
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const lap = (at(i + 1, j) + at(i - 1, j) + at(i, j + 1) + at(i, j - 1) - 4 * at(i, j)) * m * m;
      light.push(Math.max(0, 1 - dz * k * lap));
    }
    return { dz: new Float32Array([dz])[0], m, light, light1: back ? light.map(() => 1) : null };
  }, { paths, size: SIZE, dz, firstOrder, k: DEFOCUS * GAP / (PLATE * PLATE), back: back ?? null });

  const field = (f) => {
    const out = new Array(SIZE * SIZE);
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) out[j * SIZE + i] = f((i + 0.5) / SIZE, (j + 0.5) / SIZE);
    return out;
  };
  const centreOf = (r, cx, cy, rad) => {
    let s = 0, n = 0;
    for (let j = 0; j < r.m; j++) for (let i = 0; i < r.m; i++) {
      const dx = (i + 0.5) / r.m - cx, dy = (j + 0.5) / r.m - cy;
      if (dx * dx + dy * dy <= rad * rad) { s += r.light[j * r.m + i]; n++; }
    }
    if (!n) throw new Error(`centreOf: no texel within ${rad} of ${cx}, ${cy}`);
    return s / n;
  };

  // 1. A flat path.
  {
    const r = await trace(field(() => 0.08), 0.5);
    const worst = r ? Math.max(...r.light.map((v) => Math.abs(v - 1))) : Infinity;
    check('a flat path lights the wall evenly (every texel within 1%)', r && worst <= 0.01, `worst ${(worst * 100).toFixed(3)}% over ${r?.m}x${r?.m}`);
  }

  // 2. Light kept, a dome of path 4% of the plate wide moving light by several cells.
  {
    const s = 0.04;
    const amp = 0.4;
    const r = await trace(field((x, y) => amp * Math.exp(-((x - 0.5) ** 2 + (y - 0.5) ** 2) / (2 * s * s))), 0.4);
    const total = r.light.reduce((a, b) => a + b, 0) / (r.m * r.m);
    const moved = Math.max(...r.light) - 1;
    check('light is kept: the wall\'s total within 1% of the plate\'s, with light moved', Math.abs(total - 1) <= 0.01 && moved > 0.2,
      `total ${total.toFixed(5)}, brightest ${(1 + moved).toFixed(3)}`);
  }

  // 3. A plano-convex lens: OPL = dn * (sag at the edge - r^2 / (2 Rc)) inside the aperture a.
  const a = 0.03; // plate widths (6 mm)
  const fMetres = 0.05;
  const Rc = fMetres * DN; // 6.85 mm
  const lens = field((x, y) => {
    const r2 = ((x - 0.5) ** 2 + (y - 0.5) ** 2) * PLATE * PLATE;
    const aM = a * PLATE;
    const sag = (aM * aM - Math.min(r2, aM * aM)) / (2 * Rc);
    return DN * sag / GAP;
  });
  const fDial = fMetres / DEFOCUS;
  {
    let best = -1, bestDz = 0, keptAtF = 0;
    const rows = [];
    for (let k = 0.5; k <= 1.5001; k += 0.05) {
      const r = await trace(lens, fDial * k);
      const c = centreOf(r, 0.5, 0.5, 1.5 / r.m);
      rows.push(`${k.toFixed(2)}:${c.toFixed(1)}`);
      // At its focus the lens lands whole triangles between texel centres: the light must still all arrive.
      if (Math.abs(k - 1) < 0.001) keptAtF = r.light.reduce((x, y) => x + y, 0) / (r.m * r.m);
      if (c > best) { best = c; bestDz = k; }
    }
    const far = await trace(lens, -fDial);
    const diverge = centreOf(far, 0.5, 0.5, 1.5 / far.m);
    check(`a plano-convex lens (Rc ${(Rc * 1000).toFixed(2)} mm, dn ${DN}) focuses at Rc/dn = ${(fMetres * 1000).toFixed(0)} mm within 10%`,
      Math.abs(bestDz - 1) <= 0.1 && best > 4 && diverge < 1 && Math.abs(keptAtF - 1) <= 0.01,
      `peak at ${(bestDz * fMetres * 1000).toFixed(1)} mm, centre ${best.toFixed(1)}x the lamp; at -f ${diverge.toFixed(3)}x; light kept at f ${keptAtF.toFixed(4)}; sweep ${rows.join(' ')}`);
  }

  /*
    4. Past focus the map folds. A parabolic lens past its focus only turns
    its light over (every ray crosses at one point), so the fold is drawn
    with a ridge whose curvature falls off outward, as a drop's edge does:
    OPL = A exp(-x^2 / 2 s^2), a long drop seen across. Each ray lands at
    x (1 - c exp(-x^2 / 2 s^2)), c = k A / s^2; at c = 2 the map folds back
    where its slope is 0, x = 0.62 s, and those rays land on two lines at
    +-0.40 s: lines of light (caustics, singular before the lamp's disc
    spreads them), with three sheets of the map lighting the band between
    and none past them. A ridge and not a round dome: a round one also
    crosses every ray from one circle on its axis (the axial caustic),
    whose point outshines the ring and says nothing of the fold. A fold is
    bright on its inner side (as 1/sqrt of the distance), so the lamp's
    disc (sigma about 0.05 s here) draws its peak a little inside 0.40 s.
  */
  {
    const s = 0.1;
    const dz = 0.5;
    const k = dz * DEFOCUS * GAP / (PLATE * PLATE);
    const A = 2 * s * s / k;
    const r = await trace(field((x) => A * Math.exp(-((x - 0.5) ** 2) / (2 * s * s))), dz);
    const around = (q) => {
      let sum = 0;
      for (let t = 0; t < 32; t++) sum += centreOf(r, 0.5 + q * s, 0.3 + 0.4 * t / 32, 0.75 / r.m) + centreOf(r, 0.5 - q * s, 0.3 + 0.4 * t / 32, 0.75 / r.m);
      return sum / 64;
    };
    let ring = 0, at = 0, dip = Infinity;
    for (let q = 0.1; q <= 0.7001; q += 0.02) { const v = around(q); if (v > ring) { ring = v; at = q; } }
    for (let q = 0.12; q <= 0.3001; q += 0.02) dip = Math.min(dip, around(q));
    const outside = around(0.6);
    check('past its focus a ridge folds its light into lines at 0.40 of its width, brighter than inside and out', ring > 1.3 * dip && ring > 1.3 * outside && Math.abs(at - 0.4) <= 0.04,
      `lines ${ring.toFixed(2)}x the lamp at ${at.toFixed(2)} s, dip inside ${dip.toFixed(2)}x, outside ${outside.toFixed(2)}x`);
  }

  // 5. Three domes, 1, 2 and 4 cells (of the trace's 256) wide: three peaks.
  {
    const cell = 1 / 256;
    const at = (i) => (i + 0.5) / 256; // on texel centres, so a dome's top is one texel, not four equal ones
    const domes = [[at(77), at(128), 1], [at(128), at(128), 2], [at(179), at(128), 4]];
    const r = await trace(field((x, y) => {
      let v = 0;
      for (const [cx, cy, w] of domes) v += 0.004 * w * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * (w * cell) ** 2));
      return v;
    }), 0.3);
    const m = r.m, L = r.light;
    const peaks = [];
    for (let j = 1; j < m - 1; j++) for (let i = 1; i < m - 1; i++) {
      const v = L[j * m + i];
      if (v < 1.02) continue;
      let top = true;
      for (let b = -1; b <= 1 && top; b++) for (let c = -1; c <= 1; c++) {
        if ((b || c) && L[(j + b) * m + i + c] >= v) { top = false; break; }
      }
      if (top) peaks.push({ x: (i + 0.5) / m, y: (j + 0.5) / m, v });
    }
    // One peak on each dome (within a texel and a half), and none anywhere else.
    const onEach = domes.every(([cx, cy]) => peaks.filter((p) => Math.hypot(p.x - cx, p.y - cy) * m <= 1.5).length === 1);
    check('three domes of 1, 2 and 4 cells light three peaks, one on each, none drawn twice', peaks.length === 3 && onEach,
      `${peaks.length} peaks: ${peaks.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}:${p.v.toFixed(2)}`).join(' ')}; one on each dome ${onEach}`);
  }

  /*
    7. A rippled layer, OPL = A sin(k x) (PLAN 47j), two periods of 64 texels
    in the plate's middle and flat round them (so no light is thrown off the
    plate's edge). Its map's slope is 1 - c sin(k x), c = z k^2 A, so its
    light is I = 1 / |1 - c sin(k x)| summed over the sheets landing on a
    point, and its rays first cross, piling into caustic lines, at c = 1,
    z = 1 / (k^2 A). Measured: (a) at c = 0.5 and 0.8 the light across the
    middle period follows that law column by column within 6% (solved here
    by Newton from the same map, then drawn through the lamp's disc and the
    splat's tent as the trace draws it: c = 0.8's peak, 4.5x the lamp from 3
    a texel away, is rounded to 3.9 by them, and its light spills a tenth
    onto the columns beside it). Not 1%: a ripple parallel to the grid is a
    mesh's worst case, its gathered triangles slivers lying along the
    texel columns, and where they are shared between drawn and splatted
    (gain 1 to 2, wgsl/caustic.ts) the drawn half samples them in step with
    the columns, up to 5.3% either side of the peak at c = 0.5 (a round
    drop's are not in step with anything: lines 3 to 5); (b) at c = 0.9 a period has one bright line,
    at c = 2 two (the fold pair born at c = 1, fourteen texels apart by
    then; at 1.5 they are five apart and the three sheets between them
    light a plateau); (c) the light is kept within 2% at all of them.
  */
  {
    const tex = 64 / 256;
    const kx = 2 * Math.PI / tex;
    const kUnit = DEFOCUS * GAP / (PLATE * PLATE);
    const zStar = 0.5;
    const A = 1 / (kx * kx * kUnit * zStar);
    const ripple = field((x) => (x > 0.25 && x < 0.75 ? A * Math.sin(kx * x) : 0));
    const columns = (r) => {
      const col = new Array(r.m).fill(0);
      for (let j = 0; j < r.m; j++) for (let i = 0; i < r.m; i++) col[i] += r.light[j * r.m + i] / r.m;
      return col;
    };
    const exact = (c, xp) => {
      let x = xp;
      for (let it = 0; it < 60; it++) x -= (x + (c / kx) * Math.cos(kx * x) - xp) / (1 - c * Math.sin(kx * x));
      return 1 / (1 - c * Math.sin(kx * x));
    };
    let worstLaw = 0, worstKept = 0, gaps = [], lawGaps = [];
    const lines = {};
    for (const c of [0.5, 0.8, 0.9, 2]) {
      const r = await trace(ripple, zStar * c);
      const col = columns(r);
      worstKept = Math.max(worstKept, Math.abs(col.reduce((a, b) => a + b, 0) / r.m - 1));
      const sub = 10;
      const sigma = Math.max(0.5, Math.abs(zStar * c * DEFOCUS) * 0.02 / (PLATE / r.m) / 2);
      const a0 = Math.round(0.3 * r.m), a1 = Math.round(0.7 * r.m);
      const kern = [];
      const reach = Math.ceil((3 * sigma + 1) * sub);
      let ks = 0;
      for (let d = -reach; d <= reach; d++) {
        // Gaussian of sigma convolved with a tent of half-width 1, numerically.
        let v = 0;
        for (let e = -sub; e <= sub; e++) v += (1 - Math.abs(e) / sub) * Math.exp(-0.5 * ((d - e) / sub / sigma) ** 2);
        kern.push(v); ks += v;
      }
      const drawn = (fine, i) => {
        const at = (i - a0) * sub + sub / 2;
        let want = 0;
        for (let d = -reach; d <= reach; d++) want += kern[d + reach] * fine[Math.min(fine.length - 1, Math.max(0, at + d))];
        return want / ks;
      };
      if (c <= 0.8) {
        /*
          The law as the wall is drawn, each part by what draws it. A
          triangle at gain g (its light, I = 1/|1 - c sin kx| here) goes
          (1 - s) drawn and s splatted, s = (g - CAUSTIC_SPLAT_FROM) /
          (FULL - FROM) clamped (wgsl/caustic.ts). The drawn part is read
          at the texel's centre; the splatted part lands as a tent a texel
          each side (worked through at a tenth of a texel). Their sum per
          texel then goes through the lamp's disc as the blur draws it: the
          same Gaussian (sigma as caustic.ts), the same reach (2.5 sigma),
          on texels. The first form of this target ran every texel through
          the tent, drawn or not, and was 5.3% off in the cloud and 6.4% on
          the owner's Mac at c = 0.5's peak, where most triangles are drawn.
        */
        const share = (g) => Math.min(1, Math.max(0, (g - SPLAT_FROM) / (SPLAT_FULL - SPLAT_FROM)));
        const tex = new Array(a1 - a0).fill(0);
        for (let j = a0; j < a1; j++) { const g = exact(c, (j + 0.5) / r.m); tex[j - a0] += g * (1 - share(g)); }
        for (let q = (a0 - 2) * sub; q < (a1 + 2) * sub; q++) {
          const x = (q + 0.5) / sub, g = exact(c, x / r.m), sp = g * share(g) / sub;
          if (!sp) continue;
          for (let j = Math.floor(x - 1); j <= Math.ceil(x + 1); j++) {
            const w = 1 - Math.abs(x - (j + 0.5));
            if (w > 0 && j >= a0 && j < a1) tex[j - a0] += w * sp;
          }
        }
        const reachT = Math.min(24, Math.ceil(2.5 * sigma));
        for (let i = Math.round(0.375 * r.m); i < Math.round(0.625 * r.m); i++) {
          let sum = 0, ws = 0;
          for (let d = -reachT; d <= reachT; d++) { const w = Math.exp(-0.5 * (d / sigma) ** 2); sum += w * tex[i + d - a0]; ws += w; }
          worstLaw = Math.max(worstLaw, Math.abs(col[i] / (sum / ws) - 1));
        }
      }
      const at = [];
      for (let i = Math.round(0.375 * r.m); i < Math.round(0.625 * r.m); i++) if (col[i] > 1.5 && col[i] > col[i - 1] && col[i] >= col[i + 1]) at.push(i);
      lines[c] = at.length;
      /*
        The fold pair at c 2: where the map's slope 1 - 2 sin(kx) is 0 the
        rays land on two lines FOLD_PAIR (14) texels apart a period. Each
        fold is bright on its inner side, so the lamp's disc (sigma 2.3
        texels at this throw) draws the pair's peaks closer: where they
        are drawn is read off the law itself, every sheet landed (rays cast
        at a twentieth of a fine bin and binned where they land), drawn
        through the same disc and tent as above, and the trace's pair must
        stand within a texel of it.
      */
      if (c === 2) {
        gaps = at.slice(1).map((v, i) => v - at[i]);
        const fine = new Array((a1 - a0) * sub).fill(0), S = 20;
        for (let q = (a0 - 32) * sub * S; q < (a1 + 32) * sub * S; q++) {
          const x = (q + 0.5) / (sub * S * r.m);
          const X = x + (x > 0.25 && x < 0.75 ? (c / kx) * Math.cos(kx * x) : 0);
          const b = Math.floor((X * r.m - a0) * sub);
          if (b >= 0 && b < fine.length) fine[b] += 1 / S;
        }
        const law = [];
        for (let i = 0; i < r.m; i++) law.push(i >= a0 && i < a1 ? drawn(fine, i) : 0);
        const lawAt = [];
        for (let i = Math.round(0.375 * r.m); i < Math.round(0.625 * r.m); i++) if (law[i] > 1.5 && law[i] > law[i - 1] && law[i] >= law[i + 1]) lawAt.push(i);
        lawGaps = lawAt.slice(1).map((v, i) => v - lawAt[i]);
      }
    }
    check('a rippled layer follows I = 1/|1 - c sin kx| within 6%, first folds between c 0.9 and 2 (the pair where the law draws it, within a texel), its light kept within 2%',
      worstLaw <= 0.06 && lines[0.9] === 1 && lines[2] === 2 && gaps.length === 1 && lawGaps.length === 1 && Math.abs(gaps[0] - lawGaps[0]) <= 1 && worstKept <= 0.02,
      `worst against the law ${(worstLaw * 100).toFixed(1)}%; bright lines a period at c 0.9: ${lines[0.9]}, at 2: ${lines[2]} (${gaps.join(', ')} texels apart, the law drawn ${lawGaps.join(', ')}, undrawn ${FOLD_PAIR.toFixed(1)}); light kept to ${(worstKept * 100).toFixed(2)}%`);
  }

  /*
    10. A ray bent past the head lens reaches no wall (PROJECTOR_NA). A
    pancake of oil, the path stepping 0.4 rest gaps over a meniscus a few
    texels wide (31s-1 lays 1.5 mm of oil, its edge as sharp as the oil's
    share), bends its edge's rays about 0.8 rad: past the lens's 0.25. The
    light the wall keeps must be what the head lens takes, the share of each
    ray's cone inside its aperture, worked out here vertex by vertex as the
    trace samples the path (a triangle the least of its corners') (within half a percent of the plate's light, and
    the light lost within a tenth of what the aperture takes, which is the
    rim's share of the plate, about 1.2%); and none of the rim's light may land further
    in than a ray the lens still takes can carry it (k times 0.27 rad's
    slope, plus the lamp's disc and the tent): without the aperture the
    rim's rays all cross on the pancake's axis.
  */
  {
    const R = 0.3, W = 0.002, STEP = 0.4, dz = 0.4;
    const path = field((x, y) => STEP * (0.5 - 0.5 * Math.tanh((Math.hypot(x - 0.5, y - 0.5) - R) / W)));
    const r = await trace(path, dz);
    const m = r.m, cell = 1 / m;
    const tex = (u, v) => {
      const x = Math.min(SIZE - 1, Math.max(0, u * SIZE - 0.5)), y = Math.min(SIZE - 1, Math.max(0, v * SIZE - 0.5));
      const i0 = Math.floor(x), j0 = Math.floor(y), i1 = Math.min(SIZE - 1, i0 + 1), j1 = Math.min(SIZE - 1, j0 + 1), fx = x - i0, fy = y - j0;
      const at = (i, j) => path[j * SIZE + i];
      return (at(i0, j0) * (1 - fx) + at(i1, j0) * fx) * (1 - fy) + (at(i0, j1) * (1 - fx) + at(i1, j1) * fx) * fy;
    };
    const passOf = (i, j) => {
      const u = i * cell, v = j * cell;
      const gx = (tex(u + 0.5 * cell, v) - tex(u - 0.5 * cell, v)) / cell, gy = (tex(u, v + 0.5 * cell) - tex(u, v - 0.5 * cell)) / cell;
      const bend = Math.hypot(gx, gy) * GAP / PLATE;
      return Math.min(1, Math.max(0, (NA + LAMP - bend) / (2 * LAMP)));
    };
    const pv = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) pv.push(passOf(i, j));
    let want = 0;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const a = pv[j * (m + 1) + i], b = pv[j * (m + 1) + i + 1], c = pv[(j + 1) * (m + 1) + i], d = pv[(j + 1) * (m + 1) + i + 1];
      want += (Math.min(a, b, c) + Math.min(b, d, c)) / 2;
    }
    want /= m * m;
    const got = r.light.reduce((x, y) => x + y, 0) / (m * m);
    const k = dz * DEFOCUS * GAP / (PLATE * PLATE);
    const sigma = Math.max(0.5, dz * DEFOCUS * LAMP / (PLATE / m) / 2);
    const inner = R - (k * (NA + LAMP) * PLATE / GAP + (3 * sigma + 2) / m);
    let stray = 0, strayAt = null;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      if (Math.hypot((i + 0.5) / m - 0.5, (j + 0.5) / m - 0.5) < inner && r.light[j * m + i] > stray) { stray = r.light[j * m + i]; strayAt = [i, j, Math.hypot((i + 0.5) / m - 0.5, (j + 0.5) / m - 0.5).toFixed(3)]; }
    }
    check('a ray bent past the head lens (0.25 rad) reaches no wall: a pancake of oil keeps the light its lens takes (within 0.5% of the plate, and its loss within a tenth), and none of its rim lands past where a ray the lens takes can (within 2%)',
      Math.abs(got - want) <= 0.005 && Math.abs((1 - got) / (1 - want) - 1) <= 0.1 && 1 - want > 0.005 && stray <= 1.02,
      `kept ${got.toFixed(4)} against ${want.toFixed(4)} the aperture passes (lost ${((1 - got) * 100).toFixed(2)}% against ${((1 - want) * 100).toFixed(2)}%); inside ${inner.toFixed(3)} of the plate the brightest ${stray.toFixed(3)} (texel ${strayAt})`);
  }

  /*
    8. The back plate: two paths traced at once, the lens as layer 1 and a
    flat path as layer 0, land each in its own half of the buffer the display
    reads (wallLight0 at 4, wallLight1 at 4 + m^2): layer 1 the lens's light
    as line 3 traced it alone, layer 0 even.
  */
  {
    const alone = await trace(lens, fDial);
    const r = await trace(field(() => 0.08), fDial, lens);
    const front = Math.max(...r.light.map((v) => Math.abs(v - 1)));
    let worst = 0;
    for (let i = 0; i < alone.light.length; i++) worst = Math.max(worst, Math.abs((r.light1?.[i] ?? 0) - alone.light[i]));
    const peak = Math.max(...alone.light);
    check('the back plate traces in its own half: the lens as layer 1 lights as it does alone (within 1% of its peak), layer 0 flat beside it even (within 1%)',
      r.light1 && worst <= 0.01 * peak && front <= 0.01 && peak > 4,
      `layer 1 off its trace alone by ${worst.toFixed(4)} of a peak ${peak.toFixed(1)}; layer 0 worst ${(front * 100).toFixed(3)}%`);
  }

  /*
    9. The derive pass writes the path in the units the trace reads: an oil
    layer's height h (31s-1) seeded as a cap of h0 over a base, on clear
    water with no oil in the view, gives .w at the cap's top over the
    plate's corner of dn h0 / DISH_GAP_METRES (dn 0.137), within 5%. Lines
    1 to 8 hand the trace .w in exactly those units, so this is what makes
    "focuses at Rc/dn" true of a drop of oil the solver holds.
  */
  {
    const H0 = 0.0004, BASE = 0.0001, N = 128;
    const got = await page.evaluate(async ({ H0, BASE, N }) => {
      await lab.create(N);
      lab.surfaceLevelling(false);
      const h = new Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const r2 = ((i + 0.5) / N - 0.5) ** 2 + ((j + 0.5) / N - 0.5) ** 2;
        h[j * N + i] = BASE + H0 * Math.max(0, 1 - r2 / (0.2 * 0.2));
      }
      lab.setSurfaceHeight(h);
      await lab.render(128, { projectorFocus: 0.5 }, { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0, readPath: true });
      const p = lab.path();
      if (!p) return null;
      const at = (u, v) => p.w[Math.min(p.n - 1, Math.floor(v * p.n)) * p.n + Math.min(p.n - 1, Math.floor(u * p.n))];
      // A half holds a value v exactly when v times 2^(10 - its exponent) is whole (2^24 below the normals).
      const isHalf = (v) => {
        if (v === 0) return true;
        const e = Math.max(-14, Math.floor(Math.log2(Math.abs(v))));
        return Number.isInteger(v * 2 ** (10 - e));
      };
      let cap = 0, halves = 0;
      for (let j = 0; j < p.n; j++) for (let i = 0; i < p.n; i++) {
        if (((i + 0.5) / p.n - 0.5) ** 2 + ((j + 0.5) / p.n - 0.5) ** 2 > 0.15 * 0.15) continue;
        cap++; if (isHalf(p.w[j * p.n + i])) halves++;
      }
      return { n: p.n, top: at(0.5, 0.5), corner: at(0.05, 0.05), cap, halves };
    }, { H0, BASE, N });
    const want = DN * H0 / GAP;
    const dw = got ? got.top - got.corner : NaN;
    /*
      And the path the trace is handed is not a half (PLAN 31s-2g). The
      light is the path's second difference, and a half's eleven bits put a
      few percent of texel-scale grain into it where rays gather (line 7
      read 4.7% against its law with the path handed as truncated halves,
      2.4% in f32; a CPU copy of the trace, 7.2% rounded as a GPU writes a
      half). So the derive pass writes the path a second time into an
      r32float target of its own, and the plate traces that: over the cap,
      where the path climbs smoothly, a value a half can hold exactly is
      a few chances in ten thousand. Read back as main read it (the derived
      layer's rgba16float .w) every texel is a half and the line fails.
    */
    const share = got && got.cap ? got.halves / got.cap : 1;
    check(`the derive pass writes an oil layer's height as path dn h / gap (a ${H0 * 1000} mm cap: ${want.toFixed(4)} rest gaps, within 5%), at full precision (under a quarter of the cap's texels a value a half holds; read as a half, all are)`,
      got && Math.abs(dw / want - 1) <= 0.05 && got.cap > 100 && share < 0.25,
      got ? `top over corner ${dw.toFixed(4)} (${got.top.toFixed(4)} against ${got.corner.toFixed(4)}) on a ${got.n}-texel path; ${got.halves} of ${got.cap} cap texels halves` : 'no path read');
  }

  /*
    6. The display reads the trace: the lab plate with oil drops drawn at
    Focus 0.8 with the light traced, and again with the trace taken out
    (the display then falls back to the first-order shadowgraph), must
    differ by over 8 levels on a part of the plate: a header the display
    did not accept (wgsl/caustic.ts, tracedLight), or binding 27 left
    blank, draws the fallback both times and fails. At Focus 0.5 nothing
    is traced. With --first-order the "traced" frame is drawn with the
    trace out too, and the line fails.
  */
  {
    const got = await page.evaluate(async (firstOrder) => {
      await lab.create(128);
      const s = lab.solver();
      // Dye under the drops: a clear plate draws black, and two black frames are the same however the light was found.
      lab.dye(0.5, 0.5, 0.35, [0.3, 0.6, 1.0], 0.6);
      s.addMix(0.4, 0.45, 0.06, { oil: 1 });
      s.addMix(0.62, 0.55, 0.04, { oil: 1 });
      lab.flush(); await lab.step(10);
      const cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
      const traced = await lab.render(128, { projectorFocus: 0.8 }, { ...cam, noTrace: firstOrder });
      const off = lab.traced();
      const fallback = await lab.render(128, { projectorFocus: 0.8 }, { ...cam, noTrace: true });
      const offOff = lab.traced();
      await lab.render(128, { projectorFocus: 0.5 }, cam);
      const mid = lab.traced();
      const a = traced.wall ?? traced, b = fallback.wall ?? fallback;
      let moved = 0, n = 0, mean = 0;
      for (let i = 0; i < a.length; i += 4) { n++; mean += a[i + 1]; if (Math.abs(a[i + 1] - b[i + 1]) > 8) moved++; }
      return { off, offOff, mid, moved: moved / n, mean: mean / n };
    }, firstOrder);
    check('the display draws the traced light at Focus 0.8 (over 1% of the plate 8+ levels off the first-order fallback), and traces none at its middle',
      got.off && !got.offOff && !got.mid && got.moved > 0.01 && got.mean > 40,
      `0.8 traced ${got.off} (${(got.moved * 100).toFixed(2)}% of the plate off the fallback, the plate's green ${got.mean.toFixed(0)}), with the trace out ${got.offOff}, 0.5 traced ${got.mid}`);
  }
  /*
    11. The head's own rack traces the light too (PLAN 52-8, 51b-2). With the
    look in focus (Focus 0.5, line 6 traces nothing there) the lamp head's
    focus knob racked Up (projFocusA 0.3: the lens imaging a plane 0.04 m
    downstream, lib/projectorFocus.ts) must trace, and the plate must differ
    from the first-order fallback at that plane on over 1% of it by 8+
    levels, as line 6 asks of the look's Focus. Racked Down (-0.3) the plane
    lies upstream, where a converging drop spreads its light rather than
    gathering it: it too must trace and stand over 1% off its own fallback.
    Down is held to its own fallback, not to Up: the fallback's shadowgraph
    takes the signed plane as well, so Up and Down drawn with the trace out
    already sit 10.5% apart, and "Down differs from Up" would pass with no
    Down trace at all (the check's skeptic, 52-8). Before 52-8 the rack moved only the focus blur and both sides
    drew the in-focus plate: nothing traced and the line fails.
  */
  {
    const got = await page.evaluate(async () => {
      await lab.create(128);
      const s = lab.solver();
      lab.dye(0.5, 0.5, 0.35, [0.3, 0.6, 1.0], 0.6);
      s.addMix(0.4, 0.45, 0.06, { oil: 1 });
      s.addMix(0.62, 0.55, 0.04, { oil: 1 });
      lab.flush(); await lab.step(10);
      const cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
      const up = await lab.render(128, { projectorFocus: 0.5, projFocusA: 0.3 }, cam);
      const upTraced = lab.traced();
      const upFirst = await lab.render(128, { projectorFocus: 0.5, projFocusA: 0.3 }, { ...cam, noTrace: true });
      const down = await lab.render(128, { projectorFocus: 0.5, projFocusA: -0.3 }, cam);
      const downTraced = lab.traced();
      const downFirst = await lab.render(128, { projectorFocus: 0.5, projFocusA: -0.3 }, { ...cam, noTrace: true });
      const share = (x, y) => {
        const a = x.wall ?? x, b = y.wall ?? y;
        let moved = 0, n = 0;
        for (let i = 0; i < a.length; i += 4) { n++; if (Math.abs(a[i + 1] - b[i + 1]) > 8) moved++; }
        return moved / n;
      };
      return { upTraced, downTraced, offFirst: share(up, upFirst), downOff: share(down, downFirst), sides: share(up, down) };
    });
    check('the lamp head racked Up at Focus 0.5 traces the light at the plane its lens images (over 1% of the plate 8+ levels off the first-order fallback), and racked Down traces too (over 1% off its own fallback)',
      got.upTraced && got.downTraced && got.offFirst > 0.01 && got.downOff > 0.01,
      `Up traced ${got.upTraced} (${(got.offFirst * 100).toFixed(2)}% off the fallback), Down traced ${got.downTraced} (${(got.downOff * 100).toFixed(2)}% off its fallback, ${(got.sides * 100).toFixed(2)}% off Up)`);
  }
  /*
    12. The back plate's clear oil casts its own light (PLAN 52-8c). Until
    52-8c layer 1's wall light was read only inside its dye's branch (a
    fragment in focus with dye cover over 0.03) and multiplied into the dye:
    a clear drop on the back plate, which has no dye, threw no caustic at
    all, though the trace had always drawn its half of the buffer (line 8).
    Measured on that code: this line's back share 0.00% against Focus 0.5
    and 0.00% against the fallback. So the scene is one clear drop on a lit
    ground (lampGround, so the clear plate is not black), off centre, drawn
    as the front plate and again as the back plate a quarter turn round
    (the lab's backPlate; layerCount 2, without which the lab has no second
    plate to bind). The front's own caustic is found from the single plate
    (Focus 0.8 against 0.5) and grown by 4 px; what is asked is of the wall
    outside it: over 2% of the plate must move 8+ levels between Focus 0.8
    and 0.5, the same 2% must stand off the first-order fallback (a back
    plate drawn by the fallback alone moves 5.8% against Focus 0.5 and would
    pass the first bar by itself), and the light that moved must be centred
    where the plates put the drop: the front's caustic within 0.05 of the
    plate of (0.2, 0.5), the back's within 0.05 of that turned a quarter,
    (0.5, 0.8). Both places are written down, not taken from the frame
    (the reviewer's note: a target read off the measured front follows the
    front wherever a fault puts it), so it is the back plate's drop and not
    the front's light spilling past its mask. The mask itself has a
    ceiling: the front's caustic covers 6.9% of the plate here, and a
    mask over 10% of it would be hiding the wall the line reads. The lamp
    ground is near white (a green of 249), so the 8 levels are almost all
    the caustic's dark side, the light the drop took away; its bright fold
    has 6 levels of room. With --first-order the "traced" frame is the
    fallback and the second bar reads 0.
  */
  {
    const got = await page.evaluate(async (firstOrder) => {
      await lab.create(128);
      lab.solver().addMix(0.3, 0.5, 0.07, { oil: 1 });
      lab.flush(); await lab.step(10);
      const N = 128;
      const cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
      const back = { ...cam, backPlate: true, backRotation: Math.PI / 2 };
      const px = async (set, c) => { const r = await lab.render(N, set, c); return new Uint8ClampedArray(r.wall ?? r); };
      const two = { lampGround: 1, layerCount: 2 };
      const one8 = await px({ lampGround: 1, projectorFocus: 0.8 }, cam);
      const one5 = await px({ lampGround: 1, projectorFocus: 0.5 }, cam);
      const two8 = await px({ ...two, projectorFocus: 0.8 }, { ...back, noTrace: firstOrder });
      const traced = lab.traced();
      const two8f = await px({ ...two, projectorFocus: 0.8 }, { ...back, noTrace: true });
      const two5 = await px({ ...two, projectorFocus: 0.5 }, back);
      const off = (a, b, i, lv) => Math.abs(a[4 * i + 1] - b[4 * i + 1]) > lv;
      // The front drop's own caustic, and the wall within 4 px of it.
      const front = new Uint8Array(N * N), near = new Uint8Array(N * N);
      let fx = 0, fy = 0, fn = 0;
      for (let i = 0; i < N * N; i++) if (off(one8, one5, i, 2)) { front[i] = 1; fx += i % N; fy += (i / N) | 0; fn++; }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (!front[y * N + x]) continue;
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < N && yy < N) near[yy * N + xx] = 1;
        }
      }
      let moved = 0, offFirst = 0, cx = 0, cy = 0, mean = 0;
      for (let i = 0; i < N * N; i++) {
        mean += two5[4 * i + 1];
        if (near[i]) continue;
        if (off(two8, two5, i, 8)) { moved++; cx += i % N; cy += (i / N) | 0; }
        if (off(two8, two8f, i, 8)) offFirst++;
      }
      return {
        traced, front: fn / (N * N), moved: moved / (N * N), offFirst: offFirst / (N * N), mean: mean / (N * N),
        frontAt: fn ? [fx / fn / N, fy / fn / N] : null, backAt: moved ? [cx / moved / N, cy / moved / N] : null,
      };
    }, firstOrder);
    // A quarter turn about the plate's centre carries the front's offset (dx, dy) to (dy, -dx): (0.2, 0.5) to (0.5, 0.8).
    const FRONT_AT = [0.2, 0.5], want = [0.5, 0.8];
    const far = (p, q) => (p ? Math.hypot(p[0] - q[0], p[1] - q[1]) : Infinity);
    const frontAway = far(got.frontAt, FRONT_AT), away = far(got.backAt, want);
    const at = (p) => (p ? `(${p[0].toFixed(3)}, ${p[1].toFixed(3)})` : 'nowhere');
    check('the back plate\'s clear drop casts its own light at Focus 0.8 (over 2% of the plate outside the front drop\'s caustic moves 8+ levels, and stands 8+ levels off the first-order fallback, centred on the drop turned a quarter)',
      got.traced && got.front > 0.01 && got.front < 0.10 && frontAway < 0.05 && got.moved > 0.02 && got.offFirst > 0.02 && away < 0.05 && got.mean > 40,
      `traced ${got.traced}, the front's caustic ${(got.front * 100).toFixed(2)}% at ${at(got.frontAt)} (${frontAway.toFixed(3)} from its place); outside it ${(got.moved * 100).toFixed(2)}% moves, ${(got.offFirst * 100).toFixed(2)}% off the fallback, centred ${at(got.backAt)} for ${at(want)} (${away.toFixed(3)} away), the ground's green ${got.mean.toFixed(0)}`);
  }
  /*
    13. Under the dark-field ring the back plate casts no caustics of its own
    (PLAN 52-8c's edge, 47b-11). The ring draws the back plate as a deeper
    layer of the one beam: only its bent light passes the stop, and the focus
    pass spreads that light over the lamp's bar by the plate's depth and the
    head's rack (backBoxPx). That box is the back plate's whole defocus there,
    and `npm run backfoam` holds the picture to it. 52-8c's wall light on
    top of it was built and measured first, with the trace at the rack plus
    the depth (52-8d as written): Foam Light's back foam left that law (0.029
    became 0.316) and four of backfoam's lines went red, so under the ring
    layer1.ts keeps the lines it had and wall1 stays 1. This line holds that
    edge from both sides, with line 12's clear drop on the back plate and the
    head racked Down 75 mm (projFocusA -0.5) so the back plate's plane is
    well off the liquid in both scenes:
      a. Under the ring: outside the front drop's own caustic (found from the
         single plate at the same rack, traced 2+ levels against its
         fallback, grown 6 px) the frame is the same traced or not: under
         0.2% of the plate 2+ levels apart. A clear drop has no dye, so the
         old gate (the dye's cover) passes nothing; with 52-8c's wall light
         let in under the ring, 3.45% of the plate stood off the fallback
         here. The front's caustic itself must cover between 1% and 10% and
         sit within 0.05 of (0.2, 0.5), so the trace did run and the mask is
         the drop's, not the plate's.
      b. Under the bulb, the same plates and the same rack: over 1% of the
         plate outside the same mask stands 2+ levels off its fallback. "The
         same picture traced or not" is also what a back plate that was not
         drawn at all would give, so this is the other side: the scene does
         carry a back plate's caustic wherever the ring is not what lights it.
    Only the dark field differs between a and b.
  */
  {
    const got = await page.evaluate(async (firstOrder) => {
      await lab.create(128);
      lab.solver().addMix(0.3, 0.5, 0.07, { oil: 1 });
      lab.flush(); await lab.step(10);
      const N = 128;
      const cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
      const back = { ...cam, backPlate: true, backRotation: Math.PI / 2 };
      const px = async (set, c) => { const r = await lab.render(N, set, c); return new Uint8ClampedArray(r.wall ?? r); };
      const share = (a, b, lv, mask) => { let m = 0; for (let i = 0; i < N * N; i++) if (!(mask && mask[i]) && Math.abs(a[4 * i + 1] - b[4 * i + 1]) > lv) m++; return m / (N * N); };
      const ring = { lampGround: 1, darkField: 1, layerCount: 2, projFocusA: -0.5 };
      const bulb = { lampGround: 1, layerCount: 2, projFocusA: -0.5 };
      const ringT = await px(ring, { ...back, noTrace: firstOrder });
      const ringTraced = lab.traced();
      const ringF = await px(ring, { ...back, noTrace: true });
      const f1 = await px({ ...ring, layerCount: 1 }, cam);
      const f1F = await px({ ...ring, layerCount: 1 }, { ...cam, noTrace: true });
      const bulbT = await px(bulb, { ...back, noTrace: firstOrder });
      const bulbTraced = lab.traced();
      const bulbF = await px(bulb, { ...back, noTrace: true });
      const b1 = await px({ ...bulb, layerCount: 1 }, cam);
      const b1F = await px({ ...bulb, layerCount: 1 }, { ...cam, noTrace: true });
      // The front drop's own caustic at the rack, and the wall within 6 px of it, under each light.
      const maskOf = (t, f) => {
        const near = new Uint8Array(N * N);
        let fx = 0, fy = 0, fn = 0;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const i = y * N + x;
          if (Math.abs(t[4 * i + 1] - f[4 * i + 1]) <= 1) continue;
          fx += x; fy += y; fn++;
          for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < N && yy < N) near[yy * N + xx] = 1;
          }
        }
        return { near, share: fn / (N * N), at: fn ? [fx / fn / N, fy / fn / N] : null, masked: near.reduce((a, b) => a + b, 0) / (N * N) };
      };
      const rm = maskOf(f1, f1F), bm = maskOf(b1, b1F);
      let cx = 0, cy = 0, n = 0;
      for (let i = 0; i < N * N; i++) {
        if (bm.near[i] || Math.abs(bulbT[4 * i + 1] - bulbF[4 * i + 1]) <= 2) continue;
        cx += i % N; cy += (i / N) | 0; n++;
      }
      return {
        ringTraced, bulbTraced,
        front: rm.share, frontAt: rm.at, masked: rm.masked, ringAll: share(ringT, ringF, 2), ringOff: share(ringT, ringF, 2, rm.near),
        bulbFront: bm.share, bulbFrontAt: bm.at, bulbMasked: bm.masked, bulbOff: share(bulbT, bulbF, 2, bm.near),
        backAt: n ? [cx / n / N, cy / n / N] : null,
      };
    }, firstOrder);
    const FRONT_AT = [0.2, 0.5], want = [0.5, 0.8], BULB_BAR = 0.01;
    const far = (p, q) => (p ? Math.hypot(p[0] - q[0], p[1] - q[1]) : Infinity);
    const frontAway = far(got.frontAt, FRONT_AT), bulbFrontAway = far(got.bulbFrontAt, FRONT_AT), away = far(got.backAt, want);
    const at = (p) => (p ? `(${p[0].toFixed(3)}, ${p[1].toFixed(3)})` : 'nowhere');
    check('under the dark-field ring the back plate casts no caustics of its own (racked Down 75 mm, outside the front drop\'s caustic under 0.2% of the plate 2+ levels off the fallback, the front\'s own between 1% and 10% of the plate where the drop is; under the bulb the same plates and rack leave over 1% there, centred on the drop turned a quarter)',
      got.ringTraced && got.front > 0.01 && got.front < 0.10 && frontAway < 0.05 && got.ringAll > 0.01 && got.ringOff < 0.002
        && got.bulbTraced && got.bulbFront > 0.01 && got.bulbFront < 0.10 && bulbFrontAway < 0.05 && got.bulbOff > BULB_BAR && away < 0.05,
      `ring traced ${got.ringTraced}: the front's caustic ${(got.front * 100).toFixed(2)}% of the plate (${(got.ringAll * 100).toFixed(2)}% 2+ levels off the fallback) at ${at(got.frontAt)}, ${frontAway.toFixed(3)} from its place, masked ${(got.masked * 100).toFixed(1)}%; outside it ${(got.ringOff * 100).toFixed(2)}%. Bulb traced ${got.bulbTraced}: the front's ${(got.bulbFront * 100).toFixed(2)}% at ${at(got.bulbFrontAt)}, masked ${(got.bulbMasked * 100).toFixed(1)}%; outside it ${(got.bulbOff * 100).toFixed(2)}%, centred ${at(got.backAt)} for ${at(want)}, ${away.toFixed(3)} away`);
  }
  /*
    14. Light = Physical traces through the real surfaces (PLAN 52-4d). Lines 1
    to 13 hand the trace a path, or draw the Classic plate: under Physical
    (`lightModel: 1`) there is no path to hand it. The kernel reads the
    layer's surface (src/gpu/surface.ts: slope, liquid, index, oil) and bends
    each ray by Snell at the oil's underside and at the top, and its light
    lands not in a buffer of its own but in the tail of the surface buffer,
    past the header cell and both layers' cells, at word 4 + 8 n^2. None of
    that was checked: a tail one cell off, or an interface refracting with
    the wrong index, drew a plausible plate.

    The known answer is two lenses, one at each interface the kernel
    refracts at. A spherical dome of radius Rc pressed up into the top glass
    is a plano-convex lens of water against air, f = Rc / (nW - 1); the same
    dome laid as oil under a level top is the oil-in-water lens of line 3,
    f = Rc / 0.137 (1.47 less 1.333). The top lens's throw is set by the
    look's Focus and the oil's by the head's rack (the two ways the app has
    of setting it, and the header's dz times 0.183 m must come back as the
    metres asked, which holds this file's copy of lib/projectorFocus.ts's
    rack curve to the real one).

    What is read is not where the middle peaks. That was tried first and
    reads long: over a sweep the middle four texels peaked at 1.08 f (the top
    lens) and 1.16 f (the oil), because near f the whole cone is narrower
    than the four texels (a plateau a fifth of f wide) and the mesh triangles
    that straddle the dome's rim smear a curtain of light across the
    footprint that grows with the throw. Away from focus neither matters: the
    middle of a thin lens's cone is lit 1 / (1 - z/f)^2, exactly, with no
    free number, so three throws read f three times: half f upstream (the
    lens spreads its light, 0.444), 0.3 f (2.04) and half f (4). Each is
    turned back into a focal length, f = z / (1 - 1/sqrt(I)), and must stand
    within 6% of the lens's own. Measured 0.970 to 0.987 f (top) and 0.963 to
    1.004 f (oil); a top that refracted with the oil's step would read 2.4 f
    and an oil that refracted with water's 0.41 f. At f itself the middle
    must stand over 8 lamps, twice what the law has at half f (15.4 and 21.2
    measured): the three throws away from focus say the cone narrows as a
    lens's does, and this one says it does come to a point.

    Three faults were put in by hand to see the lines catch them, and taken
    out again. The oil's index lowered from 1.47 to 1.40 in the kernel: the
    oil lens read 2.05, 1.95 and 1.91 f with 3.9 lamps at f, and its line
    failed alone. The top refracting into 1.1 and not into air: the top lens
    read 1.53, 1.48 and 1.55 f with 6.8 lamps, and the oil's line failed with
    it (1.11, 1.04, 1.09 f), since the oil's light leaves through the same
    top. The tail written one cell late: both lenses' middles read 0.000.

    Where the lenses stand. Both were first laid at the plate's middle, and a
    round dome there reads the same through a tail that is transposed,
    mirrored or turned half round, in the writing or the reading. So the oil's
    dome stands 25 mm left of the middle and 12.5 mm below it, the four texels
    read are the ones round that spot, and the same four with x and y swapped
    (level oil) must read one lamp's worth. It read the same three focal
    lengths there as at the middle, to the last digit printed.

    And the fallback: with the trace taken out (`noTrace`) and with nothing to
    trace (Focus 0.5, no rack) the tail's header must be cleared (dz 0, m 0),
    so a later draw cannot read a stale trace, and Classic keeps no surface
    buffer at all. The frame at rest follows a traced one whose header is
    read full (dz and m both set): following the taken-out frame, as it first
    did, it would read empty whether or not it cleared anything. With the
    clear itself removed by hand (gpu/plate.ts's clearBuffer) the line fails,
    the taken-out frame still carrying the last trace's dz and m.

    Last, what the display makes of it. Every read above is of the buffer,
    and the display finds the tail by its own arithmetic (wgsl/caustic.ts's
    tracedLight): a tail written rightly and read wrongly, or not read, would
    pass them all. So line 6's plate is drawn under Physical at Focus 0.8,
    traced and with the trace taken out, and over 1% of it must stand 8+
    levels apart (7.9% measured). This says the display reads a trace and
    draws by it; that it draws each caustic in its right place is what the
    Metal film is for (docs/plan/needs). Only the front layer's half of the
    tail is exercised here: a second layer's own depth and texels (the words
    after the front's) have no line yet (PLAN 52-4d-3).

    The control (`--first-order`) takes the trace out of every render, so the
    tail is empty and all four lines fail.
  */
  {
    const got = await page.evaluate(async (firstOrder) => {
      const DISH = 0.2, N = 256, DEFOCUS = 0.183;
      const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
      const float = (w) => { u32[0] = w; return f32[0]; };
      const plain = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0, keepPlate: true };
      // One Physical render, and what its tail holds: the header's words, whether the
      // buffer is long enough to hold the m*m texels it promises, their mean, and the
      // mean of the four at the middle (where both lenses stand).
      const tail = async (settings, cam = {}, at = [0.5, 0.5]) => {
        await lab.render(64, { lightModel: 1, ...settings }, { ...plain, ...cam });
        const traced = lab.traced();
        const w = await lab.plateSurface();
        const n = w[1], hdr = 4 + 8 * n * n;
        const dz = float(w[hdr]), m = Math.round(float(w[hdr + 1]));
        const whole = m > 0 && w.length >= hdr + 4 + m * m;
        // The four texels round the lens's axis, which `at` gives as a share of the plate.
        const mx = Math.round(at[0] * m), my = Math.round(at[1] * m);
        let total = 0, centre = 0;
        if (whole) for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
          const v = float(w[hdr + 4 + y * m + x]);
          total += v;
          if ((x === mx || x === mx - 1) && (y === my || y === my - 1)) centre += v / 4;
        }
        return { traced, tag: float(w[0]), n, dz, m, whole, mean: whole ? total / (m * m) : 0, centre };
      };
      // A spherical dome of radius R over a base circle, in metres of height, its axis at
      // `at` (a share of the plate each way).
      const dome = (R, base, at = [0.5, 0.5]) => {
        const foot = Math.sqrt(R * R - base * base);
        return (x, y) => { const q = (x - DISH * at[0]) ** 2 + (y - DISH * at[1]) ** 2; return q < base * base ? Math.sqrt(R * R - q) - foot : 0; };
      };
      const throws = [-0.5, 0.3, 0.5, 1];
      const out = {};
      // The top glass domed 1.3 mm over a 20 mm circle (Rc 40 mm), water under it.
      {
        await lab.create(N);
        const solver = lab.solver(), device = solver.device, dx = DISH / N;
        const gapUnit = lab.DISH_GAP_METRES / lab.DISH_REST_GAP;
        const R = 0.04, lift = dome(R, 0.01), f = R / 0.333;
        lab.surfaceLevelling(false);
        const view = device.createTexture({ size: [N, N], format: 'rgba32uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
        const w = new Uint32Array(N * N * 4);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          w[(y * N + x) * 4 + 3] = Math.round(65535 * ((lab.DISH_GAP_METRES + lift((x + 0.5) * dx, (y + 0.5) * dx)) / gapUnit) / 0.06);
        }
        device.queue.writeTexture({ texture: view }, w, { bytesPerRow: N * 16 }, [N, N]);
        solver.viewTex = view;
        const focusFor = (metres) => 0.5 + (metres / DEFOCUS) / 1.5;
        out.top = { f, rows: [] };
        for (const k of throws) out.top.rows.push({ k, ...(await tail({ projectorFocus: focusFor(k * f) }, { noTrace: firstOrder })) });
        out.out = await tail({ projectorFocus: focusFor(0.5 * f) }, { noTrace: true });
        // Traced again between the two, so the render at rest has a full header to
        // clear: without it `rest` would follow `out`, which had cleared it already,
        // and would read empty whether or not it clears anything itself.
        out.again = await tail({ projectorFocus: focusFor(0.5 * f) }, { noTrace: firstOrder });
        out.rest = await tail({ projectorFocus: 0.5 });
        await lab.render(64, { lightModel: 0, projectorFocus: focusFor(0.5 * f) }, plain);
        out.classic = { traced: lab.traced(), surface: (await lab.plateSurface()) !== null };
      }
      // The same kind of dome as oil (1.5 mm over a 20 mm circle, Rc 33 mm) under a level
      // top, and off the plate's middle: 25 mm left of it and 12.5 mm below, on a corner
      // of the traced map's texels. A centred round dome reads the same through a tail
      // that is transposed, mirrored or turned half round; this one does not, since the
      // four texels read are the ones round where the dome was put.
      {
        await lab.create(N);
        const dx = DISH / N;
        const AT = [0.375, 0.5625];
        const R = 0.033, lift = dome(R, 0.01, AT), f = R / 0.137;
        lab.surfaceLevelling(false);
        const h = new Array(N * N);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = lift((x + 0.5) * dx, (y + 0.5) * dx);
        lab.setSurfaceHeight(h);
        // lib/projectorFocus.ts's focusDz, turned round: the knob that images a plane
        // `metres` off the plate (0.075 m at half the knob, 0.32 m at all of it).
        const knobFor = (metres) => { const a = Math.abs(metres); return Math.sign(metres) * (a <= 0.075 ? a / 0.15 : 0.5 + (a - 0.075) / 0.49); };
        out.oil = { f, rows: [] };
        for (const k of throws) out.oil.rows.push({ k, ...(await tail({ projectorFocus: 0.5, projFocusA: knobFor(k * f) }, { noTrace: firstOrder }, AT)) });
        // The same throw read where the dome is not (its place with x and y swapped):
        // level oil, so one lamp's worth.
        out.oil.beside = (await tail({ projectorFocus: 0.5, projFocusA: knobFor(0.5 * f) }, { noTrace: firstOrder }, [AT[1], AT[0]])).centre;
      }
      // What the display makes of the tail. Every read above is of the buffer; the
      // display finds the tail by its own arithmetic (wgsl/caustic.ts's tracedLight),
      // so a tail the trace writes rightly and the display reads wrongly, or not at
      // all, would pass them all. Line 6's plate (dye under two drops of oil) drawn
      // under Physical at Focus 0.8, traced and with the trace taken out.
      {
        await lab.create(128);
        const s = lab.solver();
        lab.dye(0.5, 0.5, 0.35, [0.3, 0.6, 1.0], 0.6);
        s.addMix(0.4, 0.45, 0.06, { oil: 1 });
        s.addMix(0.62, 0.55, 0.04, { oil: 1 });
        lab.flush(); await lab.step(10);
        const cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
        const traced = await lab.render(128, { lightModel: 1, projectorFocus: 0.8 }, { ...cam, noTrace: firstOrder });
        const on = lab.traced();
        const fallback = await lab.render(128, { lightModel: 1, projectorFocus: 0.8 }, { ...cam, noTrace: true });
        const a = traced.wall ?? traced, b = fallback.wall ?? fallback;
        let moved = 0, n = 0, mean = 0;
        for (let i = 0; i < a.length; i += 4) { n++; mean += a[i + 1]; if (Math.abs(a[i + 1] - b[i + 1]) > 8) moved++; }
        out.drawn = { on, moved: moved / n, mean: mean / n };
      }
      return out;
    }, firstOrder);
    const TAG = 3.0e38;
    const read = (lens) => {
      const { f, rows } = got[lens];
      let shape = true, kept = true, worst = 0;
      const said = [];
      for (const r of rows) {
        const asked = r.k * f / DEFOCUS;
        shape = shape && r.traced && Math.abs(r.tag / TAG - 1) < 1e-6 && r.n === 256 && r.m === 128 && r.whole && Math.abs(r.dz - asked) <= 1e-4 * Math.abs(asked);
        kept = kept && Math.abs(r.mean - 1) <= 0.02;
        if (r.k === 1) { said.push(`at f ${r.centre.toFixed(1)} lamps`); continue; }
        const fRead = r.centre > 0 && r.centre !== 1 ? (r.k * f) / (1 - 1 / Math.sqrt(r.centre)) / f : 0;
        worst = Math.max(worst, Math.abs(fRead - 1));
        said.push(`at ${r.k} f ${r.centre.toFixed(3)} (the law ${(1 / (1 - r.k) ** 2).toFixed(3)}, f read ${fRead.toFixed(3)} f)`);
      }
      const atF = rows.find((r) => r.k === 1);
      const means = rows.map((r) => r.mean.toFixed(4)).join(', ');
      return { shape, kept, ok: shape && kept && worst <= 0.06 && atF.centre > 8, detail: `f ${(f * 1000).toFixed(1)} mm, ${said.join(', ')}; shape ${shape ? 'right' : 'WRONG'} (n ${rows[0].n}, m ${rows[0].m}, dz ${rows[0].dz.toFixed(5)}), light kept ${means}` };
    };
    const top = read('top'), oil = read('oil');
    const beside = got.oil.beside;
    check('Physical: a dome in the top glass focuses as a water lens, f = Rc / (nW - 1) (the lens law at three throws, each read back within 6% of f; 8+ lamps at f; the tail whole, its light kept within 2%)', top.ok, top.detail);
    check('Physical: a dome of oil under a level top, put off the plate\'s middle, focuses where it stands as an oil-in-water lens, f = Rc / 0.137 (the same, its throw set by the head\'s rack; one lamp\'s worth, within 5%, where it does not stand)',
      oil.ok && Math.abs(beside - 1) <= 0.05, `${oil.detail}; at 0.5 f with x and y swapped ${beside.toFixed(3)}`);
    const empty = (t) => !t.traced && t.dz === 0 && t.m === 0;
    const full = (t) => t.traced && t.dz !== 0 && t.m === 128;
    check('Physical: with the trace taken out, and at Focus 0.5 with no rack after a traced frame, the tail\'s header is cleared, and Classic keeps no surface buffer',
      empty(got.out) && full(got.again) && empty(got.rest) && !got.classic.surface && got.classic.traced,
      `taken out: traced ${got.out.traced}, dz ${got.out.dz}, m ${got.out.m}; traced again: dz ${got.again.dz.toFixed(5)}, m ${got.again.m}; then at rest: traced ${got.rest.traced}, dz ${got.rest.dz}, m ${got.rest.m}; Classic: surface buffer ${got.classic.surface}, its own trace ${got.classic.traced}`);
    const d = got.drawn;
    check('Physical: the display draws the traced light at Focus 0.8 (over 1% of the plate 8+ levels off the same plate with the trace taken out)',
      d.on && d.moved > 0.01 && d.mean > 20,
      `traced ${d.on}, ${(d.moved * 100).toFixed(2)}% of the plate off the fallback, the plate's green ${d.mean.toFixed(0)}`);
  }
} finally {
  await close();
}

const pass = checks.filter((c) => c.ok).length;
console.log(`\ncaustics: ${pass}/${checks.length} checks passed${firstOrder ? ' (first-order control)' : ''}`);
process.exit(pass === checks.length ? 0 : 1);
