#!/usr/bin/env node
/**
 * Can a show actually be played from this thing?
 *
 *   npm run desk
 *
 * The gate that matters is the first one, and it is about the audience rather
 * than the operator: **changing the look must never cut the plate to black.**
 *
 * `applyPreset` clears every layer and reseeds. While you are building a look
 * that is exactly right — you want the new preset on clean glass. At 11pm,
 * with the plate on a wall behind you, it is a hard cut through near-black in
 * front of a room. So the desk's Go adopts the new dyes without touching the
 * plate and walks the settings across instead.
 *
 * That is a claim about brightness over time, which is measurable. This drives
 * a real fade through the real `blendLooks` and watches what a plate lit by
 * those settings would do — and drives the clearing path the same way as a
 * control. If the control does not fail, the check is measuring nothing.
 *
 * The measure is *sag below both ends*, not darkness. Arriving somewhere
 * dimmer is allowed — Lumia is a nearly clear plate and the closeup shows half
 * of one, both on purpose. What must never happen is the middle of a fade
 * being darker than either end, which is the sag a room reads as a flicker.
 *
 * `lookFade.ts` is pure, so all of this runs here with no DOM and no GPU.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PRESETS } from '../src/presets.ts';
import { DEFAULT_SETTINGS, AUDIO_FEATURES } from '../src/types.ts';
import { controlKindOf, apc40Mk2Map, launchControlXlMap, nanoKontrol2Map, apcMiniMk2Map, LEARNABLE_SETTINGS, soundMappable } from '../src/lib/midi.ts';
import { KNOB_SWEEP, onRing, ringTravel } from '../src/lib/knobDrag.ts';
import { biggestStep, roleCrossingMeasure, roleFadePlateLines } from './deskRoleFade.mjs';
import { withSpinCordOnce } from '../src/lib/musicCords.ts';
import { blendLooks, targetLook, evolvedLook, STRUCTURE, ease, LOOK_BASE, RIG_KEYS, lookOf, lookFadeStep } from '../src/lib/lookFade.ts';
import { allowedModesFor, devicesControl } from '../src/lib/devices.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const look = (id) => {
  const p = PRESETS.find(x => x.id === id);
  if (!p) throw new Error(`no preset ${id}`);
  return targetLook(DEFAULT_SETTINGS, p.settings);
};

/**
 * What the wall shows, roughly: how much dye is on the plate and how hard it
 * is lit. Not the renderer — a stand-in that moves with the things a fade
 * actually changes, so a settings path that dims can be caught without one.
 *
 * Deliberately only the three things that govern how bright the wall is. An
 * earlier version folded in the closeup, on the reasoning that a macro frame
 * shows less plate; that made every fade into a closeup preset look like a
 * 44% dip, when what had actually changed was the framing. A measure that
 * calls a change of subject a loss of light is measuring the wrong thing.
 */
const brightness = (s, dye) => dye * (s.dimmer ?? 1) * (s.saturationBoost ?? 1);

/**
 * Drive a look change and report the stage's brightness each frame.
 *
 * `clearing` is the old path: the plate is wiped, so the dye on it collapses
 * and grows back as the automation re-seeds it. `fading` is the desk's: the
 * dye is never touched, so it stays where it was while the settings travel.
 */
function drive({ from, to, seconds, clearing }) {
  const FPS = 60;
  const frames = Math.max(1, Math.round(seconds * FPS));
  // The first sample is the stage *before* the change is asked for. Both paths
  // need it or they are not comparable: the clearing path's wipe lands on the
  // very first frame after it, so measured from there it looks like a change
  // that merely starts dark and recovers.
  const out = [brightness(from, 1)];
  let dye = 1;                        // the plate as it stands, normalised
  for (let f = 0; f <= frames; f++) {
    const t = f / frames;
    if (clearing) {
      // Wiped at once, then re-seeded: the plate refills over a few seconds.
      dye = f === 0 ? 0.02 : Math.min(1, dye + 0.012);
      out.push(brightness(to, dye));
    } else {
      out.push(brightness(blendLooks(from, to, t), dye));
    }
  }
  return out;
}

// ── 1. The easing is an easing ───────────────────────────────────────
{
  check('a fade starts where it is and ends where it is going',
    ease(0) === 0 && ease(1) === 1);
  check('and does not overshoot in between',
    [0.1, 0.25, 0.5, 0.75, 0.9].every(t => ease(t) >= 0 && ease(t) <= 1));
  const mid = ease(0.5);
  check('and is symmetric about the middle', Math.abs(mid - 0.5) < 1e-9, `${mid}`);
}

// ── 2. A number travels; a blend mode cannot ─────────────────────────
{
  const from = look('classic');
  const to = targetLook(from, PRESETS.find(p => p.id === 'cyberpunk').settings);
  const half = blendLooks(from, to, 0.5);
  const lo = Math.min(from.globalSpeed, to.globalSpeed), hi = Math.max(from.globalSpeed, to.globalSpeed);
  check('a number is somewhere between the two looks',
    half.globalSpeed >= lo && half.globalSpeed <= hi,
    `${from.globalSpeed} → ${half.globalSpeed.toFixed(4)} → ${to.globalSpeed}`);
  check('and arrives exactly', blendLooks(from, to, 1).globalSpeed === to.globalSpeed);
  check('a blend mode is one of the two, never a third',
    [from.blendMode, to.blendMode].includes(half.blendMode), half.blendMode);
  check('the machine keeps its own solver grid',
    blendLooks({ ...from, simResolution: 'auto' }, { ...to, simResolution: 1024 }, 1).simResolution === 'auto');
}

// ── 3. A preset that says nothing gets the base, not the last look ───
{
  const macro = { ...DEFAULT_SETTINGS, macroMode: true, beads: 0.8, fingering: 0.7, camera: 1 };
  const plain = targetLook(macro, PRESETS.find(p => p.id === 'classic').settings);
  check('a macro look does not leave the next one zoomed in', plain.macroMode === false);
  check('and the Fillmore rig does not leak into a plain plate',
    plain.beads === LOOK_BASE.beads && plain.fingering === LOOK_BASE.fingering && plain.camera === LOOK_BASE.camera,
    `beads ${plain.beads}, fingering ${plain.fingering}, camera ${plain.camera}`);
}

// ── 3b. A look is the same look whatever was playing before it ──────
//
// Looks used to be a few changes over whatever was on the plate, so a look's
// dye budget, exposure, lacing or Lumia were the last look's, and the same
// look came out differently on different nights. Every setting now belongs
// either to the room or to the look, and a look is complete.
{
  const unclassified = Object.keys(DEFAULT_SETTINGS).filter(k => !RIG_KEYS.has(k) && !(k in LOOK_BASE));
  check('every setting belongs either to the room or to the look',
    unclassified.length === 0, unclassified.join(', '));
  const both = Object.keys(LOOK_BASE).filter(k => RIG_KEYS.has(k));
  check('and none to both', both.length === 0, both.join(', '));

  const leaks = [];
  for (const a of PRESETS) {
    const afterA = targetLook(DEFAULT_SETTINGS, a.settings);
    for (const b of PRESETS) {
      const viaA = targetLook(afterA, b.settings);
      const fresh = targetLook(DEFAULT_SETTINGS, b.settings);
      for (const k of Object.keys(LOOK_BASE)) {
        if (JSON.stringify(viaA[k]) !== JSON.stringify(fresh[k])) leaks.push(`${b.id}.${k} after ${a.id}`);
      }
    }
  }
  check(`every look comes out the same whatever was playing before it (${PRESETS.length}×${PRESETS.length} pairs)`,
    leaks.length === 0, `${leaks.length} leaks: ${leaks.slice(0, 4).join(', ')}`);
  // The control: the old way, a look laid over whatever was playing.
  let oldLeaks = 0;
  for (const a of PRESETS) {
    const afterA = { ...DEFAULT_SETTINGS, ...a.settings };
    for (const b of PRESETS) {
      const viaA = { ...afterA, ...b.settings }, fresh = { ...DEFAULT_SETTINGS, ...b.settings };
      for (const k of Object.keys(LOOK_BASE)) if (JSON.stringify(viaA[k]) !== JSON.stringify(fresh[k])) oldLeaks++;
    }
  }
  console.log(`     the old way, a look laid over the last one: ${oldLeaks} settings depended on what came before`);
  check('and the old way really did leak', oldLeaks > 0, 'if this passes, the check above is measuring nothing');

  const room = { ...DEFAULT_SETTINGS, sensitivity: 0.9, bassBoost: 2, dimmer: 0.3, markX: 0.2, filmMix: 0.1, scenePeople: false, simResolution: 256 };
  const moved = [];
  for (const p of PRESETS) {
    const t = targetLook(room, p.settings);
    for (const k of RIG_KEYS) if (JSON.stringify(t[k]) !== JSON.stringify(room[k])) moved.push(`${p.id}.${k}`);
  }
  check('and never moves the room: the microphone, the dimmer, the logo, the grid',
    moved.length === 0, moved.slice(0, 4).join(', '));
  const says = PRESETS.flatMap(p => Object.keys(p.settings).filter(k => RIG_KEYS.has(k)).map(k => `${p.id}.${k}`));
  check('no built-in look says anything about the room', says.length === 0, says.join(', '));

  // A saved look from an older build does not mention what was added since.
  const saved = { globalSpeed: 0.05, lacing: 0.4 };
  const worn = { ...DEFAULT_SETTINGS, exposure: 0.9, lumia: 0.8, dyeBudget: 0.2, beads: 0.7 };
  const opened = targetLook(worn, saved);
  const stale = Object.keys(LOOK_BASE).filter(k => !(k in saved) && JSON.stringify(opened[k]) !== JSON.stringify(LOOK_BASE[k]));
  check('a look that does not mention a setting gets the base, not the last look\'s',
    stale.length === 0 && opened.globalSpeed === 0.05 && opened.lacing === 0.4, stale.slice(0, 4).join(', '));

  // The sequencer's stages aim at the same thing.
  const stage = lookOf(PRESETS.find(p => p.id === 'jellyfish-bloom').settings);
  const short = Object.keys(LOOK_BASE).filter(k => !(k in stage));
  check('a sequencer stage that names a look aims at all of it', short.length === 0, short.join(', '));
  const t1 = lookOf({}), t2 = lookOf({});
  t1.audioMappings.velocity = 'none';
  check('and a look edited in place cannot write through into the next',
    t2.audioMappings.velocity === LOOK_BASE.audioMappings.velocity && DEFAULT_SETTINGS.audioMappings.velocity !== 'none');
}

// ── 4. The gate: a look change never darkens the stage ───────────────
//
// Across every pair of presets, not one hand-picked pair — a fade that holds
// up between two calm looks and collapses going into Lumia is not a fade.
{
  const PAIRS = [];
  for (const a of PRESETS) for (const b of PRESETS) if (a.id !== b.id) PAIRS.push([a.id, b.id]);

  const worst = { ratio: Infinity, pair: null };
  for (const [a, b] of PAIRS) {
    const from = look(a);
    const to = targetLook(from, PRESETS.find(p => p.id === b).settings);
    const trace = drive({ from, to, seconds: 2, clearing: false });
    // Against the *darker end*, not the start. Some looks are deliberately
    // dimmer than others and the closeup shows half a plate by design —
    // arriving somewhere darker is the operator's choice. What must not
    // happen is the fade dipping below both ends on the way, which is the
    // sag that reads as a flicker.
    const floor = Math.min(trace[0], trace[trace.length - 1]);
    const dip = Math.min(...trace) / floor;
    if (dip < worst.ratio) { worst.ratio = dip; worst.pair = `${a} → ${b}`; }
  }
  console.log(`     fading: over ${PAIRS.length} preset pairs, the deepest sag below both ends is to ${(worst.ratio * 100).toFixed(1)}% (${worst.pair})`);

  // The control: the same change through the clearing path.
  const from = look('classic');
  const to = targetLook(from, PRESETS.find(p => p.id === 'cyberpunk').settings);
  const cut = drive({ from, to, seconds: 2, clearing: true });
  const cutDip = Math.min(...cut) / Math.min(cut[0], cut[cut.length - 1]);
  console.log(`     clearing: the same change wipes the plate to ${(cutDip * 100).toFixed(0)}% of where it started`);

  check('a faded look change never sags below where it starts or lands',
    worst.ratio >= 0.995, `worst ${(worst.ratio * 100).toFixed(1)}% on ${worst.pair}`);
  check('and the clearing path really does cut to black',
    cutDip < 0.1, `${(cutDip * 100).toFixed(0)}% — if this passes, the check above is measuring nothing`);
}

// ── 5. Nothing is dropped on the way ─────────────────────────────────
{
  const from = look('classic');
  const to = targetLook(from, PRESETS.find(p => p.id === 'poster-1969').settings);
  const missing = Object.keys(to).filter(k => !(k in blendLooks(from, to, 0.5)));
  check('every setting survives a fade', missing.length === 0, missing.join(', '));
  const end = blendLooks(from, to, 1);
  const wrong = Object.keys(to).filter(k => k !== 'simResolution' && JSON.stringify(end[k]) !== JSON.stringify(to[k]));
  check('and the look it lands on is the one that was cued', wrong.length === 0, wrong.slice(0, 6).join(', '));
}

// ── A look change nobody asked for ──────────────────────────────────
//
// A new song changing the look is not the same act as somebody pressing Go.
// Go is a decision — you meant that look, all of it. A song ending is not:
// the plate in front of the room is the one you set up, and it should still
// be that plate afterwards.
//
// The settings with no halfway are what make the difference. A number can
// drift and nobody sees the moment it moved; a second layer cannot arrive
// gradually, so `blendLooks` switches it at a single point in the fade. An
// unattended change that carried those put an LED wheel on the plate
// mid-song, or took one off, or folded the picture into a kaleidoscope —
// and fading cannot soften any of it, because there is nothing between
// `false` and `true` to fade through.
{
  /*
    And a Physics Lens in a fade with a look that has none. Its strength travels and its kind has no halfway, so a
    look of each kind, faded both ways with one of each kind the looks without it carry, must be seen through its own kind all the way.
    Switched at the midpoint, half of each fade was seen through the other look's kind, which is the first on the list.
  */
  const lensed = PRESETS.map((p) => targetLook(DEFAULT_SETTINGS, p.settings)), each = (list) => [...new Map(list.map((s) => [s.physicsLensType, s])).values()], onLens = each(lensed.filter((s) => s.physicsLens > 0.001)), noLens = each(lensed.filter((s) => !(s.physicsLens > 0.001)));
  let wrongLens = 0, lensFrames = 0, arrived = true;
  for (const a of onLens) for (const b of noLens) for (const [from, to] of [[a, b], [b, a]]) {
    for (const t of [0.05, 0.25, 0.49, 0.5, 0.51, 0.75, 0.95]) { const m = blendLooks(from, to, t); lensFrames++; if (m.physicsLens > 0.001 && m.physicsLensType !== a.physicsLensType) wrongLens++; }
    for (const [t, s] of [[0, from], [1, to]]) if (blendLooks(from, to, t).physicsLensType !== s.physicsLensType) arrived = false;
  }
  check('a Physics Lens fades in and out as its own kind, and never as the other look\'s', onLens.length > 8 && noLens.length > 0 && wrongLens === 0 && arrived, `${wrongLens} of ${lensFrames} moments through the wrong lens, ${onLens.length} kinds of lens`);
  const twoLens = onLens.find((s) => s.physicsLensType !== onLens[0].physicsLensType);
  check('and between two lenses the kind changes once, half-way', blendLooks(onLens[0], twoLens, 0.49).physicsLensType === onLens[0].physicsLensType && blendLooks(onLens[0], twoLens, 0.51).physicsLensType === twoLens.physicsLensType, `${onLens[0].physicsLensType} to ${twoLens.physicsLensType}`);

  const keys = [...STRUCTURE];
  check('the structure a song change holds is made of real settings',
    keys.every(k => k in DEFAULT_SETTINGS), keys.filter(k => !(k in DEFAULT_SETTINGS)).join(', ') || keys.join(', '));
  check('and none of it belongs to the room instead',
    keys.every(k => !RIG_KEYS.has(k)), keys.filter(k => RIG_KEYS.has(k)).join(', ') || 'structure and rig are different things');

  /*
    Every look against every other, which is 992 pairs and costs nothing —
    and it has to be every pair, because the question is whether *any* two
    looks differ in a structural setting, and most pairs do not.
  */
  let held = 0, drifted = 0;
  const broke = [];
  const flat = [];
  for (const a of PRESETS) {
    const from = targetLook(DEFAULT_SETTINGS, a.settings);
    for (const b of PRESETS) {
      if (a.id === b.id) continue;
      const to = evolvedLook(from, b.settings);
      // 1. The structure is this plate's, at both ends and everywhere between.
      // The five looks on the way are made once a pair and asked about every key; made again for each key, this loop alone passed five minutes at a hundred looks.
      const mids = [0.25, 0.49, 0.5, 0.51, 0.75].map(t => [t, blendLooks(from, to, t)]);
      for (const k of keys) {
        if (JSON.stringify(to[k]) !== JSON.stringify(from[k])) { broke.push(`${a.id}→${b.id}: ${k}`); continue; }
        held++;
        for (const [t, mid] of mids) {
          if (JSON.stringify(mid[k]) !== JSON.stringify(from[k])) broke.push(`${a.id}→${b.id}: ${k} at t=${t}`);
        }
      }
      // 2. But the look still travels: the character has to arrive.
      if (typeof b.settings.globalSpeed === 'number' && b.settings.globalSpeed !== from.globalSpeed) {
        if (to.globalSpeed === b.settings.globalSpeed) drifted++; else flat.push(`${a.id}→${b.id}`);
      }
    }
  }
  check('a song change never moves one, at either end or halfway through the fade',
    broke.length === 0, broke.length ? `${broke.length} moved, e.g. ${broke.slice(0, 4).join('; ')}`
      : `${held} held across ${PRESETS.length * (PRESETS.length - 1)} pairs, checked at five points in the fade`);
  check('but the look it becomes is still the look it was going to be',
    flat.length === 0 && drifted > 0, flat.length ? `${flat.length} never arrived` : `${drifted} pairs arrive on the new speed`);

  // 3. And the difference is real: pressing Go still takes the whole thing,
  //    or this check is measuring a distinction that does not exist.
  const wheel = PRESETS.find(p => p.settings.ledPlatform === true);
  const bare = PRESETS.find(p => p.settings.ledPlatform === false);
  if (wheel && bare) {
    const from = targetLook(DEFAULT_SETTINGS, bare.settings);
    check('pressing Go still takes the structure with it',
      targetLook(from, wheel.settings).ledPlatform === true && evolvedLook(from, wheel.settings).ledPlatform === false,
      `${bare.id} → ${wheel.id}: Go brings the wheel, a song change does not`);
  } else {
    check('pressing Go still takes the structure with it', false, 'no preset pair to compare');
  }
}

// ── A control drawn as the hardware it is learned to (PLAN.md 8d) ────────
//
// The desk draws a CC on a fader as a slider and one on a knob as a knob. A
// binding only says absolute or relative, so before profiles every absolute
// knob (the APC40's sixteen, the Launch Control XL's twenty-four) drew as a
// fader. On a board this does not know, every CC is a knob (8d-1, the owner
// 2026-11-14: Iridescence on CC 16 of an unprofiled board sat as a slider over
// the Recipe's knobs). The control that keeps the profile honest is the faders
// of the known boards: they must still be sliders, so a rule that made every
// control a knob would fail the lines above it.
{
  const apc = apc40Mk2Map([]);
  const kinds = (map, keys, port) => keys.map(k => controlKindOf(map, k, port));
  // The same controls since the strips (PLAN 30c) moved the settings on them: device knobs
  // (Shift's lamp and lens, bank 3's granulation), track knobs, the cue encoder; track
  // faders, the master and the crossfader.
  const apcKnobs = kinds(apc, ['lightPlay', 'bloom', 'beatSqueeze', 'hueJourney', 'granulation', 'plateTiltY']);
  const apcFaders = kinds(apc, ['audioImpact', 'dyeBudget', 'dimmer', 'plateTiltX']);
  check('the APC40 map\'s device and track knobs, and its cue encoder, draw as knobs', apcKnobs.every(k => k === 'encoder'), apcKnobs.join(' '));
  check('and its track faders, master and crossfader draw as sliders', apcFaders.every(k => k === 'fader'), apcFaders.join(' '));
  const lcxl = kinds(launchControlXlMap(), ['lightPlay', 'bloom', 'lumia', 'dimmer', 'bubbles']);
  check('the Launch Control XL\'s three rows of knobs are knobs, its faders sliders',
    lcxl.slice(0, 3).every(k => k === 'encoder') && lcxl.slice(3).every(k => k === 'fader'), lcxl.join(' '));
  const nano = kinds(nanoKontrol2Map(), ['lightPlay', 'camera', 'audioImpact']);
  check('the nanoKONTROL2\'s knobs are knobs, its faders sliders', nano[0] === 'encoder' && nano[1] === 'encoder' && nano[2] === 'fader', nano.join(' '));
  check('the APC mini\'s faders are sliders', kinds(apcMiniMk2Map([]), ['audioImpact', 'camera']).every(k => k === 'fader'));
  // A map with no device name (made from scratch) takes the board from the port it plays from.
  const bare = { ...apc, device: undefined, name: 'Mine' };
  // From the port: the APC40's track fader is a slider, and with no port to name the board it is a knob.
  check('a map with no device takes its board from the port',
    controlKindOf(bare, 'lightPlay', 'APC40 mkII') === 'encoder' && controlKindOf(bare, 'audioImpact', 'APC40 mkII') === 'fader'
      && controlKindOf(bare, 'audioImpact', null) === 'encoder');
  // An unknown board: absolute CC 16 and a relative CC 17 are both knobs.
  const unknown = { ...apc, device: 'Some Box', bindings: [
    { id: 'a', source: { kind: 'cc', channel: 0, number: 16 }, target: { kind: 'setting', key: 'lightPlay', min: 0, max: 1 }, mode: 'absolute' },
    { id: 'b', source: { kind: 'cc', channel: 0, number: 17 }, target: { kind: 'setting', key: 'bloom', min: 0, max: 1 }, mode: 'relative' },
  ] };
  check('on a board it does not know, an absolute CC is a knob, as an endless encoder is',
    controlKindOf(unknown, 'lightPlay', 'Some Box') === 'encoder' && controlKindOf(unknown, 'bloom', 'Some Box') === 'encoder');
  check('a setting learned to nothing has no kind', controlKindOf(apc, 'vorticityConfinement', 'APC40 mkII') === null);
}

// ── A knob turned round its ring (PLAN.md 8c) ────────────────────────────
//
// On the cap a knob is a vertical drag; on the ring it follows the hand. The
// arithmetic: a quarter turn clockwise is a third of the 270° sweep, the
// other way is the same back, a step across the gap at the bottom is the
// short way round (not a whole turn), and a step at the centre is nothing.
{
  const r = 16;
  const at = (deg) => [Math.cos(deg * Math.PI / 180) * r, Math.sin(deg * Math.PI / 180) * r];
  let t = 0;
  for (let d = 180; d < 270; d += 5) t += ringTravel(at(d), at(d + 5));
  check('a quarter turn clockwise round the ring is a third of the sweep', Math.abs(t - (Math.PI / 2) / KNOB_SWEEP) < 1e-9, t.toFixed(4));
  check('the same turn back is the same travel down', Math.abs(ringTravel(at(270), at(180)) + t) < 1e-9);
  const gap = ringTravel(at(95), at(85));
  check('a step across the bottom is the short way round', Math.abs(gap - (-10 * Math.PI / 180) / KNOB_SWEEP) < 1e-9, gap.toFixed(4));
  check('a step at the centre turns nothing', ringTravel([1, 0], [0, 1]) === 0);
  check('a hold on the ring is the ring, on the cap the cap', onRing(15, 0, 20) && !onRing(8, 6, 20));
}

// ── A look change that does not jump ─────────────────────────────────────
//
// The owner, 2026-10-19: "transitions between presets are also a little jumpy
// here and there". `blendLooks` travels every number and colour, but a patch
// list cannot travel by being switched, and the ferrofluid ring is swapped in
// one frame by the handoff while its amount was mid-blend. This fades every
// ordered pair of looks through the same step the App's timer lays down and
// reads the biggest single tick of each, so a jump is a number.
//
// Control first: the same measure on a list that is switched at the middle (what
// the fade used to do) must read as a jump, or a low number below means nothing.
{
  const N = 30;                     // the shortest fade the desk offers, one second at 33 ms: the steepest ticks
  const SMOOTH_BAR = 1.5 / N;
  const ticks = Array.from({ length: N + 1 }, (_, i) => i / N);
  const goStep = lookFadeStep(false, true);
  const backStep = lookFadeStep(true, true);     // a Back lays the ring through the same handoff
  const plainStep = lookFadeStep(false);
  /** A step's numbers must be numbers: a NaN compares false against every bar below and reads as a pass. */
  const finite = (v, what) => { if (!Number.isFinite(v)) throw new Error(`${what} read ${v}, not a number`); return v; };

  let patchWorst = 0, patchAt = '', patchShare = 0, shareAt = '', crossWorst = 0, crossAt = '', wholeWorst = 0, wholeAt = '', wholeCords = 0, switched = 0, ringNear = 0, ringAt = '', plainNear = 0, plainAt = '';
  const roleCrossing = roleCrossingMeasure();
  let pairs = 0, endsExact = true, evolveLinear = true, peak = 0;
  for (const a of PRESETS) {
    const from = targetLook(DEFAULT_SETTINGS, a.settings);
    for (const b of PRESETS) {
      if (a.id === b.id) continue;
      pairs++;
      const to = targetLook(from, b.settings);
      const go = ticks.map(t => goStep(from, to, t, from));
      for (const s of go) if (!Array.isArray(s.sceneMappings)) throw new Error(`${a.id} → ${b.id}: a step's patch list is ${typeof s.sceneMappings}, not a list`);
      for (const s of go) for (const m of s.sceneMappings) finite(m.depth, `a patch depth on ${a.id} → ${b.id}`);
      const w = biggestStep(go.map(s => s.sceneMappings));
      if (w.worst > patchWorst) { patchWorst = w.worst; patchAt = `${a.id} → ${b.id}`; }
      if (w.share > patchShare) { patchShare = w.share; shareAt = `${a.id} → ${b.id}`; }
      if (w.cross > crossWorst) { crossWorst = w.cross; crossAt = `${w.crossKey} on ${a.id} → ${b.id}`; }
      if (w.whole > wholeWorst) { wholeWorst = w.whole; wholeAt = `${w.wholeKey} on ${a.id} → ${b.id}`; }
      if (w.whole > 0.03) wholeCords++;
      roleCrossing.pair(`${a.id} → ${b.id}`, from, to, go, N);
      // What the fade did before: the whole list at the middle.
      const old = ticks.map(t => (ease(t) >= 0.5 ? to : from).sceneMappings);
      switched = Math.max(switched, biggestStep(old).worst);
      // The ring's drawn amount across the tick before the middle and the tick after
      // it. The fade's value is set on a 33 ms timer and holds to the next tick; the
      // handoff swaps on a render frame timed from a clock that started a moment
      // before the fade's, so the frame that swaps draws whichever tick came last,
      // up to a whole tick away from t = 0.5 either side, and the clock's head start
      // plus React's frame of lag can make that a second tick. Two ticks each way are
      // read, in quarter-tick steps. (Half a tick was tried first and passed a pointed
      // V that drew 0.090 at the swap, one tick out.) The Back is read as well as the Go.
      for (let q = -8; q <= 8; q++) {
        const t = 0.5 + q / (4 * N);
        const dip = Math.max(
          finite(Math.abs(goStep(from, to, t, from).phaseAmount), `the Go's amount on ${a.id} → ${b.id}`),
          finite(Math.abs(backStep(from, to, t, from).phaseAmount), `the Back's amount on ${a.id} → ${b.id}`));
        const line = finite(Math.abs(plainStep(from, to, t, from).phaseAmount), `the straight line on ${a.id} → ${b.id}`);
        if (dip > ringNear) { ringNear = dip; ringAt = `${a.id} → ${b.id}`; }
        if (line > plainNear) { plainNear = line; plainAt = `${a.id} → ${b.id}`; }
      }
      const back = ticks.map(t => backStep(from, to, t, from));
      for (const series of [go, back])
        for (let i = 1; i < series.length; i++) peak = Math.max(peak, Math.abs(series[i].phaseAmount - series[i - 1].phaseAmount));
      if (go[N].phaseAmount !== to.phaseAmount || go[N].sceneMappings !== to.sceneMappings) endsExact = false;
      if (go[0].sceneMappings !== from.sceneMappings && JSON.stringify(go[0].sceneMappings) !== JSON.stringify(from.sceneMappings)) endsExact = false;
      // An unattended change (no handoff) keeps its straight line.
      const mid = plainStep(from, to, 0.4, from).phaseAmount;
      if (mid !== blendLooks(from, to, 0.4).phaseAmount) evolveLinear = false;
    }
  }
  check(`control: a patch list switched at the middle reads as a jump (${switched.toFixed(2)} of a depth in one tick)`, switched >= 0.5, `over ${pairs} pairs`);
  check(`every patch walks the smoothstep: no tick of a one-second change moves one more than 1.5/N of its own travel, on ${pairs} pairs of looks`,
    patchShare <= SMOOTH_BAR + 1e-9, `biggest share ${patchShare.toFixed(4)} of the bar's ${SMOOTH_BAR.toFixed(4)} (${shareAt})`);
  check(`no patch moves more than 0.03 of a depth in one tick of a one-second change, on ${pairs} pairs of looks, but a whole music cord with none to cross`,
    crossWorst <= 0.03, `biggest ${crossWorst.toFixed(3)} (${crossAt})`);
  check(`and that whole cord moves no more than one whole cord can (1.5/N = ${SMOOTH_BAR.toFixed(3)} of a depth a tick)`,
    wholeWorst <= SMOOTH_BAR + 1e-9,
    `biggest ${wholeWorst.toFixed(3)} (${wholeAt}); ${wholeCords} pairs fade one in or out over 0.03`);
  roleCrossing.lines(check);
  check(`control: the ferrofluid amount on a straight line is still ${plainNear.toFixed(2)} at the swap (${plainAt})`, plainNear >= 0.2);
  check(`the ferrofluid amount drawn anywhere within two ticks either side of the ring's swap is under 0.01 on all ${pairs} pairs (a Go, a Back and Send to wall)`,
    ringNear <= 0.01, `worst ${ringNear.toFixed(3)} (${ringAt}); the straight line left ${plainNear.toFixed(2)}`);
  check('and the dip does not lurch: the amount moves at most 0.15 in one tick on the way down and up', peak <= 0.15, `biggest ${peak.toFixed(3)}`);
  check('the change still ends on the new look exactly (the amount, and the patch list itself)', endsExact);
  check('an unattended change (a new song, Lucky: no handoff) keeps its amount on a straight line', evolveLinear);
  roleFadePlateLines({ check, goStep });
  const c = look('classic'), hand = { ...c, phaseAmount: 0.33 };
  // Only a Back is told which keys a hand holds (`revertLook` passes the dimmer), and the
  // ring's amount is one a hand can hold, so the Back is what is driven here. Without the
  // hold the dip is the computed 0.6 · (ease(0.75) − 0.6) / 0.4; with it, the hand's 0.33.
  const held = backStep(c, { ...c, phaseAmount: 0.6 }, 0.75, hand, ['phaseAmount']);
  const dipped = backStep(c, { ...c, phaseAmount: 0.6 }, 0.75, hand);
  const wantDip = 0.6 * (ease(0.75) - 0.6) / 0.4;
  check('a hand on the ferrofluid slider during the change is not dipped over', held.phaseAmount === 0.33 && Math.abs(dipped.phaseAmount - wantDip) < 1e-9,
    `held ${held.phaseAmount}, the same tick without the hand ${dipped.phaseAmount.toFixed(4)} (computed ${wantDip.toFixed(4)})`);
}

// ── The rotation route crossfades too (PLAN 28j-5) ───────────────────────
//
// One sound feature turns the layers. A name cannot travel, so until 28j-5 the
// fade switched it whole at the middle: a look leaving 'bass' for 'none' turned
// with the bass for half a second and then not at all in one tick, a visible
// lurch in the plate's spin. Since 38x-2 the motor reads the `role: 'spin'`
// cord and never `audioMappings.rotation`: a Go between two bands lays
// `readingFade` on the cord (departing weighed 1 − k, arriving k), and a Go to
// or from none fades the cord's depth, which scales the band's push. That
// reading lives in the frame, which needs the engine
// and a GPU to run; the weights and the formula are mirrored here from it, and
// the source is read below so that if the frame's formula changes this check
// says it is measuring a stale copy rather than passing on one.
//
// Control first: the same weights read off a route switched at ease(t) ≥ 0.5,
// what the fade did before, must read a whole weight in one tick.
{
  const N = 30;
  const ticks = Array.from({ length: N + 1 }, (_, i) => i / N);
  const goStep = lookFadeStep(false, true);
  // The features a route can name, from the type itself, so a feature added there is held here too.
  const FEATURES = AUDIO_FEATURES.filter(f => f !== 'none');
  // A name this copy does not know would add a weight nobody counts and read as no change: refuse it.
  const known = (f) => { if (f !== 'none' && !FEATURES.includes(f)) throw new Error(`rotation route ${f} is not an audio feature`); return f; };
  const spinOf = (s) => (s.sceneMappings ?? []).filter((m) => m.role === 'spin');
  /** Each feature's weight in the rotation, as house.ts reads the spin cord: its reading's share times its depth. */
  const weights = (s) => {
    const w = Object.fromEntries(FEATURES.map(f => [f, 0]));
    const cords = spinOf(s);
    // The frame reads the first and no other: a second one laid by a fade would be a band the plate drops.
    if (cords.length > 1) throw new Error(`${cords.length} spin cords on one plate`);
    const c = cords[0];
    if (!c || !(c.depth > 0)) return w;
    const fade = c.readingFade;
    const k = fade ? (fade.k < 0 ? 0 : fade.k > 1 ? 1 : fade.k) : 1;
    if (!Number.isFinite(k)) throw new Error(`readingFade.k read ${fade.k}, not a number`);
    const add = (r, share) => { if ((r.source ?? 'sound') === 'sound' && known(r.feature) !== 'none') w[r.feature] += share * c.depth; };
    if (fade) add(fade.from, 1 - k);
    add(fade ? fade.to : c, k);
    return w;
  };
  /** house.ts's rotationMod for these weights, on a frame where every feature reads `val[f]`. */
  const rotationMod = (w, val, layerFeature) => {
    let sum = 0, total = 0;
    for (const f of FEATURES) { sum += w[f] * val[f]; total += w[f]; }
    return total > 0 ? sum * 0.04 + total * layerFeature * 0.03 : 0;
  };
  // Frames to read the turn on: every feature loud; then each feature alone loud with the
  // rest silent, the layer's own feature loud or silent. A step that a loud departing
  // feature and a silent arriving one would show is the steepest, and it is among these.
  const frames = [{ val: Object.fromEntries(FEATURES.map(f => [f, 1])), layer: 1 }];
  for (const f of FEATURES) for (const layer of [0, 1]) frames.push({ val: Object.fromEntries(FEATURES.map(g => [g, g === f ? 1 : 0])), layer });
  const steps = (series) => {
    let weight = 0, mod = 0;
    for (let i = 1; i < series.length; i++) {
      const a = weights(series[i - 1]), b = weights(series[i]);
      for (const f of FEATURES) weight = Math.max(weight, Math.abs(b[f] - a[f]));
      for (const fr of frames) mod = Math.max(mod, Math.abs(rotationMod(b, fr.val, fr.layer) - rotationMod(a, fr.val, fr.layer)));
    }
    return { weight, mod };
  };

  // Every ordered pair of different routes (56), laid on one look. Not pairs of presets:
  // every preset today sets rotation 'none' (counted 2026-12-19), so the changes this
  // fade meets come from the owner's own looks and the lucky roll (lucky.ts
  // randomFeature), which can land on any feature.
  const base = look('classic');
  const routes = AUDIO_FEATURES.flatMap(r1 => AUDIO_FEATURES.filter(r2 => r2 !== r1).map(r2 => [r1, r2]));
  // Each end is wired as the app wires a look: the route's cord laid for a band, none for none.
  const bare = (base.sceneMappings ?? []).filter((m) => m.role !== 'spin');
  const wired = (rotation) => withSpinCordOnce({ ...base, audioMappings: { ...base.audioMappings, rotation }, sceneMappings: bare });
  const pairs = routes.map(([r1, r2]) => [`${r1} → ${r2}`, wired(r1), wired(r2), r1, r2]);

  let worstW = 0, worstMod = 0, worstAt = '', oldW = 0, oldMod = 0, endsExact = true, faded = true, endsAt = '';
  for (const [name, from, to, r1, r2] of pairs) {
    const go = ticks.map(t => goStep(from, to, t, from));
    const s = steps(go);
    if (s.weight > worstW || s.mod > worstMod) worstAt = name;
    worstW = Math.max(worstW, s.weight); worstMod = Math.max(worstMod, s.mod);
    const o = steps(ticks.map(t => (ease(t) >= 0.5 ? to : from)));
    oldW = Math.max(oldW, o.weight); oldMod = Math.max(oldMod, o.mod);
    // The ends are the looks themselves, with no fade left on them.
    const cords = (x) => JSON.stringify(spinOf(x).filter((m) => m.depth > 0));
    if (cords(go[0]) !== cords(from) || cords(go[N]) !== cords(to)) { endsExact = false; endsAt = name; }
    // Inside the fade both routes are carried: a tick a little past the middle has
    // weight on each end (a route switched at 0.5 would have it on one only).
    const mid = weights(go[Math.round(N * 0.6)]);
    if ((r1 !== 'none' && !(mid[r1] > 0)) || (r2 !== 'none' && !(mid[r2] > 0))) faded = false;
  }
  // The bars. A one-second fade is 30 ticks because the look fade steps every 33 ms
  // (useLookFades.ts, showInterval(…, 33, …)); smoothstep's steepest tick over N is
  // 1.5/N (0.0499 at 30), so a weight may move 1.5/N a tick and no more. The turn a
  // route drives is at most 0.04 + 0.03 per unit of weight (house.ts), so the fade's
  // steepest turn is 0.07 × 1.5/N = 0.0035; the bar is 0.006, under a tenth of the
  // switch's 0.07, so a route that jumps even a tenth of the way in one tick is red.
  const W_BAR = 1.5 / N, MOD_BAR = 0.006;
  check(`control: a rotation route switched at the middle moves a whole weight in one tick (${oldW.toFixed(3)}) and the turn ${oldMod.toFixed(5)}`,
    oldW >= 0.99 && oldMod >= 0.05, `over ${pairs.length} changes`);
  check(`no feature's weight in the rotation moves more than ${W_BAR.toFixed(3)} in one tick of a one-second change (${pairs.length} pairs of routes)`,
    !(worstW > W_BAR), `biggest ${worstW.toFixed(4)} (${worstAt})`);
  check(`and the turn it drives moves under ${MOD_BAR} in one tick`, !(worstMod >= MOD_BAR), `biggest ${worstMod.toFixed(5)}, switched ${oldMod.toFixed(5)}`);
  check('inside the change both routes are carried, departing and arriving', faded);
  check('the change starts and ends on the looks\' own routes exactly, with no fade left on them', endsExact, endsAt);
  // The frame's reading, as mirrored above. If house.ts reads the fade another way
  // this copy is stale and the lines above measure nothing: say so. This is a read of
  // the source, not of a frame: what it does not hold is the road from the fade to the
  // frame. A path that cleaned the fade's ticks and dropped `readingFade` from the
  // cord would bring the jump back with every line here green. The real reading is the plate's turn across a bass → none
  // Go on the Mac (docs/plan/needs/28j-5-rotation-fade-plate.md).
  const house = readFileSync(join(process.cwd(), 'src/engine/frame/house.ts'), 'utf8');
  check('the frame still reads the route as mirrored here (weights 1 − k and k, then 0.04 and 0.03)',
    house.includes('const fade = spinCord.readingFade;')
      && house.includes('spinScale = spinDepth;')
      && house.includes('(0.3 + audioDepth * 26) * spinScale;')
      && house.includes("const wFrom = fade && fromSrc === 'sound' && fromFeat !== 'none' ? 1 - fk : 0;")
      && house.includes("const wTo = toSrc === 'sound' && toFeat !== 'none' ? fk : 0;")
      && house.includes('rotationMod = (wFrom * fromVal + wTo * toVal) * 0.04 + totalW * layerFeature * 0.03;'));
}

// ── Desk brightness belongs to the room, not to a look (PLAN 55-16) ──
// Desk brightness dims the desk's and the phone's chrome in a dark room and
// never the plate. Three ways it could stop being the room's: a look or a
// song's look change carries a saved desk level and lights the desk back up
// mid-show (it must be a rig key, kept by a Go), a sound or LFO patch dims
// the controls on the beat (it must not be sound-mappable), or a MIDI fader
// cannot reach it (it must be learnable over its whole range). Each is read
// through the function the app calls, not by looking the key up in a list,
// so a key left in the list but no longer honoured goes red too.
{
  const dark = { ...look('classic'), deskBrightness: 0.3 };
  const cyber = PRESETS.find(p => p.id === 'cyberpunk').settings;
  const arrived = targetLook(dark, { ...cyber, deskBrightness: 1 });
  check('a Go to a look that saved a bright desk leaves a dimmed desk dim',
    arrived.deskBrightness === 0.3, `${arrived.deskBrightness}`);
  const mid = blendLooks(dark, arrived, 0.5);
  check('and the desk does not brighten halfway through the fade', mid.deskBrightness === 0.3, `${mid.deskBrightness}`);
  check('it is the room\'s (RIG_KEYS), with the lens and the grid', RIG_KEYS.has('deskBrightness'));
  check('no sound or LFO patch can dim the desk on the beat', !soundMappable('deskBrightness'));
  const learn = LEARNABLE_SETTINGS.find(s => s.key === 'deskBrightness');
  check('a MIDI fader can learn it, 25% to 100%, the default at the top',
    learn && learn.min === 0.25 && learn.max === 1 && DEFAULT_SETTINGS.deskBrightness === 1,
    learn ? `${learn.min}..${learn.max}, default ${DEFAULT_SETTINGS.deskBrightness}` : 'not learnable');
}

// ── Gadgets: exact relay messages and modes (PLAN 61a-6) ──
{
  const sent = [];
  const state = { on: false, asks: [{ id: 'a1', code: '0421', name: '<b>Lamp</b>', wants: 'play', made: { by: 'M' } }], devices: [{ id: 'k3v9', name: 'Strip', mode: 'listen', wants: 'listen', connected: true }] };
  const c = devicesControl(state, (m) => sent.push(JSON.stringify(m)));
  c.setOn(true); c.setOn(false); c.allow('a1', 'listen'); c.allow('a1', 'play'); c.refuse('a1'); c.setMode('k3v9', 'play'); c.setMode('k3v9', 'listen'); c.forget('k3v9');
  const want = [
    '{"type":"devices-on","on":true}', '{"type":"devices-on","on":false}',
    '{"type":"device-allow","id":"a1","mode":"listen"}', '{"type":"device-allow","id":"a1","mode":"play"}',
    '{"type":"device-refuse","id":"a1"}', '{"type":"device-mode","id":"k3v9","mode":"play"}',
    '{"type":"device-mode","id":"k3v9","mode":"listen"}', '{"type":"device-forget","id":"k3v9"}',
  ];
  check('gadgets: each press sends the exact contract message', sent.join('|') === want.join('|'), sent.join('|'));
  check('gadgets: a listen-only ask offers Listen alone and keeps a leading-zero code',
    allowedModesFor('listen').join() === 'listen' && allowedModesFor('play').join() === 'listen,play' && c.asks[0].code === '0421',
    `${allowedModesFor('listen').join()} / ${allowedModesFor('play').join()} / ${c.asks[0].code}`);
}

console.log('');
const failed = checks.filter(c => !c.ok);
console.log(`${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
