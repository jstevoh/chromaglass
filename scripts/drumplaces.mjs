#!/usr/bin/env node
/**
 * The drums in different places (PLAN 57-24; `npm run drumplaces`, node only,
 * about a second; `-- --owed=places` until it is built).
 *
 * What is wrong. On a look with no areas a hand of the music's works the
 * middle of the dish, whichever drum it is on. So on a look with a drop on the
 * kick and another on the snare or the hats, both fall on one spot, and the eye
 * has only the color and the size of a drop to tell the drums apart by. Where a
 * thing happens is read sooner than what it is, so two drums in two places are
 * two drums at a glance.
 *
 * What is asked. Every hand such a look has on a drum is played alone through
 * the real parts, as `airbeat` does: the drum's onset into the hit source
 * (lib/hitSource.ts), the cord on the real hands (lib/areaCords.ts), and a sink
 * that writes down where on the dish the liquid went. Nothing here reads how
 * the place was written on the cord, so the build may write it as it likes.
 *
 *   - Two drums are half the dish's radius apart, or more. Half way out from the
 *     middle that is 60 degrees round; three places a third of a turn apart are 0.6
 *     apart at 0.36 of the radius out, which leaves the drops room in the picture.
 *   - A drum keeps to its place, hit after hit, and all its hands work there: a
 *     place that moves tells the eye nothing.
 *   - The place is in the picture. The picture is the dish's full width and,
 *     on a 16:9 screen, 9/16 of it the other way; held upright, a phone cuts the
 *     other two sides, and a dish that turns carries the place through both. So
 *     no place may be more than 9/16 of the radius from the middle, and no more than
 *     one drop in twelve may fall past that.
 *   - A look opened from a file keeps its places.
 *   - A hand with no Spot on its row is not moved by one (57-24b): a cord keeps its
 *     place when its control is changed, and a straw goes where the song puts it.
 *
 * What is not asked: that a look gets a hand on a drum it has none on (57-21 to
 * 57-29 hand those out, one kind to a look), and the looks in `AS_THEY_ARE`,
 * whose hands are where they are on purpose.
 */
import { AreaHands, hasSpot, isHandCord, plateArea, routeHandCords } from '../src/lib/areaCords.ts';
import { cordReading } from '../src/lib/sceneMap.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { setMasters } from '../src/lib/musicCords.ts';
import { sanitizePatch } from '../src/lib/sanitizeSettings.ts';
import { PRESETS } from '../src/presets.ts';
import { PRESET_AREAS } from '../src/lib/plateAreas.ts';

const owed = (process.argv.find(a => a.startsWith('--owed=')) ?? '').slice(7).split(',').includes('places');
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

const HZ = 60, L = 128, EVERY = 60, HITS = 120;
/**
 * Bars, all in the dish's radius. The show scatters a drop's slug by dice about
 * its hand's place, so a place is the mean of `HITS` drops thrown with seeded
 * dice, not one drop's; `KEEPS` is how far out nine of ten of them may fall.
 * `OUTSIDE` is the share of them that may fall past the picture's edge. `MIDDLE`
 * is how near the middle a place on it reads.
 */
const APART = 0.5, KEEPS = 0.3, TOGETHER = 0.2, IN_PICTURE = 9 / 16, OUTSIDE = 1 / 12, MIDDLE = 0.05;
const DRUMS = { kickHit: 'kick', snareHit: 'snare', hatsHit: 'hats' };
const QUIET = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

/** Looks whose drums stay where they are, and why. */
const AS_THEY_ARE = {
  classic: 'Lava Pop: the kick rolls the whole glass from the middle, and the snare and hats are a lamp with no hand on the dish (38w-36)',
  'stardust-collapse': 'the clap\'s palm is on the kick\'s spot so the two pushes add (59-38)',
  'moire-star': 'the snare\'s hand roams',
  'moire-waves': 'the snare\'s hand roams',
  'ferro-drop': 'a closeup that follows one drop, so another place is out of the picture',
};
/** Every drum hand of those, as it is today: where it works, in radii from the middle, and how much it lays a hit. */
const SPOTS = { 'kick pulse': [0, 0, 0.312], 'kick press': [0, 0, 0.079], 'kick bloom': [0, 0, 6.05], 'kick air': [0, 0, 1] };
const STAY = {
  // The snare's palm went when the snare became a lamp (PLAN 38w-36): what is left to hold is the kick's.
  classic: SPOTS,
  'stardust-collapse': { 'kick pulse': [0, 0, 0.531], 'kick bloom': [0, 0, 10.28], 'kick air': [0, 0, 1], 'snare areaPress': [0, 0, 0.134] },
  'moire-star': { ...SPOTS, 'snare areaStir': [0, 0, 31] },
  'moire-waves': { ...SPOTS, 'snare areaStir': [0, 0, 31] },
  'ferro-drop': { 'kick bloom': [0, 0, 6.05], 'kick air': [0, 0, 1], 'snare pulse': [0, 0, 0.312] },
};
/**
 * What two drums work on today in the looks that are asked, and how much each
 * hand lays a hit: the build moves these hands, and takes none away and turns
 * none down. A drum that is given another kind of hand (57-20 to 57-29) is read
 * by the hands it still has.
 */
const TODAY = {
  'acid-trip': { 'kick air': 1, 'kick bloom': 9.67, 'snare pulse': 0.5 }, 'worn-tape': { 'kick air': 1, 'kick bloom': 9.67, 'snare pulse': 0.5 },
  'night-sea': { 'kick air': 1, 'kick bloom': 7.26, 'snare pulse': 0.375 }, louche: { 'kick air': 1, 'kick bloom': 7.26, 'snare pulse': 0.375 },
  ...Object.fromEntries(['oil-and-water', 'fizz', 'magnet-garden', 'chemical-garden', 'ferro-paint', 'stack-ferro-garden'].map(id => [id, { 'kick air': 1, 'kick bloom': 6.05, 'snare pulse': 0.312 }])),
  ...Object.fromEntries(['neon-coral-reef', 'mushy-mushy', 'screen-maze', 'mirror-loop', 'false-colour'].map(id => [id, { 'kick air': 1, 'kick bloom': 5.44, 'hats pulse': 0.281 }])),
  'clock-glass': { 'kick air': 1, 'kick bloom': 8.46, 'kick pulse': 0.438, 'hats stone': 0.817 },
  splodascope: { 'kick air': 1, 'kick bloom': 6.05, 'kick pulse': 0.312, 'hats stone': 0.667 },
  'foam-cells': { 'kick air': 0.778, 'kick bloom': 4.23, 'kick pulse': 0.219, 'kick press': 0.055, 'hats stone': 0.583 },
};

/** How far apart the nearest two drums are today where it is not nothing: the hats' air stone lies off the middle (57-25), short of what is asked. */
const APART_TODAY = { 'clock-glass': 0.23, splodascope: 0.38, 'foam-cells': 0.48 };

/**
 * `cord` alone for `HITS` strikes of its drum, a second apart: where each hit's
 * liquid (or palm, paddle or heat) lay, weighted by how much, in radii from
 * the middle of the dish, and how much that was.
 */
function play(cord, look) {
  const hands = new AreaHands(), ear = new HitSource(), plate = plateArea(5), drum = DRUMS[cord.feature];
  const masters = setMasters({}, { audioImpact: look.settings.audioImpact || 0.45, kickBloom: 1 }, { passage: 1 });
  // The plate it falls on is the app's own choice: a cord on a plate the look has not got falls nowhere, and one on a back plate is not looked for here.
  const routed = [];
  routeHandCords([cord], 0, false, look.settings.layerCount ?? 1, routed);
  let seed = 7;
  const dice = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hits = Array.from({ length: HITS }, () => ({ x: 0, y: 0, w: 0 }));
  let into = null, onset = null;
  const put = (x, y, w) => { if (into && w > 0) { into.x += w * x; into.y += w * y; into.w += w; } };
  const sink = {
    heat: (x, y, k) => put(x, y, Math.abs(k)), dye: (x, y, k) => put(x, y, k), drop: (x, y, k) => put(x, y, k),
    liquid: (x, y, id, k) => put(x, y, k), paddle: (x, y) => put(x, y, 1), stone: (x, y, gas) => put(x, y, gas), blow() {},
  };
  for (let step = 0; step < EVERY * (HITS + 1); step++) {
    const time = 10 + step / HZ, hit = Math.floor(step / EVERY) - 1;
    if (step % EVERY === 0 && hit >= 0) onset = { at: time, last: hit % 2 ? 0.5 : 1, strength: hit % 2 ? 0.5 : 1 };
    const none = { at: null };
    ear.update({ ...QUIET, onsets: { kick: (drum === 'kick' && onset) || none, snare: (drum === 'snare' && onset) || none, hats: (drum === 'hats' && onset) || none } }, time);
    const ctx = { sound: QUIET, shape: null, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    hands.step(routed.flat(), null, (m, band) => cordReading(ctx, m, 0, band), 1 / HZ, plate, masters);
    into = hits[hit] ?? null;
    hands.lay(sink, L, 1 / HZ, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, plate, dice });
    for (const p of hands.presses) put(p.x, p.y, p.depth);
    // The kick's air is not laid by the sink: `lay` leaves where it goes for the dish's own step (38x-1).
    if (hands.airAt?.fired) put(hands.airAt.x, hands.airAt.y, hands.airAt.drive);
  }
  return hits.map(h => ({ x: (h.x / h.w + 0.5) / (L / 2) - 1, y: (h.y / h.w + 0.5) / (L / 2) - 1, w: h.w }));
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mean = (ps) => ({ x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length });

/** A look's hands on the drums, each with its place. A straw is not one: it blows from a new side on every hit by design (57-20). */
function handsOf(look, cords = look.settings.sceneMappings ?? []) {
  return cords.filter(m => m.enabled !== false && m.depth && m.area === undefined && isHandCord(m) && DRUMS[m.feature] && m.setting !== 'areaBlow' && m.setting !== 'areaHue')
    .map(cord => {
      const hits = play(cord, look), at = mean(hits);
      return { drum: DRUMS[cord.feature], name: `${DRUMS[cord.feature]} ${cord.role ?? cord.setting}`, at, least: Math.min(...hits.map(h => h.w)), lays: hits.reduce((n, h) => n + h.w, 0) / HITS, strays: hits.map(h => dist(h, at)).sort((a, b) => a - b)[Math.floor(0.9 * HITS)], outside: hits.filter(h => !(Math.hypot(h.x, h.y) <= IN_PICTURE)).length };
    });
}
const drumsOf = (hands) => [...new Set(hands.map(h => h.drum))].sort((a, b) => 'kick snare hats'.indexOf(a) - 'kick snare hats'.indexOf(b));
/** The nearest two hands on two different drums. */
function nearest(hands) {
  let best = { d: Infinity, a: null, b: null };
  for (const a of hands) for (const b of hands) if (a.drum < b.drum && dist(a.at, b.at) < best.d) best = { d: dist(a.at, b.at), a, b };
  return best;
}
const f = (x) => x.toFixed(2), at = (h) => `(${f(h.at.x)}, ${f(h.at.y)})`;

const mirrored = PRESETS.filter(p => p.settings.kaleidoscope > 1).map(p => p.id);
const plain = PRESETS.filter(p => !PRESET_AREAS[p.id] && !mirrored.includes(p.id));
const all = new Map(plain.map(p => [p.id, handsOf(p)]));
const asked = plain.filter(p => !AS_THEY_ARE[p.id] && drumsOf(all.get(p.id)).length > 1);
console.log(`${PRESETS.length} looks: ${Object.keys(PRESET_AREAS).length} have areas and ${mirrored.length} a mirror, ${Object.keys(AS_THEY_ARE).length} stay as they are, ${plain.length - asked.length - Object.keys(AS_THEY_ARE).length} have a hand on one drum or none, ${asked.length} are asked`);

// ── What holds today, and after ─────────────────────────────────────
const gone = Object.entries(TODAY).filter(([id, hands]) => !PRESETS.some(p => p.id === id) || !Object.keys(hands).every(n => (all.get(id) ?? []).some(h => h.drum === n.split(' ')[0]))).map(([id]) => id);
check('every look that had hands on two drums still has them', gone.length === 0, gone.length ? `not so: ${gone.join(', ')}` : `${Object.keys(TODAY).length} looks`);
const dry = asked.flatMap(p => all.get(p.id).filter(h => !(h.least > 0) || !(h.lays >= 0.5 * (TODAY[p.id]?.[h.name] ?? 0))).map(h => `${p.id} ${h.name} ${h.lays.toPrecision(2)} a hit, ${TODAY[p.id]?.[h.name] ?? 'some'} today`));
check('every hit of the drum lays something, a soft one too, and no less than half of what it did', asked.length > 0 && dry.length === 0, dry.length ? `not so: ${dry.join(', ')}` : `${asked.reduce((n, p) => n + all.get(p.id).length, 0)} hands, ${HITS} hits each`);
const moved = Object.entries(STAY).flatMap(([id, hands]) => Object.entries(hands).filter(([name, [x, y, lays]]) => !(all.get(id) ?? []).some(h => h.name === name && dist(h.at, { x, y }) <= MIDDLE && h.lays >= 0.5 * lays)).map(([name]) => `${id} ${name}`));
check('the looks that place their hands on purpose are as they were', moved.length === 0, moved.length ? `not so: ${moved.join(', ')}` : Object.keys(AS_THEY_ARE).join(', '));

// ── What is owed ────────────────────────────────────────────────────
const near = asked.map(p => ({ id: p.id, ...nearest(all.get(p.id)) }));
const close = near.filter(n => !(n.d >= APART));
if (owed) {
  /*
    Owed means as it is today and no other way: a drum at the middle and the next
    on the same spot, or on the three looks with an air stone as far off as it lies.
    Some moved, or moved a little, is a build under way, and is red.
  */
  const known = close.length === asked.length && near.every(n => Math.abs(n.d - (APART_TODAY[n.id] ?? 0)) < MIDDLE && Math.min(...[n.a, n.b].map(h => Math.hypot(h.at.x, h.at.y))) < MIDDLE);
  if (known) console.log(` owed  the drums in different places: on ${near.filter(n => !APART_TODAY[n.id]).length} of ${asked.length} looks two drums land on one spot at the middle, ${f(Math.max(...near.filter(n => !APART_TODAY[n.id]).map(n => n.d)))} of the radius apart at most, and on ${Object.keys(APART_TODAY).join(', ')} up to ${f(Math.max(...near.map(n => n.d)))}, where ${APART} is asked`);
  else check('the drums in different places are owed', false, close.length === 0 ? 'it passes: take --owed=places off its line in scripts/checks.json' : `begun and not finished: ${close.length} of ${asked.length} looks still under ${APART}: ${close.map(n => `${n.id} ${f(n.d)}`).join(', ')}`);
} else {
  for (const p of asked) console.log(`     ${p.id}: ${all.get(p.id).map(h => `${h.name} ${at(h)}`).join(', ')}`);
  check(`two drums land at least ${APART} of the radius apart`, asked.length > 0 && close.length === 0, close.length ? `${close.length} of ${asked.length} do not: ${close.map(n => `${n.id} ${n.a.name} and ${n.b.name} ${f(n.d)}`).join('; ')}` : `the nearest two ${f(Math.min(...near.map(n => n.d)))}, ${asked.length} looks`);
}
const roams = asked.flatMap(p => all.get(p.id).filter(h => !(h.strays <= KEEPS)).map(h => `${p.id} ${h.name} ${f(h.strays)}`));
check('a drum lands in the same place hit after hit', roams.length === 0, roams.length ? `not so: ${roams.join(', ')}` : `nine hits of ten within ${f(Math.max(...asked.flatMap(p => all.get(p.id).map(h => h.strays))))} of the radius of its place, ${KEEPS} allowed`);
const split = asked.flatMap(p => { const hs = all.get(p.id); return hs.flatMap(a => hs.filter(b => a !== b && a.drum === b.drum && !(dist(a.at, b.at) <= TOGETHER)).map(b => `${p.id} ${a.name} and ${b.name} ${f(dist(a.at, b.at))}`)); });
check('all of one drum\'s hands work in one place', split.length === 0, split.length ? `not so: ${split.join(', ')}` : `${TOGETHER} of the radius allowed`);
const out = asked.flatMap(p => all.get(p.id).filter(h => !(Math.hypot(h.at.x, h.at.y) <= IN_PICTURE && h.outside <= OUTSIDE * HITS)).map(h => `${p.id} ${h.name} ${f(Math.hypot(h.at.x, h.at.y))} out, ${h.outside} of ${HITS} hits past the edge`));
check('every drum lands in the picture, whichever way the screen is held and however the dish has turned', out.length === 0, out.length ? `not so: ${out.join(', ')}` : `the farthest out ${f(Math.max(...asked.flatMap(p => all.get(p.id).map(h => Math.hypot(h.at.x, h.at.y)))))}, ${Math.max(...asked.flatMap(p => all.get(p.id).map(h => h.outside)))} of ${HITS} hits past the edge at ${f(IN_PICTURE)}, ${OUTSIDE * HITS} allowed`);
const lost = asked.filter(p => {
  const back = handsOf(p, sanitizePatch(JSON.parse(JSON.stringify({ sceneMappings: p.settings.sceneMappings }))).sceneMappings), was = all.get(p.id);
  return back.length !== was.length || back.some((h, i) => !(dist(h.at, was[i].at) < 0.01));
});
check('a look opened from a file lands its drums where the look does', lost.length === 0, lost.length ? `not so: ${lost.map(p => p.id).join(', ')}` : `${asked.length} looks`);


// ── A place on a hand that has none (57-24b) ─────────────────────────
/**
 * The mean place of everything a cord held open lays in twenty seconds. A small
 * hand (`size` 0.3), so none of its reach is cut off at the rim: at full size
 * a disc of dye put 0.36 to one side reads 0.24, the rest being past the dish.
 */
function held(setting, at) {
  const hands = new AreaHands(), plate = plateArea(5), sum = { x: 0, y: 0, n: 0 };
  const put = (x, y) => { sum.x += x; sum.y += y; sum.n++; };
  const sink = { heat: put, dye: put, drop: put, liquid: put, paddle: put, stone: put, blow: put };
  const cord = { source: 'sound', feature: 'bass', setting, depth: 0.5, size: 0.3, ...(at ? { at } : {}) };
  for (let step = 0; step < 20 * HZ; step++) {
    hands.step([cord], null, () => 1, 1 / HZ, plate);
    hands.lay(sink, L, 1 / HZ, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, plate });
    for (const p of hands.presses) put(p.x, p.y);
  }
  return { x: sum.x / sum.n / (L / 2), y: sum.y / sum.n / (L / 2), n: sum.n, spot: hasSpot(cord) };
}
const PLACE = [-0.35, -0.07];
const shifts = ['areaBlow', 'areaStone', 'areaPress', 'areaHeat', 'areaPour', 'areaStir', 'areaNeedle'].map(setting => {
  const a = held(setting), b = held(setting, PLACE);
  return { setting, n: Math.min(a.n, b.n), spot: a.spot, d: Math.hypot(b.x - a.x, b.y - a.y) };
});
const said = shifts.map(s => `${s.setting} ${f(s.d)}`).join(', ');
// The hands that do have one are the control: the same cord, the same place, and it must carry them the whole way.
check('a place on a cord moves a hand whose row shows a Spot, and no other', shifts.every(s => s.n > 0 && (s.spot ? Math.abs(s.d - Math.hypot(...PLACE)) < 0.05 : s.d < 1e-9)) && shifts.filter(s => !s.spot).length === 2, said);

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
