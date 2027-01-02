#!/usr/bin/env node
/**
 * Sound learn: does a control bound to the music do what it was bound to, on
 * time, once, and only while there is music?
 *
 *   npm run learn
 *
 * PLAN §5. A control can be bound to the music the way it is bound to a
 * fader: a *mapping* (a setting follows a source's level, by a depth) or a
 * *trigger* (an action, a preset or a dye, fired on a source's onsets, on the
 * beat clock's predicted beat where there is one). The bindings live in the
 * MIDI map, the mappings are folded by the patch bay, the triggers by
 * `src/lib/soundLearn.ts`. This drives all three with a synthesised song run
 * through the real analyser (`analysePcm`) and the real beat clock, frame by
 * frame at 60 fps, exactly as the render loop does, and asserts the feature:
 *
 *   - a kick trigger fires once per kick, and never on a hat;
 *   - with the clock locked it fires on the predicted beat, ahead of the
 *     heard onset (the lead is printed), and the heard onset is absorbed;
 *   - a backbeat snare is predicted too, and a bar trigger steps every four
 *     beats;
 *   - a mapping at depth d moves its setting by d of its travel at full
 *     source, reads only the source it names, and two on one setting add and
 *     clamp;
 *   - a map with sound bindings saved and loaded is the same map, through the
 *     same file and the same storage key as the controller's bindings;
 *   - with the music stopped nothing fires and nothing moves;
 *   - no toggle can be put on a beat, a mapping can only aim at what the
 *     patch bay can move, and a fired dye recolours without taking the
 *     performer's tool.
 *
 * The drums are the same recipe as `npm run bands` (a 60→50 Hz kick, a snare
 * of 200 Hz body and high-passed noise, three-pole high-passed hats), at 120
 * bpm, humanised ±8 ms from a seeded generator, so every run hears the same
 * song and the truth is known to the sample.
 */
import { analysePcm } from '../src/lib/audioFeatures.ts';
import { BeatClock } from '../src/lib/beatClock.ts';
import { SoundLearn, runTrigger } from '../src/lib/soundLearn.ts';
import { SongShape } from '../src/lib/songShape.ts';
import { BarGrid, OFF_THE_BEAT, STRONG_BEAT, WEAK_BEAT } from '../src/lib/barGrid.ts';
import { followBar } from '../src/lib/beatFollow.ts';
import { playStyle } from './rhythmstyles.mjs';
import { HitSource } from '../src/lib/hitSource.ts';
import { MelodyWalk, melodyLine } from '../src/lib/melodyWalk.ts';
import { Modulators } from '../src/lib/modulators.ts';
import { Phrasing } from '../src/lib/phrasing.ts';
import { PACE_NEUTRAL } from '../src/lib/scenePacing.ts';
import { beginFixedClock, tickFixedClock, endFixedClock } from '../src/lib/showClock.ts';
import {
  parseMidiMap, serializeMidiMap, saveMidiMap, loadMidiMap, withLoadedMap, MIDI_MAP_KEY, LEARNABLE_SETTINGS,
  ACTION_LABELS, triggerable, soundMappable,
} from '../src/lib/midi.ts';
import { PatchBay, SETTING_TRAVEL } from '../src/lib/sceneMap.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { appSource } from './appSource.mjs';

const SR = 44100;
const FPS = 60;
const BPM = 120;
const BEAT = 60 / BPM;
const SECONDS = 16;
/** The Beat Lead the show ships with (`DEFAULT_SETTINGS.beatLead`), so the lead measured is the one a show gets. */
const LEAD_MS = DEFAULT_SETTINGS.beatLead;

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── Synthesis (the recipe in scripts/bands.mjs) ───────────────────────────

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function highPass(x, fc) {
  const rc = 1 / (2 * Math.PI * fc), a = rc / (rc + 1 / SR);
  const y = new Float32Array(x.length);
  let px = 0, py = 0;
  for (let i = 0; i < x.length; i++) { py = a * (py + x[i] - px); px = x[i]; y[i] = py; }
  return y;
}
function lowPass(x, fc) {
  const rc = 1 / (2 * Math.PI * fc), a = (1 / SR) / (rc + 1 / SR);
  const y = new Float32Array(x.length);
  let py = 0;
  for (let i = 0; i < x.length; i++) { py += a * (x[i] - py); y[i] = py; }
  return y;
}
const noise = (n, rand) => Float32Array.from({ length: n }, () => rand() * 2 - 1);
const tail = (i, len, sec) => Math.min(1, (len - i) / (sec * SR));
function kick(out, t0, vel) {
  const s0 = Math.round(t0 * SR), len = Math.round(0.4 * SR);
  let phase = 0;
  for (let i = 0; i < len && s0 + i < out.length; i++) {
    const t = i / SR;
    phase += 2 * Math.PI * (50 + 10 * Math.exp(-t / 0.04)) / SR;
    out[s0 + i] += 0.8 * vel * Math.min(1, t / 0.001) * Math.exp(-t / 0.12) * tail(i, len, 0.1) * Math.sin(phase);
  }
}
function snare(out, t0, vel, rand) {
  const s0 = Math.round(t0 * SR), len = Math.round(0.25 * SR);
  const n = lowPass(highPass(highPass(noise(len, rand), 1000), 1000), 8000);
  for (let i = 0; i < len && s0 + i < out.length; i++) {
    const t = i / SR;
    const body = 0.35 * Math.exp(-t / 0.06) * Math.sin(2 * Math.PI * 200 * t);
    out[s0 + i] += vel * Math.min(1, t / 0.001) * tail(i, len, 0.05) * (body + 0.5 * Math.exp(-t / 0.07) * n[i]);
  }
}
function hat(out, t0, vel, rand) {
  const s0 = Math.round(t0 * SR), len = Math.round(0.08 * SR);
  const n = highPass(highPass(highPass(noise(len, rand), 7000), 7000), 7000);
  for (let i = 0; i < len && s0 + i < out.length; i++) {
    const t = i / SR;
    out[s0 + i] += 0.6 * vel * Math.min(1, t / 0.0005) * Math.exp(-t / 0.015) * tail(i, len, 0.02) * n[i];
  }
}
/** -96 dBFS RMS: a 16-bit recording's own floor. */
const DITHER = 1.6e-5;
/** -66 dBFS RMS: a quiet room through a microphone. */
const ROOM = 5e-4;

/**
 * A song and its truth. Kicks on every beat, a snare on the backbeat, hats
 * on every eighth (the ones on the beat under the kick and snare). At
 * `stopAt` seconds the music stops mid-note, tails and all: `after` says what
 * is left, digital silence (a player stopped) or a room's hiss (a band that
 * stopped playing). `truth.end` is the last hit, after which no trigger has
 * anything to fire for.
 */
/**
 * A sustained chord (three detuned sawtooth-ish voices, a second's fade-in):
 * the thing that keeps sounding in a breakdown when the drums drop out, so
 * the music is plainly still playing while no drum is.
 */
function pad(out) {
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let s = 0;
    for (const f of [110, 138.6, 164.8]) for (const d of [0.998, 1.002]) for (let h = 1; h <= 4; h++) s += Math.sin(2 * Math.PI * f * d * h * t) / h;
    out[i] += 0.03 * Math.min(1, t) * s;
  }
}

function song({ kicks = true, snares = true, hats = true, stopAt = Infinity, after = 'zeros', withPad = false, drumsStopAt = Infinity, seed = 3, seconds = SECONDS } = {}) {
  const rand = rng(seed);
  const out = new Float32Array(seconds * SR);
  const truth = { kick: [], snare: [], hats: [], offHats: [] };
  for (let b = 1; b * BEAT < seconds - 0.5; b++) {
    for (let e = 0; e < 2; e++) {
      const t = b * BEAT + e * BEAT / 2 + (rand() - 0.5) * 0.016;
      if (t >= stopAt || t >= drumsStopAt) continue;
      if (hats) { hat(out, t, 0.6 + 0.4 * rand(), rand); truth.hats.push(t); if (e === 1) truth.offHats.push(t); }
      if (e === 0 && kicks) { kick(out, t, 0.7 + 0.3 * rand()); truth.kick.push(t); }
      if (e === 0 && snares && b % 2 === 1) { snare(out, t, 0.7 + 0.3 * rand(), rand); truth.snare.push(t); }
    }
  }
  if (withPad) pad(out);
  const stopS = Math.min(out.length, Math.round(stopAt * SR));
  for (let i = 0; i < out.length; i++) {
    const floor = i < stopS ? DITHER : after === 'hiss' ? ROOM : 0;
    out[i] = i < stopS ? out[i] + floor * (rand() * 2 - 1) * Math.sqrt(3) : floor * (rand() * 2 - 1) * Math.sqrt(3);
  }
  truth.end = Math.max(...truth.hats, ...truth.kick, ...truth.snare);
  return { readings: analysePcm(out, SR, FPS), truth };
}

/**
 * The render loop, reduced to what sound learn sees: the analyser's reading,
 * the beat clock stepped on it, and the engine. `clock` false leaves the
 * engine with no beat at all, so every trigger is a heard one.
 *
 * The clock is fed the analyser's kick onset on the frame it is heard, as
 * the live loop feeds it, at the show's own Beat Prediction (0.7) unless a
 * case says otherwise. It used to be fed the kick's level at a trust of 1,
 * where the show fed it the smoothed bass at 0.7, so the lead this printed
 * was a path the show never took (PLAN 14d).
 */
function play(readings, bindings, { clock = true, trust = DEFAULT_SETTINGS.beatPrediction, lead = LEAD_MS, stopped = () => false } = {}) {
  const engine = new SoundLearn();
  const beat = new BeatClock();
  const fires = [];
  let lockedAt = null;
  readings.forEach((r, f) => {
    const now = (f * 1000) / FPS;
    const reading = stopped(now) ? null : r;
    let view = null;
    if (clock) {
      // `hit`, where the live loop watches the onset's time move: every
      // frame here has its own reading, so none goes by unread and the two
      // are the same kicks (`npm run kicks` holds the live rule).
      beat.update(now, reading?.onsets.kick.hit ? now : null, trust, lead);
      view = { period: beat.period, nextBeat: beat.nextBeat, locked: beat.isLocked(now, trust), leadMs: lead };
      if (view.locked && lockedAt === null) lockedAt = now;
    }
    for (const x of engine.step(now, reading, view, bindings)) fires.push({ ...x, frame: f });
  });
  return { fires, lockedAt, period: beat.period };
}

const ms = (s) => s * 1000;
const T = (source, target, extra = {}) => ({ id: `${source}->${JSON.stringify(target)}`, source, target, ...extra });
const PRESET_NEXT = { kind: 'action', action: 'preset-next' };
const SEED = { kind: 'action', action: 'seed' };

/**
 * Match fires to hits: each hit claims the first unclaimed fire in
 * [hit − early, hit + late]. Returns how many hits were claimed, the fires
 * nothing claimed, and for each claimed hit how far ahead of it the fire was.
 */
function claim(fires, hits, early, late) {
  const used = new Set();
  const leads = [];
  let found = 0;
  const twice = [];
  for (const h of hits) {
    const t = ms(h);
    const mine = fires.filter((x, i) => !used.has(i) && x.at >= t - early && x.at <= t + late);
    if (mine.length > 1) twice.push(h);
    const i = fires.findIndex((x, j) => !used.has(j) && x.at >= t - early && x.at <= t + late);
    if (i < 0) continue;
    used.add(i);
    found++;
    leads.push({ ahead: t - fires[i].at, predicted: fires[i].predicted });
  }
  return { found, strays: fires.filter((_, i) => !used.has(i)), leads, twice };
}
/**
 * The fires while there was a song to fire for: up to the last hit, and the
 * 40 ms a heard onset of it can take to arrive. What a trigger does after the
 * band stops is its own question, asked under "Stopped" below; asked here, the
 * one beat the clock coasts past the end of the song would read as a fire on
 * nothing in every check that plays the song to its end.
 */
const during = (fires, truth) => fires.filter(x => x.at <= ms(truth.end) + 40);
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const fmt = (v) => (Number.isFinite(v) ? v.toFixed(1) : 'n/a');

// ── Triggers ──────────────────────────────────────────────────────────────

const band = song();
const kickOnly = [T('kick', PRESET_NEXT)];

{
  // No clock: every fire is a heard onset, which lands 0–33 ms after the
  // kick at 60 fps (the analyser's first frame that can hear it, or the next).
  const { fires } = play(band.readings, kickOnly, { clock: false });
  const c = claim(fires, band.truth.kick, 0, 40);
  // No clock, so nothing coasts: this one is judged on the whole run,
  // including the second of silence after the last hit.
  check('with no beat clock, a kick trigger fires once per kick', c.found === band.truth.kick.length && c.strays.length === 0 && c.twice.length === 0,
    `${c.found}/${band.truth.kick.length} kicks, ${c.strays.length} fires on nothing, ${c.twice.length} twice; latency ${fmt(-mean(c.leads.map(l => l.ahead)))} ms`);
  const onHat = fires.filter(x => band.truth.offHats.some(h => Math.abs(x.at - ms(h)) < 60));
  check('and never on a hat', onHat.length === 0, `${onHat.length} fires within 60 ms of the ${band.truth.offHats.length} off-beat hats`);
}
{
  const hatsOnly = song({ kicks: false, snares: false });
  const a = play(hatsOnly.readings, kickOnly, { clock: false }).fires.length;
  const b = play(hatsOnly.readings, kickOnly).fires.length;
  check('a kick trigger over hats alone fires nothing', a === 0 && b === 0, `${a} with no clock, ${b} with one, over ${hatsOnly.truth.hats.length} hats`);
}

let kickLead = NaN;
{
  const played = play(band.readings, kickOnly);
  const { lockedAt, period } = played;
  const fires = during(played.fires, band.truth);
  check('the beat clock locks to the song', lockedAt !== null && Math.abs(period - ms(BEAT)) < 15,
    lockedAt === null ? 'never locked' : `locked at ${(lockedAt / 1000).toFixed(2)} s on ${period.toFixed(1)} ms (a beat is ${ms(BEAT)})`);
  // Every kick, before and after the lock, claimed once: a predicted fire may
  // come up to the lead and a frame early, a heard one up to 40 ms late.
  const c = claim(fires, band.truth.kick, LEAD_MS + 40, 40);
  check('with the clock, still once per kick and never on anything else', c.found === band.truth.kick.length && c.strays.length === 0 && c.twice.length === 0,
    `${c.found}/${band.truth.kick.length} kicks, ${c.strays.length} strays, ${c.twice.length} twice`);
  // After the lock: fired on the prediction, ahead of the heard onset.
  const after = band.truth.kick.filter(t => lockedAt !== null && ms(t) > lockedAt + ms(BEAT));
  const locked = claim(fires, after, LEAD_MS + 40, 40);
  const predicted = locked.leads.filter(l => l.predicted);
  // What the show would otherwise have done: fire on the heard onset. The
  // lead against that is the whole point, so it is measured against the
  // analyser's own onset for the same kick, not only against the audio.
  const heard = claim(play(band.readings, kickOnly, { clock: false }).fires, after, 0, 40);
  const heardLate = heard.leads.map(l => -l.ahead);
  const aheadOfAudio = predicted.map(l => l.ahead);
  kickLead = mean(aheadOfAudio) + mean(heardLate);
  check('locked, it fires on the predicted beat, ahead of the heard onset',
    after.length > 10 && predicted.length / after.length >= 0.9 && predicted.every(l => l.ahead > 0),
    `${predicted.length}/${after.length} kicks fired from the clock; ahead of the kick in the audio by ${fmt(mean(aheadOfAudio))} ms `
    + `(min ${fmt(Math.min(...aheadOfAudio))}), ahead of the heard onset by ${fmt(kickLead)} ms; Beat Lead ${LEAD_MS} ms`);
}
{
  const snareOnly = [T('snare', SEED)];
  const played = play(band.readings, snareOnly);
  const { lockedAt } = played;
  const fires = during(played.fires, band.truth);
  const c = claim(fires, band.truth.snare, LEAD_MS + 40, 40);
  const after = band.truth.snare.filter(t => lockedAt !== null && ms(t) > lockedAt + 4 * ms(BEAT));
  const lp = claim(fires, after, LEAD_MS + 40, 40).leads.filter(l => l.predicted);
  check('a backbeat snare fires once per snare, predicted once the clock has it',
    c.found === band.truth.snare.length && c.strays.length === 0 && c.twice.length === 0 && lp.length / Math.max(1, after.length) >= 0.9,
    `${c.found}/${band.truth.snare.length} snares, ${c.strays.length} strays; ${lp.length}/${after.length} predicted, ahead by ${fmt(mean(lp.map(l => l.ahead)))} ms`);
}
{
  const bars = [T('bar', PRESET_NEXT)];
  const beats = [T('beat', SEED)];
  const played = play(band.readings, [...bars, ...beats]);
  const { lockedAt } = played;
  const fires = during(played.fires, band.truth);
  const barFires = fires.filter(x => x.binding.source === 'bar');
  const beatFires = fires.filter(x => x.binding.source === 'beat');
  const gaps = barFires.slice(1).map((x, i) => x.at - barFires[i].at);
  const expectBars = beatFires.length / 4;
  check('a bar trigger steps once every four beats, on the beat',
    barFires.length >= 5 && Math.abs(barFires.length - expectBars) <= 1 && gaps.every(g => Math.abs(g - 4 * ms(BEAT)) < 40)
      && barFires.every(x => x.predicted && beatFires.some(b => b.at === x.at)),
    `${barFires.length} bars over ${beatFires.length} beats from ${lockedAt === null ? '—' : (lockedAt / 1000).toFixed(2)} s; gaps ${fmt(Math.min(...gaps))}–${fmt(Math.max(...gaps))} ms`);
}

// ── On a render's clock ───────────────────────────────────────────────────

/*
  The same song through the frame's own clocks (`makeTick`,
  src/engine/frame/tick.ts) on a render's fixed clock, as a film of a song
  is made (PLAN 50c-7d-4c). A render's readings keep song time, seconds
  from the song's start, while the show clock a render runs on starts at
  `RENDER_ORIGIN_MS`, about seventeen minutes. The clocks handed sound
  learn the show clock's time and the reading's onsets on song time, so
  every heard onset looked seventeen minutes old, older than the step's
  250 ms, and was thrown away: a film of a song fired only the beat and
  bar triggers, from the clock, and never a drum's.
  Measured with this line on the clocks before the fix: 0 of 30 kicks and
  0 of 15 snares, nothing fired at all, because a drum's prediction is
  learned from its heard hits and none was ever heard. The clocks now hand the
  step the reading's own clock in a render, so a fire's time is song time
  and can be claimed against the song's known hits exactly as the bare
  engine's are above.

  The rig a kick and a snare trigger. The beat clock, song shape, bar
  grid, hit source, melody walk, LFOs and phrasing are the real ones; the
  other refs are plain stand-ins (the line in `npm run eargc` builds the
  clocks the same way). Asked: every kick and every snare claimed once,
  nothing stray while the song plays, fires heard on the onset (before the
  clock locks, nothing else can fire them) and predicted ahead of it once
  locked, and the same count of kicks as the bare engine on the same song.
*/
// The clocks' module reaches the GPU code's constants as it loads, so the
// browser's flag tables are given first and the module is loaded after them.
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
const { makeTick } = await import('../src/engine/frame/tick.ts');
function throughTheClocks(readings, bindings) {
  const box = (v) => ({ current: v });
  const fires = [];
  const settings = { ...DEFAULT_SETTINGS };
  const refs = {
    c01: (v) => Math.max(0, Math.min(1, v)), fluidsRef: box([]), isAutomatedRef: box(false), isActiveRef: box(true),
    evolveLoudRef: box(0), kickRef: box({ kick: false, predicted: false }), beatClockRef: box(new BeatClock()),
    songShapeRef: box(new SongShape()), melodyQueueRef: box([]), melodyLineRef: box(melodyLine(null)), songClockRef: box(0),
    barGridRef: box(new BarGrid()), phraseRef: box({ drive: 1, gust: 0, drift: 0.5 }), paceNowRef: box({ ...PACE_NEUTRAL }),
    simMsRef: box(2), modRef: box(new Modulators(rng(3))), soundLearnRef: box(new SoundLearn()), hitSourceRef: box(new HitSource()),
    soundBindingsRef: box(bindings), tempoMulRef: box(1), tempoRef: undefined, drawGate: { lastDraw: 0 }, governorRef: box(null),
    stepClockRef: box(null), lastStampRef: box(0), lastTimeRef: box(0), stepsPerSecRef: box(FPS), catchUpRef: box(0),
    stepFramesRef: box([0, 0, 0, 0]), lateStepFramesRef: box(0), frameBubblesRef: box(0), paceTargetRef: box({ ...PACE_NEUTRAL }),
    simulationTimeRef: box(0), wanderClockRef: box(0), loudnessRef: box(0), kickCountRef: box(0),
    heardKicksRef: box({ n: 0, lastAt: null }), melodyWalkRef: box(new MelodyWalk()), songEventsRef: box([]), songSeqRef: box(0),
    emit: () => {}, phrasingRef: box(new Phrasing(rng(5))),
  };
  // The step hands back its own list, refilled every frame: copy what fired as it fires.
  const step = refs.soundLearnRef.current.step;
  refs.soundLearnRef.current.step = function (...args) {
    const list = step.apply(this, args);
    for (let i = 0; i < list.length; i++) fires.push({ ...list[i] });
    return list;
  };
  const tickFrame = makeTick(refs);
  const rendering = { fps: FPS, stepRate: FPS, frame: 0 };
  beginFixedClock(FPS);
  try {
    readings.forEach((r, f) => {
      tickFixedClock();
      rendering.frame = f;
      tickFrame(rendering, 1 / FPS, { bass: 0.5, mid: 0.4, energy: 0.5, treble: 0.3, volume: 50, timbre: 0, complexity: 0, features: r }, settings);
    });
  } finally { endFixedClock(); }
  return fires;
}

{
  const rig = [T('kick', PRESET_NEXT), T('snare', SEED)];
  const fires = throughTheClocks(band.readings, rig);
  const of = (source) => during(fires.filter(x => x.binding.source === source), band.truth);
  const k = claim(of('kick'), band.truth.kick, 120, 40);
  const sn = claim(of('snare'), band.truth.snare, 120, 40);
  const heard = fires.filter(x => !x.predicted).length, ahead = fires.length - heard;
  const bare = claim(play(band.readings, kickOnly).fires, band.truth.kick, 120, 40).found;
  check("on a render's fixed clock, through the frame's clocks, every kick and snare fires once on song time",
    k.found === band.truth.kick.length && sn.found === band.truth.snare.length && k.strays.length === 0 && sn.strays.length === 0
      && k.twice.length === 0 && sn.twice.length === 0,
    `${k.found} of ${band.truth.kick.length} kicks, ${sn.found} of ${band.truth.snare.length} snares, ${k.strays.length + sn.strays.length} stray, ${k.twice.length + sn.twice.length} twice (first fire at ${fires.length ? (fires[0].at / 1000).toFixed(2) : 'n/a'} s)`);
  check('and heard on the onset as well as predicted ahead of it, as many kicks as the bare engine claims',
    heard > 0 && ahead > 0 && k.found === bare,
    `${heard} heard, ${ahead} predicted; ${k.found} kicks through the clocks, ${bare} through the engine alone`);
}

// ── Each bar follows the bar grid (PLAN 57-35) ────────────────────────────

const BAR_ONLY = [T('bar', PRESET_NEXT)];
const LIVE_ORIGIN_MS = 3_600_000;
const BAR_MAX_MISSED = 2;

function playWithBar(readings, bindings, { placeOffset = 0, forceNullPlace = false, useFollow = true, trust = DEFAULT_SETTINGS.beatPrediction, lead = LEAD_MS } = {}) {
  const engine = new SoundLearn();
  const beat = new BeatClock();
  const grid = new BarGrid();
  const fires = [];
  let lastKickAt = null;
  let firstPlaceMs = null;
  let seenBeats = 0;
  readings.forEach((r, f) => {
    const now = (f * 1000) / FPS;
    const kickAt = r.beat?.at ?? r.onsets.kick.at ?? null;
    let heardAt = null;
    if (kickAt !== null && kickAt !== lastKickAt) {
      lastKickAt = kickAt;
      heardAt = Math.min(now, kickAt * 1000);
    }
    beat.update(now, useFollow ? heardAt : (r?.onsets.kick.hit ? now : null), trust, lead, kickAt === r.onsets.kick.at);
    grid.update(r, r.time);
    if (useFollow) followBar(beat, grid, r, undefined, trust, now, 0);
    const bar = grid.now;
    const place = forceNullPlace || bar.place === null ? null : (bar.place + placeOffset) % bar.beats;
    if (bar.place !== null && !forceNullPlace && firstPlaceMs === null) firstPlaceMs = now;
    if (bar.place !== null) seenBeats = bar.beats;
    const view = {
      period: beat.period,
      nextBeat: beat.nextBeat,
      locked: beat.isLocked(now, trust),
      leadMs: lead,
      barBeatAt: bar.beatAt !== null ? now + (bar.beatAt - r.time) * 1000 : null,
      barPeriod: bar.period * 1000,
      barPlace: place,
      barBeats: bar.beats,
    };
    for (const x of engine.step(now, r, view, bindings)) fires.push({ ...x, frame: f });
  });
  return { fires, firstPlaceMs, seenBeats };
}

function throughTheClocksBar(readings, bindings, { live = false, originMs = LIVE_ORIGIN_MS, tempoRef = undefined } = {}) {
  const box = (v) => ({ current: v });
  const fires = [];
  let firstPlaceMs = null;
  let seenBeats = 0;
  const settings = { ...DEFAULT_SETTINGS };
  const refs = {
    c01: (v) => Math.max(0, Math.min(1, v)), fluidsRef: box([]), isAutomatedRef: box(false), isActiveRef: box(true),
    evolveLoudRef: box(0), kickRef: box({ kick: false, predicted: false }), beatClockRef: box(new BeatClock()),
    songShapeRef: box(new SongShape()), melodyQueueRef: box([]), melodyLineRef: box(melodyLine(null)), songClockRef: box(0),
    barGridRef: box(new BarGrid()), phraseRef: box({ drive: 1, gust: 0, drift: 0.5 }), paceNowRef: box({ ...PACE_NEUTRAL }),
    simMsRef: box(2), modRef: box(new Modulators(rng(3))), soundLearnRef: box(new SoundLearn()), hitSourceRef: box(new HitSource()),
    soundBindingsRef: box(bindings), tempoMulRef: box(1), tempoRef, drawGate: { lastDraw: 0 }, governorRef: box(null),
    stepClockRef: box(null), lastStampRef: box(0), lastTimeRef: box(0), stepsPerSecRef: box(FPS), catchUpRef: box(0),
    stepFramesRef: box([0, 0, 0, 0]), lateStepFramesRef: box(0), frameBubblesRef: box(0), paceTargetRef: box({ ...PACE_NEUTRAL }),
    simulationTimeRef: box(0), wanderClockRef: box(0), loudnessRef: box(0), kickCountRef: box(0),
    heardKicksRef: box({ n: 0, lastAt: null }), melodyWalkRef: box(new MelodyWalk()), songEventsRef: box([]), songSeqRef: box(0),
    emit: () => {}, phrasingRef: box(new Phrasing(rng(5))),
  };
  const step = refs.soundLearnRef.current.step;
  refs.soundLearnRef.current.step = function (...args) {
    const list = step.apply(this, args);
    for (let i = 0; i < list.length; i++) fires.push({ ...list[i] });
    return list;
  };
  const tickFrame = makeTick(refs);
  const rendering = live ? null : { fps: FPS, stepRate: FPS, frame: 0 };
  const shiftS = live ? originMs / 1000 : 0;
  const shiftOnset = (o) => (o && o.at !== null ? { ...o, at: o.at + shiftS } : o);
  const realNow = performance.now;
  let fakeNow = originMs;
  if (live) performance.now = () => fakeNow;
  else beginFixedClock(FPS);
  try {
    readings.forEach((raw, f) => {
      const r = live ? {
        ...raw,
        time: raw.time + shiftS,
        onsets: Object.fromEntries(Object.entries(raw.onsets).map(([k, o]) => [k, shiftOnset(o)])),
        ...(raw.beat ? { beat: shiftOnset(raw.beat) } : {}),
      } : raw;
      if (live) fakeNow = originMs + (f * 1000) / FPS;
      else { tickFixedClock(); rendering.frame = f; }
      tickFrame(rendering, 1 / FPS, { bass: 0.5, mid: 0.4, energy: 0.5, treble: 0.3, volume: 50, timbre: 0, complexity: 0, features: r }, settings);
      const bar = refs.barGridRef.current.now;
      if (bar.place !== null && firstPlaceMs === null) firstPlaceMs = live ? fakeNow - originMs : r.time * 1000;
      if (bar.place !== null) seenBeats = bar.beats;
    });
  } finally {
    if (live) performance.now = realNow;
    else endFixedClock();
  }
  const shifted = live ? fires.map(x => ({ ...x, at: x.at - originMs })) : fires;
  return { fires: shifted, firstPlaceMs, seenBeats };
}

function judgeBarOnOne(fires, truth, firstPlaceMs, maxMissed = BAR_MAX_MISSED) {
  const ones = truth.beats.filter((_, i) => truth.beatInBar[i] === 0);
  const lastBeatMs = ms(truth.beats[truth.beats.length - 1]);
  const onesAfter = firstPlaceMs === null ? [] : ones.filter(t => ms(t) > firstPlaceMs);
  // Stop at the song's last beat (+40 ms), like `during()` above, so the next
  // bar coasting past the end of the 40-bar truth does not read as a stray.
  const firesAfter = firstPlaceMs === null ? [] : fires.filter(x => x.at >= firstPlaceMs && x.at <= lastBeatMs + 40);
  const c = claim(firesAfter, onesAfter, LEAD_MS + 40, 40);
  const missed = onesAfter.length - c.found;
  const gaps = firesAfter.slice(1).map((x, i) => x.at - firesAfter[i].at);
  const allPredicted = firesAfter.every(x => x.predicted);
  const ok = firstPlaceMs !== null && onesAfter.length >= 10 && c.strays.length === 0 && c.twice.length === 0
    && missed <= maxMissed && allPredicted;
  return {
    ok, ones: onesAfter.length, found: c.found, missed, elsewhere: c.strays.length, twice: c.twice.length,
    minGap: gaps.length ? Math.min(...gaps) : NaN, maxGap: gaps.length ? Math.max(...gaps) : NaN,
  };
}

function syntheticReading(tSec, level = 0.8) {
  return { ...band.readings[0], time: tSec, level, onsets: Object.fromEntries(Object.keys(band.readings[0].onsets).map(k => [k, { hit: false, at: null, strength: 0 }])) };
}

function runSyntheticBar({ totalMs, periodMs, firstBeatMs = periodMs, barPeriodMs = periodMs, barBeats = 4, barPlaceAt = () => 0, barBeatAtOf = (beat) => beat }) {
  const engine = new SoundLearn();
  const fires = [];
  for (let now = 0; now <= totalMs; now += 1000 / FPS) {
    const k = Math.max(0, Math.ceil((now - firstBeatMs - 1e-6) / periodMs));
    const nextBeat = firstBeatMs + k * periodMs;
    const place = barPlaceAt(nextBeat, k);
    const view = {
      period: periodMs,
      nextBeat,
      locked: true,
      leadMs: LEAD_MS,
      barBeatAt: barBeatAtOf(nextBeat, k),
      barPeriod: barPeriodMs,
      barPlace: place,
      barBeats,
    };
    for (const x of engine.step(now, syntheticReading(now / 1000), view, BAR_ONLY)) fires.push({ ...x, beat: nextBeat, k });
  }
  return fires;
}

const MAIN_NULL_BAR_MS = [3950, 5950, 7950, 9950, 11950, 13950];
const waltz = playStyle('waltz', { bars: 40, seed: 1 });
const waltzReadings = analysePcm(waltz.pcm, SR, FPS);
const rock = playStyle('rock', { bars: 40, seed: 1 });
const rockReadings = analysePcm(rock.pcm, SR, FPS);

{
  const w = playWithBar(waltzReadings, BAR_ONLY);
  const j = judgeBarOnOne(w.fires, waltz.truth, w.firstPlaceMs);
  check('a waltz fires Each bar on the one in three, nowhere else',
    j.ok && w.seenBeats === 3,
    `beats=${w.seenBeats}, known at ${fmt(w.firstPlaceMs === null ? NaN : w.firstPlaceMs / 1000)} s; ${j.found}/${j.ones} ones, ${j.missed} missed (max ${BAR_MAX_MISSED}), ${j.elsewhere} elsewhere, ${j.twice} twice; gaps ${fmt(j.minGap)}–${fmt(j.maxGap)} ms`);
}
{
  const r = playWithBar(rockReadings, BAR_ONLY);
  const j = judgeBarOnOne(r.fires, rock.truth, r.firstPlaceMs);
  check('rock in four fires Each bar on the one, nowhere else',
    j.ok && r.seenBeats === 4,
    `beats=${r.seenBeats}, known at ${fmt(r.firstPlaceMs === null ? NaN : r.firstPlaceMs / 1000)} s; ${j.found}/${j.ones} ones, ${j.missed} missed (max ${BAR_MAX_MISSED}), ${j.elsewhere} elsewhere, ${j.twice} twice; gaps ${fmt(j.minGap)}–${fmt(j.maxGap)} ms`);
}
{
  const plain = play(band.readings, BAR_ONLY).fires.map(x => x.at);
  const nulled = playWithBar(band.readings, BAR_ONLY, { forceNullPlace: true, useFollow: false }).fires.map(x => x.at);
  const sameAsMain = plain.length === MAIN_NULL_BAR_MS.length && plain.every((t, i) => t === MAIN_NULL_BAR_MS[i])
    && nulled.length === MAIN_NULL_BAR_MS.length && nulled.every((t, i) => t === MAIN_NULL_BAR_MS[i]);
  check('with place null all through, Each bar matches main to the millisecond',
    sameAsMain,
    `main [${MAIN_NULL_BAR_MS.join(', ')}]; plain [${plain.join(', ')}]; null-place [${nulled.join(', ')}]`);
}
{
  const bad = playWithBar(rockReadings, BAR_ONLY, { placeOffset: 1 });
  const j = judgeBarOnOne(bad.fires, rock.truth, bad.firstPlaceMs);
  check('control: a place one beat off fails the downbeat rule',
    !j.ok && j.elsewhere > 0 && j.found === 0,
    `${j.found}/${j.ones} ones, ${j.elsewhere} elsewhere, ${j.missed} missed`);
}
{
  // Trap (1): barPlace is of the beat that FELL (3), while nextBeat is the coming beat (0).
  const fires = runSyntheticBar({
    totalMs: 10000,
    periodMs: 500,
    barBeats: 4,
    barPlaceAt: (beat) => ((Math.round(beat / 500) - 1) % 4 + 4) % 4,
    barBeatAtOf: (beat) => beat - 500,
  });
  const places = fires.map(x => Math.round(x.beat / 500) % 4);
  check('coming beat is asked from barBeatAt, not the last beat that fell',
    fires.length >= 4 && places.every(p => p === 0),
    `${fires.length} fires at beats [${fires.map(x => x.beat).join(', ')}], places [${places.join(', ')}]`);
}
{
  // Trap (2): STRONG_BEAT / WEAK_BEAT mean only the half bar is known ("not known" here).
  const strongEngine = new SoundLearn(), beat = new BeatClock();
  const strongFires = [];
  band.readings.forEach((r, f) => {
    const now = (f * 1000) / FPS;
    beat.update(now, r?.onsets.kick.hit ? now : null, DEFAULT_SETTINGS.beatPrediction, LEAD_MS);
    const view = { period: beat.period, nextBeat: beat.nextBeat, locked: beat.isLocked(now, DEFAULT_SETTINGS.beatPrediction), leadMs: LEAD_MS, barBeatAt: now, barPeriod: 500, barPlace: STRONG_BEAT, barBeats: 4 };
    for (const x of strongEngine.step(now, r, view, BAR_ONLY)) strongFires.push(x.at);
  });
  const weakEngine = new SoundLearn(), beat2 = new BeatClock();
  const weakFires = [];
  band.readings.forEach((r, f) => {
    const now = (f * 1000) / FPS;
    beat2.update(now, r?.onsets.kick.hit ? now : null, DEFAULT_SETTINGS.beatPrediction, LEAD_MS);
    const view = { period: beat2.period, nextBeat: beat2.nextBeat, locked: beat2.isLocked(now, DEFAULT_SETTINGS.beatPrediction), leadMs: LEAD_MS, barBeatAt: now, barPeriod: 500, barPlace: WEAK_BEAT, barBeats: 4 };
    for (const x of weakEngine.step(now, r, view, BAR_ONLY)) weakFires.push(x.at);
  });
  const offBeatFires = runSyntheticBar({
    totalMs: 8000, periodMs: 500, barPeriodMs: 500, barBeats: 4,
    barPlaceAt: () => 0,
    barBeatAtOf: (beat) => beat - 250,
  });
  const same = strongFires.length === MAIN_NULL_BAR_MS.length && strongFires.every((t, i) => t === MAIN_NULL_BAR_MS[i])
    && weakFires.length === MAIN_NULL_BAR_MS.length && weakFires.every((t, i) => t === MAIN_NULL_BAR_MS[i]);
  check('STRONG_BEAT and WEAK_BEAT count fours, and OFF_THE_BEAT never fires',
    same && offBeatFires.length === 0 && OFF_THE_BEAT < 0,
    `strong [${strongFires.join(', ')}]; weak [${weakFires.join(', ')}]; off-beat fires ${offBeatFires.length}`);
}
{
  // Trap (3): clock and grid an octave apart (half-time and double-time).
  const halfEven = runSyntheticBar({ totalMs: 12000, periodMs: 1000, firstBeatMs: 1000, barPeriodMs: 500, barBeats: 4, barPlaceAt: () => 0, barBeatAtOf: () => 1000 });
  const halfOdd = runSyntheticBar({ totalMs: 12000, periodMs: 1000, firstBeatMs: 1500, barPeriodMs: 500, barBeats: 4, barPlaceAt: () => 0, barBeatAtOf: () => 1000 });
  const halfWaltz = runSyntheticBar({ totalMs: 12000, periodMs: 800, firstBeatMs: 800, barPeriodMs: 400, barBeats: 3, barPlaceAt: () => 0, barBeatAtOf: () => 800 });
  const doubleFour = runSyntheticBar({ totalMs: 12000, periodMs: 300, firstBeatMs: 600, barPeriodMs: 600, barBeats: 4, barPlaceAt: () => 0, barBeatAtOf: () => 600 });
  const okEven = halfEven.length >= 5 && halfEven.every(x => ((x.beat - 1000) / 500) % 4 === 0);
  const okOdd = halfOdd.length === 0;
  const okWaltz = halfWaltz.length >= 4 && halfWaltz.every(x => ((x.beat - 800) / 400) % 3 === 0);
  const okDouble = doubleFour.length >= 4 && doubleFour.every(x => ((x.beat - 600) / 600) % 4 === 0);
  check('octave apart: half-time and double-time land only on true ones and never twice in a bar',
    okEven && okOdd && okWaltz && okDouble,
    `4/4 half-even ${halfEven.length} [${halfEven.map(x => x.beat).join(',')}]; half-odd ${halfOdd.length}; 3/4 half ${halfWaltz.length} [${halfWaltz.map(x => x.beat).join(',')}]; 4/4 double ${doubleFour.length} [${doubleFour.map(x => x.beat).join(',')}]`);
}
{
  // Trap (4): both time bases through makeTick (fixed song-time render and live page clock).
  const fixedW = throughTheClocksBar(waltzReadings, BAR_ONLY, { live: false });
  const jf = judgeBarOnOne(fixedW.fires, waltz.truth, fixedW.firstPlaceMs);
  check('through the clocks on a fixed render clock, a waltz fires Each bar on the one',
    jf.ok && fixedW.seenBeats === 3,
    `beats=${fixedW.seenBeats}, known at ${fmt(fixedW.firstPlaceMs === null ? NaN : fixedW.firstPlaceMs / 1000)} s; ${jf.found}/${jf.ones} ones, ${jf.missed} missed, ${jf.elsewhere} elsewhere, ${jf.twice} twice`);

  const liveW = throughTheClocksBar(waltzReadings, BAR_ONLY, { live: true, originMs: LIVE_ORIGIN_MS });
  const jl = judgeBarOnOne(liveW.fires, waltz.truth, liveW.firstPlaceMs);
  check('through the clocks on a live page clock, a waltz fires Each bar on the one',
    jl.ok && liveW.seenBeats === 3,
    `beats=${liveW.seenBeats}, known at ${fmt(liveW.firstPlaceMs === null ? NaN : liveW.firstPlaceMs / 1000)} s; ${jl.found}/${jl.ones} ones, ${jl.missed} missed, ${jl.elsewhere} elsewhere, ${jl.twice} twice`);
}
{
  // Trap (5): transitions counting -> grid (1 beat after a fallback fire) -> counting -> grid.
  const fires = runSyntheticBar({
    totalMs: 14000,
    periodMs: 500,
    barBeats: 4,
    barPlaceAt: (_beat, k) => {
      if (k <= 4) return null;          // counting: fires on k=0, k=4
      if (k <= 13) return (k - 5) % 4;  // grid locks on k=5 as place 0 (1 beat after k=4!)
      if (k <= 21) return null;         // grid lost after k=13 fire (place 0); fires k=17, k=21
      return (k - 22) % 4;              // grid returns on k=22 as place 0 (1 beat after k=21!)
    },
  });
  const gaps = fires.slice(1).map((x, i) => x.beat - fires[i].beat);
  const ks = fires.map(x => x.k);
  const noDouble = gaps.every(g => g > 500 * 1.5);
  const expected = [0, 4, 9, 13, 17, 21, 26];
  check('transitions between counting and the grid leave no two fires on one beat or two beats running',
    fires.length === expected.length && expected.every((k, i) => ks[i] === k) && noDouble,
    `beats k=[${ks.join(', ')}]; gaps [${gaps.join(', ')}] ms`);
}
{
  // Trap (6): Link or a DAW telling a bar of three over a 4/4 song.
  let seq = 0, lastBeatIdx = -1;
  const tempoRef = {
    current: {
      read(nowMs) {
        const beatIdx = Math.floor((nowMs - LIVE_ORIGIN_MS) / 500);
        if (beatIdx < 0) return null;
        if (beatIdx !== lastBeatIdx) { lastBeatIdx = beatIdx; seq++; }
        return { period: 500, beatAt: LIVE_ORIGIN_MS + beatIdx * 500, seq, bar: beatIdx % 3, barLen: 3 };
      },
    },
  };
  const told = throughTheClocksBar(band.readings, BAR_ONLY, { live: true, originMs: LIVE_ORIGIN_MS, tempoRef });
  const toldOnes = [];
  for (let b = 0; b * 0.5 < SECONDS - 0.5; b++) if (b % 3 === 0 && b * 500 > 500) toldOnes.push(b * 0.5);
  const after = told.fires.filter(x => x.at >= 500);
  const c = claim(after, toldOnes, LEAD_MS + 40, 40);
  check('a DAW telling a bar of three drives Each bar in three',
    told.seenBeats === 3 && c.found >= toldOnes.length - 1 && c.strays.length === 0 && c.twice.length === 0,
    `beats=${told.seenBeats}; ${c.found}/${toldOnes.length} told ones, ${c.strays.length} elsewhere, ${c.twice.length} twice; fires [${after.map(x => Math.round(x.at)).join(', ')}] ms`);
}

// ── Stopped ───────────────────────────────────────────────────────────────

const every = [T('kick', PRESET_NEXT), T('snare', SEED), T('hats', { kind: 'dye', paletteIndex: 2 }), T('level', SEED), T('band1', SEED), T('beat', SEED), T('bar', PRESET_NEXT)];
{
  const silent = song({ stopAt: 0 });
  const a = play(silent.readings, every).fires.length;
  const b = play(band.readings, every, { stopped: () => true }).fires.length;
  check('with the music stopped nothing fires', a === 0 && b === 0,
    `${a} over ${SECONDS} s of a stopped player, ${b} with no reading at all (${every.length} triggers, clock on)`);
}
/*
  The music stopping under a locked clock.

  A trigger fired from the clock is a promise made before the sound: it fires
  on a beat the source has been landing on, a Beat Lead before the beat. When
  the music stops dead, the beat after the last hit has already been promised
  by the time there is silence to hear, so it fires once — the same beat the
  show's own kick reactions coast through. What must not happen is anything
  after that: no second coasting beat, no bar, no heard onset out of the
  silence or out of a room's hiss. So: at most one fire per trigger in the
  beat after the stop, and none at all after it.
*/
for (const after of ['zeros', 'hiss']) {
  const stopAt = 10.2;
  const s = song({ stopAt, after });
  const { fires } = play(s.readings, every);
  const before = fires.filter(x => x.at <= ms(s.truth.end) + 40).length;
  const coast = fires.filter(x => x.at > ms(s.truth.end) + 40 && x.at <= ms(s.truth.end) + ms(BEAT) + 40);
  const late = fires.filter(x => x.at > ms(s.truth.end) + ms(BEAT) + 40);
  const perTrigger = Math.max(0, ...every.map(b => coast.filter(x => x.binding === b).length));
  check(`${after === 'zeros' ? 'a player stopped mid-bar' : 'a band that stops dead, over room hiss'}: nothing fires a beat after it stops`,
    before > 20 && late.length === 0 && perTrigger <= 1 && coast.every(x => x.predicted),
    `${before} fires while it played; in the beat after, ${coast.length} (${coast.map(x => x.binding.source).join(', ') || 'none'}), all from the clock; after that ${late.length}`
      + `${late.length ? `: ${late.slice(0, 4).map(x => `${x.binding.source}@${(x.at / 1000).toFixed(2)}`).join(', ')}` : ''}`);
}

{
  /*
    The drums drop out and the pad plays on: the music is still sounding, so
    the level gate lets predictions through, and only each source's own
    pattern can stop it being promised a hit that is no longer coming. So each
    drum trigger may fire at most once after its own last hit, from the clock
    (a promise made before the silence), and never from the sound.

    "After its own last hit" and not "in the beat after the last hit": a
    source on every other beat keeps its promise two beats on, not one. The
    hats here are that case without looking like it. They are on every eighth,
    but the ones under the snare read as the snare (the analyser's known limit,
    `npm run bands`), so on the beat they are heard on one and three only and
    their one promise comes two beats after their last hit.

    (The clock's own beat and bar coast on until the clock lets go, which is
    what a beat does in a breakdown; they are not judged here.)
  */
  const s = song({ withPad: true, drumsStopAt: 10.2 });
  const drums = every.filter(b => ['kick', 'snare', 'hats'].includes(b.source));
  const { fires } = play(s.readings, drums);
  const after = drums.map(b => {
    const last = Math.max(...s.truth[b.source]);
    return { b, fires: fires.filter(x => x.binding === b && x.at > ms(last) + 40) };
  });
  check('the drums drop out under a pad: each drum trigger fires at most once after its last hit, from the clock',
    after.every(a => a.fires.length <= 1 && a.fires.every(x => x.predicted)),
    after.map(a => `${a.b.source} ${a.fires.length}${a.fires.length ? ` (${a.fires.map(x => `${(x.at / 1000).toFixed(2)} s`).join(', ')})` : ''}`).join(', '));
}

// ── Mappings ──────────────────────────────────────────────────────────────

/** A reading with every source at 0 but the ones named. */
const quiet = band.readings[0];
const readingWith = (over) => {
  const r = { ...quiet, level: 0, kick: 0, bass: 0, snare: 0, hats: 0, bands: quiet.bands.map(() => 0), ...over };
  return r;
};
const learn = new SoundLearn();
const foldWith = (bindings, reading, { base = 0.2, soundImpact = 1, own = [] } = {}) => {
  const settings = { ...DEFAULT_SETTINGS, turbulenceScale: base, layerCount: 1, sceneMappings: own };
  const bay = new PatchBay(settings);
  bay.fold(settings, { room: null, film: null, sound: reading ? { features: reading } : null, shape: null, roomImpact: 1, filmImpact: 1, soundImpact, shapeImpact: 1 },
    1, 1000, learn.patchesOf(bindings));
  return bay.global.turbulenceScale;
};
const M = (source, depth, key = 'turbulenceScale') => {
  const s = LEARNABLE_SETTINGS.find(x => x.key === key);
  return T(source, { kind: 'setting', key, min: s.min, max: s.max }, { depth });
};
{
  const travel = SETTING_TRAVEL.turbulenceScale;
  const span = travel.max - travel.min;
  const cases = [0.5, 0.25, -0.15].map(d => ({ d, got: foldWith([M('kick', d)], readingWith({ kick: 1 })) - 0.2 }));
  check('a mapping at depth d moves its setting by d of its travel at full source',
    cases.every(c => Math.abs(c.got - c.d * span) < 1e-9), cases.map(c => `d ${c.d}: ${c.got.toFixed(3)}`).join(', '));
  const half = foldWith([M('kick', 0.5)], readingWith({ kick: 0.5 })) - 0.2;
  check('and by half that at half source', Math.abs(half - 0.25 * span) < 1e-9, half.toFixed(3));
  const band4 = foldWith([M('band4', 0.4)], readingWith({ bands: quiet.bands.map((_, i) => (i === 3 ? 1 : 0)) })) - 0.2;
  check('a band maps the same way', Math.abs(band4 - 0.4 * span) < 1e-9, band4.toFixed(3));
  const other = foldWith([M('kick', 0.5)], readingWith({ snare: 1, hats: 1, bands: quiet.bands.map(() => 1) }));
  check('a mapping reads only the source it names', other === 0.2, `kick silent, everything else full: ${other}`);
  const sum = foldWith([M('kick', 0.3), M('snare', 0.2)], readingWith({ kick: 1, snare: 1 }));
  const clamped = foldWith([M('kick', 0.6), M('snare', 0.5)], readingWith({ kick: 1, snare: 1 }));
  const floor = foldWith([M('kick', -0.6), M('snare', -0.5)], readingWith({ kick: 1, snare: 1 }));
  check('two mappings on one setting add, and clamp to its travel',
    Math.abs(sum - 0.7) < 1e-9 && clamped === travel.max && floor === travel.min, `0.2 + 0.3 + 0.2 = ${sum.toFixed(3)}; 0.2 + 0.6 + 0.5 → ${clamped}; 0.2 − 0.6 − 0.5 → ${floor}`);
  const withLook = foldWith([M('kick', 0.3)], readingWith({ kick: 1, snare: 1 }),
    { own: [{ source: 'bands', feature: 'snare', setting: 'turbulenceScale', depth: 0.2, layer: 'all' }] });
  check("and a learned mapping adds to a look's own patch on the same setting", Math.abs(withLook - 0.7) < 1e-9, withLook.toFixed(3));
  const master = foldWith([M('kick', 0.5)], readingWith({ kick: 1 }), { soundImpact: 0 });
  check('Sound Impact pulls learned mappings down with every other sound patch', master === 0.2, String(master));
}
{
  // The music stopped: no reading (no input, the cast display) and a reading
  // of a stopped player both leave the setting where the look put it.
  const zeros = song({ stopAt: 0 }).readings;
  const moved = zeros.map(r => foldWith([M('kick', 0.5), M('level', 0.5), M('band1', -0.5)], r)).filter(v => v !== 0.2);
  const none = foldWith([M('kick', 0.5)], null);
  check('with the music stopped a mapping moves nothing', moved.length === 0 && none === 0.2,
    `${moved.length} of ${zeros.length} frames of a stopped player moved it; with no reading ${none}`);
  // And over the song, the setting follows the kick exactly: one number per
  // frame, no smoothing, no prediction.
  const follows = band.readings.every(r => Math.abs(foldWith([M('kick', 0.5)], r) - Math.min(1, 0.2 + 0.5 * r.kick)) < 1e-9);
  check('over a song, a mapping follows its source frame by frame', follows);
}

// ── The file ──────────────────────────────────────────────────────────────
{
  const map = {
    format: 'chromaglass-midi', version: 1, name: 'Rig', device: 'APC40 mkII',
    bindings: [{ id: 'b-1', source: { kind: 'cc', channel: 0, number: 7 }, target: { kind: 'setting', key: 'dimmer', min: 0, max: 1 }, mode: 'absolute' }],
    sound: [
      M('kick', 0.35),
      M('band3', -0.2, 'saturationBoost'),
      T('snare', SEED),
      T('bar', PRESET_NEXT),
      T('hats', { kind: 'dye', paletteIndex: 3 }),
      T('kick', { kind: 'preset', presetId: 'classic' }),
    ],
  };
  const back = parseMidiMap(serializeMidiMap(map));
  check('a map with sound bindings saved and loaded is the same map', JSON.stringify(back) === JSON.stringify(map),
    `${back.bindings.length} controller binding, ${back.sound?.length} sound bindings`);

  // The same storage the controller's map uses: one key, one file.
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  saveMidiMap(map);
  const kept = loadMidiMap();
  check('through the same storage key as the controller bindings', store.size === 1 && store.has(MIDI_MAP_KEY) && JSON.stringify(kept) === JSON.stringify(map),
    `${[...store.keys()].join(', ')}`);

  const old = parseMidiMap(JSON.stringify({ format: 'chromaglass-midi', version: 1, name: 'Old', bindings: map.bindings }));
  const merged = withLoadedMap(map, old);
  const cleared = withLoadedMap(map, parseMidiMap(JSON.stringify({ ...map, sound: [] })));
  check('a controller file with nothing about the music leaves the music alone',
    old.sound === undefined && merged.sound === map.sound && merged.name === 'Old' && cleared.sound.length === 0);

  const bad = parseMidiMap(JSON.stringify({ ...map, sound: [
    { id: 'x1', source: 'cowbell', target: SEED },
    { id: 'x2', source: 'kick', target: { kind: 'action', action: 'record-toggle' } },
    { id: 'x3', source: 'kick', target: { kind: 'action', action: 'self-destruct' } },
    { id: 'x4', source: 'beat', target: { kind: 'setting', key: 'dimmer', min: 0, max: 1 }, depth: 0.5 },
    { id: 'x5', source: 'kick', target: { kind: 'setting', key: 'notASetting', min: 0, max: 1 }, depth: 0.5 },
    { id: 'x6', source: 'kick', target: { kind: 'setting', key: 'dimmer', min: 0.3, max: 0.4 }, depth: 7 },
    // A toggle on a drum: the blackout's fade interrupted every beat ratchets
    // the dimmer down, and the wall is left black half the time (midi.ts,
    // NOT_ON_A_BEAT). The other three toggles the first version let through.
    { id: 'x7', source: 'kick', target: { kind: 'action', action: 'blackout-toggle' } },
    { id: 'x8', source: 'snare', target: { kind: 'action', action: 'automate-toggle' } },
    // (x9 was Macro, a toggle until the Close-up press was taken out, PLAN QA-32c.)
    { id: 'x9', source: 'bar', target: { kind: 'action', action: 'overlays-toggle' } },
    { id: 'x10', source: 'beat', target: { kind: 'action', action: 'seq-play-pause' } },
    // A master: learnable on a fader, but the patch bay refuses it as a
    // target, so as a mapping it would load, do nothing, and light Sound Impact.
    { ...M('kick', 0.5, 'soundImpact'), id: 'x11' },
    { ...M('hats', 0.5, 'sceneDrive'), id: 'x12' },
    null,
  ] }));
  check('a hand-edited file keeps only what the show can act on',
    bad.sound.length === 1 && bad.sound[0].id === 'x6' && bad.sound[0].depth === 1 && bad.sound[0].target.max === 1,
    `of 13 entries kept ${bad.sound.map(b => `${b.id} depth ${b.depth} travel ${b.target.min}..${b.target.max}`).join(', ')}`);

  // Setting bindings in MIDI map: keep only keys in LEARNABLE_BY_KEY, and clamp to today's travel
  const badBindings = parseMidiMap(JSON.stringify({
    format: 'chromaglass-midi', version: 1, name: 'BadBindings',
    bindings: [
      { id: 'b1', source: { kind: 'cc', channel: 0, number: 1 }, target: { kind: 'setting', key: 'globalSpeed', min: -50, max: 50 } },
      { id: 'b2', source: { kind: 'cc', channel: 0, number: 2 }, target: { kind: 'setting', key: 'blendMode', min: 0, max: 1 } },
      { id: 'b3', source: { kind: 'cc', channel: 0, number: 3 }, target: { kind: 'setting', key: 'constructor', min: 0, max: 1 } },
      { id: 'b4', source: { kind: 'cc', channel: 0, number: 4 }, target: { kind: 'setting', key: '__proto__', min: 0, max: 1 } },
      { id: 'b5', source: { kind: 'cc', channel: 0, number: 5 }, target: { kind: 'setting', key: 'notReal', min: 0, max: 1 } },
      { id: 'b6', source: { kind: 'cc', channel: 0, number: 6 }, target: { kind: 'action', action: 'play-toggle' } },
    ]
  }));
  check('setting bindings keep only keys in LEARNABLE_BY_KEY with today\'s travel',
    badBindings.bindings.length === 2 &&
    badBindings.bindings[0].id === 'b1' &&
    badBindings.bindings[0].target.min === 0 &&
    badBindings.bindings[0].target.max === 0.3 &&
    badBindings.bindings[1].id === 'b6',
    `kept ${badBindings.bindings.map(b => b.id).join(', ')}`);
}

// ── What a trigger may press ──────────────────────────────────────────────
{
  /*
    Every toggle is refused, by name pattern rather than by a second list, so
    a toggle added to the action list later is caught here the day it is
    added rather than the night a drum presses it. `seq-play-pause` is the one
    toggle not named `-toggle`.
  */
  const actions = Object.keys(ACTION_LABELS);
  const toggles = actions.filter(a => a.endsWith('-toggle') || a === 'seq-play-pause');
  const letThrough = toggles.filter(a => triggerable(a));
  // Eight since Macro (`macro-toggle`) went with the Close-up press (PLAN QA-32c): the floor
  // is the list as it stands, so a list that emptied could not pass.
  check('no toggle can be pressed by the music', toggles.length >= 8 && letThrough.length === 0,
    `${toggles.length} toggles refused${letThrough.length ? `; let through: ${letThrough.join(', ')}` : ''}; a trigger may press ${actions.filter(triggerable).join(', ')}`);

  // The same rule for a setting as the patch bay's, both ways.
  const disagree = LEARNABLE_SETTINGS.filter(s => soundMappable(s.key) !== !!SETTING_TRAVEL[s.key]).map(s => s.key);
  check('the music may ride exactly the learnable settings the patch bay can move', disagree.length === 0,
    disagree.length ? `disagree on ${disagree.join(', ')}` : `${LEARNABLE_SETTINGS.filter(s => soundMappable(s.key)).length} of ${LEARNABLE_SETTINGS.length}; not ${LEARNABLE_SETTINGS.filter(s => !soundMappable(s.key)).map(s => s.key).join(', ')}`);

  /*
    What a fired trigger reaches. The host records every call; a hats trigger
    on a dye over the whole song must only ever recolour, and a blackout
    binding that got past the file (an older build's storage) must never
    press. The host has no tool to take: this counts that nothing but `dye`
    was called for the dye binding, which is the half the app could get wrong
    by wiring the host to `selectDye`.
  */
  /** Every call a host received while one binding played the song through. */
  const record = (binding) => {
    const calls = [];
    const host = { action: (a) => calls.push(`action:${a}`), preset: (p) => calls.push(`preset:${p}`), dye: (i) => calls.push(`dye:${i}`) };
    const fires = play(band.readings, [binding]).fires;
    const refused = fires.map(f => runTrigger(f.binding, host)).filter(d => d === null).length;
    return { fires: fires.length, calls, refused };
  };
  const dye = record(T('hats', { kind: 'dye', paletteIndex: 3 }));
  check('a dye trigger recolours and does nothing else', dye.fires > 20 && dye.calls.length === dye.fires && dye.calls.every(c => c === 'dye:3'),
    `${dye.fires} hats fires, ${dye.calls.filter(c => c === 'dye:3').length} recolours, ${dye.calls.filter(c => c !== 'dye:3').length} other calls`);
  /*
    And the app hands the music a host whose dye does not pick up a tool. The
    first version ran a dye trigger through `selectDye`, the pad's path, which
    also sets the dropper: a hats trigger took the magnet out of the
    performer's hand four times a second. The wiring lives in App.tsx, which
    node cannot run, so its source is read, the way `npm run panel` reads the
    MIDI panel's: the function App passes as `dye` must not touch the tool.
  */
  const app = appSource();
  const wired = /runTrigger\([^)]*\bdye:\s*(\w+)/.exec(app)?.[1] ?? null;
  const body = wired ? new RegExp(`const ${wired} = \\([^)]*\\) => \\{([\\s\\S]*?)\\n  \\};`).exec(app)?.[1] ?? null : null;
  check("the app's dye for a trigger leaves the tool alone", !!body && !/setActiveTool|selectDye/.test(body),
    wired ? `dye: ${wired}${body ? `, ${body.trim().split('\n').length} lines, ${/setActiveTool|selectDye/.test(body) ? 'touches the tool' : 'no tool'}` : ', body not found'}` : 'runTrigger is not wired with a dye');
  const black = record(T('kick', { kind: 'action', action: 'blackout-toggle' }));
  check('an action a beat must not press is refused at the last door', black.fires > 20 && black.calls.length === 0 && black.refused === black.fires,
    `${black.fires} kick fires on Blackout, ${black.calls.length} presses`);
}

console.log(`\n${passed}/${passed + failed} sound learn checks passed${Number.isFinite(kickLead) ? `; a locked kick fires ${kickLead.toFixed(0)} ms ahead of its heard onset` : ''}`);
process.exit(failed ? 1 : 0);
