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
 * And what 1024² taught (PLAN 38h-16cy). A whole edge's spread is four
 * Gaussians and not one (CAP_WIDTHS), and on that grid its width is found for
 * the deepest glass of the dish and not the mean (capStiffOf). So every line
 * above is asked of both laws, the four and the slowed edges' one; 8 asks that
 * no wave is let go of, which one Gaussian does past 512²; 9 that on 1024² an
 * edge in the middle of the dome is held, which it was not; and 10 that on 768²
 * and coarser the width is still the mean gap's.
 *
 * A step is not always a sixtieth of a second (PLAN 53-16r). Every step is
 * spread at sixty's width, so a longer one sits past the limit, and an edge
 * cell answers by the share of the step it can hold (capStepShare and stepGain in capFace.ts):
 * lines 11 to 11d hold that share's formula to the shader's text and to what
 * passes.ts hands it, and ask that with it no wave of tension's is over the
 * limit at any rate, and that it holds nothing back that need not be. Film
 * Hold's push is a stiffness of its own that nothing here counts.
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
const { capSpreadFor, capPaceOf, capStepShare, CAP_SHARE_STEPS, CAP_LEAK, CAP_LIMIT, CAP_REACH, CAP_LONG_FROM, CAP_ENDS, CAP_FACE_KERNELS, CAP_WIDTHS, CAP_SHARES, CAP_STIFF_FROM, CAP_STIFF_FULL, CAP_TIGHT, capRampOf, capDeepOf, capStiffOf } = await load('src/gpu/wgsl/fluid/capFace.ts');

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
// Both laws: a whole edge's four Gaussians, w the widest's, and with `one` a slowed edge's single one.
const DK = 0.001;
const parts = (one) => (one ? [[1, 1]] : CAP_WIDTHS.map((v, i) => [v, CAP_SHARES[i]]));
const gauss = (k, w, one) => parts(one).reduce((a, [v, share]) => a + share * Math.exp(-0.5 * (k * w * v) ** 2), 0);
const most = (S, w, t, one = false) => { let m = 0, at = 0; for (let k = DK; k <= Math.PI; k += DK) { const v = gauss(k, w, one) * (3 * S * k ** 3 * t(k) + 2); if (v > m) { m = v; at = k; } } return { m, at }; };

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
const reads = (t) => [false, true].flatMap((one) => STIFF.map((S) => ({ S, one, w: capSpreadFor(S, one), ...most(S, capSpreadFor(S, one), t, one) })));
const say = (rs) => rs.map((r) => `${r.one ? 'slowed ' : ''}S ${r.S}: w ${r.w.toFixed(3)} cells, worst ${r.m.toFixed(3)} at k ${r.at.toFixed(2)}`).join('; ');
const held = (rs) => rs.every((r) => r.w > 0 && r.m <= CAP_LIMIT * OVER);
const narrow = (rs) => rs.every((r) => r.m >= CAP_LIMIT * UNDER);
const ours = reads(T);
check(`2. at S ${STIFF.join(', ')} each law's spread, a whole edge's four Gaussians and a slowed one's single, holds the worst wave at the limit of ${CAP_LIMIT}: within 1% over`, held(ours), say(ours));
check('3. and it is the narrowest that does: the worst wave no more than 2% under the limit at any of them', narrow(ours),
  `the least ${Math.min(...ours.map((r) => r.m / CAP_LIMIT)).toFixed(3)} of it`);

// 4. Where no wave reaches the limit unspread, nothing is spread (a soft edge keeps the pull cell by cell).
const SOFT = [{ S: 0.2, one: true }, { S: 0.2, one: false }].map((r) => ({ ...r, w: capSpreadFor(r.S, r.one), ...most(r.S, 0, T, r.one) }));
check('4. a soft edge (S 0.2, under either law) is not spread at all, and its worst wave is under the limit as it is', SOFT.every((r) => r.w === 0 && r.m <= CAP_LIMIT),
  say(SOFT));

// 5. The reach, on the finest grid. The spread reads CAP_REACH cells either way at most and is kept to what fits whole inside
// that, so past some stiffness it can widen no more and the bound goes. At 16 cells that was S 193, and 1024² at sixty is past
// it: the worst wave was 3.608 at Oil Tension 0.9 and over the step's own bound of 4 from S 273 (PLAN 53-16s). So the same two
// promises are asked there, at the S the solver itself works out (fluid.ts's pull and fields.ts's capPair: oilTensionOf, Δt, N³
// and the pair's mobility) for the default oil, for all the tension the dial has, and for what stiffens it further: the
// thinnest liquid, the glass lifted to twice its rest gap (the pull goes as the gap squared), and the thinnest oil with the
// thinnest liquid, every dial at its end. And at every S between, half a percent apart, since a promise kept at six values
// can be broken between them. The stiffest is the last of them in the middle of the default dome, 2.25 times the mean gap's
// (9 below). What is past it is said and not held: those last two dials under a lifted glass.
const c = await load('src/gpu/fluid/constants.ts');
const stiff = (N, tension, thickness = c.THIN_GAP_THICKNESS, oilThickness = undefined, lift = 1) => {
  const nu = c.thinGapViscosity(thickness);
  return tension * c.oilTensionOf(c.OIL_TENSION_SIGMA, true) * lift * lift / 60 * N ** 3 * c.NU_REF / nu / (1 + Math.exp(c.oilBodyLn(nu, oilThickness)));
};
const FINE = [['Oil Tension 0.9', stiff(1024, 0.9)], ['1', stiff(1024, 1)], ['1, Thickness 0', stiff(1024, 1, 0)],
  ['1, glass lifted to twice', stiff(1024, 1, undefined, undefined, 2)], ['1, Thickness 0, Oil Thickness 0.3', stiff(1024, 1, 0, 0.3)],
  ['1, Thickness 0, Oil Thickness 0', stiff(1024, 1, 0, 0)], ['the same in the middle of the default dome', stiff(1024, 1, 0, 0) * capStiffOf(stiff(1024, 1, 0, 0), c.REST_GAP, 0.5)]];
const STIFFEST = FINE[FINE.length - 1][1];
const fine = FINE.map(([name, S]) => ({ name, S, w: capSpreadFor(S), ...most(S, capSpreadFor(S), T) }));
const SCAN = [];
// The slowed law's S is the whole one's by THREAD_PULL's share at most, so it is asked over the same run and never needs more.
for (const one of [false, true]) for (let S = 0.5; S < STIFFEST; S *= 1.005) SCAN.push({ S, one, w: capSpreadFor(S, one) });
const scanned = SCAN.map((r) => ({ ...r, ...most(r.S, r.w, T, r.one) })), share = (r) => r.m / CAP_LIMIT;
const highest = scanned.reduce((a, r) => (share(r) > share(a) ? r : a)), lowest = scanned.reduce((a, r) => (share(r) < share(a) ? r : a));
const sayFine = (rs) => rs.map((r) => `${r.name} (S ${r.S.toFixed(0)}): w ${r.w.toFixed(2)}, worst ${r.m.toFixed(3)}`).join('; ');
check('5. on 1024² at sixty the spread still holds the worst wave at the limit, within 1% over and 2% under, from the default oil to every dial at its stiffest with the glass at rest, its middle too, and at every S between',
  Math.abs(fine[0].S - 241.39) < 0.5 && STIFFEST > 20000 && SCAN.length > 4000 && held(fine) && narrow(fine) && held(scanned) && narrow(scanned),
  `${sayFine(fine)}; of ${SCAN.length} S from 0.5 up, the most ${share(highest).toFixed(3)} of it (S ${highest.S.toFixed(1)}), the least ${share(lowest).toFixed(3)} (S ${lowest.S.toFixed(1)})`);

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
const v4 = (v) => `vec4f(${v.map((x) => x.toFixed(6)).join(', ')})`;
const SHAPE = [`let rw = ${wgslEnd('sw')};`, `let rs = ${wgslEnd('ss')};`, 'let reach = max(rw, rs);', 'for (var i = -reach; i <= reach; i++) {', 'let ii = f32(i * i);',
  'let four = fourWidths(sw);', 'if (abs(i) <= rw && ofLaw(c.w, 1.0)) {', 'let e = fourAt(i, four);',
  // A source counts by how its edge faces, (1 + n·n′)/2, which along the straight edge of the bound is 1: the plain sum's half
  // and the halves of the two by the slope's parts. So all three are the same sum, or this is not the kernel read here.
  'let way = vec2f(cos(c.z), sin(c.z));', 'tw += e * c.x; twx += e * c.x * way.x; twy += e * c.x * way.y;', 'ww += e * c.y; wwx += e * c.y * way.x; wwy += e * c.y * way.y;',
  'if (abs(i) <= rs && ofLaw(c.w, 0.75)) { ts += exp(-0.5 * ii / (ss * ss)) * c.xy; }',
  `let reach = ${wgslEnd('s')};`, 'let four = fourWidths(s);', 'for (var j = -reach; j <= reach; j++) {', 'if (slow) { one += exp(-0.5 * f32(j * j) / (s * s)) * bitcast<vec2f>(textureLoad(slowX, q, 0).xy); continue; }',
  'let e = fourAt(j, four);', 'pull += e * 0.5 * (halves(all.xy) + way.x * halves(east.xy) + way.y * halves(north.xy));',
  'weight += e * 0.5 * (halves(all.zw) + way.x * halves(east.zw) + way.y * halves(north.zw)) / 1024.0;',
  `return vec2f(dot(pull / max(weight, vec4f(1e-20)), ${v4(CAP_SHARES)}) * weight.x, weight.x);`];
// The four's widths and weights are one text that both passes carry, so found twice.
const TWICE = [`fn fourWidths(s: f32) -> vec4f { return max(s * ${v4(CAP_WIDTHS)}, vec4f(0.3)); }`,
  'return select(vec4f(0.0), exp(-0.5 * f32(i * i) / (s * s)), vec4f(f32(abs(i))) <= 4.0 * s);'];
const missing = [...SHAPE.filter((part) => !once(part)), ...TWICE.filter((part) => text.split(part).length !== 3)];
const ends = text.split('i32(ceil(').length - 1, loops = text.split('= -reach;').length - 1;
const endOf = (w) => Math.min(Math.ceil((w > CAP_LONG_FROM ? Math.sqrt(CAP_ENDS + 4 * Math.log(Math.max(w, 1))) : 2.5) * w), CAP_REACH);
const cut = (w, reach, one) => { const g = new Array(reach + 1).fill(0); for (const [v, share] of parts(one)) { const wide = one ? w : Math.max(w * v, 0.3), at = (j) => (one || j <= 4 * wide ? Math.exp(-0.5 * j * j / (wide * wide)) : 0); let n = 0; for (let j = -reach; j <= reach; j++) n += at(Math.abs(j)); for (let j = 0; j <= reach; j++) g[j] += share * (j ? 2 : 1) * at(j) / n; } return (k) => { let s = 0; for (let j = 0; j <= reach; j++) s += g[j] * Math.cos(j * k); return s; }; };
// The worst wave under that sum, and what the cut end alone adds to a wave's own damped pull: (the sum − the Gaussian)·3λΔt.
const asRead = (S, w, reach, one = false) => { const g = cut(w, reach, one); let m = 0, leak = 0; for (let k = 0.01; k <= Math.PI; k += 0.01) { const v = g(k), l = 3 * S * k ** 3 * T(k); m = Math.max(m, Math.abs(v) * (l + 2)); leak = Math.max(leak, Math.abs(v - gauss(k, w, one)) * l); } return { S, m, leak }; };
const top = (rs, of) => rs.reduce((a, r) => (r[of] > a[of] ? r : a));
const ALL = [...SCAN, ...fine].filter((r) => r.w > 0);
const summed = ALL.map((r) => asRead(r.S, r.w, endOf(r.w), r.one));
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

// 8. No wave is let go of (PLAN 38h-16cy). A short wave relaxes at λ, as k³, and the bound is on g·λ, so g has no need to fall
// faster than 1/k³; one Gaussian does, and past 512² it leaves the short waves no pull at all: they are not held but kept,
// and that is what 1024² tore on. So the least any wave from the spread's own length down to four cells closes by in a
// step, g·λΔt, at each grid's S at sixty, Oil Tension 0.9, in the middle of the default dome. The bar is a twentieth a
// step: gone in a third of a second. 4 cells and not 2, because the blur itself takes λ away below that. The control: the
// one Gaussian, which leaves under a thousandth on every one of them.
const own = (N) => { const S = stiff(N, 0.9); return { N, S: S * capDeepOf(c.REST_GAP, 0.5), w: (one) => capSpreadFor(S * capStiffOf(S, c.REST_GAP, 0.5), one) }; };
const closes = (r, one) => { const w = r.w(one); let m = Infinity; for (let k = 1 / w; k <= Math.PI / 2; k += 0.005) m = Math.min(m, gauss(k, w, one) * r.S * k ** 3 * T(k)); return m; };
const MID = [512, 768, 1024].map(own);
const four = MID.map((r) => closes(r, false)), lone = MID.map((r) => closes(r, true));
check('8. no wave down to four cells long is let go of: each closes by a twentieth of itself a step or more at 512², 768² and 1024²; under one Gaussian the same waves keep still (the control)',
  four.every((m) => m > 0.05) && lone.every((m) => m < 0.001),
  MID.map((r, i) => `${r.N}² (S ${r.S.toFixed(0)}): ${four[i].toFixed(3)} a step, one Gaussian ${lone[i].toExponential(1)}`).join('; '));

// 9. The deepest glass (PLAN 38h-16cy). An edge's own S goes as its gap squared, and the dish is a dome, so on the finest grid
// the width has to be the deepest place's, with the room a curved and moving edge needs (CAP_CURVED): an edge there at 2.5
// of the step's 4, and no more. capDeepOf is held to the dome the solver lays (squeezeUpdate's rest gap, gap.ts, read at
// the middle and at the rim), and passes.ts to calling it. The control: the width of the mean gap, which is what it was,
// lets the middle over the step's own bound of 4.
const ROOM = 2.5;
const gapWgsl = readFileSync('src/gpu/wgsl/fluid/gap.ts', 'utf8'), passesTs = readFileSync('src/gpu/fluid/passes.ts', 'utf8');
const domed = gapWgsl.includes('clamp(S.cover - ${GAP_REST} * S.plateCurve * (r2 - 0.5) * 2.0, ${GAP_FLOOR}, ${GAP_TOP})')
  && passesTs.includes('S60 * capStiffOf(S60, this.coverGap, p.plateCurve)') && passesTs.split('spreadOf(wide)').length === 2;
const { DISH_GAP_RANGE, DISH_REST_GAP } = await load('src/lib/turntable.ts');
const gapAt = (cover, curve, r2) => Math.max(DISH_GAP_RANGE[0], Math.min(DISH_GAP_RANGE[1], cover - DISH_REST_GAP * curve * (r2 - 0.5) * 2));
const inDeep = (S, cover, curve) => {
  const deepest = Math.max(gapAt(cover, curve, 0), gapAt(cover, curve, 1)), at = S * (deepest / cover) ** 2;
  return { m: most(at, capSpreadFor(S * capStiffOf(S, cover, curve)), T).m, mean: most(at, capSpreadFor(S), T).m };
};
const DOMES = [[1, 0.2], [1, 0.5], [1, 1], [1, -0.5], [1.5, 0.5], [2, 0.5]].map(([lift, curve]) =>
  ({ lift, curve, ...inDeep(stiff(1024, 0.9, undefined, undefined, lift), lift * DISH_REST_GAP, curve) }));
check(`9. on 1024² an edge in the deepest glass is held too, at ${ROOM} within 1% over and 2% under, for a flatter dish, the default, the deepest, a bowl and a lifted glass; sized for the mean gap the default dome's middle goes over the step's own bound of 4 (the control)`,
  domed && DOMES.every((r) => r.m <= ROOM * OVER && r.m >= ROOM * UNDER) && DOMES[1].mean > 4,
  domed ? DOMES.map((r) => `gap ×${r.lift}, Plate Shape ${r.curve}: ${r.m.toFixed(3)} (mean gap's width ${r.mean.toFixed(2)})`).join('; ') : 'the dome gap.ts lays, or passes.ts\'s use of capStiffOf, is not found as this reads it');

// 10. And where that comes in. Up to 768² at sixty, at any Oil Tension the dial has, a body's spread is the mean gap's, as it
// always was: the wider one costs Classic the drops of water held in its oil there (`classicdish` counts them). It is a choice
// for the picture, and what it leaves is printed: the default dome's middle past the step's bound, where no look has been seen
// to break. Between 768² and 1024² it comes in without a step back: the deepest glass's worst wave only falls.
const LOW = [256, 384, 512, 768].map((N) => ({ N, S: stiff(N, 1) })), RAMP = [];
for (let S = CAP_STIFF_FROM; S <= stiff(1024, 0.9); S *= 1.02) RAMP.push(inDeep(S, DISH_REST_GAP, 0.5).m);
check('10. up to 768² at sixty, at the dial\'s whole tension, the spread is the mean gap\'s; from there to 1024² the worst wave in the deepest glass falls all the way',
  LOW.every((r) => capStiffOf(r.S, DISH_REST_GAP, 0.5) === 1) && RAMP.length > 20 && RAMP.every((m, i) => !i || m <= RAMP[i - 1] * OVER),
  `${LOW.map((r) => `${r.N}² (S ${r.S.toFixed(0)}): ×${capStiffOf(r.S, DISH_REST_GAP, 0.5)}, its middle ${inDeep(r.S, DISH_REST_GAP, 0.5).m.toFixed(2)}`).join('; ')}; then ${RAMP[0].toFixed(2)} down to ${RAMP[RAMP.length - 1].toFixed(2)}`);

// 11 to 11d. The step's own bound at a rate that is not sixty (PLAN 53-16r). Every step is spread at sixty's width (capPaceOf),
// so a thirty's wave sits well past the limit under it, and past the step's own bound of 4: on 512² that broke Splodascope's
// and Classic's drops into speckle in half a minute, and under music it broke Oil and Water's poured oil into a mist that
// asked the carry for forty passes a step. Each edge cell now answers by the share stepGain reads, and what that promises is
// asked here: with the share, no wave tension makes is over CAP_LIMIT at any rate. (Not a film's push, which is a spring of
// its own that no line here counts: capFace.ts says what counting it did.)
//
// The share is read here as the shader reads it, out of the one number capStepShare packs, so the WGSL is held to that one
// shape, and so is what the passes hand it.
const passText = passesTs.replace(/\/\/[^\n]*/g, '');
const GAIN = ['if (A.b.x < 0.5) { return 1.0; }', `return select((floor(A.b.x) - 1.0) / ${CAP_SHARE_STEPS}.0, 2.0 * fract(A.b.x), slowed);`,
  'let gain = stepGain(slowed);', 'let x = gain * (2.0 * k - kPrev - pPrev);',
  `vec4f(w * ((1.0 - ${CAP_LEAK}) * x + ${CAP_LEAK} * (gain * k + (1.0 - gain) * pPrev)), w, atan2(g.y, g.x), kind)`];
const PACKED = ['const share = (m: number): number => Math.min(1, CAP_LIMIT / Math.max(m, 1));',
  'return 1 + Math.floor(CAP_SHARE_STEPS * share(capWorstWave(S, w))) + 0.5 * share(capWorstWave(Ss, ws, true));'];
const faceTs = readFileSync('src/gpu/wgsl/fluid/capFace.ts', 'utf8');
const HANDED = ['const S = Math.max(0, a[0]) * OIL_CELLS / Math.max(Math.abs(a[1]), 1e-12) * this.capPair(p);',
  'const slow = Math.min(1, THREAD_PULL * Math.abs(a[1]) / Math.max(a[0], 1e-20));',
  'const S60 = S * (a[3] > 0 ? 1 : capPaceOf(p.magnetSeconds));',
  'const own = wide * (S / Math.max(S60, 1e-20)), ww = spreadOf(wide), ws = spreadOf(S * slow * wide / Math.max(S60, 1e-20), true);',
  '[a[0], a[1], a[2], ww, this.capHist ? capStepShare(own, ww, own * slow, ws) : 0, ws, S60,'];
const astray = [...GAIN.filter((part) => !once(part)), ...PACKED.filter((part) => faceTs.split(part).length !== 2), ...HANDED.filter((part) => passText.split(part).length !== 2)];
check('11. the share of a step an edge answers by is the one read below, and the passes hand it each law\'s spread and the step\'s own S', astray.length === 0,
  astray.length ? `not found once each: ${astray.join(' | ')}` : `${GAIN.length + PACKED.length + HANDED.length} lines as they are read here`);

// The two shares out of the packed number, as stepGain takes them from a 32-bit float.
const sharesOf = (S, w, Ss, ws) => { const x = Math.fround(capStepShare(S, w, Ss, ws)); return { wide: (Math.floor(x) - 1) / CAP_SHARE_STEPS, slowed: 2 * (x - Math.floor(x)) }; };
// A slowed edge's S beside a whole one's: a thread's pull is slowed to a share of the body's (THREAD_PULL), here a third.
const SLOWED = 1 / 3;
const RATES = [120, 60, 45, 30, 15, 5], SIXTY = [0.5, 1, 4, 14.8, 29.8, 89.5, 241, 1073, STIFFEST];
const steps = [];
for (const S60 of SIXTY) for (const rate of RATES) {
  const S = S60 * 60 / rate, w = capSpreadFor(S * capPaceOf(1 / rate)), Ss = S * SLOWED, ws = capSpreadFor(Ss, true), share = sharesOf(S, w, Ss, ws);
  const whole = most(S, w, T).m;
  steps.push({ S60, rate, w, share: share.wide, slowed: share.slowed, m: share.wide * whole, ms: share.slowed * most(Ss, ws, T, true).m, whole });
}
const sayStep = (r) => `${r.m.toFixed(3)} (S ${r.S60.toFixed(1)} at sixty, ${r.rate} a second, share ${r.share.toFixed(2)})`;
const most11 = steps.reduce((a, r) => (r.m > a.m ? r : a)), mostSlowed = Math.max(...steps.map((r) => r.ms));
check(`11b. at ${RATES.join(', ')} steps a second and S ${SIXTY[0]} to ${STIFFEST.toFixed(0)}, no wave of a whole edge's or a slowed one's is over the limit (1%)`,
  most11.m <= CAP_LIMIT * OVER && mostSlowed <= CAP_LIMIT * OVER, `${steps.length} steps, the most ${sayStep(most11)}; a slowed edge's ${mostSlowed.toFixed(3)}`);
// A share of a hundredth would pass 11b, so how little it takes is asked too: at sixty and faster the step is whole, today's to
// the bit, and where it is a share the worst wave sits at the limit and not under it. A slowed edge's spread is its own step's,
// so its step is whole at every rate; the one place it is not is past where the reach can spread it (the stiffest plate at five
// steps a second), and there the share holds what the spread could not.
const easy = steps.filter((r) => r.rate >= 60), slowly = steps.filter((r) => r.share < 1), shared = steps.filter((r) => r.slowed !== 1);
const least = slowly.reduce((a, r) => (r.m < a.m ? r : a));
check('11c. and it is not held further than that needs: a whole step at sixty and faster, and for a slowed edge at any rate its spread reaches; and where it is a share, the worst wave at the limit (1%)',
  easy.length === 2 * SIXTY.length && easy.every((r) => r.share === 1) && slowly.length >= 7 * 3 && least.m > CAP_LIMIT / OVER
    && shared.every((r) => r.S60 === STIFFEST && r.rate === 5 && r.ms > CAP_LIMIT / OVER),
  `the least of ${slowly.length} shares ${sayStep(least)}; a slowed edge's a share at ${shared.length} of ${steps.length} (S ${STIFFEST.toFixed(0)} at five a second, ${shared.map((r) => r.slowed.toFixed(2)).join(', ')})`);
const thirty = steps.filter((r) => r.rate === 30 && r.S60 >= 4);
check('11d. the control: answered whole, as it was, a thirty is past the step\'s own bound of 4 at every S from 4 up, so 11b fails', thirty.length === 7 && thirty.every((r) => r.whole > 4),
  thirty.map((r) => r.whole.toFixed(2)).join(', '));

// 12. A small drop (PLAN 38h-16cy-6). The bound above is a straight edge's. Round a ring of radius r the spread runs along the
// arc and across to the far side, and since a source counts by how it faces (capFace's (1 + n·n′)/2) the far side is not
// heard to calm the near one. So the ring's own waves, m round it, are worked out here whole: each Gaussian over its own
// weight on the circle, λΔt as (m³ − m)/r³, for every r from 3 cells to 80, on glass of the mean gap (what the widths are
// sized for: capStiffOf), at every S from 256²'s at sixty to 1024²'s. None may pass the step's own bound of 4. Two controls:
// facing whole however small the drop and however stiff the step is over it, and every edge heard alike is under it, so it is
// the facing and not the ring. And 1024² at the default tension hears every edge alike, as it did (CAP_STIFF_FULL).
const heard = (tight, S) => { const t = Math.min(1, Math.max(0, (tight - CAP_TIGHT[0]) / (CAP_TIGHT[1] - CAP_TIGHT[0]))); return (1 - t * t * (3 - 2 * t)) * (1 - capRampOf(S)); };
const ringMost = (r, S, faces) => {
  const w = capSpreadFor(S * capStiffOf(S, DISH_REST_GAP, 0.5)), n = 360, f = faces(w / r, S);
  const rings = CAP_WIDTHS.map((q) => {
    const s = Math.max(0.3, w * q), a = Array.from({ length: n }, (_, i) => { const th = 2 * Math.PI * i / n; return Math.exp(-0.5 * (2 * r * Math.sin(th / 2) / s) ** 2) * (1 + f * Math.cos(th)) / 2; });
    const all = a.reduce((x, y) => x + y, 0);
    return a.map((v) => v / all);
  });
  let m = 0;
  for (let k = 2; k <= Math.min(60, Math.PI * r); k++) {
    let g = 0;
    rings.forEach((a, j) => { let sum = 0; for (let i = 0; i < n; i++) sum += a[i] * Math.cos(2 * Math.PI * ((i * k) % n) / n); g += CAP_SHARES[j] * sum; });
    m = Math.max(m, g * (3 * S * (k ** 3 - k) / r ** 3 * T(k / r) + 2));
  }
  return m;
};
const SIZES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 32, 48, 80];
const STIFFS = [];
for (let S = stiff(256, 0.9); S < stiff(1024, 0.9) * 1.05; S *= 1.05) STIFFS.push(S);
STIFFS.push(stiff(768, 1), stiff(1024, 0.9));
const ringsOf = (faces) => STIFFS.flatMap((S) => SIZES.map((r) => ({ r, S, m: ringMost(r, S, faces) }))).reduce((a, b) => (b.m > a.m ? b : a));
const tightly = ringsOf(heard), always = ringsOf(() => 1), never = ringsOf(() => 0);
const capText = readFileSync('src/gpu/wgsl/fluid/capFace.ts', 'utf8');
const tightWgsl = capText.includes('* (1.0 - smoothstep(${CAP_TIGHT[0].toFixed(1)}, ${CAP_TIGHT[1].toFixed(1)}, tight)) * (1.0 - ramp);')
  && text.includes(`let ramp = clamp(log(max(A.b.z, 1e-20) / ${CAP_STIFF_FROM}.0) / ${Math.log(CAP_STIFF_FULL / CAP_STIFF_FROM).toFixed(6)}, 0.0, 1.0);`);
// And the shader's side of it: what it takes for the bend, what the facing starts from, that the sum reads it, and the S it is sent.
const wired = ['let tight = abs(select(0.0, textureLoad(prevF, p, 0).x, A.b.x > 0.5)) / max(A.a.x, 1e-20) * A.a.w;', 'let way = select(g / max(length(g), 1e-9), vec2f(0.0), none) * (1.0 - smoothstep(',
  't += alongY(false, p, max(A.a.w, 0.05), n, here.w, way);'].every(once)
  && passesTs.includes('[a[0], a[1], a[2], ww, this.capHist ? capStepShare(own, ww, own * slow, ws) : 0, ws, S60,');
const sayRing = (x) => `${x.m.toFixed(2)} at r ${x.r}, S ${x.S.toFixed(0)}`;
check('12. on glass of the mean gap, from 256² to 1024², no drop of any size has a wave over the step\'s own bound of 4; with the far side unheard however small the drop, one does (the control), and with every edge heard alike none does; 1024² at the default tension hears them all alike',
  tightWgsl && wired && STIFFS.length > 80 && tightly.m < 4 && always.m > 4 && never.m < 4 && capRampOf(stiff(768, 1)) === 0 && capRampOf(stiff(1024, 0.9)) === 1,
  `the most ${sayRing(tightly)}; the far side never heard ${sayRing(always)}; all alike ${sayRing(never)}${tightWgsl && wired ? '' : '; capFace no longer weighs its facing by CAP_TIGHT and the ramp as this reads it'}`);

console.log(`${passed}/${passed + failed}`);
if (failed) console.log(' The blur the edge force reads and capFace\'s bound are one law in two files: change one, change both, then run `npm run pinch`, `npm run cellround` and `npm run filmrate` in the lab.');
process.exit(failed ? 1 : 0);
