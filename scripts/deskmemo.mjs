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
  mixerBodyEqual, samePhoneStageSettings, sameSettingsBut, sectionBodyEqual, sectionOwnKeys, patchesEmbedEqual,
} from '../src/components/desk/deskEqual.ts';
import { settingDisabledReason } from '../src/lib/settingGate.ts';
import { gateReadsOf, sectionReadsOf, stripComments } from './settingscan.mjs';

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
const typesSrc = readFileSync('src/typesCord.ts', 'utf8');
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
// The reading itself is `scripts/settingscan.mjs` (46h-2b): it follows the settings
// object through aliases, casts, destructuring, child components, helpers in other
// files, table-driven keys and the gate's own cases, and reports any shape it cannot
// read rather than reading it as nothing. Its header lists the shapes; each has a
// known-answer line here on made-up source, so a shape that stops being seen fails
// on its own line before the real tree can hide it.
const memFs = files => ({ read: p => files[p], exists: p => Object.hasOwn(files, p) });
const MADE = 'src/components/settings/Made.tsx';
const made = (body, {
  extra = {}, gate = new Map(), head = '  const { settings, set } = c;', top = '',
  open = 'export const MadeSection = ({ c }: { c: SectionCtx }) => {', close = '};',
} = {}) => {
  const part = `${open}\n${head}\n${body}\n${close}\n`;
  const unresolved = [];
  const reads = sectionReadsOf(stripComments(part), MADE, gate, memFs({ [MADE]: top + part, ...extra }), unresolved);
  return { reads: [...reads].sort().join(), unresolved: unresolved.length };
};
const G = new Map([['a', new Set(['p', 'q'])], ['b', new Set(['r'])]]);
const ROWS = "const ROWS = [{ key: 'a', id: 'x' }, { key: 'b', id: 'y' }] as const;";
// [what, result, the reads it must find, how many shapes it must report]
const KNOWN = [
  ['a field, plain and optional', made('return settings.glow + settings?.tint;'), 'glow,tint', 0],
  ['c.settings without a destructure', made('return c.settings.glow;', { head: '' }), 'glow', 0],
  ['an alias', made('const s = settings; return s.glow;'), 'glow', 0],
  ['an alias through a cast', made('const s = settings as unknown as Record<string, number>; return s.glow;'), 'glow', 0],
  ['an index through a parenthesised cast', made("return (settings as any)['glow'];"), 'glow', 0],
  ['a destructure, renamed', made('const { glow, tint: t } = settings; return glow + t;'), 'glow,tint', 0],
  ['a rest pattern over the settings', made('const { glow, ...more } = settings; return more;'), 'glow', 1],
  ['a literal index', made("return settings['glow'];"), 'glow', 0],
  ['a key from a .map over a literal array', made("return ['a', 'b'].map(k => settings[k]);"), 'a,b', 0],
  ['a key from an as-const array', made("return (['a', 'b'] as const).map(k => settings[k]);"), 'a,b', 0],
  ['a key from for…of', made("for (const k of ['a', 'b']) use(settings[k]);"), 'a,b', 0],
  ['a key typed as a union', made("const pick = (s: S, k: 'a' | 'b') => s[k]; return pick(settings, c.which);"), 'a,b', 0],
  ['a key typed by a union alias', made('return pick(settings, c.which);', { head: "  const { settings } = c;\n  type K = 'a' | 'b';\n  const pick = (s: S, k: K) => s[k];" }), 'a,b', 0],
  ['a helper handed a literal key', made("const live = (s: S, key: string) => s[key] > 0; return live(settings, 'glow');"), 'glow', 0],
  ['a template key over a union', made("const gradeKey = (i: 'A' | 'B') => `grade${i}` as const; return settings[gradeKey(c.i)];"), 'gradeA,gradeB', 0],
  ['a key from a literal table\'s rows', made(`${ROWS} return ROWS.map(r => settings[r.key]);`), 'a,b', 0],
  ['a key from a row found in a table', made(`${ROWS} const row = ROWS.find(m => m.id === 'x'); return settings[row.key];`), 'a,b', 0],
  ['a local function\'s call sites', made("const show = (k) => settings[k]; return show('a') + show('b');"), 'a,b', 0],
  ['an index it cannot pin', made('return settings[c.anything];'), '', 1],
  ['a child component in another file', made('return <Child settings={settings} />;', {
    top: "import { Child } from '../Child';\n",
    extra: { 'src/components/Child.tsx': 'export const Child = ({ settings }: P) => <i>{settings.glow}</i>;' },
  }), 'glow', 0],
  ['a helper in another file, settings second', made('return f(2, settings);', {
    top: "import { f } from '../../lib/f';\n",
    extra: { 'src/lib/f.ts': 'export const f = (n: number, s: S) => s.glow * n;' },
  }), 'glow', 0],
  ['a chain of helpers carrying a literal key', made("return f(settings, 'tint');", {
    top: "import { f } from '../../lib/f';\n",
    extra: {
      'src/lib/f.ts': "import { g } from './g';\nexport function f(s: S, k: string) { return g(k, s); }",
      'src/lib/g.ts': 'export const g = (key: string, x: S) => x[key];',
    },
  }), 'tint', 0],
  ['a gate key', made("return settingDisabledReason('a', settings);", { gate: G }), 'p,q', 0],
  ['a gate key the gate does not have', made("return settingDisabledReason('zz', settings);", { gate: G }), '', 1],
  ['a gate key from a .map', made("return (['a', 'b'] as const).map(k => settingDisabledReason(k, settings));", { gate: G }), 'p,q,r', 0],
  ['a gate key it cannot pin', made('return settingDisabledReason(c.key, settings);', { gate: G }), '', 1],
  ['a spread into a copy', made('return { ...settings };'), '', 1],
  ['a spread into a helper\'s argument', made('const f = (n: number, s: S) => s.glow; return f(2, { ...settings, tint: 1 });'), 'glow', 0],
  ['a package function', made('return JSON.stringify(settings);'), '', 1],
  ['the whole context handed on', made('return helper(c);'), '', 1],
  ['a rest pattern over the context', made('return rest;', { head: '  const { settings, ...rest } = c;' }), '', 1],
  ['tests of the object itself', made('if (!settings) return null; return settings && settings.glow == null ? 1 : settings ? 2 : 3;'), 'glow', 0],
  ['a hook\'s dependency list', made('return useMemo(() => 1, [settings]);'), '', 0],
  ['a ref whose .current is the settings', made('const r = useRef(settings); r.current = settings; return r.current.glow;'), 'glow', 0],
  ['a JSX attribute named settings', made('return <Row settings={1} />;'), '', 0],
  ['an apostrophe in JSX text', made("const s = settings; return <p>row's glow {s.glow}</p>;"), 'glow', 0],
  // The four below are the shapes check-skeptic's pass (2026-12-22) found read as
  // nothing, or as the wrong thing, without a word.
  ['a section head inside React.memo', made('return c.settings.glow + settings.tint;', {
    open: 'export const MadeSection = React.memo(({ c }: { c: SectionCtx }) => {', close: '});',
  }), 'glow,tint', 0],
  ['a section head it does not know', made('return settings.glow;', { open: 'export function MadeSection({ c }: { c: SectionCtx }) {', close: '}' }), '', 1],
  ['a nested destructure of the context', made('return glow + t;', { head: '  const { settings: { glow, tint: t } } = c;' }), 'glow,tint', 0],
  ['a rest pattern inside a nested destructure', made('return more;', { head: '  const { settings: { glow, ...more } } = c;' }), 'glow', 1],
  ['a child that destructures its settings prop', made('return <Child settings={settings} />;', {
    top: "import { Child } from '../Child';\n",
    extra: { 'src/components/Child.tsx': 'export const Child = ({ settings: { glow, tint: t } }: P) => <i>{glow + t}</i>;' },
  }), 'glow,tint', 0],
  ['a helper defined twice in its file', made('const f = (s: S) => s.glow; return f(settings);', {
    top: 'function f(s: S) { return s.tint; }\n',
  }), '', 1],
];
const knownMiss = KNOWN.filter(([, r, reads, n]) => r.reads !== reads || r.unresolved !== n)
  .map(([what, r, reads, n]) => `${what}: read [${r.reads}] reported ${r.unresolved}, want [${reads}] ${n}`);
check(`the settings scan reads each shape it claims to (${KNOWN.length} made-up sections)`,
  knownMiss.length === 0, knownMiss.join('; ') || `${KNOWN.length}/${KNOWN.length}`);

// The gate on made-up source: a lazy local (`two()`, the shape `twoLayers()` took),
// a module-level helper handed `key` (`live`), a helper in another file (`lensOn`,
// the shape of `lensDialsActive`), two cases sharing a body, and a case that reads
// through a local before falling to another. The control hides the helper's file:
// its reads must then go missing out loud, not quietly.
const MADE_GATE = `import { lensOn } from './lensFile';
function live(settings: S, key: string, rest = 0): boolean {
  const v = settings[key];
  return typeof v === 'number' && v > rest;
}
export function settingDisabledReason(key: string, settings: S, opts?: O): string | false {
  const two = (): boolean => (settings.layerCount ?? 1) >= 2 || !!opts?.backLook;
  const cam = (): boolean => settings.renderStyle === 'photo';
  switch (key) {
    case 'a':
    case 'b':
      return !two() && 'needs 2';
    case 'c':
      return !live(settings, key) && 'off';
    case 'd':
      return !lensOn(settings) && 'lens';
    case 'e':
      if (cam()) return false;
      return !two() && 'x';
    case 'f': case 'g': return settings.glow > 0 && 'g';
    default:
      return false;
  }
}
`;
const madeGateFiles = { 'src/lib/settingGate.ts': MADE_GATE, 'src/lib/lensFile.ts': "export const lensOn = (s: S) => s.lensType !== 'classic';" };
const gateLine = g => [...g.map].map(([k, v]) => `${k}:${[...v].sort().join('+')}`).join(' ');
const madeGate = gateReadsOf(memFs(madeGateFiles));
const madeGateWant = 'a:layerCount b:layerCount c:c d:lensType e:layerCount+renderStyle f:glow g:glow';
check('the gate scan reads made-up cases through lazy locals, key helpers, another file and labels sharing a line',
  madeGate.cases === 7 && madeGate.unresolved.length === 0 && gateLine(madeGate) === madeGateWant,
  `${madeGate.cases} cases, ${madeGate.unresolved.length} reported: ${gateLine(madeGate)}`);
// An early return before the switch and a default that reads the settings both
// gate keys no case lists: each must be reported (check-skeptic, 2026-12-22).
const loudGate = gateReadsOf(memFs({ ...madeGateFiles, 'src/lib/settingGate.ts': MADE_GATE
  .replace('  switch (key) {', "  if (settings.off) return 'off';\n  switch (key) {")
  .replace("    default:\n      return false;", "    default:\n      return !!settings.mute && 'muted';") }));
check('control: an early return before the switch and a default that reads the settings are both reported',
  loudGate.unresolved.length === 2 && gateLine(loudGate) === madeGateWant,
  `${loudGate.unresolved.length} reported: ${loudGate.unresolved.join('; ')}`);
const { 'src/lib/lensFile.ts': _hidden, ...noLensFile } = madeGateFiles;
const blindGate = gateReadsOf(memFs(noLensFile));
check('control: with the helper\'s file gone the gate scan reports it instead of reading nothing',
  blindGate.unresolved.length === 1 && !blindGate.map.get('d')?.has('lensType'),
  blindGate.unresolved.length ? `${blindGate.unresolved.length} reported` : 'passed: a missing helper reads as nothing');

// The real gate, read twice: by the scan, and by running every case on settings
// that log what they are asked for. The run sees only the branches its states
// take, so it is a floor, never the whole answer; but a field it sees that the
// scan does not is a shape the scan has lost. The states are the defaults, each
// claimed setting moved on its own, and the few that open a case's other branch
// (two layers, the photo look, the macro lens). A case that enumerates or tests
// the whole object (`Object.keys`, `in`) is a read the scan cannot bound.
const gate = gateReadsOf();
const gateSrc = stripComments(readFileSync('src/lib/settingGate.ts', 'utf8'));
const rawCases = (gateSrc.match(/^\s*case\s+'[^']+'\s*:/gm) ?? []).length;
check('the gate scan reads every case of settingDisabledReason, and reports nothing',
  gate.cases === rawCases && gate.map.size >= 15 && gate.unresolved.length === 0,
  gate.unresolved.length ? gate.unresolved.join('; ') : `${gate.cases}/${rawCases} cases, ${gate.map.size} keys`);
const states = [base, ...[...claimed].map(k => bump(base, k)),
  { ...base, layerCount: 2 }, { ...base, renderStyle: 'photo' }, { ...base, macroZoom: 2 }];
const gateRunMisses = map => {
  const miss = new Set();
  let runs = 0, reads = 0;
  for (const key of map.keys()) {
    for (const s of states) {
      for (const opts of [undefined, { backLook: true }]) {
        const touched = new Set();
        const whole = () => touched.add('(the whole object)');
        const p = new Proxy(s, {
          get: (t, k) => { if (typeof k === 'string') touched.add(k); return t[k]; },
          has: (t, k) => { whole(); return k in t; },
          ownKeys: t => { whole(); return Reflect.ownKeys(t); },
        });
        settingDisabledReason(key, p, opts);
        runs++;
        reads += touched.size;
        for (const k of touched) if (!map.get(key).has(k)) miss.add(`${key}:${k}`);
      }
    }
  }
  return { miss, runs, reads };
};
const gateRun = gateRunMisses(gate.map);
const gateRunMiss = gateRun.miss;
check('every field a gate case reads when run is one the scan found',
  gateRunMiss.size === 0 && gateRun.reads > 0,
  gateRunMiss.size ? [...gateRunMiss].join(', ') : `${gateRun.runs} runs over ${gate.map.size} keys, ${gateRun.reads} reads, none unseen`);
// The control takes Layers' count out of what the scan says the first key gated on
// it reads: the run must then see that read and name it.
const twoKey = [...gate.map].find(([, v]) => v.has('layerCount'))?.[0];
const trimmed = new Map([...gate.map].map(([k, v]) => [k, k === twoKey ? new Set([...v].filter(f => f !== 'layerCount')) : v]));
const trimmedMiss = twoKey ? [...gateRunMisses(trimmed).miss] : [];
check('control: the run finds Layers\' count once the scan\'s list for a two-layer gate drops it',
  !!twoKey && trimmedMiss.join() === `${twoKey}:layerCount`,
  trimmedMiss.join(', ') || 'passed: the run measures nothing');

const sectionFiles = readdirSync('src/components/settings')
  .filter(f => /\.tsx$/.test(f))
  .sort();
const sectionReads = new Map();
const sectionUnresolved = [];
let sectionFilesWithSections = 0;
let allSectionReads = 0;
for (const f of sectionFiles) {
  const file = `src/components/settings/${f}`;
  const src = readFileSync(file, 'utf8');
  const parts = src.split(/(?=^export const \w+Section\b)/m).slice(1);
  if (parts.length > 0) sectionFilesWithSections++;
  for (const rawPart of parts) {
    const id = rawPart.match(/data-section="([^"]+)"/)?.[1];
    if (!id || sectionReads.has(id)) continue;
    const all = sectionReadsOf(stripComments(rawPart), file, gate.map, undefined, sectionUnresolved);
    allSectionReads += all.size;
    // The Mixer is the one Settings section the desk never draws through
    // `SectionBody`: its panel kind is 'mixer' (`deskLayout.ts`), drawn by `MixerBody`
    // behind `mixerBodyEqual`, which compares MIXER_SETTING_KEYS and nothing else. So
    // every field it reads is held to that list, unclaimed ones too (a setting off the
    // list never redraws the Mixer), and its redraws below go through `mixerBodyEqual`.
    // Until 46h-2b the scan stopped at `<MixerPanel settings={settings}` and saw none
    // of its reads; followed in, it finds 64, every one listed.
    sectionReads.set(id, PANEL_BY_ID.get(id)?.kind === 'mixer' ? all : new Set([...all].filter(k => claimed.has(k))));
  }
}
check('the section scan reads every shape it meets on the real tree (none reported)',
  sectionUnresolved.length === 0,
  sectionUnresolved.length ? sectionUnresolved.join('; ') : `0 reported, ${allSectionReads} reads before the claimed filter`);

const expectedSectionIds = SETTINGS_SECTIONS.map(s => s.id);
const missingSections = expectedSectionIds.filter(id => !sectionReads.has(id));
const totalSectionReads = [...sectionReads.values()].reduce((n, s) => n + s.size, 0);
const MIXER_OWN = new Set(MIXER_SETTING_KEYS.map(String));
const ownFor = (id, ownOf, mixerOwn) => (PANEL_BY_ID.get(id)?.kind === 'mixer' ? mixerOwn : ownOf(id));
const unlistedWith = (ownOf, mixerOwn = MIXER_OWN) => {
  const out = [];
  for (const [id, reads] of sectionReads) {
    const own = ownFor(id, ownOf, mixerOwn);
    for (const k of reads) {
      if (!own.has(k)) out.push(`${id}:${k}`);
    }
  }
  return out;
};
const sectionUnlisted = unlistedWith(sectionOwnKeys);

check('the scan maps every Settings section and sees claimed reads (not measuring nothing)',
  missingSections.length === 0 && totalSectionReads >= 100
    && !!sectionReads.get('macro')?.has('frameSway')
    && !!sectionReads.get('oil')?.has('lampGround')
    && !!sectionReads.get('texture')?.has('stock')
    && !!sectionReads.get('mark')?.has('markX')
    // Through a child component in another file and a table of rows (MixerPanel's
    // MIX_CONTROLS), and through a helper's spread argument (musicCordsFor).
    && !!sectionReads.get('mixer')?.has('frontHue'),
  missingSections.length
    ? `missing sections: ${missingSections.join(', ')}`
    : `${sectionReads.size}/${expectedSectionIds.length} sections, ${totalSectionReads} claimed reads across ${sectionFilesWithSections} files`);
check('every claimed setting a Settings section reads is in its comparator\'s list (sectionOwnKeys; the Mixer\'s MIXER_SETTING_KEYS)',
  sectionUnlisted.length === 0,
  sectionUnlisted.length
    ? `${sectionUnlisted.length} unlisted: ${sectionUnlisted.join(', ')}`
    : `0 unlisted across ${sectionReads.size} sections (${totalSectionReads} reads)`);
// The control runs the same loop the check above runs, on embed lists with one
// read taken out each: Frame Sway from Macro (a plain `settings.frameSway` read)
// and Film Stock from Liquid Texture (a read that only arrives through Grain Fineness's
// `settingDisabledReason` gate), so both the markup path and the gate path must
// find exactly what was taken out; and the comparator must then skip a Film
// Stock change on Liquid Texture, the stale draw the list exists to stop. The Mixer is held
// to its own list (MIXER_SETTING_KEYS), so it gets its own: Front Hue, read only
// through MixerPanel's table of rows in another file, taken out of that list
// (found by the check-skeptic read of 2026-12-22: without it no control could
// take a key from the Mixer's side).
const without = (sec, key) => (id) => (id === sec
  ? new Set([...sectionOwnKeys(id)].filter(k => k !== key)) : sectionOwnKeys(id));
const sectionControl = [
  ...unlistedWith(without('macro', 'frameSway')),
  ...unlistedWith(without('texture', 'stock')),
  ...unlistedWith(sectionOwnKeys, new Set([...MIXER_OWN].filter(k => k !== 'frontHue'))),
];
const textureWithout = without('texture', 'stock')('texture');
check('control: the section scan fails with Frame Sway taken out of Macro\'s list, Film Stock out of Liquid Texture\'s and Front Hue out of the Mixer\'s',
  sectionControl.join() === 'macro:frameSway,texture:stock,mixer:frontHue' && sameSettingsBut(base, bump(base, 'stock'), textureWithout),
  sectionControl.join(', ') || 'passed: the scan measures nothing');

// Through the section's own comparator, not `sameSettingsBut` on the list the
// unlisted line already held the reads to: that copy could not fail once the line
// above passed (the skeptic's read of 2026-12-09). `sectionBodyEqual` is what the
// memo calls, so a comparator that stopped asking its list would fail here.
const crossReadMiss = [];
const sectionProps = settings => ({ sheetOpen: false, renderSection: fn5, settings });
const mixerProps = settings => ({ hasFilm: false, hasMark: false, onSetting: fn5, settings });
function fn5() {}
for (const [id, reads] of sectionReads) {
  const mixer = PANEL_BY_ID.get(id)?.kind === 'mixer';
  for (const k of reads) {
    const same = mixer
      ? mixerBodyEqual(mixerProps(base), mixerProps(bump(base, k)))
      : sectionBodyEqual(id, sectionProps(base), sectionProps(bump(base, k)));
    if (same) crossReadMiss.push(`${id}:${k}`);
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
