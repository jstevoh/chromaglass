/**
 * The rock and the air together (PLAN 57-32), `npm run airbeat`'s lines about it.
 *
 * A look's own Blow cord is played through a made song on the app's own ear,
 * with the dish rocked under it by the app's own hand (puffplay.mjs), and each
 * line asks of two pairs of hands: ones that feel the lean, and ones from 57-31
 * that hear the song and do not feel it. Both rock alike, so what differs is
 * where the air goes. "Along the lean" is the cosine between the air and the
 * lean it blew over: 1 is straight down it.
 *
 * What it does not see: whether an eye takes the two for one hand. That is the
 * film's to say.
 */
import { AirSong, Straw, AXIS_TURN } from '../src/lib/airSong.ts';
import { PUFF_SKEW } from '../src/lib/areaBreath.ts';
import { restingHand, hearRock, kickRock, stepRock, rockSwing, rockStep, rockPast, HOLD_TILT } from '../src/lib/plateRock.ts';
import { PLATE_SPAN } from '../src/lib/pointerPlate.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { playStyle } from './rhythmstyles.mjs';
import { playSongs, HZ, L } from './puffplay.mjs';

const STYLES = ['rock', 'sway', 'swirl'];
const TILTED = 0.02;
const size = (v) => Math.hypot(v[0], v[1]);
const cos = (a, v) => (a.dx * v[0] + a.dy * v[1]) / (Math.hypot(a.dx, a.dy) * size(v));
const mean = (v) => v.reduce((t, x) => t + x, 0) / v.length;
const f2 = (v) => v.toFixed(2);

/** Each puff of a run between two bars, at its hardest: where in the song, its air, and the lean it blew over in the half beat from there, each step weighed by its air. */
function puffs(run, from, to, half) {
  const out = [], fr = run.frames;
  for (let i = 1; i < fr.length; i++) {
    const a = fr[i].air[0], was = fr[i - 1].air[0]?.share ?? 0;
    if (fr[i].bar < from || fr[i].bar >= to || fr[i].breath > 0 || !a || !(a.share > 1.5 * was) || a.share < 0.002) continue;
    let k = i;
    while ((fr[k + 1]?.air[0]?.share ?? 0) > fr[k].air[0].share) k++;
    const lean = [0, 0];
    let blown = 0;
    for (let j = i; j < i + half && fr[j]?.air[0]; j++) { const s = fr[j].air[0].share; lean[0] += s * fr[j].lean[0]; lean[1] += s * fr[j].lean[1]; blown += s; }
    lean[0] /= blown; lean[1] /= blown;
    out.push({ bar: fr[k].bar, air: fr[k].air[0], lean });
    i = k;
  }
  return out;
}

export function leanChecks({ check, straws }) {
  const { look, cord } = straws.find(s => s.look.id === 'comet');
  const rocked = straws.filter(s => (s.look.settings.plateRock ?? DEFAULT_SETTINGS.plateRock ?? 0) > 0).map(s => s.look.id);
  check('the looks that blow are rocked too, so the two hands have each other to follow', rocked.length === straws.length, rocked.join(', '));

  // A band: a snare on two and four, a fill every fourth bar. The dish seen square on, on a 16:9 wall with the dish turned under it, and on an upright phone.
  const BAND = { bpm: 110, seed: 2, style: 'band', sections: [{ kind: 'verse', bars: 12 }, { kind: 'chorus', bars: 6 }] }, HALF = Math.round(0.5 * 60 / 110 * HZ);
  const wall = { viewHalfW: 0.5 / PLATE_SPAN, viewHalfH: 0.5 * 9 / 16 / PLATE_SPAN, plateAngle: 0.4 }, phone = { viewHalfW: 0.5 * 9 / 19.5 / PLATE_SPAN, viewHalfH: 0.5 / PLATE_SPAN, plateAngle: 0.4 };
  const [deaf, walled, held, unturned, ...felt] = playSongs([cord], look, BAND, [{ rock: 'rock', felt: false }, { rock: 'rock', view: wall }, { rock: 'rock', view: phone }, { rock: 'rock', view: wall, opened: false }, ...STYLES.map(rock => ({ rock }))]);
  const along = (run, from = 0.5, turned = 0) => {
    const c = Math.cos(turned), s = Math.sin(turned);
    const ps = puffs(run, from, 18, HALF).filter(p => size(p.lean) > TILTED).map(p => cos({ dx: c * p.air.dx - s * p.air.dy, dy: s * p.air.dx + c * p.air.dy }, p.lean));
    return { n: ps.length, with: ps.filter(v => v > 0.9).length, least: Math.min(...ps), mean: mean(ps) };
  };
  const got = felt.map(run => along(run)), was = along(deaf), seen = along(walled, 0.5, wall.plateAngle), upright = along(held, 0.5, phone.plateAngle);
  check('from the song\'s first bar every puff goes down the side the dish is tipping to, rocked, swayed or swirled', got.every(g => g.n >= 18 && g.with >= 0.95 * g.n) && was.with < 0.5 * was.n,
    `${got.map((g, i) => `${STYLES[i]} ${g.with} of ${g.n}`).join(', ')}; ${was.with} of ${was.n} by hands that cannot feel it, ${f2(was.mean)} along it on the whole`);
  check('and on a 16:9 wall and an upright phone with the dish turned under it, to within what fitting the picture bends it', [seen, upright].every(s => s.n >= 18 && s.with >= 0.95 * s.n), [seen, upright].map((s, i) => `${['wall', 'phone'][i]} ${s.with} of ${s.n}, the least ${f2(s.least)} along it`).join('; '));
  /*
    The opening (57-32f): how much of the push of a song's first two bars goes
    the picture's long way, each step weighed by its air. Half is no way in
    particular. Read on the wall, so the dish's own turn is taken off again.
  */
  const longWay = (run, view) => {
    const c = Math.cos(view.plateAngle), s = Math.sin(view.plateAngle), tall = view.viewHalfH > view.viewHalfW;
    let far = 0, all = 0;
    for (const f of run.frames) {
      const a = f.air[0];
      if (!a || f.bar < 0 || f.bar >= 2) continue;
      const x = Math.abs(c * a.dx - s * a.dy), y = Math.abs(s * a.dx + c * a.dy);
      far += a.share * (tall ? y : x); all += a.share * (x + y);
    }
    return far / all;
  };
  const opens = [longWay(walled, wall), longWay(held, phone)], short = longWay(unturned, wall);
  check('a show opens with its puffs along the long side of the picture, wide or upright', opens.every(v => v > 0.65) && short < 0.5,
    `${opens.map((v, i) => `${['wall', 'phone'][i]} ${(100 * v).toFixed(0)}%`).join(', ')} of the push of the first two bars; ${(100 * short).toFixed(0)}% on the wall by a hand not turned to it`);
  // A hand turned at every lean and not only until its first would rock one way all night: the steepest it ever leans the short way, by the lean itself and not the air.
  const shortest = (run, k) => Math.max(...run.frames.filter(f => size(f.lean) > 0.5).map(f => Math.abs(f.lean[k]) / size(f.lean)));
  const round = [shortest(walled, 1), shortest(held, 0)];
  check('and from there the axis turns on, right round to the short side', round.every(v => v > 0.95), round.map((v, i) => `${['wall', 'phone'][i]} ${f2(v)} of a lean at most`).join(', '));
  // Bars with no fill, whose two and four both had a lean: where the ear missed a kick the dish lay level, and there is no pair to ask about.
  const across = (run) => {
    const at = (b, q) => {
      const p = run.frames.find(x => x.bar >= b + q / 4 + 0.04)?.air[0], leant = run.frames.some(x => x.bar >= b + q / 4 - 0.02 && x.bar < b + q / 4 + 0.12 && size(x.lean) > 0.5);
      return p && leant ? Math.atan2(p.y - L / 2, p.x - L / 2) : null;
    }, got = [];
    for (let b = 5; b < 18; b++) { if (b % 4 === 3) continue; const two = at(b, 1), four = at(b, 3); if (two !== null && four !== null) got.push(Math.acos(Math.cos(four - two)) * 180 / Math.PI); }
    return { n: got.length, facing: got.filter(v => v > 110).length, least: Math.min(...got) };
  };
  const face = across(felt[0]);
  check('two and four still answer each other from across the dish', face.n >= 7 && face.facing === face.n, `${face.facing} of ${face.n} bars, the nearest two ${face.least.toFixed(0)}° apart`);

  // A waltz, rocked on its one: the two has the dish's counter-tip to go down and the three has no lean, so it steps on by its share of the bar.
  const waltz = playStyle('waltz', { bars: 40 }), ones = waltz.truth.beats.filter((_, i) => waltz.truth.beatInBar[i] === 0);
  const [danced] = playSongs([cord], look, { pcm: waltz.pcm, truth: { downbeats: ones, bar: ones[1] - ones[0] } }, [{ rock: 'rock' }]), steps = [];
  for (let b = 16; b < 38; b++) {
    const at = (q) => { const a = danced.frames.find(x => x.bar >= b + q / 3 + 0.05)?.air[0]; return a ? Math.atan2(a.y - L / 2, a.x - L / 2) : null; }, two = at(1), three = at(2);
    if (two !== null && three !== null) steps.push(Math.acos(Math.cos(three - two)) * 180 / Math.PI);
  }
  const thirds = steps.filter(d => Math.abs(d - 120) < 25).length;
  check('in a waltz the three still stands a third of the dish on from the two', steps.length >= 18 && thirds >= 0.85 * steps.length, `${thirds} of ${steps.length} bars, ${steps.length ? mean(steps).toFixed(0) : 'no'}° on the whole`);

  // The club song: a build with its roll, then the drop.
  const SONG = { bpm: 128, seed: 1, sections: [{ kind: 'verse', bars: 8 }, { kind: 'build', bars: 8 }, { kind: 'drop', bars: 4 }] };
  const hand = { source: 'sound', feature: 'energy', setting: 'areaBlow', depth: 0.5 };
  const [club, plain, swayed, swirled] = playSongs([cord, hand], look, SONG, [{ rock: 'rock' }, { rock: 'rock', felt: false }, { rock: 'sway' }, { rock: 'swirl' }]);
  const gusts = (run) => {
    // Each beat's air is a share of that beat's hardest, so that what is asked is the shape of the gust and not how the build grows.
    const w = run.frames.filter(f => f.bar >= 13 && f.bar < 15.75 && f.section === 'build' && f.air[0]), tops = new Map();
    for (const f of w) tops.set(Math.floor(f.bar * 4), Math.max(tops.get(Math.floor(f.bar * 4)) ?? 0, f.air[0].share));
    const air = w.map(f => f.air[0].share / tops.get(Math.floor(f.bar * 4))), lean = w.map(f => size(f.lean) / f.size);
    const ma = mean(air), ml = mean(lean);
    let ab = 0, aa = 0, bb = 0, down = 0, all = 0;
    for (let i = 0; i < w.length; i++) { ab += (air[i] - ma) * (lean[i] - ml); aa += (air[i] - ma) ** 2; bb += (lean[i] - ml) ** 2; if (size(w[i].lean) > TILTED) { all += air[i]; down += air[i] * cos(w[i].air[0], w[i].lean); } }
    // Each beat's hardest, from the first whole beat on.
    const top = []; for (let q = 13 * 4; q < 63; q++) top.push(Math.max(0, ...run.frames.filter(f => f.bar * 4 >= q && f.bar * 4 < q + 1).map(f => f.air[0]?.share ?? 0)));
    return { n: w.length, r: ab / Math.sqrt(aa * bb), down: down / all, top, grew: top.filter((v, i) => i && v > top[i - 1]).length };
  };
  const g = gusts(club), h = gusts(plain), sw = gusts(swayed), sl = gusts(swirled);
  check('a build is blown in gusts that rise and fall with the lean, each straight down it', g.n > 2 * HZ && g.r > 0.8 && g.down > 0.98 && h.r < 0.4 && h.down < 0.7, `${f2(g.r)} in step with it and ${f2(g.down)} along it, and ${f2(h.r)} and ${f2(h.down)} by hands that cannot feel it`);
  check('swayed it gusts with the sway, and swirled it runs round with the dish, down the lean in both', sw.n > 2 * HZ && sw.r > 0.8 && sw.down > 0.98 && sl.n > 2 * HZ && sl.down > 0.98, `swayed ${f2(sw.r)} in step with it and ${f2(sw.down)} along it, swirled ${f2(sl.down)} along it`);
  check('and each gust is harder than the last, as each lean is higher', g.top.length === 11 && g.grew >= 9 && g.top[10] > 2 * g.top[0], `${g.grew} of ${g.top.length - 1} beats up on the one before, the last ${f2(g.top[10] / g.top[0])} × the first`);
  const throws = (run) => { const at = run.frames.findIndex(f => f.bar > 15.9 && f.thrown && f.breath > 0.9); return at < 0 ? null : cos(run.frames[at].air[0], run.frames[at].lean); };
  const made = [club, swayed, ...playSongs([cord], look, { ...SONG, seed: 2 }, [{ rock: 'rock' }, { rock: 'sway' }])].map(throws);
  check('the drop\'s breath sets out the way the dish is thrown', made.every(v => v !== null && v > 0.9), `${made.map(v => (v === null ? 'none' : f2(v))).join(', ')} along the throw as it comes up, over two songs, rocked and swayed`);
  check('a cord patched by hand blows as it was wired to, the dish rocked or no', club.frames.every((f, i) => JSON.stringify(f.air[1]) === JSON.stringify(plain.frames[i].air[1])) && club.frames.some(f => f.air[1]), `${club.frames.length} frames the same`);

  // By hand: a bar of four at 120, a kick on one and three and a snare on two and four, as loud as the line says.
  const byHand = (intensity, extra = [], sign = 1, rocked = true) => {
    const song = new AirSong(), straw = new Straw(), dish = restingHand(), beat = 0.5, out = [];
    straw.full = sign; straw.dt = 1 / HZ;
    const beats = [...Array.from({ length: 12 }, (_, b) => 4 * b + 1), ...Array.from({ length: 12 }, (_, b) => 4 * b + 3), ...extra].sort((a, b) => a - b);
    for (let k = 0, i = 0; k < 24 * HZ; k++) {
      const time = k / HZ, n = Math.floor(time / beat + 1e-9), shape = { section: 'steady', intensity, tension: 0, lastDrop: null, time }, bar = { period: beat, beatAt: n * beat, place: n % 4, half: null, beats: 4 };
      song.hear(shape, bar, 1 / HZ, rocked ? dish : null);
      const struck = i < beats.length && time >= beats[i] * beat - 1e-9;
      straw.at = time; straw.amount = sign; straw.step(song, true, struck, true);
      if (struck) out.push({ at: beats[i++], way: straw.angle + straw.turn + (sign < 0 ? Math.PI : 0), turn: straw.turn, angle: straw.angle, bars: song.bars, k, lean: [0, 0] });
      hearRock(dish, shape, bar, 'rock');
      if (k % (HZ * beat * 2) === 0) kickRock(dish, 1, 1, n % 4, beat);
      stepRock(dish, 1 / HZ);
      const last = out[out.length - 1];
      if (last && k - last.k < HZ * beat / 2 && Math.hypot(dish.x, dish.y) > size(last.lean)) last.lean = [dish.x, dish.y];
    }
    return out.filter(p => p.at > 18).map(p => ({ ...p, along: cos({ dx: Math.cos(p.way), dy: Math.sin(p.way) }, p.lean) }));
  };
  const loud = byHand(1), hush = byHand(0.2), other = byHand(1, [], -1);
  check('a quiet passage is blown up the lean and not down it, to settle the dish', hush.length === 15 && loud.length === 15 && hush.every(p => p.along < -0.99) && loud.every(p => p.along > 0.99), `${f2(mean(hush.map(p => p.along)))} along it, and ${f2(mean(loud.map(p => p.along)))} in a loud one, ${hush.length} puffs each`);
  check('a cord turned to blow the other way out of its straw still blows down the lean, from its low side', other.length === 15 && other.every(p => p.along > 0.99), `${other.length} puffs`);
  // A ghost of a drum before the four, while the dish is still down on the side of the three.
  const ghost = byHand(1, Array.from({ length: 12 }, (_, b) => 4 * b + 2.6)), fours = ghost.filter(p => p.at % 4 === 3);
  check('a ghost before a snare does not hold it to the lean that has gone', fours.length === 8 && fours.every(p => p.along > 0.99), `${fours.filter(p => p.along > 0.99).length} of ${fours.length} fours down their own lean`);
  // Plate Rock at nothing: each puff at its own hour of the bar's clock and across the middle, which is 57-31's rule written out here.
  const still = byHand(1, [], 1, false), hour = (p) => p.bars * AXIS_TURN + Math.PI / 2 * (p.at % 4), off = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  check('with no rocking every puff keeps to the bar\'s clock, as before', still.length === 15 && still.every(p => off(p.angle - hour(p)) < 1e-6 && Math.abs(off(p.turn) - (Math.PI - PUFF_SKEW)) < 1e-6), `${still.length} puffs`);
  // The rocking turned off in the middle of a build, with the dish level: the breath comes up over a chest's time and not in a step.
  {
    const song = new AirSong(), straw = new Straw(), dish = restingHand(), beat = 0.5;
    straw.full = 1; straw.dt = 1 / HZ;
    let was = 0, jump = 0, end = 0;
    for (let k = 0; k < 8 * HZ; k++) {
      const time = k / HZ, n = Math.floor(time / beat + 1e-9), shape = { section: 'build', intensity: 1, tension: 0.8, lastDrop: null, time }, bar = { period: beat, beatAt: n * beat, place: n % 4, half: null, beats: 4 };
      const on = k < 6 * HZ;
      song.hear(shape, bar, 1 / HZ, on ? { ...dish, x: 0, y: 0, toX: 1, toY: 0, stage: 0, tight: true, size: 1, since: 0 } : null);
      straw.at = time; straw.amount = 0; straw.step(song, true, false, true);
      if (k >= 6 * HZ) jump = Math.max(jump, straw.amount - was);
      was = straw.amount; end = straw.amount;
    }
    check('rocking turned off in the middle of a build does not switch the air on', jump > 0 && jump < 0.1 && end > 0.8, `the most in a frame ${f2(jump)}, on its way to ${f2(end)}`);
  }
}

/** The two on the real solver: a dense drop under the straw's lee, the dish leaning at its height, and a whole puff down the lean and up it. */
export async function leanSolver({ check, page, straws }) {
  const [sx, sy] = rockSwing({ x: 1.45, y: 0 }, 0.45, 0, 0), rock = rockStep(sx * HOLD_TILT, sy * HOLD_TILT, sx, sy, rockPast(0.45));
  for (const id of ['comet', 'solar-flare']) {
    const m = await page.evaluate(async ({ id, rock, L }) => {
      const look = lab.look(id).settings, DT = look.globalSpeed * 0.2, over = { thinGap: 1, gapThickness: look.gapThickness ?? 0.45, dt: DT, advection: look.advection };
      const run = async (lean, share, way) => {
        await lab.create(2 * L, L);
        lab.dyeDisc(0.5, 0.5, 1, [0.3, 0.3, 0.3], 0.3);
        lab.dye(0.5, 0.5, 0.06, [0.2, 0.5, 0.9], 0.9); lab.flush(DT);
        await lab.step(4, over);
        for (let k = 0; k < 12; k++) { if (share) lab.breath(L / 2 - way * 8, L / 2, 8, way, 0, share); lab.flush(DT); await lab.step(1, lean ? { ...over, ...rock } : over, true); }
        const v = await lab.field('vel');
        let s = 0, n = 0;
        for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) if (Math.hypot(i + 0.5 - L / 2, j + 0.5 - L / 2) < 8) { s += v[(i + j * L) * 4]; n++; }
        return 1000 * DT * look.advection * (2 * L - 2) / (2 * L) * 0.2 / lab.stepSeconds * s / n;
      };
      return { still: await run(false, 0, 1), lean: await run(true, 0, 1), air: await run(false, 1, 1), down: await run(true, 1, 1), up: await run(true, 1, -1) };
    }, { id, rock, L });
    check(`${id}: a puff down the lean adds to its slide, and one up it turns the colour back`, m.lean - m.still > 0.2 && m.down > m.air + 0.3 * (m.lean - m.still) && m.up < 0 && -m.up < m.air,
      `the lean alone ${f2(m.lean)} mm/s, the air alone ${f2(m.air)}, down it ${f2(m.down)}, up it ${f2(m.up)}`);
  }
}
