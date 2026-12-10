#!/usr/bin/env node
/**
 * Does every memoised desk and phone surface redraw when what it shows changes?
 *
 *   npm run deskmemo
 *
 * PLAN 46h put the desk's panels and the phone behind `React.memo`, so a MIDI fader
 * (ten flushes a second) or a Go fade (thirty steps a second) re-renders only the
 * controls whose values moved: on the owner's Mac `npm run renders` counted about
 * 7,750 components a second on a fader before and about 450 after. The price of a
 * comparator is that it can say "nothing changed" when something did, and then the
 * panel draws an old value until something else makes it render. That is silent: no
 * error, no blank, just a slider that is not where the sound is taking it.
 *
 * The review of the first version (CHANGES on #1203) found three of them, all of one
 * shape. The Songs and Sequences panels were memoised on the fields that name the show,
 * not the clock and progress bar they draw; the Simulation section did not hear a Pro
 * unlock; and the phone's list of the settings it reads left out Glass Smear, the second
 * Faraday tone and the show warning, while its Tabs compared only the knobs of the
 * sections they show, not their switches and pickers. This holds each of those, and the
 * rule that replaced the lists for settings sections (`sameSettingsBut`): a body may skip
 * a render only for a setting some *other* panel claims, so a switch, a picker or next
 * month's new setting re-renders, and costs a render rather than showing a stale value.
 *
 * Every "redraws" line below has its partner "still skips" line, because a comparator
 * that always says "changed" passes the first kind trivially and throws away the speedup
 * 46h was for. And the source scan has a control: it is run once against the list with a
 * key taken out, and must fail.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PINNABLE } from '../src/lib/deskPins.ts';
import { PANEL_BY_ID } from '../src/lib/deskLayout.ts';
import { SETTINGS_SECTIONS } from '../src/lib/settingsMap.ts';
import {
  MIXER_SETTING_KEYS, PHONE_STAGE_SETTING_KEYS, SECTION_SETTING_KEYS,
  samePhoneStageSettings, sameSettingsBut, sectionBodyEqual, sectionOwnKeys, patchesEmbedEqual,
} from '../src/components/desk/deskEqual.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok });
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const claimed = new Set([...PINNABLE.map(s => String(s.key)), ...MIXER_SETTING_KEYS.map(String)]);
const bump = (s, k) => {
  const v = s[k];
  const next = typeof v === 'number' ? v + 0.137 : typeof v === 'boolean' ? !v : typeof v === 'string' ? `${v}~` : 1;
  return { ...s, [k]: next };
};
const base = { ...DEFAULT_SETTINGS };

// ── 1. The phone reads nothing its comparator leaves out ─────────────────────
//
// The phone's own surfaces and the leaves PhoneStage hands the whole settings object
// to. Unclaimed settings need not be listed (`sameSettingsBut` redraws on them), so
// only a claimed setting the phone reads and the list misses can go stale.
const PHONE_FILES = [
  'src/components/phone/PhoneStage.tsx',
  'src/components/phone/PhoneMoire.tsx',
  'src/components/phone/PhoneShaker.tsx',
  'src/components/phone/PhoneVortex.tsx',
  'src/components/phone/PhoneInkTitle.tsx',
  'src/components/ui/TipPad.tsx',
];
const READ = /(?:\bsettings\??\.|\bpinSlider\(\s*'|\bpin\(\s*')([A-Za-z0-9_]+)/g;
const phoneReads = new Map();
for (const f of PHONE_FILES) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(READ)) {
    if (!claimed.has(m[1])) continue;
    if (!phoneReads.has(m[1])) phoneReads.set(m[1], f.split('/').pop());
  }
}
const missingFrom = list => [...phoneReads].filter(([k]) => !list.includes(k));
const missing = missingFrom(PHONE_STAGE_SETTING_KEYS.map(String));
check('the scan sees the phone read claimed settings (not measuring nothing)',
  phoneReads.size >= 20 && phoneReads.has('glassSmear') && phoneReads.has('faraday2') && phoneReads.has('plateUpright'),
  `${phoneReads.size} claimed settings read across ${PHONE_FILES.length} files`);
check('every claimed setting the phone reads is in PHONE_STAGE_SETTING_KEYS', missing.length === 0,
  missing.length ? missing.map(([k, f]) => `${k} (${f})`).join(', ') : `${phoneReads.size}/${phoneReads.size}`);
const control = missingFrom(PHONE_STAGE_SETTING_KEYS.map(String).filter(k => k !== 'glassSmear'));
check('control: the same scan fails with Glass Smear taken out of the list',
  control.some(([k]) => k === 'glassSmear'), control.map(([k]) => k).join(', ') || 'passed: the scan measures nothing');

// ── 2. The phone redraws on the review's three settings, and still skips ─────
for (const k of ['glassSmear', 'glassSmearAngle', 'faraday2', 'faradayHz2', 'showWarning']) {
  check(`phone redraws when ${k} changes`, !samePhoneStageSettings(base, bump(base, k)));
}
const notOnPhone = PINNABLE.map(s => String(s.key)).find(k => !PHONE_STAGE_SETTING_KEYS.includes(k) && k in base);
check('phone still skips a knob it does not draw (the 46h speedup)',
  !!notOnPhone && samePhoneStageSettings(base, bump(base, notOnPhone)), `${notOnPhone}`);

// The phone's Tabs draw whole settings sections: their switches and pickers too.
// A claimed setting of Layers the phone does not draw itself, so only the tab can be
// what makes it redraw (an unclaimed one, like ledMode, redraws with or without it).
const layersKey = [...sectionOwnKeys('layers')].find(k => claimed.has(k) && !PHONE_STAGE_SETTING_KEYS.includes(k) && k in base);
check('phone with Layers on a tab redraws on a Layers setting it does not draw itself',
  !!layersKey && !samePhoneStageSettings(base, bump(base, layersKey), ['layers']), `${layersKey}`);
check('phone without the Layers tab still skips it', !!layersKey && samePhoneStageSettings(base, bump(base, layersKey), []), `${layersKey}`);
const ferroKnob = (SECTION_SETTING_KEYS.get('ferro') ?? []).map(String).find(k => !PHONE_STAGE_SETTING_KEYS.includes(k) && k in base);
check('phone with a Ferro tab redraws on a Ferro knob', !!ferroKnob && !samePhoneStageSettings(base, bump(base, ferroKnob), ['ferro']), `${ferroKnob}`);
check('phone without it still skips that knob', !!ferroKnob && samePhoneStageSettings(base, bump(base, ferroKnob), []), `${ferroKnob}`);

// ── 3. Settings sections: redraw on their own and unclaimed, skip the rest ───
// Only the panels drawn whole as settings sections reach `sectionBodyEqual` on the desk;
// a knobs panel goes to `knobsEqual`, which draws exactly its section's knobs.
const sectionIds = [...PANEL_BY_ID.values()].filter(s => s.kind === 'section').map(s => s.id);
const renderSection = () => null;
const deskP = settings => ({ settings, sheetOpen: false, renderSection });
const unclaimed = Object.keys(base).filter(k => !claimed.has(k) && k !== 'sceneMappings');
let ownMiss = [], unclaimedMiss = [], skipMiss = [];
for (const id of sectionIds) {
  const own = sectionOwnKeys(id);
  for (const k of own) if (k in base && sectionBodyEqual(id, deskP(base), deskP(bump(base, k)))) ownMiss.push(`${id}:${k}`);
  for (const k of unclaimed) if (sectionBodyEqual(id, deskP(base), deskP(bump(base, k)))) unclaimedMiss.push(`${id}:${k}`);
  const other = [...claimed].find(k => !own.has(k) && k in base);
  if (!other || !sectionBodyEqual(id, deskP(base), deskP(bump(base, other)))) skipMiss.push(`${id}:${other}`);
}
check('a settings section redraws when one of its own settings changes', ownMiss.length === 0,
  ownMiss.length ? ownMiss.slice(0, 8).join(', ') : `${sectionIds.length} sections`);
check('a settings section redraws when a setting no panel claims changes (switches, pickers, new ones)',
  unclaimed.length > 0 && unclaimedMiss.length === 0,
  unclaimedMiss.length ? unclaimedMiss.slice(0, 8).join(', ') : `${unclaimed.length} unclaimed settings, e.g. ${unclaimed.slice(0, 4).join(', ')}`);
check('a settings section still skips a setting another panel claims (the 46h speedup)', skipMiss.length === 0,
  skipMiss.length ? skipMiss.slice(0, 8).join(', ') : `${sectionIds.length} sections`);
check('a setting absent on one side counts as a change', !sameSettingsBut(base, { ...base, zzNewSetting: 1 }, new Set()));

// Scene cords (sceneMappings) are compared field by field, not by identity, so a cord
// rebuilt with the same values does not redraw. Every field of SceneMapping, read from
// its interface, must count: the first version named seventeen and missed `liquid`.
const typesSrc = readFileSync('src/types.ts', 'utf8');
const cordBlock = typesSrc.slice(typesSrc.indexOf('export interface SceneMapping {'));
const cordFields = [...cordBlock.slice(0, cordBlock.indexOf('\n}')).matchAll(/^  (\w+)\??:/gm)].map(m => m[1]);
const cord = Object.fromEntries(cordFields.map(f => [f, f === 'masters' || f === 'band' ? [1, 2] : 0.5]));
const withCord = c => ({ ...base, sceneMappings: [c] });
const cordMiss = cordFields.filter(f => {
  const changed = { ...cord, [f]: Array.isArray(cord[f]) ? [1, 3] : 'other' };
  return sectionBodyEqual('room', deskP(withCord(cord)), deskP(withCord(changed)))
    || samePhoneStageSettings(withCord(cord), withCord(changed));
});
check('a scene cord changed in any one field redraws the Room section and the phone',
  cordFields.length >= 15 && cordFields.includes('liquid') && cordMiss.length === 0,
  cordMiss.length ? `missed: ${cordMiss.join(', ')}` : `${cordFields.length} fields`);
check('a scene cord rebuilt with the same values still skips',
  sectionBodyEqual('room', deskP(withCord(cord)), deskP(withCord({ ...cord, masters: [...cord.masters ?? []] }))));

// ── 4. The review's other two: what the embeds and sections are memoised on ──
//
// These are hook dependency lists, which no node harness can run; the source is
// what can be held. The status objects are `useState` values that change exactly
// when anything in them does, so depending on the whole object is the fix, and a
// dependency on one of their fields is the bug coming back.
const handlers = readFileSync('src/app/useDeskHandlers.ts', 'utf8');
const depsOf = name => {
  const at = handlers.indexOf(`const ${name} = useMemo(`);
  if (at < 0) return '';
  const open = handlers.indexOf('[', handlers.indexOf('\n', at));
  return handlers.slice(open, handlers.indexOf(']);', open));
};
const songsDeps = depsOf('songsEmbed'), seqDeps = depsOf('sequencesEmbed'), embedDeps = depsOf('embedDeps');
check('the Songs panel is memoised on its whole running status (clock, last cue)',
  /\bd\.songRuntimeStatus\b(?!\.|\?)/.test(songsDeps), songsDeps ? 'songsEmbed' : 'songsEmbed not found');
check('the Sequences panel is memoised on its whole status (stage, progress bar)',
  /\bd\.sequencerStatus\b(?!\.)/.test(seqDeps), seqDeps ? 'sequencesEmbed' : 'sequencesEmbed not found');
check('embedded sections redraw on a licence change (Simulation\'s 1024² lock)',
  /\bd\.licenseTick\b/.test(embedDeps) && /\blicenseTick\b/.test(readFileSync('src/App.tsx', 'utf8').match(/const \[([^\]]*)\] = useState\(0\);\s*\n\s*useEffect\(\(\) => \{\s*\n\s*const onLicense/)?.[1] ?? ''),
  embedDeps ? 'embedDeps' : 'embedDeps not found');

// ── 5. Every Settings section reads nothing its embed list leaves out ──────
//
// `sameSettingsBut` skips any setting claimed by another panel (`CLAIMED`), so
// a section whose markup shows or greys a control on a different section's
// knob (directly or through `settingDisabledReason` in `lib/settingGate.ts`)
// redraws late unless that knob is named in `SECTION_EMBED_KEYS` in
// `deskEqual.ts` (PLAN 46h-2).
// Strings are matched first and kept, so a `/*` inside one (`accept="image/*"` in
// the Mark section's logo picker) is not read as a comment's start: the plain
// `/\*[\s\S]*?\*\//` took Mark's four sliders out of the scan up to the next JSX
// comment's end (found by the check-skeptic read of 2026-12-09). A string is
// held to one line, so an apostrophe in JSX text can only keep a comment in,
// which reads more, never less.
const stripComments = src => src
  .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1|\/\*[\s\S]*?\*\//g, m => (m.startsWith('/*') ? '' : m))
  .replace(/^\s*\/\/.*$/gm, '');
const readGateReads = () => {
  const gateSrc = stripComments(readFileSync('src/lib/settingGate.ts', 'utf8'));
  const sw = gateSrc.slice(gateSrc.indexOf('switch (key) {'));
  const map = new Map();
  let curKeys = [];
  let collecting = false;
  let buf = '';
  const flush = () => {
    if (!curKeys.length) return;
    const reads = new Set();
    for (const m of buf.matchAll(/(?:live|corded)\(\s*settings\s*,\s*'([A-Za-z0-9_]+)'/g)) reads.add(m[1]);
    for (const m of buf.matchAll(/\bsettings\.([A-Za-z0-9_]+)/g)) reads.add(m[1]);
    const code = buf.replace(/'[^']*'/g, '');
    if (/\btwoLayers\b/.test(code)) reads.add('layerCount');
    if (/\bcamera\b/.test(code)) { reads.add('renderStyle'); reads.add('macroZoom'); }
    for (const k of curKeys) map.set(k, reads);
    curKeys = [];
    buf = '';
  };
  for (const line of sw.split('\n')) {
    const cm = line.match(/^\s*case\s+'([^']+)':/);
    if (cm) {
      if (collecting) { flush(); collecting = false; }
      curKeys.push(cm[1]);
      continue;
    }
    if (/^\s*default:/.test(line)) { flush(); collecting = false; break; }
    if (curKeys.length) { collecting = true; buf += '\n' + line; }
  }
  flush();
  return map;
};

const gateReads = readGateReads();
const sectionFiles = readdirSync('src/components/settings')
  .filter(f => /\.tsx$/.test(f))
  .sort();
const sectionReads = new Map();
let sectionFilesWithSections = 0;
for (const f of sectionFiles) {
  const src = readFileSync(`src/components/settings/${f}`, 'utf8');
  const parts = src.split(/(?=^export const \w+Section\b)/m).slice(1);
  if (parts.length > 0) sectionFilesWithSections++;
  for (const rawPart of parts) {
    const id = rawPart.match(/data-section="([^"]+)"/)?.[1];
    if (!id || sectionReads.has(id)) continue;
    const part = stripComments(rawPart);
    const reads = new Set();
    for (const m of part.matchAll(/\bsettings\??\.([A-Za-z0-9_]+)/g)) {
      if (claimed.has(m[1])) reads.add(m[1]);
    }
    for (const m of part.matchAll(/\bsettingDisabledReason\(\s*'([A-Za-z0-9_]+)'\s*,\s*settings\b/g)) {
      for (const gk of gateReads.get(m[1]) ?? []) {
        if (claimed.has(gk)) reads.add(gk);
      }
    }
    if (/\bphysicalLight\(\s*settings\b/.test(part) && claimed.has('lightModel')) reads.add('lightModel');
    if (/\braysTier\(\s*settings\b/.test(part) && claimed.has('rays')) reads.add('rays');
    if (/\braysLamp\(\s*settings\b/.test(part) && claimed.has('raysLamp')) reads.add('raysLamp');
    sectionReads.set(id, reads);
  }
}

const expectedSectionIds = SETTINGS_SECTIONS.map(s => s.id);
const missingSections = expectedSectionIds.filter(id => !sectionReads.has(id));
const totalSectionReads = [...sectionReads.values()].reduce((n, s) => n + s.size, 0);
const unlistedWith = (ownOf) => {
  const out = [];
  for (const [id, reads] of sectionReads) {
    const own = ownOf(id);
    for (const k of reads) {
      if (!own.has(k)) out.push(`${id}:${k}`);
    }
  }
  return out;
};
const sectionUnlisted = unlistedWith(sectionOwnKeys);

check('the scan maps every Settings section and sees claimed reads (not measuring nothing)',
  missingSections.length === 0 && gateReads.size >= 15 && totalSectionReads >= 100
    && !!sectionReads.get('macro')?.has('frameSway')
    && !!sectionReads.get('oil')?.has('lampGround')
    && !!sectionReads.get('look')?.has('stock')
    && !!sectionReads.get('mark')?.has('markX'),
  missingSections.length
    ? `missing sections: ${missingSections.join(', ')}`
    : `${sectionReads.size}/${expectedSectionIds.length} sections, ${totalSectionReads} claimed reads across ${sectionFilesWithSections} files`);
check('every claimed setting a Settings section reads is in its sectionOwnKeys',
  sectionUnlisted.length === 0,
  sectionUnlisted.length
    ? `${sectionUnlisted.length} unlisted: ${sectionUnlisted.join(', ')}`
    : `0 unlisted across ${sectionReads.size} sections (${totalSectionReads} reads)`);
// The control runs the same loop the check above runs, on embed lists with one
// read taken out each: Frame Sway from Macro (a plain `settings.frameSway` read)
// and Film Stock from Look (a read that only arrives through Grain Fineness's
// `settingDisabledReason` gate), so both the markup path and the gate path must
// find exactly what was taken out; and the comparator must then skip a Film
// Stock change on Look, the stale draw the list exists to stop.
const without = (sec, key) => (id) => (id === sec
  ? new Set([...sectionOwnKeys(id)].filter(k => k !== key)) : sectionOwnKeys(id));
const sectionControl = [...unlistedWith(without('macro', 'frameSway')), ...unlistedWith(without('look', 'stock'))];
const lookWithout = without('look', 'stock')('look');
check('control: the section scan fails with Frame Sway taken out of Macro\'s list and Film Stock out of Look\'s',
  sectionControl.join() === 'macro:frameSway,look:stock' && sameSettingsBut(base, bump(base, 'stock'), lookWithout),
  sectionControl.join(', ') || 'passed: the scan measures nothing');

const crossReadMiss = [];
for (const [id, reads] of sectionReads) {
  const own = sectionOwnKeys(id);
  for (const k of reads) {
    if (sameSettingsBut(base, bump(base, k), own)) crossReadMiss.push(`${id}:${k}`);
  }
}
check('every claimed setting a Settings section reads redraws its comparator (cross-section gates too)',
  crossReadMiss.length === 0,
  crossReadMiss.length ? crossReadMiss.join(', ') : `${totalSectionReads}/${totalSectionReads}`);
check('phone with Light Show Look on a tab redraws on Film Stock (Look gates Grain Fineness on stock)',
  !samePhoneStageSettings(base, bump(base, 'stock'), ['look']), 'stock');
check('phone without Light Show Look still skips Film Stock',
  samePhoneStageSettings(base, bump(base, 'stock'), []), 'stock');

// PLAN 53-13-2b (#1403's re-carry): the docked Patches panel skips the ear's and the
// engine's ticks, but must redraw when a pin moves. App builds `pins` afresh every render,
// so the comparator reads what it holds; the control is #1403's own list, which left the
// pins out and kept a pinned LFO's chip dark.
const fn = () => {};
const noDesign = [];
const pinsOf = perform => ({ perform, design: noDesign, onPin: fn });
const patchesP = (extra = {}) => ({
  embed: 'patches', settings: base, onUpdate: fn, onGoTo: fn, readEar: fn, lookId: 'classic',
  focusSection: null, phone: false, pins: pinsOf(noPins), ...extra,
});
const noPins = [], lfoPinned = ['lfo1Bars'];
const tick = patchesEmbedEqual(patchesP({ earView: { a: 1 }, musicTime: 1 }), patchesP({ earView: { a: 2 }, musicTime: 2, pins: pinsOf(noPins) }));
const pinMoved = patchesEmbedEqual(patchesP(), patchesP({ pins: pinsOf(lfoPinned) }));
const ownMoved = patchesEmbedEqual(patchesP(), patchesP({ settings: bump(base, 'lfo1Bars') }));
const oldList = (a, b) => a.lookId === b.lookId && a.focusSection === b.focusSection && a.phone === b.phone
  && a.onUpdate === b.onUpdate && a.onGoTo === b.onGoTo && sameSettingsBut(a.settings, b.settings, sectionOwnKeys('patches'));
check('docked Patches skips a meter tick (a fresh pins object holding the same lists) and redraws on a pin and on its own setting',
  tick && !pinMoved && !ownMoved, `tick skipped ${tick}, pin redraws ${!pinMoved}, LFO 1 Bars redraws ${!ownMoved}`);
check('control: #1403\'s list (no pins) skips the pin move this line exists for',
  oldList(patchesP(), patchesP({ pins: pinsOf(lfoPinned) })), 'passed: the pin line measures nothing');

console.log('');
const failed = checks.filter(c => !c.ok);
console.log(`${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
