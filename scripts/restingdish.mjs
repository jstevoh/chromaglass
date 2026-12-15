#!/usr/bin/env node
/**
 * Resting dish: does Evolve tend a dish when nothing is heard, the way a
 * light-show artist keeps one alive, at a calm pace and only by hand (PLAN
 * 12-tv-loops-5g)?
 *
 *   npm run restingdish                      the hand's plan, in node (CI)
 *   npm run restingdish -- --film=a.mp4      a film's minutes held to its first (a Mac's render)
 *
 * What was reported. The TV's calm loops (Evolve on, nothing heard, half an
 * hour) ran down on three launch looks, remade on the MacBook Pro 2026-12-14:
 * Chemical Clock's coloured pools faded in two to three minutes to the blue
 * of its reaction alone, Jellyfish Bloom's bells mixed into one wash by minute
 * 10 and drained to its navy ground by 18 (mean grey 91 → 51, saturation
 * 80 → 18), and Lava Lamp's wax went from crimson to near-black to nearly
 * nothing (the frame's grey climbing 142 → 157 as the bare amber took over).
 * Nothing put any colour back: Evolve with no music only glided dials and
 * dropped small drops that stop once the dish reads full and, on Chemical
 * Clock, carry no colour. `src/lib/restingDish.ts` plans the hand that minds
 * and works the dish; `src/engine/frame/stepRest.ts` carries it out.
 *
 * The plan's lines (no plate; the hand stepped at sixty steps a second with
 * its own seeded dice, as the plate steps it):
 *
 *   - **Nothing while anything is heard.** Ten minutes of a song's slow
 *     loudness at 0.2, then 0.05, both over REST_QUIET: no move, no tip.
 *   - **A calm pace.** Thirty minutes of silence at Evolve Speed 0.25: the
 *     first move six seconds in, then one every 24 s give or take 40 % (plus
 *     the move's own hold, at most a tip's 16 s): 40 to 94 moves, never two
 *     within 14.4 s. At the slowest speed (0, Lava Lamp's) one every 75 s give
 *     or take, never two within 45 s; at the fastest (3) one every 12 s, never
 *     two within 7.2 s.
 *   - **The right moves for the dish.** A flat reaction dish (Chemical Clock)
 *     is fed, given reagent and tipped, never heated; a standing lamp is fed
 *     and heated, never tipped and never given reagent; a clear-phase dish is
 *     never fed; each move a dish takes comes at least a tenth of the time.
 *   - **A hand, not a switch.** A feed is three drops 1.5 s apart; the heat
 *     gun is held ten seconds, its seconds summing to ten; a tip eases in and
 *     out, never moving faster a step than its raised cosine allows, and back
 *     to exactly level; a sound heard mid-tip sets it down the same way.
 *   - **Never the frame, never the dials, never the sound.** stepRest.ts read
 *     with its comments: no settings written (`onSettingsChange`, `settingsRef`),
 *     nothing from the frame's sound (`currentAudioData`, energy, treble,
 *     centroid), and every move through the plate's physical tools.
 *
 *   - **A reaction's gel fed its own stock** (12-tv-loops-5n). Chemical Clock's
 *     pools are stirred into one wash by minute 4 to 6, and a dropper's drop
 *     in its still gel reads black through the lamp (#1605). So its feed is
 *     one pool of the seed's own shape (lib/gelPool.ts): laid on a recorder
 *     dish, its centre cell holds exactly the seed's peak (1.55) and no cell
 *     more, its sum the Gaussian's inside 2.6 sigma to 1 % and nothing past
 *     it; the seed calls the same function on the same ring, and
 *     stepRest feeds a reaction's dish with it and never with the dropper.
 *     The control: a pool at a dropper's drop (KEEP_FULL_DROP x 0.8 = 8)
 *     fails the strength line.
 *   - **Soaked in, never on top** (5n-c: the first pool landed in one step
 *     on the wash and a fifth of the frame went black in one frame, about
 *     once a minute, on the MacBook Pro). On a made dish whose readback is
 *     what was laid (and on one that reads four shares late): a cell already
 *     at the stock's strength takes nothing; an empty dish reaches 1 - e^(-1)
 *     of the stock's sum in one tau and 95 % by GEL_SOAK_S; no cell ever
 *     passes the stock's own peak (2 % with the late readback); no quarter
 *     second lays more than a twelfth of the peak at any cell; and gelPlace
 *     finds the one thin place on a ring otherwise full. Controls: the old
 *     instant pool on a dish at the stock's strength doubles its peak in one
 *     step and fails both the cap and the jump lines.
 *   - **Only what was lost** (5n-d: soaked in, the second film was the
 *     dimmest, light 41 against the untended dish's 55 over minutes 7 to 20,
 *     the gel holding more than it was made with): a fresh pool only while the
 *     dish holds under GEL_ROOM (0.85) of what its seed laid, and a soak stops
 *     once it holds as much (stepRest read as code, gelFeeds/gelSoaks held).
 *
 * The film's lines (`--film`, for the Mac's renders; the controls run in CI):
 * per minute, the mean grey and saturation (ffmpeg signalstats YAVG, SATAVG)
 * and the motion between frames a second apart (YDIF), each held to the
 * film's own first minute after `--warm` seconds (default 30), not its median
 * (12-tv-loops-5e: a film dim from the start passes a median): light at
 * least 0.8 of it, saturation at least 0.6, motion at least 0.4, and the
 * first minute itself over a floor (grey 35, saturation 15). The controls,
 * made films: a steady one passes, one fading to grey fails light and
 * colour, one dim and grey from its start fails the floor alone, and one
 * frozen from 100 s fails motion alone.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  RestingHand, restDish, restGap, tiltShape, REST_QUIET, REST_FIRST_S, REST_EVERY_S, REST_JITTER, REST_EVERY_MIN_S,
  REST_EVERY_MAX_S, FEED_DROPS, FEED_DROP_GAP_S, HEAT_HOLD_S, TILT_TIP, TILT_IN_S, TILT_OUT_S,
} from '../src/lib/restingDish.ts';
import { makeHandTilt, tipPlate, REST_X, REST_Y } from '../src/lib/handTilt.ts';
import { layGelPool, gelRingPoint, gelPlace, gelFeeds, gelSoaks, GEL_ROOM, GEL_POOL_R, GEL_POOL_PEAK, GEL_RING_X, GEL_RING_Y, GEL_SOAK_TAU_S, GEL_SOAK_S, GEL_SOAK_EVERY_S } from '../src/lib/gelPool.ts';
import { GRID_SCALE, GRID_SIZE } from '../src/sim/constants.ts';

/*
  The floor under the first minute: grey 35 and saturation 15 of 255. The
  run-down films read under it (Jellyfish Bloom drained, minutes 18 to 30:
  grey 48 to 56, saturation 17 to 21, on the floor's edge; a made film dim
  and grey from its start: 22 and 6.8), the looks' good minutes well over
  it (Jellyfish Bloom's first ten 73 to 91 and 70 to 87, Chemical Clock's
  first 52 and 30, Lava Lamp's 142 and 68).
*/
const FILM_FLOOR_GREY = 35, FILM_FLOOR_SAT = 15;

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
// A film asked for and not named (`--film x.mp4`, `--film=`) must not fall through to the plan's lines and read green.
if (process.argv.some((a) => a === '--film' || a.startsWith('--film')) && !arg('film')) throw new Error('--film=<path to the film> (with the =)');

/** A seeded draw, as `DICE.rest` is on the plate. */
const dice = (seed) => { let s = seed >>> 0 || 1; return { float: () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; } }; };
const DT = 1 / 60;

/** Step a hand `seconds` at `heard`, returning every step's output with its time. */
function run(hand, seconds, heard, rate, dish, d, t0 = 0) {
  const out = [];
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    const h = typeof heard === 'function' ? heard(t0 + i * DT) : heard;
    const r = hand.step(DT, h, rate, dish, d);
    out.push({ t: t0 + (i + 1) * DT, ...r });
  }
  return out;
}

const film = arg('film');
if (film) {
  readFilm(film, Number(arg('warm') ?? 30));
} else {
  plan();
  gelPool();
  controls();
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);

function plan() {
  const flatBz = restDish({ bzReaction: 0.78, plateUpright: 0 }, false);
  const lamp = restDish({ bzReaction: 0, plateUpright: 1 }, false);
  const clearFlat = restDish({ bzReaction: 0, plateUpright: 0 }, true);

  // Nothing while anything is heard.
  {
    const hand = new RestingHand();
    const steps = [...run(hand, 600, 0.2, 0.25, flatBz, dice(1)), ...run(hand, 600, Math.max(0.05, REST_QUIET + 0.01), 0.25, flatBz, dice(1))];
    const moves = steps.filter((s) => s.begun).length, tipped = steps.some((s) => s.tiltX !== 0 || s.tiltY !== 0);
    check('nothing while a song is heard: no move and no tip in twenty minutes', moves === 0 && !tipped, `${moves} moves, ${tipped ? 'tipped' : 'level'}`);
  }

  // A calm pace, at three Evolve Speeds.
  /*
    The count's bounds from the gap's own: a move's gap is counted from its
    start, so it is the gap restGap drew plus the move's hold (up to a tip's
    16 s). Thirty minutes over the mean gap a fifth either way of its
    middle, plus the longest hold at the top: at 0.25, 40 to 94 moves.
  */
  const span = (base) => [Math.floor(1800 / (base * 1.2 + 16)), Math.ceil(1800 / (base * 0.8))];
  for (const [rate, base] of [[0.25, REST_EVERY_S], [0, REST_EVERY_MAX_S], [3, REST_EVERY_MIN_S]]) {
    const [lo, hi] = span(base), minGap = base * (1 - REST_JITTER), maxGap = base * (1 + REST_JITTER);
    const hand = new RestingHand();
    const steps = run(hand, 1800, 0, rate, flatBz, dice(7));
    const at = steps.filter((s) => s.begun).map((s) => s.t);
    // A held move lets go before the next is chosen, so a gap can stretch past restGap by the longest hold (a tip's 16 s).
    const gaps = at.slice(1).map((t, i) => t - at[i]);
    const least = Math.min(...gaps), most = Math.max(...gaps);
    check(`Evolve Speed ${rate}: ${lo} to ${hi} moves in thirty silent minutes`, at.length >= lo && at.length <= hi, `${at.length}, ${(at.length / 30).toFixed(1)} a minute`);
    check(`Evolve Speed ${rate}: no two moves closer than ${minGap.toFixed(1)} s, none further apart than ${(maxGap + 16).toFixed(1)} s`,
      gaps.length >= 10 && least >= minGap - 2 * DT && most <= maxGap + 16 + 2 * DT, `${least.toFixed(1)} to ${most.toFixed(1)} s`);
    if (rate === 0.25) check('the first move six seconds into the rest', Math.abs(at[0] - REST_FIRST_S) <= 2 * DT, `${at[0].toFixed(2)} s`);
  }
  check('restGap: Evolve Speed 0 is the calmest gap, not none', Math.abs(restGap(0, 0.5) - REST_EVERY_MAX_S) < 1e-9 && Math.abs(restGap(0.25, 0.5) - REST_EVERY_S) < 1e-9,
    `${restGap(0, 0.5)} s at 0, ${restGap(0.25, 0.5)} s at 0.25`);
  // Off the clamps, the square root of the speed: 24·√(0.25/0.5) = 16.97 s, 24·√(0.25/0.1) = 37.95 s.
  check('restGap: off its clamps the gap goes as the square root of the speed', Math.abs(restGap(0.5, 0.5) - 16.9706) < 1e-3 && Math.abs(restGap(0.1, 0.5) - 37.9473) < 1e-3,
    `${restGap(0.5, 0.5).toFixed(2)} s at 0.5, ${restGap(0.1, 0.5).toFixed(2)} s at 0.1`);

  // The right moves for the dish.
  const picks = (dish, seed) => {
    const hand = new RestingHand();
    run(hand, 3600, 0, 0.25, dish, dice(seed));
    return hand.count;
  };
  const bz = picks(flatBz, 11), lp = picks(lamp, 12), cl = picks(clearFlat, 13);
  const total = (c) => c.feed + c.reagent + c.heat + c.tilt;
  const tenth = (c, k) => c[k] >= 0.1 * total(c);
  check('a flat reaction dish: fed, given reagent, tipped, each a tenth of the moves or more; never heated', tenth(bz, 'feed') && tenth(bz, 'reagent') && tenth(bz, 'tilt') && bz.heat === 0, JSON.stringify(bz));
  check('a standing lamp: fed and heated, each a tenth or more; never tipped, never given reagent', tenth(lp, 'feed') && tenth(lp, 'heat') && lp.tilt === 0 && lp.reagent === 0, JSON.stringify(lp));
  check('a clear-phase dish: never fed', cl.feed === 0 && total(cl) > 0, JSON.stringify(cl));
  check('a dish that takes no move: the hand does nothing', total(picks({ feed: false, reagent: false, heat: false, tilt: false }, 14)) === 0);

  // A hand, not a switch.
  {
    const hand = new RestingHand();
    const steps = run(hand, 1800, 0, 0.25, { feed: true, reagent: false, heat: false, tilt: false }, dice(21));
    const first = steps.findIndex((s) => s.begun === 'feed');
    const drops = steps.slice(first, first + Math.round((FEED_DROPS * FEED_DROP_GAP_S + 1) / DT)).filter((s) => s.drop).map((s) => s.t);
    const spaced = drops.slice(1).every((t, i) => Math.abs(t - drops[i] - FEED_DROP_GAP_S) <= 2 * DT);
    check(`a feed is ${FEED_DROPS} drops ${FEED_DROP_GAP_S} s apart`, drops.length === FEED_DROPS && spaced, drops.map((t) => t.toFixed(2)).join(', '));
  }
  {
    const hand = new RestingHand();
    const steps = run(hand, 200, 0, 0.25, { feed: false, reagent: false, heat: true, tilt: false }, dice(22));
    const first = steps.findIndex((s) => s.begun === 'heat');
    let held = 0;
    for (let i = first; i < steps.length && !(i > first && steps[i].begun); i++) held += steps[i].heatS;
    check(`the heat gun is held ${HEAT_HOLD_S} s`, Math.abs(held - HEAT_HOLD_S) <= 2 * DT, `${held.toFixed(3)} s of heat`);
  }
  {
    const hand = new RestingHand();
    const steps = run(hand, 200, 0, 0.25, { feed: false, reagent: false, heat: false, tilt: true }, dice(23));
    const tip = steps.map((s) => Math.hypot(s.tiltX, s.tiltY));
    const fastest = Math.max(...tip.slice(1).map((v, i) => Math.abs(v - tip[i])));
    // The raised cosine's steepest: TILT_TIP·π/(2·T) a second, over the shorter of its two eases.
    const bound = TILT_TIP * Math.PI / (2 * Math.min(TILT_IN_S, TILT_OUT_S)) * DT * 1.01;
    const first = steps.findIndex((s) => s.begun === 'tilt');
    const end = first + Math.round((TILT_IN_S + 8 + TILT_OUT_S) / DT) + 2;
    check('a tip eases in and out, no faster a step than its raised cosine', first >= 0 && fastest > 0 && fastest <= bound, `fastest ${fastest.toExponential(2)} a step, bound ${bound.toExponential(2)}`);
    check(`a tip reaches ${TILT_TIP} and comes back to exactly level`, Math.abs(Math.max(...tip) - TILT_TIP) < 1e-9 && tip[end] === 0, `peak ${Math.max(...tip).toFixed(3)}, after ${tip[end]}`);
    // A sound heard at the top of a tip: set down the same way, not dropped.
    const h2 = new RestingHand();
    const d2 = dice(23);
    const quietThenLoud = (t) => (t < REST_FIRST_S + TILT_IN_S + 3 ? 0 : 0.3);
    const s2 = run(h2, 40, quietThenLoud, 0.25, { feed: false, reagent: false, heat: false, tilt: true }, d2);
    const tip2 = s2.map((s) => Math.hypot(s.tiltX, s.tiltY));
    const fast2 = Math.max(...tip2.slice(1).map((v, i) => Math.abs(v - tip2[i])));
    // Set down from the moment the sound comes (its ease-out alone, 4 s), not at the end of the tip's own 16 s.
    const downBy = Math.round((REST_FIRST_S + TILT_IN_S + 3 + TILT_OUT_S) / DT) + 2;
    check('a sound heard mid-tip sets the dish down at once, eased, then level', fast2 <= bound && tip2[REST_FIRST_S / DT + TILT_IN_S / DT + 60] > 0.5 && tip2[downBy] === 0 && tiltShape(0) === 0,
      `fastest ${fast2.toExponential(2)} a step, ${tip2[downBy]} at ${(downBy * DT).toFixed(1)} s`);
  }

  // The tip reaches the plate: tipPlate joins Evolve's slots to the phone's (lib/handTilt.ts), the solver's tilt in its 0.0045 a unit.
  {
    const h = makeHandTilt();
    h[REST_X] = 0.6; h[REST_Y] = -0.3;
    const p = { plateAngle: 0, tiltX: 0, tiltY: 0, rockX: 0, rockY: 0, extTiltX: 0, extTiltY: 0 };
    tipPlate(p, h, 0, 0);
    check('Evolve\'s tip reaches the plate through tipPlate', Math.abs(p.tiltX - 0.6 * 0.0045) < 1e-12 && Math.abs(p.tiltY + 0.3 * 0.0045) < 1e-12 && p.extTiltX === 0.6,
      `tiltX ${p.tiltX.toExponential(3)}, tiltY ${p.tiltY.toExponential(3)}, slosh's ${p.extTiltX}`);
  }

  // Never the frame, the dials or the sound: stepRest.ts read as code (comments and imports out).
  const src = readFileSync('src/engine/frame/stepRest.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    .replace(/^import[\s\S]*?;$/gm, '');
  // Only the refs it destructures, and of them only these: anything else it reached for would be a new road out.
  const allowed = new Set(['fluidsRef', 'drainFrameRef', 'isAutomatedRef', 'isActiveRef', 'evolveLoudRef', 'autoEventsRef', 'handTiltRef', 'keepFullRef']);
  const refs = [...new Set(src.match(/\b\w+Ref\b/g) ?? [])];
  const stray = refs.filter((r) => !allowed.has(r));
  const settingWrites = src.match(/\bs\.\w+\s*=(?!=)/g) ?? [];
  const fieldWrites = src.match(/\baf\.\w+(\[[^\]]*\])?\s*=(?!=)/g) ?? [];
  const tiltSlots = (src.match(/tilt\[(\w+)\]\s*=(?!=)/g) ?? []).filter((w) => !/REST_[XY]/.test(w));
  const sound = ['currentAudioData', 'energy', 'treble', 'centroid', 'kick', 'beat'].filter((w) => new RegExp(`\\b${w}`, 'i').test(src));
  const bad = [...stray, ...settingWrites, ...fieldWrites, ...tiltSlots, ...sound];
  check('stepRest writes no setting, reads no sound, reaches no ref but its own, tips only its own slots, writes no solver field', bad.length === 0 && refs.length >= 6,
    bad.length ? bad.join(', ') : `${refs.length} refs, all its own`);
  const tools = ['dropBottle', 'thinPatch', 'discHeat', 'pourLiquid', 'addOilDensity', 'stepKeepFull', 'layGelPool'].filter((t) => new RegExp(`\\b${t}\\(`).test(src));
  check('every move through a physical tool, each called (drop, blot, heat, reagent, wax, Keep Full, gel pool)', tools.length === 7, tools.join(', '));
  const stepSrc = readFileSync('src/engine/frame/step.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check('the frame calls the hand every solver step, after Evolve\'s', /evolveStep\(now, currentSettings, simStepS\);\s*restStep\(now, currentSettings, simStepS\);/.test(stepSrc) && /makeStepRest\(refs\)/.test(stepSrc));
  check('a wax lamp is never fed dye as a move (its wax is minded instead)', /if \(wax\) dish\.feed = false;/.test(src));
  // A reaction's still gel keeps a dropper's drop where it fell, at full strength, and through the lamp that reads black (the MacBook Pro's renders, 2026-12-14): its dish gets no dropper, neither the feed nor the minding.
  check('a reaction\'s dish (every place a reagent\'s) gets no dropper: no dropper drop of the feed, no minding',
    /const reaction = !!areas && areas\.length > 0 && areas\.every\(reagentArea\);/.test(src)
    && /if \(n\.drop && !wax && !reaction\) \{/.test(src)
    && /\} else if \(!s\.keepFull && !clear && !reaction\) \{/.test(src));
  // 12-tv-loops-5n: and it is fed, with one pool of its own stock on the seed's ring.
  check('a reaction\'s dish is fed (only the wax lamp\'s feed is taken off) with one pool of the seed\'s stock on the seed\'s ring',
    /if \(wax\) dish\.feed = false;/.test(src) && !/wax \|\| reaction\) dish\.feed/.test(src)
    // 5n-d: only while the dish holds less than its seed laid, and the soak stops once it holds as much.
    && /if \(reaction\) \{[^}]*?if \(gelFeeds\(fill\)\) \{\s*gelPlace\(af\.readDensity, GRID_SIZE, DICE\.rest\.float\(\), at\);\s*soak\.x = at\.x; soak\.y = at\.y; soak\.c = harmonyColor\(harmonyOf\(0\), DICE\.rest\);\s*soak\.left = GEL_SOAK_S;/.test(src)
    // 5n-c: soaked in toward the stock against the plate's own readback, a share 1 - e^(-dt/tau) a quarter second, never in one step.
    && /layGelPool\(af, soak\.x, soak\.y, soak\.c, GEL_POOL_R, GEL_POOL_PEAK, af\.readDensity, 1 - Math\.exp\(-soak\.since \/ GEL_SOAK_TAU_S\)\);/.test(src)
    && /if \(!reaction \|\| !gelSoaks\(fill\)\) soak\.left = 0;/.test(src)
    && (src.match(/layGelPool\(/g) ?? []).length === 1);
  const fs = readFileSync('src/sim/fluidSimulation.ts', 'utf8');
  const clockSeed = fs.slice(fs.indexOf("case 'chemical-clock':"), fs.indexOf("case 'lava-lamp':"));
  check('the look\'s seed lays its six pools with the same function on the same ring',
    /for \(let i = 0; i < 6; i\+\+\)/.test(clockSeed) && /gelRingPoint\(a, S, p\);/.test(clockSeed) && /layGelPool\(this, p\.x, p\.y, col\(i\)\);/.test(clockSeed)
    && !/splatBlob/.test(clockSeed));
}

// ─── the gel's pool (12-tv-loops-5n) ─────────────────────────────────────────

/** A pool laid on a recorder dish: its peak, its sum, and its reach in cells from (cx, cy). */
function poolOn(cx, cy, peak) {
  const cells = new Map();
  const dish = { size: GRID_SIZE, addDensity: (x, y, a) => cells.set(`${x},${y}`, (cells.get(`${x},${y}`) ?? 0) + a) };
  const laid = layGelPool(dish, cx, cy, { r: 1, g: 0.2, b: 0.2 }, GEL_POOL_R, peak);
  let max = 0, sum = 0, reach = 0;
  for (const [k, a] of cells) {
    const [x, y] = k.split(',').map(Number);
    max = Math.max(max, a); sum += a; reach = Math.max(reach, Math.hypot(x - Math.floor(cx), y - Math.floor(cy)));
  }
  return { max, sum, laid, reach, centre: cells.get(`${Math.floor(cx)},${Math.floor(cy)}`) ?? 0 };
}

function gelPool() {
  const sigma = GEL_POOL_R * GRID_SCALE;
  const at = { x: 0, y: 0 };
  gelRingPoint(0, GRID_SIZE, at);
  const p = poolOn(at.x, at.y, GEL_POOL_PEAK);
  // The Gaussian's whole, 2 pi sigma^2 x peak, less what lies past the window's 2.6 sigma (a share e^(-2.6^2/2), 3.4 %).
  const gauss = 2 * Math.PI * sigma * sigma * GEL_POOL_PEAK * (1 - Math.exp(-2.6 * 2.6 / 2));
  const strength = (q) => Math.abs(q.centre - GEL_POOL_PEAK) < 1e-9 && q.max <= GEL_POOL_PEAK + 1e-9;
  check('the gel\'s pool: its centre holds the seed\'s peak and no cell more', strength(p), `centre ${p.centre.toFixed(4)}, max ${p.max.toFixed(4)} (peak ${GEL_POOL_PEAK})`);
  check('the gel\'s pool: its sum is the Gaussian\'s inside 2.6 sigma to 1 %, none past it, and what it returns is what it laid',
    Math.abs(p.sum / gauss - 1) < 0.01 && p.reach <= Math.ceil(2.6 * sigma) && Math.abs(p.laid - p.sum) < 1e-6,
    `sum ${p.sum.toFixed(1)} against ${gauss.toFixed(1)} (sigma ${sigma} cells), reach ${p.reach.toFixed(1)} cells`);
  const ring = [0, Math.PI / 2, Math.PI].map((a) => { const o = { x: 0, y: 0 }; gelRingPoint(a, GRID_SIZE, o); return o; });
  check('the seed\'s ring: 0.24 of the plate across and 0.20 down from its centre',
    Math.abs(ring[0].x - GRID_SIZE * (0.5 + GEL_RING_X)) < 1e-9 && Math.abs(ring[1].y - GRID_SIZE * (0.5 + GEL_RING_Y)) < 1e-9 && Math.abs(ring[2].x - GRID_SIZE * (0.5 - GEL_RING_X)) < 1e-9
    && GEL_RING_X === 0.24 && GEL_RING_Y === 0.2, ring.map((o) => `${o.x.toFixed(1)},${o.y.toFixed(1)}`).join(' '));
  // The control: a pool at a dropper drop's strength (KEEP_FULL_DROP 10 x FEED_DROP_SHARE 0.8), the black discs of #1605.
  const drop = poolOn(at.x, at.y, 8);
  check('the gel\'s pool control: one at a dropper drop\'s strength (8) fails the strength line', !strength(drop), `centre ${drop.centre.toFixed(2)}`);

  // 5n-c: soaked in toward the stock, a share a quarter second, against a readback `lag` shares late.
  const N = GRID_SIZE, full = poolOn(at.x, at.y, GEL_POOL_PEAK).sum;
  const soakOn = (start, seconds, lag = 0, instant = false) => {
    const d = Float32Array.from(start), seen = Float32Array.from(start), hist = [];
    const dish = { size: N, addDensity: (x, y, a) => { d[x + y * N] += a; } };
    let laid = 0, jump = 0, max = 0;
    const steps = Math.round(seconds / GEL_SOAK_EVERY_S);
    for (let k = 0; k < (instant ? 1 : steps); k++) {
      const before = Float32Array.from(d);
      laid += instant ? layGelPool(dish, at.x, at.y, { r: 1, g: 0.2, b: 0.2 })
        : layGelPool(dish, at.x, at.y, { r: 1, g: 0.2, b: 0.2 }, GEL_POOL_R, GEL_POOL_PEAK, seen, 1 - Math.exp(-GEL_SOAK_EVERY_S / GEL_SOAK_TAU_S));
      for (let i = 0; i < d.length; i++) jump = Math.max(jump, d[i] - before[i]);
      hist.push(Float32Array.from(d));
      seen.set(hist[Math.max(0, hist.length - 1 - lag)]);
    }
    for (let i = 0; i < d.length; i++) max = Math.max(max, d[i]);
    return { laid, jump, max };
  };
  const empty = new Float32Array(N * N);
  const stocked = new Float32Array(N * N);
  layGelPool({ size: N, addDensity: (x, y, a) => { stocked[x + y * N] += a; } }, at.x, at.y, { r: 1, g: 1, b: 1 });
  const tau = soakOn(empty, GEL_SOAK_TAU_S), whole = soakOn(empty, GEL_SOAK_S), late = soakOn(empty, GEL_SOAK_S, 4);
  const onFull = soakOn(stocked, GEL_SOAK_S), instantOnFull = soakOn(stocked, 0, 0, true);
  check('the soak: a gel already at the stock\'s strength takes nothing', onFull.laid < 1e-6, `laid ${onFull.laid.toExponential(2)}`);
  check('the soak: an empty gel reaches 1 - e^-1 of the stock in one tau and 95 % by its end',
    Math.abs(tau.laid / full - (1 - Math.exp(-1))) < 0.01 && whole.laid / full >= 0.95 && whole.laid / full <= 1 + 1e-9,
    `${(tau.laid / full).toFixed(3)} at ${GEL_SOAK_TAU_S} s, ${(whole.laid / full).toFixed(3)} at ${GEL_SOAK_S} s`);
  const cap = (q) => q.max <= GEL_POOL_PEAK * 1.02, calm = (q) => q.jump <= GEL_POOL_PEAK / 12;
  check('the soak: no cell passes the stock\'s peak, even with the readback four shares late', whole.max <= GEL_POOL_PEAK + 1e-6 && cap(late),
    `max ${whole.max.toFixed(4)}, late ${late.max.toFixed(4)} (peak ${GEL_POOL_PEAK})`);
  check('the soak: no quarter second lays more than a twelfth of the peak at a cell (no frame goes dark at once)', calm(whole) && calm(late),
    `largest ${whole.jump.toFixed(4)} (bar ${(GEL_POOL_PEAK / 12).toFixed(4)})`);
  check('the soak control: the old instant pool on a gel at the stock\'s strength fails the cap and the jump lines', !cap(instantOnFull) && !calm(instantOnFull),
    `max ${instantOnFull.max.toFixed(2)}, jump ${instantOnFull.jump.toFixed(2)}`);
  // 5n-d: stock only into a dish holding less than its seed laid (the second film's gel kept more than it was made with and was the dimmest).
  check('the gel is given stock only under GEL_ROOM (0.85) of what its seed laid, and a soak stops once it holds as much as laid',
    GEL_ROOM === 0.85 && gelFeeds(0.5) && gelFeeds(0.84) && !gelFeeds(0.85) && !gelFeeds(1.2) && !gelFeeds(NaN)
    && gelSoaks(0.99) && !gelSoaks(1) && !gelSoaks(NaN), `room ${GEL_ROOM}`);
  // The thinnest place: a ring held at the stock everywhere but one place.
  const ringHeld = new Float32Array(N * N).fill(1.2), hole = { x: 0, y: 0 }, got = { x: 0, y: 0 };
  gelRingPoint((0.25 + 7 / 12) * Math.PI * 2, N, hole);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x - hole.x, y - hole.y) < 20) ringHeld[x + y * N] = 0.1;
  const thin = gelPlace(ringHeld, N, 0.25, got);
  check('gelPlace: of the ring\'s places it picks the one thin place', Math.hypot(got.x - hole.x, got.y - hole.y) < 1e-6 && thin < 0.2,
    `at ${got.x.toFixed(1)},${got.y.toFixed(1)} (hole ${hole.x.toFixed(1)},${hole.y.toFixed(1)}), holds ${thin.toFixed(2)}`);
}

// ─── the film ────────────────────────────────────────────────────────────────

/** Per-second signalstats of a film: YAVG, SATAVG, YDIF (one frame a second, so YDIF is a second's motion). */
function stats(file) {
  const out = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', file, '-vf', 'fps=1,scale=320:-2,signalstats,metadata=print:file=-', '-f', 'null', '-'], { maxBuffer: 1 << 28 }).toString();
  const rows = [];
  let cur = null;
  for (const line of out.split('\n')) {
    if (line.startsWith('frame:')) { cur = {}; rows.push(cur); continue; }
    const m = line.match(/lavfi\.signalstats\.(YAVG|SATAVG|YDIF)=([\d.]+)/);
    if (m && cur) cur[m[1]] = Number(m[2]);
  }
  return rows;
}


/** Each minute after the warm-up against the first: [ok, the table]. */
function judgeFilm(file, warm) {
  const rows = stats(file).slice(Math.round(warm) + 1);
  const mins = [];
  for (let i = 0; i + 60 <= rows.length; i += 60) {
    const w = rows.slice(i, i + 60), mean = (k) => w.reduce((a, r) => a + (r[k] ?? 0), 0) / w.length;
    mins.push({ light: mean('YAVG'), sat: mean('SATAVG'), motion: mean('YDIF') });
  }
  if (mins.length < 2) return { ok: false, mins, worst: null };
  const ref = mins[0];
  const worst = { light: Infinity, sat: Infinity, motion: Infinity };
  for (const m of mins.slice(1)) for (const k of Object.keys(worst)) worst[k] = Math.min(worst[k], m[k] / Math.max(1e-6, ref[k]));
  // And the first minute itself not dim and grey (12-tv-loops-5e): a film run down from its start keeps every share of itself.
  const floor = ref.light >= FILM_FLOOR_GREY && ref.sat >= FILM_FLOOR_SAT;
  return { ok: floor && worst.light >= 0.8 && worst.sat >= 0.6 && worst.motion >= 0.4, mins, worst, floor };
}

function readFilm(file, warm) {
  const j = judgeFilm(file, warm);
  console.log(`${path.basename(file)}, per minute after ${warm} s (grey, saturation, motion):`);
  j.mins.forEach((m, i) => console.log(`  ${String(i + 1).padStart(2)}  ${m.light.toFixed(1).padStart(6)} ${m.sat.toFixed(1).padStart(6)} ${m.motion.toFixed(2).padStart(7)}`));
  check(`${path.basename(file)}: every minute keeps its light (0.8), colour (0.6) and motion (0.4) of the first`, j.ok,
    j.worst ? `first minute grey ${j.mins[0].light.toFixed(1)} sat ${j.mins[0].sat.toFixed(1)} (floor ${FILM_FLOOR_GREY}, ${FILM_FLOOR_SAT}); least ${j.worst.light.toFixed(2)} light, ${j.worst.sat.toFixed(2)} saturation, ${j.worst.motion.toFixed(2)} motion` : 'under two minutes');
}

/** The film reader's controls: a steady made film passes, one fading to grey fails. */
function controls() {
  const work = mkdtempSync(path.join(os.tmpdir(), 'restingdish-'));
  try {
    // Moving colour bars (testsrc2), 3 minutes 40 at 4 fps; one copy faded to grey over its length.
    const steady = path.join(work, 'steady.mp4'), fading = path.join(work, 'fading.mp4');
    const src = 'testsrc2=size=160x96:rate=4:duration=220';
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', src, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '18', steady]);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', src, '-vf',
      "hue=s='max(0,1-t/120)',eq=brightness='-0.5*min(1,t/160)':eval=frame", '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '18', fading]);
    const dim = path.join(work, 'dim.mp4'), frozen = path.join(work, 'frozen.mp4');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', src, '-vf', 'hue=s=0.08,eq=brightness=-0.45', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '18', dim]);
    // Frozen from 100 s on: the last frame before it held.
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', src, '-vf', "select='lte(t,100)',tpad=stop_mode=clone:stop_duration=120,setpts=N/4/TB", '-r', '4', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '18', frozen]);
    const a = judgeFilm(steady, 30), b = judgeFilm(fading, 30), c = judgeFilm(dim, 30), d = judgeFilm(frozen, 30);
    check('the film control: one dim and grey from its start fails on the floor, though it keeps every share of itself', !c.ok && !c.floor && c.worst.light >= 0.8,
      `first minute grey ${c.mins[0]?.light.toFixed(1)} sat ${c.mins[0]?.sat.toFixed(1)}`);
    check('the film control: one frozen from 100 s fails on motion alone', !d.ok && d.floor && d.worst.motion < 0.4 && d.worst.light >= 0.8 && d.worst.sat >= 0.6,
      d.worst ? `least ${d.worst.light.toFixed(2)} light, ${d.worst.sat.toFixed(2)} sat, ${d.worst.motion.toFixed(2)} motion` : 'none');
    check('the film control: a steady made film keeps every minute', a.ok && a.mins.length === 3, a.worst ? `least ${a.worst.light.toFixed(2)} light, ${a.worst.sat.toFixed(2)} sat, ${a.worst.motion.toFixed(2)} motion` : 'none');
    check('the film control: one fading to grey fails its light and its colour', !b.ok && b.worst && b.worst.light < 0.8 && b.worst.sat < 0.6,
      b.worst ? `least ${b.worst.light.toFixed(2)} light, ${b.worst.sat.toFixed(2)} sat` : 'none');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
