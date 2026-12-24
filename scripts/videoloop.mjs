#!/usr/bin/env node
/**
 * Video feedback is a camera's loop, and a trip does what its dials say (PLAN 59-19).
 *
 *   npm run videoloop        (the lab, on SwiftShader or a GPU: about three minutes)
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
 *      a real one does.)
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
const STILL = { feedback: 1, feedbackZoom: 1, feedbackTurn: 0, feedbackShiftX: 0, feedbackShiftY: 0, feedbackDelay: 0.2, feedbackFocus: 0, feedbackPeaking: 0, feedbackContrast: 0, feedbackGain: 1.02, feedbackHue: 0, feedbackKey: 0.5, feedbackGlass: 0, feedbackGlassTurn: 0 };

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
  const mz = async (s) => { const r = await run({ ...MAZE, ...s }, dots, 8, 30, 480, 270, { peek: 0.25 }); return { ...stripes(r.px, 480, 270), early: stripes(r.early, 480, 270).lit, mean: mean(r.px) }; };
  const fine = await mz({ feedbackFocus: 5 }), wide = await mz({ feedbackFocus: 10 }), none = await mz({ feedbackFocus: 5, feedbackPeaking: 0 });
  check('blur and peaking grow a maze out of forty dots put out eight seconds before', fine.lit > 0.2 && fine.lit < 0.8 && fine.period > 35 && fine.period < 75, `${f(fine.lit * 100, 0)}% lit, a stripe every ${f(fine.period, 1)} lines of 720`);
  check('twice the blur grows it twice as wide', wide.lit > 0.2 && wide.period / fine.period > 1.6 && wide.period / fine.period < 2.5, `${f(wide.period, 1)} for ${f(fine.period, 1)}`);
  // The screen's contrast alone still makes patches, which run together and grow: measured nearly four stripes wide. The first bar here was passed by a wall that had filled with red.
  check('without the peaking the same dots grow patches and no stripes, and do not fill the wall', none.early > 0.05 && none.period > 2.5 * fine.period && none.mean < 0.75, `${f(none.early * 100, 0)}% lit when they went out; at 8 s a crossing every ${f(none.period, 1)}, ${f(none.lit * 100, 0)}% lit, mean ${f(none.mean)}`);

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
    by turns, which by brightness alone are one picture; and the maze look's
    own dials, whose camera turns. Every run must also have taken a step a
    frame: a wall that had stopped would pass.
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
  for (const [name, s, fps, tint] of [
    ['read two steps back, 50 ms at 60 frames a second', { ...GROW, feedbackDelay: 0.05 }, 60],
    ['two steps back at 30 frames a second, 100 ms', { ...GROW, feedbackDelay: 0.1 }, 30],
    ['eight steps back, 0.15 s', { ...GROW, feedbackDelay: 0.15 }, 60],
    ['two steps back, peaking, gain and contrast at their tops', { ...TOP, feedbackDelay: 0.05 }, 60],
    ['eight steps back, the same tops', { ...TOP, feedbackDelay: 0.15 }, 60],
    ['two steps back, the picture red and blue by turns', { ...GROW, feedbackDelay: 0.05 }, 60, (k) => (k % 2 ? [40, 40, 250] : [250, 40, 40])],
    ['the maze look, 33 ms and its camera turning', { ...GROW, feedbackZoom: 1.012, feedbackTurn: 0.7, feedbackHue: 0.6, feedbackDelay: 0.033 }, 60],
  ]) {
    const r = await run(s, crossing(fps, tint), 8, fps, W, H, { tail: 14 }), { wall, block, on } = comesBack(r.far), lit = mean(r.px);
    check(`no flicker, no picture comes back: ${name}`, wall.next < wall.back * 1.25 + 0.5 && block.next < block.back * 1.25 + 1.5 && lit > 0.1 && r.steps === 8 * fps + 1,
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
