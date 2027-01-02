#!/usr/bin/env node
/**
 * A puff of air on the beat (PLAN 57-20; `npm run airbeat`; `-- --node` for the
 * half that needs no GPU, about a second).
 *
 * What was asked: the looks should answer the music in many ways and not only
 * by pressing the plate (the owner, 2026-12-26). A cord can now blow across
 * the liquid (lib/areaBreath.ts), and three looks do it on the snare. This asks
 * whether that is a breath: on its drum and at no other time, in one place and
 * one way while it lasts, from somewhere else on the next, and dragging the
 * liquid under it without sliding the picture.
 *
 * The first half plays every built-in look's own Blow cord through the real
 * parts: a drum's onset into the hit source (lib/hitSource.ts), the cord on the
 * real hands (lib/areaCords.ts), and a sink that writes down each step of air.
 * The second lays those same steps, as recorded, on the real solver with a thin
 * gap (scripts/lab-entry.ts), beside the same plate with no air, so the
 * difference is the breath's and not the plate's own drift.
 *
 * Then the song (PLAN 57-31, lib/airSong.ts): a made song with a build, a drop
 * and a breakdown in it goes through the app's own ear, and the same cord is
 * played by hands that are told of it and by hands that are not, which are the
 * ones from before. Each line is about what the first do and the second do
 * not, and each says both numbers. The made band has no singer, so the held
 * note is asked of a made voice, over the same band.
 *
 * Then the dish rocked under them (PLAN 57-32, lib/airLean.ts; the lines are in
 * airbeatLean.mjs): the same songs with the app's own rocking, played by hands
 * that feel the lean and by 57-31's, which do not. And the mouth and the drop's
 * front, rocked and in the picture the show draws (57-32g, airbeatFront.mjs).
 *
 * What it does not see: how it looks, which is the film's to say, and that the
 * app's loop hands the breath to the solver, which is one call shared with the
 * Blow tool (`fluidSink`, read below from the source as well as run).
 */
import { AREA_TARGETS, fluidSink } from '../src/lib/areaCords.ts';
import { DRAUGHT_TURN_S, GOLDEN, PUFF_ORBIT, RIM_ORBIT } from '../src/lib/areaBreath.ts';
import { PLATE_SPAN } from '../src/lib/pointerPlate.ts';
import { BLOW_STRENGTH } from '../src/lib/handCarry.ts';
import { PRESETS } from '../src/presets.ts';
import { readFileSync } from 'node:fs';
import { AirSong, Straw, AXIS_TURN, RIM_STEP, AIR_DROP, DRAUGHT_BARS } from '../src/lib/airSong.ts';
import { SongEar } from '../src/lib/songTrack.ts';
import { HitSource } from '../src/lib/hitSource.ts';
import { arrange, SR } from './arrangement.mjs';
import { playStyle } from './rhythmstyles.mjs';
import { play, playSong, HZ, L, HITS, QUIET } from './puffplay.mjs';
import { leanChecks, leanSolver } from './airbeatLean.mjs';
import { frontChecks } from './airbeatFront.mjs';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

const blown = (steps) => steps.filter(Boolean);

// ── 1. The looks' own cords, on the real hands ──────────────────────
const WANT = ['comet', 'aurora-borealis', 'solar-flare', 'embers', 'oil-and-water', 'roy'], WANT_HELD = ['louche', 'night-sea'];
const own = PRESETS.flatMap(look => (look.settings.sceneMappings ?? []).filter(m => m.setting === 'areaBlow' && m.enabled !== false).map(cord => ({ look, cord })));
const straws = own.filter(s => s.cord.feature === 'snareHit'), draughts = own.filter(s => s.cord.feature === 'held');
const has = new Set(own.map(s => s.look.id));
check('the patch bay offers it, and the looks that should blow do', AREA_TARGETS.some(t => t.key === 'areaBlow') && own.length === straws.length + draughts.length && WANT.every(id => straws.some(s => s.look.id === id)) && WANT_HELD.every(id => draughts.some(s => s.look.id === id)),
  `on the snare ${straws.map(s => s.look.id).join(', ')}; on a held note ${draughts.map(s => s.look.id).join(', ')}`);
const mirrored = PRESETS.filter(p => p.settings.kaleidoscope > 1).map(p => p.id);
check('no look behind a mirror does: it would show one puff many times, all blowing at the middle', mirrored.length >= 4 && !mirrored.some(id => has.has(id)), `${mirrored.length} mirrored looks`);

const wrong = { quiet: [], kick: [], drive: [], miss: [], moves: [], late: [], hangs: [], square: [] };
let near = Infinity, net = 0, longest = 0;
const played = new Map();
for (const { look, cord } of straws) {
  const id = look.id, run = play(cord, look), soft = play(cord, look, { strength: 0.6 });
  played.set(id, run);
  if (blown(play(cord, look, { drum: null }).hits.flat()).length || blown(run.before).length) wrong.quiet.push(id);
  if (blown(play(cord, look, { drum: 'kick' }).hits.flat()).length) wrong.kick.push(id);
  if (blown(play(cord, look, { drive: 0 }).hits.flat()).length) wrong.drive.push(id);
  let px = null, sum = [0, 0], all = 0;
  for (const steps of run.hits) {
    const air = blown(steps);
    if (!air.length) { wrong.miss.push(id); continue; }
    const top = Math.max(...air.map(a => a.share)), a0 = air[0];
    if (steps.findIndex(a => a?.share >= top - 1e-9) + 1 > 3 || !steps[0]) wrong.late.push(id);
    if (air.some(a => a.x !== a0.x || a.y !== a0.y || a.dx !== a0.dx || a.dy !== a0.dy)) wrong.moves.push(id);
    // Gone, to a hundredth of its top, before the next drum.
    const last = steps[steps.length - 1]; if (last && last.share > 0.01 * top) wrong.hangs.push(id);
    longest = Math.max(longest, steps.filter(a => a && a.share > 0.01 * top).length / HZ);
    if (px) near = Math.min(near, Math.hypot(a0.x - px.x, a0.y - px.y) / (PUFF_ORBIT * L / 2));
    px = a0;
    for (const a of air) { sum[0] += a.share * a.dx; sum[1] += a.share * a.dy; all += a.share; }
  }
  net = Math.max(net, Math.hypot(...sum) / all);
  const peak = (r) => Math.max(...blown(r.hits.flat()).map(a => a.share));
  // Speed goes with the cord, drag with its square: the same drum at 0.6 of the strength.
  if (!(peak(soft) < 0.75 * peak(run) && peak(soft) > 0)) wrong.square.push(id);
  const a0 = blown(run.hits[0])[0], out = (a0.x - L / 2) * a0.dx + (a0.y - L / 2) * a0.dy;
  console.log(`     ${id}: ${(14 * Math.sqrt(peak(run))).toFixed(1)} m/s at its hardest, ${(blown(run.hits[0]).length / HZ).toFixed(2)} s of air, straw ${(a0.r / L * 200).toFixed(0)} mm, blowing ${out < 0 ? 'in' : 'out'}`);
}
const none = (k) => straws.length > 0 && wrong[k].length === 0;
const said = (k) => (wrong[k].length ? `not so: ${[...new Set(wrong[k])].join(', ')}` : `${straws.length} of ${straws.length}`);
check('every snare is one puff', none('miss'), `${said('miss')}, ${HITS} snares each`);
check('no air in silence, on the kick, or with Sound Drive at nothing', none('quiet') && none('kick') && none('drive'), ['quiet', 'kick', 'drive'].map(said).join('; '));
check('a puff is up within three frames of the drum', none('late'), said('late'));
check('it stays where it landed and blows one way until it dies', none('moves'), said('moves'));
check('and it has died before a drum a second later', none('hangs'), `${said('hangs')}, the longest ${longest.toFixed(2)} s`);
check('the next one comes from somewhere else: never within half the straw\'s circle of the last', near > 0.5, `the nearest two in a row ${near.toFixed(2)} of its radius apart`);
check('a bar of them pushes the liquid no one way', straws.length > 0 && net < 0.35, `net ${(100 * net).toFixed(0)}% of what they push in all, at worst`);
check('a softer drum is a softer puff', none('square'), said('square'));

{
  // A cord with no gate is a held breath, whose straw walks round once in DRAUGHT_TURN_S.
  const look = PRESETS.find(p => p.id === 'comet'), secs = DRAUGHT_TURN_S / 4;
  const held = { source: 'sound', feature: 'energy', setting: 'areaBlow', depth: 0.5 };
  const steps = blown(play(held, look, { drum: null, sound: { ...QUIET, energy: 0.8 }, hits: secs - 1 }).hits.flat().slice());
  const at = (a) => Math.atan2(a.y - L / 2, a.x - L / 2);
  const span = (((at(steps[steps.length - 1]) - at(steps[0])) + 2 * Math.PI) % (2 * Math.PI)), want = 2 * Math.PI * (steps.length - 1) / HZ / DRAUGHT_TURN_S;
  const along = Math.min(...steps.map(a => (-(a.y - L / 2) * a.dx + (a.x - L / 2) * a.dy) / Math.hypot(a.x - L / 2, a.y - L / 2)));
  check('with no gate it is one held breath, the straw walked slowly round and blowing along its walk', steps.length > 60 && Math.abs(span - want) < 0.02 && along > 0.99,
    `${(span * 180 / Math.PI).toFixed(0)}° in ${(steps.length / HZ).toFixed(1)} s, wanted ${(want * 180 / Math.PI).toFixed(0)}°`);
}

// ── 1a. In the picture: every place the straw stands is one somebody can see (PLAN 57-20d) ──
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)), deg = (a) => (a * 180 / Math.PI).toFixed(0);
{
  // The picture's half sides as the frame loop works them out (engine/frame/house.ts), and the dish turned under it.
  const screen = (w, h, plateAngle) => ({ viewHalfW: 0.5 * w / (PLATE_SPAN * Math.max(w, h)), viewHalfH: 0.5 * h / (PLATE_SPAN * Math.max(w, h)), plateAngle });
  const SCREENS = [['a 16:9 wall', 1920, 1080], ['a phone upright', 390, 844], ['a phone on its side', 844, 390], ['a square', 1000, 1000]];
  // The straw on the wall, the way a finger is: the plate's cell turned by the dish's angle (pointerOnPlate backwards).
  const onWall = (a, v) => {
    const c = Math.cos(v.plateAngle), s = Math.sin(v.plateAngle), x = a.x / L - 0.5, y = a.y / L - 0.5;
    return { x: c * x - s * y, y: s * x + c * y, r: a.r / L, dx: c * a.dx - s * a.dy, dy: s * a.dx + c * a.dy };
  };
  const seen = (p, v, r = p.r) => Math.abs(p.x) + r <= v.viewHalfW + 1e-6 && Math.abs(p.y) + r <= v.viewHalfH + 1e-6;
  const { look, cord } = straws.find(s => s.look.id === 'comet'), first = (hits, view) => play(cord, look, { hits, view }).hits.map(h => blown(h)[0]);
  const bare = first(19), wall = screen(1920, 1080, 0), out = bare.filter(a => !seen(onWall(a, wall), wall, 0)).length;
  const lost = [], held = [];
  for (const [name, w, h] of SCREENS) for (const angle of [0, 1.1, -2.6]) {
    const v = screen(w, h, angle), puffs = first(19, v).map(a => onWall(a, v));
    const away = puffs.filter(p => !seen(p, v)).length;
    // And it blows into the picture, past one side of its middle: a footprint's width along, it is still in sight and nearer the middle.
    const inward = puffs.filter(p => { const on = { x: p.x + p.dx * p.r, y: p.y + p.dy * p.r }; return seen(on, v, 0) && Math.hypot(on.x, on.y) < Math.hypot(p.x, p.y) && Math.abs(p.x * p.dy - p.y * p.dx) > 1e-3; }).length;
    if (away || inward < puffs.length) lost.push(`${name} at ${deg(angle)}°: ${away} away, ${inward} inward`);
    held.push(Math.max(...puffs.map(p => Math.max((Math.abs(p.x) + p.r) / v.viewHalfW, (Math.abs(p.y) + p.r) / v.viewHalfH))));
  }
  check('every puff lands in the picture, on a wall and on a phone either way up, however the dish has turned', !lost.length && out >= 8, `${lost.join('; ') || `the farthest reaches ${(100 * Math.max(...held)).toFixed(0)}% of the way to an edge`}; ${out} of 19 were above or below a 16:9 wall`);
  // The dish turns and the straw does not: it is held in the room.
  const a = first(3, screen(1920, 1080, 0)).map(p => onWall(p, screen(1920, 1080, 0))), b = first(3, screen(1920, 1080, 1.1)).map(p => onWall(p, screen(1920, 1080, 1.1)));
  check('the straw is held in the room: a dish turned under it is blown from the same place on the wall', a.every((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y, p.dx - b[i].dx, p.dy - b[i].dy) < 1e-6));
  // The song's own places too: a build's walk round the rim, a fill's, and the drop's sweep.
  const SONG = { bpm: 128, seed: 1, sections: [{ kind: 'verse', bars: 4 }, { kind: 'build', bars: 8 }, { kind: 'drop', bars: 4 }] };
  const walks = [['a 16:9 wall', 1920, 1080], ['a phone upright', 390, 844]].map(([name, w, h]) => {
    const v = screen(w, h, 0.4), all = playSong([cord], look, SONG, { view: v }).frames.flatMap(f => (f.air[0] ? [onWall(f.air[0], v)] : []));
    return { name, n: all.length, away: all.filter(p => !seen(p, v)).length, far: Math.max(...all.map(p => Math.max((Math.abs(p.x) + p.r) / v.viewHalfW, (Math.abs(p.y) + p.r) / v.viewHalfH))) };
  });
  check('so does every step of a build\'s walk and a drop\'s breath', walks.every(w => w.n > 300 && w.away === 0 && w.far > 0.95), walks.map(w => `${w.name}: ${w.away} of ${w.n} steps away, out to ${(100 * w.far).toFixed(0)}%`).join('; '));
  const src = readFileSync('src/engine/frame/stepMusic.ts', 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  check('the show hands them the picture it draws: the plate being laid on, whose sides and turn the frame keeps', /opts\.view = af;[\s\S]{0,400}hands\.lay\(sink, GRID_SIZE, simStepS, layColour, fill, opts\);/.test(src));
}

// ── 1b. The song: who holds the straw has heard it (PLAN 57-31) ──────
const place = (a) => Math.atan2(a.y - L / 2, a.x - L / 2), out = (a) => Math.hypot(a.x - L / 2, a.y - L / 2) / (L / 2);
{
  const { look, cord } = straws.find(s => s.look.id === 'comet'), full = Math.max(...blown(play(cord, look, { hits: 1 }).hits.flat()).map(a => a.share));
  // The band: a snare on two and four, and every fourth bar a fill.
  const BAND = { bpm: 110, seed: 2, style: 'band', sections: [{ kind: 'verse', bars: 12 }, { kind: 'chorus', bars: 8 }] };
  const pairs = (run) => {
    const at = (b, q) => { const f = run.frames.find(x => x.bar >= b + q / 4 + 0.04); return f?.air[0] ? place(f.air[0]) : null; };
    const got = [];
    for (let b = 2; b < 20; b++) { if (b % 4 === 3) continue; const two = at(b, 1), four = at(b, 3); if (two !== null && four !== null) got.push({ b, two, across: Math.abs(turn(four - two)) }); }
    const turned = got.slice(1).filter((p, i) => got[i].b === p.b - 1).map((p) => Math.abs(turn(p.two - got[got.indexOf(p) - 1].two)));
    return { n: got.length, across: got.filter(p => p.across > Math.PI - 0.05).length, turned: turned.filter(a => a > 0.5 && a < Math.PI - 0.05).length, of: turned.length };
  };
  const now = pairs(playSong([cord], look, BAND)), was = pairs(playSong([cord], look, BAND, { told: false }));
  check('two and four answer each other from straight across the dish', now.n >= 12 && now.across >= 0.85 * now.n && was.n >= 12 && was.across <= 0.2 * was.n, `${now.across} of ${now.n} bars, and ${was.across} of ${was.n} by hands that never heard the bar`);
  // A song in three, played and heard (57-33's waltz): two and three stand a third of the dish apart, and no hand is told of three.
  const three = playStyle('waltz', { bars: 60 }), ones = three.truth.beats.filter((_, i) => three.truth.beatInBar[i] === 0), bar = ones[1] - ones[0];
  const thirds = (told) => {
    const { frames } = playSong([cord], look, { pcm: three.pcm, truth: { downbeats: ones, bar } }, { told }), got = [];
    for (let b = 16; b < 58; b++) {
      const at = (q) => { const f = frames.find(x => x.bar >= b + q / 3 + 0.05); return f?.air[0] ? place(f.air[0]) : null; }, two = at(1), last = at(2);
      if (two !== null && last !== null) got.push(Math.abs(turn(last - two)));
    }
    return { n: got.length, third: got.filter(a => Math.abs(a - 2 * Math.PI / 3) < 0.05).length };
  };
  const danced = thirds(true), deafened = thirds(false);
  check('and in a waltz two and three stand a third of the dish apart', danced.n >= 30 && danced.third >= 0.85 * danced.n && deafened.n >= 30 && deafened.third <= 0.2 * deafened.n, `${danced.third} of ${danced.n} bars, and ${deafened.third} of ${deafened.n} by hands that never heard the bar`);
  check('and the pair turns when the bar does', now.of >= 8 && now.turned >= 0.85 * now.of, `${now.turned} of ${now.of} bars`);

  // The club song: a build with its roll, a drop, a breakdown. Three straws: the look's own, one of its own that a level holds open, and one patched by hand.
  const SONG = { bpm: 128, seed: 1, sections: [{ kind: 'verse', bars: 8 }, { kind: 'build', bars: 8 }, { kind: 'drop', bars: 8 }, { kind: 'breakdown', bars: 8 }] };
  const level = { source: 'sound', feature: 'mid', setting: 'areaBlow', depth: 0.5, role: 'blow' }, hand = { source: 'sound', feature: 'energy', setting: 'areaBlow', depth: 0.5 };
  const a = playSong([cord, level, hand], look, SONG), b = playSong([cord, level, hand], look, SONG, { told: false });
  const over = (run, from, to, c) => run.frames.filter(f => f.bar >= from && f.bar < to).map(f => f.air[c]);
  const mean = (v) => v.reduce((t, x) => t + (x?.share ?? 0), 0) / v.length / full;
  const early = mean(over(a, 13, 14, 0)), late = mean(over(a, 15, 16, 0)), before = mean(over(b, 13, 16, 0));
  const wind = blown(over(a, 13, 16, 0));
  let walked = 0; for (let i = 1; i < wind.length; i++) walked += Math.abs(turn(place(wind[i]) - place(wind[i - 1])));
  check('a build is one breath that swells to its drop, where the ear loses the snare in the roll', early > 0.1 && late > 1.8 * early && late > 0.7 && before < 0.05, `${early.toFixed(2)} of a full puff's drag three bars before the drop, ${late.toFixed(2)} in the last; ${before.toFixed(2)} untold`);
  check('the straw walked round the rim as it swells', walked > Math.PI && wind.every(w => Math.abs(out(w) - RIM_ORBIT) < 0.02), `${deg(walked)}° in three bars, ${out(wind[0]).toFixed(2)} of the way out`);
  const drop = a.frames.filter(f => f.bar >= 15.9 && f.bar < 20 && f.breath > 0), top = Math.max(...drop.map(f => f.air[0].share)) / full, beats = (drop[0].bar - 16) * 4;
  let arc = 0; for (let i = 1; i < drop.length; i++) if (drop[i].air[0].share > 0.9 * AIR_DROP ** 2 * full) arc += Math.abs(turn(place(drop[i].air[0]) - place(drop[i - 1].air[0])));
  check('a drop is one long breath: a bar of it, harder than any puff, soon after it lands', Math.abs(drop.length / HZ / a.truth.bar - 1) < 0.1 && Math.abs(top - AIR_DROP ** 2) < 0.05 && beats >= 0 && beats < 3 && arc > 1,
    `${(drop.length / HZ / a.truth.bar).toFixed(2)} bars, ${top.toFixed(2)} of a puff's drag, ${beats.toFixed(1)} beats after the drop lands, carried ${deg(arc)}° at its hardest`);
  /*
    The drop is a front and not a spot (57-32g), and the mouth is as wide as
    the song is big. The owner, shown the drop's breath as a straw walked half
    round the dish beside the film without it: "I can barely tell the
    difference. Make it a bigger change". Read against the cord patched by
    hand, which is the Blow tool's straw whatever the song does: a look's own
    snare a little wider, a build's breath opened as it climbs, and the drop
    wide from by the rim, blown one way for the whole of its hardest while the
    mouth is carried across that way.
  */
  const strawR = blown(over(a, 4, 8, 2))[0].r, snareR = Math.max(...blown(over(a, 4, 8, 0)).map(p => p.r)), gustR = Math.max(...blown(over(a, 15.5, 15.95, 0)).map(p => p.r));
  const handR = blown(a.frames.map(f => f.air[2])).map(p => p.r);
  check('a look\'s own snare is blown from the lips, a build opens the mouth, and a cord patched by hand keeps the straw', Math.abs(snareR / strawR - 1.2) < 0.02 && gustR / strawR > 1.8 && gustR / strawR <= 2.02 && handR.length > 1000 && handR.every(r => r === strawR),
    `a snare ${(snareR / strawR).toFixed(2)} straws wide, the build's last beats ${(gustR / strawR).toFixed(2)}, the hand's ${Math.min(...handR) / strawR} to ${Math.max(...handR) / strawR} over ${handR.length} frames`);
  const front = drop.map(f => f.air[0]).filter(p => p.share > 0.9 * AIR_DROP ** 2 * full), ways = front.map(p => Math.atan2(p.dy, p.dx)), bent = Math.max(...ways.map(w => Math.abs(turn(w - ways[0]))));
  const side = front.map(p => (-(p.x - L / 2) * Math.sin(ways[0]) + (p.y - L / 2) * Math.cos(ways[0])) / (L / 2)), upwind = front.map(p => -((p.x - L / 2) * Math.cos(ways[0]) + (p.y - L / 2) * Math.sin(ways[0])) / (L / 2));
  const crossed = Math.max(...side) - Math.min(...side);
  check('the drop is a front: 1.8 straws wide, from by the rim of a bare dish, blown one way while the mouth is carried across it', front.length > 0.3 * drop.length && front.every(p => Math.abs(p.r / strawR - 1.8) < 0.02 && Math.abs(out(p) - 0.78) < 0.02) && bent < 0.01 && crossed > 0.6 && Math.min(...upwind) > 0.2,
    `${(front[0].r / strawR).toFixed(2)} straws wide, ${out(front[0]).toFixed(2)} of the way out, its way within ${(bent * 180 / Math.PI).toFixed(1)}° for ${(front.length / HZ).toFixed(2)} s, the mouth carried ${crossed.toFixed(2)} of the dish's radius across it and never less than ${Math.min(...upwind).toFixed(2)} upwind of the middle`);
  const still = [0, 1].map(c => mean(over(a, 27, 32, c))), went = mean(over(b, 27, 32, 1));
  check('a breakdown is still, a held breath too', Math.max(...still) < 1e-3 && went > 0.05, `${still.map(v => v.toFixed(4)).join(' and ')}; the held one untold ${went.toFixed(3)}`);
  const same = a.frames.every((f, i) => (f.air[2]?.share ?? 0) === (b.frames[i].air[2]?.share ?? 0));
  check('a cord patched by hand does what it was wired to, the song or no', same && mean(over(a, 0, 32, 2)) > 0.01, `${a.frames.length} frames the same`);
}
{
  // By hand, a bar of any length, and strikes where they are put.
  const quiet = { section: 'steady', intensity: 0.5, tension: 0, lastDrop: null, time: 0 };
  const told = (beats, beat, strikes, secs) => {
    const song = new AirSong(), straw = new Straw(), at = [];
    straw.full = 1; straw.dt = 1 / 120;
    for (let k = 0, i = 0; k < secs * 120; k++) {
      const t = k / 120, n = Math.floor(t / beat + 1e-9), struck = i < strikes.length && t >= strikes[i] - 1e-9;
      song.hear({ ...quiet, time: t }, beats ? { period: beat, beatAt: n * beat, place: n % beats, half: null } : { period: 0, beatAt: null, place: null, half: null }, 1 / 120);
      straw.at = t; straw.amount = 1; straw.step(song, true, struck, true);
      if (struck) { i++; at.push({ angle: straw.angle, orbit: straw.orbit, turn: straw.turn }); }
    }
    return { song, at, steps: at.slice(1).map((p, i) => turn(p.angle - at[i].angle)) };
  };
  const beat = 0.6, fill = told(4, beat, [1, 2, 2.25, 2.5, 2.75, 3, 3.25].map(b => (b + 8) * beat), 9);
  const way = Math.sign(fill.steps[2]);
  check('a fill walks round the rim, a step a strike, from its third; its second is the same breath again', fill.steps[1] === 0 && fill.steps.slice(2).every(s => Math.abs(s - way * RIM_STEP) < 1e-6) && fill.at.slice(3).every(p => p.orbit === RIM_ORBIT && Math.sign(p.turn) === way), `steps of ${fill.steps.map(deg).join(', ')}°`);
  const waltz = told(3, beat, [1, 2, 4, 5, 7, 8, 10, 11].map(b => b * beat), 8), across = waltz.steps.filter((_, i) => i % 2 === 0), over = waltz.steps.filter((_, i) => i % 2 === 1);
  // From the fourth strike the ear has had a whole bar: two and three stand a third of the way round from each other, and the bar turns.
  check('a bar of three goes round the dish in three, and turns every three beats, with nothing here told of three', across.slice(1).every(s => Math.abs(turn(s - 2 * Math.PI / 3)) < 1e-6) && over.slice(1).every(s => Math.abs(turn(s + 2 * Math.PI / 3 - AXIS_TURN)) < 1e-6) && Math.abs(waltz.song.turnS - DRAUGHT_BARS * 3 * beat) < 1e-6, `${waltz.steps.map(deg).join(', ')}°, a held breath round in ${waltz.song.turnS.toFixed(1)} s`);
  const deaf = told(0, 0.5, [1, 2, 3, 4, 5], 6);
  check('with no beat heard each puff goes on by the golden angle, as every one did', deaf.steps.every(s => Math.abs(turn(s - GOLDEN)) < 1e-6) && deaf.song.turnS === DRAUGHT_TURN_S, `${deaf.steps.map(deg).join(', ')}°`);
  // The ear thinks again about which beat is the one: a bar of two in the middle of fours is not believed, and a song that goes over to three is.
  const lengths = (bars) => { const song = new AirSong(), got = []; let t = 0; for (const n of bars) for (let p = 0; p < n; p++, t += beat) { song.hear({ ...quiet, time: t }, { period: beat, beatAt: t, place: p, half: null }, beat); if (!p) got.push(song.barBeats); } return got.join(' '); };
  const slip = lengths([4, 4, 2, 4, 4]), over3 = lengths([4, 4, 3, 3, 3]);
  check('one short bar is the ear changing its mind, two are a new meter', slip === '0 4 4 4 4' && over3 === '0 4 4 4 3', `${slip}; ${over3}`);
  // A build as a record's is heard, eight beats before its drop and with nothing louder in it: filmed on Comet River it did not show (57-31), its breath at the end 0.35 of a puff's drag and its snares 0.66.
  const short = new AirSong(), climbs = [];
  for (let k = 0; k < 12 * 60; k++) {
    const t = k / 60, n = Math.floor(t * 2 + 1e-9);
    short.hear({ ...quiet, section: n < 16 ? 'steady' : 'build', tension: n < 16 ? 0 : 0.5, time: t }, { period: 0.5, beatAt: n * 0.5, place: n % 4, half: null }, 1 / 60);
    if (n >= 16 && (k + 1) % 30 === 0) climbs.push({ swell: short.swell ** 2, snare: short.gain ** 2 });
  }
  const end = climbs[climbs.length - 1];
  check('a build heard two bars before its drop still climbs from a hint to most of a puff, its snares to a whole one', climbs.length === 8 && climbs[1].swell < 0.55 && end.swell >= 0.75 && end.snare >= 1 && end.snare > end.swell && climbs.slice(2).every((c, j) => c.swell > climbs[j + 1].swell && c.snare > climbs[j + 1].snare), `the breath ${climbs.map(c => c.swell.toFixed(2)).join(' ')}, the snares ${climbs.map(c => c.snare.toFixed(2)).join(' ')} of a full puff's drag`);
}
{
  // The look's own cord, its hands told by hand: a bar of four at 120, a snare a second, which is every second beat.
  const { look, cord } = straws.find(s => s.look.id === 'comet'), beat = 0.5;
  const bar = (time) => { const n = Math.floor((time - 10) / beat + 1e-6); return { period: beat, beatAt: 10 + n * beat, place: (n + 3) % 4, half: null }; };
  const at = (over) => (time) => [{ section: 'steady', intensity: 0.5, tension: 0, lastDrop: null, time, ...over(time) }, bar(time)];
  const build = play(cord, look, { hear: at(() => ({ section: 'build', tension: 0.5 })) }), full = Math.max(...blown(play(cord, look, { hits: 1 }).hits.flat()).map(a => a.share));
  // A puff's own place is halfway out; the swell's is by the rim.
  const own = build.hits.map(h => { const inner = blown(h).filter(a => out(a) < (PUFF_ORBIT + RIM_ORBIT) / 2); return inner[0] ? place(inner[0]) : null; });
  const facing = own.slice(3).filter((p, i) => p !== null && own[i + 2] !== null && Math.abs(turn(p - own[i + 2])) > Math.PI / 4).length;
  check('a snare heard inside a build still lands as a puff, from its own beat\'s side', own.slice(1, 6).every(p => p !== null) && facing >= 3, `${own.filter(p => p !== null).length} of ${own.length} snares, ${own.map(p => (p === null ? 'none' : `${deg(p)}°`)).join(', ')}`);
  const peak = (r) => Math.max(0, ...blown([...r.before, ...r.hits.flat()]).map(a => a.share)) / full;
  // A drop at 12 s, heard with no drum after it, so all the air is the breath's.
  const drops = (time) => ({ lastDrop: time >= 12 ? 12 : 11 - 10, section: 'steady' });
  const mute = [1, 0.5, 0].map(impact => [() => ({ section: 'build', tension: 1 }), drops].map(o => peak(play(cord, look, { drum: null, hear: at(o), impact }))));
  check('Sound Impact turns down the swell and the drop\'s breath with the rest, to nothing at 0', mute[0].every(v => v > 0.9) && mute[1].every((v, i) => Math.abs(v / mute[0][i] - 0.25) < 0.02) && mute[2].every(v => v === 0), mute.map((m, i) => `at ${[1, 0.5, 0][i]}: ${m.map(v => v.toFixed(2)).join(' and ')}`).join('; '));
  // Paused half a second into the breath and taken up again four seconds on, with the music stopped or going.
  const paused = (section) => play(cord, look, { drum: null, hear: (time) => (time > 12.5 && time < 16.5 ? null : at(t => ({ ...drops(t), section: t > 14 ? section : 'steady' }))(time)) });
  const after = ['quiet', 'steady'].map(s => blown(paused(s).hits.slice(4).flat()).length), kept = blown(play(cord, look, { drum: null, hear: at(drops) }).hits.flat()).length;
  check('a breath stopped by a pause is over: none of it is let out when the show goes on', after.every(n => n === 0) && kept > HZ, `${after.join(' and ')} steps after, of a breath of ${kept}`);
  // Where it starts: at once within a third of a beat of the last, else on the next.
  const starts = [0.1, 0.3, 0.5, 0.8].map(late => {
    const song = new AirSong(), heard = 12 + late * beat;
    for (let k = 0; k < 6 * HZ; k++) { const time = 10 + k / HZ; song.hear({ section: 'steady', intensity: 0.5, tension: 0, lastDrop: time >= heard ? heard : 1, time }, bar(time), 1 / HZ); if (song.breaths) return (time - 12) / beat; }
    return NaN;
  });
  check('a drop\'s breath starts by a beat: at once near one, else on the next', [0.1, 0.3, 1, 1].every((w, i) => starts[i] - w >= -1e-6 && starts[i] - w < 0.05), `heard 0.1, 0.3, 0.5 and 0.8 of a beat after one, begun at ${starts.map(v => v.toFixed(2)).join(', ')}`);
}
{
  // A held note, on the app's ear: a voice with vibrato, made of eight harmonics, alone and over the band.
  const voice = (notes) => {
    const o = new Float32Array(Math.ceil((notes.reduce((t, n) => t + n[1], 0) + 1) * SR));
    let from = 0;
    for (const [m, d] of notes) {
      let ph = 0;
      if (m) for (let i = 0; i < d * SR; i++) {
        const u = i / SR; ph += 2 * Math.PI * 440 * 2 ** ((m - 69 + 0.4 * Math.sin(2 * Math.PI * 5.5 * u) * Math.min(1, u / 0.4)) / 12) / SR;
        let x = 0; for (let h = 1; h < 9; h++) x += Math.sin(h * ph) / h;
        o[Math.floor(from * SR) + i] += 0.25 * Math.min(1, u / 0.05, (d - u) / 0.06) * x;
      }
      from += d;
    }
    return o;
  };
  const BARS = 5, band = arrange({ bpm: 110, seed: 2, style: 'band', sections: [{ kind: 'verse', bars: BARS }] }).pcm;
  const under = (v) => { const o = Float32Array.from(band.subarray(0, v.length)); for (let i = 0; i < o.length; i++) o[i] += v[i]; return o; };
  const heard = (pcm) => { const e = new SongEar(pcm, SR, HZ), h = new HitSource(), got = []; for (let i = 0; i < e.frames; i++) { const f = e.next().features; h.update(f, f.time); got.push(h.value('held')); } return got; };
  const long = voice([[0, 1], [67, 2.4], [69, 0.25], [67, 0.25], [64, 0.25], [62, 0.25], [60, 2.4], [0, 1]]), run = voice([[0, 1], ...Array.from({ length: 28 }, (_, i) => [60 + [0, 2, 4, 7, 9, 7, 4, 2][i % 8], 0.25])]);
  const top = (v, a, b) => Math.max(...v.slice(a * HZ, b * HZ)), alone = heard(long), over = heard(under(long)), quick = Math.max(...heard(run), ...heard(under(run))), none = Math.max(...heard(band).slice(0, Math.floor(BARS * 4 * 60 / 110 * HZ)));
  const held = [alone, over].map(v => [top(v, 1, 3.4), top(v, 4.4, 6.8)]);
  check('Held note is up through a sung note, over a band too', held.flat().every(v => v > 0.8), held.flat().map(v => v.toFixed(2)).join(', '));
  // A chord run up and down in sixteenths at 120. (Two notes turned about that fast the ear's own pitch hears as one, and so does this.)
  const chord = Math.max(...heard(voice([[0, 1], ...Array.from({ length: 32 }, (_, i) => [60 + [0, 4, 7, 4][i % 4], 0.125]), [0, 0.5]])));
  check('and not for a quick run of them, a chord in sixteenths, nor the band alone', quick < 0.05 && chord < 0.05 && none < 0.05, `${quick.toFixed(2)}, ${chord.toFixed(2)}, ${none.toFixed(2)}`);
  check('it waits for a note to last, and lets go between two', top(alone, 0, 1.25) < 0.05 && Math.min(...alone.slice(4 * HZ, 5 * HZ)) < 0.3, `${top(alone, 0, 1.25).toFixed(2)} a quarter of a second in, ${Math.min(...alone.slice(4 * HZ, 5 * HZ)).toFixed(2)} at its least between them`);

  const bad = { drums: [], breath: [], walk: [] }, said = [];
  for (const { look, cord } of draughts) {
    const id = look.id, note = { ...QUIET, silent: false, pitchFine: 62 };
    if (blown(play(cord, look).hits.flat()).length) bad.drums.push(id);
    const steps = blown(play(cord, look, { drum: null, sound: note, hits: 4 }).hits.flat()), top = Math.max(...steps.map(s => s.share));
    if (!(steps.length > 3 * HZ && top > 0.05)) bad.breath.push(id);
    const went = steps.length > 1 ? turn(place(steps[2 * HZ]) - place(steps[HZ])) : 0;
    if (Math.abs(went - 2 * Math.PI / DRAUGHT_TURN_S) > 0.01) bad.walk.push(id);
    said.push(`${id} ${(14 * Math.sqrt(top)).toFixed(0)} m/s`);
  }
  check('a look with a draught breathes out on a held note and not on the drums, the straw walking', draughts.length > 0 && !bad.drums.length && !bad.breath.length && !bad.walk.length, `${said.join(', ')}${Object.values(bad).flat().length ? `; not so: ${JSON.stringify(bad)}` : ''}`);
}
{
  // The loop tells them: once a step, before any plate's hands, with the show's own shape and bar.
  const src = readFileSync('src/engine/frame/stepMusic.ts', 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  const at = src.indexOf('areaHandsRef.current.song.hear(songShapeRef.current.now, barGridRef.current.now, simStepS, rocked);'), loop = src.indexOf('for (let li = 0; li < plates.length; li++)', Math.max(0, at));
  check('and of the hand that rocks the dish, the one the plate is rocked by, or of none where Plate Rock is at nothing', src.includes('const rocked = (currentSettings.plateRock ?? 0) > 0 ? rockRef.current : null;') && /stepRock\(rock,/.test(readFileSync('src/engine/frame/stepDish.ts', 'utf8')) && readFileSync('src/engine/frame/stepDish.ts', 'utf8').includes('const rock = rockRef.current;'));
  check('the show tells its hands of the song once a step, before any plate\'s', at > 0 && loop > at && loop - at < 200 && src.split('.song.hear(').length === 2);
}
{
  // The app's own sink: the Blow tool's air and its hand on a ferrofluid, one of each, at the tool's own strength.
  const told = [];
  const f = { addTemp() {}, addDensity() {}, fingerDrag() {}, blowWind: (...a) => { told.push(['wind', ...a]); return 1; }, blowPhase: (...a) => { told.push(['phase', ...a]); } };
  fluidSink(f, 1.5).blow(50.4, 60.6, 6, 1, 0, 0.5);
  check('the app lays it as the Blow tool does, on the film and on a ferrofluid', JSON.stringify(told) === JSON.stringify([['phase', 50, 61, 4, BLOW_STRENGTH * 0.5, 1, 0], ['wind', 50, 61, 4, BLOW_STRENGTH * 0.5, 1, 0]]), JSON.stringify(told));
}

// ── 1c. The dish rocked under them: blown by its lean (PLAN 57-32) ──
leanChecks({ check, straws });
frontChecks({ check, straws });

// ── 2. The same air on the real solver ──────────────────────────────
if (!process.argv.includes('--node')) {
  const { openLab } = await import('./lab.mjs');
  const { page, close } = await openLab();
  try {
    /*
      Comet River's as it ships, and Roy's turned to blow outward (a depth below nothing). Both are the default light
      oil, whose push the glass stops in a tenth of a second, which is what the 5% below is the bar for. Embers, Night
      Sea and Glow Ink are water (Thickness 0), and water coasts: Embers under the same air had 9% left (57-31).
    */
    for (const id of ['comet', 'roy']) {
      const { look, cord } = straws.find(s => s.look.id === id), air = (id === 'comet' ? played.get(id) : play({ ...cord, depth: -cord.depth }, look, { hits: 1 })).hits[0];
      const on = air.filter(Boolean).length, a = air[0], out = (a.x - L / 2) * a.dx + (a.y - L / 2) * a.dy;
      check(`${id}: the straw blows ${id === 'comet' ? 'in' : 'out, its depth turned below nothing'}`, id === 'comet' ? out < 0 : out > 0);
      const m = await page.evaluate(async ({ id, air, on, L }) => {
        const look = lab.look(id).settings, DT = look.globalSpeed * 0.2;
        const over = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection };
        // One plate and one drop under the straw's lee, `steps` blown or not.
        const run = async (blow) => {
          await lab.create(2 * L, L);
          const a = air[0], n = Math.hypot(a.dx, a.dy);
          lab.dye((a.x + a.dx / n * 2 * a.r) / L, (a.y + a.dy / n * 2 * a.r) / L, 0.05, [0.2, 0.5, 0.9], 1);
          lab.dye(1 - a.x / L, 1 - a.y / L, 0.05, [0.9, 0.5, 0.2], 1);
          lab.flush(DT);
          await lab.step(4, over);
          const peak = 6;
          let vel = null, ms = 0;
          for (let k = 0; k < on; k++) {
            const p = air[k];
            if (blow) { const t = performance.now(); lab.breath(p.x, p.y, p.r, p.dx, p.dy, p.share); lab.airDent(p.x, p.y, p.r, p.dx, p.dy, p.share); ms += performance.now() - t; }
            lab.glassStep(1 / 60);
            lab.flush(DT);
            await lab.step(1, over, true);
            if (k === peak) vel = await lab.field('vel');
          }
          for (let k = 0; k < 8; k++) { lab.glassStep(1 / 60); lab.flush(DT); await lab.step(1, over, true); }
          return { vel: Array.from(vel), after: Array.from(await lab.field('vel')), dye: Array.from(await lab.field('dye')), ms: ms / on };
        };
        const A = await run(true), B = await run(false), a = air[0];
        const disp = DT * look.advection * (2 * L - 2) / (2 * L), mmps = 1000 * disp * 0.2 / lab.stepSeconds;
        const mean = (v, x, y, r) => { let s = 0, n = 0; for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) < r) { const k = (i + j * L) * 4; s += v[k] * a.dx + v[k + 1] * a.dy; n++; } return mmps * s / n; };
        const under = mean(A.vel, a.x, a.y, a.r) - mean(B.vel, a.x, a.y, a.r);
        const far = mean(A.vel, L - a.x, L - a.y, a.r) - mean(B.vel, L - a.x, L - a.y, a.r);
        const over1 = mean(A.after, a.x, a.y, a.r) - mean(B.after, a.x, a.y, a.r);
        const whole = mean(A.vel, L / 2, L / 2, L / 2) - mean(B.vel, L / 2, L / 2, L / 2);
        // Where each half's colour ends, blown less not: the drop in the lee, and the one across the dish.
        const at = (d, x, y) => { let t = 0, sx = 0, sy = 0; for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) < 0.2 * L) { const v = d[(i + j * L) * 4 + 3]; t += v; sx += v * i; sy += v * j; } return { t, x: sx / t, y: sy / t }; };
        const moved = (x, y) => { const p = at(A.dye, x, y), q = at(B.dye, x, y); return ((p.x - q.x) * a.dx + (p.y - q.y) * a.dy) / L * 200; };
        const sum = (d) => { let t = 0; for (let k = 3; k < d.length; k += 4) t += d[k]; return t; };
        return { under, far, over1, whole, lee: moved(a.x + a.dx * 2 * a.r, a.y + a.dy * 2 * a.r), across: moved(L - a.x, L - a.y), dye: sum(A.dye) / sum(B.dye), ms: A.ms };
      }, { id, air, on, L });
      const f = (x, d = 2) => x.toFixed(d);
      console.log(`     ${id}, one snare: ${f(m.under)} mm/s under the straw, ${f(m.far)} across the dish, ${f(m.whole)} over the whole plate, ${f(m.over1, 3)} an eighth of a second after it stops; the drop in its lee moved ${f(m.lee)} mm, the one across the dish ${f(m.across, 3)}; ${f(m.ms)} ms of CPU a step`);
      check(`${id}: the liquid under the puff goes the way it blows`, a && m.under > 1 && m.lee > 0.3, `${f(m.under)} mm/s, its drop ${f(m.lee)} mm`);
      check(`${id}: across the dish it is still, and the plate as a whole goes nowhere`, Math.abs(m.far) < 0.1 * m.under && Math.abs(m.whole) < 0.1 * m.under && Math.abs(m.across) < 0.1 * m.lee, `${f(100 * m.far / m.under, 1)}% and ${f(100 * m.whole / m.under, 1)}% of the speed under it`);
      check(`${id}: it stops when the air does`, Math.abs(m.over1) < 0.05 * m.under, `${f(100 * m.over1 / m.under, 1)}% left`);
      check(`${id}: no colour is lost or made`, Math.abs(m.dye - 1) < 0.02, `${f(100 * (m.dye - 1))}%`);
    }
    await leanSolver({ check, page, straws });
  } finally { await close(); }
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
