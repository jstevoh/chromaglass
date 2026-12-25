#!/usr/bin/env node
/**
 * The spread that holds the oil's capillary step is worked out for the blur
 * the edge force reads (PLAN 53-16b).
 *
 *   npm run capbound
 *
 * What was found. The oil's edge pull reads its curvature from the oil
 * blurred [1 4 6 4 1]² (wgsl/fluid/oil.ts, mixSmooth), and the step that
 * carries the pull is held stable by spreading it along the edge with a
 * Gaussian whose width capSpreadFor works out (wgsl/fluid/capFace.ts). That
 * working-out carries the blur inside it, as one factor: a wave of k radians
 * a cell along the edge relaxes at λΔt = S·k³·T(k) a step, where T is how
 * much of that wave the blur lets through, and the spread w is the narrowest
 * that keeps g·(3λΔt + 2) at CAP_LIMIT or under for every wave, g =
 * exp(−k²w²/2). For [1 4 6 4 1] T is cos⁴(k/2), and that is written into
 * capFace as a number, not read from the blur. 53-16 tried the obvious
 * change, a rounder blur for the edge force, and it broke filmrate's step
 * bound for exactly this reason: the blur had moved and the bound had not.
 * A narrower blur ([1 2 1], T = cos²) lets more of the short waves through
 * than the bound allows for, so the step rings; a wider one makes the spread
 * wider than the law needs, and a thin thread's breakup, which is the
 * shortest waves an edge has, is what a wide spread slows (pinch: the long
 * waves 6 to 36% slow once the pull is spread past the thread).
 *
 * So this reads the blur's taps from mixSmooth's own WGSL, works out what
 * they pass of a wave along an edge, and asks of capSpreadFor's answer the
 * two things the bound promises, at the stiffnesses the solver runs: that
 * the worst wave sits at CAP_LIMIT (not over: the step holds; not well
 * under: nothing is spread further than it must be). No GPU and no lab:
 * seconds, so a pull request that changes either side sees it before the
 * lab checks that would (pinch, cellround, filmrate run on main only).
 *
 * The stiffnesses: S = MσΔt in cells³ a step. 0.5 and 1 are where a spread
 * first is needed; 4 is the slowed law's own (threads and films, pinch's
 * factor σ); 30 is 512² at sixty a second and 89.5 the solver's own at Oil
 * Tension 0.9 (capFace's account). 1024² at sixty (241 at 0.9) and the
 * settings that stiffen it further have lines of their own (5 to 5e, PLAN
 * 53-16s), worked out from the solver's constants: there the spread also has
 * to fit in the cells it may read, CAP_REACH, and until 53-16s it did not.
 *
 * A step is not always a sixtieth of a second, and tension is not all an edge
 * answers (PLAN 53-16r). Every step is spread at sixty's width, so a longer
 * one sits past the limit, and Film Hold's push adds a stiffness no spread is
 * sized for. An edge cell answers by the share of the step it can hold
 * (stepGain in capFace.ts): lines 8 to 8e hold that share's formula to the
 * shader's text and to what passes.ts hands it, and ask that with it no wave
 * is over the limit at any rate, and that it holds nothing back that need not be.
 *
 * What it does not see: that the passes hand the edge force this blur and
 * not another (one mixSmooth pass; fluid.ts runs it twice over for the
 * body's reach, a different reader), and anything of the picture. pinch,
 * cellround and filmrate hold those in the lab.
 *
 * The controls: the same reading with a [1 2 1] blur and with a
 * [1 6 15 20 15 6 1] blur in mixSmooth's place must each fail it, one over
 * the limit and one under the floor, so the check is known to see a blur
 * changed alone, either way.
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

let passed = 0, failed = 0;
const check = (name, ok, detail) => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`); };
const load = async (entry) => {
  const out = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'neutral', write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
};
const { capSpreadFor, capPaceOf, capWorstWave, CAP_LIMIT, CAP_REACH, CAP_LONG_FROM, CAP_ENDS, CAP_FACE_KERNELS } = await load('src/gpu/wgsl/fluid/capFace.ts');

// The blur, from the shader the GPU compiles: the taps of mixSmooth's one array and the number its sum is divided by.
// A second array or none means the kernel has changed shape, and this reading with it: said, not guessed at.
const oil = readFileSync('src/gpu/wgsl/fluid/oil.ts', 'utf8');
const from = oil.indexOf('mixSmooth: `');
const body = from < 0 ? '' : oil.slice(from, oil.indexOf('}`', from));
const arrays = [...body.matchAll(/array<f32,\s*(\d+)>\(([^)]*)\)/g)];
const taps = arrays.length === 1 ? arrays[0][2].split(',').map((t) => Number(t)) : [];
const over = body.match(/textureStore\(dst, p, vec4f\(t \/ ([0-9.]+)/);
const sum = taps.reduce((a, b) => a + b, 0);
const whole = taps.length > 0 && taps.length % 2 === 1 && Number(arrays[0][1]) === taps.length
  && taps.every((t, j) => t > 0 && t === taps[taps.length - 1 - j]);
// The array alone is not the blur: the same five numbers read over three taps, at every second cell, or from the wrong end
// of the array are other kernels with other transfer functions, and each of those passed this line when it read only the
// array and its divisor (the skeptic's pass, 2026-12-25). So the loops' ends, the index into the taps and the cell each tap
// reads are held to the one shape the Fourier sum below assumes: taps -h to h, a cell apart, w[i + h] on the cell i away.
const half = (taps.length - 1) / 2;
const laid = body.includes(`for (var j = -${half}; j <= ${half}; j++)`) && body.includes(`for (var i = -${half}; i <= ${half}; i++)`)
  && body.includes(`w[i + ${half}] * w[j + ${half}] * tile[(ly + j) * 12 + (lx + i)]`);
check('0. the blur is read from mixSmooth\'s own WGSL: one array of an odd count of taps, the same from either end, laid a cell apart along x and y from the middle tap out, and divided by the square of their sum',
  whole && !!over && Number(over[1]) === sum * sum && laid,
  whole ? `[${taps.join(' ')}]² / ${over ? over[1] : 'nothing found'}` : `${arrays.length} arrays found in mixSmooth, taps [${taps.join(' ')}]`);

// What a kernel passes of a wave of k radians a cell along a straight edge: its Fourier sum over the taps. (The taps across
// the edge only soften its profile, the same for every k.)
const passes = (w) => (k) => { const h = (w.length - 1) / 2; let s = 0, n = 0; w.forEach((v, j) => { s += v * Math.cos((j - h) * k); n += v; }); return s / n; };
const T = passes(taps);
// The bound's own words (capFace: "the most of g·(3λΔt + 2) over every wave along the edge"), on a grid of k twenty times
// finer than capFace's, so a peak between its samples is seen.
const DK = 0.001;
const most = (S, w, t) => { let m = 0, at = 0; for (let k = DK; k <= Math.PI; k += DK) { const v = Math.exp(-0.5 * k * k * w * w) * (3 * S * k ** 3 * t(k) + 2); if (v > m) { m = v; at = k; } } return { m, at }; };

let worst = 0;
for (let k = 0; k <= Math.PI; k += DK) worst = Math.max(worst, Math.abs(T(k) - Math.cos(k / 2) ** 4));
check('1. along an edge that blur passes cos⁴(k/2) of a wave, the factor capFace\'s bound is written with', taps.length > 0 && worst < 1e-9,
  `the furthest from it at any k ${worst.toExponential(1)}`);

// 2. At the solver's stiffnesses the spread is the narrowest that holds the limit. capSpreadFor rounds S to 1% and samples k
// every 0.02, which moves the worst wave by under half a percent (2.992 to 3.013 here), so 1% over is the bar; 2% under is a
// spread 0.7% wider than needed (the worst wave falls 3% for each 1% of width at these S), and the blurs the controls put in
// read 4% to 36% off.
const STIFF = [0.5, 1, 4, 30, 89.5];
const OVER = 1.01, UNDER = 0.98;
const reads = (t) => STIFF.map((S) => ({ S, w: capSpreadFor(S), ...most(S, capSpreadFor(S), t) }));
const say = (rs) => rs.map((r) => `S ${r.S}: w ${r.w.toFixed(3)} cells, worst ${r.m.toFixed(3)} at k ${r.at.toFixed(2)}`).join('; ');
const held = (rs) => rs.every((r) => r.w > 0 && r.m <= CAP_LIMIT * OVER);
const narrow = (rs) => rs.every((r) => r.m >= CAP_LIMIT * UNDER);
const ours = reads(T);
check(`2. at S ${STIFF.join(', ')} the spread holds the worst wave at the limit ${CAP_LIMIT}: within 1% over`, held(ours), say(ours));
check('3. and it is the narrowest that does: the worst wave no more than 2% under the limit at any of them', narrow(ours),
  `the least ${Math.min(...ours.map((r) => r.m)).toFixed(3)}`);

// 4. Where no wave reaches the limit unspread, nothing is spread (a soft edge keeps the pull cell by cell).
const soft = most(0.2, 0, T);
check('4. a soft edge (S 0.2) is not spread at all, and its worst wave is under the limit as it is', capSpreadFor(0.2) === 0 && soft.m <= CAP_LIMIT,
  `spread ${capSpreadFor(0.2)}, worst ${soft.m.toFixed(3)}`);

// 5. The reach, on the finest grid. The spread reads CAP_REACH cells either way at most and is kept to what fits whole inside
// that, so past some stiffness it can widen no more and the bound goes. At 16 cells that was S 193, and 1024² at sixty is past
// it: the worst wave was 3.608 at Oil Tension 0.9 and over the step's own bound of 4 from S 273 (PLAN 53-16s). So the same two
// promises are asked there, at the S the solver itself works out (fluid.ts's pull and fields.ts's capPair: oilTensionOf, Δt, N³
// and the pair's mobility) for the default oil, for all the tension the dial has, and for what stiffens it further: the
// thinnest liquid, the glass lifted to twice its rest gap (the pull goes as the gap squared), and the thinnest oil with the
// thinnest liquid, every dial at its end. And at every S between, half a percent apart, since a promise kept at six values
// can be broken between them. What is past it is said and not held: those last two dials under a lifted glass.
const c = await load('src/gpu/fluid/constants.ts');
const stiff = (N, tension, thickness = c.THIN_GAP_THICKNESS, oilThickness = undefined, lift = 1) => {
  const nu = c.thinGapViscosity(thickness);
  return tension * c.oilTensionOf(c.OIL_TENSION_SIGMA, true) * lift * lift / 60 * N ** 3 * c.NU_REF / nu / (1 + Math.exp(c.oilBodyLn(nu, oilThickness)));
};
const FINE = [['Oil Tension 0.9', stiff(1024, 0.9)], ['1', stiff(1024, 1)], ['1, Thickness 0', stiff(1024, 1, 0)],
  ['1, glass lifted to twice', stiff(1024, 1, undefined, undefined, 2)], ['1, Thickness 0, Oil Thickness 0.3', stiff(1024, 1, 0, 0.3)],
  ['1, Thickness 0, Oil Thickness 0', stiff(1024, 1, 0, 0)]];
const STIFFEST = FINE[FINE.length - 1][1];
const fine = FINE.map(([name, S]) => ({ name, S, w: capSpreadFor(S), ...most(S, capSpreadFor(S), T) }));
const SCAN = [];
for (let S = 0.5; S < STIFFEST; S *= 1.005) SCAN.push({ S, w: capSpreadFor(S) });
const scanned = SCAN.map((r) => ({ ...r, ...most(r.S, r.w, T) }));
const highest = scanned.reduce((a, r) => (r.m > a.m ? r : a)), lowest = scanned.reduce((a, r) => (r.m < a.m ? r : a));
const sayFine = (rs) => rs.map((r) => `${r.name} (S ${r.S.toFixed(0)}): w ${r.w.toFixed(2)}, worst ${r.m.toFixed(3)}`).join('; ');
check('5. on 1024² at sixty the spread still holds the worst wave at the limit, within 1% over and 2% under, from the default oil to every dial at its stiffest with the glass at rest, and at every S between',
  Math.abs(fine[0].S - 241.39) < 0.5 && STIFFEST > 9000 && SCAN.length > 1500 && held(fine) && narrow(fine) && held(scanned) && narrow(scanned),
  `${sayFine(fine)}; of ${SCAN.length} S from 0.5 up, the most ${highest.m.toFixed(3)} (S ${highest.S.toFixed(1)}), the least ${lowest.m.toFixed(3)} (S ${lowest.S.toFixed(1)})`);

// 5b. What the shader adds up is not the whole Gaussian but whole cells of it out to an end, and the step it is cut on lets a
// little of the short waves through, which a stiff edge multiplies: cut at 2.5 widths everywhere, the spread 5 passes is
// 5.8 at S 1073, over the step's own bound of 4 (this line, written for the reach alone, is what found it). So the worst wave
// is read under the shader's own sum, at every S above. The bar is 3.5, midway from the limit to the step's own bound.
//
// The sum is worked out here from the end, the law and the weight the WGSL carries, so each of those is held to the one shape
// it is worked out from, once each and out of the comments: a loop with another end, a step of two cells, a weight of another
// width or one law's end used for the other's would each leave these numbers standing (the skeptic's pass, 2026-12-25).
const text = Object.values(CAP_FACE_KERNELS).join('\n').replace(/\/\/[^\n]*/g, '');
const once = (part) => text.split(part).length === 2;
const wgslEnd = (v) => `min(i32(ceil(select(2.5, sqrt(${CAP_ENDS} + 4.0 * log(max(${v}, 1.0))), ${v} > ${CAP_LONG_FROM}.0) * ${v})), ${CAP_REACH})`;
const SHAPE = [`let rw = ${wgslEnd('sw')};`, `let rs = ${wgslEnd('ss')};`, 'let reach = max(rw, rs);', 'for (var i = -reach; i <= reach; i++) {', 'let ii = f32(i * i);',
  'if (abs(i) <= rw && ofLaw(c.w, 1.0)) { tw += exp(-0.5 * ii / (sw * sw)) * c.xyz; }', 'if (abs(i) <= rs && ofLaw(c.w, 0.75)) { ts += exp(-0.5 * ii / (ss * ss)) * c.xyz; }',
  `let reach = ${wgslEnd('s')};`, 'for (var j = -reach; j <= reach; j++) {', 'sum += exp(-0.5 * f32(j * j) / (s * s)) * c.xyz;'];
const missing = SHAPE.filter((part) => !once(part));
const ends = text.split('i32(ceil(').length - 1, loops = text.split('= -reach;').length - 1;
const endOf = (w) => Math.min(Math.ceil((w > CAP_LONG_FROM ? Math.sqrt(CAP_ENDS + 4 * Math.log(Math.max(w, 1))) : 2.5) * w), CAP_REACH);
const cut = (w, reach) => { const g = []; let n = 0; for (let j = -reach; j <= reach; j++) n += Math.exp(-0.5 * j * j / (w * w)); for (let j = 0; j <= reach; j++) g.push((j ? 2 : 1) * Math.exp(-0.5 * j * j / (w * w)) / n); return (k) => { let s = 0; for (let j = 0; j <= reach; j++) s += g[j] * Math.cos(j * k); return s; }; };
// The worst wave under that sum, and what the cut end alone adds to a wave's own damped pull: (the sum − the Gaussian)·3λΔt.
const asRead = (S, w, reach) => { const g = cut(w, reach); let m = 0, leak = 0; for (let k = 0.01; k <= Math.PI; k += 0.01) { const v = g(k), l = 3 * S * k ** 3 * T(k); m = Math.max(m, Math.abs(v) * (l + 2)); leak = Math.max(leak, Math.abs(v - Math.exp(-0.5 * k * k * w * w)) * l); } return { S, m, leak }; };
const top = (rs, of) => rs.reduce((a, r) => (r[of] > a[of] ? r : a));
const ALL = [...SCAN, ...fine].filter((r) => r.w > 0);
const summed = ALL.map((r) => asRead(r.S, r.w, endOf(r.w)));
check('5b. and as the shader sums it, whole cells out to where its loops end, the worst wave is under 3.5 at every S above',
  missing.length === 0 && ends === 3 && loops === 2 && ALL.every((r) => r.w * Math.sqrt(CAP_ENDS + 4 * Math.log(Math.max(r.w, 1))) <= CAP_REACH) && summed.every((r) => r.m < 3.5),
  missing.length ? `not found once each in the kernels: ${missing.join(' | ')}` : `the most ${top(summed, 'm').m.toFixed(3)} at S ${top(summed, 'm').S.toFixed(1)}; ${fine.map((r) => `S ${r.S.toFixed(0)}: ${endOf(r.w)} cells, ${asRead(r.S, r.w, endOf(r.w)).m.toFixed(3)}`).join('; ')}`);

// 5c, 5d. The controls: the sixteen cells the reach was, whose widest spread is 6.4, fail 5 at every one of them; and the
// spread cut at 2.5 widths however wide it is fails 5b at the three stiffest.
const short = FINE.map(([name, S]) => { const w = Math.min(capSpreadFor(S), 16 / 2.5); return { name, S, w, ...most(S, w, T) }; });
check('5c. the control: the same with the reach at the 16 cells it was goes over the limit at every one of them, so 5 fails', short.every((r) => r.m > CAP_LIMIT * OVER), sayFine(short));
const cutShort = fine.slice(3).map((r) => asRead(r.S, r.w, Math.ceil(2.5 * r.w)));
check('5d. the control: cut at 2.5 widths at any width, the three stiffest go over the step\'s own bound of 4, so 5b fails', cutShort.every((r) => r.m > 4), cutShort.map((r) => r.m.toFixed(3)).join(', '));

// 5e. The same leak well under the bound. On the solver a still drop kept teeth eight cells long and a quarter of a cell high
// where it was 1.1 (S 103) and 1.65 (S 241), and none where it is 0.24 (S 30, 512²). So under 0.7 at every S above, which the
// law for the end is made to do (√(CAP_ENDS + 4·ln w) widths). Two ends that do not hold it: 2.5 widths, which is over 1 at
// every width past 512²'s, and three, which holds to S 396 and is over 1 again at a lifted glass.
const leaks = top(summed, 'leak');
const at25 = fine.map((r) => asRead(r.S, r.w, Math.ceil(2.5 * r.w)).leak), at3 = fine.slice(3).map((r) => asRead(r.S, r.w, Math.ceil(3 * r.w)).leak);
check('5e. what the cut end lets of the short waves through stays under 0.7 at every S above; cut at 2.5 widths it is over 1 on 1024², and at three over 1 where that is stiffest (the controls)',
  leaks.leak < 0.7 && at25.every((m) => m > 1) && at3.every((m) => m > 1),
  `the most ${leaks.leak.toFixed(3)} at S ${leaks.S.toFixed(1)}; at 2.5 widths ${at25.map((m) => m.toFixed(2)).join(', ')}; at three ${at3.map((m) => m.toFixed(2)).join(', ')}`);

// 6, 7. The controls: another blur in mixSmooth's place, the bound left as it is.
const thin = reads(passes([1, 2, 1])), wide = reads(passes([1, 6, 15, 20, 15, 6, 1]));
check('6. the control: a [1 2 1] blur (cos²) under the same spread goes over the limit at every one of them, so 2 fails', thin.every((r) => r.m > CAP_LIMIT * OVER), say(thin));
check('7. the control: a [1 6 15 20 15 6 1] blur (cos⁶) under the same spread sits under the floor, so 3 fails', !narrow(wide), say(wide));

// 8 to 8e. The step's own bound at a rate that is not sixty (PLAN 53-16r). Every step is spread at sixty's width (capPaceOf),
// so a thirty's wave sits at 5.4 under it, past the step's own bound of 4, and a film's push adds a stiffness of its own that
// no spread was sized for: on 512² that broke Splodascope's and Classic's drops into speckle in half a minute. Each edge
// cell now answers by the share stepGain works out, and what that promises is asked here: with the share, no wave is over
// CAP_LIMIT at any rate, tension and film together. s is the film's stiffness over σ, in 1/cells (filmPush's .y / A.a.x),
// swept from none to 16; a film pressed shut with Film Hold at its end is 1.2. The film's spring is taken whole
// at every k (the blur lets less of a short wave through), so this is the worst it can be.
//
// The share is worked out here from the formula, so the WGSL's is held to that one shape, and so is what the passes hand it.
const { FILM_DECAY } = await load('src/gpu/wgsl/fluid/capillary.ts');
const passText = readFileSync('src/gpu/fluid/passes.ts', 'utf8').replace(/\/\/[^\n]*/g, '');
const GAIN = ['if (A.b.x < 0.5) { return 1.0; }', 'let w = max(select(A.a.w, A.b.y, slowed), 0.05);', `let k = min(1.0 / w, ${Math.PI.toFixed(6)});`,
  'let film = 3.0 * abs(A.b.z) * stiff * k * exp(-0.5 * k * k * w * w);', `return min(1.0, ${CAP_LIMIT.toFixed(1)} / (select(A.b.x, A.b.w, slowed) + film));`,
  'let gain = stepGain(slowed, film.y / max(A.a.x, 1e-12));', 'let x = gain * (2.0 * k - kPrev - pPrev);', 'vec4f(w * x, w * (gain * k + (1.0 - gain) * pPrev), w, kind)',
  // The film's force and its stiffness, the slope of each part over its own reach; and the vote, which reads the sign of S.
  `return vec2f(push - pull, 2.0 * (push / ${FILM_DECAY.toFixed(2)} + pull / ${(FILM_DECAY + 1).toFixed(2)}));`,
  'textureLoad(prevF, p, 0).w, A.b.w > 0.5 && A.b.z > 0.0);'];
const HANDED = ['const S = Math.max(0, a[0]) * OIL_CELLS / Math.max(Math.abs(a[1]), 1e-12) * this.capPair(p);',
  'const slow = Math.min(1, THREAD_PULL * Math.abs(a[1]) / Math.max(a[0], 1e-20));', '[a[0], a[1], a[2], wide, this.capHist',
  'const S60 = S * (a[3] > 0 ? 1 : capPaceOf(p.magnetSeconds));', 'const wide = spreadOf(S60), thin = spreadOf(S * slow);',
  'this.capHist ? capWorstWave(S, wide) : 0, thin,', 'S60 > VOTE_S_LEAST ? S : -S, voted ? capWorstWave(S * slow, thin) : 0'];
const astray = [...GAIN.filter((part) => !once(part)), ...HANDED.filter((part) => passText.split(part).length !== 2)];
check('8. the share of a step an edge answers by is the formula worked out below, and the passes hand it each law\'s spread and S', astray.length === 0,
  astray.length ? `not found once each: ${astray.join(' | ')}` : `${GAIN.length + HANDED.length} lines as they are read here`);

const filmAt = (S, w, s) => { const v = Math.max(w, 0.05), k = Math.min(1 / v, Math.PI); return 3 * S * s * k * Math.exp(-0.5 * k * k * v * v); };
const shareOf = (S, w, s) => Math.min(1, CAP_LIMIT / (capWorstWave(S, w) + filmAt(S, w, s)));
// The worst wave of a step of S laid at w beside a film of stiffness s, answered by a share of it.
const answered = (S, w, s, share) => { let m = 0; for (let k = 0.005; k <= Math.PI; k += 0.005) m = Math.max(m, Math.exp(-0.5 * k * k * w * w) * (3 * S * (k ** 3 * T(k) + s * k) + 2)); return share * m; };
const RATES = [120, 60, 45, 30, 15, 5], FILMS = [0, 0.1, 0.5, 1, 2, 4, 8, 16], SIXTY = [0.5, 1, 4, 14.8, 29.8, 89.5, 241, 1073, STIFFEST];
const steps = [];
for (const S60 of SIXTY) for (const rate of RATES) for (const s of FILMS) {
  const S = S60 * 60 / rate, w = capSpreadFor(S * capPaceOf(1 / rate)), share = shareOf(S, w, s);
  steps.push({ S60, rate, s, w, share, m: answered(S, w, s, share), whole: answered(S, w, s, 1), bare: answered(S, w, s, shareOf(S, w, 0)) });
}
const sayStep = (r) => `${r.m.toFixed(3)} (S ${r.S60.toFixed(1)} at sixty, ${r.rate} a second, film ${r.s}, share ${r.share.toFixed(2)})`;
const most8 = steps.reduce((a, r) => (r.m > a.m ? r : a));
check(`8b. at ${RATES.join(', ')} steps a second, S ${SIXTY[0]} to ${STIFFEST.toFixed(0)} and a film's stiffness to ${FILMS[FILMS.length - 1]}, no wave is over the limit (1%)`,
  most8.m <= CAP_LIMIT * OVER, `${steps.length} steps, the most ${sayStep(most8)}`);
// The two worsts sit at different k and their sum is held, so a step is slower than it need be; by how much is asked, or a share
// of a hundredth would pass 8b. Where nothing is past the bound the step is whole: today's, at sixty and faster.
const easy = steps.filter((r) => r.rate >= 60 && r.s === 0), slowly = steps.filter((r) => r.share < 1);
const least = slowly.reduce((a, r) => (r.m < a.m ? r : a));
check('8c. and it is not held further than that needs: a whole step at sixty and faster with no film, and where it is a share, the worst wave still over half the limit',
  easy.length === 2 * SIXTY.length && easy.every((r) => r.share === 1) && slowly.length > 100 && least.m > CAP_LIMIT / 2, `the least of ${slowly.length} shares ${sayStep(least)}`);
const thirty = steps.filter((r) => r.rate === 30 && r.s === 0 && r.S60 >= 4), pressed = steps.filter((r) => r.rate === 30 && r.s === 1 && r.S60 >= 4);
check('8d. the control: answered whole, as it was, a thirty is past the step\'s own bound of 4 at every S from 4 up, so 8b fails', thirty.length === 7 && thirty.every((r) => r.whole > 4),
  thirty.map((r) => r.whole.toFixed(2)).join(', '));
check('8e. the control: by tension\'s share alone, a thirty beside a film of stiffness 1 is past the limit at every one of them, so the film has to be in it', pressed.length === 7 && pressed.every((r) => r.bare > CAP_LIMIT * OVER),
  pressed.map((r) => r.bare.toFixed(2)).join(', '));

console.log(`${passed}/${passed + failed}`);
if (failed) console.log(' The blur the edge force reads and capFace\'s bound are one law in two files: change one, change both, then run `npm run pinch`, `npm run cellround` and `npm run filmrate` in the lab.');
process.exit(failed ? 1 : 0);
