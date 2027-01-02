/*
  What a stranger's file may leave behind, place by place (PLAN 61b-1), for
  `npm run strangerfile`.

  Every limit is written here by hand and not read from the reader that holds
  it. The first version of the check asked only that no number came out over a
  hundred thousand and that the app's own sanitizer, asked twice, said the same
  thing twice: with the clamp in that sanitizer widened to a hundred thousand
  for every setting, all 128 rows still passed. So a number is now asked for
  its own two ends, and a number in a place with no line here is a fault: a
  field added to a file format has to say what it may hold.

  A setting's ends are the one thing read from the app, from the dial that
  moves it (lib/deskPins.ts), because there are over three hundred and the dial
  is where they are decided. The few a file may take further than its dial, or
  that have no dial, are in OFF_THE_DIAL, by hand.
*/
import { DEFAULT_SETTINGS, STOCK_TYPES, PHYSICS_LENS_TYPES, FALLOFF_MODES } from '../src/types.ts';
import { PALETTE } from '../src/constants.ts';
import { PIN_RANGE } from '../src/lib/deskPins.ts';

const OFF_THE_DIAL = {
  stockType: [0, STOCK_TYPES.length - 1], macroZoom: [1, 16],
  physicsLensType: [0, PHYSICS_LENS_TYPES.length - 1],
  falloffMode: [0, FALLOFF_MODES.length - 1],
  inkTitleSize: [0, 1], inkTitleY: [0, 1], inkTitleSweep: [0, 1],
  dyeBudget: [0.1, 1.3],
};
/** The two ends of a setting that is a number, or null for one nobody has given any. */
export const ends = (key) => {
  if (OFF_THE_DIAL[key]) return OFF_THE_DIAL[key];
  const s = PIN_RANGE.get(key);
  return s ? [s.min, s.max] : null;
};
export const NUMBER_SETTINGS = Object.keys(DEFAULT_SETTINGS).filter((k) => typeof DEFAULT_SETTINGS[k] === 'number');

/** What is wrong with one block of settings, by its dials' own ends. */
export function pastTheDial(where, block) {
  const bad = [];
  for (const [k, v] of Object.entries(block ?? {})) {
    if (typeof v !== 'number' || k === 'simResolution') continue;
    const e = ends(k);
    if (!e) bad.push(`${where}: ${k} is ${v} and nothing says how far it goes`);
    // A dial that moves in steps may land a rounding away from its end.
    else if (v < e[0] - 1e-6 || v > e[1] + 1e-6) bad.push(`${where}: ${k} is ${v}, outside ${e[0]} to ${e[1]}`);
  }
  return bad;
}

/** Every other number a file can carry: how its place ends, and its two ends. First line that fits wins. */
const NUMBERS = [
  [/(^|\.)version$/, 1, 100],
  [/(^|\.)simResolution$/, 64, 2048],
  // A cord, and a hand's own dials on it.
  [/sceneMappings\.\[\]\.depth$/, -100, 100], [/sceneMappings\.\[\]\.(layer|area)$/, 0, 7], [/sceneMappings\.\[\]\.gain$/, 0, 10],
  [/sceneMappings\.\[\]\.band\.\[\]$/, 20, 20001], [/sceneMappings\.\[\]\.(threshold|wander)$/, 0, 1], [/sceneMappings\.\[\]\.(attack|release)$/, 0, 10],
  [/sceneMappings\.\[\]\.size$/, 0.02, 1], [/sceneMappings\.\[\]\.volume$/, 0, 40], [/sceneMappings\.\[\]\.drops$/, 1, 16], [/sceneMappings\.\[\]\.bottle$/, -8, 8],
  [/contract\.\[\]$/, 0, PALETTE.length - 1], [/durationSec$/, 0, 86_400],
  // A stage.
  [/stages\.\[\]\.seconds$/, 1, 86_400], [/stages\.\[\]\.transition$/, 0, 3600], [/stages\.\[\]\.palette(Size|Lead)$/, 0, PALETTE.length],
  [/advanceSection\.nth$/, 1, 99],
  [/^list\.items\.\[\]\.fade$/, 0, 60],
  // A song's action.
  [/when\.sec$/, 0, 3600], [/when\.nth$/, 1, 99], [/when\.(beatsAhead|every)$/, 1, 64],
  [/what\.(fade|over)$/, 0, 60], [/what\.zoom$/, 1, 16], [/what\.folds$/, 0, 12], [/what\.beats$/, 1, 32], [/what\.amount$/, 0.05, 1], [/what\.[xy]$/, 0, 1],
  // A liquid.
  [/liquids\.\[\]\.injectRadius$/, 1, 8], [/liquids\.\[\]\.injectAmount$/, 0, 3], [/liquids\.\[\]\.heatAmount$/, 0, 1],
  [/behaviou?r\.weight$/, -0.5, 0.5], [/behaviou?r\.(polarity|acid)$/, -1, 1], [/behaviou?r\.(soap|body|repel|magnetic)$/, 0, 1],
];
/** The most letters each kind of text may have; what is not named is a page. */
const LETTERS = [
  [/(warnings|leftOut|replaces)\.\[\]$/, 300], [/\.sceneMappings\..*$/, 120], [/(^|\.)(settings|made)\.[^.]+$/, 6000],
  [/(^|\.)liquids\.\[\]\.name$/, 40], [/song\.(title|artist)$/, 300], [/isrc$|createdAt$/, 40], [/(description|notes)$/, 4000],
  [/(^|\.)name$/, 200], [/(^|\.)(id|ref|presetId|fromPreset)$/, 120], [/(injectStyles|liquids|rides|moments)\.\[\]$/, 120], [/what\.key$|color$|(^|\.)(format|kind)$/, 120],
];

/** What is wrong with a number or a text in the place `at`, or nothing. Settings are asked of `pastTheDial`. */
export function pastTheLimit(at, v) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return `${at} is ${v}`;
    if (/(^|\.)(settings|controls)\.[^.]+$/.test(at) || /what\.value$/.test(at)) return null;
    const l = NUMBERS.find(([r]) => r.test(at));
    if (!l) return `${at} is ${v} and nothing says how far it goes`;
    return v < l[1] || v > l[2] ? `${at} is ${v}, outside ${l[1]} to ${l[2]}` : null;
  }
  if (typeof v === 'string') {
    const most = LETTERS.find(([r]) => r.test(at))?.[1] ?? 4000;
    return v.length > most ? `${at} is ${v.length} letters, and ${most} is the most` : null;
  }
  return null;
}

/*
  The room's settings nobody may lose from the list by accident. The check asks
  the app's own list (RIG_KEYS, SETUP_KEYS) what belongs to the room, so a key
  taken off that list was a key it stopped asking about: with the house dimmer
  off it, every row still passed.
*/
export const THE_ROOMS = [
  'dimmer', 'stageMode', 'sensitivity', 'bassBoost', 'autoCalibrate', 'beatLead', 'inputDelay', 'onNewSong', 'lookShuffle', 'lookShuffleEvery', 'deskBrightness', 'closestViewers', 'night',
  'pacing', 'songFollow', 'markMix', 'markX', 'markY', 'markScale', 'inkTitle', 'logoMelt', 'logoRevealBeats', 'logoRevealKeep', 'showWarning', 'keepFull',
  'projLampA', 'projLampB', 'projShutterA', 'projShutterB', 'projCross', 'filmMix', 'filmZoom', 'filmRing', 'mixOrder', 'simResolution', 'sceneMirror',
];

/** How many of each thing a file may hold: the most that opens, and one more is refused. [kind of file, what, where, one of them, the most]. */
export const COUNTS = [
  ['a sequence', 'stages', ['sequence', 'stages'], 500], ['a sequence', 'looks', ['presets'], 500],
  ['a set list', 'items', ['items'], 2000], ['a set list', 'looks', ['presets'], 500], ['a set list', 'sequences', ['sequences'], 200],
  ['a set list', 'stages', ['sequences', 0, 'stages'], 500], ['a set list', 'rides', ['items', 0, 'rides'], 64],
  ['a bare list of a set\'s items', 'items', [], 2000],
  ['a liquid', 'liquids', ['liquids'], 64], ['a bare list of liquids', 'liquids', [], 64],
  ['a song show', 'songs', ['shows'], 2000], ['a song show', 'actions', ['shows', 0, 'actions'], 500], ['a song show', 'looks', ['looks'], 500],
  ['an action set', 'actions', ['set', 'actions'], 500],
];
export const LETTERS_IN_A_FILE = 8_000_000, BOXES_DEEP = 24;

/** The longest id a file may bring. A longer one is swapped for a new one, since half an id is a different one. */
export const LETTERS_IN_AN_ID = 120;

/** Texts no name, note or id should come through as. An id is kept or made new by how it begins, so each beginning is tried long as well. */
export const LONG = [
  ['two hundred thousand letters', 'x'.repeat(200_000)],
  ['control characters', `a\u0000b\u001b[31mc\u202egnp.exe\u2066\u2028`],
  ...['user-', 'seq-', 'custom-'].map((begins) => ['a long id', `${begins}${'x'.repeat(100_000)}`]),
];

/*
  A file's text is read in one place, which asks its size first, and these are
  the places that ask it to. The other list is that one place and the three
  files this item does not cover (a lens, a MIDI map and the owner's own backup,
  PLAN 61b-6), named so that a new one is not missed.
*/
export const DOORS = ['src/hooks/useUserPresets.ts', 'src/app/useSetActions.ts', 'src/components/SongsPanel.tsx', 'src/components/LiquidDesigner.tsx'];
export const OTHER_DOORS = ['src/lib/strangerFile.ts', 'src/components/LensDesigner.tsx', 'src/hooks/useMidi.ts', 'src/lib/showKit.ts'];
