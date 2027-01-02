/*
  The desk check's half of PLAN 38x-7 (`npm run desk`, scripts/desk.mjs's
  "A look change that does not jump"), in a module of its own because
  desk.mjs is near 40 KB.

  A hand with a music role (the Bottle cord the music lays on every look with
  a Color route, the bloom on the kick, the pour) is one hand on the plate
  whatever it reads: `keyOf` in src/lib/areaCords.ts keys it by role, act and
  place. A Go from a treble look to a timbre look used to fade the two Bottle
  cords as two patches, one dying and one born, and the plate held two hands
  of one key through the Go, the second a twin starting its gate and its walk
  from nothing. `crossfadePatches` (src/lib/lookFade.ts) now carries them as
  one cord with `readingFade`. These lines hold that, from the list's side
  (every ordered pair of looks) and from the plate's (AreaHands).

  Run red, before the pass in lookFade.ts was turned on and timbre's cord laid
  at depth 1: 0 of 1280 handed pairs carried as one cord, the Bottle hand two
  states for the length of the Go, timbre's bottles 0, 0, 1, 2, 3 at 0..1, and
  no faded cord to save.
*/
import { AreaHands, plateArea } from '../src/lib/areaCords.ts';
import { sanitizePatch } from '../src/lib/sanitizeSettings.ts';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { ease, targetLook } from '../src/lib/lookFade.ts';

const roleCords = (list) => (list ?? []).filter(m => m && m.role);
/** The act and place a role cord works (what AreaHands keys it by, and the fade pairs it on). */
const hand = (m) => `${m.role}|${m.setting}|${m.layer ?? 'all'}|${m.area ?? ''}|${m.mode ?? 'follow'}|${m.liquid ?? ''}`;
/** What it reads. */
const reads = (m) => `${m.source ?? 'room'}|${m.feature}|${m.band ?? ''}|${m.gain ?? ''}`;

/*
  A cord with a music role is one cord whatever it reads. The plate's hands
  key it by role, act and place (`keyOf` in lib/areaCords.ts, `role:`), so a
  treble Bottle cord on one look and a timbre Bottle cord on the next are the
  same hand, and the fade carries them across as one cord whose reading blends
  (`readingFade`). Read by its reading, as desk.mjs did before, that one cord
  looked like a treble cord dying and a timbre cord born whole at t = 1
  (`sound|timbre|areaHue|all` jumped 1.000 on comet → cyberpunk). Every other
  patch is told apart by what it reads. The mode is in the key because the
  fade pairs on it (`aim` in lookFade.ts): two role cords that differ only by
  mode are two hands, and summed as one a jump in one could hide in the other.
*/
const patchId = (m) => m.role
  ? `role:${m.role}|${m.setting}|${m.area ?? ''}|${m.layer ?? 'all'}|${m.mode ?? 'follow'}|${m.liquid ?? ''}`
  : `${m.source ?? 'room'}|${m.feature}|${m.setting}|${m.layer ?? 'all'}`;
const depths = (list) => {
  const d = new Map();
  for (const m of list ?? []) d.set(patchId(m), (d.get(patchId(m)) ?? 0) + (m.depth || 0));
  return d;
};

/*
  The biggest depth any one patch moves in one tick of a Go (`worst`), and the
  biggest share of its own travel (`share`): a patch that walks the fade's
  smoothstep moves at most 1.5/N of the way it goes in one tick (the curve's
  steepest slope is 1.5), so a share over that is a patch that jumps, whatever
  its depth; a patch that moves with no travel at all (gone and back) reads
  Infinity.

  The depth is split in two. The bar desk.mjs held every patch to was 0.03 of a
  depth a tick, 1.5/N of the deepest cord any two looks differed by (0.6, the
  music's treble Bottle cord). It still holds every patch but one kind (`cross`).
  A music cord laid at its full depth of 1 on a look whose neighbour has none
  (the 22 looks with no colour route, beside the timbre looks) has nothing to
  cross with and fades in or out whole: 1.5/N = 0.050 a tick, the most a
  whole-depth cord can move in a one-second change and the bar `rotationFade`'s
  weights are held to (W_BAR). Only a role cord with one end at zero is
  measured against that (`whole`), so the loosened bar reaches no other patch:
  a crossed Bottle cord (0.6 to 1) peaks at 0.020, still under 0.03.
*/
export function biggestStep(series) {
  let worst = 0, share = 0, cross = 0, crossKey = '', whole = 0, wholeKey = '';
  const first = depths(series[0]), last = depths(series[series.length - 1]);
  for (let i = 1; i < series.length; i++) {
    const a = depths(series[i - 1]), b = depths(series[i]);
    for (const key of new Set([...a.keys(), ...b.keys()])) {
      const step = Math.abs((b.get(key) ?? 0) - (a.get(key) ?? 0));
      const from = first.get(key) ?? 0, to = last.get(key) ?? 0, travel = Math.abs(to - from);
      worst = Math.max(worst, step);
      if (step > 1e-9) share = Math.max(share, travel > 0 ? step / travel : Infinity);
      if (key.startsWith('role:') && (from === 0 || to === 0)) { if (step > whole) { whole = step; wholeKey = key; } }
      else if (step > cross) { cross = step; crossKey = key; }
    }
  }
  return { worst, share, cross, crossKey, whole, wholeKey };
}

/**
 * Read each ordered pair's Go (`pair`), then print the line (`lines`). One
 * measure a departing look, its `tally` sent home from a worker and `add`ed in
 * the looks' order (scripts/deskPairs.mjs). A role
 * cord on both looks, aimed at the same act and place but reading something
 * else (treble then timbre): inside the fade it is one cord carrying
 * `readingFade` from the old reading to the new, and at either end it is the
 * look's own cord, with no fade left on it.
 */
export function roleCrossingMeasure() {
  let crossed = 0, crossedOne = 0, fadeAtEnds = 0, fadeOutside = '', notOne = '';
  return {
    pair(name, from, to, go, N) {
      const departing = roleCords(from.sceneMappings), arriving = roleCords(to.sceneMappings);
      const handed = departing.filter(m => arriving.some(n => hand(n) === hand(m)) && !arriving.some(n => hand(n) === hand(m) && reads(n) === reads(m)));
      for (const end of [go[0], go[N]]) if (end.sceneMappings.some(m => m.readingFade)) { fadeAtEnds++; fadeOutside ||= name; }
      if (handed.length === 0) return;
      crossed++;
      // Inside, the fade's k is the Go's own eased step and it runs from this
      // cord's reading to the arriving cord's, not a k held at a half or a `to`
      // copied from `from`.
      const inside = go.slice(1, N).every((s, j) => handed.every(m => {
        const same = roleCords(s.sceneMappings).filter(n => hand(n) === hand(m));
        const f = same.length === 1 ? same[0].readingFade : null;
        const will = arriving.find(n => hand(n) === hand(m));
        return f && f.k > 0 && f.k < 1 && Math.abs(f.k - ease((j + 1) / N)) < 1e-9
          && f.from.feature === m.feature && f.to.feature === will.feature;
      }));
      if (inside) crossedOne++; else notOne ||= name;
    },
    tally: () => ({ crossed, crossedOne, fadeAtEnds, fadeOutside, notOne }),
    add(t) {
      crossed += t.crossed; crossedOne += t.crossedOne; fadeAtEnds += t.fadeAtEnds;
      fadeOutside ||= t.fadeOutside; notOne ||= t.notOne;
    },
    lines(check) {
      check(`a music role's cord handed to another reading crosses as one cord, its readingFade inside the fade only, on ${crossed} pairs`,
        crossed > 0 && crossedOne === crossed && fadeAtEnds === 0,
        `${crossedOne} of ${crossed} carried as one cord on every inner tick${notOne ? ` (not ${notOne})` : ''}; ${fadeAtEnds} ends carry a fade${fadeOutside ? ` (${fadeOutside})` : ''}`);
    },
  };
}

/** The plate's side: one act, one CordState, timbre's five bottles, and a saved look without the fade. */
export function roleFadePlateLines({ check, goStep }) {
  /*
    The plate's side of 38x-7: the one cord the fade hands across must be one
    hand on the plate. Halfway through a Go from a treble look to a timbre
    look, `AreaHands` reads the departing reading weighted 1 - k and the
    arriving weighted k into one act, on the one CordState it held before the
    Go (a second state would start the hand's gate and walk again). A twin
    stepped with that blend read straight is the answer. And with the cord
    back at its full depth of 1, timbre at full reaches the fifth of five
    bottles (at 0.6 it stopped at the fourth). A saved look drops the fade.
  */
  const bottleOf = (p) => (p.settings.sceneMappings ?? []).find(m => m.role === 'bottle');
  const treble = PRESETS.find(p => bottleOf(p)?.feature === 'treble');
  const timbre = PRESETS.find(p => bottleOf(p)?.feature === 'timbre');
  const plate = plateArea(5);
  const at = (v) => (m) => (m.feature === 'treble' ? 0.2 : m.feature === 'timbre' ? v : null);
  let blended = 'no treble or timbre look', oneState = false, picks = [], depthOf = NaN, kept = true, faded = 0;
  if (treble && timbre) {
    const from = targetLook(DEFAULT_SETTINGS, treble.settings), to = targetLook(from, timbre.settings);
    const hands = new AreaHands(), twin = new AreaHands();
    const states = [];
    let worst = 0, k = NaN;
    for (const t of [0, 0.3, 0.45, 0.55, 0.7]) {
      const list = goStep(from, to, t, from).sceneMappings;
      const cord = list.find(m => m.role === 'bottle');
      k = cord?.readingFade?.k ?? 0;
      const acts = hands.step(list, null, at(1), 1 / 30, plate).filter(x => x.target === 'areaHue');
      states.push([...hands.state.entries()].filter(([key]) => key.startsWith('role:bottle|')).map(([, v]) => v));
      if (t > 0) {
        const straight = { ...cord, readingFade: undefined, feature: 'treble' };
        const want = twin.step([straight], null, () => 0.2 * (1 - k) + 1 * k, 1 / 30, plate).filter(x => x.target === 'areaHue');
        worst = Math.max(worst, acts.length === 1 && want.length === 1 ? Math.abs(acts[0].amount - want[0].amount) : Infinity);
        // The cord itself kept, its reading and depth as they were, only the fade gone:
        // a sanitize that dropped the cord or the list would also have no fade on it.
        const saved = cord.readingFade ? sanitizePatch({ sceneMappings: [cord] }).sceneMappings : null;
        if (saved) faded++, kept &&= saved.length === 1 && saved[0].feature === cord.feature && saved[0].depth === cord.depth && !('readingFade' in saved[0]);
      }
    }
    blended = worst.toExponential(1);
    oneState = states.every(b => b.length === 1 && b[0] === states[0][0]);
    const cord = bottleOf(timbre);
    depthOf = cord.depth;
    const solo = new AreaHands();
    for (const v of [0, 0.25, 0.5, 0.75, 1]) { solo.step([cord], null, at(v), 1 / 30, plate); picks.push(solo.picked(0, plate)); }
    check(`a handed-across Bottle cord is one act on the plate, its readings blended 1 - k and k (${treble.id} → ${timbre.id})`,
      worst < 1e-9 && oneState, `off the blend read straight by ${blended}; Bottle hand states a step ${states.map(b => b.length).join(',')}, ${oneState ? 'the same one throughout' : 'not one throughout'}`);
  } else check('a treble look and a timbre look to cross between', false, blended);
  check('timbre at full reaches the fifth of five bottles, its Bottle cord at depth 1',
    depthOf === 1 && picks[picks.length - 1] === 4, `depth ${depthOf}; bottles at timbre 0, ¼, ½, ¾, 1: ${picks.join(', ')}`);
  check('a saved look drops a cord\'s reading fade (sanitizePatch)', faded > 0 && kept, `${faded} faded cords saved`);
}
