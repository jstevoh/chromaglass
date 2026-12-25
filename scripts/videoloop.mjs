#!/usr/bin/env node
/**
 * Video feedback is a camera's loop, and a trip does what its dials say (PLAN 59-19).
 *
 *   npm run videoloop        (the lab, on SwiftShader or a GPU: about five minutes)
 *
 * The plate here is a drawn disc on black, lit for a moment and put out, so
 * that what is on the wall afterwards is the loop's alone. Then:
 *
 *   1. off is off: at 0 the chain builds no loop and hands the picture on, at
 *      1 the app's own chain draws one, and back at 0 lets it go;
 *   2. one trip is one camera move: the disc comes back at the place, the size
 *      and the hue that zoom, turn, slide and hue say, each on its own, and
 *      the key, the contrast, the amount and Physical light do what they say;
 *   3. a trip takes the delay and not a frame: at 30, 60 and 120 frames a
 *      second the same number of trips have been made at the same second
 *      (a delay of whole frames; one between frames takes the nearest step);
 *   4. the half mirror folds in a second view, on the other side, turned;
 *   5. a frame drawn twice is the same frame, and takes no step;
 *   6. it cannot run away: with the gain up for eight seconds no colour fills
 *      the wall, and with it down the trail goes out to black, not to a grey;
 *   7. the maze is the loop's own: forty dots are lit for a fifth of a second
 *      and put out, and blur and peaking make a maze of them, its stripes
 *      twice as wide for twice the blur; with no peaking the same dots make
 *      patches that run together. (The first run asked for one from the camera's noise alone and
 *      got a black wall: the screen's contrast puts out anything that dim, as
 *      a real one does.) And under the maze look's own camera it stays a
 *      maze, its lines running every way: the camera the look first had
 *      combed it into stripes once the tube lagged. And with a liquid left
 *      lit beside it, as the look's is: the camera's automatic gain meters
 *      the liquid with the loop, and the gain and key the look had then,
 *      which make a maze on a bare wall, are starved of one;
 *   8. it does not flicker: no picture comes back. A delay of two steps was
 *      two loops that never met, and the maze look showed two mazes in turn,
 *      thirty times a second, in every film of it. Nothing here had read two
 *      frames running; the tube's lag is what ties them (LOOP_LAG), and the
 *      longest delay comes round as one picture that moves;
 *   9. the loop lives through a change of the canvas's size;
 *  10. it runs on the show's seconds: the app's own clocks, at the slowest
 *      video look's speed, hand it a second a second. It ran on the look's
 *      clock at first, and Howlround's 80 ms was 3.3 s, 1.6 steps a second.
 */
import fs from 'node:fs';
import { build } from 'esbuild';
import { openLab } from './lab.mjs';

let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const W = 320, H = 180;
/** A loop that does nothing: what each check moves one dial of. */
const STILL = { feedback: 1, feedbackZoom: 1, feedbackTurn: 0, feedbackShiftX: 0, feedbackShiftY: 0, feedbackDelay: 0.2, feedbackFocus: 0, feedbackPeaking: 0, feedbackContrast: 0, feedbackGain: 1.02, feedbackHue: 0, feedbackKey: 0.5, feedbackGlass: 0, feedbackGlassTurn: 0, feedbackEdge: 0 };

const { page, close } = await openLab({ entry: 'scripts/videoloop-entry.ts' });
const run = (s, discs, seconds, fps = 30, w = W, h = H, more = {}) =>
  page.evaluate((a) => window.vloop.run(...a), [{ ...STILL, ...s }, discs, seconds, fps, w, h, more]);

/** What is lit: its centre in frame heights from the middle, its area in heights squared, its mean colour. */
const blob = (px, keep = () => true, w = W, h = H) => {
  let n = 0, x = 0, y = 0; const c = [0, 0, 0];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const at = (j * w + i) * 4, u = (i + 0.5 - w / 2) / h, v = (j + 0.5 - h / 2) / h;
    if (Math.max(px[at], px[at + 1], px[at + 2]) < 100 || !keep(u, v)) continue;
    n++; x += u; y += v; for (let k = 0; k < 3; k++) c[k] += px[at + k];
  }
  return { n, x: x / n, y: y / n, area: n / h / h, rgb: c.map((v) => v / n) };
};
const mean = (px) => { let t = 0; for (let i = 0; i < px.length; i += 4) t += Math.max(px[i], px[i + 1], px[i + 2]); return t / (px.length / 4) / 255; };
const hueOf = ([r, g, b]) => Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI;
/** The brightest channel at a place, in frame heights from the middle. */
const spot = (px, x, y) => { const at = (Math.floor((y + 0.5) * H) * W + Math.floor(x * H + W / 2)) * 4; return Math.max(px[at], px[at + 1], px[at + 2]); };
const f = (v, n = 3) => v.toFixed(n);

try {
  // 1
  const o = await page.evaluate(() => window.vloop.off());
  check('at 0 no loop is built and the picture is handed on; at 1 the chain draws one', o.off.cur === 0 && !o.off.loop && o.on.loop && o.on.cur === 1 && !o.after.loop, JSON.stringify(o));

  /*
    2. Lit for less than one trip, then read inside the first trip after: one
    copy, one move. Lit for six steps and read at the sixth of the copy, where
    the tube's lag has let it up to 98% (it was three, which the lag leaves at
    seven eighths: the lag has a line of its own below). The copy starts a
    step before the delay, the tube holding it a step in all.
  */
  const LIT = 0.19, after = 0.34;
  const at = { x: 0.3, y: 0.1, r: 0.1 }, flash = [{ ...at, rgb: [230, 60, 40], from: 0, to: LIT }];
  const plain = blob((await run({}, flash, after)).px);
  check('a still camera gives the disc back where it was', Math.hypot(plain.x - at.x, plain.y - at.y) < 0.006 && Math.abs(plain.area / (Math.PI * at.r ** 2) - 1) < 0.08,
    `at ${f(plain.x)}, ${f(plain.y)}, area ${f(plain.area, 4)} for ${f(Math.PI * at.r ** 2, 4)}`);
  const small = blob((await run({ feedbackZoom: 0.7 }, flash, after)).px);
  check('Loop Zoom at 70% brings it back 70% as far out and 49% the area', Math.hypot(small.x - at.x * 0.7, small.y - at.y * 0.7) < 0.006 && Math.abs(small.area / plain.area - 0.49) < 0.05,
    `at ${f(small.x)}, ${f(small.y)} for ${f(at.x * 0.7)}, ${f(at.y * 0.7)}; area ${f(small.area / plain.area)}`);
  const turned = blob((await run({ feedbackTurn: 90 }, flash, after)).px);
  check('Loop Turn at 90° brings it back a quarter turn round, the same size', Math.hypot(turned.x + at.y, turned.y - at.x) < 0.006 && Math.abs(turned.area / plain.area - 1) < 0.06,
    `at ${f(turned.x)}, ${f(turned.y)} for ${f(-at.y)}, ${f(at.x)}`);
  const slid = blob((await run({ feedbackShiftX: -0.1, feedbackShiftY: 0.05 }, flash, after)).px);
  check('Loop Slide and Loop Lift move it by their share of the frame', Math.hypot(slid.x - (at.x - 0.1 * W / H), slid.y - (at.y + 0.05)) < 0.006, `moved ${f(slid.x - at.x)}, ${f(slid.y - at.y)}`);
  const hued = blob((await run({ feedbackHue: 60 }, flash, after)).px);
  const dh = ((hueOf(hued.rgb) - hueOf(plain.rgb)) % 360 + 360) % 360;
  check('Loop Hue at 60° comes back 60° round the wheel', Math.abs(dh - 60) < 10, `${f(dh, 1)}°`);

  /*
    Loop Edge. A camera zoomed out films the whole screen, and the screen's
    frame comes back smaller inside it on every trip: Mirror Loop's films
    were rectangles inside rectangles. The dial is a lens that vignettes, so
    what comes back is an oval with a soft edge. The plate here is lit all
    over for a moment, so the copy a trip later at Loop Zoom 70% is the
    screen itself (at about 90 of 255 and not the plate's 230: the camera
    closed down on a wall lit all over). At 0 it is a rectangle: as bright by
    its top, by its right side, in its corner and on the way to the corner as
    in the middle, with one hard step, nearly the whole of that, where its
    top is (0.35 of the height from the middle), and one across at its side
    (three quarters of it: the lens is a little softer that way). At 1 it is an oval: dark by
    the top, by the right side, in the corner and seven tenths of the way to
    it, where a box with soft sides would still be lit; as bright as ever
    from the middle to four tenths of the way out; and no step between two
    neighbours down the middle or across it. At a half it is between: seven
    tenths of the way up, where at 1 half the light is gone, it has not yet
    begun to fall, so the dial is a dial and not a switch. Places are shares
    of the way from the copy's middle to its top, its side or its corner.
  */
  const allLit = [{ x: 0, y: 0, r: 3, rgb: [230, 230, 230], from: 0, to: LIT }], Z = 0.7;
  const framed = async (edge) => {
    const px = (await run({ feedbackZoom: Z, feedbackEdge: edge }, allLit, after)).px;
    const b = (x, y) => Math.max(px[(y * W + x) * 4], px[(y * W + x) * 4 + 1], px[(y * W + x) * 4 + 2]);
    let step = 0, stepRow = -1, across = 0;
    for (let y = 1; y < H; y++) { const d = Math.abs(b(W / 2, y) - b(W / 2, y - 1)); if (d > step) { step = d; stepRow = y; } }
    for (let x = 1; x < W; x++) across = Math.max(across, Math.abs(b(x, H / 2) - b(x - 1, H / 2)));
    const up = (share) => spot(px, 0, share * Z / 2), along = (share) => spot(px, share * Z * W / H / 2, 0), diagonal = (share) => spot(px, share * Z * W / H / 2, share * Z / 2);
    return { middle: up(0), near: up(0.4), seven: up(0.7), top: up(0.93), right: along(0.93), corner: diagonal(0.9), slant: diagonal(0.7), step, across, stepAt: Math.abs(stepRow - H / 2) / H };
  };
  const sharp = await framed(0), oval = await framed(1), between = await framed(0.5);
  const flat = (v) => Math.abs(v - sharp.middle) <= 5, dark = (v) => v < 0.12 * sharp.middle;
  check('Loop Edge at 0 gives the screen back with its frame: lit to its top, its side and into its corner, one hard step where its top is',
    sharp.middle > 60 && [sharp.top, sharp.right, sharp.corner, sharp.slant, sharp.seven].every(flat) && sharp.step > 0.8 * sharp.middle && sharp.across > 0.6 * sharp.middle && Math.abs(sharp.stepAt - Z / 2) < 0.02,
    `the middle ${sharp.middle}, by the top ${sharp.top}, by the right side ${sharp.right}, in the corner ${sharp.corner}, seven tenths of the way to it ${sharp.slant}; the steepest step down the middle ${sharp.step} of 255, ${f(sharp.stepAt)} of the height from the middle, and across it ${sharp.across}`);
  check('at 1 it comes back an oval with a soft edge: the top, the side, the corner and the way to it dark, the middle as it was, no step either way',
    Math.abs(oval.middle - sharp.middle) <= 3 && Math.abs(oval.near - sharp.near) <= 3 && [oval.top, oval.right, oval.corner, oval.slant].every(dark) && oval.step < 0.15 * sharp.middle && oval.across < 0.15 * sharp.middle,
    `the middle ${oval.middle}, four tenths out ${oval.near} for ${sharp.near}, by the top ${oval.top}, by the right side ${oval.right}, in the corner ${oval.corner}, seven tenths of the way to it ${oval.slant}; the steepest step ${oval.step} down and ${oval.across} across`);
  check('and at a half it is between the two: seven tenths of the way up is still whole, where at 1 it has lost a third or more, and its top is dim and not yet dark',
    Math.abs(between.seven - sharp.seven) <= 3 && oval.seven < 0.7 * sharp.seven && oval.seven > 0.3 * sharp.seven && between.top < 0.3 * sharp.middle && between.top > oval.top && between.right < 0.3 * sharp.middle,
    `seven tenths up: ${sharp.seven} at 0, ${between.seven} at a half, ${oval.seven} at 1; by the top ${sharp.top}, ${between.top} and ${oval.top}`);

  /*
    Mirror Loop, the look. Its films were the rectangles above (59-19i), and
    the owner chose the look with Loop Edge at 0.6 over the look without it
    on the two films side by side. The line reads the dial off the look list
    and gives the same lit screen back through it, so a look that loses the
    dial (read then as 0, the rectangle), or has it lowered to where the
    frame comes back (below about four tenths, where its top is no longer
    dim), is red here: the
    corner and the way to it dark, the top and the side dim, no hard step
    either way, and the middle as bright as it was. The control is the
    rectangle of the first line above, the same screen with the dial at 0,
    which is what the look drew before.
  */
  const mirror = await page.evaluate(() => window.vloop.look('mirror-loop', [])), rimless = await framed(mirror.feedbackEdge ?? 0);
  check('the Mirror Loop look carries enough Loop Edge to take the frame off its screen: the corner dark, the top and side dim, no hard step',
    mirror.feedbackEdge > 0 && Math.abs(rimless.middle - sharp.middle) <= 3 && Math.abs(rimless.near - sharp.near) <= 3 && dark(rimless.corner) && dark(rimless.slant) && rimless.top < 0.3 * sharp.middle && rimless.right < 0.3 * sharp.middle
      && rimless.step < 0.15 * sharp.middle && rimless.across < 0.15 * sharp.middle && sharp.step > 0.8 * sharp.middle,
    `the look's Loop Edge ${mirror.feedbackEdge}: the middle ${rimless.middle}, four tenths out ${rimless.near}, by the top ${rimless.top}, by the right side ${rimless.right}, in the corner ${rimless.corner}, seven tenths of the way to it ${rimless.slant}; the steepest step ${rimless.step} down and ${rimless.across} across, for ${sharp.step} and ${sharp.across} without it`);

  const wall = (v) => [{ x: 0, y: 0, r: 3, rgb: [v, v, v] }], mid = async (s, d, more) => spot((await run({ feedbackGain: 1, ...s }, d, after, 30, W, H, more)).px, at.x, at.y);
  const dim = await mid({ feedbackKey: -0.5 }, wall(40)), bright = await mid({ feedbackKey: -0.5 }, wall(230)), cut = await mid({ feedbackKey: 1 }, wall(230)), over = await mid({}, wall(230));
  check('Loop Key covers the loop with the bright plate, below 0 with the dark one, and at its end with none', Math.abs(over - 230) < 3 && Math.abs(dim - 40) < 3 && bright < 12 && cut < 12, `wall at key 0.5 ${over}, -0.5 ${bright}, 1 ${cut} for 230; -0.5 ${dim} for 40`);
  const grey = [{ ...at, rgb: [77, 77, 77], from: 0, to: LIT }], soft = await mid({ feedbackKey: 0.2 }, grey), hard = await mid({ feedbackKey: 0.2, feedbackContrast: 1 }, grey);
  check('Loop Contrast darkens what is under the middle', Math.abs(hard / soft - 0.72) < 0.06, `${soft} becomes ${hard}, ${f(hard / soft)} for 0.72`);
  const half = await mid({ feedback: 0.5 }, flash), whole = await mid({}, flash);
  check('Video Feedback at a half lays on half the loop', Math.abs(half / whole - 0.5) < 0.03, `${half} of ${whole}`);
  const light = await mid({}, [{ ...at, rgb: [128, 128, 128], from: 0, to: LIT }], { physical: true });
  check('on Physical light a trip gives the light back', Math.abs(light - 128) < 10, `${light} for 128`);

  // The tube's lag: a disc put out is still there at a half, a quarter, an eighth and a sixteenth on the four steps after (the loop's own copy of it is a trip away). The half is written here, not read from the shader: read from it, a tube that kept nothing passed, and one that kept everything.
  const put = [];
  for (const on of [3, 4, 5, 6]) put.push(spot((await run({ feedbackGain: 1 }, [{ ...at, rgb: [230, 230, 230], from: 0, to: 0.05 }], on / 60, 60)).px, at.x, at.y));
  check('the camera tube keeps half of the last picture at each step', put.length === 4 && put.every((v, i) => Math.abs(v / 230 - 0.5 ** (i + 1)) < 0.03), `${put.join(', ')} of 230 on the four steps after, for 115, 58, 29, 14`);

  // 3
  /*
    Read twice. At 0.65 s the third copy is up. And on the step it first shows,
    three steps before three delays (a trip is read a step early and the tube
    passes on a half at once), it is at an eighth: 230 x (1.06 / 2)^3 = 34. That
    reading holds the trip to its step: one step short and the copy is three
    steps on, near 150; one long and the spot is dark. It is a spot the third
    copy covers and the second does not (0.215 of a height out; the second ends
    at 0.243). With the one late reading a trip a thirtieth short passed, on the
    tail the lag leaves of the copy before.
  */
  const rates = [], early = [];
  for (const fps of [30, 60, 120]) {
    const r = await run({ feedbackZoom: 0.8, feedbackGain: 1.06 }, [{ x: 0.5, y: 0, r: 0.12, rgb: [230, 230, 230], from: 0, to: 0.1 }], 0.65, fps, W, H, { peek: 0.6 - 3 / Math.min(fps, 60) });
    rates.push(blob(r.px).x); early.push(spot(r.early, 0.215, 0));
  }
  check('three trips of 0.2 s are three trips at 30, 60 and 120 frames a second', rates.every((x) => Math.abs(x - 0.5 * 0.8 ** 3) < 0.01) && early.every((v) => Math.abs(v - 34) < 6), `${rates.map((x) => f(x)).join(', ')} for ${f(0.5 * 0.8 ** 3)}; the third copy on its first step ${early.join(', ')} of 255, for 34`);

  // 4
  const glass = (await run({ feedbackGlass: 0.5 }, flash, after)).px;
  const right = blob(glass, (u) => u > 0), left = blob(glass, (u) => u < 0);
  check('Half Mirror folds in the same disc on the other side', Math.hypot(right.x - at.x, right.y - at.y) < 0.006 && Math.hypot(left.x + at.x, left.y - at.y) < 0.006 && Math.abs(left.area / plain.area - 1) < 0.06 && Math.abs(right.area / plain.area - 1) < 0.06,
    `right ${f(right.x)}, left ${f(left.x)}, areas ${right.n} and ${left.n}`);

  const round = blob((await run({ feedbackGlass: 1, feedbackGlassTurn: 90 }, flash, after)).px);
  check('Mirror Turn at 90° turns the mirrored view a quarter round', Math.hypot(round.x - at.y, round.y - at.x) < 0.006, `at ${f(round.x)}, ${f(round.y)} for ${f(at.y)}, ${f(at.x)}`);

  // 5
  const tw = await run({ feedbackPeaking: 1 }, [{ x: 0, y: 0, r: 0.2, rgb: [200, 90, 200] }], 0.5, 30, W, H, { twice: true });
  check('the same moment drawn twice is the same picture and takes no step', tw.again.every((v, i) => v === tw.px[i]) && mean(tw.px) > 0.05 && tw.stepsAgain === tw.steps && tw.stepsLater === tw.steps + 1, `${tw.steps} steps, then ${tw.stepsAgain}, and ${tw.stepsLater} a frame on`);

  // 6
  const seed = [{ x: 0.2, y: 0, r: 0.2, rgb: [255, 200, 120] }];
  const HOT = { feedbackGain: 1.5, feedbackZoom: 1.1, feedbackDelay: 0.05, feedbackTurn: 5 }, hot = [];
  for (const rgb of [[255, 200, 120], [255, 0, 0], [0, 0, 255], [255, 255, 255]]) hot.push(mean((await run(HOT, [{ ...seed[0], rgb }], 8)).px));
  check('with the gain at its top for 8 s no colour fills the wall', hot.every((v) => v > 0.2 && v < 0.75), `orange, red, blue, white: mean ${hot.map((v) => f(v)).join(', ')}`);
  const cold = await run({ feedbackGain: 0.9, feedbackDelay: 0.05 }, [{ ...seed[0], to: 1 }], 5);
  check('with the gain down a trail goes out to black', mean(cold.px) < 0.012 && cold.px.every((v, i) => i % 4 === 3 || v < 12), `mean ${f(mean(cold.px), 4)} four seconds after the disc`);

  // 7. Zero crossings of the brightness along the rows and columns: the stripes' own width.
  const MAZE = { feedbackDelay: 0.03, feedbackPeaking: 1.6, feedbackContrast: 0.7, feedbackGain: 1.2 };
  const stripes = (px, w, h) => {
    const b = (i) => Math.max(px[i], px[i + 1], px[i + 2]);
    let cross = 0, len = 0, lit = 0;
    for (let y = h / 4 | 0; y < h * 0.75; y++) for (let x = w / 4 | 0; x < w * 0.75; x++) {
      const p = (y * w + x) * 4, a = b(p) > 100; if (a) lit++;
      if (a !== (b(p + 4) > 100)) cross++;
      if (a !== (b(p + w * 4) > 100)) cross++;
      len += 2;
    }
    return { period: cross ? 2 * len / cross / h * 720 : Infinity, lit: lit / (len / 2) };
  };
  const dots = Array.from({ length: 40 }, (_, i) => ({ x: ((i * 0.618034) % 1 - 0.5) * 1.7, y: (i + 0.5) / 40 - 0.5, r: 0.035, rgb: [230, 140, 90], from: 0, to: 0.2 }));
  /**
   * How far the lines in a patch all run one way: 0 when they run every way,
   * 1 when they are parallel. The brightness's slopes in a block about 45
   * pixels square (two of the maze's stripes and their gaps; the wall is cut
   * into whole blocks, so no edge of it goes unread), as the share of them
   * along the block's one strongest direction. `oneWay` is the mean over the
   * blocks that have lines in them; `combed` the share of those blocks over
   * 0.7, since a mean hides stripes that are only in one part of the wall;
   * `lined` the share of the blocks that have lines at all. A wall with no
   * lines has no number: it read 1 at first, and a black wall passed for
   * stripes.
   */
  const linesOf = (px, w, h) => {
    const b = (i) => Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    const nx = Math.round(w / 45), ny = Math.round(h / 45), bw = Math.floor(w / nx), bh = Math.floor(h / ny);
    let sum = 0, n = 0, over = 0;
    for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) {
      let xx = 0, yy = 0, xy = 0;
      for (let y = j * bh + 1; y < (j + 1) * bh - 1; y++) for (let x = k * bw + 1; x < (k + 1) * bw - 1; x++) {
        const i = y * w + x, gx = b(i + 1) - b(i - 1), gy = b(i + w) - b(i - w);
        xx += gx * gx; yy += gy * gy; xy += gx * gy;
      }
      if ((xx + yy) / (bw * bh) < 60) continue;   // a block with nothing drawn in it has no direction to speak of
      const c = Math.hypot(xx - yy, 2 * xy) / (xx + yy); sum += c; n++; if (c > 0.7) over++;
    }
    return { oneWay: n ? sum / n : NaN, combed: n ? over / n : NaN, lined: n / (nx * ny) };
  };
  /**
   * The share of what is lit that lies in pieces at least three stripes long
   * (150 lines of 720). A maze's lines run on. Spots, which blur and peaking
   * grow as readily, are one stripe across each, and by every other measure
   * here a wall of them is a maze.
   */
  const longOf = (px, w, h) => {
    const lit = new Uint8Array(w * h), seen = new Uint8Array(w * h), stack = new Int32Array(w * h), least = 150 / 720 * h;
    let all = 0, inLong = 0;
    for (let i = 0; i < w * h; i++) if (Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) > 100) { lit[i] = 1; all++; }
    for (let s = 0; s < w * h; s++) {
      if (!lit[s] || seen[s]) continue;
      let top = 0, n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; stack[top++] = s; seen[s] = 1;
      while (top) {
        const i = stack[--top], x = i % w, y = (i - x) / w; n++;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        for (const j of [x + 1 < w ? i + 1 : -1, x > 0 ? i - 1 : -1, y + 1 < h ? i + w : -1, y > 0 ? i - w : -1]) if (j >= 0 && lit[j] && !seen[j]) { seen[j] = 1; stack[top++] = j; }
      }
      if (Math.max(x1 - x0, y1 - y0) + 1 >= least) inLong += n;
    }
    return all ? inLong / all : NaN;
  };
  /** Everything read off a wall that might be a maze. */
  const wallOf = (px, w = 480, h = 270) => ({ ...stripes(px, w, h), ...linesOf(px, w, h), long: longOf(px, w, h) });
  /** A maze: lines all over the wall, as wide as the blur says, that run on and run every way, no part of it combed. */
  const isMaze = (m) => m.oneWay < 0.45 && m.combed < 0.2 && m.lined > 0.9 && m.long > 0.5 && m.lit > 0.2 && m.lit < 0.8 && m.period > 35 && m.period < 65;
  const says = (m) => `${f(m.oneWay, 2)} of 1 one way, ${f(m.combed * 100, 0)}% of the blocks combed, lines in ${f(m.lined * 100, 0)}% of the wall, ${f(m.long * 100, 0)}% of the light in long pieces, ${f(m.lit * 100, 0)}% lit, a stripe every ${f(m.period, 1)} lines of 720`;
  const mz = async (s) => { const r = await run({ ...MAZE, ...s }, dots, 8, 30, 480, 270, { peek: 0.25 }); return { ...wallOf(r.px), early: stripes(r.early, 480, 270).lit, mean: mean(r.px) }; };
  const fine = await mz({ feedbackFocus: 5 }), wide = await mz({ feedbackFocus: 10 }), none = await mz({ feedbackFocus: 5, feedbackPeaking: 0 });
  check('blur and peaking grow a maze out of forty dots put out eight seconds before', fine.lit > 0.2 && fine.lit < 0.8 && fine.period > 35 && fine.period < 75, `${f(fine.lit * 100, 0)}% lit, a stripe every ${f(fine.period, 1)} lines of 720`);
  check('twice the blur grows it twice as wide', wide.lit > 0.2 && wide.period / fine.period > 1.6 && wide.period / fine.period < 2.5, `${f(wide.period, 1)} for ${f(fine.period, 1)}`);
  // The screen's contrast alone still makes patches, which run together and grow: measured nearly four stripes wide. The first bar here was passed by a wall that had filled with red.
  check('without the peaking the same dots grow patches and no stripes, and do not fill the wall', none.early > 0.05 && none.period > 2.5 * fine.period && none.mean < 0.75, `${f(none.early * 100, 0)}% lit when they went out; at 8 s a crossing every ${f(none.period, 1)}, ${f(none.lit * 100, 0)}% lit, mean ${f(none.mean)}`);

  /*
    The tube's lag has a price, and the maze look paid it in the first film
    made with the lag: stripes streaming out of the middle and no maze, a
    third of the wall black. A picture the camera carries along is blended
    with itself a step behind, which rubs out the lines that lie across the
    way it is carried and leaves the ones along it. So the look's camera was
    slowed until its maze was one, and this reads the look's own dials off
    the look list, so that a retune of the look is what it reads.
    What a maze is, here: lines over nine tenths of the wall, as wide as the
    blur says (a stripe every 35 to 65 lines), in pieces that run on, which
    run every way (under 0.45 of 1 one way: 0.45 is already a fingerprint),
    with under a fifth of its blocks combed. The answers known beforehand:
    drawn stripes are all one way, drawn discs every way and no piece of them
    long, a black wall has no number, and none of those is a maze, nor is
    noise (every way, but a stripe every 11 lines), nor the forty dots
    themselves; stripes over three tenths of a wall of discs do not show in
    the mean and do in the blocks. Of the loop's own: the maze above, whose
    camera is still, runs every way; and the camera the look first had (zoom
    1.012 a trip, turned 0.7°) combs the look's maze. Read eight seconds
    after the dots: at three the lines still run out from the dots they grew
    from (0.45), from six on it holds (0.34 to 0.39 in five readings, at
    the gain and key the look had then; 0.29 at eight with today's). Each
    bar is there because a wall that was no maze passed without it.
  */
  const drawn = (at) => { const px = new Uint8Array(480 * 270 * 4); for (let y = 0; y < 270; y++) for (let x = 0; x < 480; x++) px.fill(Math.round(255 * at(x, y)), (y * 480 + x) * 4, (y * 480 + x) * 4 + 3); return wallOf(px); };
  // The stripes are a sine across a slant, as soft as the loop's own lines: cut hard, a slanted edge is drawn in steps, and the steps' own two directions read 0.78.
  const slant = (x, y) => 0.5 + 0.5 * Math.sin((x * 0.5 + y * 0.866) * Math.PI / 9), disc = (x, y) => (Math.hypot(x % 22 - 11, y % 22 - 11) < 7 ? 1 : 0);
  let roll = 7; const dice = () => (roll = (roll * 1103515245 + 12345) % 2147483648) / 2147483648;
  const bars = drawn(slant), discs = drawn(disc), black = drawn(() => 0), noise = drawn(() => (dice() < 0.5 ? 1 : 0)), part = drawn((x, y) => (x < 144 ? slant(x, y) : disc(x, y)));
  const seeds = drawn((x, y) => (dots.some((o) => Math.hypot(x - 240 - o.x * 270, y - 135 - o.y * 270) < o.r * 270) ? 1 : 0));
  check('the measure of it: drawn stripes run one way, drawn discs every way and in no long piece, a black wall has no number, and neither they nor noise nor the forty dots are a maze',
    bars.oneWay > 0.95 && bars.long > 0.9 && discs.oneWay < 0.05 && discs.long === 0 && discs.lined === 1 && Number.isNaN(black.oneWay) && black.lined === 0 && noise.oneWay < 0.1 && noise.period < 20
      && ![bars, discs, black, noise, seeds].some(isMaze),
    `one way: ${f(bars.oneWay, 2)} the stripes, ${f(discs.oneWay, 2)} the discs, ${f(noise.oneWay, 2)} the noise with a stripe every ${f(noise.period, 0)} lines; in long pieces ${f(bars.long * 100, 0)}% and ${f(discs.long * 100, 0)}%; the dots ${f(seeds.lit * 100, 0)}% lit`);
  check('stripes over three tenths of a wall of discs: the mean does not show them, the share of combed blocks does', part.oneWay < 0.45 && part.combed > 0.2 && !isMaze(part), `${f(part.oneWay, 2)} of 1 one way, ${f(part.combed * 100, 0)}% of the blocks combed`);
  const look = await page.evaluate(() => window.vloop.look('screen-maze'));
  const lines = async (s) => { const r = await run(s, dots, 8, 60, 480, 270); return { ...wallOf(r.px), steps: r.steps }; };
  const own = await lines(look), first = await lines({ ...look, feedbackZoom: 1.012, feedbackTurn: 0.7 });
  check('a still camera\'s maze runs every way', fine.oneWay < 0.3 && fine.lined > 0.9, says(fine));
  check('the maze look\'s own camera leaves it a maze', isMaze(own) && own.steps === 481, `zoom ${look.feedbackZoom} a trip, turned ${look.feedbackTurn}°: ${says(own)}; ${own.steps} steps`);
  check('the camera it first had combs the same maze into stripes', first.oneWay > 0.6 && first.lined > 0.4 && !isMaze(first) && first.steps === 481, `zoom 1.012, turned 0.7°: ${says(first)}`);

  /*
    The dots go out, and a look's liquid does not: every line above reads a
    maze with nothing else on the wall, and the app's film of the look those
    lines passed (2026-12-24) was dots and short dashes, the dark parts empty
    for eleven seconds. The camera's automatic gain meters the whole wall,
    the liquid keyed into it as well, and past a mean of 0.34 of white it
    closes down on all of it at once. A liquid that is most of that by
    itself leaves the maze nothing to grow on.
    So here a liquid stays lit: two half discs at the wall's ends, each 22%
    of it, one bright enough to cover the loop at any key the look has had
    (235 of 255) and one that a key of 0.65 mostly lets in (72% of it) and
    0.75 does not (3%; 190 of 255). That is the house look's range, read
    off eight frames of its app film: keyed at 0.65 the liquid is 0.16 to
    0.39 of white as a mean over the wall, at 0.75 it is 0.08 to 0.23; the
    discs are 0.32 and 0.21. The maze is read in the strip between them,
    where nothing covers it (its lit share and stripe width in the middle
    half of the strip, as on a whole wall).
    The answers known beforehand: the look's own dials must make a maze of
    the strip by the same bars as above. The dials the film had (gain 1.05,
    key 0.65) leave it nearly dark, 9% lit with lines in 58% of it; what is
    left here is a few long lone lines, not the film's dots, so this line
    holds that the maze is starved and not what the starved wall looks like.
    And it is the liquid that starves it: with no liquid the same old dials
    make a maze of the whole wall (0.34 one way, 40% lit, a stripe every 51
    lines), which is asked here too, or a look that had simply stopped
    growing mazes would pass for one starved. (Once, by hand: the liquid
    lit and the camera's gain held open, the old dials made a maze of the
    strip, 54% lit, a stripe every 45.) Measured between and not asked:
    gain 1.5 with key 0.65 a thinner maze (38% lit, a stripe every 55
    lines), gain 1.05 with key 0.75 lines too far apart for one (24% lit, a
    stripe every 88); and with both discs at 235 the look's own dials fail
    too (29% lit, a stripe every 74), so the line holds the look over a
    liquid like its own, about a fifth of white, and not over any liquid.
  */
  const liquid = [{ x: -0.89, y: 0, r: 0.5, rgb: [235, 235, 235] }, { x: 0.89, y: 0, r: 0.5, rgb: [190, 190, 190] }];
  const X0 = 143, X1 = 337;   // 0.36 of the height either side of the middle; the discs end at 0.39
  const under = async (s) => {
    const r = await run(s, [...dots, ...liquid], 8, 60, 480, 270), strip = new Uint8Array((X1 - X0) * 270 * 4);
    for (let y = 0; y < 270; y++) for (let i = 0; i < (X1 - X0) * 4; i++) strip[y * (X1 - X0) * 4 + i] = r.px[(y * 480 + X0) * 4 + i];
    // The discs as the wall shows them, a patch of nine pixels in the middle of each: the channel of it that is brightest, as a mean.
    const disc = (x) => { let t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const at = ((135 + dy) * 480 + x + dx) * 4; t += Math.max(r.px[at], r.px[at + 1], r.px[at + 2]); } return t / 9; };
    return { ...wallOf(strip, X1 - X0, 270), steps: r.steps, bright: disc(40), mid: disc(440) };
  };
  const WAS = { feedbackGain: 1.05, feedbackKey: 0.65 };
  const beside = await under(look), starved = await under({ ...look, ...WAS }), bare = await lines({ ...look, ...WAS });
  check('with a liquid left lit on the wall the maze look still grows a maze beside it', isMaze(beside) && beside.steps === 481 && Math.abs(beside.bright - 235) < 6,
    `gain ${look.feedbackGain}, key ${look.feedbackKey}: ${says(beside)}; the bright disc ${f(beside.bright, 0)} of 255 on the wall`);
  // The second disc at 190, as it is only where the key has let it in: where it has not, the loop is there, at 15 to 242 in six runs.
  check('the gain and key its film had make a maze with no liquid on the wall, and with the liquid lit the camera closes down on it and starves the same maze',
    isMaze(bare) && bare.steps === 481 && !isMaze(starved) && starved.lit < 0.2 && starved.steps === 481 && Math.abs(starved.bright - 235) < 6 && Math.abs(starved.mid - 190) < 6,
    `gain 1.05, key 0.65, no liquid: ${says(bare)}. With it: ${says(starved)}; the discs ${f(starved.bright, 0)} and ${f(starved.mid, 0)} of 255 on the wall`);

  /*
    8. A flicker is a picture that comes back: the next frame differs more than
    a later one does. A picture that moves only ever gets further away. So the
    change of a pixel from one frame to the next (the channel of it that
    changed most, in 255ths, as a mean) may not be over its change to any
    frame two to ten on by more than the noise: over the whole wall, and in
    every block of 20 pixels, since a mean over the wall hid a flicker in a
    thirtieth of it. A loop that had grown its pictures apart read 112 to the
    next and 2 to the one after at two steps of delay, and 39 with 1.5 to the
    eighth at eight; one picture reads 1 and 1.
    The dots cross the wall while they are lit, so that the steps of one trip
    start from different pictures, as they do over a liquid; the camera is
    still, so nothing but the loop's own pictures can differ. Then the same
    with peaking, gain and contrast at their tops; with the dots red and blue
    by turns, which by brightness alone are one picture; with a camera that
    zooms and turns, the one the maze look had when it flickered; and the maze
    look's own dials off the look list, a kick on its peaking. Every run must
    also have taken a step a frame: a wall that had stopped would pass. The
    steps are the loop's clock and not its picture, so where the camera moves
    the picture has to be seen to: a lit wall frozen under a running clock
    changes by nothing to any frame, and nothing is not over nothing.
  */
  const GROW = { feedbackGain: 1.05, feedbackPeaking: 1.44, feedbackContrast: 0.3, feedbackFocus: 4, feedbackKey: 0.75 };
  const TOP = { feedbackGain: 1.5, feedbackPeaking: 2, feedbackContrast: 1, feedbackFocus: 2, feedbackKey: 0.75 };
  const crossing = (fps, tint = () => [230, 140, 90], lit = 0.2) => Array.from({ length: Math.round(fps * lit) }, (_, k) => dots.slice(0, 20).map((o) => ({ ...o, rgb: tint(k), x: o.x + k * 1.2 / fps, y: o.y + k * 0.78 / fps, from: k / fps, to: (k + 1) / fps }))).flat();
  /** The wall's and the worst block's change to the next frame, and the least to a later one. */
  const comesBack = (far) => {
    const least = (rows, k) => Math.min(...rows.slice(1).map((r) => r[k]));
    const wall = { next: far.wall[0], back: Math.min(...far.wall.slice(1)) };
    let block = { next: 0, back: 0, over: -Infinity };
    far.blocks[0].forEach((next, k) => { const back = least(far.blocks, k), over = next - back * 1.25; if (over > block.over) block = { next, back, over }; });
    return { wall, block, on: far.wall.indexOf(wall.back) + 1 };
  };
  // A delay of three steps reads the screen two steps back, and of nine, eight: two loops and eight, were they not tied.
  for (const [name, s, fps, tint, moves] of [
    ['read two steps back, 50 ms at 60 frames a second', { ...GROW, feedbackDelay: 0.05 }, 60],
    ['two steps back at 30 frames a second, 100 ms', { ...GROW, feedbackDelay: 0.1 }, 30],
    ['eight steps back, 0.15 s', { ...GROW, feedbackDelay: 0.15 }, 60],
    ['two steps back, peaking, gain and contrast at their tops', { ...TOP, feedbackDelay: 0.05 }, 60],
    ['eight steps back, the same tops', { ...TOP, feedbackDelay: 0.15 }, 60],
    ['two steps back, the picture red and blue by turns', { ...GROW, feedbackDelay: 0.05 }, 60, (k) => (k % 2 ? [40, 40, 250] : [250, 40, 40])],
    ['33 ms and a camera turning, as the maze look\'s was when it flickered', { ...GROW, feedbackZoom: 1.012, feedbackTurn: 0.7, feedbackHue: 0.6, feedbackDelay: 0.033 }, 60, undefined, true],
    ['the maze look\'s own dials, a kick on its peaking', { ...look, feedbackPeaking: 1.44 }, 60, undefined, true],
  ]) {
    const r = await run(s, crossing(fps, tint), 8, fps, W, H, { tail: 14 }), { wall, block, on } = comesBack(r.far), lit = mean(r.px);
    check(`no flicker, no picture comes back: ${name}`, wall.next < wall.back * 1.25 + 0.5 && block.next < block.back * 1.25 + 1.5 && lit > 0.1 && r.steps === 8 * fps + 1 && (!moves || wall.next > 2),
      `a pixel changes by ${f(wall.next, 1)} to the next frame and by ${f(wall.back, 1)} at the least to one ${on} on; in the worst block ${f(block.next, 1)} and ${f(block.back, 1)}; the wall's mean ${f(lit * 255, 0)} of 255, ${r.steps} steps`);
  }
  /*
    The longest delay is a trip of 24 steps, and within ten frames nothing
    comes back whatever the loop does, so the lines above cannot see it. There
    the trip does come round, which is what a delay is for, and the question is
    whether it comes round as one picture that moves or as 24 shown in turn.
    The dots are lit a whole trip, so every step of it starts different. One
    picture goes away by degrees and comes back by degrees: its change to the
    next frame is a small part of how far it goes (3 of 22, half a trip on).
    Pictures shown in turn are as far from the next as from any (28 of 41).
  */
  const ring = await run({ ...GROW, feedbackDelay: 0.4 }, crossing(60, undefined, 0.4), 24, 60, W, H, { tail: 30, reach: 26 }), far = ring.far.wall, most = Math.max(...far);
  check('the longest delay comes round as one picture that moves, not 24 shown in turn', far[0] < most * 0.25 + 1 && mean(ring.px) > 0.1 && ring.steps === 24 * 60 + 1,
    `a pixel changes by ${f(far[0], 1)} to the next frame, by ${f(most, 1)} at the most to one ${far.indexOf(most) + 1} on, and by ${f(Math.min(...far.slice(20)), 1)} a trip on; the wall's mean ${f(mean(ring.px) * 255, 0)} of 255`);

  // 9
  const rs = await run({ feedbackGain: 1.06 }, [{ ...flash[0], to: 0.4 }], 1, 30, W, H, { resize: { at: 0.5, w: 240, h: 135 } }), kept = blob(rs.px, () => true, 240, 135);
  check('the loop lives through a change of the canvas size', Math.hypot(kept.x - at.x, kept.y - at.y) < 0.008 && Math.abs(kept.area / plain.area - 1) < 0.1, `half a second on: at ${f(kept.x)}, ${f(kept.y)}, area ${f(kept.area / plain.area)} of the one before`);
} finally { await close(); }

// 10. The frame's own clocks (`makeTick`), built as `npm run learn` builds them, a second of frames at the look's own speed.
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const clock = new URL('../node_modules/.cache/videoloop-clock.mjs', import.meta.url);
await build({ entryPoints: [new URL('./videoloop-clock.ts', import.meta.url).pathname], bundle: true, platform: 'node', format: 'esm', logLevel: 'warning', outfile: clock.pathname });
const { slowSecond } = await import(clock.href);
const ck = slowSecond();
const reads = fs.readFileSync(new URL('../src/engine/frame/present.ts', import.meta.url), 'utf8').includes('seconds: wanderClockRef.current')
  && fs.readFileSync(new URL('../src/engine/frame/draw.ts', import.meta.url), 'utf8').includes('post.videoLoop(encoder, view.settings, view.seconds)');
check("the loop reads the show's seconds, on the slowest look too", reads && Math.abs(ck.seconds - 1) < 0.02 && ck.look < 0.2, `a second of frames is ${f(ck.seconds)} s to the loop and ${f(ck.look)} s on ${ck.id}'s own clock`);
console.log(bad ? `\n${bad} failed` : '\nall passed');
process.exit(bad ? 1 : 0);
