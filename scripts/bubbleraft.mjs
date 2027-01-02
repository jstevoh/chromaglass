/*
  Where two bubbles press together, is there one wall between them? (PLAN.md 38g-2.)

  The phenomenon. Blow air under the glass until the pockets touch and the
  raft stops being a set of discs. Two pockets that meet share ONE film, and
  the film's shape is Laplace's law read across it: the pressure in a pocket
  under a fixed gap goes as 1/R, so the shared wall is an arc of curvature
  1/R_small - 1/R_big, held at the two points where the outlines cross and
  bulging into the larger, slacker pocket. Two equal pockets have no pressure
  between them and the wall is dead straight. A pocket with six equal
  neighbours is therefore a hexagon, which is what every photograph of a soap
  raft under glass shows.

  What main does, measured 2026-12-24 on the lab's plate (256 cells, seen at
  1872 px across the whole plate). The field the bubbles are splatted into
  keeps one bubble's number per cell and the highest number wins, so the
  bubble listed LATER is drawn as its whole circle on top of its neighbour,
  and the earlier one is cut away under it along a stair of field cells. Two
  equal pockets 0.12 apart: the wall stands up to 32 px to one side of the
  midline, and swap the order of the list and it stands 32 px to the other.
  A raft's middle pocket is a six-pointed scrap when it is listed first and
  a full disc on top of its neighbours when it is listed last. Nothing in a
  dish depends on which bubble was blown first.

  How the wall is read. A photograph of two clear pockets gives a rim, not an
  owner, so each pocket is given its own film: thickness 0 comes out blue to
  lavender (blue is its strongest channel everywhere) and 0.35 comes out rose
  to lime (blue is never its strongest). Which pocket owns a pixel is then a
  colour, and the wall is the middle of the gap between the last pixel of one
  film and the first of the other: the dark rim either side of it may be any
  width the look asks for up to 20 px. The grey plate and the black rims belong
  to neither, and bare plate between the films is no wall: a fix that cuts the
  overlap out of both pockets puts its middle on the midline and is refused.

  The lines still owed are named in --owed (the way of 50r, as soapfront.mjs):
  `npm run bubbleraft` alone is red on them, checks.json's entry passes them
  while the picture is main's own later-circle-on-top, and refuses them as
  soon as they pass, or miss in any other way.

    facet   two equal pockets: the wall is the straight midline, whichever is
            listed first.
    arc     two unequal pockets: the wall is Laplace's arc, whichever is
            listed first. The straight chord stands 18 px off it here and the
            locus of equal depth (each pocket's distance to its own rim, the
            cheap way to split them) 4, so the bar refuses both.
    raft    seven pockets: the middle one is a hexagon, first or last.

  Why the bar is 2.5 px. It is a third of one field cell (7.3 px here), so a
  wall that still follows the cells cannot pass, and it is under the 4.4 px
  that separates the arc from the equal-depth curve. The same reader over a
  picture painted to the law (below) reads it to half a pixel, and the
  prototype this was tried against (the wall solved per bubble in
  bubbleShape.ts's airDisc) read 0.6 px at worst over all six pictures.

  Held today, and must stay held: the reader itself, on a painted raft that
  obeys the law and on one painted main's way; a pocket alone is a whole disc
  of its own film at its own radius; and a pressed pocket keeps its radius on
  its free side, so a wall cannot be bought by shrinking the bubbles. Real
  pockets pressed together keep their air and so swell a little on the free
  side; the radius handed to the solver is taken here as the pressed radius,
  and swelling it, if it is ever wanted, belongs to whoever hands it over.

  Not asked here, and still open in 38g-2: the Plateau border's own width
  where three walls meet, and a pocket stretched to an ellipse or a neck. The
  solver is handed a centre and a radius per bubble and nothing about either.
*/
import { openLab } from './lab.mjs';

const IDS = ['facet', 'arc', 'raft'];
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => !IDS.includes(id));
if (unknown.length) check('every id in --owed is a line of this check', false, `unknown: ${unknown.join(', ')} (known: ${IDS.join(', ')})`);
/** Whether each owed line misses in main's own way: the later circle whole, on top. */
const absent = Object.fromEntries(IDS.map((id) => [id, false]));
const owedCheck = (id, name, ok, detail) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent[id]) return check(name, false, `${detail}; owed, but this is not main's later-circle-on-top: what it is owed for has been built and misses`);
  console.log(`  owed  ${name} — ${detail}`);
};

const SIZE = 480;
const ZOOM = 2.6;
/** Screen pixels to one whole plate: the plate's view takes two thirds of it at zoom 1. */
const PER = SIZE * 1.5 * ZOOM;
const BAR = 2.5;
/**
 * How near main's own circle a wall must stand, on the mean, to be called
 * main's. Main cuts the earlier pocket back to whole field cells, so its wall
 * stands up to a cell (7.3 px) outside the circle: 5.2 to 6.7 px read. A wall
 * drawn to the law stands 22 px or more from it in the pairs.
 */
const MAINS = 8;
const BLUE = 0;
const ROSE = 0.35;

const D6 = 0.106;
const ring = Array.from({ length: 6 }, (_, k) => [0.5 + D6 * Math.cos(k * Math.PI / 3), 0.5 + D6 * Math.sin(k * Math.PI / 3), 0.06, ROSE]);
const mid = [0.5, 0.5, 0.06, BLUE];
const eqA = [0.44, 0.5, 0.08, BLUE], eqB = [0.56, 0.5, 0.08, ROSE];
const unA = [0.45, 0.5, 0.09, BLUE], unB = [0.55, 0.5, 0.04, ROSE];
const SETS = {
  aloneBlue: [[0.5, 0.5, 0.08, BLUE]],
  aloneRose: [[0.5, 0.5, 0.08, ROSE]],
  equal: [eqA, eqB],
  equalSwapped: [eqB, eqA],
  unequal: [unA, unB],
  unequalSwapped: [unB, unA],
  raftFirst: [mid, ...ring],
  raftLast: [...ring, mid],
};

/* ---- the picture as films ---- */

/** 1 the blue film, 2 the rose one, 3 bare plate, 0 a rim or anything dark. */
const films = (px) => {
  const out = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < out.length; i++) {
    const r = px[4 * i], g = px[4 * i + 1], b = px[4 * i + 2];
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
    if (hi < 150) continue;
    out[i] = hi - lo < 0.08 * hi ? 3 : b >= hi - 2 ? 1 : 2;
  }
  return out;
};
const sx = (u) => SIZE / 2 + (u - 0.5) * PER;
/** What stands at a point given in screen pixels from the picture's middle. */
const at = (f, x, y) => {
  const i = Math.floor(SIZE / 2 + x), j = Math.floor(SIZE / 2 + y);
  return i < 0 || j < 0 || i >= SIZE || j >= SIZE ? -1 : f[j * SIZE + i];
};
/**
 * Where the owner changes along a line, from `from` pixels to `to` pixels out
 * of a point: the middle of the gap between the last `a` and the first `b`
 * after it. NaN when either film is not met, which fails every line.
 *
 * And NaN when the gap is no wall. Two pockets whose overlap has been cut out
 * of both leave a lens of bare plate whose middle is the midline to the pixel,
 * and so do two dark walls standing well apart: neither is one shared film. So
 * the gap may hold no bare plate (`PLATE` px of it, more than the blend at a
 * rim's edge makes; main and the prototype both read none) and may be no wider
 * than `WALL` px: the two rims that meet in it came to 14.3 px at most in the
 * prototype. `widest` keeps the widest gap seen, printed beside the misses.
 */
const PLATE = 1;
const WALL = 20;
let widest = 0;
const crossing = (f, x0, y0, dx, dy, from, to, a, b) => {
  let last = NaN, first = NaN, bare = 0, most = 0;
  for (let s = from; s <= to && Number.isNaN(first); s += 0.25) {
    const v = at(f, x0 + dx * s, y0 + dy * s);
    if (v === a) { last = s; most = 0; }
    if (v === b && !Number.isNaN(last)) first = s;
    bare = v === 3 ? bare + 0.25 : 0;
    most = Math.max(most, bare);
  }
  widest = Math.max(widest, first - last || 0);
  return most > PLATE || first - last > WALL ? NaN : (last + first) / 2;
};

/* ---- the law, worked out here and not borrowed from the app ---- */

/**
 * The wall between a pocket of radius R at 0 and one of radius Q at D along x,
 * at height y off the line of centres: Laplace's arc through the crossings.
 */
const wallAt = (R, Q, D, y) => {
  const t = (D * D + R * R - Q * Q) / (2 * D);
  if (Math.abs(R - Q) < 1e-9) return t;
  const rho = R * Q / Math.abs(R - Q);
  const half2 = R * R - t * t;
  const bulge = Math.sqrt(rho * rho - y * y) - Math.sqrt(rho * rho - half2);
  return R > Q ? t - bulge : t + bulge;
};
const halfWall = (R, Q, D) => Math.sqrt(R * R - ((D * D + R * R - Q * Q) / (2 * D)) ** 2);

/** The worst and mean miss of a pair's wall from a curve x(y), over the middle six tenths of it. */
const pairRead = (f, blue, rose, curve) => {
  const D = rose[0] - blue[0];
  const h = halfWall(blue[2], rose[2], D) * PER;
  const x0 = sx(blue[0]) - SIZE / 2;
  let worst = 0, sum = 0, n = 0, middle = 0;
  for (let y = -Math.floor(0.6 * h); y <= 0.6 * h; y += 2) {
    const x = crossing(f, x0, y + 0.5, 1, 0, 0, (D + rose[2]) * PER, 1, 2);
    const e = x - curve((y + 0.5) / PER) * PER;
    if (!(Math.abs(e) <= worst)) worst = Math.abs(e);
    sum += Math.abs(e); middle += e; n++;
  }
  return { worst, mean: sum / n, side: middle / n, rows: n };
};
const lawFor = (blue, rose) => (y) => wallAt(blue[2], rose[2], rose[0] - blue[0], y);
/** Main's own wall: the outline of whichever circle is listed later. */
const mainFor = (blue, rose, blueLater) => (y) => (blueLater
  ? Math.sqrt(blue[2] ** 2 - y * y)
  : rose[0] - blue[0] - Math.sqrt(rose[2] ** 2 - y * y));

/*
  The middle pocket of the raft, along thirty lines out of its centre: each of
  the six facets at its middle and at 12 and 24 degrees either side. A hexagon
  stands at (D/2)/cos of that angle, so by 24 degrees it is 9 px further out
  than a disc of the same width: a round pocket cannot pass.
*/
const TURNS = [-24, -12, 0, 12, 24].map((d) => d * Math.PI / 180);
const raftRead = (f, law) => {
  let worst = 0, sum = 0, n = 0;
  for (let k = 0; k < 6; k++) for (const t of TURNS) {
    const a = k * Math.PI / 3 + t;
    const s = crossing(f, 0, 0, Math.cos(a), Math.sin(a), 0, 0.09 * PER, 1, 2);
    const e = Math.abs(s - law(t) * PER);
    if (!(e <= worst)) worst = e;
    sum += e; n++;
  }
  return { worst, mean: sum / n };
};
const hexagon = (t) => D6 / 2 / Math.cos(t);
const underRing = (t) => D6 * Math.cos(t) - Math.sqrt(0.06 ** 2 - (D6 * Math.sin(t)) ** 2);
const wholeDisc = () => 0.06;

/* ---- a painted picture, for the reader ---- */

/**
 * The same pockets painted flat, in the films' own colours with a dark rim
 * 5 px wide: by the law, by main's later-circle-on-top, by the straight chord
 * or by equal depth; `cut`, with the overlap taken out of both and the plate
 * left bare there; `apart`, to the law but each pocket stopping 8 px short of
 * the wall, with dark between. No solver and no shader, so what the reader says of them
 * is the reader's alone.
 */
const paint = (set, how) => {
  const px = new Uint8Array(SIZE * SIZE * 4).fill(198);
  const rim = 5 / PER;
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const u = 0.5 + (i + 0.5 - SIZE / 2) / PER, v = 0.5 + (j + 0.5 - SIZE / 2) / PER;
    let who = -1, deep = -1, inside = 0;
    set.forEach(([cx, cy, R], n) => {
      let d = R - Math.hypot(u - cx, v - cy);
      if (d <= 0) return;
      if (how === 'law' || how === 'chord' || how === 'apart') {
        set.forEach(([qx, qy, Q], m) => {
          const D = Math.hypot(qx - cx, qy - cy);
          if (m === n || D >= R + Q) return;
          const ex = (qx - cx) / D, ey = (qy - cy) / D;
          const along = (u - cx) * ex + (v - cy) * ey, off = (v - cy) * ex - (u - cx) * ey;
          if (Math.abs(off) > halfWall(R, Q, D)) return;
          d = Math.min(d, (how === 'chord' ? (D * D + R * R - Q * Q) / (2 * D) : wallAt(R, Q, D, off)) - along);
        });
      }
      if (d > 0 && (how === 'later' || d > deep)) { deep = d; who = n; }
      inside++;
    });
    if (who < 0 || (how === 'cut' && inside > 1)) continue;
    const c = deep < (how === 'apart' ? rim + 8 / PER : rim) ? [10, 10, 10] : set[who][3] === BLUE ? [200, 205, 255] : [255, 215, 180];
    px.set(c, 4 * (j * SIZE + i));
  }
  return films(px);
};

/* ---- the lab ---- */

const { page, close } = await openLab();
try {
  const raw = await page.evaluate(async ({ sets, SIZE, ZOOM }) => {
    const { lab } = window;
    await lab.create(256, 128);
    // A thin even grey, so the plate behind the pockets is one tone and never a film's colour.
    lab.dyeDisc(0.5, 0.5, 0.45, [0.3, 0.3, 0.3], 0.3);
    lab.flush();
    await lab.step(2);
    const out = {};
    for (const [name, set] of Object.entries(sets)) {
      const where = new Float32Array(160), film = new Float32Array(160);
      set.forEach(([u, v, r, f], i) => { where.set([u, v, r, 1], i * 4); film.set([0, 0, 0, f], i * 4); });
      lab.solver().setBubbles(where, set.length, film);
      await lab.step(1, { bubbleClear: 0 });
      // macroAmount 0: past 1.5 the zoom is a camera's, whose focus and black middles are not this question.
      const px = await lab.render(SIZE, { iridescence: 1, lampGround: 1, bubbleGlow: 0, bubbleTint: 0 },
        { zoom: ZOOM, macroAmount: 0, view: true, cx: 0.5, cy: 0.5, bubbles: 0.8 });
      let s = '';
      for (let i = 0; i < px.length; i += 8192) s += String.fromCharCode(...px.slice(i, i + 8192));
      out[name] = btoa(s);
    }
    return out;
  }, { sets: SETS, SIZE, ZOOM });
  const pic = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, films(Buffer.from(v, 'base64'))]));
  const px = (v) => `${v.toFixed(1)} px`;

  console.log('the reader, on painted pockets');
  {
    const eq = lawFor(eqA, eqB), un = lawFor(unA, unB);
    const good = [
      pairRead(paint(SETS.equal, 'law'), eqA, eqB, eq).worst,
      pairRead(paint(SETS.unequal, 'law'), unA, unB, un).worst,
      raftRead(paint(SETS.raftFirst, 'law'), hexagon).worst,
    ];
    check('it reads walls painted to the law as the law, to a pixel', good.every((v) => v <= 1), `worst miss: equal ${px(good[0])}, unequal ${px(good[1])}, raft ${px(good[2])}`);
    const old = [
      pairRead(paint(SETS.equal, 'later'), eqA, eqB, eq).worst,
      pairRead(paint(SETS.unequal, 'later'), unA, unB, un).worst,
      raftRead(paint(SETS.raftFirst, 'later'), hexagon).worst,
      raftRead(paint(SETS.raftLast, 'later'), hexagon).worst,
    ];
    check('and refuses the later circle whole, in every set', old.every((v) => v > 2 * BAR), `worst miss: equal ${px(old[0])}, unequal ${px(old[1])}, raft ${px(old[2])} and ${px(old[3])}`);
    const chord = pairRead(paint(SETS.unequal, 'chord'), unA, unB, un).worst;
    const depth = pairRead(paint(SETS.unequal, 'depth'), unA, unB, un).worst;
    check('and refuses a straight chord, and a split at equal depth, between unequal pockets', chord > BAR && depth > BAR, `chord ${px(chord)}, equal depth ${px(depth)}, bar ${BAR} px`);
    // Both stand evenly about the right place, so the middle of the gap alone would pass them.
    const none = ['cut', 'apart'].map((how) => [
      pairRead(paint(SETS.equal, how), eqA, eqB, eq).worst,
      pairRead(paint(SETS.unequal, how), unA, unB, un).worst,
      raftRead(paint(SETS.raftFirst, how), hexagon).worst,
    ]);
    check('and refuses two pockets with no shared wall: the overlap cut out to bare plate, or two walls standing apart', none.flat().every((v) => Number.isNaN(v)),
      `${none.flat().filter((v) => Number.isNaN(v)).length} of 6 pictures read as no wall at all`);
  }

  console.log('a pocket alone');
  for (const [name, mine, other] of [['aloneBlue', 1, 2], ['aloneRose', 2, 1]]) {
    const f = pic[name];
    let own = 0, wrong = 0;
    const R = 0.08 * PER;
    for (let y = -R; y < R; y++) for (let x = -R; x < R; x++) {
      if (Math.hypot(x, y) > R - 8) continue;
      const v = at(f, x, y);
      if (v === mine) own++; else if (v === other || v === 3) wrong++;
    }
    // From the film to the first bare plate outside it, on sixteen lines.
    let far = 0;
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8 + 0.1;
      let s = R / 2;
      while (s < 2 * R && at(f, Math.cos(a) * s, Math.sin(a) * s) !== 3) s += 0.25;
      far = Math.max(far, Math.abs(s - R));
    }
    check(`${name === 'aloneBlue' ? 'film 0 is blue' : 'film 0.35 is rose'} right across a pocket alone, and the pocket is a disc of its own radius`,
      own > 0.97 * Math.PI * (R - 8) ** 2 && wrong === 0 && far <= 3, `${own} px of its film, ${wrong} of any other, edge within ${px(far)} of ${px(R)}`);
  }

  console.log('two pockets pressed together');
  const pair = (id, name, blue, rose, first, swapped) => {
    const law = lawFor(blue, rose);
    widest = 0;
    const a = pairRead(pic[first], blue, rose, law), b = pairRead(pic[swapped], blue, rose, law);
    const gap = widest;
    const ma = pairRead(pic[first], blue, rose, mainFor(blue, rose, false));
    const mb = pairRead(pic[swapped], blue, rose, mainFor(blue, rose, true));
    absent[id] = ma.mean <= MAINS && mb.mean <= MAINS;
    owedCheck(id, name, a.worst <= BAR && b.worst <= BAR,
      `worst miss ${px(a.worst)}, and ${px(b.worst)} with the list the other way round (bar ${BAR}); widest wall ${px(gap)} (bar ${WALL}); mean side ${px(a.side)} and ${px(b.side)}; from the later circle's own edge ${px(ma.mean)} and ${px(mb.mean)}`);
  };
  pair('facet', 'between equal pockets the wall is the straight midline, whichever was listed first', eqA, eqB, 'equal', 'equalSwapped');
  pair('arc', 'between unequal pockets it is the arc their pressures bend it to, whichever was listed first', unA, unB, 'unequal', 'unequalSwapped');
  {
    // The free side: straight up out of each centre, clear of the other pocket.
    const misses = [];
    for (const name of ['equal', 'equalSwapped', 'unequal', 'unequalSwapped']) for (const [cx, , R] of SETS[name]) {
      const x = sx(cx) - SIZE / 2;
      for (const way of [-1, 1]) {
        let s = R * PER / 2;
        while (s < 2 * R * PER && at(pic[name], x, way * s) !== 3) s += 0.25;
        misses.push(Math.abs(s - R * PER));
      }
    }
    check('and each keeps its own radius on its free side', Math.max(...misses) <= 3, `worst ${px(Math.max(...misses))} over ${misses.length} edges`);
  }

  console.log('seven pockets, one in the middle');
  {
    widest = 0;
    const a = raftRead(pic.raftFirst, hexagon), b = raftRead(pic.raftLast, hexagon);
    const gap = widest;
    const ma = raftRead(pic.raftFirst, underRing), mb = raftRead(pic.raftLast, wholeDisc);
    // A hexagon is only 8 to 10 px from main's shapes here, so the pair, which tells them apart by 33, has a say.
    absent.raft = absent.facet && ma.mean <= MAINS && mb.mean <= MAINS;
    owedCheck('raft', 'the middle one is a hexagon, listed first or last', a.worst <= BAR && b.worst <= BAR,
      `worst miss ${px(a.worst)} first, ${px(b.worst)} last (bar ${BAR}); widest wall ${px(gap)} (bar ${WALL}); from main's scrap under the ring ${px(ma.mean)}, from its whole disc ${px(mb.mean)}`);
  }
} finally {
  await close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed${owed.size ? ` (owed: ${[...owed].join(', ')})` : ''}`);
if (failed.length) process.exit(1);
