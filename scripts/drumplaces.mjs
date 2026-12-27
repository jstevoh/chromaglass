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
 *     middle that is 60 degrees round, so three places a third of a turn apart
 *     pass with room (0.87).
 *   - A drum keeps to its place, hit after hit, and all its hands work there: a
 *     place that moves tells the eye nothing.
 *   - The place is in the picture. The picture is the dish's full width and,
 *     on a 16:9 screen, 9/16 of it the other way; held upright, a phone cuts the
 *     other two sides, and a dish that turns carries the place through both. So
 *     no place may be more than 9/16 of the radius from the middle.
 *   - A look opened from a file keeps its places.
 *
 * What is not asked: that a look gets a hand on a drum it has none on (57-21 to
 * 57-29 hand those out, one kind to a look), and the looks in `AS_THEY_ARE`,
 * whose hands are where they are on purpose.
 */
import { AreaHands, isHandCord, plateArea } from '../src/lib/areaCords.ts';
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

const HZ = 60, L = 128, EVERY = 60, HITS = 24;
/**
 * Bars, all in the dish's radius. A drop walks about its hand's own reach (0.23
 * out at the widest, for the kick's), so a hit may stray a quarter from its
 * drum's place: half of `APART`, so no hit lands nearer another drum's place
 * than its own. `MIDDLE` is how far that walk leaves today's hands from the middle.
 */
const APART = 0.5, KEEPS = 0.25, TOGETHER = 0.2, IN_PICTURE = 9 / 16, MIDDLE = 0.12;
const DRUMS = { kickHit: 'kick', snareHit: 'snare', hatsHit: 'hats' };
const QUIET = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

/** Looks whose drums stay where they are, and why. */
const AS_THEY_ARE = {
  classic: 'Lava Pop: the kick at the middle, the snare\'s hand roaming',
  'stardust-collapse': 'the clap\'s palm is on the kick\'s spot so the two pushes add (59-38)',
  'moire-star': 'the snare\'s hand roams',
  'moire-waves': 'the snare\'s hand roams',
  'ferro-drop': 'a closeup that follows one drop, so another place is out of the picture',
};
/** What two drums work on today, by look: the build moves these hands and takes none away. */
const TODAY = {
  'acid-trip': 'kick snare', 'neon-coral-reef': 'kick hats', 'oil-and-water': 'kick snare', fizz: 'kick snare', 'magnet-garden': 'kick snare',
  'night-sea': 'kick snare', louche: 'kick snare', 'chemical-garden': 'kick snare', 'ferro-paint': 'kick snare', 'stack-ferro-garden': 'kick snare',
  'mushy-mushy': 'kick hats', 'screen-maze': 'kick hats', 'mirror-loop': 'kick hats', 'worn-tape': 'kick snare', 'false-colour': 'kick hats',
};

/**
 * `cord` alone for `HITS` strikes of its drum, a second apart: where each hit's
 * liquid (or palm, paddle or heat) lay, weighted by how much, in radii from
 * the middle of the dish, and how much that was.
 */
function play(cord, look) {
  const hands = new AreaHands(), ear = new HitSource(), plate = plateArea(5), drum = DRUMS[cord.feature];
  const masters = setMasters({}, { audioImpact: look.settings.audioImpact || 0.45, kickBloom: 1 }, { passage: 1 });
  const hits = Array.from({ length: HITS }, () => ({ x: 0, y: 0, w: 0 }));
  let into = null, onset = null;
  const put = (x, y, w) => { if (into && w > 0) { into.x += w * x; into.y += w * y; into.w += w; } };
  const sink = {
    heat: (x, y, k) => put(x, y, Math.abs(k)), dye: (x, y, k) => put(x, y, k), drop: (x, y, k) => put(x, y, k),
    liquid: (x, y, id, k) => put(x, y, k), paddle: (x, y) => put(x, y, 1), blow() {},
  };
  for (let step = 0; step < EVERY * (HITS + 1); step++) {
    const time = 10 + step / HZ, hit = Math.floor(step / EVERY) - 1;
    if (step % EVERY === 0 && hit >= 0) onset = { at: time, last: 1, strength: 1 };
    const none = { at: null };
    ear.update({ ...QUIET, onsets: { kick: (drum === 'kick' && onset) || none, snare: (drum === 'snare' && onset) || none, hats: (drum === 'hats' && onset) || none } }, time);
    const ctx = { sound: QUIET, shape: null, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    hands.step([cord], null, (m, band) => cordReading(ctx, m, 0, band), 1 / HZ, plate, masters);
    into = hits[hit] ?? null;
    hands.lay(sink, L, 1 / HZ, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, plate });
    for (const p of hands.presses) put(p.x, p.y, p.depth);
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
      return { drum: DRUMS[cord.feature], name: `${DRUMS[cord.feature]} ${cord.role ?? cord.setting}`, at, least: Math.min(...hits.map(h => h.w)), strays: Math.max(...hits.map(h => dist(h, at))) };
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
const gone = Object.entries(TODAY).filter(([id, drums]) => !PRESETS.some(p => p.id === id) || !drums.split(' ').every(d => (all.get(id) ?? []).some(h => h.drum === d)));
check('every look that had hands on two drums still has them', gone.length === 0, gone.length ? `not so: ${gone.map(([id, d]) => `${id} (${d})`).join(', ')}` : `${Object.keys(TODAY).length} looks`);
const dry = asked.flatMap(p => all.get(p.id).filter(h => !(h.least > 0)).map(h => `${p.id} ${h.name}`));
check('every hit of the drum lays something', asked.length > 0 && dry.length === 0, dry.length ? `not so: ${dry.join(', ')}` : `${asked.reduce((n, p) => n + all.get(p.id).length, 0)} hands, ${HITS} hits each`);
const moved = Object.keys(AS_THEY_ARE).filter(id => !(all.get(id) ?? []).some(h => h.drum === 'kick') || all.get(id).some(h => h.drum === 'kick' && Math.hypot(h.at.x, h.at.y) > MIDDLE));
check('the looks that place their hands on purpose are as they were, the kick at the middle', moved.length === 0, moved.length ? `not so: ${moved.join(', ')}` : Object.keys(AS_THEY_ARE).join(', '));

// ── What is owed ────────────────────────────────────────────────────
const near = asked.map(p => ({ id: p.id, ...nearest(all.get(p.id)) }));
const close = near.filter(n => !(n.d >= APART));
if (owed) {
  /*
    Owed means as it is today and no other way: every one of them on one spot,
    the middle. Some moved, or moved a little, is a build under way, and is red.
  */
  const known = close.length === asked.length && near.every(n => n.d < MIDDLE && Math.hypot(n.a.at.x, n.a.at.y) < MIDDLE);
  if (known) console.log(` owed  the drums in different places: on ${close.length} of ${asked.length} looks two drums land on one spot at the middle, ${f(Math.max(...near.map(n => n.d)))} of the radius apart at most, where ${APART} is asked`);
  else check('the drums in different places are owed', false, close.length === 0 ? 'it passes: take --owed=places off its line in scripts/checks.json' : `begun and not finished: ${close.length} of ${asked.length} looks still under ${APART}: ${close.map(n => `${n.id} ${f(n.d)}`).join(', ')}`);
} else {
  for (const p of asked) console.log(`     ${p.id}: ${all.get(p.id).map(h => `${h.name} ${at(h)}`).join(', ')}`);
  check(`two drums land at least ${APART} of the radius apart`, asked.length > 0 && close.length === 0, close.length ? `${close.length} of ${asked.length} do not: ${close.map(n => `${n.id} ${n.a.name} and ${n.b.name} ${f(n.d)}`).join('; ')}` : `the nearest two ${f(Math.min(...near.map(n => n.d)))}, ${asked.length} looks`);
}
const roams = asked.flatMap(p => all.get(p.id).filter(h => !(h.strays <= KEEPS)).map(h => `${p.id} ${h.name} ${f(h.strays)}`));
check('a drum lands in the same place hit after hit', roams.length === 0, roams.length ? `not so: ${roams.join(', ')}` : `the farthest hit ${f(Math.max(...asked.flatMap(p => all.get(p.id).map(h => h.strays))))} of the radius from its drum's place, ${KEEPS} allowed`);
const split = asked.flatMap(p => { const hs = all.get(p.id); return hs.flatMap(a => hs.filter(b => a !== b && a.drum === b.drum && !(dist(a.at, b.at) <= TOGETHER)).map(b => `${p.id} ${a.name} and ${b.name} ${f(dist(a.at, b.at))}`)); });
check('all of one drum\'s hands work in one place', split.length === 0, split.length ? `not so: ${split.join(', ')}` : `${TOGETHER} of the radius allowed`);
const out = asked.flatMap(p => all.get(p.id).filter(h => !(Math.hypot(h.at.x, h.at.y) <= IN_PICTURE)).map(h => `${p.id} ${h.name} ${f(Math.hypot(h.at.x, h.at.y))}`));
check('every place is in the picture, whichever way the screen is held and however the dish has turned', out.length === 0, out.length ? `not so: ${out.join(', ')}` : `the farthest out ${f(Math.max(...asked.flatMap(p => all.get(p.id).map(h => Math.hypot(h.at.x, h.at.y)))))}, ${f(IN_PICTURE)} allowed`);
const lost = asked.filter(p => {
  const back = handsOf(p, sanitizePatch(JSON.parse(JSON.stringify({ sceneMappings: p.settings.sceneMappings }))).sceneMappings), was = all.get(p.id);
  return back.length !== was.length || back.some((h, i) => !(dist(h.at, was[i].at) < 0.01));
});
check('a look opened from a file lands its drums where the look does', lost.length === 0, lost.length ? `not so: ${lost.map(p => p.id).join(', ')}` : `${asked.length} looks`);

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
