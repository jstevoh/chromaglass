/**
 * Does a puff blow the way it was aimed? (PLAN 57-32c, 57-32b)
 *
 *   npm run strawaim
 *   npm run strawaim -- --owed=wall,area     (while neither is built)
 *
 * On a rocked dish a drum's puff goes straight down the side the dish is tipping to (57-32), so
 * what the lean began the breath carries on. The song picks the way (`Straw`, lib/airSong.ts) and
 * `puffAt` (lib/areaBreath.ts) lays it on the plate, and there it is turned off the lean twice:
 *
 *   `wall`   (57-32c) a straw above or below a wide wall is brought into the picture by squeezing
 *            its place and its way together, the short side more than the long, and a slanting
 *            arrow squeezed one way points elsewhere: 19 degrees off on a 16:9 wall, 27 on a 21:9
 *            screen. A puff's way on the wall is the way it was aimed, on every screen.
 *   `area`   (57-32b) a Blow cord laid on an area of the plate is laid with no view, and with no
 *            view nothing turns it back by the dish's own turn, so it leaves the lean by that
 *            whole angle. The straw is held in the room and not glued to the glass: about its area's
 *            middle it stands, and blows, the same way on the wall however far the dish has turned.
 *
 * Round them, true today, each a way a careless fix would go wrong:
 *
 *   - every puff is still in the picture, footprint and all, which is what the squeeze is for;
 *   - it still blows inward, past the same side of the middle as it was aimed to, and not at it;
 *   - puffs still come from all round the picture, the opposite of one from straight across it,
 *     and reach its edges: a straw parked at the middle would keep any way it was told;
 *   - where the picture already holds the straw it stands where the song put it;
 *   - and in an area, with the dish not turned, the breath is the one it always was: an area is
 *     not the picture and is not fitted to it.
 *
 * Arithmetic only: `puffAt` called with every way round the clock, and the app's own hands
 * (`AreaHands`) for the area. `npm run airbeat` plays the same straw through whole songs, and
 * holds a build's walk and a drop's sweep in the picture too; run both.
 *
 * `--owed=` prints a line without failing the run while it is wrong in the way described, and
 * fails it once the line passes, or once it is wrong in any other way.
 */
import { puffAt, PUFF_ORBIT, PUFF_SKEW, PUFF_R, RIM_ORBIT } from '../src/lib/areaBreath.ts';
import { AreaHands, plateArea } from '../src/lib/areaCords.ts';
import { PLATE_SPAN } from '../src/lib/pointerPlate.ts';

const IDS = ['wall', 'area'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

const L = 128, R = L / 2, DEG = 180 / Math.PI, turned = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** The picture's half sides as the frame loop works them out (engine/frame/house.ts), and the dish turned under it. */
const screen = (w, h, plateAngle) => ({ viewHalfW: 0.5 * w / (PLATE_SPAN * Math.max(w, h)), viewHalfH: 0.5 * h / (PLATE_SPAN * Math.max(w, h)), plateAngle });
/** A place `x`, `y` from some middle, and a way, on the wall: the plate's own turned by the dish's angle (pointerOnPlate backwards). */
const onWall = (a, angle) => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: c * a.x - s * a.y, y: s * a.x + c * a.y, r: a.r, dx: c * a.dx - s * a.dy, dy: s * a.dx + c * a.dy };
};

// ── The whole plate, seen on a wall ─────────────────────────────────────
const SCREENS = [['a 16:9 wall', 1920, 1080, 19], ['an upright phone', 390, 844, 25], ['a phone on its side', 844, 390, 25], ['a 21:9 screen', 2520, 1080, 27], ['a square', 1000, 1000, 0]];
const ANGLES = [0, 1.1, -2.6], STEP = 5;
/** Every puff there is on one screen: each way round the clock, the straw to either side, blown out of it or into it, at both places it stands. */
const puffsOn = (w, h) => ANGLES.flatMap((plateAngle) => [PUFF_ORBIT, RIM_ORBIT].flatMap((orbit) => [PUFF_SKEW, -PUFF_SKEW].flatMap((side) => Array.from({ length: 360 / STEP }, (_, i) => {
  const v = screen(w, h, plateAngle), at = { angle: i * STEP / DEG, turn: Math.PI + side, orbit };
  const p = puffAt({}, R, R, R, 1, at, L, v), on = onWall({ ...p, x: p.x - R, y: p.y - R }, plateAngle);
  const meant = { x: Math.cos(at.angle) * orbit * R, y: Math.sin(at.angle) * orbit * R, way: at.angle + at.turn };
  return { v, on, meant, orbit, off: Math.abs(turned(Math.atan2(on.dy, on.dx) - meant.way)) * DEG, side: Math.sign(side), long: Math.hypot(on.dx, on.dy) };
}))));
const all = SCREENS.map(([name, w, h, before]) => ({ name, before, puffs: puffsOn(w, h) }));
const seen = (x, y, r, v) => Math.abs(x) + r <= v.viewHalfW * L + 1e-6 && Math.abs(y) + r <= v.viewHalfH * L + 1e-6;
const count = (f) => all.map((s) => `${s.name} ${s.puffs.filter((p) => !f(p)).length}`).join(', ');
const every = (f) => all.every((s) => s.puffs.every(f));

const inView = (p) => seen(p.on.x, p.on.y, p.on.r, p.v) && p.on.r >= PUFF_R * R - 1e-9;
check('every puff is in the picture, its footprint whole', every(inView), `out of it: ${count(inView)}, of ${all[0].puffs.length} each`);
/*
  Which side of the middle a breath passes is the sign of its place crossed with its way, and how
  far it passes from it is the size. A tenth of a footprint is the least that is still past it.
*/
const past = (p) => p.on.x * p.on.dy - p.on.y * p.on.dx, inward = (p) => p.on.x * p.on.dx + p.on.y * p.on.dy < 0 && Math.sign(past(p)) === -p.side && Math.abs(past(p)) > 0.1 * p.on.r;
check('it blows inward, past the side of the middle it was aimed to, and not at it', every(inward), `not: ${count(inward)}`);
const reach = all.map((s) => ({ name: s.name, x: Math.max(...s.puffs.map((p) => (Math.abs(p.on.x) + p.on.r) / (p.v.viewHalfW * L))), y: Math.max(...s.puffs.map((p) => (Math.abs(p.on.y) + p.on.r) / (p.v.viewHalfH * L))), mid: Math.min(...s.puffs.map((p) => Math.hypot(p.on.x, p.on.y) / (Math.min(p.v.viewHalfW, p.v.viewHalfH) * L))) }));
const half = 180 / STEP, mirrored = all.every((s) => s.puffs.every((p, i) => { const q = s.puffs[Math.floor(i / (2 * half)) * 2 * half + ((i % (2 * half)) + half) % (2 * half)]; return Math.hypot(p.on.x + q.on.x, p.on.y + q.on.y) < 1e-6; }));
check('puffs come from all round it, each from straight across from its opposite, out to its edges', mirrored && reach.every((s) => s.x > 0.95 && s.y > 0.95 && s.mid > 0.2),
  `${mirrored ? 'each across' : 'NOT across'}; ${reach.map((s) => `${s.name} ${(100 * s.x).toFixed(0)}% of the way to a side, ${(100 * s.y).toFixed(0)}% up, ${(100 * s.mid).toFixed(0)}% out at the least`).join('; ')}`);
/*
  None of the screens holds the whole dish (the picture is two thirds of the dish's width at the
  most), so this one is a picture made wide enough, all round the clock at both places the straw
  stands and blown both ways, against no picture at all.
*/
const roomy = { viewHalfW: 0.5, viewHalfH: 0.5, plateAngle: 0 };
const loose = [PUFF_ORBIT, RIM_ORBIT].flatMap((orbit) => [1, -1].flatMap((amount) => Array.from({ length: 360 / STEP }, (_, i) => {
  const at = { angle: i * STEP / DEG, turn: Math.PI + PUFF_SKEW, orbit }, a = puffAt({}, R, R, R, amount, at, L, roomy), b = puffAt({}, R, R, R, amount, at, L, null);
  return Math.hypot(a.x - b.x, a.y - b.y, a.r - b.r, a.dx - b.dx, a.dy - b.dy);
})));
check('where the picture holds the whole dish the straw stands where the song put it', loose.length > 200 && Math.max(...loose) < 1e-6, `${loose.length} puffs, the furthest ${Math.max(...loose).toExponential(1)} cells away`);
const worst = all.map((s) => ({ ...s, off: Math.max(...s.puffs.map((p) => p.off)), long: Math.max(...s.puffs.map((p) => Math.abs(p.long - 1))) }));
owing('wall', 'on every screen a puff blows the way it was aimed, to a degree (57-32c)', worst.every((s) => s.off <= 1 && s.long < 1e-6),
  worst.map((s) => `${s.name} ${s.off.toFixed(1)}° off`).join(', '), worst.every((s) => Math.abs(s.off - s.before) < 1.5 && s.long < 1e-6));

// ── A patch of it ───────────────────────────────────────────────────────
/** One snare on a Blow cord laid on `areas[0]`, by the app's own hands: the breath at its first step, about the area's middle. */
const areas = [{ ...plateArea(5), x: 0.62, y: 0.4, r: 0.22 }];
const blownOn = (view, area) => {
  const hands = new AreaHands(), plate = plateArea(5), cord = { source: 'hits', feature: 'snareHit', setting: 'areaBlow', depth: 1, mode: 'gate', threshold: 0.3, attack: 0.02, release: 0.2, area };
  let air = null;
  for (let i = 0; i < 8 && !air; i++) {
    hands.step([cord], areas, () => 1, 1 / 60, plate);
    hands.lay({ heat() {}, dye() {}, paddle() {}, blow(x, y, r, dx, dy, share) { air = { x, y, r, dx, dy, share }; } }, L, 1 / 60, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, dice: () => 0.5, plate, view });
  }
  if (!air) throw new Error('strawaim: a snare on a Blow cord blew nothing, so nothing here is measured');
  const a = area === undefined ? plate : areas[area];
  return { ...air, x: air.x - a.x * L, y: air.y - a.y * L };
};
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.r - b.r, a.dx - b.dx, a.dy - b.dy);
const bare = blownOn(null, 0), TURNS = [0.4, 1.1, -2.6];
// Three pictures, because a 16:9 one is wide enough to hold a footprint this size whole: an area
// squeezed into it by mistake moves by nothing there, by a fifth on a phone and a quarter at 21:9.
const ROOMS = [['a 16:9 wall', 1920, 1080], ['an upright phone', 390, 844], ['a 21:9 screen', 2520, 1080]];
const flat = ROOMS.map(([name, w, h]) => ({ name, gap: gap(blownOn(screen(w, h, 0), 0), bare) }));
check('with the dish not turned, a breath in an area is the one it always was, not fitted to the picture', flat.every((f) => f.gap < 1e-6) && Math.hypot(bare.x, bare.y) > 0.3 * areas[0].r * L, `${Math.hypot(bare.x, bare.y).toFixed(1)} cells from the middle of ${(areas[0].r * L).toFixed(1)}; moved ${flat.map((f) => `${f.gap.toFixed(1)} on ${f.name}`).join(', ')}`);
const swung = ROOMS.flatMap(([name, w, h]) => TURNS.map((angle) => { const p = blownOn(screen(w, h, angle), 0), on = onWall(p, angle); return { name, angle, way: turned(Math.atan2(on.dy, on.dx) - Math.atan2(bare.dy, bare.dx)), gap: gap(on, bare) }; }));
owing('area', 'a breath in an area is held in the room: with the dish turned under it, it stands and blows the same way on the wall (57-32b)', swung.every((s) => s.gap < 0.02),
  swung.slice(0, 3).map((s) => `the dish turned ${(s.angle * DEG).toFixed(0)}°, the breath ${(s.way * DEG).toFixed(0)}° off`).join(', '), swung.every((s) => Math.abs(turned(s.way - s.angle)) < 0.01));
/*
  And a breath on the whole plate, by the same hands: it is told the picture and the dish's angle,
  so it stands in the picture whichever way the dish has turned, and in the same place on the wall.
*/
const plain = ROOMS.map(([name, w, h]) => {
  const v = screen(w, h, 0), still = blownOn(v), on = TURNS.map((angle) => onWall(blownOn(screen(w, h, angle)), angle));
  return { name, in: [still, ...on].every((p) => seen(p.x, p.y, p.r, v)), gap: Math.max(...on.map((p) => gap(p, still))), moved: gap(still, blownOn(null)) };
});
check('a breath on the whole plate is fitted into the picture and held in the room', plain.every((p) => p.in && p.gap < 0.02) && plain.some((p) => p.moved > 1), plain.map((p) => `${p.name}: ${p.in ? 'in it' : 'OUT of it'}, ${p.gap.toFixed(2)} cells off with the dish turned, ${p.moved.toFixed(1)} from where it stood with no picture`).join('; '));

console.log(failed ? `${failed} failed` : `all passed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
