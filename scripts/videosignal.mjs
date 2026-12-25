#!/usr/bin/env node
/**
 * The old video machines do to a picture what the real ones did (PLAN 59-19b).
 *
 *   npm run videosignal        (the lab, on SwiftShader or a GPU: about two minutes)
 *
 * Drawn pictures for a plate, so what comes out can be read against what went
 * in:
 *
 *   1. off is off, and each machine draws alone in the app's own chain;
 *   2. the relief draws the lines it is asked for, and light lifts them by its
 *      own height;
 *   3. the colouriser sees brightness and not colour, gives as many colours as
 *      it has steps, leaves black black, and turns;
 *   4. the tape runs colour to the right and leaves the brightness where it
 *      was; leans the top of the frame and not the middle; rolls by the second
 *      and not by the frame, with a black bar between two pictures; re-rolls
 *      its snow thirty times a second; and draws its tube's lines for the same
 *      light, and not at all on a wall too small to hold them;
 *   5. Lost Sync leans more of the picture away the higher it is; each break is
 *      one curve, line to line and frame to frame, and never the edge of a
 *      block; the lines clear of it stay where they were; and the hues run in
 *      a break while grey stays grey;
 *   6. the same moment drawn twice is the same picture.
 */
import { openLab } from './lab.mjs';

const mean2 = (l) => l.reduce((a, b) => a + b, 0) / l.length;
let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const W = 480, H = 360, f = (v, n = 3) => v.toFixed(n);
const { page, close } = await openLab({ entry: 'scripts/videosignal-entry.ts' });
const run = (s, draw, times = [1], keep = times.map((_, i) => i), w = W, h = H, physical = false) => page.evaluate((a) => window.vsig.run(...a), [typeof s === 'function' ? s.toString() : s, draw.toString(), times, keep, w, h, physical]);
const px = (p, x, y, w = W) => p.slice((y * w + x) * 4, (y * w + x) * 4 + 3);
const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const hue = ([r, g, b]) => (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI + 360) % 360;
const away = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
const same = (a, b) => a.every((v, i) => v === b[i]);
const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n / (a.length / 4); };
const mean = (a) => { let t = 0; for (let i = 0; i < a.length; i += 4) t += lum([a[i], a[i + 1], a[i + 2]]); return t / (a.length / 4); };
/** The rows of the beam's peaks down one column. */
const peaks = (p, x) => { const v = Array.from({ length: H }, (_, y) => lum(px(p, x, y))), out = []; for (let y = 1; y < H - 1; y++) if (v[y] > 30 && v[y] >= v[y - 1] && v[y] > v[y + 1]) out.push(y); return out; };
const TAPE = { tape: 1, tapeTear: 0, tapeRoll: 0, tapeSmear: 0, tapeSnow: 0, tapeLines: 0 };

try {
  // 1
  const c = await page.evaluate(() => window.vsig.chain());
  check('at 0 nothing is built, each machine draws alone, and at 0 it is let go', !c.off.moved && !c.off.built && c.tape.moved && c.glitch.moved && c.colorizer.moved && c.raster.moved && !c.after.moved && !c.after.built, JSON.stringify(c));

  // 2. Left third and right third at two brightnesses, each flat, so a column's lines all lift alike.
  const [rel] = await run({ raster: 1, rasterLines: 24, rasterHeight: 0.2 }, (u) => (u < 0.5 ? [77, 77, 77] : [179, 179, 179]));
  const lo = peaks(rel, 100), hi = peaks(rel, 380);
  // Every line is in the frame at the dim side's lift, so the lowest of each side is the same line.
  const lift = (hi[0] - lo[0]) / H, want = 0.2 * (179 - 77) / 255;
  check('Scan Relief draws the lines it is asked for', lo.length >= 20 && lo.length <= 24 && lo.every((y, i) => !i || Math.abs(y - lo[i - 1] - H / 24) <= 1), `${lo.length} of 24 in frame, ${f(H / 24, 1)} rows apart`);
  check('and light lifts a line by its height', Math.abs(lift - want) < 0.006, `the brighter side stands ${f(lift)} of the frame higher, for ${f(want)}`);
  const [ridge] = await run({ raster: 1, rasterLines: 24, rasterHeight: 0.2 }, (u, v) => (Math.abs(v - 0.3) < 0.03 && u > 0.5 ? [255, 255, 255] : [0, 0, 0]));
  const top = peaks(ridge, 380).filter((y) => lum(px(ridge, 380, y)) > 150).map((y) => y / H);
  check('a bright bar at 0.30 of the height stands at 0.30 and what 65% of the lift adds', top.length > 0 && top.every((y) => Math.abs(y - 0.43) < 0.05), top.map((y) => f(y, 2)).join(', '));

  /*
    2b. Relief Smooth. A line is drawn in 320 segments and its lift was read at
    one point of each, so where the liquid is finer than a segment the line
    was a sawtooth (the Scan Relief films of 2026-12-23, a tooth a segment
    wherever Galaxy is fine-grained). The picture here is that case with a
    known answer: columns one pixel wide, dark and light by turns, which is
    finer than a segment (a pixel and a half), so the points a line is read
    at fall on a light column, between two, on a dark one and between two
    again, and the line goes up and down by the whole lift every three
    pixels; averaged along itself it stands flat at the mean of the two.
    Eight lines, far enough apart that a tooth never reaches the next line,
    and the bottom one followed across the middle of the picture: how far it
    steps from one column to the next, as a mean, in rows, and the rows it
    spans (the whole lift is 14.4, and a follower that had lost the bottom
    line for the next would read 45). Flat is at row 28: the line's own
    place, 22.5, and the lift of the mean grey less the 0.35 a line stands
    down by. At a half the dial reaches half as far: over columns three
    pixels wide, a wave two segments long, it lowers the wave and at 1 lays
    it nearly flat. And it may not flatten what is wider than its reach: the
    two flat halves of line 2 keep their lift, read four segments either side
    of the step, where a reach a few times too long would have rounded it
    off (at twenty times, 4 rows there for 28).
    Relief Smooth left out is Relief Smooth at 0: that line holds the default
    and no more. That at 0 the picture is today's is held by every line of
    this file that was here before the dial, none of which names it.
  */
  const fine = (u) => { const v = Math.floor(u * 480) % 2 ? 179 : 77; return [v, v, v]; };
  const halves = (u) => (u < 0.5 ? [77, 77, 77] : [179, 179, 179]);
  const bottom = (p) => { const rows = []; for (let x = 60; x < 420; x++) { const at = peaks(p, x); if (!at.length) return null; rows.push(at[0]); } return rows; };
  const rough = (rows) => rows ? mean2(rows.slice(1).map((y, i) => Math.abs(y - rows[i]))) : NaN;
  const span = (rows) => rows ? Math.max(...rows) - Math.min(...rows) : NaN;
  const SAW = { raster: 1, rasterLines: 8, rasterHeight: 0.1 };
  const [saw] = await run(SAW, fine), [laid] = await run({ ...SAW, rasterSmooth: 1 }, fine), [zero] = await run({ ...SAW, rasterSmooth: 0 }, fine);
  const sawRows = bottom(saw), flatRows = bottom(laid);
  const level = H * (0.5 / 8 + ((77 + 179) / 2 / 255 - 0.35) * 0.1);
  check('over a picture finer than a segment a line read at points is a sawtooth, and Relief Smooth lays it flat at the mean',
    rough(sawRows) > 1.5 && span(sawRows) > 6 && span(sawRows) < 20 && rough(flatRows) < 0.6 && span(flatRows) <= 2 && Math.abs(mean2(flatRows ?? [NaN]) - level) < 1.5,
    `a step of ${f(rough(sawRows), 2)} rows a column over a span of ${span(sawRows)} at 0; ${f(rough(flatRows), 2)} over ${span(flatRows)} at 1, at row ${f(mean2(flatRows ?? [NaN]), 1)} for ${f(level, 1)}`);
  // Columns three pixels wide, two segments: wide enough that half the dial's reach does not span a light and a dark one whole, and all of it does.
  const coarse = (u) => { const v = Math.floor(u * 160) % 2 ? 179 : 77; return [v, v, v]; };
  const waves = [];
  for (const smooth of [0, 0.5, 1]) { const [p] = await run({ ...SAW, rasterSmooth: smooth }, coarse); waves.push(span(bottom(p))); }
  check('at a half it is part of the way: a wave two segments wide stands, is lowered, and is laid nearly flat', waves[0] > 10 && waves[1] < 0.8 * waves[0] && waves[1] > 0.3 * waves[0] && waves[2] < 0.3 * waves[0],
    `the bottom line spans ${waves[0]} rows at 0, ${waves[1]} at a half, ${waves[2]} at 1`);
  check('Relief Smooth left out is Relief Smooth at 0', same(saw, zero), `${f(changed(saw, zero) * 100, 2)}% of the picture differs`);
  const [kept] = await run({ raster: 1, rasterLines: 24, rasterHeight: 0.2, rasterSmooth: 1 }, halves);
  const keptLift = (peaks(kept, 380)[0] - peaks(kept, 100)[0]) / H, nearLift = (peaks(kept, 252)[0] - peaks(kept, 228)[0]) / H;
  check('and what is wider than its reach keeps its lift, right up to four segments from a step', Math.abs(keptLift - want) < 0.006 && Math.abs(nearLift - want) < 0.006,
    `the brighter half stands ${f(keptLift)} of the frame higher at 1, and ${f(nearLift)} twelve pixels either side of the step, for ${f(want)}`);

  /*
    Scan Relief, the look. Its films showed the sawtooth this dial is for
    (59-19i), and the owner chose the look with the dial at 1 over the look
    without it on the two films side by side. The line reads the dial off the
    look list and draws the columns three pixels wide with it, so a look that
    loses the dial, or has it lowered to where teeth come back, is red here.
    The wide columns and not the fine ones: three tenths of the dial already
    lays one-pixel columns flat (read once, a sweep of the dial in the line's
    review), and the look's film at a half still had kinks, which is what the
    wide columns show at a half, nine rows of the fifteen left standing. So
    the bar is the one the dial's own line has for 1, and the controls are
    that line's readings at 0, what the look drew before, and at a half.
  */
  const relief = await page.evaluate(() => window.vsig.look('scan-relief'));
  const [looks] = await run({ ...SAW, rasterSmooth: relief.rasterSmooth }, coarse), lookSpan = span(bottom(looks));
  check('the Scan Relief look carries enough Relief Smooth to lay a wave two segments wide nearly flat, which half the dial does not',
    relief.rasterSmooth > 0 && lookSpan < 0.3 * waves[0] && waves[0] > 10 && waves[1] > 0.3 * waves[0],
    `the look's Relief Smooth ${relief.rasterSmooth}: the bottom line spans ${lookSpan} rows, for ${waves[0]} without it and ${waves[1]} at a half`);

  // 3
  const ramp = (u) => { const v = 255 * u; return [v, v, v]; };
  const [wheel] = await run({ colorizer: 1, colorizerBands: 6 }, ramp), hues = [];
  // A step is a colour held for a stretch; the blend between two is a few pixels wide.
  for (let x = 12; x < W; x++) { const p = px(wheel, x, 100), was = px(wheel, x - 12, 100); if (Math.max(...p) - Math.min(...p) > 20 && Math.max(...was) - Math.min(...was) > 20 && away(hue(p), hue(was)) < 2 && !hues.some((q) => away(q, hue(p)) < 8)) hues.push(hue(p)); }
  check('six steps are black and five colours', hues.length === 5 && Math.max(...px(wheel, 4, 100)) < 4, `${hues.length} hues: ${hues.map((v) => f(v, 0)).join(', ')}; the dark end ${px(wheel, 4, 100)}`);
  // Red and blue of one luma: 200 of red is 59.8, and so is 59.8 of grey.
  const [blind] = await run({ colorizer: 1 }, (u) => (u < 0.5 ? [200, 0, 0] : [60, 60, 60]));
  check('two dyes of one brightness come out one colour', px(blind, 100, 100).every((v, i) => Math.abs(v - px(blind, 380, 100)[i]) <= 3) && lum(px(blind, 100, 100)) > 5, `${px(blind, 100, 100)} and ${px(blind, 380, 100)}`);
  const peak = Array.from({ length: 60 }, (_, i) => lum(px(wheel, W - 60 + i, 100)));
  check('the brightest dye is the brightest colour', Math.max(...peak) - peak.at(-1) < 2, `${f(peak.at(-1), 0)} at white, ${f(Math.max(...peak), 0)} the most in the last eighth`);
  const [turned] = await run({ colorizer: 1, colorizerBands: 6, colorizerTurn: 120 }, ramp), tx = 300;
  check('Colour Turn at 120° turns them 120°', away(hue(px(turned, tx, 100)), hue(px(wheel, tx, 100)) + 120) < 6, `${f(hue(px(wheel, tx, 100)), 0)}° to ${f(hue(px(turned, tx, 100)), 0)}°`);

  // 4. A red half and a blue half: where the brightness changes over, and where the colour does.
  const edge = (u) => (u < 0.5 ? [210, 40, 40] : [40, 100, 200]);
  const cross = async (smear) => {
    const [p] = await run({ ...TAPE, tapeSmear: smear }, edge), row = Array.from({ length: W }, (_, x) => px(p, x, 120));
    const half = (g) => { const a = g(row[150]), b = g(row[330]); let x = 200; while (x < 329 && Math.abs(g(row[x]) - a) < Math.abs(b - a) / 2) x++; return x / W; };
    return { l: half(lum), c: half((q) => q[0] - q[2]) };
  };
  const dry = await cross(0), run1 = await cross(1);
  check('Colour Smear runs the colour to the right and leaves the brightness', run1.c - dry.c > 0.006 && run1.c - dry.c < 0.04 && Math.abs(run1.l - dry.l) < 0.006 && Math.abs(dry.l - 0.5) < 0.01, `colour changes over at ${f(dry.c)} then ${f(run1.c)}, brightness at ${f(dry.l)} then ${f(run1.l)}`);

  const bar = (u) => (Math.abs(u - 0.5) < 0.05 ? [220, 220, 220] : [0, 0, 0]);
  const centre = (p, y) => { let n = 0, t = 0; for (let x = 0; x < W; x++) if (lum(px(p, x, y)) > 110) { n++; t += (x + 0.5) / W; } return n ? t / n : NaN; };
  const [torn] = await run({ ...TAPE, tapeTear: 1 }, bar, [2]), [held] = await run({ ...TAPE }, bar, [2]);
  const rows = Array.from({ length: H }, (_, y) => Math.abs(centre(torn, y) - 0.5)), sorted = [...rows].sort((a, b) => a - b);
  const topLean = Math.max(...rows.slice(H - 6));
  check('Tape Tear leans the top of the frame and leaves most lines nearly true', topLean > 0.04 && sorted[H * 0.6 | 0] < 0.012 && Array.from({ length: H }, (_, y) => centre(held, y)).every((x) => Math.abs(x - 0.5) < 0.004), `top ${f(topLean)} of the width, the middle line ${f(sorted[H / 2])}; untorn, none`);

  const stripe = (u, v) => (Math.abs(v - 0.5) < 0.05 ? [220, 220, 220] : [70, 70, 70]);
  const rolled = [];
  for (const fps of [30, 120]) {
    const n = fps / 2, [p] = await run({ ...TAPE, tapeRoll: 0.4 }, stripe, Array.from({ length: n + 1 }, (_, i) => i / fps), [n]);
    let sum = 0, cnt = 0, dark = 0;
    for (let y = 0; y < H; y++) { const l = lum(px(p, 240, y)); if (l > 150) { sum += y / H; cnt++; } if (l < 12) dark++; }
    rolled.push({ at: sum / cnt, dark: dark / H });
  }
  check('Tape Roll slides the picture by the second, at 30 frames and at 120, with the bar between', rolled.every((r) => Math.abs(r.at - rolled[0].at) < 0.004 && Math.abs(Math.abs(r.at - 0.5) - 0.2) < 0.04 && Math.abs(r.dark - 0.065) < 0.012), rolled.map((r) => `at ${f(r.at)}, black ${f(r.dark)}`).join('; '));

  // Round the wrap, and with the dial let go half a second in: where the stripe is each frame, on a circle of one frame and its bar.
  const path = async (dial, n) => {
    const all = await run(dial, stripe, Array.from({ length: n }, (_, i) => i / 30), undefined, 16);
    return all.map((p) => { let sum = 0, cnt = 0, dark = 0; for (let y = 0; y < H; y++) { const l = lum(px(p, 8, y, 16)); if (l > 150) { const a = y / H * 2 * Math.PI; sum += Math.sin(a); cnt += Math.cos(a); } if (l < 12) dark++; } return { at: (Math.atan2(sum, cnt) / 2 / Math.PI + 1) % 1, dark: dark / H }; });
  };
  const jump = (l) => Math.max(...l.slice(1).map((q, i) => { const e = Math.abs(q.at - l[i].at); return Math.min(e, 1 - e); }));
  const round = await path({ ...TAPE, tapeRoll: 1 }, 64), letGo = await path((t) => ({ tape: 1, tapeTear: 0, tapeSmear: 0, tapeSnow: 0, tapeLines: 0, tapeRoll: t < 0.5 ? 0.7 : 0 }), 60);
  // A sixtieth of a turn a frame is 0.033 at a turn a second; the bar passing over the stripe hides some of it, which is as much again.
  check('it goes round without a jump, and let go it runs home to a whole picture', jump(round) < 0.1 && round.slice(20).filter((q) => q.dark < 0.03).length <= 6 && jump(letGo) < 0.06 && Math.abs(letGo.at(-1).at - 0.5) < 0.004 && letGo.at(-1).dark === 0 && Math.abs(letGo[15].at - 0.5) > 0.2, `most in a frame ${f(jump(round))} going round, ${f(jump(letGo))} let go at ${f(letGo[15].at, 2)}; home at ${f(letGo.at(-1).at)}`);

  const grey = () => [128, 128, 128];
  const [s0, s1, s2] = await run({ ...TAPE, tapeSnow: 1 }, grey, [1.001, 1.009, 1.04]);
  const [clean] = await run(TAPE, grey);
  check('Tape Snow is re-rolled thirty times a second, and there is none at 0', changed(s0, s1) < 0.03 && changed(s0, s2) > 0.3 && changed(clean, s0) > 0.3 && changed(clean, clean.map((_, i) => (i % 4 === 3 ? 255 : 128))) === 0, `8 ms on ${f(changed(s0, s1) * 100, 1)}% of the picture has changed, 39 ms on ${f(changed(s0, s2) * 100, 0)}%`);

  const tube = async (h, l) => (await run({ ...TAPE, tapeLines: l }, grey, [1], [0], 320, h))[0];
  const big = await tube(960, 1), flat = await tube(960, 0), small = await tube(360, 1);
  const col = Array.from({ length: 960 }, (_, y) => lum(px(big, 100, y, 320))), spread = Math.max(...col) - Math.min(...col);
  let crest = 0; for (let y = 1; y < 959; y++) if (col[y] > 128 && col[y] >= col[y - 1] && col[y] > col[y + 1]) crest++;
  const smallCol = Array.from({ length: 360 }, (_, y) => lum(px(small, 100, y, 320)));
  check("Tube Lines draws the set's 240 for the same light, and none on a wall too small for them", Math.abs(crest - 240) <= 2 && spread > 60 && Math.abs(mean(big) / mean(flat) - 1) < 0.04 && Math.max(...smallCol) - Math.min(...smallCol) < 4, `${crest} lines, ${f(spread, 0)} levels deep, mean ${f(mean(big), 1)} for ${f(mean(flat), 1)}; at 360 rows ${f(Math.max(...smallCol) - Math.min(...smallCol), 0)} levels`);

  // The app's own half-float chain, on display values and then on the same picture as light: one answer, encoded.
  const both = [];
  for (const m of [{ colorizer: 1 }, { tape: 1, tapeTear: 0, tapeSmear: 1, tapeSnow: 0, tapeLines: 0 }]) both.push(await page.evaluate(async ([m, c]) => [await window.vsig.chainPixel(m, c, false), await window.vsig.chainPixel(m, c.map((v) => v ** 2.2), true)], [m, [0.6, 0.3, 0.1]]));
  check('on Physical light the machines see the picture and hand back light', both.every(([d, l]) => Math.max(...d) > 0.2 && d.every((v, i) => Math.abs(l[i] - v ** 2.2) < 0.012)) && Math.abs(both[1][0][0] - 0.6) < 0.01, both.map(([d, l]) => `${d.map((v) => f(v, 2))} and as light ${l.map((v) => f(v, 2))}`).join('; '));

  // 5
  const cells = (u, v) => [255 * (Math.floor(u * 16) % 2), 255 * (Math.floor(v * 12) % 2), 128 + 100 * Math.sin(u * 40)];
  /* A white bar down the middle, read line by line: how far each line has gone.
     The first build of this dial cut the picture into rectangles, which is a
     file breaking and not a set (the owner, 2026-12-23), so what is held here
     is that no line is far from the one above it. */
  const strut = (u) => (Math.abs(u - 0.5) < 0.05 ? [255, 255, 255] : [0, 0, 0]);
  const lean = (p) => Array.from({ length: H }, (_, y) => { let s = 0, n = 0; for (let x = 0; x < 120; x++) if (lum(px(p, x, y, 120)) > 120) { s += x; n++; } return n ? (s / n + 0.5) / 120 - 0.5 : NaN; });
  const often = Array.from({ length: 16 }, (_, i) => 1 + i * 0.57);
  const gone = []; for (const g of [0.1, 0.4, 1]) gone.push((await run({ glitch: g }, strut, often, undefined, 120)).map(lean));
  const share = gone.map((ps) => mean2(ps.flat().map((o) => (Math.abs(o) > 0.01 ? 1 : 0)))), most = Math.max(...gone[1].flat().map(Math.abs));
  check('Lost Sync leans more of the picture away the higher it is, and leaves the rest where it was', share[0] < 0.1 && share[1] > share[0] + 0.05 && share[1] < 0.5 && share[2] > share[1] * 1.3 && share[2] < 0.95 && most > 0.08, `${share.map((v) => `${f(v * 100, 0)}%`).join(', ')} of the lines gone by a hundredth of the width or more; the furthest at 0.4 is ${f(most)}`);
  const kink = Math.max(...gone[1].concat(gone[2]).map((o) => Math.max(...o.slice(1).map((v, y) => Math.abs(v - o[y]) || 0))));
  // At the top of the dial, twenty frames from each of three places in the show: more whole pictures in one answer than that and the page falls over.
  const films = []; for (const at of [1, 4.7, 9.1]) films.push((await run({ glitch: 1 }, strut, Array.from({ length: 20 }, (_, i) => at + i / 60), undefined, 120)).map(lean));
  const hop = Math.max(...films.flatMap((film) => film.slice(1).map((o, i) => Math.max(...o.map((v, y) => Math.abs(v - film[i][y]) || 0)))));
  check('a break is a curve and not a block: no line far from the one above it, nor from itself a frame ago', !gone.concat(films).flat(2).some(Number.isNaN) && kink > 0.004 && kink < 0.06 && hop > 0.002 && hop < 0.09, `at most ${f(kink)} of the width from line to line and ${f(hop)} a sixtieth of a second on`);
  const wheelOf = (p) => { const n = new Set(); for (let i = 0; i < p.length; i += 4 * 37) { const c = p.slice(i, i + 3); if (Math.max(...c) - Math.min(...c) > 30) n.add(Math.floor(hue(c) / 30)); } return n.size; };
  const red = await run({ glitch: 1 }, () => [170, 70, 60], often.slice(0, 6), undefined, 120), dull = await run({ glitch: 1 }, grey, often.slice(0, 6), undefined, 120);
  const tint = Math.max(...dull.map((p) => { let m = 0; for (let i = 0; i < p.length; i += 4) m = Math.max(m, Math.abs(p[i] - p[i + 1]), Math.abs(p[i + 2] - p[i + 1])); return m; }));
  const spins = red.map(wheelOf);
  check('the hues run round the wheel in a break, and grey has none to lose', Math.max(...spins) >= 9 && wheelOf((await run({}, () => [170, 70, 60]))[0]) === 1 && tint <= 2, `one red comes out as up to ${Math.max(...spins)} of 12 hues; grey is off grey by ${tint} levels at most`);
  // A break shows the blanking between two lines and a ghost; the tape's own lean, with no break, shows neither at the edges.
  const white = () => [255, 255, 255], share2 = (p, a, b) => { let n = 0; for (let i = 0; i < p.length; i += 4) if (p[i] >= a && p[i] <= b) n++; return n / (p.length / 4); };
  const wide = await run({ glitch: 1 }, white, often.slice(0, 6), undefined, 120), twice = await run({ glitch: 1 }, strut, often.slice(0, 6), undefined, 120);
  const bare = Math.max(...wide.map((p) => share2(p, 0, 20))), ghost = Math.max(...twice.map((p) => share2(p, 30, 110)));
  const TORN = { tape: 1, tapeTear: 1, tapeSmear: 1, tapeSnow: 0, tapeLines: 0 }, sides = [0, 0.002].map((g) => run({ ...TORN, glitch: g }, white));
  const [calm, just] = (await Promise.all(sides)).map((r) => r[0].reduce((a, v, i) => (i % 4 === 3 ? a : Math.min(a, v)), 255));
  check('a break brings in the blanking and a ghost, and the tape alone brings neither to the edges', bare > 0.005 && bare < 0.2 && ghost > 0.01 && calm > 200 && just > 200, `black on ${f(bare * 100, 1)}% of a white picture, a ghost on ${f(ghost * 100, 1)}%; the darkest on a torn white one ${calm} without the dial and ${just} as it leaves 0`);

  // 6
  const ALL = { tape: 1, tapeTear: 0.5, tapeRoll: 0.2, tapeSmear: 0.6, tapeSnow: 0.5, tapeLines: 0.5, glitch: 0.4, colorizer: 0.5, raster: 0.7 };
  const [t0, t1, t2] = await run(ALL, cells, [1, 1, 1.05]);
  check('the same moment drawn twice is the same picture, all four up', same(t0, t1) && changed(t0, t2) > 0.05 && mean(t0) > 8, `mean ${f(mean(t0), 0)}; a twentieth of a second on ${f(changed(t0, t2) * 100, 0)}% has changed`);
} finally { await close(); }
console.log(bad ? `\n${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
