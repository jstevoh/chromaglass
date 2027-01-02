/**
 * Three look faults of the first week of 2027, each held by a measure and
 * each with its fault written back as the control (PLAN 50l-4;
 * `npm run lookfaults`, or one with `-- --part=sidelight|lattice|lens`).
 *
 * The week's preset work was judged by eye on one Mac and landed with no
 * check of its own, so the same faults could come back in the next retune.
 * These three are numbers a look's own settings give, with no plate drawn:
 * the shaders' share of the week is `npm run shaderfaults`, the slit-scan
 * film's `npm run slitfine`.
 *
 * sidelight. What was reported: Stardust Collapse, a look of ultramarine,
 * teal and magenta, was lit from the side in amber, and had Amber among its
 * dyes, so it read brown. Its retune named no side lamp, so the lamp it
 * turned on kept the default hue (30 degrees). It now asks for 215 degrees,
 * and its dyes are five cool ones (src/presetsRetune.ts, src/presetPlate.ts).
 * The two were mended together, so on today's tree the fault put back is the
 * amber lamp over the cool dyes (the mutant), and the control here is what it
 * had in full: the amber lamp and the six dyes with Amber among them.
 *   0. the look's side lamp is on, so its colour is seen;
 *   1. the lamp is blue: blue is the most of its three parts, and there is
 *      more than 8 times as much of it as red (22 times today, which is as
 *      blue as this gel lets a lamp be; a green lamp at 140 degrees has 4.5
 *      times and a violet one at 270 has 3, and neither is what was chosen);
 *   2. none of the look's dyes is between orange and yellow (a hue of 15 to
 *      75 degrees);
 *   3. the control: the same two measures on the lamp at the default hue and
 *      on the dyes the look had before both fail.
 *
 * lattice. What was reported: Magnetic Lattice stood its ferrofluid in full
 * spikes under its magnets from the first frame, which the plate draws as a
 * white flare over the Faraday lattice the look is named for. Its magnets
 * were at 0.68 and 0.20 up, a field 8.5 times the spikes' onset; they are
 * now at 0.52 and 0.38 up (src/presetsPhysics.ts). The measure is the
 * solver's own (spikesOnAxis, src/gpu/wgsl/spikes.ts): how far into spikes
 * the liquid is on a magnet's axis, 0 flat and 1 fully standing.
 *   0. at rest the spikes are not standing: under 0.01 of the way (0.0002
 *      today; the field is 1.007 times the onset, on it and not under it);
 *   1. and the magnets are still there: the field is at least 0.85 of the
 *      onset, so turning them off is not a way to pass;
 *   2. the control: the old strength and height stand the spikes fully.
 * The line's detail also says where a full kick takes it, which no bar here
 * judges: the look's kick cord can add up to its depth times the dial's
 * travel to the strength, which is about twice the onset, the spikes fully
 * standing for the length of the cord's release. Whether that is the flare
 * coming back on loud kicks needs eyes on a film
 * (docs/plan/needs/50l-4b-lattice-kick-film.md).
 *
 * lens. What was reported: the Fractal Tunnel look's lens is the eleventh,
 * and a lens lives in four lists kept by hand (its name, its id and its hint
 * in src/lib/physicsLens.ts, its shader in BUILTIN_PHYSICS_CARTRIDGES). The
 * frame clamps a lens index to the cartridge list (src/engine/frame/draw.ts)
 * and the settings to the name list, so a lens missing from one draws the
 * lens before it, or cannot be chosen, and nothing says so.
 *   0. the four lists are one list: one length, each cartridge's id the id
 *      at its place, and each place's name and hint about that lens and no
 *      other (every word of the id is in its hint; every word of the short
 *      name begins a word of the id or of the cartridge's own name). Two
 *      hints changing places, or a name put one place down, is a desk that
 *      says one lens and draws another;
 *   1. every cartridge has a name, a shader and its own id;
 *   2. every look that turns a lens on draws the lens it was made for, by
 *      the lens's id (LENS_OF below, Fractal Tunnel's among them). A lens
 *      put into the middle of all four lists leaves the lists agreeing and
 *      every look after it drawing its neighbour's lens; a look's number
 *      changed by hand does the same to one. A new look with a lens is
 *      named there, or this says so;
 *   3. the control: the same measures on the lists with the last cartridge
 *      left out, on a look asking for a twelfth lens, on two hints changed
 *      places, and on a look whose number is another lens's, fail.
 */
import { PRESETS, findPreset } from '../src/presets';
import { PRESET_CONTRACTS } from '../src/presetPlate';
import { PALETTE } from '../src/constants';
import { DEFAULT_SETTINGS } from '../src/types';
import { SETTING_TRAVEL } from '../src/lib/sceneMap';
import { sideLampColour } from '../src/lib/glint';
import { SPIKE_ONSET, fieldOnAxis, spikesOnAxis } from '../src/gpu/wgsl/spikes';
import { magnetDepth, magnetRadiusAt } from '../src/lib/magnetSize';
import { PHYSICS_LENS_HINTS, PHYSICS_LENS_IDS, PHYSICS_LENS_TYPES, physicsLensIdOf, physicsLensOn } from '../src/lib/physicsLens';
import { BUILTIN_PHYSICS_CARTRIDGES } from '../src/gpu/wgsl/physicsCartridges';

const part = (process.argv.find((a) => a.startsWith('--part=')) ?? '').slice(7);
const PARTS = ['sidelight', 'lattice', 'lens'];
if (part && !PARTS.includes(part)) { console.error(`lookfaults: --part is one of ${PARTS.join(', ')}`); process.exit(2); }
const wanted = (p) => !part || part === p;

let failed = 0, lines = 0;
const check = (name, ok, detail) => { lines++; if (!ok) failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name} — ${detail}`); };
/** A look as the app lays it: its own settings over the defaults. */
const laid = (id) => { const p = findPreset(id); if (!p) throw new Error(`lookfaults: no look called ${id}`); return { ...DEFAULT_SETTINGS, ...p.settings }; };

// ---------------------------------------------------------------- sidelight

const COOL = 8, WARM = [15, 75], LAMP_ON = 0.2;
/** A colour's hue in degrees and how far it is from grey (0 to 1). */
function hueOf([r, g, b]) {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
  if (d < 1e-6) return { hue: 0, depth: 0 };
  const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { hue: h * 60, depth: d / hi };
}
const coolLamp = (hue, gel) => { const [r, g, b] = sideLampColour(hue, gel); return { ok: b > g && b > COOL * r, says: `${(b / r).toFixed(2)} times as much blue as red and ${(b / g).toFixed(2)} times as much as green at ${hue} degrees` }; };
function warmDyes(indices) {
  const warm = indices.map((i) => ({ ...PALETTE[i], ...hueOf([PALETTE[i].r, PALETTE[i].g, PALETTE[i].b]) })).filter((c) => c.depth > 0.3 && c.hue >= WARM[0] && c.hue <= WARM[1]);
  return { ok: warm.length === 0 && indices.length > 0, says: warm.length ? `warm: ${warm.map((c) => `${c.name} (${c.hue.toFixed(0)} degrees)`).join(', ')}` : `${indices.map((i) => PALETTE[i].name).join(', ')}` };
}

function sidelight() {
  const ID = 'stardust-collapse', s = laid(ID), dyes = PRESET_CONTRACTS[ID] ?? [];
  check('sidelight 0: Stardust Collapse has its side lamp on', s.sideLight > LAMP_ON, `side light ${s.sideLight}, through a gel of ${s.sideLightGel}`);
  const lamp = coolLamp(s.sideLightHue, s.sideLightGel);
  check(`sidelight 1: its lamp is blue (blue the most of its light, and more than ${COOL} times the red)`, lamp.ok, lamp.says);
  const mine = warmDyes(dyes);
  check(`sidelight 2: none of its dyes is between orange and yellow (${WARM[0]} to ${WARM[1]} degrees)`, mine.ok, mine.says);
  // What it had: the default lamp, since its retune named none, and the six dyes before, Amber among them.
  const was = coolLamp(DEFAULT_SETTINGS.sideLightHue, s.sideLightGel), had = warmDyes([17, 21, 20, 7, 16, 2]);
  // And two lamps that are not amber and not the one chosen: a green one and a violet one.
  const green = coolLamp(140, s.sideLightGel), violet = coolLamp(270, s.sideLightGel);
  check('sidelight 3: the control, the default lamp and the dyes it had, is warm on both, and a green or a violet lamp is not taken for blue', !was.ok && !had.ok && !green.ok && !violet.ok, `the lamp ${was.says}; the dyes ${had.says}; green ${green.says}; violet ${violet.says}`);
}

// ---------------------------------------------------------------- lattice

const FLAT = 0.01, STILL_THERE = 0.85;
function standing(strength, height, scale, size) {
  const depth = magnetDepth(height, scale), radius = magnetRadiusAt(size);
  return { amp: spikesOnAxis(strength, depth, radius), field: fieldOnAxis(strength, depth, radius) / SPIKE_ONSET };
}

function lattice() {
  const s = laid('magnetic-lattice');
  const rest = standing(s.magnetStrength, s.magnetHeight, s.phaseScale, s.magnetSize);
  // The most the look's own kick cord adds: its depth times the dial's travel, on a kick at full impact.
  const cord = (s.sceneMappings ?? []).find((m) => m.setting === 'magnetStrength'), travel = SETTING_TRAVEL.magnetStrength;
  const most = cord && travel ? s.magnetStrength + cord.depth * (travel.max - travel.min) : s.magnetStrength;
  const kick = standing(most, s.magnetHeight, s.phaseScale, s.magnetSize);
  const kicked = cord ? `; a full kick takes the strength to at most ${most.toFixed(2)}, ${kick.field.toFixed(2)} times the onset, ${kick.amp.toFixed(2)} of the way (not judged here)` : '; no cord drives the strength';
  check(`lattice 0: at rest Magnetic Lattice's spikes are not standing (under ${FLAT} of the way)`, rest.amp < FLAT,
    `strength ${s.magnetStrength} at ${s.magnetHeight} up: the field is ${rest.field.toFixed(4)} times the onset, the spikes ${rest.amp.toFixed(4)} of the way${kicked}`);
  check(`lattice 1: and its magnets are still there (the field at least ${STILL_THERE} of the onset)`, rest.field >= STILL_THERE && s.phaseAmount > 0, `${rest.field.toFixed(4)} times the onset, ferrofluid ${s.phaseAmount}`);
  const was = standing(0.68, 0.20, s.phaseScale, s.magnetSize);
  check('lattice 2: the control, the strength and height it had, stands the spikes', was.amp >= FLAT, `strength 0.68 at 0.2 up: ${was.field.toFixed(2)} times the onset, the spikes ${was.amp.toFixed(2)} of the way`);
}

// ---------------------------------------------------------------- lens

/**
 * The lens each look with one was made for, by the lens's id: the look is named for what its lens shows
 * (Mica Silk the mica, Star in a Jar the sonoluminescence), and Magnetic Lattice sits on the pilot wave's
 * field. A look's lens is a number in its settings, and a number is what moves when a lens is put into the
 * list before it.
 */
const LENS_OF = {
  'mica-silk': 'rheoscopic-mica', 'mica-tide': 'rheoscopic-mica', 'glass-slip': 'rheoscopic-mica',
  'schlieren-plume': 'schlieren-optics', 'schlieren-cinema': 'schlieren-optics',
  'polymer-whip': 'elastic-turbulence', 'velvet-whip': 'elastic-turbulence',
  'oobleck-drop': 'oobleck-fingers', 'living-silk': 'active-nematics',
  'black-opal': 'cholesteric-opal', 'opal-lava': 'cholesteric-opal',
  'quantum-walkers': 'pilot-wave', 'magnetic-lattice': 'pilot-wave',
  'chiral-edge': 'odd-viscosity', 'glass-pearls': 'contact-pearls', 'star-in-a-jar': 'sonoluminescence',
  'fractal-tunnel': 'fractal-tunnel',
};
const words = (t) => String(t ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

function lensLists(names, ids, hints, cartridges) {
  const lengths = [names.length, ids.length, hints.length, cartridges.length];
  const out = cartridges.map((c, i) => (c.id === ids[i] ? '' : `place ${i} is ${c.id}, the list says ${ids[i]}`)).filter(Boolean);
  ids.forEach((id, i) => {
    // The hint is about this lens: every word of the id is in it.
    const hint = words(hints[i]), lost = words(id).filter((w) => !hint.includes(w));
    if (lost.length) out.push(`the hint at place ${i} (${String(hints[i]).slice(0, 28)}…) does not say ${lost.join(' ')}, so it is not ${id}'s`);
    // The short name is this lens's: each of its words begins a word of the id or of the cartridge's own name.
    const own = [...words(id), ...words(cartridges[i]?.name)], stray = words(names[i]).filter((w) => !own.some((o) => o.startsWith(w)));
    if (stray.length || !words(names[i]).length) out.push(`the name at place ${i} (${names[i]}) is not ${id}'s`);
  });
  return { ok: new Set(lengths).size === 1 && out.length === 0 && new Set(ids).size === ids.length, says: `names ${lengths[0]}, ids ${lengths[1]}, hints ${lengths[2]}, cartridges ${lengths[3]}${out.length ? `; ${out.join('; ')}` : ', each name and hint its own lens\'s'}` };
}
function lensLooks(looks, ids, cartridges) {
  const on = looks.filter((p) => physicsLensOn(p.settings));
  const bad = on.filter((p) => { const t = p.settings.physicsLensType ?? 0; return !Number.isInteger(t) || t < 0 || t >= ids.length || t >= cartridges.length; }).map((p) => `${p.id} asks for lens ${p.settings.physicsLensType}`);
  // What the frame draws for a look: its number, held to the cartridge list as the frame holds it (src/engine/frame/draw.ts).
  const drawnBy = (p) => cartridges[Math.max(0, Math.min(cartridges.length - 1, Math.round(p.settings.physicsLensType ?? 0)))]?.id;
  for (const p of on) {
    const made = LENS_OF[p.id], drawn = drawnBy(p);
    if (!made) bad.push(`${p.id} has a lens on and is not named in LENS_OF: say which lens it was made for`);
    else if (drawn !== made || physicsLensIdOf(p.settings.physicsLensType) !== made) bad.push(`${p.id} draws ${drawn}, and was made for ${made}`);
  }
  const gone = Object.keys(LENS_OF).filter((id) => !on.some((p) => p.id === id));
  if (gone.length) bad.push(`named in LENS_OF and without a lens on: ${gone.join(', ')}`);
  const tunnel = on.find((p) => p.id === 'fractal-tunnel');
  return { ok: on.length > 0 && bad.length === 0, says: bad.length ? bad.join('; ') : `${on.length} looks with a lens on, each drawing its own, Fractal Tunnel ${tunnel ? drawnBy(tunnel) : 'no lens'}` };
}

function lens() {
  const lists = lensLists(PHYSICS_LENS_TYPES, PHYSICS_LENS_IDS, PHYSICS_LENS_HINTS, BUILTIN_PHYSICS_CARTRIDGES);
  check('lens 0: the lens names, ids, hints and cartridges are one list, each place about one lens', lists.ok, lists.says);
  const thin = BUILTIN_PHYSICS_CARTRIDGES.filter((c) => !c.id || !c.name || !(c.wgsl?.length > 200)).map((c) => c.id || '(no id)');
  check('lens 1: every cartridge has a name and a shader', thin.length === 0 && BUILTIN_PHYSICS_CARTRIDGES.length > 0, thin.length ? `without: ${thin.join(', ')}` : `${BUILTIN_PHYSICS_CARTRIDGES.length} cartridges, the shortest shader ${Math.min(...BUILTIN_PHYSICS_CARTRIDGES.map((c) => c.wgsl.length))} characters`);
  const looks = lensLooks(PRESETS, PHYSICS_LENS_IDS, BUILTIN_PHYSICS_CARTRIDGES);
  check('lens 2: every look with a lens on draws the lens it was made for, and Fractal Tunnel draws the fractal tunnel', looks.ok, looks.says);
  // The registration left half done: the look and its name are there, its cartridge is not.
  const short = BUILTIN_PHYSICS_CARTRIDGES.slice(0, -1);
  const a = lensLists(PHYSICS_LENS_TYPES, PHYSICS_LENS_IDS, PHYSICS_LENS_HINTS, short), b = lensLooks(PRESETS, PHYSICS_LENS_IDS, short);
  const c = lensLooks([...PRESETS, { id: 'a-twelfth', settings: { physicsLens: 1, physicsLensType: PHYSICS_LENS_IDS.length } }], PHYSICS_LENS_IDS, BUILTIN_PHYSICS_CARTRIDGES);
  // Two hints changed places, and one look given its neighbour's number: lists of the right length that say the wrong thing.
  const swapped = [PHYSICS_LENS_HINTS[1], PHYSICS_LENS_HINTS[0], ...PHYSICS_LENS_HINTS.slice(2)];
  const d = lensLists(PHYSICS_LENS_TYPES, PHYSICS_LENS_IDS, swapped, BUILTIN_PHYSICS_CARTRIDGES);
  const moved = PRESETS.map((p) => (p.id === 'star-in-a-jar' ? { ...p, settings: { ...p.settings, physicsLensType: (p.settings.physicsLensType ?? 0) - 1 } } : p));
  const e = lensLooks(moved, PHYSICS_LENS_IDS, BUILTIN_PHYSICS_CARTRIDGES);
  check('lens 3: the control, the last cartridge left out, a look asking for a twelfth lens, two hints changed places and a look on its neighbour\'s lens, fails each', !a.ok && !b.ok && !c.ok && !d.ok && !e.ok,
    `without the last cartridge: ${a.says}; ${b.says}. A twelfth: ${c.says.slice(0, 120)}. Hints changed places: ${d.says.slice(0, 150)}. A look moved: ${e.says}`);
}

try {
  if (wanted('sidelight')) sidelight();
  if (wanted('lattice')) lattice();
  if (wanted('lens')) lens();
} catch (e) {
  check('lookfaults ran', false, String(e?.stack ?? e).split('\n').slice(0, 3).join(' | '));
}
console.log(failed ? `\n${failed} of ${lines} FAILED` : `\nall ${lines} hold`);
process.exit(failed ? 1 : 0);
