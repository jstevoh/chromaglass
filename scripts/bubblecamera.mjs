/**
 * The close-up's bubble: as solid as a bubble is, and as dark round the edge from
 * far off as from near (PLAN 38h-18h, 38h-18i).
 *
 *   npm run bubblecamera                       (every line has to hold)
 *   npm run bubblecamera -- --owed=solid,line  (the red lines that wait for their fix)
 *
 * **solid.** The close-up's camera lays its bubble over the plate at the Bubbles dial's
 * strength, so at the dial's usual 0.2 about half of the plate under it still shows
 * through. A bubble is there or it is not: the dial says how many a look lays and how
 * large, and one bubble laid by hand has to be the same picture at every setting of it.
 * The projector's bubble is already that, and is held here. Pictures that agree with each
 * other could all let the same share of the plate through, so the dark line in clear liquid
 * has to be black as well; and the same bubble has to be solid with the lamp's ground off.
 *
 * **line.** Where the liquid's wall meets the glass a bubble has a dark line, 0.2 mm
 * across. The shader works the wall out at one point of each pixel (and two close by),
 * so where a pixel is wider than the line it mostly steps over it, and the edge comes
 * and goes as the camera moves. A line thinner than a pixel should darken that pixel by
 * the share of it the line covers. What that comes to is not worked out here from any
 * law: the same shot is drawn with sixteen pixels in the place of each one, and their
 * mean is what the one pixel should have been. The light is averaged as light, not as
 * the screen's numbers. What is compared is the mean light of the whole edge, from
 * 0.8 mm inside the rim to 0.6 mm outside it, so a fix may put the line in either of
 * two pixels but may not lose it, draw it wider or draw it darker than it is. The fine
 * picture is the same shader's, so a fix that drew the line fainter would move both: the
 * line's darkest pixel, drawn fine, is held at black.
 *
 * The pictures are small, so a pixel is about what it is on a phone's window with the
 * camera at its widest. The zoom moves in each line, and so does the bubble: one
 * that a fix was tuned to would miss the others.
 *
 * Bubble Glow and Bubble Tint are at 0: both belong to the projector and the liquid,
 * and what is measured is the camera's wall.
 */
import { openLab } from './lab.mjs';

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const CAN_OWE = ['solid', 'line'];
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

/** Bubble radius in mm and the camera's zoom, for the line. */
const EDGES = [[3, 1.6], [3, 4], [6, 3]];
/** The small picture's side in pixels, and how many of the fine one's stand along each of its pixels. */
const SIZE = 128; const FINE = 4;
/** How far the edge's mean light may be from what it should be, and how far any one pixel may move with the Bubbles dial, as shares of the lamp. */
const NEAR = 0.025; const SAME = 0.02;

const { page, close } = await openLab();
const read = await page.evaluate(async ({ EDGES, SIZE, FINE }) => {
  const DISH = 200;
  const lin = (v) => (v / 255) ** 2.2;
  const LOOK = { lampGround: 1, saturationBoost: 1, bubbleGlow: 0, bubbleTint: 0, iridescence: 0, layerCount: 1 };
  /** One shot, green as light, `fine` pixels averaged into one along each side. */
  const shot = async (zoom, bubbles, fine = 1, macroAmount = 1, lampGround = 1) => {
    const side = SIZE * fine;
    const p = await lab.render(side, { ...LOOK, lampGround }, { zoom, cx: 0.5, cy: 0.5, view: true, macroAmount, bubbles, keepPlate: true });
    const out = new Array(SIZE * SIZE).fill(0);
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) out[Math.floor(y / fine) * SIZE + Math.floor(x / fine)] += lin(p[4 * (y * side + x) + 1]) / (fine * fine);
    return out;
  };
  /** The mean light between two radii in mm. */
  const ring = (pic, zoom, from, to) => {
    const ppm = (SIZE * zoom * 1.5) / DISH; let s = 0; let n = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const r = Math.hypot(x + 0.5 - SIZE / 2, y + 0.5 - SIZE / 2) / ppm;
      if (r >= from && r < to) { s += pic[y * SIZE + x]; n += 1; }
    }
    return s / n;
  };
  const worst = (a, b) => a.reduce((w, v, i) => Math.max(w, Math.abs(v - b[i])), 0);
  const lay = async (mm) => {
    lab.solver().setBubbles(new Float32Array([0.5, 0.5, mm / DISH, 1]), 1, new Float32Array([0, 0, 1, 0]));
    await lab.step(2, { bubbleClear: 1 });
  };
  /** The darkest single pixel of the edge of a 3 mm bubble, drawn fine. */
  const darkest = async () => {
    const side = SIZE * FINE; const ppm = (side * 4 * 1.5) / DISH; let least = 1;
    const p = await lab.render(side, LOOK, { zoom: 4, cx: 0.5, cy: 0.5, view: true, macroAmount: 1, bubbles: 1, keepPlate: true });
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const r = Math.hypot(x + 0.5 - side / 2, y + 0.5 - side / 2) / ppm;
      if (r >= 2.2 && r < 3.1) least = Math.min(least, lin(p[4 * (y * side + x) + 1]));
    }
    return least;
  };
  const dials = async (macro) => {
    const full = await shot(4, 1, 1, macro);
    return { low: worst(await shot(4, 0.2, 1, macro), full), high: worst(await shot(4, 0.7, 1, macro), full), window: ring(full, 4, 0, 1.5), edge: ring(full, 4, 2.2, 3.6), none: worst(await shot(4, 0, 1, macro), full) };
  };
  const out = { edges: [] };
  await lab.create(256); await lab.step(2); await lay(3);
  out.clear = await dials(1); out.clearLine = await darkest();
  await lab.create(256); lab.dyeDisc(0.5, 0.5, 0.45, [0.4, 0.3, 0.15], 0.6); lab.flush(); await lab.step(2); await lay(3);
  out.dyed = await dials(1); out.wall = await dials(0); out.dyedLine = await darkest();
  out.ground = worst(await shot(4, 0.2, 1, 1, 0), await shot(4, 1, 1, 1, 0));
  let laid = 3;
  for (const [mm, zoom] of EDGES) {
    if (mm !== laid) { await lay(mm); laid = mm; }
    const one = await shot(zoom, 1); const fine = await shot(zoom, 1, FINE);
    out.edges.push({ mm, zoom, got: ring(one, zoom, mm - 0.8, mm + 0.6), want: ring(fine, zoom, mm - 0.8, mm + 0.6),
      window: [ring(one, zoom, 0, mm * 0.5), ring(fine, zoom, 0, mm * 0.5)], beside: [ring(one, zoom, mm + 2, mm + 4), ring(fine, zoom, mm + 2, mm + 4)] });
  }
  return out;
}, { EDGES, SIZE, FINE });
await close();
const n = (v) => v.toFixed(3);

// The picture has a bubble in it: every line below compares pictures, and two empty ones agree.
check('the close-up draws the bubble: a clear window in the dye, and nothing where the dial is at 0', read.dyed.window > 0.85 && read.dyed.none > 0.3 && read.clear.none > 0.15,
  `the window is ${n(read.dyed.window)} of the lamp, and with the bubble left out the picture moves by up to ${n(read.dyed.none)} in dye and ${n(read.clear.none)} in clear liquid`);
check('on the wall one bubble is the same bubble at every setting of Bubbles', Math.max(read.wall.low, read.wall.high) < SAME && read.wall.none > 0.4,
  `no pixel moves by more than ${n(read.wall.low)} at 0.2 and ${n(read.wall.high)} at 0.7, against the dial at 1`);
check('the edge has its dark line, black where it is drawn fine', read.dyedLine < 0.02, `the darkest pixel of it in dye is ${n(read.dyedLine)} of the lamp`);
{
  const all = [read.dyed.low, read.dyed.high, read.clear.low, read.clear.high];
  owedCheck('solid', 'and in the close-up, in dye, in clear liquid and with the lamp\'s ground off: a bubble is there or it is not (38h-18h)', Math.max(...all, read.ground) < SAME && read.clearLine < 0.02,
    all[0] > 0.12 && all[2] > 0.12 && all[1] < all[0] && all[3] < all[2] && all[0] < 0.6 && all[2] < 0.6 && read.ground > 0.3 && read.clearLine > 0.03,
    `a pixel moves by up to ${n(all[0])} at 0.2 and ${n(all[1])} at 0.7 in dye, ${n(all[2])} and ${n(all[3])} in clear liquid, ${n(read.ground)} at 0.2 with the ground off, and it should be under ${SAME}; the darkest pixel of the line in clear liquid is ${n(read.clearLine)}, and it should be black`);
}
check('away from the edge a pixel is the mean of the sixteen it stands for', read.edges.every((e) => Math.abs(e.window[0] - e.window[1]) < NEAR && Math.abs(e.beside[0] - e.beside[1]) < NEAR),
  read.edges.map((e) => `${e.mm} mm at zoom ${e.zoom}: window ${n(e.window[0])} and ${n(e.window[1])}, liquid ${n(e.beside[0])} and ${n(e.beside[1])}`).join('; '));
owedCheck('line', 'and so it is on the bubble\'s edge, where the dark line is thinner than a pixel (38h-18i)', read.edges.every((e) => Math.abs(e.got - e.want) < NEAR),
  read.edges.every((e) => e.got - e.want > NEAR && e.got - e.want < 0.14),
  read.edges.map((e) => `${e.mm} mm at zoom ${e.zoom}: the edge is ${n(e.got)} of the lamp, and should be ${n(e.want)}`).join('; '));

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
