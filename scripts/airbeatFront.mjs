/**
 * The mouth and the drop's front (PLAN 57-32g), `npm run airbeat`'s lines
 * about them that the first ones left out.
 *
 * The first lines (airbeat.mjs, "a look's own snare is blown from the lips" and
 * "the drop is a front") were read on a dish that nobody rocked and that was
 * the whole picture, against the product's own constants. A review of them
 * made three mutants that passed every line: the gusts and the front one straw
 * wide whenever the dish is rocked, the mouth not carried at all when it is
 * rocked, and a front that follows the lean for its whole bar and turns right
 * round in the middle of the drop. Every look that blows is rocked (the first
 * line of airbeatLean.mjs holds them to it), so those were the show as played.
 * And in the picture the show draws, which is longer than it is high, the
 * front did not stand where the bare dish put it: on a 16:9 wall and a phone
 * held upright, over two songs, the mouth began level with the middle of the
 * picture or past it in five of twelve drops (as far as 0.21 of the picture's
 * half downwind), so the upwind half of the wall had no air for the front's
 * hardest half second. `puffAt` now places a front by what the wall shows
 * (areaBreath.ts), and the last line here is what holds it to that.
 *
 * So these are the same questions asked of the show as it is played: rocked,
 * swayed and still; on a wall and on a phone; and with the widths written
 * here as numbers, 1.2, 2 and 1.8 straws, so that the three constants set to
 * one (the feature off) fail.
 *
 * What it does not see: whether air from there reads as a front to an eye.
 * That is the film's to say.
 */
import { PLATE_SPAN } from '../src/lib/pointerPlate.ts';
import { playSongs, HZ, L } from './puffplay.mjs';

const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const out = (a) => Math.hypot(a.x - L / 2, a.y - L / 2) / (L / 2);
const f2 = (v) => v.toFixed(2);
const blown = (v) => v.filter(a => a && a.share > 0);
// The picture's half sides as the frame loop works them out (engine/frame/house.ts).
const screen = (w, h) => ({ viewHalfW: 0.5 * w / (PLATE_SPAN * Math.max(w, h)), viewHalfH: 0.5 * h / (PLATE_SPAN * Math.max(w, h)), plateAngle: 0 });

export function frontChecks({ check, straws }) {
  const { look, cord } = straws.find(s => s.look.id === 'comet');
  // Two cords patched by hand, neither the look's own (no role): one a level holds open, which is the Blow tool's straw all song, and the look's own snare cord as someone would patch it, without its role.
  const level = { source: 'sound', feature: 'energy', setting: 'areaBlow', depth: 0.5 }, struck = { ...cord, role: undefined };
  const song = (seed) => ({ bpm: 128, seed, sections: [{ kind: 'verse', bars: 8 }, { kind: 'build', bars: 8 }, { kind: 'drop', bars: 4 }] });
  const wall = screen(1920, 1080), phone = screen(390, 844);
  const HOWS = [{}, { rock: 'rock' }, { rock: 'sway' }, { view: wall }, { view: wall, rock: 'rock' }, { view: wall, rock: 'sway' }, { view: phone }, { view: phone, rock: 'rock' }, { view: phone, rock: 'sway' }];
  const NAMES = ['still', 'rocked', 'swayed'];
  const runs = [1, 2].map(seed => playSongs([cord, level, struck], look, song(seed), HOWS));
  const over = (run, from, to, c) => blown(run.frames.filter(f => f.bar >= from && f.bar < to).map(f => f.air[c]));
  // The front: the drop's breath at its hardest, which is after it has risen and so after the throw has turned it.
  const front = (run) => {
    const drop = run.frames.filter(f => f.bar >= 15.9 && f.bar < 20 && f.breath > 0 && f.air[0]), top = Math.max(...drop.map(f => f.air[0].share));
    return { drop, top, at: drop.filter(f => f.air[0].share > 0.9 * top).map(f => f.air[0]) };
  };

  // ── The mouth, the dish rocked or still ──
  const widths = runs[0].slice(0, 3).map((run) => {
    const straw = over(run, 0, 16, 1)[0].r, of = (v) => v.map(p => p.r / straw);
    const snare = of(over(run, 4, 8, 0)), opening = of(over(run, 12, 12.5, 0)), gust = of(over(run, 15.5, 15.95, 0)), fr = of(front(run).at), hand = of(over(run, 0, 20, 2));
    return { n: [snare.length, opening.length, gust.length, fr.length], snare: Math.max(...snare), opening: Math.max(...opening), gust: Math.max(...gust), front: [Math.min(...fr), Math.max(...fr)], hand: [hand.length, Math.min(...hand), Math.max(...hand)] };
  });
  check('rocked, swayed or still, a snare is blown 1.2 straws wide, a build\'s mouth is still under 1.5 in its fifth bar and 2 in its last beats, and the drop\'s front is 1.8',
    widths.every(w => w.n.every(n => n > 20) && Math.abs(w.snare - 1.2) < 0.02 && w.opening > 1.18 && w.opening < 1.5 && w.gust > 1.8 && w.gust < 2.02 && w.front.every(v => Math.abs(v - 1.8) < 0.02)),
    widths.map((w, i) => `${NAMES[i]}: a snare ${f2(w.snare)}, the build's fifth bar ${f2(w.opening)} and its last beats ${f2(w.gust)}, the front ${f2(w.front[0])} to ${f2(w.front[1])}`).join('; '));
  check('a snare cord patched by hand is struck through the same song and keeps the straw, the dish rocked or still', widths.every(w => w.hand[0] > 200 && w.hand[1] === 1 && w.hand[2] === 1),
    widths.map((w, i) => `${NAMES[i]}: ${w.hand[0]} frames of air, ${w.hand[1]} to ${w.hand[2]} straws wide`).join('; '));

  // ── The front on the dish, rocked and swayed: one way for the whole of its hardest, the mouth carried across that way ──
  const bare = runs.flatMap((cast, s) => cast.slice(0, 3).map((run, i) => {
    const { drop, at } = front(run), ways = at.map(p => Math.atan2(p.dy, p.dx)), bent = Math.max(...ways.map(w => Math.abs(turn(w - ways[0]))));
    const side = at.map(p => (-(p.x - L / 2) * Math.sin(ways[0]) + (p.y - L / 2) * Math.cos(ways[0])) / (L / 2)), up = at.map(p => -((p.x - L / 2) * Math.cos(ways[0]) + (p.y - L / 2) * Math.sin(ways[0])) / (L / 2));
    // What was blown last before the breath, for the dish nobody rocks: the front sets out back across the dish from it. That air is the build's swell,
    // still walking the rim, so the two are not a straight line: read -0.93 and -0.89 along it, and 0.9 the same way with the turn left out.
    const last = run.frames.filter(f => f.bar < 15.9 && f.air[0] && f.air[0].share > 0).at(-1).air[0], back = Math.cos(ways[0] - Math.atan2(last.dy, last.dx));
    return { name: `${NAMES[i]}, song ${s + 1}`, still: i === 0, n: at.length, of: drop.length, bent, crossed: Math.max(...side) - Math.min(...side), up: Math.min(...up), rim: at.every(p => Math.abs(out(p) - 0.78) < 0.02), back };
  }));
  check('rocked and swayed as still, the front is blown one way from 0.78 of the way out while the mouth is carried across it',
    bare.every(b => b.n > 0.3 * b.of && b.n > 0.6 * HZ && b.rim && b.bent < 0.01 && b.crossed > 0.6 && b.up > 0.2),
    bare.map(b => `${b.name}: its way within ${(b.bent * 180 / Math.PI).toFixed(1)}° for ${f2(b.n / HZ)} s, carried ${f2(b.crossed)} of the dish's radius across it, never less than ${f2(b.up)} upwind`).join('; '));
  check('and on a dish nobody rocks it sets out back across the dish from the last air before it', bare.filter(b => b.still).every(b => b.back < -0.7), bare.filter(b => b.still).map(b => `${b.name}: ${f2(b.back)} along that air`).join('; '));

  // ── The front in the picture the show draws ──
  // Upwind and across as shares of the picture's half along and across the way the air goes there: 1 is its edge, 0 its middle.
  const seen = runs.flatMap((cast, s) => cast.slice(3).map((run, i) => {
    const v = HOWS[i + 3].view, at = front(run).at.map(p => ({ x: p.x / L - 0.5, y: p.y / L - 0.5, dx: p.dx, dy: p.dy }));
    const up = at.map(p => -(p.x * p.dx + p.y * p.dy) / (v.viewHalfW * Math.abs(p.dx) + v.viewHalfH * Math.abs(p.dy)));
    const side = at.map(p => (p.y * p.dx - p.x * p.dy) / (v.viewHalfW * Math.abs(p.dy) + v.viewHalfH * Math.abs(p.dx)));
    const ways = at.map(p => Math.atan2(p.dy, p.dx));
    return { name: `${i < 3 ? 'wall' : 'phone'} ${NAMES[i % 3]}, song ${s + 1}`, n: at.length, up: Math.min(...up), crossed: Math.max(...side) - Math.min(...side), bent: Math.max(...ways.map(w => Math.abs(turn(w - ways[0])))) };
  }));
  const least = seen.reduce((a, b) => (b.up < a.up ? b : a)), narrow = seen.reduce((a, b) => (b.crossed < a.crossed ? b : a));
  check('on a 16:9 wall and an upright phone the front stands upwind of the middle of the picture and is carried across it, rocked, swayed or still',
    seen.length === 12 && seen.every(r => r.n > 0.6 * HZ && r.up > 0.1 && r.crossed > 0.2 && r.bent < 0.01),
    `over ${seen.length} drops never less than ${f2(least.up)} of the picture's half upwind (${least.name}) and carried ${f2(narrow.crossed)} of its half across at the least (${narrow.name})`);
}
