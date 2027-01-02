/**
 * A bubble in the front plate, over a back plate with dye in it: the back plate's
 * dye has to show through the bubble (PLAN 38h-16cg).
 *
 *   npm run bubbleback                        (every line has to hold)
 *   npm run bubbleback -- --owed=stack,close  (the red lines that wait for their fix)
 *
 * Two dishes stand one on the other on one lamp, as a show stacks them, and each is a
 * filter: what reaches the wall is the lamp times what the front lets through times
 * what the back lets through. A bubble that presses both glasses of the front dish
 * leaves no dye in its middle, so there the front lets everything through but the
 * reflections of its two faces of air. The back dish knows nothing of that bubble.
 * Its dye is as deep under it as beside it, so the window has to be the back dye's
 * own color, a little dimmer.
 *
 * The plate draws the bubbles last, over the finished picture of both dishes, and
 * draws each window afresh from the bare lamp. So the window came out white over a
 * dyed back plate: a hole punched through both dishes, 0.96 of the lamp in red where
 * the back's dye lets a tenth of it by. The close-up, whose camera draws its own bubble
 * over part of the picture, does the same by less (0.71). Two Projectors is right already,
 * and is held: there the front's beam is added to the back's, so the window is the
 * front's bare lamp plus what the back's beam brings through its dye.
 *
 * No law of the plate's is copied here. What the window should be is read from the
 * front dish drawn alone, in the same liquid: how much of the lamp the bubble's window
 * lets by, and what the back's dye lets by at the place the back dish shows under it. On one
 * lamp the window is the product of the two, and with two it is their mean, each beam
 * being half the light. The front has dye of its own round the bubble, of another color,
 * so a window that shows the front's dye, or both, is as wrong as a white one.
 *
 * The back's dye ends in a straight-looking edge right under the middle of the bubble, so
 * one half of the window has dye behind it and the other has none, and each half is read by
 * itself. A plate that took the back's light once, at the bubble's middle, and painted the
 * whole window with it would be right about an even dye and wrong about every pattern.
 *
 * And the bubble has to be there still: its dark ring stands round the window. A plate
 * that left the bubble out would pass on color alone, since the front's dye really is
 * gone from under it.
 *
 * Beside the bubble there is one more light to hold. With Bubble Glow up the lens is
 * focused past the liquid, and what the front bubble's rim bends aside lands on the dye
 * round it. That light has crossed the back dish too, wherever it lands. The plate worked
 * out how much dye it met from the finished picture, both dishes' at once, and let it off
 * most of the back's as well as most of the front's, so a red-tinged halo stood round a
 * front bubble over a dyed back dish: 0.19 of the lamp in red where the two dishes let 0.11
 * by, and no line above could see it, since they all draw the bubble in focus. So both
 * are drawn again with the dial at its end, and the pair has to gain what the front gained.
 *
 * The lab draws the same dish twice, the second one turned half round its middle, so
 * the back's dye is laid across the middle from the bubble, and what stands on the left
 * of the window is what the dish has on the right of the place across.
 */
import { openLab } from './lab.mjs';

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const IDS = ['stack', 'beams', 'close'];
/** Two Projectors is right already, so it cannot be owed. */
const CAN_OWE = ['stack', 'close'];
for (const id of owed) if (!CAN_OWE.includes(id)) { console.error(`no owed line is called "${id}" (${CAN_OWE.join(', ')})`); process.exit(2); }

let passed = 0; let failed = 0; let waiting = 0;
const check = (name, ok, detail) => {
  if (ok) passed += 1; else failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) { check(name, ok, detail); return; }
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; it misses in a way the owed fault does not`);
  else { waiting += 1; console.log(`  owed ${name} — ${detail}`); }
};

const DISH = 200;
/** The bubble: 8 mm in radius, pressed on both glasses, and the place across the middle where the back's dye is laid. */
const BUBBLE = { u: 0.42, v: 0.5, mm: 8 };
const ACROSS = 1 - BUBBLE.u;
/** The two dyes: the front's takes the blue, the back's the red. Both are weak enough that no channel is near black. */
const FRONT = [0.05, 0.12, 0.45];
const BACK = [0.4, 0.12, 0.04];
/** How far the back's dye is laid past the place across, so that its edge crosses the bubble's middle: its own radius. The front's is smaller. */
const DISC = 0.12;
/** How far a window may be from what it should be, as a share of the light, in any channel. The close-up's camera is softer, and carries the edge of the back's dye further into the half that is read. */
const NEAR = 0.03; const NEAR_CLOSE = 0.05;

const { page, close } = await openLab();
const read = await page.evaluate(async ({ DISH, BUBBLE, ACROSS, FRONT, BACK, DISC }) => {
  const SIZE = 160; const ZOOM = 2;
  const lin = (v) => (v / 255) ** 2.2;
  const pxPerMm = (SIZE * ZOOM * 1.5) / DISH;
  const LOOK = { lampGround: 1, saturationBoost: 1, bubbleGlow: 0, bubbleTint: 0, iridescence: 0, twoProjectors: 0, layerCount: 1 };
  const BOTH = { backPlate: true, backRotation: Math.PI };
  const shot = async (set, cam) => {
    const p = await lab.render(SIZE, { ...LOOK, ...set },
      { zoom: ZOOM, view: true, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0.8, keepPlate: true, ...cam });
    /** The mean linear light where `where(r)` holds, r in mm from the place `u` along the middle line; `side` -1 or 1 takes only what is left or right of it, `clear` mm clear of the line, where the dye's edge fades. */
    const mean = (where, u = BUBBLE.u, side = 0, clear = 3.2) => {
      const s = [0, 0, 0]; let n = 0;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const dx = (x + 0.5 - SIZE / 2) / pxPerMm - (u - 0.5) * DISH; const r = Math.hypot(dx, (y + 0.5 - SIZE / 2) / pxPerMm);
        if (!where(r) || (side && dx * side < clear)) continue;
        for (let c = 0; c < 3; c++) s[c] += lin(p[4 * (y * SIZE + x) + c]);
        n += 1;
      }
      return s.map((v) => v / n);
    };
    /** The left half and the right half, the second dish's own given in the order it shows them, turned round. */
    const halves = (where, u = BUBBLE.u, clear) => (u === ACROSS ? [1, -1] : [-1, 1]).flatMap((side) => mean(where, u, side, clear));
    const middle = (r) => r < BUBBLE.mm * 0.7; const round = (r) => r > BUBBLE.mm + 2 && r < BUBBLE.mm + 4;
    // The ring: the darkest half-millimeter annulus from the middle out to just past the rim, on the half with no dye behind it.
    let ring = 1;
    for (let r0 = BUBBLE.mm * 0.6; r0 < BUBBLE.mm * 1.05; r0 += 0.25) ring = Math.min(ring, Math.max(...mean((r) => r >= r0 && r < r0 + 0.5, BUBBLE.u, 1, 1)));
    return { p, window: halves(middle), beside: halves(round, BUBBLE.u, 8), across: halves(middle, ACROSS), acrossBeside: halves(round, ACROSS, 8), ring };
  };
  /**
   * The light just outside the rim, over the back's dye: what the two dishes show there with the dial up, and what
   * they should. The dial changes the front's light alone, so whatever it does to the front's own picture it does to
   * the two dishes' as well: the pair in focus, times what the front gained. Pixel by pixel, because the dyes are
   * grained and fall off here. (The front's picture times the back's is the same thing where the dye is even, but
   * by its edge the pair stands up to a fifth over that product in focus too, and this is a line about the halo.)
   */
  const halo = ({ both, bothUp, front, frontUp }) => {
    const sum = { got: [0, 0, 0], want: [0, 0, 0], was: [0, 0, 0], up: [0, 0, 0] }; let n = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const dx = (x + 0.5 - SIZE / 2) / pxPerMm - (BUBBLE.u - 0.5) * DISH; const r = Math.hypot(dx, (y + 0.5 - SIZE / 2) / pxPerMm);
      if (r < BUBBLE.mm + 0.5 || r > BUBBLE.mm + 1.5 || dx > -3.2) continue;
      for (let c = 0; c < 3; c++) {
        const i = 4 * (y * SIZE + x) + c; const f0 = lin(front[i]); const f1 = lin(frontUp[i]);
        sum.got[c] += lin(bothUp[i]); sum.want[c] += (lin(both[i]) * f1) / Math.max(f0, 1e-3); sum.was[c] += f0; sum.up[c] += f1;
      }
      n += 1;
    }
    return Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, v.map((t) => t / n)]));
  };
  await lab.create(256);
  lab.dyeDisc(ACROSS + DISC, 0.5, DISC, BACK, 0.9); lab.dyeDisc(BUBBLE.u, 0.5, 0.075, FRONT, 0.9); lab.flush(); await lab.step(2);
  lab.solver().setBubbles(new Float32Array([BUBBLE.u, BUBBLE.v, BUBBLE.mm / DISH, 1]), 1, new Float32Array([0, 0, 1, 0]));
  await lab.step(2, { bubbleClear: 1 });
  const front = await shot({}, {}); const both = await shot({ layerCount: 2 }, BOTH);
  const frontUp = await shot({ bubbleGlow: 1 }, {}); const bothUp = await shot({ layerCount: 2, bubbleGlow: 1 }, BOTH);
  const bare = ({ p, ...rest }) => rest;
  return {
    halo: halo({ both: both.p, bothUp: bothUp.p, front: front.p, frontUp: frontUp.p }),
    one: bare(front), oneClose: bare(await shot({}, { macroAmount: 1 })),
    stack: bare(both), beams: bare(await shot({ layerCount: 2, twoProjectors: 1 }, BOTH)), close: bare(await shot({ layerCount: 2 }, { ...BOTH, macroAmount: 1 })),
  };
}, { DISH, BUBBLE, ACROSS, FRONT, BACK, DISC });
await close();
const f = (a) => [a.slice(0, 3), a.slice(3)].map((h) => h.map((v) => v.toFixed(2)).join(' ')).join(' | ');
const off = (a, b) => Math.max(...a.map((v, c) => Math.abs(v - b[c])));
const NAMES = {
  stack: 'the back dish\'s dye shows through a bubble of the front dish (38h-16cg)',
  beams: 'and with Two Projectors, where the front\'s bare lamp is added to it',
  close: 'and in the close-up, whose camera draws its own bubble (38h-16cg)',
};

check('one dish: a bubble pressed on both glasses is a window of bare lamp in the dye', Math.min(...read.one.window) > 0.9 && read.one.beside[2] < 0.2,
  `${f(read.one.window)} of the lamp in red, green and blue, ${f(read.one.beside)} beside it`);
{
  // Beside the bubble both dishes filter the lamp, so the light there is the product of the two dyes' own.
  const want = read.one.beside.map((v, c) => v * read.one.acrossBeside[c]);
  check('two dishes: beside the bubble the light has gone through both dyes', off(read.stack.beside, want) < NEAR, `${f(read.stack.beside)}, and one dye times the other is ${f(want)}`);
}
const WANT = {
  stack: read.one.window.map((v, c) => v * read.one.across[c]),
  beams: read.one.window.map((v, c) => (v + read.one.across[c]) / 2),
  close: read.oneClose.window.map((v, c) => v * read.oneClose.across[c]),
};
/** What the two faults read today, on the half with dye behind it; the other half is right already. */
const TODAY = { stack: read.one.window.slice(0, 3), close: [0.76, 0.91, 0.93] };
// Every value above is built on these two, so an empty picture or a back dish with no dye in it may not pass for one that agrees.
check('the back dish has its dye on the left of the bubble and none on the right, and the close-up\'s own window is clear',
  [read.one, read.oneClose].every((s) => s.across[0] < 0.2 && Math.min(...s.across.slice(3)) > 0.85 && Math.min(...s.window) > 0.85),
  `${f(read.one.across)} of the lamp, and ${f(read.oneClose.across)} in the close-up, whose window is ${f(read.oneClose.window)}`);
for (const id of IDS) {
  const got = read[id].window; const want = WANT[id];
  owedCheck(id, NAMES[id], off(got, want) < (id === 'close' ? NEAR_CLOSE : NEAR), id in TODAY && off(got, [...TODAY[id], ...want.slice(3)]) < 0.05, `the window is ${f(got)}, and it should be ${f(want)}`);
}
check('and the bubble is still drawn: on its clear half the dark ring is as dark as with one dish, in the close-up too',
  read.one.ring < 0.25 && read.oneClose.ring < 0.8 && Math.abs(read.stack.ring - read.one.ring) < 0.03 && Math.abs(read.close.ring - read.oneClose.ring) < 0.03,
  `${read.stack.ring.toFixed(3)} and ${read.one.ring.toFixed(3)}, and ${read.close.ring.toFixed(3)} and ${read.oneClose.ring.toFixed(3)} in the close-up`);
{
  // The dial has to have thrown light there at all, or two pictures in focus would agree about nothing.
  const { got, want, was, up } = read.halo; const three = (a) => a.map((v) => v.toFixed(3)).join(' ');
  check('with Bubble Glow up, the light a front bubble throws beside itself has gone through the back dye too', off(got, want) < NEAR && up[2] - was[2] > 0.05,
    `${three(got)} just outside the rim, and it should be ${three(want)}; the front alone goes from ${was[2].toFixed(3)} to ${up[2].toFixed(3)} in blue as the dial goes up`);
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
