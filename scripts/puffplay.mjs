/**
 * A look's Blow cord played on the app's own hands (PLAN.md 57-20, 57-20b), for
 * the checks that need the air it really makes: `npm run airbeat`, whose lines
 * are about when and where, and `npm run airdent`, which has to press the film
 * with the air a look ships and not with a number written beside it. It did
 * have such a number once, 21 m/s for Comet River, which is the cord's depth
 * with Sound Drive left out; the look blows at 28, and the dent goes by the
 * square. A look that sets no Sound Drive opens at the app's own default.
 */
import { AreaHands, plateArea } from '../src/lib/areaCords.ts';
import { cordReading } from '../src/lib/sceneMap.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { setMasters } from '../src/lib/musicCords.ts';
import { PRESET_AREAS } from '../src/lib/plateAreas.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';

const EVERY = 60;
export const HZ = 60, L = 128, HITS = 8;
export const QUIET = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

/**
 * `cord` alone for `HITS` strikes of `drum` (or none), a second apart, at Sound
 * Drive `drive`. Returns each hit's steps of air, in order: a list of
 * { x, y, r, dx, dy, share } or null for a step with none; the steps before the
 * first hit are `before`.
 */
export function play(cord, look, { drum = 'snare', strength = 1, drive = look.settings.audioImpact ?? DEFAULT_SETTINGS.audioImpact, sound = QUIET, hits = HITS } = {}) {
  const hands = new AreaHands(), ear = new HitSource(), plate = plateArea(5);
  const masters = setMasters({}, { audioImpact: drive, kickBloom: 1 }, { passage: 1 });
  const out = Array.from({ length: hits + 1 }, () => []);
  let onset = null, air = null;
  const sink = { heat() {}, dye() {}, paddle() {}, blow(x, y, r, dx, dy, share) { if (air) throw new Error('two breaths from one straw in a step'); air = { x, y, r, dx, dy, share }; } };
  for (let step = 0; step < EVERY * (hits + 1); step++) {
    const time = 10 + step / HZ, hit = Math.floor(step / EVERY);
    if (drum && step % EVERY === 0 && hit > 0) onset = { at: time, last: strength, strength };
    const none = { at: null };
    ear.update({ ...sound, onsets: { kick: (drum === 'kick' && onset) || none, snare: (drum === 'snare' && onset) || none, hats: none } }, time);
    const ctx = { sound, shape: null, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    hands.step([cord], PRESET_AREAS[look.id] ?? null, (m, band) => cordReading(ctx, m, 0, band), 1 / HZ, plate, masters);
    air = null;
    hands.lay(sink, L, 1 / HZ, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, dice: () => 0.5, plate });
    out[hit].push(air);
  }
  return { before: out[0], hits: out.slice(1) };
}
