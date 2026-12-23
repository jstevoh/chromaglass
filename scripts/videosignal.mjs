#!/usr/bin/env node
/**
 * The old video machines do to a picture what the real ones did (PLAN 59-19b).
 *
 *   npm run videosignal        (the lab, on SwiftShader or a GPU: under a minute)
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
 *   5. the glitch slips more of the picture the higher it is, and holds a slip
 *      for a sixth of a second rather than boiling;
 *   6. the same moment drawn twice is the same picture.
 */
import { openLab } from './lab.mjs';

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

  // 3
  const ramp = (u) => { const v = 255 * u; return [v, v, v]; };
  const [wheel] = await run({ colorizer: 1, colorizerBands: 6 }, ramp), hues = [];
  // A step is a colour held for a stretch; the blend between two is a few pixels wide.
  for (let x = 12; x < W; x++) { const p = px(wheel, x, 100), was = px(wheel, x - 12, 100); if (Math.max(...p) - Math.min(...p) > 20 && Math.max(...was) - Math.min(...was) > 20 && away(hue(p), hue(was)) < 2 && !hues.some((q) => away(q, hue(p)) < 8)) hues.push(hue(p)); }
  check('six steps are black and five colours', hues.length === 5 && Math.max(...px(wheel, 4, 100)) < 4, `${hues.length} hues: ${hues.map((v) => f(v, 0)).join(', ')}; the dark end ${px(wheel, 4, 100)}`);
  // Red and blue of one luma: 200 of red is 59.8, and so is 59.8 of grey.
  const [blind] = await run({ colorizer: 1 }, (u) => (u < 0.5 ? [200, 0, 0] : [60, 60, 60]));
  check('two dyes of one brightness come out one colour', px(blind, 100, 100).every((v, i) => Math.abs(v - px(blind, 380, 100)[i]) <= 3) && lum(px(blind, 100, 100)) > 5, `${px(blind, 100, 100)} and ${px(blind, 380, 100)}`);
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
  const plain = Array.from({ length: W * H * 4 }, (_, i) => { const p = i >> 2, q = cells((p % W + 0.5) / W, (Math.floor(p / W) + 0.5) / H); return i % 4 === 3 ? 255 : Math.floor(q[i % 4]); });
  const slip = []; for (const g of [0.1, 0.4, 1]) slip.push(changed((await run({ glitch: g }, cells))[0], plain));
  check('Glitch slips more of the picture the higher it is', slip[0] > 0.005 && slip[0] < 0.15 && slip[1] > slip[0] * 1.8 && slip[2] > slip[1] * 1.5 && slip[2] < 0.9, slip.map((v) => `${f(v * 100, 0)}%`).join(', '));
  const [g0, g1, g2] = await run({ glitch: 0.6 }, cells, [1.01, 1.15, 1.18]);
  check('and holds a slip for a sixth of a second', changed(g0, g1) === 0 && changed(g0, g2) > 0.1, `140 ms on ${f(changed(g0, g1) * 100, 0)}% has moved, 170 ms on ${f(changed(g0, g2) * 100, 0)}%`);

  // 6
  const ALL = { tape: 1, tapeTear: 0.5, tapeRoll: 0.2, tapeSmear: 0.6, tapeSnow: 0.5, tapeLines: 0.5, glitch: 0.4, colorizer: 0.5, raster: 0.7 };
  const [t0, t1, t2] = await run(ALL, cells, [1, 1, 1.05]);
  check('the same moment drawn twice is the same picture, all four up', same(t0, t1) && changed(t0, t2) > 0.05 && mean(t0) > 8, `mean ${f(mean(t0), 0)}; a twentieth of a second on ${f(changed(t0, t2) * 100, 0)}% has changed`);
} finally { await close(); }
console.log(bad ? `\n${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
