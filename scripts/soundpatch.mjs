#!/usr/bin/env node
/**
 * Do the looks' sound patches read anything, and can a patch hear the hits?
 *
 *   npm run soundpatch        (node only)
 *
 * PLAN 28f. What was found (2026-10-11, the gallery review): four of the
 * shelf's sound patches named a drum or a note (`kick`, `hats`, `note`,
 * `tonalMid`) on the `sound` source, whose features are the hook's loudness,
 * bass, mid, treble, energy, timbre and complexity. The fold reads a name its
 * source does not have as 0, so Bass Drop's kick never threw the plate,
 * Microscopic Chaos's hats never shook a bead and Aurora's note and mids moved
 * nothing, every night since they were written. Comet's timbre was patched at
 * a depth of 45 (meant as degrees; a depth is a share of the dial's travel,
 * −1..1), so any timbre at all threw its heading to the clamp. And the patch
 * bay could hear each drum's level but not its hits, so nothing could answer
 * a hard kick harder than a soft one, nor stay still between kicks.
 *
 * The owner then (the same morning): "only use things that we can detect
 * quickly and make changes that are appropriate for the music". So the looks'
 * patches read what is heard at once (the levels, the bands, the hits), never
 * the song's sections, which are heard bars late.
 *
 * What this asserts:
 *
 *   1. Every shipped look's patch reads something: folded with each source
 *      hearing everything it can hear at 0.7, every patch moves its control.
 *      A name its source lacks reads 0 and does not, which is the four. And
 *      every depth is on −1..1, which is all the travel there is.
 *   2. Every sound patch on the shelf reads what is heard at once (`sound`,
 *      `bands`, `hits`), and the three looks written as the pattern for the
 *      rest (Cyberpunk, Aurora Borealis, Lava Lamp) each have two or three,
 *      into the liquid and never onto a dial that moves the whole frame.
 *      The music's stir is counted apart (PLAN 38u-4, 38u-5): every look
 *      also carries one cord from the sound's mids onto Turbulence, which is
 *      not a new answer on the wall but the stir the solver's step used to
 *      take from the analyser with no cord at all, now listed where it can
 *      be turned and pulled. A look has at most one, and `npm run musicstir`
 *      holds its depth; the two or three here are the look's own answers to
 *      the drums and the notes, as they were. The glass's slow slide (LFO 1
 *      on Glass Smear, PLAN 38u-11) is counted apart the same way, at most
 *      one, held by `npm run glassstill`. And the music's shake (Music
 *      Shake, the bass on the dish's speaker, PLAN 48f, 48c-5) the same way,
 *      at most one: it is the phone's Music Shake slider, as the stir is its
 *      Music Stir, and it reads `sound` (the bass the speaker's cone travels
 *      on), which is heard at once but is not one of the hits and bands a
 *      look's own answers are written from.
 *   3. The hits (lib/hitSource.ts), on a song whose drums are known to the
 *      sample (`scripts/arrangement.mjs`, as `npm run shape` uses), heard the
 *      way the show's loop hears them:
 *        - a hit is there on the frame the loop first sees it, at the
 *          strength the analyser gave it (fast: no smoothing in front of it);
 *        - it has fallen to a tenth within 0.6 s, and a kick patch is under
 *          half its depth for most of a groove (still between the hits);
 *        - a plate drawing twenty frames a second, handed one reading in
 *          three, still sees the hits whose own reading it never had;
 *        - pitch stays on 0..1, moves with the song, and lets go when the
 *          music stops.
 *   4. The patch bay folds the hits through Sound Impact, its master, and
 *      reads nothing with no reading.
 *   5. Sound learn can bind a control to a hit: it comes back from a map
 *      file and becomes a `hits` patch; a trigger bound to a hit's level
 *      (which has no moment of its own) is dropped as the file is read.
 *   6. A drum never flashes the lamp. The owner, watching Lava Lamp on a
 *      projector (2026-12-24): "the lava lamp is flickering a bit", "seems
 *      like seizure risk". Its bulb was on a kick gate with no rise at all:
 *      Wax Glow went from 0.75 to 1 between one frame and the next, which the
 *      plate's own shader draws as 1.67 times the light over the whole
 *      picture, on every kick. So every look's hits on the wax's light are
 *      played a train of kicks at sixty frames a second, from one a second to
 *      six, soft and hard, and the light may move no faster than a filament's
 *      does and no further than a glance forgives.
 */

import { analysePcm, SOURCE_NAMES } from '../src/lib/audioFeatures.ts';
import { HitSource, HIT_FEATURES } from '../src/lib/hitSource.ts';
import { PatchBay, SETTING_TRAVEL, cordReading } from '../src/lib/sceneMap.ts';
import { AreaHands, isAreaCord, isHandCord, plateArea } from '../src/lib/areaCords.ts';
import { isMusicCord } from '../src/lib/musicCords.ts';
import { plateAreas } from '../src/lib/plateAreas.ts';
import { SoundLearn } from '../src/lib/soundLearn.ts';
import { parseMidiMap, serializeMidiMap, MIDI_FORMAT, MUSIC_SOURCES } from '../src/lib/midi.ts';
import { MODULATOR_FEATURES } from '../src/lib/modulators.ts';
import { FRAME_MOTION } from '../src/lib/drift.ts';
import { isStirCord } from '../src/lib/stir.ts';
import { isSlideCord } from '../src/lib/glassSlide.ts';
import { isShakeCord, musicShakeOf } from '../src/lib/shakeCord.ts';
import { PRESETS as SHELF } from '../src/presets.ts';
import { HELD_PRESETS } from '../src/lib/lavaHold.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { arrange, SR } from './arrangement.mjs';
/*
  The looks on hold (src/lib/lavaHold.ts, PLAN 54r-1n-n: Lava Lamp and the two
  stacks built on it) are off the shelf, so a show cannot reach them, but their
  code is kept to come back. Their patches are held to the same bars as the
  shelf's, so a look that returns returns hearing: every loop below reads the
  shelf and the held looks together, and Lava Lamp stays one of the pattern looks.
*/
const PRESETS = [...SHELF, ...HELD_PRESETS];

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : 'n/a');
const f3 = (x) => (Number.isFinite(x) ? x.toFixed(3) : 'n/a');

// ── 1. Every look's patches read something ─────────────────────────────────

console.log('Every shipped look\'s patches');
/*
  Each source hearing everything it can, at 0.7: the hook's numbers at 70 of
  100 (its scale), every named source and band at 0.7, every room and film
  feature at 0.7 (a reading whose every field is 0.7), every LFO at 0.7, and
  every hit at 0.7. Not the hits' own arithmetic here (part 3 is that): this
  asks only whether a patch's name is one its source has.
*/
const reading = { level: 0.7, kick: 0.7, bass: 0.7, snare: 0.7, hats: 0.7, note: 0.7, tonalLow: 0.7, tonalMid: 0.7, tonalHigh: 0.7, bands: Array(8).fill(0.7) };
const hook = { volume: 70, bass: 70, mid: 70, treble: 70, energy: 0.7, timbre: 70, complexity: 70, features: reading };
const scene = new Proxy({ ready: true, at: 0 }, { get: (t, k) => (k in t ? t[k] : 0.7) });
const ctx = {
  room: scene, film: scene, sound: hook,
  shape: { value: (f) => (MODULATOR_FEATURES.includes(f) ? 0.7 : 0) },
  hits: { value: (f) => (HIT_FEATURES.includes(f) ? 0.7 : 0) },
  roomImpact: 1, filmImpact: 1, soundImpact: 1, shapeImpact: 1,
};
const dead = [], deep = [];
let patches = 0;
for (const p of PRESETS) {
  for (const m of p.settings.sceneMappings ?? []) {
    patches++;
    if (!(m.depth >= -1 && m.depth <= 1)) deep.push(`${p.id} ${m.source}:${m.feature} on ${m.setting} at ${m.depth}`);
    /*
      A cord aimed at an area of the dish (PLAN 25h) moves no control: the
      patch bay leaves it alone, because a setting is one number for the whole
      plate, and it is the area's hands (lib/areaCords.ts) that act on it,
      heating, stirring or pouring there. So it is asked the same question of
      its own hands: two seconds of the same reading through the patch bay's
      own reading (cordReading), long past any gate's rise, must leave it
      acting on an area the look has. A name its source lacks reads 0 there
      too, the gate never opens, and the act is nothing.
    */
    // And a hand on the whole plate (the music's own hands, PLAN 38v-1) the same, on the plate as its area.
    if (isHandCord(m)) {
      const hands = new AreaHands();
      let acts = [];
      for (let s = 0; s < 120; s++) acts = hands.step([m], plateAreas(p.id), (c) => cordReading(ctx, c, 0), 1 / 60, plateArea(5));
      if (!(Math.abs(acts[0]?.amount ?? 0) > 0)) dead.push(`${p.id} ${m.source ?? 'room'}:${m.feature} on ${m.setting} in ${m.area ?? 'the plate'}`);
      continue;
    }
    const travel = SETTING_TRAVEL[m.setting];
    // The control at the middle of its travel, so a patch either way has room to move it,
    // and at the look's own setting, where it must cross the solver's 0.1 airVelocity gate
    // and move the control by at least 3% of its travel (milk-marble's 0.02 moved 1.6% to 0.016).
    const mid = travel ? (travel.min + travel.max) / 2 : 0.5;
    // A cord aimed at one plate moves that plate's settings and not the
    // picture's (PatchBay.out), so it is read there, on a stack as deep as the
    // look's own: one aimed at a plate the look does not lay moves nothing.
    const plate = typeof m.layer === 'number' ? m.layer : -1;
    const layers = plate < 0 ? 1 : p.settings.layerCount ?? 1;
    const base = { ...DEFAULT_SETTINGS, ...p.settings, [m.setting]: mid, sceneMappings: [m], layerCount: layers };
    const bay = new PatchBay(base, layers);
    /*
      A gate that takes time to rise reads nothing in a fold with no time in it,
      so a gated cord is folded for two seconds of the same reading, past any
      gate's rise, as the hands' cords above are; the rest are read at once.
    */
    const settle = (b, from) => {
      if (m.mode !== 'gate') return b.fold(from, ctx, layers, 0);
      for (let s = 0; s < 120; s++) b.fold(from, ctx, layers, (s * 1000) / 60);
    };
    settle(bay, base);
    const own = { ...DEFAULT_SETTINGS, ...p.settings, sceneMappings: [m], layerCount: layers };
    const ownBay = new PatchBay(own, layers);
    settle(ownBay, own);
    const moved = bay.out[1 + plate] ?? base, ownMoved = ownBay.out[1 + plate] ?? own;
    const span = travel ? travel.max - travel.min : 1;
    const gated = m.setting === 'airVelocity' && ownMoved.airVelocity <= 0.1;
    if (!travel || moved[m.setting] === mid || Math.abs(ownMoved[m.setting] - own[m.setting]) < 0.03 * span || gated)
      dead.push(`${p.id} ${m.source ?? 'room'}:${m.feature} on ${m.setting}`);
  }
}
check(`every patch on the shelf moves its control when its source hears something (${patches} patches)`,
  dead.length === 0 && patches > 10, dead.length ? `reads nothing: ${dead.join('; ')}` : `${patches} of ${patches} move`);
check('and every depth is a share of the travel, on −1..1', deep.length === 0, deep.join('; ') || 'all on −1..1');

// ── 2. What the patches read, and the pattern ─────────────────────────────

const FAST = new Set(['sound', 'bands', 'hits']);
const NOT_SOUND = new Set(['room', 'film', 'shape']);
const slow = [];
for (const p of PRESETS) for (const m of p.settings.sceneMappings ?? []) {
  const src = m.source ?? 'room';
  if (!FAST.has(src) && !NOT_SOUND.has(src)) slow.push(`${p.id} ${src}:${m.feature}`);
}
/*
  A look's own answers: its cords less the music's stir and its hands
  (PLAN 38u-5, 38v-1), which every look carries and `npm run musicstir` and
  `npm run musiccords` hold, and less the glass's slow slide (PLAN 38u-11),
  which is not an answer to the sound at all: it is the constant slide
  nineteen looks used to give the cover glass with no cord, handed to LFO 1
  so it can be seen and pulled, and `npm run glassstill` holds its depth and
  its speed. Counting it here would make Cyberpunk and Aurora Borealis
  four-cord looks and call an LFO a sound patch, though neither look's
  answer to the drums and the notes changed. And less the music's shake
  (lib/shakeCord.ts, the phone's Music Shake slider), counted apart as the
  stir is, at most one a look (PLAN 48c-5: Night Sea, the first look on the
  shaker, carries it beside its own two answers to the drums).
*/
const answers = (p) => (p?.settings.sceneMappings ?? []).filter((m) => !isStirCord(m) && !isMusicCord(m) && !isSlideCord(m) && !isShakeCord(m));
const PATTERN = ['cyberpunk', 'aurora-borealis', 'lava-lamp', 'poster-1969'];
const pattern = PATTERN.map((id) => {
  const ms = answers(PRESETS.find((p) => p.id === id));
  return { id, n: ms.length, ok: ms.length >= 2 && ms.length <= 3 && ms.every((m) => FAST.has(m.source) && !FRAME_MOTION.has(m.setting)),
    says: ms.map((m) => `${m.source}:${m.feature} on ${m.setting} ${m.depth}`).join(', ') };
});
check('every sound patch on the shelf reads what is heard at once, and the pattern looks have two or three each, into the liquid',
  slow.length === 0 && pattern.every((x) => x.ok),
  `${slow.length ? `not heard at once: ${slow.join('; ')}; ` : ''}${pattern.map((x) => `${x.id}: ${x.says || 'none'}`).join(' | ')}`);

const REBUILT_25H = new Set(['velvet-underground', 'jellyfish-bloom', 'bass-drop']);
const FAST_28I = new Set(['hits', 'bands']);
const isFastReading = (m) =>
  (m.source === 'hits' && HIT_FEATURES.includes(m.feature)) ||
  (m.source === 'bands' && SOURCE_NAMES.includes(m.feature));
const missing28i = [];
for (const p of PRESETS) {
  if (REBUILT_25H.has(p.id)) continue;
  const areas = plateAreas(p.id);
  const stirs = (p.settings.sceneMappings ?? []).filter(isStirCord).length;
  if (stirs > 1) missing28i.push(`${p.id}: ${stirs} cords for the music's stir`);
  const slides = (p.settings.sceneMappings ?? []).filter(isSlideCord).length;
  if (slides > 1) missing28i.push(`${p.id}: ${slides} cords for the glass's slide`);
  const shakes = (p.settings.sceneMappings ?? []).filter(isShakeCord).length;
  if (shakes > 1) missing28i.push(`${p.id}: ${shakes} cords for the music's shake`);
  /*
    And no deeper than 0.5: a full bass then shakes the dish at 1 g (Shake's travel is 2 g),
    twelve times the water's threshold at 30 Hz, where the lattice already stands near the
    steepness it breaks at (src/gpu/faraday.ts S0). Night Sea's is 0.15.
  */
  if (musicShakeOf(p.settings.sceneMappings) > 0.5) missing28i.push(`${p.id}: the music's shake at ${musicShakeOf(p.settings.sceneMappings)}, over 0.5`);
  const sm = answers(p).filter((m) => !NOT_SOUND.has(m.source ?? 'room'));
  const platePatches = sm.filter((m) => !isAreaCord(m) && isFastReading(m) && !FRAME_MOTION.has(m.setting));
  const areaCords = sm.filter((m) => isAreaCord(m) && Boolean(areas?.[m.area]) && isFastReading(m));
  const total = platePatches.length + areaCords.length;
  if (total < 2 || total > 3) missing28i.push(`${p.id}: ${platePatches.length} plate patches + ${areaCords.length} area cords`);
  if (areas && areaCords.length >= 2 && platePatches.length > 0)
    missing28i.push(`${p.id}: area look carries ${platePatches.length} redundant plate-wide patch(es)`);
  for (const m of sm) {
    if (!FAST_28I.has(m.source ?? '') || !isFastReading(m)) missing28i.push(`${p.id}: ${m.source}:${m.feature} is not hits or bands`);
    if (FRAME_MOTION.has(m.setting)) missing28i.push(`${p.id}: ${m.setting} moves the frame`);
  }
}
check('every look on the shelf carries 2–3 fast liquid patches or area cords from hits and bands only, and at most one cord for the music\'s stir, one for the glass\'s slide and one for the music\'s shake beside them (PLAN 28i-3b, 38u-5, 38u-11, 48c-5)',
  missing28i.length === 0, missing28i.join('; ') || `${PRESETS.length - REBUILT_25H.size} looks checked (+ 3 from 25h)`);

// ── 3. The hits ─────────────────────────────────────────────────────────────

console.log('\nThe hits (club, 128 bpm, as `npm run shape` hears it)');
const CLUB = [
  { kind: 'intro', bars: 4 }, { kind: 'verse', bars: 8 }, { kind: 'build', bars: 8 }, { kind: 'drop', bars: 8 },
  { kind: 'breakdown', bars: 8 }, { kind: 'build', bars: 4 }, { kind: 'drop', bars: 8 }, { kind: 'outro', bars: 4 },
];
const song = arrange({ bpm: 128, sections: CLUB, seed: 1 });
const readings = analysePcm(song.pcm, SR, 60);

/** The loop, reduced: the source fed once a frame, handed one reading in `every`. */
function hear(every = 1, silentAfter = Infinity) {
  const src = new HitSource();
  const frames = [];
  for (let i = 0; i < readings.length; i += every) {
    const r = readings[i];
    const heard = r.time < silentAfter ? r : null;
    src.update(heard, r.time);
    const v = { t: r.time, r: heard };
    for (const f of HIT_FEATURES) v[f] = src.value(f);
    frames.push(v);
  }
  return frames;
}
const frames = hear();

// On the frame: every kick the analyser heard is in Kick hit on its own frame, at its strength.
// Kick hit follows the beat (the kick, or the band where no kick keeps time:
// lib/pulseEar.ts), so "the kick" here is the reading's beat.
const beatOf = (r) => r?.beat ?? r?.onsets.kick;
const onTime = frames.filter((f) => beatOf(f.r)?.hit);
const late = onTime.filter((f) => f.kickHit + 1e-9 < beatOf(f.r).strength);
check('a kick is in Kick hit on the frame it is heard, at the strength the analyser gave it',
  onTime.length > 50 && late.length === 0, `${onTime.length} kicks, ${late.length} under their strength on their frame`);

// And gone: 0.6 s after each kick with none in between, under a tenth of where it was.
const lens = [];
for (let i = 0; i < frames.length; i++) {
  if (!beatOf(frames[i].r)?.hit) continue;
  const at = frames[i].t, peak = frames[i].kickHit;
  const later = frames.find((f) => f.t >= at + 0.6);
  const between = frames.filter((f) => f.t > at && f.t < at + 0.6).some((f) => beatOf(f.r)?.hit);
  if (later && !between && peak > 0.2) lens.push(later.kickHit / peak);
}
const drop = song.truth.sections.filter((s) => s.kind === 'drop');
const inDrop = frames.filter((f) => drop.some((s) => f.t >= s.start && f.t < s.end));
const overHalf = inDrop.filter((f) => f.kickHit > 0.5).length / inDrop.length;
check('it has fallen to a tenth 0.6 s after a kick, and is under half for most of a drop: still between the hits',
  lens.length > 10 && Math.max(...lens) < 0.1 && overHalf < 0.3,
  `${lens.length} lone kicks, at most ${f3(Math.max(...lens))} of their peak 0.6 s on; over half on ${(100 * overHalf).toFixed(0)}% of the drops' frames`);

/*
  The kick a slow plate never sees. At twenty frames a second the loop is
  handed one reading in three, and a hit's `strength` is on the one reading
  it landed on (`hit` the same): reading it there missed two hits in three.
  Read as held (`last`), every hit whose time moves is seen with the
  strength it had.
*/
const twenty = hear(3);
const heardHits = readings.filter((r) => r.onsets.kick.hit || r.onsets.snare.hit).length;
let seen = 0, onItsReading = 0;
for (let i = 1; i < twenty.length; i++) if (twenty[i].anyHit > twenty[i - 1].anyHit + 1e-6) seen++;
for (let i = 0; i < readings.length; i += 3) if (readings[i].onsets.kick.hit || readings[i].onsets.snare.hit) onItsReading++;
check('"Any hit" sees the hits a plate drawing twenty frames a second is not handed the reading of',
  seen >= 0.85 * heardHits && seen > 2 * onItsReading,
  `${seen} of the ${heardHits} kicks and snares the analyser heard rose it, where the hit's own reading reached the loop for ${onItsReading}`);

const pitches = frames.map((f) => f.pitch);
const pMean = pitches.reduce((s, x) => s + x, 0) / pitches.length;
const pSd = Math.sqrt(pitches.reduce((s, x) => s + (x - pMean) ** 2, 0) / pitches.length);
const stopAt = 60;
const stopped = hear(1, stopAt);
const after = stopped.find((f) => f.t >= stopAt + 1);
const before = stopped.find((f) => f.t >= stopAt - 0.05);
check('"Pitch" stays on 0..1, moves with the song, and lets go within a second of the music stopping',
  pitches.every((x) => x >= 0 && x <= 1) && pSd > 0.05 && before.pitch > 0.05 && after.pitch < 0.01 && after.kickHit < 0.01,
  `mean ${f2(pMean)}, spread ${f2(pSd)}; ${f3(before.pitch)} as the music stops, ${f3(after.pitch)} a second on`);

// ── 4. Through the patch bay ───────────────────────────────────────────────

console.log('\nThrough the patch bay');
{
  const src = new HitSource();
  const r = readings.find((x) => x.onsets.kick.hit && x.onsets.kick.strength > 0.5);
  src.update(r, r.time);
  const v = src.value('kickHit');
  const m = { source: 'hits', feature: 'kickHit', setting: 'turbulenceScale', depth: 0.4 };
  const base = { ...DEFAULT_SETTINGS, turbulenceScale: 0.2, sceneMappings: [m], layerCount: 1 };
  const sound = { features: r };
  const fold = (over) => { const bay = new PatchBay(base, 1); bay.fold(base, { room: null, film: null, sound, shape: null, hits: src, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 0, ...over }, 1, 0); return bay.global.turbulenceScale; };
  const full = fold({}), half = fold({ soundImpact: 0.5 }), none = fold({ soundImpact: 0 }), deaf = fold({ sound: { features: null } }), gone = fold({ hits: null });
  check('a patch on a hit moves its control by the hit times the depth, through Sound Impact, and not at all with nothing heard',
    v > 0.5 && Math.abs(full - (0.2 + v * 0.4)) < 1e-9 && Math.abs(half - (0.2 + v * 0.2)) < 1e-9 && none === 0.2 && deaf === 0.2 && gone === 0.2,
    `Kick hit ${f3(v)}: Turbulence 0.2 → ${f3(full)} at full, ${f3(half)} at half, ${none} at Sound Impact 0, ${deaf} with no reading, ${gone} with no source`);
}

// ── 5. Sound learn ──────────────────────────────────────────────────────────

console.log('\nSound learn');
{
  const bindings = [
    { id: 's-1', source: 'kickHit', target: { kind: 'setting', key: 'turbulenceScale' }, depth: 0.4 },
    { id: 's-2', source: 'kick', target: { kind: 'setting', key: 'beads' }, depth: 0.3 },
    { id: 's-3', source: 'kickHit', target: { kind: 'action', action: 'seed' } },
    // The kick as a moment still fires, so the one above is dropped for being a level, not for its action.
    { id: 's-4', source: 'kick', target: { kind: 'action', action: 'seed' } },
  ];
  const map = parseMidiMap(serializeMidiMap({ format: MIDI_FORMAT, version: 1, name: 'hits', bindings: [], sound: bindings }));
  const kept = map.sound ?? [];
  const patchesOf = new SoundLearn().patchesOf(kept);
  const hit = patchesOf.find((p) => p.feature === 'kickHit');
  const kick = patchesOf.find((p) => p.feature === 'kick');
  check('a control bound to a hit comes back from the map file as a hits patch; a trigger on a hit\'s level is dropped',
    kept.length === 3 && kept.some((b) => b.id === 's-4') && hit?.source === 'hits' && hit.depth === 0.4 && kick?.source === 'bands' && !kept.some((b) => b.id === 's-3'),
    `${kept.length} of 4 kept (${kept.map((b) => b.id).join(', ')}); patches ${patchesOf.map((p) => `${p.source}:${p.feature}`).join(', ')}`);
  check('a hit\'s name is not a band\'s, a drum\'s or a trigger\'s (a binding is stored by name alone)',
    HIT_FEATURES.every((f) => !SOURCE_NAMES.includes(f) && !MUSIC_SOURCES.includes(f)));
}

// ── 6. A drum never flashes the lamp ────────────────────────────────────────

console.log('\nA drum on the light');
{
  /*
    Wax Glow is the bulb's drive, and the wax's light goes with it one for one
    (wgsl/plate/wax.ts), so a share of the look's own setting is that share of
    the lamp's light before the picture's own contrast, which steepens it. Read
    on one settled Lava Lamp plate through the display's own shader, up from
    0.75 (2026-12-24): to 0.85 the picture's mean light is 1.26 times, and to 1
    it is 1.67 times.

      RISE   a frame may lift the bulb by at most a fiftieth of where it rests.
             A tungsten lamp's filament takes a tenth of a second or more to
             warm; from 0.75 to 1 in one frame is a third.
      SWING  and a whole hit by at most 15%: the step the picture can take and
             still read as a lamp breathing (0.75 to 0.85 is 13%).
      FLASHES the general flash rule (WCAG 2.3.1) counts pairs of opposed
             changes of a tenth, and allows three in any second. Counted here on
             the bulb itself, at a tenth of its rest, and at every tempo.
  */
  const RISE = 0.02, SWING = 0.15, FLASHES = 3;
  const DRUMS = { kickHit: 'kick', snareHit: 'snare', hatsHit: 'hats' };
  // At 30 frames a second, not 60: a projector on a 30 Hz link shows two of
  // the plate's frames of rise as one step, and so did the wall while a film
  // rendered (2026-12-24: 0.15 s of rise, 1.5% a frame here at 60, was a step of
  // 6.5% in the picture there).
  const HIT_FALL = 0.25, FPS = 30, SECONDS = 6;
  const flashy = [], read = [];
  for (const p of PRESETS) {
    const cords = (p.settings.sceneMappings ?? []).filter((m) => m.source === 'hits' && m.setting === 'waxGlow' && DRUMS[m.feature]);
    if (!cords.length) continue;
    const own = { ...DEFAULT_SETTINGS, ...p.settings, sceneMappings: cords, layerCount: 1 };
    let rise = 0, swing = 0, flashes = 0;
    for (const rate of [1, 2, 3, 4, 5, 6]) for (const strength of [0.4, 0.5, 0.7, 1]) {
      const bay = new PatchBay(own, 1);
      let hit = 0, next = 0.5, prev = own.waxGlow, low = prev, high = prev, dir = 0;
      const turns = [];
      for (let i = 0; i < SECONDS * FPS; i++) {
        hit *= Math.exp(-1 / FPS / HIT_FALL);
        if (i / FPS >= next) { hit = Math.max(hit, strength); next += 1 / rate; }
        bay.fold(own, { ...ctx, hits: { value: (f) => (DRUMS[f] ? hit : 0) } }, 1, (i * 1000) / FPS);
        const v = (bay.out[0] ?? own).waxGlow;
        rise = Math.max(rise, Math.abs(v - prev) / own.waxGlow);
        swing = Math.max(swing, Math.abs(v - own.waxGlow) / own.waxGlow);
        // Opposed changes of a tenth of the rest: the extreme since the last turn, against now.
        low = Math.min(low, v); high = Math.max(high, v);
        const tenth = 0.1 * own.waxGlow;
        if (dir <= 0 && v - low >= tenth) { dir = 1; high = v; turns.push(i / FPS); }
        else if (dir >= 0 && high - v >= tenth) { dir = -1; low = v; turns.push(i / FPS); }
        prev = v;
      }
      for (const t of turns) flashes = Math.max(flashes, turns.filter((u) => u >= t && u < t + 1).length / 2);
    }
    read.push(`${p.id} ${(rise * 100).toFixed(1)}% a frame, ${(swing * 100).toFixed(0)}% a hit, ${flashes} flashes in a second`);
    if (!(rise <= RISE && swing <= SWING && flashes <= FLASHES)) flashy.push(p.id);
  }
  check(`a kick warms the wax's bulb and never steps it (${read.length} looks; at most ${RISE * 100}% of its rest in a frame, ${SWING * 100}% in a hit, ${FLASHES} flashes in a second)`,
    read.length > 0 && flashy.length === 0, read.join('; '));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
