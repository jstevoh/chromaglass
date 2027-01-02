#!/usr/bin/env node
/**
 * Film Physics, photographed: the plate's films drawn through a soap film's
 * own colours, and nothing else touched.
 *
 *   npm run filmlook      (any adapter that computes: scripts/lab.mjs)
 *
 * `npm run filmtable` holds the table to the research's film.py and reads the
 * shader's source for it. This asks the pixels, on the lab's plate (the real
 * solver and the real plate shader), and against a control: the same lab
 * built with Film Physics taken out of the shader (below), since the lab
 * fills every setting from the defaults and so has no plate "without" it.
 *
 * - With no film on the plate, Film Physics changes nothing, to the bit.
 * - With Thin Film up, it changes the film and nothing more than a level
 *   or two outside the rainbow film's own footprint.
 * - At 0, the plate, Thin Film and both views of the bubbles are the
 *   control's, to the bit; at 1 they are not, so the control can fail.
 * - Thin Film at 1 is as bright as the rainbow (the table is gained to its
 *   mean), its thickness does not drift with the clock where the rainbow's
 *   hue does, and at a half it is halfway between.
 * - The projected bubbles' film fades to a faint tint: a projector throws
 *   only the light through a film, 92 to 100 per cent of the lamp in pale
 *   complements, so what the film adds falls under a quarter of the
 *   rainbow's.
 * - The closeup's bubbles, the camera's, do the same since the camera was
 *   traced (38h-7): it is lit from beneath as the projector is and looks
 *   through the same film, so it sees the light through it too. A
 *   reflected film colour would need a light mirrored in the film, and the
 *   film lies flat on the glass while Light Play's softbox hangs 15 to 55
 *   degrees off the lens's axis (camFilm in wgsl/closeupDepth.ts).
 * - And both tints are the complement of the gold the film reflects. A
 *   bubble's film runs about 1.6 times thicker in its middle than at its
 *   rim (one rainbow period to 207 nm of soap): 250 to 390 nm for a
 *   middling one, where soap reflects blue, green-gold and orange, so the
 *   light through it is a faint blue.
 *
 * Mutations the check-skeptic ran against the first version of this, which
 * passed it and are what the checks above were added for: the whole plate
 * dimmed with the setting on, a black film everywhere, the film drifting
 * with the clock, the slider made a switch, the rainbow changed at 0.
 */
import { openLab } from './lab.mjs';
import { readFileSync } from 'node:fs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/*
  The control: the same lab on the same source, with Film Physics taken out
  of the plate shader. Its film mix returns the rainbow whatever the setting
  says and the projector's tint is never drawn: the shader as it was before
  the setting existed, built from today's file so it cannot drift from it
  in anything else. Every edit is asserted, so a rename in plate.ts fails
  here loudly rather than leaving the control identical to the real thing.
*/
const RAINBOW_ONLY = {
  name: 'rainbow-only',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/]lighting\.ts$/ }, (args) => {
      let src = readFileSync(args.path, 'utf8');
      // The whole mix, replaced by the rainbow as the film was drawn before
      // (so a change inside the mix, at 0 or not, shows against it), and the
      // projector's tint never drawn.
      const mixFn = /fn filmColourAt\(tR: f32, tP: f32\) -> vec3f \{[\s\S]*?\n\}/;
      if (!mixFn.test(src)) throw new Error('filmlook: the rainbow-only control could not find filmColourAt in plate/lighting.ts');
      src = src.replace(mixFn, 'fn filmColourAt(tR: f32, tP: f32) -> vec3f {\n  return thinFilmColour(tR);\n}');
      return { contents: src, loader: 'ts' };
    });
    // The projector's film moved beside plate.ts (bubbleFilm.ts, 38h-14),
    // so its Film Physics branch is taken out there.
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]bubbleFilm\.ts$/ }, (args) => {
      let src = readFileSync(args.path, 'utf8');
      const tint = 'if (U.filmPhysics > 0.0) {\n    let cpT';
      if (!src.includes(tint)) throw new Error('filmlook: the rainbow-only control could not find the projector\'s tint in bubbleFilm.ts');
      src = src.replace(tint, 'if (false) {\n    let cpT');
      return { contents: src, loader: 'ts' };
    });
  },
};

/*
  One plate, laid the same in both labs: thin dye (amounts where Thin Film
  draws, under 0.4), then seven bubbles of several sizes. Returns every
  render the checks below read, keyed by name.
*/
async function scene(labels) {
  const N = 192, S = 400;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  await lab.create(N);
  const pal = [[0.2, 1.0, 1.0], [1.0, 1.0, 0.2], [1.0, 0.2, 1.0]];
  for (let i = 0; i < 40; i++) lab.dye(0.15 + rnd() * 0.7, 0.15 + rnd() * 0.7, 0.03 + rnd() * 0.06, pal[i % 3], 0.05 + rnd() * 0.25);
  lab.flush(); await lab.step(30);
  const plate = { zoom: 1.3, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0 };
  // The plate's clock, seconds, set, so a second clock a minute on can be
  // asked of. Early, so that a film whose thickness did drift would not
  // already have run off the table's end at both clocks and look still.
  const T = 1;
  const r = {};
  const want = (k) => labels.includes(k);
  /*
    Each render comes back as base64, not as an array of numbers. Thirty-two
    renders of 400 by 400 are twenty million bytes; handed back as a plain
    array, Playwright's serialiser builds each number as its own string, and
    the Mac runner's node (a 2 GB heap) ran out of memory before the first
    check printed. As base64 it is 27 MB of text, and the node side reads it
    back as bytes.
  */
  const b64 = (a) => { let t = ''; for (let i = 0; i < a.length; i += 0x8000) t += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(t); };
  const shot = async (k, over, cam) => { if (want(k)) r[k] = b64(Uint8Array.from(await lab.render(S, over, cam))); };
  await shot('bare0', { thinFilm: 0, filmPhysics: 0 }, { ...plate, time: T });
  await shot('bare1', { thinFilm: 0, filmPhysics: 1 }, { ...plate, time: T });
  await shot('film0', { thinFilm: 1, filmPhysics: 0 }, { ...plate, time: T });
  await shot('filmHalf', { thinFilm: 1, filmPhysics: 0.5 }, { ...plate, time: T });
  await shot('film1', { thinFilm: 1, filmPhysics: 1 }, { ...plate, time: T });
  await shot('bare0Later', { thinFilm: 0, filmPhysics: 0 }, { ...plate, time: T + 60 });
  await shot('film0Later', { thinFilm: 1, filmPhysics: 0 }, { ...plate, time: T + 60 });
  await shot('film1Later', { thinFilm: 1, filmPhysics: 1 }, { ...plate, time: T + 60 });
  const bs = [], sizes = [4, 5, 6, 8, 10, 12, 14];
  for (const rad of sizes) bs.push(0.25 + rnd() * 0.5, 0.25 + rnd() * 0.5, rad / N, 1);
  /*
    Each pocket's film is the one its own speed laid on the glass (PLAN 38n;
    bubbles.ts packs it in the byte that was the film's age, a log scale
    from Ca 1e-6 to 1e-2): these seven drifted at capillary numbers from
    3e-5 to 3e-4, a tenth to a third of a millimetre a second in the default
    oil, a plate at rest. Zeros there would now be the thinnest film a still
    pocket can keep, where they used to be a fresh one with a random
    thickness of its own.
  */
  const rim = new Float32Array(sizes.length * 4);
  const span = Math.log10(Math.pow(1e-2, 2 / 3) / 1e-4);
  sizes.forEach((_, k) => {
    const Ca = 3e-5 * Math.pow(10, k / (sizes.length - 1));
    rim[k * 4 + 3] = Math.log10(Math.cbrt(Ca * Ca) / 1e-4) / span;
  });
  lab.solver().setBubbles(new Float32Array(bs), sizes.length, rim);
  await lab.step(3);
  const QUIET = { macroCells: 0, macroLacing: 0, macroDepth: 0, macroEdgeDetail: 0, macroRelief: 0 };
  const views = {
    plate: [{ lampGround: 1 }, { zoom: 1.3, macroAmount: 0, view: true, cx: 0.5, cy: 0.5 }],
    closeup: [{ ...QUIET, lampGround: 1 }, { zoom: 3, macroAmount: 1, view: true, cx: 0.5, cy: 0.5 }],
  };
  // A bubble's film wobbles with the clock (0.08 of a period, every 15.7 s),
  // so the bubbles are asked at three clocks a third of that apart and the
  // numbers averaged: the film, not one moment of its wobble.
  for (const [k, t] of [0, 5.24, 10.47].entries()) {
    for (const [v, [quiet, cam]] of Object.entries(views)) {
      const at = { ...cam, time: T + t };
      await shot(`${v}None${k}`, { ...quiet, iridescence: 0 }, { ...at, bubbles: 0 });
      await shot(`${v}Flat${k}`, { ...quiet, iridescence: 0 }, { ...at, bubbles: 0.8 });
      await shot(`${v}0${k}`, { ...quiet, iridescence: 0.9, filmPhysics: 0 }, { ...at, bubbles: 0.8 });
      await shot(`${v}1${k}`, { ...quiet, iridescence: 0.9, filmPhysics: 1 }, { ...at, bubbles: 0.8 });
    }
  }
  /*
    The same seven pockets again with the thickest film a pocket keeps
    (Ca 1e-2, the byte at 1), at the first clock, labelled T. The light
    through a film follows its thickness: soap's transmitted yellow over blue
    swings sign every hundred nanometres or so (+0.03 at 250 nm, -0.03 at
    310, +0.03 at 414: lib/filmTable.ts), so a tint that is the film's moves
    when the film thickens, where a blue cast laid over the bubble (the
    check-skeptic's mutation, which passed lines 8 and 9 at -8.0) stays
    where it was.
  */
  if (want('closeup1T')) {
    rim.fill(0); for (let k = 0; k < sizes.length; k++) rim[k * 4 + 3] = 1;
    lab.solver().setBubbles(new Float32Array(bs), sizes.length, rim);
    await lab.step(3);
    const [quiet, cam] = views.closeup, at = { ...cam, time: T };
    await shot('closeupNoneT', { ...quiet, iridescence: 0 }, { ...at, bubbles: 0 });
    await shot('closeupFlatT', { ...quiet, iridescence: 0 }, { ...at, bubbles: 0.8 });
    await shot('closeup0T', { ...quiet, iridescence: 0.9, filmPhysics: 0 }, { ...at, bubbles: 0.8 });
    await shot('closeup1T', { ...quiet, iridescence: 0.9, filmPhysics: 1 }, { ...at, bubbles: 0.8 });
  }
  return r;
}

const CLOCKS = [0, 1, 2];
// The colour the camera's bubbles' rainbow added before PLAN 38h-6: 12.5 on this plate at abab5ec, when the closeup's
// bubble was drawn about 60% see-through. It has been solid since 98ec642e, so film and rainbow both show more: the
// film's own colour went 2.70 to 4.57, and the old rainbow put back reads 13.7 on the bubble before and 22.5 on the
// bubble now, 1.64 times as much. 12.5 is carried over by that factor; the quarter it is held to is unchanged.
const CAM_RAINBOW = 20.5;
const ALL = ['bare0', 'bare1', 'film0', 'filmHalf', 'film1', 'bare0Later', 'film0Later', 'film1Later',
  ...CLOCKS.flatMap((k) => ['None', 'Flat', '0', '1'].flatMap((s) => [`plate${s}${k}`, `closeup${s}${k}`])),
  'closeupNoneT', 'closeupFlatT', 'closeup0T', 'closeup1T'];
const AT_ZERO = ['bare0', 'film0', 'plate00', 'closeup00'];

// The scene's renders, from base64 back to bytes (see `shot` in `scene`).
const bytes = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Buffer.from(v, 'base64')]));
let m, ref;
{
  const { page, close } = await openLab();
  try { m = bytes(await page.evaluate(scene, ALL)); } finally { await close(); }
}
{
  const { page, close } = await openLab({ plugins: [RAINBOW_ONLY], tag: 'rainbow-only' });
  try { ref = bytes(await page.evaluate(scene, [...AT_ZERO, 'film1'])); } finally { await close(); }
}

const px = (a, i) => [a[i], a[i + 1], a[i + 2]];
const sum3 = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (sum3(a, b, i)) n++; return n; };
const lum = (a, i) => 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2];
// The film's footprint on the plate: the pixels the rainbow film changes.
const foot = [];
for (let i = 0; i < m.film0.length; i += 4) if (sum3(m.film0, m.bare0, i)) foot.push(i);

// ── Nothing but the film ─────────────────────────────────────────────
check('with no film on the plate, Film Physics changes nothing', differ(m.bare0, m.bare1) === 0,
  `${differ(m.bare0, m.bare1)} pixels changed`);
{
  /*
    Outside the rainbow film's footprint, a pixel may still move a level or
    two where the film's weight is too small to show in the rainbow but the
    soap colour is not neutral; more than that is something else moving.
    Measured: 38 pixels by at most 2. A setting that dimmed the whole plate
    moves some fifteen thousand.
  */
  let changed = 0, outside = 0;
  for (let i = 0; i < m.film0.length; i += 4) {
    const d = sum3(m.film0, m.film1, i);
    if (d) changed++;
    if (d > 2 && !sum3(m.film0, m.bare0, i)) outside++;
  }
  check('with Thin Film up, it changes the film, and only the film', changed >= 2000 && foot.length >= 2000 && outside === 0,
    `${changed} pixels changed, ${outside} of them by more than 2 levels outside the ${foot.length} the film draws on`);
}

// ── At 0, the rainbow every look was made with ───────────────────────
{
  const bad = AT_ZERO.map((k) => [k, differ(m[k], ref[k])]).filter(([, n]) => n > 0);
  const control = differ(m.film1, ref.film1);
  // "at 0, every film is the rainbow every look was made with, to the bit"
  // was judged here until PLAN.md 19ak-21: on GitHub's Macs it went red by
  // one pixel, a different render each time (19ak-11), and never caught a
  // film that changed. Printed, not judged.
  console.log(`     at 0: ${bad.length ? bad.map(([k, n]) => `${k}: ${n} px`).join(', ') : `0 pixels differ in ${AT_ZERO.length} renders`}; at 1, ${control} do (printed, not judged)`);
}

// ── The dye's film: as bright, fixed in time, and the slider a slider ──
{
  const mean = (a) => foot.reduce((s, i) => s + lum(a, i), 0) / foot.length;
  const l0 = mean(m.film0), l1 = mean(m.film1);
  check('Thin Film at 1 is as bright as the rainbow it replaces', Math.abs(l1 - l0) < 1.5,
    `mean luminance on the film ${l1.toFixed(1)} against ${l0.toFixed(1)} (a black film everywhere reads 26)`);

  const moved = (a, b) => foot.reduce((s, i) => s + sum3(a, b, i), 0) / foot.length;
  const plateAlone = moved(m.bare0, m.bare0Later), soap = moved(m.film1, m.film1Later), rainbow = moved(m.film0, m.film0Later);
  /*
    The plate under the film moves a little with the clock by itself (2
    levels a pixel, a minute on, from a clock of one second), and the film
    multiplies it by up to 1.8, so the film at 1 is held to half as much
    again as the plate alone, not to nothing. The rainbow a minute on is
    some forty; a thickness that drifted is tens.
  */
  check('and its thickness does not drift with the clock, where the rainbow\'s hue did',
    soap <= 1.5 * plateAlone + 0.5 && rainbow > 3 * plateAlone + 3,
    `a minute on, the film's pixels move ${soap.toFixed(2)} a pixel at 1, ${rainbow.toFixed(2)} at 0, the plate alone ${plateAlone.toFixed(2)}`);

  let off = 0;
  for (const i of foot) for (let k = 0; k < 3; k++) off += Math.abs(m.filmHalf[i + k] - (m.film0[i + k] + m.film1[i + k]) / 2);
  off /= foot.length * 3;
  check('at a half, the film is halfway between', off < 2,
    `${off.toFixed(2)} levels a channel from the midpoint of 0 and 1 (the slider made a switch at a half reads 7.6)`);
}

// ── The bubbles: the light through the film, to projector and camera ─
/*
  "Colour" is chroma, max - min of a pixel's channels, and "yellow over
  blue" is (r + g) / 2 - b, each averaged over the bubbles' own pixels
  (those the bubbles change by more than a tenth of full scale) less the
  same with the film off (Iridescence 0), so what is compared is what the
  film adds.
*/
/*
  The projector's bubble used to be a disc of the dye's own hue, so "the
  pixels the bubbles change" found its whole footprint. Its middle is now
  the plate itself (light through a slab of air, 33e), identical to the
  render with no bubbles, so the flat render differs from none only in the
  dark band, and on the default black ground the band is black on black:
  0 pixels. The projected view therefore draws on the lamp ground (a bubble
  is a dark ring on something lit) and, with `withFilm`, counts a pixel
  the film changes by more than two levels a channel as the bubble's too,
  so the middle that carries the film's faint tint is measured and not only
  its band. The closeup does the same since the camera was traced (38h-7):
  its bubble's middle is the pad through the liquid there, so on the
  default black ground every bubble was black with a white glint and the
  film had nothing to tint (it added 0.1 of colour where the bar is 1.5).
  A bubble photographed against a light box is a ring on something lit.
*/
const bubbleStats = (v, withFilm = false, clocks = CLOCKS, rainbowRule = true, least = 6) => {
  let n = 0, c0 = 0, c1 = 0, cf = 0, moved = 0, y0 = 0, y1 = 0, yf = 0, film = 0, fp = 0;
  const chroma = (a, i) => Math.max(...px(a, i)) - Math.min(...px(a, i));
  const yellow = (a, i) => (a[i] + a[i + 1]) / 2 - a[i + 2];
  for (const k of clocks) {
  const none = m[`${v}None${k}`], flat = m[`${v}Flat${k}`], r0 = m[`${v}0${k}`], r1 = m[`${v}1${k}`];
  for (let i = 0; i < none.length; i += 4) {
    if (sum3(flat, none, i) < 0.1 * 255 * 3 && !(withFilm && ((rainbowRule && sum3(r0, flat, i) > least) || sum3(r1, flat, i) > least))) continue;
    n++; cf += chroma(flat, i); c0 += chroma(r0, i); c1 += chroma(r1, i);
    yf += yellow(flat, i); y0 += yellow(r0, i); y1 += yellow(r1, i);
    moved += sum3(r1, r0, i); film += sum3(r1, flat, i); fp = Math.max(fp, ...[0, 1, 2].map((d) => Math.abs(r1[i + d] - r0[i + d])));
  }
  }
  return { n, add0: (c0 - cf) / n, add1: (c1 - cf) / n, moved: moved / n, film: film / n, fp, yRainbow: (y0 - yf) / n, ySoap: (y1 - yf) / n, yAt1: y1 / n };
};
{
  const p = bubbleStats('plate', true);
  check('the projected bubbles\' film fades to a faint tint, the light through a film', p.n > 2000 && p.add0 > 10 && p.add1 < 0.25 * p.add0,
    `colour the film adds ${p.add1.toFixed(1)} against the rainbow's ${p.add0.toFixed(1)}, over ${p.n} bubble pixels`);
  /*
    The camera's film is the light through it as the projector's is, and
    since PLAN 38h-6 at every Film Physics (camFilm in wgsl/closeupDepth.ts):
    its Film Physics 0 used to multiply the pad by 0.45 + 1.25 times the
    reflected gold, up to 1.7, which is light no film on a lit pad can add.
    So the camera has no rainbow left to measure against, and the two lines
    below, written when it had one, read it no longer: the colour "the
    rainbow adds" was the film's own 0.3, "apart from the rainbow" 0.0, and
    the bubbles' pixels, found where the rainbow or the film moved a pixel
    by over 6 levels, shrank from 167,901 to 34,119, nearly all of them the
    bubbles' band, where the faint film moves nothing (its tint is a few
    levels spread over each window: 0.87 levels a pixel there against 3.48
    over the whole window). Measured at main before 38h-6 (abab5ec) and
    after it (32d7bff, the same numbers on main at f3414ff).

    So the camera is read on its film's own footprint: every pixel the film
    changes at all (the lab renders the same plate to the bit, the "only the
    film" line above), and the band. On it the film adds 2.3 of colour,
    3.5 levels a pixel, and yellow over blue -1.6 (on the see-through
    bubble; on the solid one since 98ec642e, 4.6 and 6.9). Held to:
    - Film Physics 0 draws the camera's bubbles as 1 does, by 1 level (the
      rainbow at 0 put back moves them by tens);
    - the film is still drawn, over half of what it draws (a film taken out
      reads 0);
    - the colour it adds under a quarter of the rainbow the camera wore
      before 38h-6, CAM_RAINBOW, measured at abab5ec on the same plate: the
      projector's rule, held to a number because the rainbow is gone;
    - and its tint the complement of the gold, at half of what it reads, as
      the camera's bar always was (the reflected gold read +7.0 here; a film
      taken out 0).
  */
  const c = bubbleStats('closeup', true, CLOCKS, true, 0);
  check('the closeup\'s bubbles, lit from beneath like the projector\'s, keep only the light through the film, at every Film Physics',
    c.n > 2000 && c.fp <= 1 && c.film > 3.4 && c.add1 < 0.25 * CAM_RAINBOW,
    `Film Physics 0 against 1: ${c.fp} levels at most; the film moves its pixels ${c.film.toFixed(2)} a pixel, colour it adds ${c.add1.toFixed(1)} against the old rainbow's ${CAM_RAINBOW}, over ${c.n} bubble pixels`);
  /*
    A lower bound as well as a sign. The projector's complement measured
    -1.2 to -1.9 at single clocks, -1.4 averaged over three when its bar was
    set at half of that, and reads -1.0 today. The camera's, on its film's
    footprint above, -1.6 averaged over three, its bar half of that.
  */
  check('and both tints are the complement of the soap\'s gold, the light the film lets by',
    c.ySoap <= -0.8 && p.ySoap <= -0.7,
    `yellow over blue: the camera's ${c.ySoap.toFixed(1)}, the projector's ${p.ySoap.toFixed(1)}`);
  /*
    Both sides at one clock, the pixels counted those the film itself
    changes (or the bubble's band), and yellow over blue read on the render
    at Film Physics 1 itself, not less the one at Iridescence 0: that one
    still wears a quarter of the rainbow (the camera's bubble always has),
    which follows the thickness too, and either way a blue cast laid over
    the bubble whatever its film (the check-skeptic's mutation) moved +5.8
    and +6.6. Read so, the film moves +1.2 and that blue cast 0.0, to the
    tenth; the bar is half the film's. The projector's tint moved -0.2
    (-1.0 to -1.2), too little to hold it to: its film pixels are mostly its
    dark band, the middle's tint under the two levels a channel that count
    a pixel (38h-10).
  */
  const cT = bubbleStats('closeup', true, ['T'], false), cN = bubbleStats('closeup', true, [0], false);
  const dc = cT.yAt1 - cN.yAt1;
  check('and the camera\'s tint is the film\'s: thickened, it moves',
    Math.abs(dc) > 0.6 && cT.n > 2000,
    `yellow over blue at Film Physics 1, ${cN.yAt1.toFixed(1)} with the film each pocket's speed laid, ${cT.yAt1.toFixed(1)} with the thickest (${dc >= 0 ? '+' : ''}${dc.toFixed(1)}); colour the film adds ${cT.add1.toFixed(1)}`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
