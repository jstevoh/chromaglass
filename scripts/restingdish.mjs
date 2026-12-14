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
 * The film's lines (`--film`, for the Mac's renders; the controls run in CI):
 * per minute, the mean grey and saturation (ffmpeg signalstats YAVG, SATAVG)
 * and the motion between frames a second apart (YDIF), each held to the
 * film's own first minute after `--warm` seconds (default 30), not its median
 * (12-tv-loops-5e: a film dim from the start passes a median): light at
 * least 0.8 of it, saturation at least 0.6, motion at least 0.4. The controls:
 * made films, a steady one passes and one fading to grey fails both lines.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  RestingHand, restDish, restGap, tiltShape, REST_QUIET, REST_FIRST_S, REST_EVERY_S, REST_JITTER, REST_EVERY_MIN_S,
  REST_EVERY_MAX_S, FEED_DROPS, FEED_DROP_GAP_S, HEAT_HOLD_S, TILT_TIP, TILT_IN_S, TILT_OUT_S,
} from '../src/lib/restingDish.ts';

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  if (!ok) failed++;
};
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);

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
      least >= minGap - 2 * DT && most <= maxGap + 16 + 2 * DT, `${least.toFixed(1)} to ${most.toFixed(1)} s`);
    if (rate === 0.25) check('the first move six seconds into the rest', Math.abs(at[0] - REST_FIRST_S) <= 2 * DT, `${at[0].toFixed(2)} s`);
  }
  check('restGap: Evolve Speed 0 is the calmest gap, not none', Math.abs(restGap(0, 0.5) - REST_EVERY_MAX_S) < 1e-9 && Math.abs(restGap(0.25, 0.5) - REST_EVERY_S) < 1e-9,
    `${restGap(0, 0.5)} s at 0, ${restGap(0.25, 0.5)} s at 0.25`);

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
  check('a dish that takes no move: the hand does nothing', picks({ feed: false, reagent: false, heat: false, tilt: false }, 14) && total(picks({ feed: false, reagent: false, heat: false, tilt: false }, 14)) === 0);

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
    check('a tip eases in and out, no faster a step than its raised cosine', fastest <= bound, `fastest ${fastest.toExponential(2)} a step, bound ${bound.toExponential(2)}`);
    check(`a tip reaches ${TILT_TIP} and comes back to exactly level`, Math.abs(Math.max(...tip) - TILT_TIP) < 1e-9 && tip[end] === 0, `peak ${Math.max(...tip).toFixed(3)}, after ${tip[end]}`);
    // A sound heard at the top of a tip: set down the same way, not dropped.
    const h2 = new RestingHand();
    const d2 = dice(23);
    const quietThenLoud = (t) => (t < REST_FIRST_S + TILT_IN_S + 3 ? 0 : 0.3);
    const s2 = run(h2, 40, quietThenLoud, 0.25, { feed: false, reagent: false, heat: false, tilt: true }, d2);
    const tip2 = s2.map((s) => Math.hypot(s.tiltX, s.tiltY));
    const fast2 = Math.max(...tip2.slice(1).map((v, i) => Math.abs(v - tip2[i])));
    check('a sound heard mid-tip sets the dish down eased, then level', fast2 <= bound && tip2[tip2.length - 1] === 0 && tiltShape(0) === 0, `fastest ${fast2.toExponential(2)} a step, last ${tip2[tip2.length - 1]}`);
  }

  // Never the frame, the dials or the sound.
  const src = readFileSync('src/engine/frame/stepRest.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const writes = ['onSettingsChange', 'settingsRef', 'setSettings', 'currentAudioData', '.energy', 'treble', 'centroid', 'rockX', 'frameSway'].filter((w) => src.includes(w));
  check('stepRest writes no setting, reads no sound of the frame, moves no frame', writes.length === 0, writes.length ? writes.join(', ') : 'none of them in its code');
  const tools = ['dropBottle', 'thinPatch', 'discHeat', 'pourLiquid', 'addOilDensity', 'stepKeepFull'].filter((t) => src.includes(t));
  check('every move through a physical tool (drop, blot, heat, reagent, wax, Keep Full)', tools.length === 6, tools.join(', '));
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
  return { ok: worst.light >= 0.8 && worst.sat >= 0.6 && worst.motion >= 0.4, mins, worst };
}

function readFilm(file, warm) {
  const j = judgeFilm(file, warm);
  console.log(`${path.basename(file)}, per minute after ${warm} s (grey, saturation, motion):`);
  j.mins.forEach((m, i) => console.log(`  ${String(i + 1).padStart(2)}  ${m.light.toFixed(1).padStart(6)} ${m.sat.toFixed(1).padStart(6)} ${m.motion.toFixed(2).padStart(7)}`));
  check(`${path.basename(file)}: every minute keeps its light (0.8), colour (0.6) and motion (0.4) of the first`, j.ok,
    j.worst ? `least ${j.worst.light.toFixed(2)} light, ${j.worst.sat.toFixed(2)} saturation, ${j.worst.motion.toFixed(2)} motion` : 'under two minutes');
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
    const a = judgeFilm(steady, 30), b = judgeFilm(fading, 30);
    check('the film control: a steady made film keeps every minute', a.ok && a.mins.length === 3, a.worst ? `least ${a.worst.light.toFixed(2)} light, ${a.worst.sat.toFixed(2)} sat, ${a.worst.motion.toFixed(2)} motion` : 'none');
    check('the film control: one fading to grey fails its light and its colour', !b.ok && b.worst && b.worst.light < 0.8 && b.worst.sat < 0.6,
      b.worst ? `least ${b.worst.light.toFixed(2)} light, ${b.worst.sat.toFixed(2)} sat` : 'none');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
