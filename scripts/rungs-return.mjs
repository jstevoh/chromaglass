#!/usr/bin/env node
/**
 * The laptop's plate comes back at the size it had when the wall closes
 * (PLAN 13-native-1h-2m), replayed on the engine's own governor feed.
 *
 *   npm run rungsreturn
 *
 * What was reported. On the owner's MacBook Pro with the projector at
 * 3840x2160, closing the projector wall left the laptop's plate drawn at half
 * its pixels: the canvas read 663x342 ("50% pixels") 4 and 24 seconds after
 * the wall closed and 1326x684 by 44 seconds (the plan log of 2026-12-24,
 * 13-native-1h-2, second reading). The plate was soft on the laptop for most
 * of a minute after every wall.
 *
 * What it was. The canvas is governed on a ladder of rungs (a solver grid and
 * the pixels the plate is drawn at), and the ladder is the laptop's or, while
 * a wall is attached, the wall's own (`qualityLadder` in src/lib/platform.ts).
 * `govern` in src/engine/governor.ts builds a new governor when the ladder
 * changes, and opens it on the rung the old one was on if the new ladder has
 * a rung spelled the same, otherwise on the new ladder's start. Neither is
 * right when a wall closes. The wall's rungs are shares of the wall's own
 * pixels and the laptop's are device pixels a point, so "512 at 1" on the
 * wall (all of 3840x2160) and "512 at 1" on a Retina laptop (half its
 * pixels) are the same words for different pictures; and the laptop's start
 * is that same half-pixel rung, which is where a launch opens before anything
 * has been measured. The laptop had held its full pixels for the whole show
 * up to the wall, and that was forgotten: the governor went back to the
 * launch rung and climbed again by the clocks a launch climbs by.
 *
 * What is held here. `makeGovernor` is the engine's (the same function the
 * page and the Dawn helper run), driven as `setStage` drives it: the stage
 * box set or cleared, then `govern(renderer, false)`, which is what
 * `reladderRef` calls (read from the source at the end, so the line goes red
 * the day that wiring is cut). Frames are made: a 120 Hz laptop whose plate
 * costs what Lava Lamp, quiet, cost on the owner's Mac (scripts/rungs-measured.mjs),
 * and a wall whose frame costs the 8.9 ms the 4K wall read, fed at the wall's
 * own 60 Hz (a fed wall's refresh clocks the plate, PLAN 13-native-1h-2h).
 *
 * 1. A laptop that has climbed above its launch rung, a wall attached for
 *    half a minute, the wall closed: the governor opens on the rung the
 *    laptop was left on, in that same call, and holds it for the next twenty
 *    seconds. Before the fix it opened on the launch rung (printed).
 * 2. The same wall attached again opens on the rung that wall was left on,
 *    not on the wall ladder's start.
 * 3. Nothing is invented. A launch with the wall already up has never drawn
 *    the laptop's ladder, so closing the wall opens the laptop as before (the
 *    same-spelled rung, else the start). This is the gap the plan log names;
 *    the line holds that the memory is not guessed at.
 * 4. A wall whose size changes (one stage to another) keeps the rung it is
 *    on now, as before, not one remembered from the earlier size: there the
 *    rungs mean the same thing and the newest reading is the better one.
 *    The plate is made to fall on the second size by the governor's ordinary
 *    rule (a drawing too dear for the refresh), and must stay fallen when the
 *    first size comes back. (What a smaller or larger wall opens on is 6.)
 * 5. A renderer started fresh forgets what was left: it may be another GPU.
 * 6. A rung on a wall is a share of that wall's pixels, so the same rung on a
 *    smaller wall is a smaller picture. A plate too dear for a whole 4K wall
 *    falls to half of it, which is 1920x1080; the projector then changes to
 *    1920x1080, and half of that is 960x540, a quarter of what the GPU was
 *    drawing a moment before (read on a Mac, PLAN 13-native-1h-2o). It must
 *    open on the largest share that draws no more than it was drawing, and go
 *    back to where it was when the 4K wall comes back. Read too for a second
 *    wall whose ladder is spelled the same as the first (2560x1440), for a
 *    size passed through on the way, for a wall seen too briefly to have
 *    proven anything, and for a plate that held the 4K wall whole.
 *
 * What this cannot see: why the climb back took 24 to 44 seconds on the Mac
 * and not the ten or so the climb clocks give, and the laptop's layer
 * dropping every other surface in that stretch. Those are the show Mac's to
 * read (docs/plan/needs/13-native-1h-2n-mbp.md).
 */
import { readFileSync } from 'node:fs';
import { lavaQuiet } from './rungs-measured.mjs';

globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
// A Retina laptop: two device pixels a point (`devicePixels` in lib/platform.ts reads this).
// The address is there because src/sim/stepping.ts reads it for a pinned rung the moment a window exists; empty, nothing is pinned.
globalThis.window ??= { location: { search: '' } };
globalThis.window.devicePixelRatio = 2;

const store = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } },
  configurable: true, writable: true,
});
/** Seconds since the app started; the governor's clock and `performance.now`. */
let clock = 0;
performance.now = () => clock * 1000;

const { makeGovernor } = await import('../src/engine/governor');
const { qualityLadder } = await import('../src/lib/platform');

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push(!!ok);
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/** The laptop's panel, and the projector: a wall that is fed clocks the plate by its own refresh (PlateClock, PLAN 13-native-1h-2h). */
const MAC_HZ = 120.5;
const WALL_HZ = 60;
const WALL = { width: 3840, height: 2160 };
/**
 * The plates. `draw` is the GPU's milliseconds to draw one frame at one pixel
 * a point (or, on a wall, at all of the wall's pixels), and a rung's drawing
 * costs that times its pixels, the square of its `dpr`: the steps are Lava
 * Lamp's, quiet, as read on the owner's Mac. The laptop's drawing is cheap
 * enough that its full pixels fit a 120 Hz refresh beside a step, which is
 * what the Mac showed (the plate box stood at 1326x684, two pixels a point,
 * before the wall and again by 44 seconds after it). The wall's is the 4K
 * reading: 8.9 ms a frame with one 512² step, so 4.6 ms of drawing.
 */
const laptopPlate = { name: 'the laptop', hz: MAC_HZ, draw: 0.3, grids: lavaQuiet.grids };
const wallPlate = { name: 'the 4K wall', hz: WALL_HZ, draw: 4.6, grids: lavaQuiet.grids };
const renderer = { info: { renderer: 'gpu A', gpuClass: 'strong' } };
const text = (r) => (r ? `${r.grid}²@${r.dpr}` : 'none');
const same = (a, b) => Boolean(a && b) && a.grid === b.grid && a.dpr === b.dpr;

/** One launch: the engine's feed on fresh boxes, the clock where it is, the step memory emptied so each launch opens as a first one. */
function launch(stage) {
  store.clear();
  const refs = {
    governorRef: { current: null },
    stageRef: { current: stage },
    gridCapRef: { current: Number.POSITIVE_INFINITY },
    tier: 'local',
    livePresetRef: { current: 'a look' },
  };
  const fed = makeGovernor(refs);
  fed.govern(renderer, true);
  /** What `setStage` does: the stage box, then `reladderRef`. */
  const stageTo = (s) => { refs.stageRef.current = s; fed.govern(renderer, false); return refs.governorRef.current.rung; };
  return { fed, refs, stageTo, rung: () => refs.governorRef.current.rung };
}

/**
 * Frames for `seconds` on whatever governor the box holds, as
 * scripts/rungs-measured.mjs feeds them (a step's GPU ms within ±10%, the
 * step rate's share of steps a frame, the drawing priced by the rung's
 * pixels), on the running clock so a governor
 * built by a re-ladder is fed times after its own start. Returns the lowest
 * rung index it stood on, so "held" can be said of the whole stretch.
 */
function drive(l, plate, seconds, seed = 1) {
  let x = seed >>> 0;
  const rand = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32; };
  // A frame whose GPU work is longer than a refresh lands on a later one:
  // the frame after it is that many refreshes long. Every plate here but the
  // dear one in case 4 fits its refresh, so their frames are one refresh each.
  let refreshes = 1;
  let owed = 0;
  let lowest = l.refs.governorRef.current.rungIndex;
  const until = clock + seconds;
  while (clock < until) {
    const g = l.refs.governorRef.current;
    const dtS = refreshes / plate.hz;
    clock += dtS;
    const m = plate.grids[g.rung.grid] ?? { step: plate.grids[512].step * (g.rung.grid / 512) ** 2, lag: 6, misses: 0 };
    owed += dtS * g.stepRate;
    const steps = Math.floor(owed + 1e-9);
    owed -= steps;
    const read = m.step * (1 + 0.2 * (rand() - 0.5));
    g.hearLag(m.lag);
    const work = plate.draw * g.rung.dpr ** 2 + read * steps;
    g.sample(dtS, 0.5, clock, false, work, read, steps, steps >= 2);
    refreshes = Math.max(1, Math.ceil(work * plate.hz / 1000));
    lowest = Math.max(lowest, g.rungIndex);
  }
  return lowest;
}

const laptop = qualityLadder('local', 'strong', null, Number.POSITIVE_INFINITY);
const wall = qualityLadder('local', 'strong', WALL, Number.POSITIVE_INFINITY);
console.log(`  the laptop's ladder ${laptop.rungs.map(text).join(' ')}, opens ${text(laptop.rungs[laptop.start])}; the 4K wall's ${wall.rungs.map(text).join(' ')}, opens ${text(wall.rungs[wall.start])}`);

// ── 1 and 2: a laptop that has climbed, a wall for half a minute, the wall closed, the wall again ──
{
  clock = 0;
  const l = launch(null);
  const opened = l.rung();
  drive(l, laptopPlate, 40);
  const home = l.rung();
  const homeAt = l.refs.governorRef.current.rungIndex;
  check('the setup means something: a quiet laptop opens on its launch rung at half its pixels and climbs above it within 40 s',
    same(opened, laptop.rungs[laptop.start]) && opened.dpr === 1 && homeAt < laptop.start && home.dpr === 2,
    `opened ${text(opened)}, on ${text(home)} after 40 s`);

  const onWall = l.stageTo(WALL);
  drive(l, wallPlate, 30, 2);
  const wallLeft = l.rung();
  check('the wall attached draws on the wall\'s own ladder, and a wall never drawn on, met from a rung it does not have, opens on its start',
    !wall.rungs.some((r) => same(r, home)) && same(onWall, wall.rungs[wall.start]) && l.refs.governorRef.current.rungs.map(text).join(' ') === wall.rungs.map(text).join(' '),
    `opened ${text(onWall)}, on ${text(wallLeft)} after 30 s`);

  const back = l.stageTo(null);
  check('13-native-1h-2m: the wall closed, the laptop\'s plate opens on the rung it was left on, in that call, not on the launch rung at half its pixels',
    same(back, home) && l.refs.governorRef.current.rungs.map(text).join(' ') === laptop.rungs.map(text).join(' '),
    `left on ${text(home)}, back on ${text(back)} (the launch rung is ${text(laptop.rungs[laptop.start])})`);
  const lowest = drive(l, laptopPlate, 20, 3);
  check('and holds it: twenty seconds of the same quiet plate never stand below that rung',
    lowest <= homeAt && l.refs.governorRef.current.rungIndex <= homeAt,
    `lowest rung ${text(laptop.rungs[lowest])}, ends ${text(l.rung())}`);

  const again = l.stageTo(WALL);
  check('13-native-1h-2m: the same wall attached again opens on the rung that wall was left on',
    same(again, wallLeft),
    `left on ${text(wallLeft)}, back on ${text(again)} (the wall's start is ${text(wall.rungs[wall.start])})`);

  // The memory is of the last leaving, not the first. The laptop's plate
  // grows dear (a drawing of 14 ms at one pixel a point, which fits no 8.3 ms
  // refresh on any rung) and falls by the governor's ordinary rule to a rung
  // that is neither the one it climbed to nor its launch rung; a third wall
  // comes and goes, and the laptop has to open where it fell to. A feed that
  // kept only the first rung it ever stored for a ladder would hand back the
  // climbed one, on a plate that has just shown it cannot hold it.
  drive(l, wallPlate, 10, 5);
  l.stageTo(null);
  drive(l, { ...laptopPlate, draw: 14 }, 20, 6);
  const fallen = l.rung();
  l.stageTo(WALL);
  drive(l, wallPlate, 10, 7);
  const backFallen = l.stageTo(null);
  check('the rung remembered is the one the laptop was last left on: fallen since the first wall, it returns from the third to where it fell, not to where it once climbed',
    !same(fallen, home) && !same(fallen, laptop.rungs[laptop.start]) && same(backFallen, fallen),
    `climbed to ${text(home)}, fell to ${text(fallen)}, back on ${text(backFallen)} (the launch rung is ${text(laptop.rungs[laptop.start])})`);
}

// ── 3: nothing invented for a ladder never drawn on ──
{
  clock = 0;
  const l = launch(WALL);
  drive(l, wallPlate, 30);
  const was = l.rung();
  const back = l.stageTo(null);
  const spelled = laptop.rungs.find((r) => same(r, was));
  const expected = spelled ?? laptop.rungs[laptop.start];
  check('a launch with the wall already up has no laptop rung to return to: closing the wall opens the laptop as before (the same-spelled rung, else the start)',
    same(back, expected),
    `wall on ${text(was)}, laptop opens ${text(back)}, expected ${text(expected)}`);
}

// ── 3b: the same-spelled rung, where it is not the start ──
{
  // Case 3 cannot tell "the rung spelled the same" from "the start": the only
  // rung a wall's ladder shares with the laptop's is 512²@1, which is the
  // laptop's launch rung. The other way round it can be told: a laptop still
  // on its launch rung (no frame drawn yet) meets a 4K wall for the first
  // time. The wall has that rung, and it is one above the wall's own start,
  // so a feed that dropped the same-spelled rule whenever a stage comes or
  // goes would open the wall a rung lower than main does today.
  clock = 0;
  const l = launch(null);
  const was = l.rung();
  const onWall = l.stageTo(WALL);
  check('a first wall met from a rung it also has opens on that rung, as before, not on the wall\'s start',
    same(was, laptop.rungs[laptop.start]) && same(onWall, was) && !same(onWall, wall.rungs[wall.start]),
    `laptop on ${text(was)}, wall opens ${text(onWall)} (the wall's start is ${text(wall.rungs[wall.start])})`);
}

// ── 3c: a wall of another size finds no memory ──
{
  // The memory is kept by the ladder's spelling, so a 1920x1080 wall after a
  // 4K one is a ladder never drawn on and opens as it always has: the rung
  // spelled as the laptop's, else its start. The 4K wall is held only three
  // seconds, so it is left on a rung (its start, three quarters of the wall's
  // pixels) that the smaller wall also has and would not open on: a feed that
  // handed any wall the last wall's rung would show here.
  clock = 0;
  const small = { width: 1920, height: 1080 };
  const a = qualityLadder('local', 'strong', small, Number.POSITIVE_INFINITY);
  const l = launch(null);
  drive(l, laptopPlate, 40);
  const home = l.rung();
  l.stageTo(WALL);
  drive(l, wallPlate, 3, 2);
  const wallLeft = l.rung();
  l.stageTo(null);
  const onSmall = l.stageTo(small);
  const expected = a.rungs.find((r) => same(r, home)) ?? a.rungs[a.start];
  check('a wall of another size has no rung remembered: it opens as before (the rung spelled as the laptop\'s, else its start), not on the rung the 4K wall was left on',
    a.rungs.some((r) => same(r, wallLeft)) && !same(wallLeft, expected) && same(onSmall, expected),
    `4K wall left on ${text(wallLeft)}, laptop on ${text(home)}, the 1920x1080 wall opens ${text(onSmall)}, expected ${text(expected)}`);
}

// ── 4: one wall size to another keeps the rung it is on now ──
{
  clock = 0;
  const small = { width: 1920, height: 1080 };
  const large = { width: 2560, height: 1440 };
  const a = qualityLadder('local', 'strong', small, Number.POSITIVE_INFINITY);
  const b = qualityLadder('local', 'strong', large, Number.POSITIVE_INFINITY);
  const l = launch(small);
  drive(l, { ...laptopPlate, hz: WALL_HZ }, 40);
  const onSmall = l.rung();
  const onLarge = l.stageTo(large);
  // Down the larger wall's ladder by the governor's ordinary rule: the plate
  // grows dear there (a drawing of 24 ms, which no longer fits a 16.7 ms
  // refresh, so its frames land on every second one). Not
  // `failRung`: a rung that ran out of memory is carried as failed onto every
  // ladder, which would keep the plate off it on the way back whatever this
  // feed remembered, and the line below would hold with the rule broken.
  drive(l, { ...laptopPlate, hz: WALL_HZ, draw: 24 }, 20, 4);
  const fell = l.rung();
  const backSmall = l.stageTo(small);
  check('a wall resized keeps the rung it is on (the two sizes differ only in the 1024² rung), and resized back keeps the rung it has fallen to, not the one remembered',
    a.rungs.map(text).join(' ') !== b.rungs.map(text).join(' ') && same(onLarge, onSmall) && !same(fell, onSmall) && a.rungs.some((r) => same(r, fell)) && same(backSmall, fell),
    `on ${text(onSmall)} at 1920x1080, ${text(onLarge)} at 2560x1440, fell to ${text(fell)}, back at 1920x1080 on ${text(backSmall)}`);
}

// ── 5: a fresh renderer forgets ──
{
  clock = 0;
  const l = launch(null);
  drive(l, laptopPlate, 40);
  const home = l.rung();
  l.stageTo(WALL);
  drive(l, wallPlate, 10, 2);
  // The renderer restarts under the wall (a lost device), with nothing stored to open on.
  store.clear();
  l.fed.govern(renderer, true);
  const onWall = l.rung();
  const back = l.stageTo(null);
  // What a launch under the wall opens the laptop on (case 3): the rung spelled the same, else the start.
  const expected = laptop.rungs.find((r) => same(r, onWall)) ?? laptop.rungs[laptop.start];
  check('a renderer started fresh under the wall forgets the laptop\'s rung: it may be another GPU, and its ladder opens as a launch\'s',
    !same(back, home) && same(back, expected),
    `left on ${text(home)} before the restart, laptop opens ${text(back)}`);
}

// ── 6: a smaller wall is drawn with the pixels the last one was drawn with ──
{
  const HD = { width: 1920, height: 1080 };
  const QHD = { width: 2560, height: 1440 };
  /**
   * A plate's price on a wall of this size. `draw` is at all of the wall's
   * pixels, and the walls here differ in how many that is, so each plate is
   * given its price on the 4K wall and charged by the pixel on the others.
   */
  const priced = (draw, size) => ({ ...wallPlate, draw: (draw * size.width * size.height) / (WALL.width * WALL.height) });
  const DEAR = 24;
  const pixels = (size, r) => Math.round(size.width * r.dpr) * Math.round(size.height * r.dpr);
  const drawn = (size, r) => `${Math.round(size.width * r.dpr)}x${Math.round(size.height * r.dpr)} (${text(r)})`;
  /** A 4K wall whose plate is too dear to draw whole, left until the governor has settled at half. */
  const fallen = () => {
    clock = 0;
    store.clear();
    const l = launch(WALL);
    drive(l, priced(DEAR, WALL), 40, 5);
    return l;
  };
  /** The largest share on this grid that draws no more than `most` pixels on this wall. */
  const fits = (size, grid, most) => qualityLadder('local', 'strong', size, Number.POSITIVE_INFINITY).rungs
    .filter((r) => r.grid === grid && pixels(size, r) <= most * 1.01)
    .sort((a, b) => b.dpr - a.dpr)[0];

  {
    const l = fallen();
    const on4k = l.rung();
    const most = pixels(WALL, on4k);
    const onHd = l.stageTo(HD);
    const wanted = fits(HD, on4k.grid, most);
    check('a plate that fell to half of a 4K wall is drawn whole when the wall changes to 1920x1080: the same pixels, not a quarter of them',
      on4k.dpr === 0.5 && wanted.dpr === 1 && same(onHd, wanted),
      `4K drawn at ${drawn(WALL, on4k)}, then 1920x1080 at ${drawn(HD, onHd)}, expected ${drawn(HD, wanted)}`);
    // What this says is that the governor leaves alone a frame that costs what the last
    // one did. That a real GPU charges by the pixel is the plate's assumption, not a
    // finding; the reading on a real wall is `npm run macshell -- --modechange`.
    drive(l, priced(DEAR, HD), 12, 6);
    const held = l.rung();
    check('and it holds there, for the next twelve seconds, if a pixel costs what it did',
      same(held, wanted), `on ${text(held)} after 12 s, opened on ${text(onHd)}`);
    const back = l.stageTo(WALL);
    check('and the 4K wall coming back opens on the half it was left on, not whole, which is four times the pixels',
      same(back, on4k), `back at 4K on ${drawn(WALL, back)}, left on ${text(on4k)}`);
  }
  {
    // Both walls are over the 1024² rung's limit, so their ladders are spelled the same.
    const l = fallen();
    const on4k = l.rung();
    const onQhd = l.stageTo(QHD);
    const wanted = fits(QHD, on4k.grid, pixels(WALL, on4k));
    check('a smaller wall whose ladder is spelled the same as the last one is fitted too (4K to 2560x1440)',
      on4k.dpr === 0.5 && wanted.dpr === 0.75 && same(onQhd, wanted),
      `4K drawn at ${drawn(WALL, on4k)}, then 2560x1440 at ${drawn(QHD, onQhd)}, expected ${drawn(QHD, wanted)}`);
  }
  {
    // Part of the way back up: 2560x1440 has nearly twice the pixels of 1920x1080 and fewer than half of 4K's.
    const l = fallen();
    const most = pixels(WALL, l.rung());
    const grid = l.rung().grid;
    const onHd = l.stageTo(HD);
    drive(l, priced(DEAR, HD), 12, 12);
    const onQhd = l.stageTo(QHD);
    check('a wall that grows part of the way back is drawn with the pixels carried, not whole and not at the half it was lifted from',
      same(onHd, fits(HD, grid, most)) && onQhd.dpr === 0.75 && same(onQhd, fits(QHD, grid, most)),
      `1920x1080 at ${drawn(HD, onHd)}, then 2560x1440 at ${drawn(QHD, onQhd)}`);
  }
  {
    // Lifted twice on the way down, and the way back is to the first.
    const l = fallen();
    const on4k = l.rung();
    const onQhd = l.stageTo(QHD);
    drive(l, priced(DEAR, QHD), 12, 13);
    const onHd = l.stageTo(HD);
    drive(l, priced(DEAR, HD), 12, 14);
    const back = l.stageTo(WALL);
    check('a wall that shrinks twice and comes back opens on what the largest was left on, not on the step between',
      on4k.dpr === 0.5 && onQhd.dpr === 0.75 && onHd.dpr === 1 && same(back, on4k),
      `4K ${text(on4k)}, 2560x1440 ${text(onQhd)}, 1920x1080 ${text(onHd)}, back at 4K on ${text(back)}`);
  }
  {
    // The plate grows far dearer on the small wall and falls below where the 4K wall had left it.
    const l = fallen();
    const on4k = l.rung();
    l.stageTo(HD);
    drive(l, priced(200, HD), 30, 15);
    const fell = l.rung();
    const back = l.stageTo(WALL);
    check('a plate that fell further on the smaller wall is not put back up by the larger one coming back',
      fell.grid * fell.dpr < on4k.grid * on4k.dpr && same(back, fell),
      `4K left on ${text(on4k)}, fell to ${text(fell)} at 1920x1080, back at 4K on ${text(back)}`);
  }
  {
    // How long proves it, from both sides: four seconds do not and nine do.
    clock = 0;
    store.clear();
    const l = launch(HD);
    drive(l, priced(160, HD), 60, 16);
    const onHd = l.rung();
    l.stageTo(WALL);
    drive(l, priced(160, WALL), 4, 17);
    const early = l.stageTo(HD);
    clock = 0;
    store.clear();
    const m = launch(WALL);
    const open4k = m.rung();
    drive(m, wallPlate, 9, 18);
    const on4k = m.rung();
    const late = m.stageTo(QHD);
    check('four seconds on a wall do not prove its pixels, and nine do',
      onHd.dpr < 1 && early.dpr <= onHd.dpr && early.grid <= onHd.grid && same(on4k, open4k) && on4k.dpr === 0.75 && late.dpr === 1 && late.grid === on4k.grid,
      `1920x1080 on ${text(onHd)}, 4 s at 4K, back on ${text(early)}; 4K on ${text(on4k)} for 9 s, then 2560x1440 on ${text(late)}`);
  }
  {
    // A window dragged smaller announces every size on the way, each a small step from the last.
    const l = fallen();
    const on4k = l.rung();
    for (let w = 3760; w > 1920; w -= 80) {
      const size = { width: w, height: Math.round(w * 9 / 16) };
      l.stageTo(size);
      drive(l, priced(DEAR, size), 0.1, 7);
    }
    const onHd = l.stageTo(HD);
    check('a wall that shrinks by small steps ends where one that shrinks at once does',
      same(onHd, fits(HD, on4k.grid, pixels(WALL, on4k))), `4K on ${text(on4k)}, dragged to 1920x1080 on ${text(onHd)}`);
  }
  {
    // Half is what 1920x1080 could carry; two seconds at 4K do not prove four times that.
    clock = 0;
    store.clear();
    const l = launch(HD);
    const HEAVY = 160;
    drive(l, priced(HEAVY, HD), 60, 8);
    const onHd = l.rung();
    l.stageTo(WALL);
    drive(l, priced(HEAVY, WALL), 2, 9);
    const on4k = l.rung();
    const back = l.stageTo(HD);
    check('a larger wall seen for two seconds proves nothing: the smaller one comes back on what it had fallen to',
      onHd.dpr < 1 && back.dpr <= onHd.dpr && back.grid <= onHd.grid,
      `1920x1080 fell to ${text(onHd)}, 4K on ${text(on4k)} for 2 s, back on ${text(back)}`);
  }
  {
    clock = 0;
    store.clear();
    const l = launch(WALL);
    drive(l, wallPlate, 40, 10);
    const on4k = l.rung();
    const onHd = l.stageTo(HD);
    drive(l, wallPlate, 12, 11);
    const back = l.stageTo(WALL);
    check('a plate that holds the 4K wall whole is whole on the smaller one and whole again on the way back',
      on4k.dpr === 1 && onHd.dpr === 1 && back.dpr === 1,
      `4K on ${text(on4k)}, 1920x1080 on ${text(onHd)}, back on ${text(back)}`);
  }
}

// ── the wiring: a stage that comes or goes re-ladders through `govern` ──
{
  // Read without comments: a call that has been commented out is still text in the file.
  const code = (path) => readFileSync(`${process.cwd()}/${path}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const mount = code('src/engine/mount.ts');
  const acts = code('src/engine/acts.ts');
  const setStageAt = acts.indexOf('stageRef.current =');
  const reladderAt = acts.indexOf('reladderRef.current();', setStageAt);
  check('the engine re-ladders through this feed when a stage comes or goes (src/engine/mount.ts binds `reladderRef` to `govern(…, false)`; src/engine/acts.ts sets the stage, then calls it)',
    mount.includes('reladderRef.current = () => { if (gpu.renderer && !gpu.cancelled) govern(gpu.renderer, false); };') && setStageAt >= 0 && reladderAt > setStageAt && reladderAt - setStageAt < 600,
    `stage set at character ${setStageAt}, re-ladder at ${reladderAt}`);
}

const failed = checks.filter((x) => !x).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
