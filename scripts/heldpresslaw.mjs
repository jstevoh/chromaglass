/*
  The drain of a held press's film on the Thin Gap, as a law (PLAN 38w-19d).
  A module beside scripts/heldpress.mjs, which holds its lines: that file is
  at the size where new code goes beside it.

  What was reported. heldpress holds a press for 360 steps and asks whether
  the far plate has come to rest. On the old plate it has. On the Thin Gap
  at Comet River's 0.6 dome it has not: the far plate was still moving at
  1.46e-4 at the hold's end, falling, with 118 cells of the film still
  closing, so the 0.6 dome line was left off the Thin Gap and 38w-19d asked
  the question a line needs answered first: is that drain a squeeze film
  draining as one does, at the time the physics gives, or something the
  solver made up that only looks like it?

  What the physics gives. A palm pressed on a thin liquid film between two
  glasses closes it by Stefan's law (1874; it is Reynolds' lubrication
  equation solved for two flat plates coming together): the liquid has to
  leave sideways through the gap it is closing, the flow a gap carries goes
  as its height cubed, so dh/dt = −a·(h/h0)³ and a film takes ever longer
  over each further thinning. gap.ts integrates exactly that every step
  (1/h² grows by 2a/h0³), with a the press laid on the cell and h0 the
  cell's own rest gap, and then lets the glass spring back toward rest by a
  fraction that carries the same cube (a glass bending back has to draw the
  liquid in through the same film), 1 − (1 − k)^((h/h0/STEFAN_FILM)³).
  As one equation a step, with c = −ln(1 − k)/STEFAN_FILM³:

      dh/dn = (h/h0)³ · (−a + c·(h0 − h))

  So each cell is its own film with its own answer. Where the press on it
  is more than the spring can ever return (a > c·h0) the cell reaches the
  floor in a time this module also has in closed form; where it is less
  (the bowl's rim, about one cell in four under this press) the spring
  balances the press at h = h0 − a/c and the cell never lands at all, it
  only creeps toward that gap. That creeping rim is the whole of the "still
  draining at 360": nothing is wrong with it.

  What was measured (the lab, software WebGPU, 2026-12-25; a 1440-step hold
  read every 60). The press heldpress lays is squishDisc's bowl,
  3·amount·(1 − d²/r²)², on the 192 texels of the lab's splat grid, and the
  solver's 256 cells read it bilinearly, which is worth 2.7% at the middle
  cell (1.0090e-2 against the bowl's 1.0369e-2). With that lay and each
  cell's own rest gap on the dome, the equation above reads the lab's film
  at every read: 156 cells closing faster than 0.005 a second at step 20
  (summed −40.81 a second against the lab's −40.85), 120 at 240 (−1.6706
  against −1.6735), 91 at 360 (−0.8152 against −0.8164), 8 at 720, none
  from 780; the same counts to the cell, the sums within 0.2%. The middle
  cell lands at step 177 where the closed form says 176.7. Without the
  spring (Stefan alone) the same cells would close at −2.434 at 240 and
  −1.371 at 360, 45% and 68% over, and the middle would land at 167.7, so
  the 2% this is held to tells the two apart with room. The law's last step
  with any cell closing faster than 0.005 a second is 752; the lab has 8
  such cells at 720 and none at 780. That is the drain time 38w-19d asked
  for, and a hold of 900 steps is past it.

  And the far plate, which is what heldpress is about. A film that closes
  pushes its liquid out, and on a plate that conserves it the flow far from
  the press is that outflow and nothing else, so the far plate's speed over
  the film's whole closing rate is one number for the plate, whatever the
  rate. It is: 1.713e-4 at step 20 (when the film closes at −40.9 a second),
  1.686e-4 at 360 (−0.860) and 1.689e-4 at 900 (−0.161), and within 1% of
  1.69e-4 at every read to 1440. The dome fault this check was written for
  (38w-19: a push with a curl the projection cannot remove, piling up for as
  long as the hand stays) would show as a far plate that keeps moving while
  the film's closing falls away, that ratio climbing; so the ratio holding
  is the Thin Gap's 0.6 dome line, and it needs no bar on a speed the drain
  itself sets.

  Why the law is integrated here (Runge-Kutta, one solver step at a time)
  and not copied from the shader's two lines: a port of gap.ts would agree
  with gap.ts whatever it did. The continuous equation is the claim; the
  shader's exact-Stefan step and its spring are one way to step it, and the
  0.2% between them is the size of that difference.

  The two constants are read from where the solver reads them, so a change
  to either moves the law with it and the lab has to follow.
*/
import { readFileSync } from 'node:fs';

const constant = (file, re) => {
  const m = readFileSync(new URL(file, import.meta.url), 'utf8').match(re);
  if (!m) throw new Error(`heldpresslaw: ${file} no longer declares ${re}`);
  return Number(m[1]);
};
export const STEFAN_FILM = constant('../src/lib/sheet.ts', /export const STEFAN_FILM = ([\d.]+);/);
export const GAP_FLOOR = constant('../src/lib/turntable.ts', /export const DISH_GAP_RANGE = \[([\d.]+),/);
// A cell counts as closing while its gap falls faster than this, per second
// of the plate's time: heldpress's own bar for its film reads (38w-19e).
export const CLOSING = -0.005;

/*
  The press one solver cell is given a step: squishDisc's bowl on the lab's
  L texels (src/lib/squish.ts: a clamped plate's deflection, 3·amount·q²
  with q = 1 − d²/r², nothing at or past the radius), read at the cell's
  centre the way the solver's sampler reads it, bilinearly.
*/
export const layOf = ({ L, n, at, radius, amount }) => {
  const bowl = (x, y) => {
    const i = x - at[0], j = y - at[1], d2 = i * i + j * j;
    if (d2 >= radius * radius) return 0;
    const q = 1 - d2 / (radius * radius);
    return 3 * amount * q * q;
  };
  return (ci, cj) => {
    const X = (ci + 0.5) * L / n - 0.5, Y = (cj + 0.5) * L / n - 0.5;
    const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0;
    return bowl(x0, y0) * (1 - fx) * (1 - fy) + bowl(x0 + 1, y0) * fx * (1 - fy) + bowl(x0, y0 + 1) * (1 - fx) * fy + bowl(x0 + 1, y0 + 1) * fx * fy;
  };
};

/*
  Steps for one cell to reach the floor, in closed form. With s = 1/h the
  equation above is d(s²)/dn = A + B/s, A = 2(a − c·h0)/h0³, B = 2c/h0³,
  whose integral is G(s) = s²/A − 2Bs/A² + (2B²/A³)·ln(As + B). Never, where
  the spring can hold the press off (A ≤ 0).
*/
export const stepsToFloor = (rest, a, spring) => {
  const c = -Math.log(1 - spring) / STEFAN_FILM ** 3, h3 = rest ** 3, A = 2 * (a - c * rest) / h3, B = 2 * c / h3;
  if (A <= 0) return Infinity;
  const G = (s) => s * s / A - 2 * B * s / (A * A) + 2 * B * B / (A ** 3) * Math.log(A * s + B);
  return G(1 / GAP_FLOOR) - G(1 / rest);
};

/*
  The film under the press, cell by cell, through `steps` steps: at each
  step in `reads`, how many cells are closing faster than CLOSING, their
  summed rate, the summed rate of every cell (what the far plate carries)
  and how many are on the floor. `last` is the last step with a cell still
  closing that fast. `spring: 0` is Stefan alone, the control.
  cells: [i, j, rest] for each solver cell the press can reach.
*/
export const drainLaw = ({ cells, press, spring, dt, steps, reads }) => {
  const lay = layOf(press), c = spring > 0 ? -Math.log(1 - spring) / STEFAN_FILM ** 3 : 0;
  const film = cells.map(([i, j, rest]) => ({ rest, a: lay(i, j), h: rest }));
  const slope = (h, x) => h <= GAP_FLOOR ? 0 : (h / x.rest) ** 3 * (-x.a + c * (x.rest - h));
  const at = {};
  let last = 0;
  for (let s = 1; s <= steps; s++) {
    let closing = 0, sum = 0, all = 0, floor = 0;
    for (const x of film) {
      const k1 = slope(x.h, x), k2 = slope(x.h + k1 / 2, x), k3 = slope(x.h + k2 / 2, x), k4 = slope(x.h + k3, x);
      const h = Math.max(GAP_FLOOR, x.h + (k1 + 2 * k2 + 2 * k3 + k4) / 6), rate = (h - x.h) / dt;
      x.h = h; all += rate;
      if (rate < CLOSING) { closing++; sum += rate; }
      if (h <= GAP_FLOOR) floor++;
    }
    if (closing) last = s;
    if (reads.includes(s)) at[s] = { cells: closing, sum, all, floor };
  }
  const laid = film.filter((x) => x.a > 0);
  return { at, last, laid: laid.length, never: laid.filter((x) => stepsToFloor(x.rest, x.a, Math.max(spring, 1e-12)) === Infinity).length,
    middle: laid.length ? laid.reduce((m, x) => x.a > m.a ? x : m) : null };
};

/*
  What the far plate's speed comes to for each unit of the film's whole
  closing rate on this plate (far speed over the sum of dh/dt across the
  press's cells), as the lab read it on 2026-12-25: 1.713e-4 at 20 held
  steps, 1.686e-4 at 360, 1.689e-4 at 900 and within 1% of this out to 1440.
  It is a reading and not a derivation: the number is the shape of the
  outflow on this plate with the press where heldpress puts it (how much of
  what the film pushes out reaches the far cells, and how fast), which has no
  closed form here. It is held because the line it sits in otherwise asks
  only that the ratio stays the same through the hold, and a far plate five
  times too fast at every read keeps a ratio the same (the skeptic's pass).
*/
export const FAR_PER_CLOSING = 1.69e-4;

/*
  heldpress's lines for the Thin Gap's 0.6 dome, from one run of its own
  `run()` held on to `drain` steps (r.law is what that run read for this:
  the rest gap of the cells under the press before it came down, the film's
  whole closing rate at 20 steps, at the watch's end and at the hold's end,
  and the far plate's speed at the same three).

  Each line was put to a skeptic's pass with made readings before it went in
  (2026-12-25), and what that found is why the lines ask as much as they do.
  The law starts from the rest gaps the lab hands it, so a dome that had
  quietly gone flat gave a law for a flat plate and a lab that agreed with
  it: the rest gaps are held to the dome's own paraboloid first. A film whose
  rates were not numbers counted as "no cell closing": the hold's end is held
  to the law's whole rate and to its count of cells on the floor, not only to
  an empty count. And the control passed with no press at all (nothing closing
  is a long way from Stefan's too), so it asks for the film as well.
*/
/*
  The dome a plate is asked for (plateRest in src/lib/sheet.ts), r the distance
  from the middle over the half width. Written out here and not imported, so
  that a plate is held to the shape and not to itself.
*/
export const domeRest = (i, j, n, curve) => { const x = (i + 0.5) / n - 0.5, y = (j + 0.5) / n - 0.5; return 0.03 * (1 - 2 * curve * (Math.min(1, 4 * (x * x + y * y)) - 0.5)); };

export const thinDomeLines = ({ r, check, press, curve, spring, dt, settle, watch, drain }) => {
  const e = (x) => x.toExponential(2), end = settle + watch;
  if (!r.law || !r.film0 || !r.plate1 || !r.law.late || !(r.law.rest.length > 0)) { check('on the Thin Gap\'s 0.6 dome, the held press\'s film was read', false, 'the lab gave no squeeze film to read'); return; }
  const input = { cells: r.law.rest, press: { ...press, n: r.law.n }, dt, steps: drain, reads: [20, settle, end, drain] };
  const law = drainLaw({ ...input, spring }), bare = drainLaw({ ...input, spring: 0 });
  const off = (lab, want) => Math.abs(lab - want) / Math.abs(want);
  const pc = (x) => `${(100 * x).toFixed(1)}%`;
  const lab0 = r.film0, lab1 = r.plate1, late = r.law.late;
  const mid = law.middle;
  const dome = ([i, j]) => domeRest(i, j, r.law.n, curve);
  const bent = Math.max(...r.law.rest.map((c) => off(c[2], dome(c)))), flat = Math.min(...r.law.rest.map((c) => off(0.03, dome(c))));
  check(`on the Thin Gap, the plate under the press is the ${curve} dome before the press comes down: every cell's rest gap within 1% of the dome's own, where a flat plate would be ${pc(flat)} off or more`,
    r.law.rest.every((c) => Number.isFinite(c[2])) && bent < 0.01 && flat > 0.05,
    `${r.law.rest.length} cells, the furthest ${(100 * bent).toFixed(3)}% off the dome; the middle cell rests at ${mid ? mid.rest.toFixed(5) : 'nothing'}`);
  if (!mid) { check('on the Thin Gap\'s 0.6 dome, the press lays on the film', false, 'no cell under the press has any press on it'); return; }
  console.log(`  the law for that film: ${law.laid} cells under the press, ${law.never} of them held off the floor by the spring for good; the middle cell (rest ${mid.rest.toFixed(5)}, press ${mid.a.toExponential(3)} a step) lands at step ${stepsToFloor(mid.rest, mid.a, spring).toFixed(1)}, ${stepsToFloor(mid.rest, mid.a, 1e-12).toFixed(1)} with no spring; its last cell stops closing faster than ${-CLOSING} a second at step ${law.last}`);
  console.log(`  the lab against it: at ${settle} ${lab0.cells} cells closing at ${lab0.sum.toFixed(4)} a second (law ${law.at[settle].cells} at ${law.at[settle].sum.toFixed(4)}), at ${end} ${lab1.cells} at ${lab1.sum.toFixed(4)} (law ${law.at[end].cells} at ${law.at[end].sum.toFixed(4)}), at ${drain} ${late.cells} at ${late.sum.toFixed(4)} with ${late.floor} on the floor (law ${law.at[drain].cells}, ${law.at[drain].floor} on the floor)`);
  // Two cells of leave on the counts: a cell whose rate sits at the 0.005 line, or whose gap sits at the floor's edge, falls
  // either side of it on the last digit of a float, and the lab's counts were the law's to the cell at every read so far.
  const near = (a, b) => Math.abs(a - b) <= 2;
  check(`on the Thin Gap's 0.6 dome, the held press's film drains as Stefan's law with the glass's spring gives it: the summed closing rate of its closing cells at ${settle} and at ${end} held steps is within 2% of the law's, so is the count of them (within two cells), and so is the whole film's rate at 20 and at ${end}`,
    lab0.cells > 0 && lab1.cells > 0 && off(lab0.sum, law.at[settle].sum) < 0.02 && off(lab1.sum, law.at[end].sum) < 0.02
      && near(lab0.cells, law.at[settle].cells) && near(lab1.cells, law.at[end].cells)
      && off(r.law.all20, law.at[20].all) < 0.02 && off(r.law.all1, law.at[end].all) < 0.02,
    `${lab0.cells} cells at ${lab0.sum.toFixed(4)} a second against the law's ${law.at[settle].cells} at ${law.at[settle].sum.toFixed(4)} (${pc(off(lab0.sum, law.at[settle].sum))} off), then ${lab1.cells} at ${lab1.sum.toFixed(4)} against ${law.at[end].cells} at ${law.at[end].sum.toFixed(4)} (${pc(off(lab1.sum, law.at[end].sum))} off); the whole film at ${r.law.all20.toFixed(4)} a second at 20 against ${law.at[20].all.toFixed(4)} and ${r.law.all1.toFixed(4)} at ${end} against ${law.at[end].all.toFixed(4)}`);
  check('control: that read tells the law from Stefan\'s without the spring, which is more than 10% off the lab at both reads and more than 10% off the law itself',
    lab0.cells > 0 && lab1.cells > 0 && off(lab0.sum, bare.at[settle].sum) > 0.1 && off(lab1.sum, bare.at[end].sum) > 0.1
      && off(law.at[settle].sum, bare.at[settle].sum) > 0.1 && off(law.at[end].sum, bare.at[end].sum) > 0.1,
    `no spring gives ${bare.at[settle].sum.toFixed(4)} and ${bare.at[end].sum.toFixed(4)} a second (${pc(off(lab0.sum, bare.at[settle].sum))} and ${pc(off(lab1.sum, bare.at[end].sum))} off the lab)`);
  check(`on the Thin Gap's 0.6 dome, a hold of ${drain} steps outlasts that drain: the law's last cell stops closing by then with a second of sixty steps to spare, and the lab has none still closing, where it had some at ${end}; what is left is the creep the law gives (the whole film's rate within 2% of it, the cells on the floor within two of its count)`,
    law.last + 60 <= drain && late.cells === 0 && lab1.cells > 0 && Number.isFinite(late.sum) && Number.isFinite(late.all) && late.all < 0
      && off(late.all, law.at[drain].all) < 0.02 && near(late.floor, law.at[drain].floor),
    `the law's last closing step is ${law.last}; the lab has ${late.cells} cells closing faster than ${-CLOSING} a second at ${drain}, ${lab1.cells} at ${end}; the whole film closes at ${late.all.toFixed(4)} a second at ${drain} against the law's ${law.at[drain].all.toFixed(4)} (${pc(off(late.all, law.at[drain].all))} off), ${late.floor} cells on the floor against ${law.at[drain].floor}`);
  const ratios = [[20, r.closing.speed, r.law.all20], [end, r.law.speed1, r.law.all1], [drain, late.speed, late.all]].map(([s, speed, all]) => [s, speed, all, all < 0 ? speed / -all : NaN]);
  const lo = Math.min(...ratios.map((x) => x[3])), hi = Math.max(...ratios.map((x) => x[3]));
  check(`on the Thin Gap's 0.6 dome, what moves on the far plate under a held press is its film draining and nothing else: the far speed over the film's whole closing rate is the same at 20, ${end} and ${drain} held steps (within 5%) and is the ${FAR_PER_CLOSING.toExponential(2)} this plate was read at (within 10%), and by ${drain} the far speed is under the 3e-4 the other plates are held to`,
    ratios.every((x) => Number.isFinite(x[3]) && x[3] > 0) && hi / lo < 1.05 && ratios.every((x) => off(x[3], FAR_PER_CLOSING) < 0.1)
      && late.speed < 3e-4 && r.closing.speed > 20 * late.speed,
    `${ratios.map(([s, speed, all, q]) => `step ${s}: far ${e(speed)} over ${all.toFixed(4)} a second is ${q.toExponential(3)}`).join('; ')} (highest over lowest ${(hi / lo).toFixed(3)})`);
};

/*
  Where a press on the old plate (Thin Gap off) comes to rest (PLAN 38w-19e).
  The hands lay it as a hard disc on their own L texels, and the solver's
  cells are finer, so a cell on the disc's edge is only partly under the
  palm. Glass covers the share c of it and stands on the floor; the rest of
  the cell keeps its own resting gap h0. The cell's gap is the mean over its
  area, so the lowest it can go is

      h = c·GAP_FLOOR + (1 − c)·h0

  and there it stops. `palmShare` works c out from the disc that was asked
  for and the two grids. It reads nothing from the solver, but it is the same
  straight-line blend the solver carries a press across by, so it says how the
  disc lands on the cells and not the true overlap of a circle with a square:
  a solver that carries the disc some other way fails, and one whose blend is
  a poor picture of a circle does not. What holds the blend itself is the
  volume line in scripts/pressrim.mjs, which counts texels and blends nothing.
  pressrim asks this law of every cell after a short hold; heldpress's rim
  line asks it at the end of its long one.
*/
export const palmShare = (i, j, n, { L, at, radius }) => {
  const X = (i + 0.5) * L / n - 0.5, Y = (j + 0.5) * L / n - 0.5;
  const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0;
  let c = 0;
  for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
    if (Math.hypot(x0 + a - at[0], y0 + b - at[1]) < radius) c += (a ? fx : 1 - fx) * (b ? fy : 1 - fy);
  }
  return c;
};
export const palmRest = (c, h0) => c * GAP_FLOOR + (1 - c) * h0;

/*
  How far a held press's cells stand from that rest: `rest` and `held` are
  heldpress's own lists of the cells about the palm, [i, j, gap], from the
  same glass with no hand on it and from the end of the hold. Returns the
  worst miss as a share of the law and how many cells were asked, whole and
  part-covered apart, so a list with no edge in it cannot pass.
*/
export const palmStands = (rest, held, n, press) => {
  let off = 0, whole = 0, part = 0;
  if (!rest || !held || rest.length !== held.length) return { off: Infinity, whole, part };
  held.forEach(([i, j, h], k) => {
    const c = palmShare(i, j, n, press);
    if (c <= 0) return;
    if (c < 1) part++; else whole++;
    off = Math.max(off, Math.abs(h / palmRest(c, rest[k][2]) - 1));
  });
  return { off, whole, part };
};
