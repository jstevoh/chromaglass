/**
 * Ferro Paint and Magnet Garden lit from the front, in the photos' colours
 * (PLAN 9ag).
 *
 * Reported 2026-11-12, holding the looks against the owner's photographs of
 * real ferrofluid: Ferro Paint read luminance 0.14 where the photo reads 0.56,
 * and all warm, where the photos run blue to orange with bright dye between
 * glossy black channels; Magnet Garden was dark on dark gold, 0.15, where the
 * photo of the labyrinth is black on near-white, 0.74. The photographs are not
 * in this repository, so their numbers are written below, and nothing here
 * opens a file outside it.
 *
 * Why it happens. Our plate is lit from behind, as a projector's is, and
 * ferrofluid is opaque: a look that is a third ferrofluid is a third black, and
 * what is left is dye deep enough to be a silhouette's edge. The photographs
 * are lit from the front, off a white dish: light goes down through the dye,
 * off the dish and back up through the dye again, so the dye is bright and the
 * ferrofluid between it is black with a gloss. A stronger lamp underneath is
 * not that and does not do it (measured 2026-12-25, below: Lamp Ground at 1
 * takes Ferro Paint from 0.177 to 0.097 and Magnet Garden from 0.170 to 0.008,
 * because the lamp's light goes through the deep dye only once and is mostly
 * kept).
 *
 * What is measured: each look on the app's own dye seed, its own pour and its
 * own settings, forty steps of the real solver, drawn by the real plate shader
 * at the film level the app would find, and read by reelreader's `designFrame`,
 * which is what read the photographs. The solver's own ferrofluid is laid over
 * the picture, so the light of the dye and the black of the ferrofluid are
 * read apart, each where it is.
 *
 *   paintlight   Ferro Paint's dye, the picture less its ferrofluid, has a mean
 *                luminance of 0.5 or more. In both colour photographs the part
 *                that is not channel reads 0.60. The whole picture is not the
 *                thing to ask of: the photos are 13% and 27% channel and Ferro
 *                Paint is over two fifths, so with the photos' own bright orange
 *                and blue between channels left black its whole picture still
 *                reads only 0.36 against their 0.51 and 0.56 (measured 2026-12-25),
 *                and a bar on that would be met by greying the ferrofluid.
 *   painthue     Its colour runs from cool to warm: no more than 0.85 of the
 *                coloured picture is warm, and the hues spread by 0.2 or more.
 *                Colored I reads 0.62 and 0.44. (Colored II is itself nearly
 *                all warm, 0.99 and 0.05, so it is Colored I that sets this.)
 *   gardenlight  Magnet Garden's ground is bright: its middle luminance, off
 *                the ferrofluid, is 0.6 or more. Not "white": the
 *                look's contract (src/presetPlate.ts) is one warm family, "a
 *                bright gold for the dark ferrofluid to stand on", and lampjudge
 *                holds that; a bright gold (0.9, 0.75, 0.3) reads 0.75 here, so
 *                the look can keep its gold and still meet the photo.
 *
 * Held now, and after: Ferro Paint's colourfulness stays at or over the photo's
 * own 89 (it reads about 132, not the 62 the plan's row was written from; 28i-7
 * chose the warm dyes because amber over teal went to mud, and a build that
 * brings the blue back as mud fails here), and in both looks the ferrofluid is
 * still there and still black: the middle of the pixels it covers at 0.1 or
 * under (0.00 today). The middle, so a gloss on it is welcome and a grey is not.
 * The picture's darkest twentieth, which this used to read, passed with the
 * ferrofluid not drawn at all, because the deep dye is as dark as that.
 *
 * Controls, so a red line means the look and not the reading: made pictures
 * with a known answer (bright blue and orange cells between black channels pass
 * all of Ferro Paint's lines; the same cells all red and dim fail them; the
 * bright cells round Ferro Paint's own ferrofluid pass them too, so the bars
 * can be met by lighting the dye alone), and three through the same shader
 * (Ferro Paint's own dye with red and blue swapped over half the plate does
 * spread its hue, the bare lamp does read bright, and each look drawn with its
 * ferrofluid left out fails the black line).
 *
 * Owed lines (`--owed=paintlight,painthue,gardenlight`): printed as owed only
 * while the picture still reads what main's reads, either way: a look half lit
 * is not owed, and nor is one made darker, which is what turning the lamp up
 * does. A picture that has moved and still misses is red, and so is one that passes and
 * is still on the list. The PR that lights the looks takes its ids out of
 * --owed in scripts/checks.json and changes no line and no bar here.
 *
 *   npm run ferrofront      (any adapter that computes: scripts/lab.mjs)
 *   FERROFRONT_DUMP=<dir>   writes each picture as a .ppm
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { designFrame } from 'reelreader/scripts/watchdesign.mjs';
import { openLab } from './lab.mjs';

/** The photographs, read by the same designFrame on 2026-12-25, for the printout and the bars above. */
const PHOTO = {
  coloredI: { lum: 0.507, dye: 0.6, channel: 0.27, colourfulness: 89.1, warm: 0.62, spread: 0.44 },
  coloredII: { lum: 0.557, dye: 0.6, channel: 0.13, colourfulness: 128.9, warm: 0.99, spread: 0.05 },
  labyrinth: { lum: 0.738, dye: 0.85 },
};
const PAINT_DYE = 0.5, PAINT_WARM = 0.85, PAINT_SPREAD = 0.2, PAINT_COLOUR = 89;
const GARDEN_GROUND = 0.6, BLACK = 0.1;
/**
 * What main draws (2026-12-25), and how far from it a picture may read and still be main's: room for
 * another adapter's rounding, and less than any half-made light moves it.
 */
const MAIN = { paintDye: 0.28, gardenGround: 0.23, room: 0.05 };

const N = 128, STEPS = 40, SIZE = 256;
const DUMP = process.env.FERROFRONT_DUMP;
if (DUMP) mkdirSync(DUMP, { recursive: true });

const IDS = ['paintlight', 'painthue', 'gardenlight'];
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/** `today`: the picture misses in the way main's does, the only state an owed line is excused in. */
const owedCheck = (id, name, ok, detail, today) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!today) return check(name, false, `${detail}; owed, but the picture has moved from main's and still misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1] ?? null;
/**
 * The numbers of one RGB picture: designFrame's, and the light of the dye and of the ferrofluid apart.
 * `ferro` says where the ferrofluid is, one flag a pixel.
 */
const read = (rgb, ferro, name) => {
  if (DUMP) writeFileSync(`${DUMP}/ferrofront-${name}.ppm`, Buffer.concat([Buffer.from(`P6 ${SIZE} ${SIZE} 255\n`), rgb]));
  const d = designFrame(rgb, SIZE, SIZE);
  const off = [], on = [];
  for (let k = 0; k < SIZE * SIZE; k++) (ferro[k] ? on : off).push((0.2126 * rgb[k * 3] + 0.7152 * rgb[k * 3 + 1] + 0.0722 * rgb[k * 3 + 2]) / 255);
  return { lum: d.lumMean, dye: off.reduce((s, v) => s + v, 0) / off.length, ground: middle(off), black: middle(on), colourfulness: d.colourfulness, coloured: d.coloured, warm: d.warm, spread: d.hueSpread };
};
// `warm` and the hues are null on a picture with no colour in it at all (the bare lamp).
const f2 = (v) => (v == null ? 'none' : v.toFixed(2));
const say = (m) => `luminance ${m.lum.toFixed(3)} (the dye ${f2(m.dye)}, its middle ${f2(m.ground)}, the ferrofluid ${f2(m.black)}), colourfulness ${m.colourfulness.toFixed(0)}, warm ${f2(m.warm)}, hue spread ${f2(m.spread)}`;

const isBright = (m) => m.dye >= PAINT_DYE;
const isBothHues = (m) => m.warm != null && m.spread != null && m.warm <= PAINT_WARM && m.spread >= PAINT_SPREAD;
const isColourful = (m) => m.colourfulness >= PAINT_COLOUR;
const isBlack = (m) => m.black != null && m.black <= BLACK;

/* ---- The made pictures: square cells of two dyes, 32 px a side, wherever `ferro` is not. */
const cells = (a, b, ferro) => {
  const rgb = Buffer.alloc(SIZE * SIZE * 3);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    rgb.set(ferro[y * SIZE + x] ? [8, 8, 8] : ((x >> 5) + (y >> 5)) % 2 ? a : b, (y * SIZE + x) * 3);
  }
  return rgb;
};
const ORANGE = [255, 160, 30], BLUE = [70, 150, 255];
const passes = (m) => isBright(m) && isBothHues(m) && isColourful(m) && isBlack(m);
const channels = Uint8Array.from({ length: SIZE * SIZE }, (_, k) => +(k % SIZE % 32 < 4 || (k / SIZE | 0) % 32 < 4));
const good = read(cells(ORANGE, BLUE, channels), channels, 'made-good');
const bad = read(cells([90, 8, 0], [110, 25, 0], channels), channels, 'made-bad');
check('control: bright blue and orange cells between black channels pass every Ferro Paint line', passes(good), say(good));
check('control: the same cells dim and all red pass neither the light line nor the hue line',
  !isBright(bad) && !isBothHues(bad), say(bad));

const { page, close } = await openLab({ entry: 'scripts/ferrofront-entry.ts', tag: `ferrofront${process.pid}` });
try {
  /**
   * One look, played and drawn. `swap` trades the red and blue of its seed over
   * the plate's left half, the same dye in the same place at the same depth;
   * `bare` lays nothing at all and turns Lamp Ground up, the brightest the
   * plate can be drawn. The controls need no maze, so they step less. `without`
   * is the same plate drawn once more with its ferrofluid left out.
   */
  const draw = async (id, { swap = false, bare = false } = {}) => {
    const out = await page.evaluate(async ({ id, swap, bare, N, STEPS, SIZE }) => {
      const { settings, pour } = lab.look(id);
      // The solver's settings as the app steps them, and the look's own on top.
      const app = {
        thinGap: 1, gapThickness: 0.45, dt: 0.003, advection: 0.45, gapSpring: 0.00048, turbDetail: 3, meanDensity: 0,
        maxCurrent: 0.75 / (0.003 * 0.45 * (N - 2)), currentDamp: 0.99,
      };
      for (const k of ['buoyancy', 'phaseSharp', 'magnetX', 'magnetY', 'magnetHeight', 'magnetStrength', 'ferroLabyrinth', 'mazeDetail', 'phaseDisplace']) {
        if (typeof settings[k] === 'number') app[k] = settings[k];
      }
      const seed = window.ferroSeed(id);
      if (swap) {
        for (let y = 0; y < seed.L; y++) for (let x = 0; x < seed.L / 2; x++) {
          const i = (y * seed.L + x) * 4;
          [seed.data[i], seed.data[i + 2]] = [seed.data[i + 2], seed.data[i]];
        }
      }
      await lab.create(N, seed.L);
      if (!bare) {
        lab.addDye(seed.data);
        if (pour) lab.pour(pour, settings.phaseScale ?? 1);
      }
      lab.flush(app.dt);
      await lab.step(bare ? 1 : swap ? 10 : STEPS, app);
      const f = await lab.field('dye');
      const d = f.data ?? f;
      const n = Math.sqrt(d.length / 4);
      const density = new Float32Array(n * n);
      for (let k = 0; k < n * n; k++) density[k] = d[k * 4 + 3];
      const film = lab.filmExposure(density, n);
      const phase = await lab.phase();
      let ferro = 0;
      for (const v of phase.data) if (v > 0.5) ferro++;
      const drawn = async (over) => {
        const px = await lab.render(SIZE, { ...settings, ...over }, { filmLevel: film.level, filmGain: film.gain });
        let s = '';
        for (const v of px) s += String.fromCharCode(v);
        return btoa(s);
      };
      // Where the ferrofluid is in the picture: the frame is the middle 1/1.5 of the plate, and the plate's up is the picture's down.
      const m = Math.sqrt(phase.data.length);
      let mask = '';
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const u = ((x + 0.5) / SIZE - 0.5) / 1.5 + 0.5, v = 0.5 - ((y + 0.5) / SIZE - 0.5) / 1.5;
        mask += phase.data[Math.floor(v * m) * m + Math.floor(u * m)] > 0.5 ? '1' : '0';
      }
      return { px: await drawn(bare ? { lampGround: 1 } : {}), without: bare || swap ? null : await drawn({ phaseAmount: 0 }), mask, cover: ferro / phase.data.length };
    }, { id, swap, bare, N, STEPS, SIZE });
    const ferro = Uint8Array.from(out.mask, Number);
    const seen = (b64, tag) => {
      const rgba = Buffer.from(b64, 'base64');
      const rgb = Buffer.alloc(SIZE * SIZE * 3);
      for (let k = 0; k < SIZE * SIZE; k++) rgba.copy(rgb, k * 3, k * 4, k * 4 + 3);
      return read(rgb, ferro, `${id}${tag}`);
    };
    return { ...seen(out.px, swap ? '-swap' : bare ? '-bare' : ''), without: out.without && seen(out.without, '-without'), ferro, cover: out.cover };
  };

  const bare = await draw('ferro-paint', { bare: true });
  check('control: a bare plate over the lamp reads bright through the same shader', bare.ground >= GARDEN_GROUND, say(bare));

  const paint = await draw('ferro-paint');
  const garden = await draw('magnet-garden');
  const swap = await draw('ferro-paint', { swap: true });
  check('control: Ferro Paint with half its seed\'s red and blue traded passes the hue line',
    isBothHues(swap), say(swap));
  const lit = read(cells(ORANGE, BLUE, paint.ferro), paint.ferro, 'made-lit');
  check('control: the bright cells round Ferro Paint\'s own ferrofluid pass every one of its lines, so lighting the dye is enough', passes(lit), say(lit));
  check('control: either look drawn with its ferrofluid left out fails the black line',
    !isBlack(paint.without) && !isBlack(garden.without), `where it should be: Ferro Paint ${f2(paint.without.black)}, Magnet Garden ${f2(garden.without.black)}`);

  owedCheck('paintlight', `Ferro Paint's dye is as bright as a dish lit from the front: mean luminance ${PAINT_DYE} or more off the ferrofluid (${PHOTO.coloredI.dye} in both photos)`,
    isBright(paint), say(paint), Math.abs(paint.dye - MAIN.paintDye) <= MAIN.room);
  owedCheck('painthue', `Ferro Paint runs from cool to warm: at most ${PAINT_WARM} of its colour warm and a hue spread of ${PAINT_SPREAD} or more (the photo ${PHOTO.coloredI.warm} and ${PHOTO.coloredI.spread})`,
    isBothHues(paint), say(paint), paint.warm >= 0.97 && paint.spread <= 0.07);
  check(`Ferro Paint keeps its colour: colourfulness ${PAINT_COLOUR} or more, the photo's own`, isColourful(paint), say(paint));
  check(`Ferro Paint keeps its ferrofluid, and it is black: 0.2 to 0.6 of the plate, its middle luminance ${BLACK} or under`,
    paint.cover >= 0.2 && paint.cover <= 0.6 && isBlack(paint), `cover ${f2(paint.cover)}, the ferrofluid ${paint.black.toFixed(3)}`);

  owedCheck('gardenlight', `Magnet Garden's ground is bright: middle luminance ${GARDEN_GROUND} or more off the ferrofluid (${PHOTO.labyrinth.dye} in the labyrinth photo)`,
    garden.ground >= GARDEN_GROUND, say(garden), Math.abs(garden.ground - MAIN.gardenGround) <= MAIN.room);
  check(`Magnet Garden keeps its ferrofluid, and it is black: 0.1 to 0.4 of the plate, its middle luminance ${BLACK} or under`,
    garden.cover >= 0.1 && garden.cover <= 0.4 && isBlack(garden), `cover ${f2(garden.cover)}, the ferrofluid ${garden.black.toFixed(3)}`);
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
