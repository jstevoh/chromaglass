#!/usr/bin/env node
/**
 * Whether the fine detail of an out-of-focus layer goes out of focus with it (PLAN 38q-2e).
 *
 *   PW_WEBGPU=1 npm run closeupdetail
 *   PW_WEBGPU=1 npm run closeupdetail -- --owed=grain,lacing,cells     (while it is not built)
 *
 * In the closeup, with a camera lens picked, a layer off the focal plane is averaged over the lens's
 * disc (PLAN 38q-2, `npm run stillcloseup` part 5). But only the dye is. The pigment's grain, the paint
 * cells and the lacing are drawn afterwards at the pixel itself, so a back plate a macro lens has
 * melted to a wash still carries a crisp speckle and hair-thin dark threads on top of it. In a real
 * photograph they are in the same liquid, at the same depth, so they melt with it.
 *
 * What is measured. One patch of dye is rendered with one kind of detail and without it, sharp (Depth
 * at 0) and then out of focus. The difference the detail makes to the sharp picture, spread over the
 * lens's disc as light, is the difference it should make to the blurred one: the disc's own radius is
 * worked out here from the thin lens, not read from the code. What is printed is how much of the
 * detail that should have gone is still there: 1 is a detail wholly sharp, 0 is one that melted by the
 * law. The dye's own blur drops out, because it is in both pictures of the pair.
 *
 * Both layers are asked: the back plate, 3.75 mm down, at f/1.4, and the front one 1 mm off focus at
 * the same stop. A lens moves light about and loses none, so what the disc should leave is asked for
 * as well: how much of the blurred detail, the shape worked out here, is in the picture. Faded instead
 * of blurred, detail is gone in the right amount and that part of it is gone too. A fade to 0.45 of the
 * sharp detail is worked out and judged beside each, and has to fail.
 *
 * True today and held: the detail is there to be lost (levels), the pictures are not clipped where it
 * is read, and with the front layer on the focal plane its detail does not move at all when the lens
 * opens, so blurring everything is not a pass either.
 *
 * Not asked, and said so: Macro Relief and Edge Relief, which are already smooth at this scale (a disc
 * takes 0.4 to 2.7 levels off them), and the film's colours, the beads and the bubbles, which need a
 * scene of their own.
 */
import { openLab } from './lab.mjs';

const IDS = ['grain', 'lacing', 'cells'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, the detail left wholly sharp. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

const N = 256, SIZE = 384, ZOOM = 6, X = 0.47, BACK = 0.05;
/*
  The disc's radius in pixels, from the thin lens: a sheet dz off the focal plane spreads over
  0.5 dz m / (F (1 + m)) of plate, with m the 36 mm sensor over the plate the frame holds (0.2 m over
  1.5 zooms). At f/1.4 that is 14.3 px for the back plate (Back Depth 0.05 of 75 mm, seen from the
  middle of the front one's 2 mm gap) and 3.8 px for the front one with Focus at the top of the gap.
*/
const M = (0.036 * 1.5 * ZOOM) / 0.2;
const discPx = (dz) => (((0.5 * dz * M) / (1.4 * (1 + M))) / 0.2) * 1.5 * ZOOM * SIZE;
const CASES = [
  { name: 'the back plate', side: 1, focus: 0.5, r: discPx(BACK * 0.075) },
  { name: 'the front layer', side: -1, focus: 1, r: discPx(0.001) },
];
/*
  How much of the detail may be left. Wholly sharp reads 0.98 to 1.17. A trial fix that evaluated each
  detail at the disc's own taps and averaged them as light read 0.32 to 0.41 for the cells and the
  lacing and 0.56 to 0.65 for the grain, which is finer than the taps are apart.
*/
const BAR = 0.7;
/** How much of what the disc leaves must be there: 1 is all of it. */
const STAYS = 0.75, FADE = 0.45;
const DETAIL = { grain: { granulation: 1 }, lacing: { macroLacing: 1 }, cells: { macroCells: 0.25 } };

const { page, close } = await openLab();
let out;
try {
  out = await page.evaluate(async ({ N, SIZE, ZOOM, X, BACK, CASES, DETAIL, FADE }) => {
    await lab.create(N);
    // One wide pale pour with seven small dense drops in it, off centre: the back plate is turned half
    // round, so the two layers' patches lie side by side and each is read alone.
    let q = 99; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    lab.dyeDisc(X, 0.5, 0.026, [0.45, 0.3, 0.2], 0.7);
    for (let i = 0; i < 7; i++) {
      const a = rnd() * 6.283, d = 0.016 * Math.sqrt(rnd());
      lab.dyeDisc(X + d * Math.cos(a), 0.5 + d * Math.sin(a), 0.004 + 0.003 * rnd(), [0, 1, 2].map(() => 0.15 + 0.6 * rnd()), 1.5);
    }
    lab.flush(); await lab.step(2);
    const base = { saturationBoost: 1, granulation: 0, boundaryContrast: 0, edgeRelief: 0, macroRelief: 0, beads: 0, lacing: 0, cells: 0, glossiness: 0, microDroplets: 0, thinFilm: 0, lampWarmth: 0, dishVignette: 0, lampHotspot: 0, lightModel: 0, macroCells: 0, macroGrain: 0, macroLacing: 0, lampGround: 1, macroMode: true, backDepth: BACK, layerCount: 2, projectorFocus: 0.5 };
    const cam = { time: 3, zoom: ZOOM, macroAmount: 1, cx: 0.5, cy: 0.5, backPlate: true, backRotation: Math.PI, cameraLens: 'macro_1_1', grain: true };
    const shot = async (s) => new Uint8ClampedArray(await lab.render(SIZE, { ...base, ...s }, cam));
    const LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
    const cy = SIZE / 2, mid = (side) => SIZE / 2 + side * (0.5 - X) * 1.5 * ZOOM * SIZE;
    const each = (side, f) => { for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (Math.hypot(x + 0.5 - mid(side), y + 0.5 - cy) < 45) f(4 * (y * SIZE + x)); };
    const overDisc = (sharp, r, side) => {
      const o = [], w = Math.ceil(r), m = new Float32Array(sharp.length);
      for (let dy = -w; dy <= w; dy++) for (let dx = -w; dx <= w; dx++) if (dx * dx + dy * dy <= r * r) o.push(4 * (dy * SIZE + dx));
      each(side, (k) => { for (let c = 0; c < 3; c++) { let a = 0; for (const j of o) a += LIN[sharp[k + j + c]]; m[k + c] = 255 * (a / o.length) ** (1 / 2.2); } });
      return m;
    };
    const sharp = {}, soft = CASES.map(() => ({}));
    for (const [id, s] of Object.entries({ none: {}, ...DETAIL })) {
      sharp[id] = await shot({ ...s, macroDepth: 0 });
      for (let i = 0; i < CASES.length; i++) soft[i][id] = await shot({ ...s, macroDepth: 1, projectorFocus: CASES[i].focus });
    }
    const rows = [];
    CASES.forEach(({ r, side }, i) => {
      const bare = overDisc(sharp.none, r, side);
      for (const id of Object.keys(DETAIL)) {
        const want = overDisc(sharp[id], r, side);
        let left = 0, go = 0, gone = 0, size = 0, moved = 0, clipped = 0, n = 0, on = 0, faded = 0, fadedOn = 0, ww = 0;
        each(side, (k) => {
          if (Math.max(sharp[id][k], sharp[id][k + 1], sharp[id][k + 2]) > 253) clipped++;
          for (let c = 0; c < 3; c++) {
            const w = want[k + c] - bare[k + c], raw = sharp[id][k + c] - sharp.none[k + c];
            const now = soft[i][id][k + c] - soft[i].none[k + c];
            on += now * w; fadedOn += FADE * raw * w; ww += w * w; faded += Math.abs(FADE * raw - w);
            left += Math.abs(now - w); go += Math.abs(raw - w); gone += Math.abs(w); size += Math.abs(raw); n++;
          }
        });
        // The front layer on the focal plane: its own picture at f/1.4, Focus in the middle, is the back plate's case.
        if (i === 1) each(side, (k) => { for (let c = 0; c < 3; c++) moved += Math.abs(soft[0][id][k + c] - sharp[id][k + c]); });
        rows.push({ i, id, share: left / go, stays: on / ww, faded: faded / go, fadedStays: fadedOn / ww, go: go / n, gone: gone / go, size: size / n, moved: moved / n, clipped: clipped / (n / 3) });
      }
    });
    return rows;
  }, { N, SIZE, ZOOM, X, BACK, CASES, DETAIL, FADE });
} finally { await close(); }

const lv = (v) => v.toFixed(2);
console.log(`\nThe lens's disc in pixels: ${CASES.map((c) => `${c.name} ${lv(c.r)}`).join(', ')}`);
for (const { i, id, share, stays, faded, fadedStays, go, gone, size, moved, clipped } of out) {
  const on = CASES[i].name;
  // Said first, so that a share of next to nothing is never read. The cells are asked for at a quarter
  // because at 1 their bright rims run past white, and past white a picture no longer says how much
  // light there was to spread.
  check(`${id} on ${on}: there is detail for the lens to take, and none of it is past white`, size > 1 && go > 0.6 && clipped < 0.001, `${lv(size)} levels of detail, ${lv(go)} should go, ${(100 * clipped).toFixed(1)}% past white`);
  if (i === 1) {
    check(`${id} on ${on}: held still while it is on the focal plane`, moved < 0.1, `${lv(moved)} levels at f/1.4`);
    check(`${id} on ${on}: fading it out instead would not pass`, gone > BAR, `${lv(gone)} of what should go, were it simply gone`);
  }
  check(`${id} on ${on}: faded to ${FADE} of itself instead, it would not pass`, !(faded < BAR && fadedStays >= STAYS), `${lv(faded)} of what should go still there, ${lv(fadedStays)} of what should stay`);
  owing(id, `${id} on ${on}: out of focus with the dye it lies in`, share < BAR && stays >= STAYS, `${lv(share)} of what should go is still there, under ${BAR} wanted; ${lv(stays)} of what should stay, ${STAYS} or more wanted`, share > 0.9 && share < 1.3);
}
console.log(`\n${passed} passed, ${failed} failed, ${waiting} owed`);
process.exit(failed ? 1 : 0);
