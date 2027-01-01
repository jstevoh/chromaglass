#!/usr/bin/env node
/**
 * The music's hands as cords (PLAN 38v-1; `npm run musiccords`, node only,
 * about a second).
 *
 * Until 2026-11-21 the frame loop played the music with a block of hands of
 * its own (a pulse of dye and heat, the glass pressed, a bloom and a dose on
 * every kick, a stream on the mids, sparks on the treble, a swell on the
 * energy), under Sound Drive and on no patch bay. They are cords now
 * (lib/musicCords.ts), played by the hands (lib/areaCords.ts). This holds:
 *
 *  1. The block is gone: the loop calls none of its hands' code (the bloom's
 *     thrower, the hands' scale, the press's depth) and reads no route of
 *     `audioMappings` but the plate spin's.
 *  2. Pulled cords lay nothing: every look's cords with its music's ones
 *     taken out, played by the real hands under loud music and kicks, lay no
 *     dye, heat, drop, dose or press more than under silence; with them in,
 *     loud music lays dye and silence lays none.
 *  3. As hard as the block: each hand's cord, laid on a plate look (Classic)
 *     and played at a fixed reading at Sound Drive's 1x, pours within a
 *     tenth of what the block's own arithmetic poured a second (the pulse,
 *     the stream, the swell), a kick within a tenth of the bloom's dye, and
 *     the press asks the depth the bass's hand did at its ceiling.
 *  4. Harder: Sound Drive at 1 pours 2.2x its 0.45 (musicHands), and each
 *     cord turned to depth 1 pours twice its laid 0.5, so a hand can go past
 *     the block's reach.
 *  5. Every look the music plays carries its hands, by its own wiring: a
 *     pulse and its heat where its Density route reads something, a press
 *     where Velocity does, the bloom, the stream, the swell, a bottle where
 *     Color does, in every area they pour in; each rides Sound Drive; on a
 *     look with Sound Drive at 0 (Lava Lamp) they are laid and silent, and
 *     pour once it is turned up. A look saved before gains them once, and a
 *     sanitised look keeps them, fields and all.
 *  6. (In 5's block.) 7. A master turned down shrinks each kick's bloom:
 *     at Kick Bloom 0.2, Sound Drive 0.1 or a breakdown's passage of 0.4,
 *     every kick still lets a slug go, and at Kick Bloom 0.2 it is a fifth
 *     of the size. With the masters inside the reading the gate compared
 *     them against its 0.3 threshold, and Kick Bloom under about 0.3 let no
 *     kick through (the review of 38v-1).
 *  9. Soap Film's bead rims hold still under a beat (59-2b): a bead's rim is
 *     drawn at min(1, 2 x Oil Beads), so a sound cord on Oil Beads darkens
 *     every rim on the plate at once. Kicks, hats and a pad at 120 bpm go
 *     through the real ear and patch bay; the rims' swing on the beat is 0,
 *     and with the old level cord put back it is not (the control). No
 *     built-in look rides Oil Beads on the sound.
 * 10. The palm on the clap (59-38). Galaxy and Stardust Collapse carry a
 *     second palm, on the snare, where the bass's palm is. Palms on one spot
 *     add: what a cord lays is a push, the depths are summed, and the gap
 *     closes the sum as a squeeze film does, so a clap in a loud bar brings
 *     the glass down further than either palm alone. When only the deepest palm counted (the
 *     control, worked here from the two depths) a clap of 0.7 under a full
 *     bass moved the glass nothing. A lone palm lays its own depth as it
 *     did, an idle second palm changes nothing, palms in two places are
 *     still one hand, and the clap's palm is off the glass between claps.
 */
import { readFileSync } from 'node:fs';
import { frameLoopSource } from './frameloop-source.mjs';
import { AreaHands, plateArea, PRESS_DEPTH, PRESS_MAX } from '../src/lib/areaCords.ts';
import { stampedDepth } from '../src/lib/sheet.ts';
import { cordReading, PatchBay } from '../src/lib/sceneMap.ts';
import { songAudioTrack } from '../src/lib/songTrack.ts';
import { stream } from '../src/lib/rng.ts';
import { isMusicCord, setMasters, withMusicCordsOnce, withBeatHandsOnce, kickSqueeze, musicCordsFor, musicRouteOf, withMusicRoute, NEW_LOOK, STREAM_SHARE, PULSE_SHARE, PRESS_ATTACK_S, PRESS_RELEASE_S } from '../src/lib/musicCords.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESETS as SHELF } from '../src/presets.ts';
import { HELD_PRESETS } from '../src/lib/lavaHold.ts';
import { blendLooks } from '../src/lib/lookFade.ts';
import { PRESS_ONLY, POURS } from '../src/presetsBeat.ts';
import { PRESET_AREAS, areaFamily } from '../src/lib/plateAreas.ts';
import { BASS_PRESS } from '../src/lib/squish.ts';
import { sanitizePatch } from '../src/lib/sanitizeSettings.ts';

// The looks kept aside too (the old Galaxy, which Howlround and Scan Relief are made from, and any on hold): they are still laid.
const PRESETS = [...SHELF, ...HELD_PRESETS];

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};
const f3 = (x) => (Number.isFinite(x) ? x.toFixed(3) : String(x));

const LOUD = { bass: 90, mid: 85, treble: 80, volume: 90, energy: 0.8, timbre: 60, complexity: 60, features: { bands: new Array(8).fill(0.8) } };
const QUIET = { bass: 0, mid: 0, treble: 0, volume: 0, energy: 0, timbre: 0, complexity: 0, features: { bands: new Array(8).fill(0) } };

/**
 * Play `cords` on the real hands for `seconds` at sixty steps a second: the
 * sound `sound`, a kick hit of `kick` every half second (0 for none), Sound
 * Drive `drive` at the passage's loudness `passage`, Kick Bloom `bloom`.
 * Returns what reached the sink, how many kicks let a slug go (`slugs`) and
 * what each step laid, where and from which bottle (`trace`). `hands` is a fresh AreaHands
 * unless one is handed in, as a render reuses the visualizer's.
 */
function play(cords, { sound = LOUD, kick = 0.8, snare = 0, snareOn = 15, drive = 0.45, seconds = 4, areas = null, dyes = 5, bloom = 1, passage = 1, hands = new AreaHands() } = {}) {
  const plate = plateArea(dyes);
  // presses: the glass's depth each step; pressNearKick / pressMoved: how far it moved in all, and within 0.3 s after a kick (PLAN 57-1).
  const got = { dye: 0, drop: 0, slug: 0, heat: 0, paddle: 0, liquid: 0, dose: 0, press: 0, pressSpot: '', slugs: 0, trace: [], presses: [], pressMoved: 0, pressNearKick: 0, slugNearKick: 0 };
  let lastPress = 0;
  let slugStep = false, laid = '';
  // What each step laid, where and in which bottle, for a check that two plays are one (8).
  const at = (what, x, y, a) => { laid += `${what}${Math.round(x)},${Math.round(y)}:${a.toFixed(6)};`; };
  const sink = {
    heat(x, y, k) { got.heat += Math.abs(k); at('h', x, y, k); },
    dye(x, y, a) { got.dye += a; at('d', x, y, a); },
    paddle(x, y) { got.paddle++; at('p', x, y, 0); },
    liquid(x, y) { got.liquid++; at('l', x, y, 0); },
    drop(x, y, a, c, slug) { if (slug) { got.slug += a; slugStep = true; } else got.drop += a; at(slug ? 's' : 'o', x, y, a); },
    dose(x, y) { got.dose++; at('q', x, y, 0); },
  };
  const masters = setMasters({}, { audioImpact: drive, kickBloom: bloom }, { passage });
  let n = 0;
  for (let step = 0; step < seconds * 60; step++) {
    // A kick on the beat (every half second) and, given one, a snare on the off-beat a quarter second later (`snareOn` steps before the next kick; 0 puts it on the kick).
    const v = kick > 0 && step % 30 < 3 ? kick : 0;
    const sv = snare > 0 && (step + snareOn) % 30 < 3 ? snare : 0;
    const ctx = { sound, shape: null, room: null, film: null, hits: { value: (f) => (f === 'kickHit' ? v : f === 'snareHit' ? sv : f === 'anyHit' ? Math.max(v, sv) : 0) }, roomImpact: 0, filmImpact: 0, soundImpact: 1, shapeImpact: 1, masters };
    hands.step(cords, areas, (m, band) => cordReading(ctx, m, 0, band), 1 / 60, plate, masters);
    slugStep = false;
    hands.lay(sink, 192, 1 / 60, (a, k) => { laid += `b${k};`; return { r: 1, g: 1, b: 1 }; }, 0, { pace: 1, dice: () => ((n = (n + 0.618034) % 1)), plate });
    const nearKick = kick > 0 && step % 30 < 18;
    if (slugStep) { got.slugs++; if (nearKick) got.slugNearKick++; }
    const pd = hands.pressAt ? hands.pressAt.depth : 0;
    // Where the hand was when it pressed deepest (the first such step), with how deep: a palm in the wrong place presses the wrong liquid.
    if (pd > got.press) { got.press = pd; got.pressSpot = `${hands.pressAt.x},${hands.pressAt.y},${hands.pressAt.r}`; }
    got.presses.push(pd);
    got.pressMoved += Math.abs(pd - lastPress);
    if (nearKick) got.pressNearKick += Math.abs(pd - lastPress);
    lastPress = pd;
    got.trace.push(laid); laid = '';
  }
  return got;
}
const total = (g) => g.dye + g.drop + g.slug + g.heat + g.liquid + g.dose + g.press + g.paddle;
/*
  The hands as laid on a look with Classic's wiring (bass on the press and the
  pulse, no colour route), the reference the sections below play. It was
  Classic itself until PLAN 57-2 gave Classic the squeeze alone (its pours
  plugged in at 0, presetsBeat.ts), so a look's own choices are kept out of
  what is checked here: these are the hands every look is laid with.
*/
const REF = { audioMappings: { velocity: 'bass', density: 'bass', color: 'none', rotation: 'none' } };
REF.sceneMappings = musicCordsFor(REF, null);

// ── 1. The block is gone ──
{
  const vis = frameLoopSource();   // the music's hands are in src/engine/frame/step.ts since PLAN 50c-7b
  const gone = ['throwKickBloom(', 'musicHands(', 'bassPressFor(', 'audioMappings.density', 'audioMappings.velocity', 'audioMappings.color', 'treble01 * 1.1'];
  const left = gone.filter(s => vis.includes(s));
  check('the frame loop has none of the music\'s own hands (bloom, scale, press depth, the three routes, sparks)', left.length === 0, left.join(', ') || 'none left');
}

// ── 2. Pulled cords lay nothing ──
{
  const loudOver = [];
  let looks = 0;
  for (const p of PRESETS) {
    const all = p.settings.sceneMappings ?? [];
    if (!all.some(isMusicCord)) continue;
    looks++;
    // Only the hands: the setting cords (the look's answers to the drums, the stir) are folded by the bay, not laid here.
    const pulled = all.filter(m => !isMusicCord(m));
    const areas = PRESET_AREAS[p.id] ?? null;
    const loud = play(pulled, { areas }), quiet = play(pulled, { sound: QUIET, kick: 0, areas });
    const wired = play(all, { areas }), still = play(all, { sound: QUIET, kick: 0, areas });
    // The look's own drum cords may lay in its areas; the music's hands are what must be gone. So: the pulled set lays nothing on the plate.
    const plateOnly = pulled.filter(m => m.area === undefined);
    const plateLoud = total(play(plateOnly, { areas }));
    if (plateLoud > 0 || total(quiet) > 0 || !(total(wired) > total(loud)) || total(still) > 0) loudOver.push(`${p.id} ${f3(plateLoud)} ${f3(total(wired))}/${f3(total(loud))} ${f3(total(still))}`);
  }
  check('with the music\'s cords pulled, loud music and kicks lay nothing on the plate; with them in it lays more, and silence nothing',
    looks >= 30 && loudOver.length === 0, loudOver.join('; ') || `${looks} looks`);
}

// ── 3. On the beat, as hard as the block (PLAN 57-1) ──
{
  /*
    Until PLAN 57-1 the press, the pulse, the stream and the swell were the old
    block's hands, held to its arithmetic: each followed its level. The reel
    "Ways the music moves the liquid" (34a-9) found the looks barely tracked
    the beat, and why: a hand that follows a level makes motion off the beat
    (lib/musicCords.ts says why in the liquid's terms). Now the pulse lands
    on the route's onset and the roaming pours feed at STREAM_SHARE of the
    block's. The press went back to following the level on every look (PLAN
    57-12: the MacBook Pro's films read it on the beat, since a kick's bass
    jumps and dies with each kick), and only the seven once-silent looks
    press with the squeeze on the kick (`kickSqueeze`, presetsBeat.ts). What
    is held: the level's press is as deep as the block's at a loud bass; the
    squeeze comes down as deep as the block's ceiling, but only on a hit,
    within its attack, and is up again within its release; its whole travel
    is in the 0.3 s after a kick; a loud bar with no kick holds the squeeze
    nothing down and squirts nothing; the pulse pours only on kicks; the
    stream and swell are STREAM_SHARE of the block's within a tenth; the
    bloom is the block's.
  */
  const cords = REF.sceneMappings.filter(isMusicCord);
  const role = (r) => cords.filter(m => m.role === r);
  const per = (g, s) => (g.drop + g.slug) / s;
  const S = 4;
  const stream = per(play(role('stream'), { kick: 0, seconds: S }), S), streamOld = 60 * 0.06 * Math.min(1, LOUD.mid / 70) * STREAM_SHARE;
  const swell = per(play(role('swell'), { kick: 0, seconds: S }), S), swellOld = 60 * 0.06 * LOUD.energy * STREAM_SHARE;
  const K = 200;
  const bloom = play(role('bloom'), { sound: QUIET, kick: 0.8, seconds: K / 2 }).slug / K, bloomOld = 8 * 0.915 * 0.8;
  const near = (a, b) => Math.abs(a / b - 1) < 0.1;
  check('the stream and swell feed at STREAM_SHARE of the block\'s pour and the kick\'s bloom is the block\'s, within a tenth',
    near(stream, streamOld) && near(swell, swellOld) && near(bloom, bloomOld),
    `stream ${f3(stream)}/${f3(streamOld)}, swell ${f3(swell)}/${f3(swellOld)}, bloom ${f3(bloom)}/${f3(bloomOld)}`);

  const levelPress = play(role('press'), { sound: { ...LOUD, bass: 100 }, kick: 0 }).press;
  check('every look\'s press follows the bass and at a loud bass presses as deep as the block did (PLAN 57-12)',
    role('press').length === 1 && role('press')[0].mode === 'follow' && role('press')[0].source === 'sound' && near(levelPress, BASS_PRESS),
    `press ${f3(levelPress)}/${f3(BASS_PRESS)} on ${role('press')[0]?.source}.${role('press')[0]?.feature} (${role('press')[0]?.mode})`);
  const squeeze = [kickSqueeze('bass', false)];
  const loudNoKick = play([...squeeze, ...role('pulse')], { sound: { ...LOUD, bass: 100 }, kick: 0 });
  const kicked = play(squeeze, { sound: { ...LOUD, bass: 100 }, kick: 1, seconds: 4 });
  // A kick at step 0 of each half second, 3 steps long: the glass is down by step 3 (the attack is 0.05 s) and up again by 0.05 + 0.25 s.
  const p = kicked.presses, beats = [];
  for (let b = 30; b + 30 <= p.length; b += 30) beats.push(p.slice(b, b + 30));
  const downIn = beats.every(w => Math.max(...w.slice(0, 4)) >= 0.95 * kicked.press);
  const upBy = beats.every(w => w[Math.ceil(60 * (0.05 + PRESS_RELEASE_S)) + 1] === 0);
  const share = kicked.pressNearKick / Math.max(1e-9, kicked.pressMoved);
  check('the once-silent looks\' squeeze lands on the kick: as deep as the block\'s ceiling, down within its attack and up within its release, all its travel within 0.3 s of a kick, and a loud bar with no kick holds nothing down',
    near(kicked.press, BASS_PRESS) && downIn && upBy && share > 0.99 && loudNoKick.press === 0 && PRESS_ATTACK_S <= 0.05,
    `peak ${f3(kicked.press)}/${f3(BASS_PRESS)}, down ${downIn}, up ${upBy}, ${f3(share)} of its travel by the kick, loud bar ${f3(loudNoKick.press)}`);
  const pulsed = play(role('pulse'), { sound: { ...LOUD, bass: 100 }, kick: 1, seconds: 4 });
  check('the pulse squirts on the kick and only there: a loud bar with no kick pours nothing',
    loudNoKick.drop + loudNoKick.slug === 0 && pulsed.slugs >= 7 && pulsed.slugNearKick === pulsed.slugs && pulsed.drop === 0,
    `loud bar ${f3(loudNoKick.drop + loudNoKick.slug)}, ${pulsed.slugs} squirts, ${pulsed.slugNearKick} by a kick`);

  // A squeeze on the mids lands on the snare; a look whose routes read the mids presses on their level and pulses on the snare; the desk reads each route back, and moving it moves the hand.
  const midLook = musicCordsFor({ audioMappings: { density: 'mid', velocity: 'mid', color: 'treble', rotation: 'none' } }, null);
  const midSqueeze = [kickSqueeze('mid', false)];
  const onSnare = play(midSqueeze, { kick: 0, snare: 1 }).press, onKick = play(midSqueeze, { kick: 1, snare: 0 }).press;
  const moved = withMusicRoute({ sceneMappings: midLook }, 'velocity', 'bass', null);
  const movedPulse = withMusicRoute({ sceneMappings: midLook }, 'density', 'bass', null);
  check('a squeeze on the mids presses on the snare and not the kick; a mid look presses on the mids\' level and pulses on the snare, the desk reads both back as mid, and moved to bass they read the bass and land on the kick',
    onSnare > 0 && onKick === 0 && midLook.find(m => m.role === 'press').feature === 'mid' && midLook.find(m => m.role === 'pulse').feature === 'snareHit'
      && musicRouteOf(midLook, 'velocity') === 'mid' && musicRouteOf(midLook, 'density') === 'mid'
      && musicRouteOf(moved, 'velocity') === 'bass' && moved.find(m => m.role === 'press').feature === 'bass' && movedPulse.find(m => m.role === 'pulse').feature === 'kickHit',
    `snare ${f3(onSnare)}, kick ${f3(onKick)}, reads ${musicRouteOf(midLook, 'velocity')}/${musicRouteOf(midLook, 'density')} → ${musicRouteOf(moved, 'velocity')}`);

  // A look saved with the old hands is moved onto the beat once, keeping how far the owner turned each.
  const oldHands = [
    { source: 'sound', feature: 'bass', setting: 'areaPress', depth: 0.7, mode: 'follow', masters: ['audioImpact'], role: 'press', size: 0.3 },
    { source: 'sound', feature: 'mid', setting: 'areaPour', depth: 0.2, mode: 'follow', masters: ['audioImpact'], role: 'pulse', volume: 0.6, size: 0.12 },
    { source: 'sound', feature: 'mid', setting: 'areaPour', depth: 0.5, mode: 'follow', masters: ['audioImpact'], role: 'stream', volume: 1.44 },
  ];
  const once = withBeatHandsOnce({ sceneMappings: oldHands }), twice = withBeatHandsOnce(once);
  const [pr, pu, st] = once.sceneMappings;
  check('a look saved with hands that followed a level has its pulse moved onto the beat once and its press left on the level, each hand keeping its turn',
    pr.source === 'sound' && pr.feature === 'bass' && pr.mode === 'follow' && pr.depth === 0.7 && pr.size === 0.3
      && pu.feature === 'snareHit' && Math.abs(pu.depth - 0.2 * PULSE_SHARE) < 1e-9 && pu.volume === 0.6 && Math.abs(st.depth - 0.5 * STREAM_SHARE) < 1e-9
      && JSON.stringify(twice) === JSON.stringify(once),
    `press ${pr.source}.${pr.feature} ${pr.depth}, pulse ${pu.feature} ${pu.depth}, stream ${f3(st.depth)}; twice the same ${JSON.stringify(twice) === JSON.stringify(once)}`);
  // ── 4. Harder ──
  const at = (drive) => play(cords, { drive, seconds: 2 });
  const lo = at(0.45), hi = at(1);
  // Twice each cord's laid depth (each was 0.5 until PLAN 57-1 laid the stream and swell at STREAM_SHARE of it, so "depth 1" was "twice").
  const deep = play(cords.map(m => (m.role === 'bottle' ? m : { ...m, depth: 2 * m.depth })), { seconds: 2 });
  const sum = (g) => g.drop + g.slug;
  check('Sound Drive at 1 pours 2.2x its 0.45 and every cord at twice its laid depth twice as much, and presses deeper',
    Math.abs(sum(hi) / sum(lo) - 1 / 0.45) < 0.05 && Math.abs(sum(deep) / sum(lo) - 2) < 0.05 && deep.press > lo.press * 1.9 && PRESS_DEPTH === 2 * BASS_PRESS,
    `x${f3(sum(hi) / sum(lo))} at Sound Drive 1, x${f3(sum(deep) / sum(lo))} at twice the depth, press ${f3(deep.press)} against ${f3(lo.press)}`);
}

// ── 5. Every look carries its hands ──
{
  const bad = [];
  let looks = 0, none = 0;
  for (const p of PRESETS) {
    const s = p.settings, maps = s.sceneMappings ?? [];
    const music = maps.filter(isMusicCord);
    // Laid whatever Sound Drive is (38v-1): at 0 they are there to turn up, and silent.
    if (!((s.audioImpact ?? 0.45) > 0.01)) {
      none++;
      const quiet = total(play(music, { drive: s.audioImpact ?? 0, areas: PRESET_AREAS[p.id] ?? null, seconds: 1 }));
      const up = total(play(music, { drive: 0.45, areas: PRESET_AREAS[p.id] ?? null, seconds: 1 }));
      if (!music.some(m => m.role === 'pulse' || m.role === 'stream') || quiet > 0 || !(up > 0)) bad.push(`${p.id} at Sound Drive 0: ${music.length} cords, ${f3(quiet)} laid, ${f3(up)} turned up`);
      continue;
    }
    looks++;
    const am = s.audioMappings ?? {};
    const has = (r) => music.some(m => m.role === r);
    const want = { pulse: (am.density ?? 'bass') !== 'none', heat: (am.density ?? 'bass') !== 'none', press: (am.velocity ?? 'bass') !== 'none', bloom: true, stream: true, swell: true, bottle: (am.color ?? 'treble') !== 'none' };
    // The looks that press on the kick and pour nothing (PLAN 57-2, presetsBeat.ts): the press, and none of the pours.
    if (PRESS_ONLY[p.id] !== undefined) { for (const r of POURS) want[r] = false; want.press = true; }
    // Their press is the squeeze on the kick; every other look's follows its route's level (PLAN 57-12).
    const pressOf = music.find(m => m.role === 'press');
    if (pressOf && (PRESS_ONLY[p.id] !== undefined) !== (pressOf.source === 'hits' && pressOf.mode === 'gate')) bad.push(`${p.id} press ${pressOf.source}.${pressOf.feature} (${pressOf.mode})`);
    for (const [r, w] of Object.entries(want)) if (has(r) !== w) bad.push(`${p.id} ${r} ${has(r) ? 'present' : 'missing'}`);
    if (!music.filter(m => m.role !== 'bottle').every(m => m.masters?.includes('audioImpact'))) bad.push(`${p.id}: a hand off Sound Drive`);
    if (maps.length > 32) bad.push(`${p.id}: ${maps.length} cords, over the 32 a saved look keeps`);
    /*
      On a look with areas the Color route turns the bottle in every area the
      music pours in that has a choice of bottles: played by the real hands,
      quiet treble picks the first and loud another, through the one
      whole-plate Bottle cord (AreaHands.picked), unless the area has a
      Bottle cord of its own (Poster's note).
    */
    const areas = PRESET_AREAS[p.id];
    if (areas && want.bottle) {
      const hue = music.filter(m => m.role === 'bottle');
      const own = new Set(maps.filter(m => m.setting === 'areaHue' && m.area !== undefined).map(m => m.area));
      const pours = [...new Set(music.filter(m => m.setting === 'areaPour' && m.area !== undefined).map(m => m.area))]
        .filter(a => areaFamily(areas[a]).length > 1 && !own.has(a));
      const pick = (level) => { const h = new AreaHands(); h.step(hue, areas, () => level, 1 / 60, plateArea(5)); return pours.map(a => h.picked(a, areas[a])); };
      const lo = pick(0.02), hi = pick(1);
      pours.forEach((a, i) => { if (!(lo[i] === 0 && hi[i] > 0)) bad.push(`${p.id} area ${a}: bottle ${lo[i]} quiet, ${hi[i]} loud`); });
    }
  }
  /*
    Silent at Sound Drive 0 and there to turn up: on every shipped look at 0
    (none since PLAN 57-2 gave the seven their squeeze), and always on the
    reference hands at 0, so the rule is played whether or not a look ships
    silent.
  */
  {
    const quiet = total(play(REF.sceneMappings, { drive: 0, seconds: 1 })), up = total(play(REF.sceneMappings, { drive: 0.45, seconds: 1 }));
    if (quiet > 0 || !(up > 0)) bad.push(`the hands at Sound Drive 0: ${f3(quiet)} laid, ${f3(up)} turned up`);
  }
  check('every look carries its hands by its own wiring, each on Sound Drive, a bottle in each area they pour in; silent where Sound Drive is 0, and there to turn up',
    looks >= 30 && bad.length === 0, bad.join('; ') || `${looks} looks, ${none} at 0, and the hands at 0 silent`);

  const old = { audioImpact: 0.6, audioMappings: { velocity: 'bass', density: 'mid', color: 'none', rotation: 'none' }, sceneMappings: [{ source: 'sound', feature: 'mid', setting: 'turbulenceScale', depth: 0.3 }] };
  const once = withMusicCordsOnce(old), twice = withMusicCordsOnce(once);
  const kept = sanitizePatch({ sceneMappings: musicCordsFor(REF, null) }).sceneMappings ?? [];
  const sent = musicCordsFor(REF, null);
  check('a look saved before gains its hands once, and a sanitised look keeps every hand and its fields',
    once.sceneMappings.length === 1 + musicCordsFor(old, null).length && twice.sceneMappings.length === once.sceneMappings.length
      && kept.length === sent.length && JSON.stringify(kept) === JSON.stringify(sent),
    `${old.sceneMappings.length} → ${once.sceneMappings.length} → ${twice.sceneMappings.length}; sanitised ${kept.length} of ${sent.length}`);
}

// ── 6b. New Look starts from the defaults with the music's hands (App.tsx newLook; `npm run panel` reads that it uses NEW_LOOK) ──
{
  const { sceneMappings: got, ...rest } = NEW_LOOK, { sceneMappings: _d, ...base } = DEFAULT_SETTINGS;
  const want = musicCordsFor(DEFAULT_SETTINGS, null);
  check('a new look is the defaults with the music\'s hands on them, and nothing else changed',
    JSON.stringify(rest) === JSON.stringify(base) && want.length >= 6 && JSON.stringify(got) === JSON.stringify([...(DEFAULT_SETTINGS.sceneMappings ?? []), ...want]),
    `${got?.length ?? 0} cords, ${want.length} the music's`);
}

// ── 7. A master turned down shrinks each kick's bloom; it never lifts the gate over the kicks ──
{
  const bloomCord = REF.sceneMappings.filter(m => m.role === 'bloom');
  const K = 40, S = K / 2;
  const full = play(bloomCord, { sound: QUIET, seconds: S }), low = play(bloomCord, { sound: QUIET, seconds: S, bloom: 0.2 });
  const soft = play(bloomCord, { sound: QUIET, seconds: S, drive: 0.1 }), lull = play(bloomCord, { sound: QUIET, seconds: S, passage: 0.4 });
  const ratio = low.slug / full.slug;
  check('at Kick Bloom 0.2, Sound Drive 0.1 or a breakdown every kick still blooms, Kick Bloom 0.2 a fifth as big',
    full.slugs === K && low.slugs === K && soft.slugs === K && lull.slugs === K && Math.abs(ratio - 0.2) < 0.02,
    `kicks that bloomed ${full.slugs}, ${low.slugs}, ${soft.slugs}, ${lull.slugs} of ${K}; x${f3(ratio)} at 0.2`);
}

// ── 7b. A kick's dose of the bottle's own liquid lands in one of that kick's drops, and never kick after kick on one spot ──
/*
  Every slug doses its bottle's own liquid, and the dose went to the hand's
  exact middle whatever the slug's drops did (found 2026-12-26 in Lava Pop).
  Water carries no dye by design (`pourTint`), so forty kicks were forty discs
  of clear liquid on one cell, pushing the dye off it. Measured on every hand the music has at the middle, the
  pulse's one drop as well as the bloom's eight, and both in one look: two
  hands that share a kick must not share a spot either.

  Two readings, because either alone can pass on the fault. The dose is IN a
  drop (within a cell), which a dose thrown anywhere at all would fail; and of
  the kicks' doses no more than a quarter may cover any one cell, which a dose
  that follows a drop that never moves would fail. `DOSE_R` is the disc a dose
  lays: water's 3 cells of 128 (bottles.ts), at the 192 these hands play on.
*/
{
  const K = 40, DOSE_R = 3 * 192 / 128;
  const spots = (step, what) => [...step.matchAll(new RegExp(`(?:^|;)${what}(-?\\d+),(-?\\d+):`, 'g'))].map(m => [+m[1], +m[2]]);
  for (const [name, roles] of [['the pulse', ['pulse']], ['the bloom', ['bloom']], ['the two together', ['pulse', 'bloom']]]) {
    const cords = REF.sceneMappings.filter(m => roles.includes(m.role));
    const got = play(cords, { seconds: K / 2 });
    const doses = [];
    let dry = 0;
    for (const step of got.trace) {
      const drops = spots(step, 's');
      for (const q of spots(step, 'q')) {
        doses.push(q);
        if (!drops.some(d => Math.hypot(d[0] - q[0], d[1] - q[1]) <= 1)) dry++;
      }
    }
    // The cell the most doses cover: always one a dose was laid on or beside, so the doses' own neighbourhoods are all there is to search.
    let worst = 0;
    for (const [qx, qy] of doses) for (let y = qy - 4; y <= qy + 4; y++) for (let x = qx - 4; x <= qx + 4; x++) {
      let c = 0;
      for (const [px, py] of doses) if (Math.hypot(px - x, py - y) <= DOSE_R) c++;
      if (c > worst) worst = c;
    }
    check(`${name}: each kick's dose lands in one of its own drops, and no cell is under more than a quarter of them`,
      cords.length === roles.length && doses.length === K * roles.length && dry === 0 && worst <= doses.length / 4,
      `${cords.length} cords, ${doses.length} doses in ${K} kicks, ${dry} outside every drop, ${worst} over the worst cell`);
  }
}

// ── 8. A render forgets the hands: the same song twice lays the same, step for step ──
{
  /*
    The render's own check (`npm run render-app`, the Mac's) found two renders
    of one seed differing from the first frame: the hands' gates and bottle
    walk were the live show's. The render lays its plate through
    resetPlateClocks, which must forget them. This plays Classic's hands on
    one AreaHands as the show and then as two renders, each after `forget`;
    and once more without it, the control, which has to differ for the check
    to mean anything.
  */
  const cords = REF.sceneMappings.filter(isMusicCord);
  const hands = new AreaHands();
  play(cords, { hands, seconds: 1.3 });
  hands.forget();
  const first = play(cords, { hands, seconds: 2 }).trace;
  hands.forget();
  const second = play(cords, { hands, seconds: 2 }).trace;
  const fresh = play(cords, { seconds: 2 }).trace;
  const carried = play(cords, { hands, seconds: 2 }).trace;
  const steps = (a, b) => a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0);
  // resetPlateClocks moved to src/engine/clocks.ts (PLAN 50c-5), so this reads the loop's
  // source wherever it lives (frameloop-source.mjs) and slices the function from its
  // declaration to the line that hands it back, the end it has there. A marker not found
  // leaves the slice empty, and the check red, rather than reading the whole file.
  const vis = frameLoopSource();
  const from = vis.indexOf('const resetPlateClocks');
  const to = vis.indexOf('return { resetStamps, resetPlateClocks }', from);
  const clocks = from >= 0 && to > from ? vis.slice(from, to) : '';
  const forgets = clocks.includes('areaHandsRef.current.forget()');
  check('a render forgets the hands: the same song twice lays the same, step for step, and the show\'s gates left on would not',
    steps(first, second) === 0 && steps(first, fresh) === 0 && steps(first, carried) > 0 && forgets,
    `${steps(first, second)} and ${steps(first, fresh)} of ${first.length} steps differ after forget, ${steps(first, carried)} without it; resetPlateClocks ${forgets ? 'forgets them' : 'DOES NOT forget them'}`);
}

// ── 9. Soap Film's bead rims hold still under a beat (59-2b) ──
{
  const SR = 44100, FPS = 60, SECS = 12, LEAD = 4;
  const pcm = new Float32Array(SR * SECS), noise = stream('musiccords.rims').float;
  for (let i = 0; i < pcm.length; i++) {
    const t = i / SR, k = t % 0.5, h = t % 0.25;
    pcm[i] = 0.6 * Math.sin(2 * Math.PI * 55 * k) * Math.exp(-k / 0.12) + 0.12 * (noise() * 2 - 1) * Math.exp(-h / 0.03)
      + 0.03 * (Math.sin(2 * Math.PI * 220 * t) + Math.sin(2 * Math.PI * 331 * t));
  }
  const frames = songAudioTrack(pcm, SR, FPS);
  /** The rims' darkness each frame: its mean, and the travel within a beat, averaged over the beats after the lead. */
  const rims = (settings) => {
    const bay = new PatchBay(settings, 1), ink = [];
    for (let i = 0; i < SECS * FPS && i < frames.length; i++) {
      bay.fold(settings, { room: null, film: null, sound: frames[i], shape: null, hits: null, roomImpact: 1, filmImpact: 1, soundImpact: 1, shapeImpact: 1 }, 1, i * 1000 / FPS);
      if (i >= LEAD * FPS) ink.push(Math.min(1, 2 * (bay.global.beads ?? 0)));
    }
    let swing = 0, n = 0;
    for (let b = 0; b + 30 <= ink.length; b += 30, n++) { const w = ink.slice(b, b + 30); swing += Math.max(...w) - Math.min(...w); }
    return { mean: ink.reduce((a, v) => a + v, 0) / Math.max(1, ink.length), swing: swing / Math.max(1, n), n };
  };
  const full = (p) => ({ ...DEFAULT_SETTINGS, ...p.settings });
  const soap = full(PRESETS.find(p => p.id === 'soap-film'));
  const now = rims(soap);
  const was = rims({ ...soap, beads: DEFAULT_SETTINGS.beads, sceneMappings: [...soap.sceneMappings, { source: 'bands', feature: 'level', setting: 'beads', depth: 0.2 }] });
  check('Soap Film\'s bead rims hold still under a beat, and with a level cord on Oil Beads they would not',
    now.n >= 10 && now.mean > 0.1 && now.swing === 0 && was.swing > 0.05,
    `rim darkness ${f3(now.mean)}, swing a beat ${f3(now.swing)}; with the old cord ${f3(was.mean)}, swing ${f3(was.swing)}`);
  // Five more built-in looks carried the same cord. No look on the shelf may: Oil Beads is how dark every rim is, not how many there are.
  const swings = PRESETS.map(p => ({ id: p.id, ...rims(full(p)) })).filter(r => !(r.swing < 1e-9));
  const corded = PRESETS.filter(p => (p.settings.sceneMappings ?? []).some(m => m.setting === 'beads')).map(p => p.id);
  check('and on no built-in look does a sound cord ride Oil Beads', PRESETS.length >= 30 && !swings.length && !corded.length,
    [...swings.map(r => `${r.id} swings ${f3(r.swing)}`), ...corded.map(id => `${id} is corded`)].join('; ') || `${PRESETS.length} looks`);
}

// ── 10. The palm on the clap (PLAN 59-38) ──
{
  const FULL = { ...LOUD, bass: 100 };
  const palms = (id) => {
    const maps = PRESETS.find(p => p.id === id).settings.sceneMappings ?? [];
    return { bass: maps.filter(m => m.role === 'press'), clap: maps.filter(m => !m.role && m.setting === 'areaPress' && m.feature === 'snareHit') };
  };
  const laid = ['galaxy', 'stardust-collapse'].map(id => ({ id, ...palms(id) }));
  // One spot: no area, no roam, the same reach. Anywhere else the two are one hand, the deeper, and the clap's is lost under a loud bass.
  const oneSpot = laid.every(l => l.bass.length === 1 && l.clap.length === 1 && l.clap[0].source === 'hits' && l.clap[0].mode === 'gate'
    && l.clap[0].area === undefined && l.bass[0].area === undefined && !l.clap[0].wander && !l.bass[0].wander && l.clap[0].size === l.bass[0].size
    && l.clap[0].masters?.includes('audioImpact'));
  check('Galaxy and Stardust Collapse each carry one palm on the clap, gated on the snare, under Sound Drive, on the spot the bass\'s palm presses',
    oneSpot, laid.map(l => `${l.id}: ${l.clap.length} on the clap, reach ${l.clap[0]?.size} against the bass's ${l.bass[0]?.size}`).join('; '));

  // The lines below play the palm the look carries; without it the line above has said so.
  if (oneSpot) {
    const { bass, clap } = laid[0];
    const alone = play(bass, { sound: FULL, kick: 0 }), idle = play([...bass, ...clap], { sound: FULL, kick: 0 });
    const lone = play(clap, { sound: QUIET, kick: 0, snare: 1 }).press;
    check('a lone palm lays its own depth and an idle second palm changes nothing, step for step',
      alone.presses.length === 240 && alone.presses.every((d, i) => d === idle.presses[i]) && alone.press > 0 && lone === PRESS_DEPTH * clap[0].depth,
      `the bass alone ${f3(alone.press)}, the same with the clap's palm idle; the clap alone ${f3(lone)}/${f3(PRESS_DEPTH * clap[0].depth)}`);

    /*
      A clap of 0.7 (a middling hit) and one of 1 under a full bass, and a clap of 0.7 landing on the
      kick, as most dance music has it. What a cord lays is a push, and pushes add: the depths are
      summed here, and the gap closes the sum as a squeeze film does (lib/sheet.ts `stampedDepth`,
      the stamp's own law), so the glass ends further down than under either palm and less far than
      the two palms' closings added. Counting the film here as well would lay less than the sum.
    */
    const sum = (...depths) => Math.min(PRESS_MAX, depths.reduce((t, d) => t + d, 0));
    const met = [0.7, 1].map(hit => {
      const both = play([...bass, ...clap], { sound: FULL, kick: 0, snare: hit }), own = PRESS_DEPTH * clap[0].depth * hit;
      return { hit, both: both.press, at: both.pressSpot, own, sum: sum(alone.press, own), deepest: Math.max(alone.press, own) };
    });
    const onKick = play([...bass, ...clap], { sound: FULL, kick: 1, snare: 0.7, snareOn: 0 }).press;
    check('palms on one spot add: a clap under a full bass lays the two depths summed, in the place the bass\'s palm presses, and so does a clap that lands on a kick; the gap then closes further than under either palm and less far than their two closings added',
      met.every(m => Math.abs(m.both - m.sum) < 1e-12 && m.both > m.deepest * 1.3 && m.at === alone.pressSpot
        && stampedDepth(m.both) > stampedDepth(m.deepest) && stampedDepth(m.both) < stampedDepth(alone.press) + stampedDepth(m.own))
        && alone.pressSpot !== '' && met[0].deepest === alone.press && Math.abs(onKick - met[0].both) < 1e-12,
      met.map(m => `clap ${m.hit}: ${f3(alone.press)} + ${m.own.toFixed(4)} = ${m.both.toFixed(4)} laid, the gap closed ${stampedDepth(m.both).toFixed(4)} (the deeper palm alone ${stampedDepth(m.deepest).toFixed(4)}, the two closings added ${(stampedDepth(alone.press) + stampedDepth(m.own)).toFixed(4)})`).join('; ') + `; on a kick ${onKick.toFixed(4)}; at ${met[0].at}`);

    // Pressed as hard as they go (depth 1, Sound Drive 1) the two sum past PRESS_MAX, and the hand stops there as one palm does.
    const hard = { sound: FULL, kick: 0, drive: 1 }, deepBass = { ...bass[0], depth: 1 }, deepClap = { ...clap[0], depth: 1 };
    const bassHard = play([deepBass], hard).press, clapHard = play([deepClap], { ...hard, sound: QUIET, snare: 1 }).press, bothHard = play([deepBass, deepClap], { ...hard, snare: 1 }).press;
    // A third palm on the spot is a third push, and a palm already at the most a hand presses is never made shallower by a second.
    const third = play([...bass, ...clap, ...clap], { sound: FULL, kick: 0, snare: 1 }).press;
    const past = { ...bass[0], depth: 4, gain: 4 }, pastOne = play([past], hard), pastAlone = pastOne.press, pastBoth = [[past, deepClap], [deepClap, past]].map(list => play(list, { ...hard, snare: 1 }));
    check('two palms pressed as hard as they go stop at the most one hand presses, where their depths summed are past it; a third palm is a third push; and a palm already at that most is never made shallower by a second, step for step, whichever comes first in the list',
      bassHard + clapHard > PRESS_MAX && bothHard === PRESS_MAX && bothHard > Math.max(bassHard, clapHard)
        && Math.abs(third - sum(alone.press, met[1].own, met[1].own)) < 1e-12 && third > met[1].both && third < PRESS_MAX
        && pastAlone === PRESS_MAX && pastBoth.every(g => g.press === PRESS_MAX && g.presses.every((d, i) => d >= pastOne.presses[i])),
      `${bassHard.toFixed(4)} and ${clapHard.toFixed(4)} lay ${bothHard.toFixed(4)}, the most a hand presses (${PRESS_MAX}); summed ${(bassHard + clapHard).toFixed(4)}; three palms ${third.toFixed(4)} against two ${met[1].both.toFixed(4)}; one at ${pastAlone.toFixed(4)} with a second ${pastBoth.map(g => g.press.toFixed(4)).join(' and ')}`);

    /*
      Two places. A palm a fifth as wide at the same middle; one as wide at another middle, across
      the plate and up it (two areas alike but for where they are); the deeper palm first in the
      list and last. One hand, the deeper palm's, where that palm is.
    */
    const small = { ...clap[0], size: 0.2 }, smallAlone = play([small], { sound: QUIET, kick: 0, snare: 1 });
    const narrow = [[...bass, small], [small, ...bass]].map(list => play(list, { sound: FULL, kick: 0, snare: 1 }));
    const pairs = [['x', 0.3, 0.7], ['y', 0.3, 0.7]].map(([axis, a, b]) => {
      const twins = [a, b].map(v => ({ ...plateArea(5), [axis]: v, r: 0.2 })), shallow = { ...bass[0], area: 0 }, deep = { ...clap[0], area: 1 };
      const on = (list, o) => play(list, { kick: 0, areas: twins, ...o });
      const shallowAlone = on([shallow], { sound: FULL }), deepAlone = on([deep], { sound: QUIET, snare: 1 });
      return { axis, shallowAlone, deepAlone, both: [[shallow, deep], [deep, shallow]].map(list => on(list, { sound: FULL, snare: 1 })) };
    });
    check('palms in two places are still one hand, the deeper, and it is where the deeper palm is: a palm a fifth as wide at the same middle, and one as wide at another middle across the plate or up it, whichever comes first in the list',
      narrow.every(n => n.press === Math.max(alone.press, smallAlone.press) && n.pressSpot === smallAlone.pressSpot) && smallAlone.press > alone.press && smallAlone.pressSpot !== alone.pressSpot
        && pairs.every(p => p.deepAlone.press > p.shallowAlone.press && p.shallowAlone.press > 0 && p.deepAlone.pressSpot !== p.shallowAlone.pressSpot
          && p.both.every(b => b.press === p.deepAlone.press && b.pressSpot === p.deepAlone.pressSpot)),
      `narrower ${narrow[0].press.toFixed(4)} = max(${alone.press.toFixed(4)}, ${smallAlone.press.toFixed(4)}) at ${narrow[0].pressSpot}; ` + pairs.map(p => `apart along ${p.axis} ${p.both[0].press.toFixed(4)} at ${p.both[0].pressSpot} (the other at ${p.shallowAlone.pressSpot})`).join('; '));

    // A palm somewhere else between the two, and before them both: the two on one spot still add. (One slot for spots would fail the second; forgetting a spot once another is seen, the first.)
    const away = { ...bass[0], size: 0.2, depth: 0.05 };
    const between = play([...bass, away, ...clap], { sound: FULL, kick: 0, snare: 1 }), before = play([away, ...bass, ...clap], { sound: FULL, kick: 0, snare: 1 });
    check('two palms on one spot add whatever else is on the glass: a third palm in another place between them in the list, or before them both',
      [between, before].every(g => Math.abs(g.press - met[1].both) < 1e-12 && g.pressSpot === alone.pressSpot) && play([away], { sound: FULL, kick: 0 }).press > 0,
      `between ${between.press.toFixed(4)}, before ${before.press.toFixed(4)}, the two alone ${met[1].both.toFixed(4)}`);

    // A snare at step 15 of each half second, 3 steps long: down by its attack, up by its release after the hit, and nothing held when no snare plays.
    const tapped = play(clap, { sound: QUIET, kick: 1, snare: 1 }), p = tapped.presses, beats = [];
    for (let b = 15; b + 30 <= p.length; b += 30) beats.push(p.slice(b, b + 30));
    const down = beats.every(w => Math.max(...w.slice(0, 4)) >= 0.95 * tapped.press);
    const up = beats.every(w => w[Math.ceil(60 * (0.05 + clap[0].release)) + 1] === 0);
    const noSnare = play(clap, { sound: FULL, kick: 1, snare: 0 }).press;
    check('the clap\'s palm comes down on the snare and is off the glass before the next one, and kicks and a loud bass alone never move it',
      beats.length >= 7 && down && up && noSnare === 0, `${beats.length} claps, down ${down}, up ${up}, a loud bar of kicks ${f3(noSnare)}`);
  }

  /*
    A look change, which the same rule reaches (the pre-push review's count: 698 of the 4,422 ordered
    pairs of looks that are neither Galaxy nor Stardust Collapse). The fade lays both looks' palms at
    once, the old one's depth falling as the new one's rises, and where one palm is gated on the kick
    and the other follows the bass they are two cords on one spot (lib/lookFade.ts pairs a role's cords
    only when their modes match). When the deeper won, the glass let up in the middle of the fade to
    half of either look's own press; summed, it is held through the fade as either look holds it.
    Only palms that stay on the one spot are asked: Lava Pop's snare leans somewhere else each time
    (presetsCrowd.ts, 38h-16al), so it is a third palm in another place, which the lines above cover.
  */
  {
    const look = id => PRESETS.find(p => p.id === id).settings, own = s => (s.sceneMappings ?? []).filter(m => m.setting === 'areaPress' && !m.wander);
    const from = look('classic'), to = look('comet'), loud = { sound: FULL, kick: 1 };
    const ends = [play(own(from), loud).press, play(own(to), loud).press];
    const mid = [0.25, 0.5, 0.75].map(t => { const cords = own(blendLooks(from, to, t)); return { t, n: cords.length, press: play(cords, loud).press, deepest: Math.max(...cords.map(c => play([c], loud).press)) }; });
    check('through a look change two looks\' palms on one spot hold the glass as either look does, where the deeper alone let it up halfway in the middle of the fade (Classic to Comet, a kick palm into a bass palm)',
      own(from)[0]?.mode !== own(to)[0]?.mode && mid.every(m => m.n === 2 && m.press > m.deepest && m.press <= Math.max(...ends) * 1.001 && m.press >= Math.min(...ends) * 0.9) && mid[1].deepest < 0.6 * Math.min(...ends),
      `the looks alone ${ends.map(f3).join(' and ')}; ` + mid.map(m => `at ${m.t} of the fade ${m.press.toFixed(4)} (the deeper alone ${m.deepest.toFixed(4)})`).join(', '));
  }
}

// ── 11. Saffron Lace's palm on the kick (59-38c) ──
{
  const FULL = { ...LOUD, bass: 100 };
  const maps = (id) => PRESETS.find(p => p.id === id).settings.sceneMappings ?? [];
  const press = (id) => maps(id).filter(m => m.role === 'press');
  const own = (id) => maps(id).filter(m => !m.role && m.setting === 'areaPress');
  const [bass] = press('saffron-lace'), palm = own('saffron-lace');
  const soap = PRESET_AREAS['saffron-lace'].findIndex(a => a.liquid === 'soap');
  // Same area, same reach, no roam: that is one spot, so the two pushes add (lib/areaCords.ts). Anywhere else the deeper would hide the other.
  const oneSpot = press('saffron-lace').length === 1 && palm.length === 1 && palm[0].source === 'hits' && palm[0].feature === 'kickHit' && palm[0].mode === 'gate'
    && soap >= 0 && palm[0].area === soap && bass.area === soap && palm[0].size === bass.size && !palm[0].wander && !bass.wander && palm[0].masters?.includes('audioImpact');
  check('Saffron Lace carries one palm on the kick, gated, under Sound Drive, on the spot in the soap pool that the bass\'s palm presses',
    oneSpot, `${palm.length} of its own, area ${palm[0]?.area} reach ${palm[0]?.size} against the bass's area ${bass?.area} reach ${bass?.size}`);

  if (oneSpot) {
    const on = (list, o) => play(list, { areas: PRESET_AREAS['saffron-lace'], ...o });
    const alone = on([bass], { sound: FULL, kick: 0 }), lone = on(palm, { sound: QUIET, kick: 1 }), both = on([bass, ...palm], { sound: FULL, kick: 1 });
    const sum = Math.min(PRESS_MAX, alone.press + lone.press);
    check('and on a kick under a full bass the glass is pushed by the two summed, further than the bass\'s palm alone took it, in the same place',
      alone.press > 0 && lone.press === PRESS_DEPTH * palm[0].depth && Math.abs(both.press - sum) < 1e-12 && both.press > alone.press * 1.3
        && both.pressSpot === alone.pressSpot && alone.pressSpot !== '',
      `${alone.press.toFixed(4)} + ${lone.press.toFixed(4)} = ${both.press.toFixed(4)} at ${both.pressSpot}`);
  }

  /*
    The two looks copied from it. Lace Mandala's music press is already a kick palm on that spot, so
    the house look's would be a second one, seen eight times in the mirror; Slit Gate takes none of a
    look's own hits. A look takes a palm only where its own film shows it.
  */
  const copies = ['lace-mandala', 'slit-gate'].map(id => ({ id, own: own(id).length, press: press(id).length }));
  check('Lace Mandala and Slit Gate, copied from Saffron Lace, do not take its palm: each keeps the music\'s one press and no other',
    copies.every(c => c.own === 0 && c.press === 1), copies.map(c => `${c.id}: ${c.press} music press, ${c.own} of its own`).join('; '));
}

const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
