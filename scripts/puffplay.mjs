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
import { SongEar } from '../src/lib/songTrack.ts';
import { BeatClock } from '../src/lib/beatClock.ts';
import { BarGrid, Accent } from '../src/lib/barGrid.ts';
import { restingHand, openRock, hearRock, kickRock, stepRock } from '../src/lib/plateRock.ts';
import { SongShape } from '../src/lib/songShape.ts';
import { beatAt } from '../src/lib/hitSource.ts';
import { arrange, SR } from './arrangement.mjs';

const EVERY = 60;
export const HZ = 60, L = 128, HITS = 8;
export const QUIET = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

/**
 * `cord` alone for `HITS` strikes of `drum` (or none), a second apart, at Sound
 * Drive `drive`. Returns each hit's steps of air, in order: a list of
 * { x, y, r, dx, dy, share } or null for a step with none; the steps before the
 * first hit are `before`. `view` is the picture the dish is seen in (areaBreath.ts
 * PlateView); without one the dish is the picture. `hear(time)` is what the
 * hands are told of the song that step, [its shape, its bar], or null for a
 * step the show does not run (a pause); `impact` is Sound Impact.
 */
export function play(cord, look, { drum = 'snare', strength = 1, drive = look.settings.audioImpact ?? DEFAULT_SETTINGS.audioImpact, sound = QUIET, hits = HITS, view = null, hear = null, impact = 1 } = {}) {
  const hands = new AreaHands(), ear = new HitSource(), plate = plateArea(5);
  const masters = setMasters({}, { audioImpact: drive, kickBloom: 1, soundImpact: impact }, { passage: 1 });
  const out = Array.from({ length: hits + 1 }, () => []);
  let onset = null, air = null;
  const sink = { heat() {}, dye() {}, paddle() {}, blow(x, y, r, dx, dy, share) { if (air) throw new Error('two breaths from one straw in a step'); air = { x, y, r, dx, dy, share }; } };
  for (let step = 0; step < EVERY * (hits + 1); step++) {
    const time = 10 + step / HZ, hit = Math.floor(step / EVERY);
    if (drum && step % EVERY === 0 && hit > 0) onset = { at: time, last: strength, strength };
    const none = { at: null };
    ear.update({ ...sound, onsets: { kick: (drum === 'kick' && onset) || none, snare: (drum === 'snare' && onset) || none, hats: none } }, time);
    const ctx = { sound, shape: null, room: null, film: null, hits: ear, roomImpact: 0, filmImpact: 0, soundImpact: impact, shapeImpact: 1, masters };
    if (hear) {
      const now = hear(time);
      if (!now) continue;
      hands.song.hear(now[0], now[1], 1 / HZ);
    }
    hands.step([cord], PRESET_AREAS[look.id] ?? null, (m, band) => cordReading(ctx, m, 0, band), 1 / HZ, plate, masters);
    air = null;
    hands.lay(sink, L, 1 / HZ, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, dice: () => 0.5, plate, view });
    out[hit].push(air);
  }
  return { before: out[0], hits: out.slice(1) };
}

/**
 * The same cord through a whole made song, on the app's own ear: the samples
 * into `SongEar`, its readings into the bar grid, the song's shape and the hit
 * source, and those into the hands as `stepMusic.ts` tells them (PLAN 57-31).
 * `told` false is the hands before 57-31, which nobody told of the song. The
 * passage's own level is held at 1, so what is read is the song's shape and
 * not the loudness that Sound Drive already carries. `opts` is what `arrange`
 * takes, or a song already made, with `truth.downbeats` and `truth.bar`. `rock` is the
 * style the dish is rocked in under them (PLAN 57-32), by the same hand as the app's
 * (`stepDish.ts`: after the music's hands, so they feel the lean of the step
 * before), and `felt` false is hands that are told of the song and not of the
 * lean, which are the ones from 57-31. With a `view` the dish is turned to the
 * picture until it leans; `opened` false is the hand before that (57-32f). Returns the song's truth, what was
 * heard, and each frame's air with the bar it fell in and the lean under it.
 */
export function playSong(cords, look, opts, how = {}) {
  return playSongs(cords, look, opts, [how])[0];
}

/** The same, for several casts of hands at once: the song is heard once, which is most of the work. */
export function playSongs(cords, look, opts, hows) {
  const song = opts.pcm ? opts : arrange(opts), ear = new SongEar(song.pcm, SR, HZ);
  const clock = new BeatClock(), grid = new BarGrid(), shape = new SongShape(), hits = new HitSource(), acc = new Accent();
  const casts = hows.map(({ told = true, view = null, rock = null, felt = true, opened = true }) => ({
    told, view, rock, dish: rock ? restingHand() : null, opened, felt, frames: [], runs: cords.map(() => ({ hands: new AreaHands(), air: null })),
  }));
  const plate = plateArea(5);
  const masters = setMasters({}, { audioImpact: look.settings.audioImpact ?? DEFAULT_SETTINGS.audioImpact, kickBloom: 1 }, { passage: 1 });
  let lastKick = null;
  for (let i = 0; i < ear.frames; i++) {
    const t = i / HZ, ad = ear.next(), f = ad.features;
    shape.update(f, f.time);
    const kickAt = beatAt(f);
    const tick = clock.update(t * 1000, kickAt !== null && kickAt !== lastKick ? t * 1000 : null, 0.5, 80);
    lastKick = kickAt;
    grid.update(f, t);
    hits.update(f, f.time);
    const meant = t + (tick.predicted ? 0.08 : 0), accent = tick.kick ? acc.kick(grid, meant, 0) : 1;
    const ctx = { sound: ad, shape: null, room: null, film: null, hits, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    for (const { told, view, rock, dish, felt, frames, runs, opened } of casts) {
      const frame = { bar: (t - song.truth.downbeats[0]) / song.truth.bar, t, section: shape.now.section, place: grid.now.place, air: [], held: hits.value('held') };
      for (let c = 0; c < cords.length; c++) {
        const run = runs[c];
        if (told) run.hands.song.hear(shape.now, grid.now, 1 / HZ, felt ? dish : null);
        run.hands.step([cords[c]], PRESET_AREAS[look.id] ?? null, (m, band) => cordReading(ctx, m, 0, band), 1 / HZ, plate, masters);
        run.air = null;
        run.hands.lay({ heat() {}, dye() {}, paddle() {}, blow(x, y, r, dx, dy, share) { run.air = { x, y, r, dx, dy, share }; } }, L, 1 / HZ, () => ({ r: 1, g: 1, b: 1 }), 0, { pace: 1, dice: () => 0.5, plate, view });
        frame.air.push(run.air);
      }
      const { song: heard } = runs[0].hands;
      frame.gain = heard.gain; frame.breath = heard.breath; frame.turnS = heard.turnS;
      if (dish) {
        frame.lean = [dish.x, dish.y]; frame.size = dish.size; frame.stage = dish.stage; frame.thrown = dish.thrown === true && (dish.stage ?? 7) <= 1;
        // Turned to the picture until it leans. The first step sees the plate as it is made, wide, as the app's does (frame/house.ts frames it after).
        if (view && opened) openRock(dish, i ? view.viewHalfW : 0.33, i ? view.viewHalfH : 0.21);
        hearRock(dish, shape.now, grid.now, rock);
        if (tick.kick) kickRock(dish, Math.min(1, ad.bass / 70), accent, grid.weighAt(meant), grid.now.period);
        stepRock(dish, 1 / HZ);
      }
      frames.push(frame);
    }
  }
  return casts.map(({ frames }) => ({ truth: song.truth, frames }));
}
