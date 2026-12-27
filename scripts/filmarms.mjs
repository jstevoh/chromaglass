#!/usr/bin/env node
/**
 * The clear film held as a spiral galaxy, and the music's two strikes on it (PLAN 59-60).
 *
 *   npm run filmarms      (the lab: any adapter that computes, so a cloud session too)
 *
 * What was asked: the owner "really hate[s]" the Galaxy look, and of the film's lace under dark
 * field, the direction liked best, said it did not read as a galaxy and answered the music in
 * nothing beyond the kick. The film is fed as two arms (wgsl/filmArms.ts); this reads the film back
 * and asks what a person would:
 *
 *   1. a strike is one strike: a cord's level going up fires once, its tail does not fire again, and
 *      a run of kicks that never dies quite away fires on each (fluid/filmArmsState.ts, in node)
 *      And the flash of the whole spiral is held to three a second at the most (1c)
 *   2. it is a two-armed spiral, on the first frame and after eight seconds of a stirred plate. The
 *      measure is the share of the film between the core and the rim that winds with a spiral of two
 *      arms (its angular wave of two, along the arms' own curve). Three controls: the same film
 *      read along the spiral wound the other way, a film with no arms, and this film with Film Arms
 *      taken to 0, which must lose them to its own physics, or the feed is doing nothing
 *   3. a pulse is on the beat: 0.07 s after a strike the film is changed in every ring from the core
 *      to the rim, and the picture under dark field is brightest then, by a quarter at the least. (The
 *      front alone was 1.01 times the light at 0.07 s and 1.52 at 0.67, between beats.) What is left
 *      runs outward: the ring that gains most is further out at each reading, at the front's own
 *      speed. Two plates with no strike are the same film
 *   4. Film Stars lays a new sky and leaves the arms: after a strike the film between the arms is a
 *      different picture and the arms are nearly the same one; with no strike both are
 *   5. Film Arms at 0 is the film as it was, value for value, with the other two up; at 0.7 it is not
 *
 * On the 128 plate the film's grid is 128 too, a quarter of the app's: what is asked is where the
 * film is, not how fine its lace is.
 */
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const f2 = (v) => v.toFixed(2);

const out = 'node_modules/.cache/filmarms-state.mjs';
await build({ entryPoints: ['src/gpu/fluid/filmArmsState.ts'], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning' });
const { strike, armsAtRest, stepArms } = await import(new URL(`../${out}`, import.meta.url));

{
  const fires = (levels) => { const s = { peak: 0, low: 0 }; return levels.map((v, k) => (strike(s, v) ? k : -1)).filter((k) => k >= 0); };
  const tail = Array.from({ length: 60 }, (_, k) => Math.exp(-k / 12));
  const one = fires([0, 0, ...tail]);
  // Four kicks, each beginning while the last is still a third up.
  const run = fires([0, ...Array.from({ length: 4 }, () => tail.slice(0, 13)).flat()]);
  const hum = fires(Array.from({ length: 200 }, (_, k) => 0.5 + 0.1 * Math.sin(k / 5)));
  check('1. a level going up is one strike, four quick kicks are four, and a held level is one',
    one.join() === '2' && run.length === 4 && hum.length === 1, `one kick ${one.length}, four ${run.length}, held ${hum.length}`);
  const s = armsAtRest();
  stepArms(s, 1 / 60, 1, 0);
  for (let k = 0; k < 30; k++) stepArms(s, 1 / 60, 0, 0);
  stepArms(s, 1 / 60, 1, 1);
  check('1b. a second pulse leaves the first still on its way out, and a star strike changes the seed once',
    s.near === 0 && Math.abs(s.far - 0.5 * 31 / 60) < 1e-6 && s.seed === 1, `fronts at ${f2(s.near)} and ${f2(s.far)}, seed ${s.seed}`);
}

{
  // Kicks at `rate` a second for four seconds: how many flash the whole spiral, in the busiest second.
  const flashes = (rate) => {
    const s = armsAtRest(), at = [];
    let next = 0, was = s.flashed;
    for (let k = 0; k < 240; k++) {
      const hit = k / 60 >= next - 1e-9;
      if (hit) next += 1 / rate;
      stepArms(s, 1 / 60, hit ? 0.6 : 0, 0);
      if (s.flashed !== was) { at.push(k / 60); was = s.flashed; }
    }
    return { all: at.length, most: Math.max(...at.map((t) => at.filter((u) => u >= t && u < t + 1).length)) };
  };
  const slow = flashes(2.5), fast = [3, 4, 5, 6, 8, 10].map(flashes);
  check('1c. the whole spiral never flashes more than three times in a second, however fast the kicks, and 150 beats a minute all flash',
    slow.all === 10 && fast.every((f) => f.most <= 3), `150 a minute: ${slow.all} of 10; at 3 to 10 kicks a second, at most ${fast.map((f) => f.most).join(', ')} in one second`);
}

const N = 128;
/** Along a spiral of two arms, wound the arms' way (`hand` 1) or the other: the angle at a cell, and nothing outside the ring they are read in. */
const along = (i, j, n, hand) => {
  const x = (i + 0.5) / n - 0.5, y = (j + 0.5) / n - 0.5, r = Math.hypot(x, y);
  return r < 0.15 || r > 0.36 ? null : 2 * (Math.atan2(y, x) + hand * 2.7 * Math.log(r / 0.06));
};
/** The film's share that winds with it, and where round the dish its arms are. */
const winding = ({ n, h }, hand = 1) => {
  let re = 0, im = 0, all = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = along(i, j, n, hand), v = h[i + j * n];
    if (a === null) continue;
    re += v * Math.cos(a); im += v * Math.sin(a); all += v;
  }
  return { share: 2 * Math.hypot(re, im) / all, at: Math.atan2(im, re) };
};
const wound = (f, hand = 1) => winding(f, hand).share;
/** Mean change between two films in each ring, 0.03 of the plate wide. */
const RING = 0.03;
const rings = (a, b) => {
  const sum = new Array(14).fill(0), count = new Array(14).fill(0), n = a.n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = Math.floor(Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5) / RING);
    if (k < 14) { sum[k] += Math.abs(a.h[i + j * n] - b.h[i + j * n]); count[k]++; }
  }
  return sum.map((v, k) => v / count[k]);
};
/** How alike two films are (correlation) over the cells `take` picks. */
const alike = (a, b, take) => {
  let c = 0, ma = 0, mb = 0, ab = 0, aa = 0, bb = 0;
  for (let k = 0; k < a.h.length; k++) if (take[k]) { c++; ma += a.h[k]; mb += b.h[k]; }
  ma /= c; mb /= c;
  for (let k = 0; k < a.h.length; k++) if (take[k]) { const p = a.h[k] - ma, q = b.h[k] - mb; ab += p * q; aa += p * p; bb += q * q; }
  return ab / Math.sqrt(aa * bb);
};

const { page, close } = await openLab();
try {
  // The look's own film: presetsSpiral.ts, on the dish every look has.
  const LOOK = { thinGap: 1, clearFilm: 0.55, clearFilmArms: 0.7, clearFilmPulse: 0, clearFilmStars: 0 };
  const fresh = () => page.evaluate((n) => lab.create(n), N);
  const step = (n, over) => page.evaluate(([k, o]) => lab.step(k, o), [n, over]);
  const film = () => page.evaluate(() => lab.film());
  const stir = () => page.evaluate(() => { lab.vel(0.4, 0.45, 0.3, [20, -12, 0, 0]); lab.vel(0.65, 0.6, 0.25, [-16, 16, 0, 0]); lab.flush(); });
  const played = async (seconds, over) => { for (let s = 0; s < seconds; s++) { await stir(); await step(60, over); } };

  await fresh();
  // The kernels are built off the frame: asked for once, then the plate is made again with them there.
  await step(2, LOOK);
  await page.evaluate(() => new Promise((r) => setTimeout(r, 1500)));
  await fresh();
  await step(1, LOOK);
  const first = await film();
  await played(8, LOOK);
  const later = await film();
  const w0 = wound(first), w8 = wound(later), other = Math.max(wound(first, -1), wound(later, -1));
  check('2. the film is a two-armed spiral on its first frame and after eight seconds of a stirred plate',
    w0 > 0.5 && w8 > 0.5 && other < 0.5 * Math.min(w0, w8), `wound ${f2(w0)}, then ${f2(w8)}; read the other way at most ${f2(other)} (control)`);

  /*
    3: two plates stepped alike are the same film (5 holds that), so what differs between a struck one
    and a quiet one is the strike. The strike is laid over both arms at once and dies away; where it
    grows again is the front, so the ring that gained most since the last reading is where the front is.
  */
  const light = () => page.evaluate(async () => {
    const px = await lab.render(256, { lampGround: 1, darkField: 1, rheinberg: 0.25, clearFilm: 0.55, transmission: 0.5 });
    let s = 0;
    for (let k = 0; k < px.length; k += 4) s += 0.21 * px[k] + 0.72 * px[k + 1] + 0.07 * px[k + 2];
    return s / (px.length / 4);
  });
  const lit = [];
  const watch = async (pulse) => {
    await fresh();
    await page.evaluate(() => { lab.dye(0.5, 0.5, 0.45, [0.3, 0.5, 0.4], 0.25); lab.flush(); });
    await step(60, LOOK);
    lit.length = 0;
    lit.push(await light());
    const films = [];
    for (const n of [4, 8, 8, 8, 8]) {
      await step(1, { ...LOOK, clearFilmPulse: films.length ? 0 : pulse });
      await step(n - 1, LOOK);
      films.push(await film());
      lit.push(await light());
    }
    return films;
  };
  const quiet = await watch(0), again = await watch(0), struck = await watch(1);
  const gap = struck.map((f, k) => rings(f, quiet[k])), none = Math.max(...again.map((f, k) => Math.max(...rings(f, quiet[k]))));
  const least = Math.min(...gap[0].slice(1, 11)), bright = lit.slice(1).map((v) => v / lit[0]);
  check('3. a pulse is on the beat: every ring of both arms changes at once, and the picture is brightest then',
    least > 0.03 && bright[0] > 1.25 && bright[0] === Math.max(...bright) && none === 0,
    `0.07 s after it the film differs by at least ${f2(least)} in every ring; light ${bright.map(f2).join(', ')} times what it was, at 0.07 to 0.6 s; two quiet plates differ by ${none}`);
  const at = gap.slice(1).map((r, k) => {
    const grew = r.slice(0, 12).map((v, q) => v / gap[k][q]);
    return (grew.indexOf(Math.max(...grew)) + 0.5) * RING;
  });
  const pace = (at[3] - at[0]) / 0.4;
  check('3b. and what is left of it runs outward along them at its own speed', at.every((r, k) => k === 0 || r > at[k - 1]) && pace > 0.3 && pace < 0.7,
    `gained most at ${at.map(f2).join(', ')} of the plate, ${f2(pace)} a second`);

  // 4: read across a fifth of a second.
  await step(60, LOOK);
  const sky = async (stars) => {
    const a = await film();
    await step(12, { ...LOOK, clearFilmStars: stars });
    const b = await film();
    // Which cells are arms by where the arms are, not by how thick the film is: a star is as thick as an arm.
    const n = a.n, round = winding(a).at;
    const side = Array.from(a.h, (_, k) => { const v = along(k % n, Math.floor(k / n), n, 1); return v === null ? 0 : Math.cos(v - round); });
    return { sky: alike(a, b, side.map((v) => v < -0.5)), arms: alike(a, b, side.map((v) => v > 0.7)) };
  };
  const calm = await sky(0), clap = await sky(1);
  check('4. a star strike lays a new sky and leaves the arms',
    clap.sky < 0.5 && clap.arms > 0.8 && calm.sky > 0.8 && calm.arms > 0.8,
    `alike across the strike: sky ${f2(clap.sky)}, arms ${f2(clap.arms)}; with none, sky ${f2(calm.sky)}, arms ${f2(calm.arms)}`);

  // 2b, last: it takes the arms away.
  await played(8, { ...LOOK, clearFilmArms: 0 });
  const unfed = wound(await film());
  check('2b. the feed is what holds it: the same film with Film Arms taken to 0 loses the spiral in eight seconds',
    unfed < 0.6 * w8, `wound ${f2(unfed)} against ${f2(w8)} fed`);

  const plain = async (over) => { await fresh(); await step(1, { ...LOOK, ...over }); await stir(); await step(40, { ...LOOK, ...over }); return film(); };
  const old = await plain({ clearFilmArms: 0 }), up = await plain({ clearFilmArms: 0, clearFilmPulse: 1, clearFilmStars: 1 }), on = await plain({});
  const same = (a, b) => a.h.every((v, k) => v === b.h[k]) && a.g.every((v, k) => v === b.g[k]);
  check('5. Film Arms at 0 is the film as it was, value for value, with the pulse and the stars up; at 0.7 it is not',
    same(old, up) && !same(old, on) && wound(old) < 0.25, `a film with no arms winds ${f2(wound(old))}`);
} finally {
  await close();
}
const bad = checks.filter((c) => !c).length;
console.log(bad ? `\n${bad} of ${checks.length} FAILED` : `\nall ${checks.length} passed`);
process.exit(bad ? 1 : 0);
