/**
 * The smaller faults the review of the week of 2026-12-27 found in the stage
 * lights, the fixture importer, the OSC query answer and the random look
 * pick: `npm run reviewfaults` (PLAN 63-rev, docs/plan/log/2027-01/02-review-briefs.md).
 *
 * Each line here was first a probe that showed the fault on main, and then
 * became the pass mark of a brief: the line is owed (`--owed=<id>`) until the
 * pull request that builds the fix takes its id out of scripts/checks.json.
 * They sit in one script of their own, beside `npm run lights` rather than
 * inside it, because that script is being changed this week by the repairs to
 * the larger stage-light faults, and a second set of edits to one 45 KB file
 * is how two pull requests end up undoing each other.
 *
 * What each line asks, and why that and not the obvious thing:
 *
 *  cmy      A colour mixing head with no dimmer channel makes black by closing
 *           all three flags (255, 255, 255): the flags take light away from a
 *           white lamp. The engine divided by the colour's peak and, at a peak
 *           of zero, wrote 0, 0, 0, which is every flag open: full white at a
 *           blackout. With no dimmer to carry the level, the flags have to
 *           carry it, so each is 255 minus the channel's own level. The line
 *           asks for the level between as well (white at half is about 127 on
 *           each flag): a fix for exactly zero alone would hold a fade to
 *           black at full white until its last step.
 *  haze     An imported hazer's fog channel was filed as a `hold` at 0.3, so
 *           the machine pumped at 30% from the moment the rig was patched and
 *           through a blackout. A fog or haze output is 0 until something asks
 *           for it: a venue's smoke detectors do not know it was a default.
 *           Both libraries' importers are asked, and the channel has to stay
 *           one the operator can raise (the control holds it at a half), so
 *           an importer that drops the channel does not pass. The two hazers
 *           on the built-in shelf start at 0 as well.
 *  holdzero The rule of `haze` reaches the hazers this app patches by itself,
 *           which the importer's line does not see. A `hold` group that
 *           gives no level was sent at 0.3 by the engine and by the page's
 *           rig cleaner alike; the Hazer template in the rig editor, the club
 *           rig on the page and the engine's own built-in rig each said 0.3
 *           as well. So one press on "Hazer" in the rig editor, or loading
 *           the club rig, started a real machine at 30%, and held it there
 *           through a blackout. All five are asked, because mending the
 *           fallback alone leaves the three written 0.3s, and mending those
 *           alone leaves every held group that is patched by hand. The
 *           placed group has to carry its 0 as a number: the rig editor reads
 *           the level off the group, and a missing one is where a second
 *           default would hide. (The editor's own `group.hold ?? 0.3` is not
 *           read here, this being plain node: every group the editor shows
 *           has been through the cleaner, so it is never reached, and the
 *           brief asks for it to follow.) A level that cannot be read, a word
 *           where the number goes, is no level too. A label may say 0% or no
 *           level, not another one. A level somebody set is theirs: the controls
 *           hold that a held channel raised to a half sends a half with the
 *           show up and dark, that a rig saved at 0.3 still loads at 0.3,
 *           and that the hazers are still there to be raised.
 *  bind     ArtPollReply's field widths (Art-Net 4) put Style at byte 200, the
 *           MAC at 201 to 206, BindIp at 207 to 210, BindIndex at 211 and
 *           Status2 at 212; the widths sum to the packet's 239 bytes only that
 *           way. The reply wrote BindIp at 212 and BindIndex at 216, which
 *           lands in Status2 and GoodOutputB, so a console reads a wrong
 *           status and no bind address. The line asks that the address has
 *           left 212 as well as arrived at 207.
 *  matrix   An Open Fixture Library mode that inserts its matrix channels
 *           (`{ insert: 'matrixChannels' }`) lost them, so every channel after
 *           the pixels moved down: a 14 channel bar was patched as 2. Both
 *           of the library's orders are asked, pixel by pixel and channel by
 *           channel, because they put the same fourteen in different places.
 *  georef   A GDTF mode whose channels sit on a geometry that the fixture
 *           repeats by `GeometryReference` has one set of channels per
 *           reference, each at its own `DMXOffset`. Only the first was read.
 *           References that sit end to end must read as the same bar written
 *           flat does (the importer folds a run of like pixels into one cell
 *           and a count); references with a channel between them must keep
 *           the gap, which is what shows the offsets were read, not counted.
 *  order    A group's old `order` word was looked up in a plain object, so a
 *           word that every object has (`constructor`) found a function and
 *           the group threw instead of falling back to RGBW.
 *  past512  A group whose last fixtures run past channel 512 lost them without
 *           a word. `rigOverflow` says which group and how many fit, so the
 *           rig editor can say it. It counts the channels a fixture takes,
 *           as the engine does, so a head patched wide apart that ends on
 *           channel 508 is lit and is not named. The words are then followed the
 *           whole way: from the show server's answer, over the wire as JSON, to
 *           the group's row in the rig editor as the desk and the phone draw it.
 *           `rigOverflow` can be right and nobody told, if the answer leaves it out.
 *  oscroot  OSCQuery's path is the OSC address: `GET /chromaglass/setting/dimmer`
 *           is the node for that address. The answer came only under
 *           `/oscquery`, a prefix no OSCQuery client knows to add. The server
 *           sends whatever this answers, so the control holds that the app's
 *           own front page, pages and files are never answered as JSON.
 *  oscrange A setting's RANGE is the range the setting takes over OSC, which is
 *           the setting's own (Speed is 0 to 0.3, Plate Rock 0 to 3), the same
 *           numbers MIDI learn uses. Every node said 0 to 1. The thirteen
 *           learnable settings are named here, so taking one out of the
 *           answer is not a way to make its range right.
 *  tour     The random pick leaves out the last RECENT liquids. With a pool
 *           smaller than that memory, everything is soon "recent", and the
 *           memory gave way all at once: the pick fell back to anything but
 *           the look on the plate, so a small pool bounced between two looks.
 *           The memory has to give way from its oldest end, one at a time.
 *
 * Every line has a control beside it that holds on main, so a line that goes
 * green by breaking what worked (white no longer open on a CMY head, a plain
 * OFL mode shifted) is caught here and not at a show.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';
import { createLightsOut, encodeArtPollReply } from '../server/artnet.js';
import * as lightsEngine from '../server/lightsEngine.js';
import { oscQueryRespond } from '../server/oscquery.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createLightsEngine, normalizeFixtureGroup } = lightsEngine;

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const CAN_OWE = ['cmy', 'haze', 'holdzero', 'bind', 'matrix', 'georef', 'order', 'past512', 'oscroot', 'oscrange', 'tour'];
for (const id of owed) if (!CAN_OWE.includes(id)) { console.error(`no owed line is called "${id}" (${CAN_OWE.join(', ')})`); process.exit(2); }

let passed = 0; let failed = 0; let waiting = 0;
const check = (name, ok, detail) => {
  if (ok) passed += 1; else failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) { check(name, ok, detail); return; }
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; it misses in a way the owed fault does not`);
  else { waiting += 1; console.log(`  owed ${name} — ${detail}`); }
};
/** What a call gave, or the error it threw, so one fault cannot stop the lines after it. */
const attempt = (fn) => { try { return { value: fn() }; } catch (e) { return { error: String(e?.message ?? e) }; } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const bundle = await esbuild({
  stdin: {
    contents: `
      export { parseGdtfXml, parseOflFixture, CLUB_FIXTURE_PRESETS } from './src/lib/fixtureLibrary.ts';
      export { normalizeRigGroup, groupFromTemplate, parseRigFile, serializeRigFile, rigFromEcho, RIG_TEMPLATES, CAPTURE_CLUB_RIG } from './src/lib/lightsRig.ts';
      export { pickLook, forgetPicks, RECENT } from './src/lib/lookPick.ts';
      export { LEARNABLE_SETTINGS } from './src/lib/midi.ts';
      export { LightsRigEditor } from './src/components/ui/LightsRigEditor.tsx';
      export { createElement } from 'react';
      export { renderToStaticMarkup } from 'react-dom/server.browser';
    `,
    resolveDir: ROOT,
    loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', write: false, logLevel: 'silent',
});
const { parseGdtfXml, parseOflFixture, CLUB_FIXTURE_PRESETS, normalizeRigGroup, groupFromTemplate, parseRigFile, serializeRigFile, rigFromEcho, LightsRigEditor, createElement, renderToStaticMarkup, RIG_TEMPLATES, CAPTURE_CLUB_RIG, pickLook, forgetPicks, RECENT, LEARNABLE_SETTINGS } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

/** One universe's first bytes after one step of a fresh engine on a one-group rig. */
const stepBytes = (group, colour, master, n) => {
  const rig = { ceiling: 1, energy: 0, flashLimit: true, vivid: false, fixtures: [{ id: 'g', role: 'wash', universe: 0, start: 1, count: 1, ...group }] };
  return Array.from(createLightsEngine().step(rig, { layers: [{ colour, fill: 1 }], master }, 1 / 30).get(0).slice(0, n));
};

// ── cmy ──────────────────────────────────────────────────────────────────
console.log('\nA colour mixing head with no dimmer');
{
  const cmy = { slots: ['c', 'm', 'y'], stride: 3 };
  const dark = stepBytes(cmy, '#ffffff', 0, 3);
  const black = stepBytes(cmy, '#000000', 1, 3);
  const white = stepBytes(cmy, '#ffffff', 1, 3);
  const red = stepBytes(cmy, '#ff0000', 1, 3);
  const half = stepBytes(cmy, '#ffffff', 0.5, 3);
  const withDimmer = stepBytes({ slots: ['d', 'c', 'm', 'y'], stride: 4 }, '#ffffff', 0, 4);
  const withDimmerHalf = stepBytes({ slots: ['d', 'c', 'm', 'y'], stride: 4 }, '#ffffff', 0.5, 4);
  const closed = (b) => same(b, [255, 255, 255]);
  const open = (b) => same(b, [0, 0, 0]);
  // A fix that only closes the flags at exactly 0 would leave a fade at full white until its
  // last step, so the level between is part of the line: half a master is half-closed flags.
  const halfClosed = (b) => b.every((v) => v >= 126 && v <= 129);
  owedCheck('cmy', 'the master closes all three flags, by half at half and fully at a blackout', closed(dark) && closed(black) && halfClosed(half),
    open(dark) && open(black) && open(half),
    `master 0 gives ${dark.join(' ')}, black gives ${black.join(' ')}, white at master 0.5 gives ${half.join(' ')} (255 255 255 is dark, 0 0 0 is full white)`);
  check('white still opens all three flags', open(white), `white at master 1 gives ${white.join(' ')}`);
  check('red still closes magenta and yellow only', red[0] === 0 && red[1] === 255 && red[2] === 255, `red gives ${red.join(' ')}`);
  check('a head with a dimmer still goes dark by its dimmer', withDimmer[0] === 0, `d c m y at master 0 gives ${withDimmer.join(' ')}`);
  check('a head with a dimmer dims by its dimmer alone, so the level is not applied twice', same(withDimmerHalf, [128, 0, 0, 0]), `d c m y, white at master 0.5 gives ${withDimmerHalf.join(' ')}`);
}

// ── haze ─────────────────────────────────────────────────────────────────
console.log('\nAn imported hazer');
{
  const hazer = attempt(() => parseOflFixture(JSON.stringify({
    name: 'Haze 1', categories: ['Hazer'],
    availableChannels: { Haze: { capability: { type: 'Fog', fogType: 'Haze' } }, Fan: { capability: { type: 'Speed' } } },
    modes: [{ name: '2ch', channels: ['Haze', 'Fan'] }],
  })).modes[0].group);
  const g = hazer.value;
  const at = (master) => (g ? stepBytes({ ...g, universe: 0, start: 1, count: 1 }, '#ffffff', master, 2) : []);
  const lit = at(1); const dark = at(0);
  // The same machine described the GDTF way, so the rule is the importer's and not one reader's.
  const gdtfHazer = attempt(() => parseGdtfXml('<?xml version="1.0"?><GDTF DataVersion="1.2"><FixtureType Name="Haze 2" Manufacturer="X"><Geometries><Geometry Name="Base"/></Geometries><DMXModes><DMXMode Name="m" Geometry="Base"><DMXChannels><DMXChannel Offset="1" Geometry="Base"><LogicalChannel><ChannelFunction Attribute="Haze1"/></LogicalChannel></DMXChannel></DMXChannels></DMXMode></DMXModes></FixtureType></GDTF>').modes[0].group);
  const h = gdtfHazer.value;
  const gdtfLit = h ? stepBytes({ ...h, universe: 0, start: 1, count: 1 }, '#ffffff', 1, 1) : [];
  // The hazers on the built-in shelf are the same machines picked by name, so they start the
  // same way (the coordinator's pick, 2027-01-02, the owner's to change): patched, they send 0.
  const shelf = CLUB_FIXTURE_PRESETS.filter((preset) => preset.group.role === 'hold');
  const shelfLit = shelf.map((preset) => stepBytes({ ...preset.group, universe: 0, start: 1, count: 1 }, '#ffffff', 1, preset.group.stride));
  const shelfOff = shelf.length >= 2 && shelfLit.every((bytes) => bytes.every((b) => b === 0));
  owedCheck('haze', 'its fog output is 0 until something asks for fog, from either library and from the built-in shelf', !!g && lit[0] === 0 && dark[0] === 0 && !!h && gdtfLit[0] === 0 && shelfOff,
    !!g && g.role === 'hold' && lit[0] > 0 && dark[0] === lit[0] && !!h && gdtfLit[0] === lit[0] && shelf.length >= 2 && shelfLit.every((bytes) => bytes[0] === lit[0]),
    hazer.error ?? gdtfHazer.error ?? `role ${g.role}, fog channel ${lit[0]} with the show up and ${dark[0]} at a blackout; the GDTF one ${gdtfLit[0]}; the built-in ones ${shelfLit.map((bytes) => bytes.join(' ')).join(' and ')}`);
  check('the built-in shelf still has its two hazers, held', shelf.length >= 2 && shelf.every((preset) => preset.group.role === 'hold'), `${shelf.length} held on the shelf: ${shelf.map((preset) => preset.model).join(', ')}`);
  // Throwing the channel away would also read 0. The operator must still be able to raise it.
  const raised = g ? stepBytes({ ...g, universe: 0, start: 1, count: 1, hold: 0.5 }, '#ffffff', 1, 2) : [];
  check('the operator can still raise it: held at 0.5 it sends half', !!g && g.role === 'hold' && (raised[0] === 127 || raised[0] === 128), g ? `role ${g.role}, fog channel ${raised[0]} at hold 0.5` : 'no group');
  const par = attempt(() => parseOflFixture(JSON.stringify({
    name: 'Par 3', categories: ['Color Changer'],
    availableChannels: { Red: { capability: { type: 'ColorIntensity', color: 'Red' } }, Green: { capability: { type: 'ColorIntensity', color: 'Green' } }, Blue: { capability: { type: 'ColorIntensity', color: 'Blue' } } },
    modes: [{ name: '3ch', channels: ['Red', 'Green', 'Blue'] }],
  })).modes[0].group).value;
  check('a plain RGB par still imports as three colours', !!par && same(par.slots, ['r', 'g', 'b']) && par.stride === 3, par ? `slots ${par.slots.join(' ')}, stride ${par.stride}` : 'no group');
}

// ── holdzero ─────────────────────────────────────────────────────────────
console.log('\nA held channel nobody gave a level, and the hazers the app patches itself');
{
  const { CAPTURE_REFERENCE_RIG } = lightsEngine;
  const held = { role: 'hold', slots: ['d', 'd'], stride: 2 };
  const isHazer = (group) => group?.role === 'hold';
  /** The bytes every held group of a whole rig gets after one step, with the show up (1) or dark (0). */
  const rigHeld = (rig, master) => {
    const groups = (rig?.fixtures ?? []).filter(isHazer);
    if (!groups.length) return [];
    const frames = createLightsEngine().step(rig, { layers: [{ colour: '#ffffff', fill: 1 }], master, blackout: master === 0 }, 1 / 30);
    return groups.flatMap((group) => Array.from(frames.get(group.universe).slice(group.start - 1, group.start - 1 + group.stride * group.count)));
  };
  const both = (read) => [read(1), read(0)];
  const zero = (pair) => pair.every((bytes) => bytes.length >= 2 && bytes.every((b) => b === 0));
  const thirty = (pair) => pair.every((bytes) => bytes.length >= 2 && bytes.every((b) => b === 77));
  const say = (pair) => `${pair[0].join(' ')} up and ${pair[1].join(' ')} dark`;

  // 1. The engine, given a held group with no level at all, and one whose level cannot be read
  //    (a word where the number goes, as a rig file edited by hand can have). Both are "no
  //    level": a fix that asks only whether the key is there would leave the second at 30%.
  const unread = { ...held, hold: 'x' };
  const engineBare = both((master) => [...stepBytes(held, '#ffffff', master, 2), ...stepBytes(unread, '#ffffff', master, 2)]);
  // 2. The page's cleaner, which is what the rig editor and a loaded rig file go through.
  const cleaned = attempt(() => [held, unread].map((group) => normalizeRigGroup({ ...group, universe: 0, start: 1, count: 1 })));
  const c = cleaned.value ?? [];
  const filed = c.map((group) => group?.hold);
  const pageBare = both((master) => c.flatMap((group) => (group ? stepBytes(group, '#ffffff', master, 2) : [])));
  // 3. One press in the rig editor on each template that places a held group, onto an empty
  //    rig. There is one today, the Hazer; a second one added at 30% would be the same fault.
  const templates = RIG_TEMPLATES.filter((t) => isHazer(t.group));
  const placedTry = attempt(() => templates.map((t) => groupFromTemplate(t, [])));
  const placed = placedTry.value ?? [];
  const placedLevels = placed.map((group) => group?.hold);
  const placedBytes = both((master) => placed.flatMap((group) => stepBytes(group, '#ffffff', master, group.stride)));
  // 4 and 5. The club rig as the page has it and as the engine has it, each stepped whole, every
  //    held group in it.
  const club = both((master) => rigHeld(CAPTURE_CLUB_RIG, master));
  const reference = both((master) => rigHeld(CAPTURE_REFERENCE_RIG, master));
  // A label that still says 30% over a hazer that starts at 0 would be the old default, in
  // words. A label may say no level, or say 0%; any other percentage is a level it does not start at.
  const labels = templates.map((t) => t.label);
  const labelLevel = labels.some((label) => [...String(label).matchAll(/(\d+(?:\.\d+)?)\s*%/g)].some((m) => Number(m[1]) !== 0));
  const all = (list, value) => list.length >= 1 && list.every((v) => v === value);

  owedCheck('holdzero', 'a held group with no level sends 0, and the Hazer template, the club rig and the engine\'s rig start their hazer at 0',
    zero(engineBare) && zero(pageBare) && filed.length === 2 && all(filed, 0) && zero(placedBytes) && all(placedLevels, 0) && !labelLevel && zero(club) && zero(reference),
    thirty(engineBare) && thirty(pageBare) && filed.length === 2 && all(filed, 0.3) && thirty(placedBytes) && all(placedLevels, 0.3) && labelLevel && thirty(club) && thirty(reference),
    cleaned.error ?? placedTry.error ?? `no level, then a level that is a word: the engine sends ${say(engineBare)}, the page's cleaner files hold ${filed.join(' and ')} (${say(pageBare)}); the template ${labels.map((label) => `"${label}"`).join(', ')} places hold ${placedLevels.join(', ')} (${say(placedBytes)}); the club rig ${say(club)}; the engine's rig ${say(reference)}`);

  // Deleting the hazers would read 0 as well. Each is still there, one held fixture of two channels.
  const shape = (group) => (group ? `${group.role} x${group.count} ${Array.from(group.slots, (slot) => slot?.kind ?? slot).join(' ')} at ${group.start}` : 'none');
  const clubGroup = CAPTURE_CLUB_RIG.fixtures.find(isHazer);
  const referenceGroup = CAPTURE_REFERENCE_RIG.fixtures.find(isHazer);
  const twoChannels = (group) => !!group && group.count === 1 && group.slots.length === 2;
  check('the template, the club rig and the engine\'s rig still have their hazer, held, at the same address in both rigs',
    placed.length >= 1 && twoChannels(placed[0]) && twoChannels(clubGroup) && twoChannels(referenceGroup) && clubGroup.start === 119 && referenceGroup.start === 119,
    `template ${shape(placed[0])}; club rig ${shape(clubGroup)}; engine's rig ${shape(referenceGroup)}`);

  // Following the master, or clamping every held level to 0, would read 0 too. A level somebody
  // set is sent as set, with the show up and through a blackout, by the engine and by the page.
  // The group is given a ceiling of its own as well (0.5): a held channel is not dimmed by any
  // ceiling, the rig's (which `npm run lights` holds) or the group's, so it still reads a half.
  const half = both((master) => stepBytes({ ...held, hold: 0.5, ceiling: 0.5 }, '#ffffff', master, 2));
  const pageHalf = attempt(() => normalizeRigGroup({ ...held, universe: 0, start: 1, count: 1, hold: 0.5 })).value;
  const isHalf = (bytes) => bytes.length === 2 && bytes.every((b) => b === 127 || b === 128);
  check('a held channel raised to a half sends a half, with the show up and through a blackout', half.every(isHalf) && pageHalf?.hold === 0.5,
    `the engine sends ${say(half)}; the page's cleaner files hold ${pageHalf?.hold}`);

  // A rig saved while the default was 0.3 has 0.3 written in it, and nothing says whether a hand
  // or the template put it there: it is the file's, so it loads as written.
  const savedRig = { ...CAPTURE_CLUB_RIG, fixtures: CAPTURE_CLUB_RIG.fixtures.map((group) => (isHazer(group) ? { ...group, hold: 0.3 } : group)) };
  const reloaded = attempt(() => parseRigFile(serializeRigFile(savedRig)));
  const reloadedBytes = reloaded.value ? both((master) => rigHeld(reloaded.value, master)) : [[], []];
  check('a rig saved with its hazer at 30% loads at 30%', thirty(reloadedBytes) && reloaded.value?.fixtures.find(isHazer)?.hold === 0.3,
    reloaded.error ?? `hold ${reloaded.value?.fixtures.find(isHazer)?.hold}, ${say(reloadedBytes)}`);

  // A held group can give each channel a byte of its own (`holdValues`, read by the engine; the
  // page's cleaner does not carry them). A channel with a byte of its own never used the level.
  const own = both((master) => stepBytes({ ...held, holdValues: [10, 200] }, '#ffffff', master, 2));
  check('a held group with a byte of its own for each channel sends those, level or no level', own.every((bytes) => same(bytes, [10, 200])), `holdValues 10 200 gives ${say(own)}`);
}

// ── bind ─────────────────────────────────────────────────────────────────
console.log('\nArtPollReply');
{
  const r = encodeArtPollReply({ ip: '10.0.0.42', universes: [0] });
  const bindIp = Array.from(r.slice(207, 211));
  const wrong = Array.from(r.slice(212, 216));
  // Writing the address in both places would leave an address where Status2 and GoodOutputB
  // are read, so the old bytes have to be gone as well as the new ones right.
  owedCheck('bind', 'BindIp is at bytes 207 to 210 and BindIndex at 211, and nowhere else', same(bindIp, [10, 0, 0, 42]) && r[211] === 1 && !same(wrong, [10, 0, 0, 42]),
    same(bindIp, [0, 0, 0, 0]) && same(wrong, [10, 0, 0, 42]),
    `bytes 207 to 211 are ${Array.from(r.slice(207, 212)).join(' ')}, bytes 212 to 216 are ${Array.from(r.slice(212, 217)).join(' ')}`);
  check('the reply is 239 bytes and carries its own address at 10', r.length === 239 && same(Array.from(r.slice(10, 14)), [10, 0, 0, 42]), `${r.length} bytes, address ${Array.from(r.slice(10, 14)).join('.')}`);
}

// ── matrix, georef ───────────────────────────────────────────────────────
console.log('\nFixtures with repeated pixels');
{
  const colour = (c) => ({ capability: { type: 'ColorIntensity', color: c } });
  const ofl = attempt(() => parseOflFixture(JSON.stringify({
    name: 'Pix 4', categories: ['Pixel Bar'], matrix: { pixelCount: [4, 1, 1] },
    availableChannels: { Dimmer: { capability: { type: 'Intensity' } }, Strobe: { capability: { type: 'ShutterStrobe', shutterEffect: 'Strobe' } } },
    templateChannels: { 'Red $pixelKey': colour('Red'), 'Green $pixelKey': colour('Green'), 'Blue $pixelKey': colour('Blue') },
    modes: ['perPixel', 'perChannel'].map((channelOrder) => ({ name: `14ch ${channelOrder}`, channels: ['Dimmer', { insert: 'matrixChannels', repeatFor: 'eachPixelXYZ', channelOrder, templateChannels: ['Red $pixelKey', 'Green $pixelKey', 'Blue $pixelKey'] }, 'Strobe'] })),
  })).modes.map((m) => m.group));
  const [g, gc] = ofl.value ?? [];
  const want = ['d', ...'rgbrgbrgbrgb'.split(''), 'shutter'];
  const wantByChannel = ['d', ...'rrrrggggbbbb'.split(''), 'shutter'];
  owedCheck('matrix', 'an OFL mode that inserts its matrix channels keeps all 14, in either order', !!g && g.stride === 14 && same(g.slots, want) && !!gc && gc.stride === 14 && same(gc.slots, wantByChannel),
    !!g && g.stride === 2 && same(g.slots, ['d', 'shutter']) && !!gc && same(gc.slots, ['d', 'shutter']),
    ofl.error ?? `pixel by pixel: stride ${g.stride}, slots ${g.slots.join(' ')}; channel by channel: stride ${gc?.stride}, slots ${gc?.slots?.join(' ')}`);

  const refsAt = (offsets) => offsets.map((o, i) => `<GeometryReference Name="P${i + 1}" Geometry="Pixel"><Break DMXBreak="1" DMXOffset="${o}"/></GeometryReference>`).join('');
  const refs = refsAt([1, 4, 7, 10]);
  const channel = (offset, attr, geometry) => `<DMXChannel Offset="${offset}" Geometry="${geometry}"><LogicalChannel><ChannelFunction Attribute="${attr}"/></LogicalChannel></DMXChannel>`;
  const gdtf = (geometries, channels) => `<?xml version="1.0"?><GDTF DataVersion="1.2"><FixtureType Name="Ref Bar" Manufacturer="X"><Geometries>${geometries}</Geometries><DMXModes><DMXMode Name="m" Geometry="Base"><DMXChannels>${channels}</DMXChannels></DMXMode></DMXModes></FixtureType></GDTF>`;
  const rgb = (geometry) => channel(1, 'ColorAdd_R', geometry) + channel(2, 'ColorAdd_G', geometry) + channel(3, 'ColorAdd_B', geometry);
  const bar = attempt(() => parseGdtfXml(gdtf(`<Beam Name="Pixel"/><Geometry Name="Base">${refs}</Geometry>`, rgb('Pixel'))).modes[0].group);
  const b = bar.value;
  // The importer folds a run of like pixels into one cell and a count (the same bar written
  // flat, twelve channels in a row, reads slots r g b, stride 12, cells 4 on main), so that is
  // what four references must read as too. The second bar leaves a channel between its pixels:
  // a fix that only counted the references, and did not read where each one starts, would
  // pack them back to back.
  const gapped = attempt(() => parseGdtfXml(gdtf(`<Beam Name="Pixel"/><Geometry Name="Base">${refsAt([1, 5, 9, 13])}</Geometry>`, rgb('Pixel'))).modes[0].group);
  const gp = gapped.value;
  const wantGapped = 'r g b skip r g b skip r g b skip r g b'.split(' ');
  owedCheck('georef', 'a GDTF geometry repeated four times gives four pixels, each where its reference starts',
    !!b && b.stride === 12 && b.cells === 4 && same(b.slots, ['r', 'g', 'b']) && !!gp && gp.stride === 15 && same(gp.slots, wantGapped),
    !!b && b.stride === 3 && same(b.slots, ['r', 'g', 'b']) && !!gp && gp.stride === 3,
    bar.error ?? gapped.error ?? `back to back: stride ${b.stride}, cells ${b.cells ?? 'none'}, slots ${b.slots.join(' ')}; with gaps: stride ${gp.stride}, slots ${gp.slots.join(' ')}`);
  const flat = attempt(() => parseGdtfXml(gdtf('<Geometry Name="Base"><Beam Name="Pixel"/></Geometry>', [0, 1, 2, 3].map((i) => channel(1 + 3 * i, 'ColorAdd_R', 'Pixel') + channel(2 + 3 * i, 'ColorAdd_G', 'Pixel') + channel(3 + 3 * i, 'ColorAdd_B', 'Pixel')).join(''))).modes[0].group).value;
  check('the same bar written flat reads as four cells of r g b', !!flat && flat.stride === 12 && flat.cells === 4 && same(flat.slots, ['r', 'g', 'b']), flat ? `stride ${flat.stride}, cells ${flat.cells}, slots ${flat.slots.join(' ')}` : 'no group');
  const one = attempt(() => parseGdtfXml(gdtf('<Geometry Name="Base"><Beam Name="Pixel"/></Geometry>', rgb('Pixel'))).modes[0].group).value;
  check('a GDTF fixture with no repeated geometry is still three channels', !!one && one.stride === 3 && same(one.slots, ['r', 'g', 'b']), one ? `stride ${one.stride}, slots ${one.slots.join(' ')}` : 'no group');

  // How a reference's `Break`s are read (the GDTF specification's Geometry Type Reference and
  // DMXAddress). The first draft of the fix passed the lines above and still put these on the
  // wrong channels or lost them, three of them files main had read. Each is compared channel
  // by channel, with the importer's fold of like pixels undone.
  const overwrite = (x) => x.replaceAll('<DMXChannel ', '<DMXChannel DMXBreak="Overwrite" ');
  const broken = (lists) => lists.map((breaks, i) => `<GeometryReference Name="P${i}" Geometry="Pixel">${breaks.map(([n, o]) => `<Break DMXBreak="${n}" DMXOffset="${o}"/>`).join('')}</GeometryReference>`).join('');
  const reads = (lists, channels, pixel = '<Beam Name="Pixel"/>') => {
    const r = attempt(() => parseGdtfXml(gdtf(`${pixel}<Geometry Name="Base">${broken(lists)}</Geometry>`, channels)).modes[0].group);
    if (r.error) return r.error;
    return (r.value.slots.length === r.value.stride ? r.value.slots : Array.from({ length: r.value.cells ?? 1 }, () => r.value.slots).flat()).join(' ');
  };
  const pixels = (n) => Array(n).fill('r g b').join(' ');
  const line = (name, got, want) => check(name, got === want, got.length > 80 ? `${got.split(' ').length} channels, ${got.slice(0, 30)}…` : got);
  const dimmerAndColour = channel(1, 'Dimmer', 'Pixel') + overwrite(rgb('Pixel'));
  line("an Overwrite channel takes the reference's last Break, a break 1 channel its first", reads([0, 1, 2, 3].map((i) => [[1, 1 + i], [1, 5 + 3 * i]]), dimmerAndColour), `d d d d ${pixels(4)}`);
  line('Overwrite channels whose last Break is on break 2 are left out with it', reads([0, 1, 2, 3].map((i) => [[1, 1 + i], [2, 1 + 3 * i]]), dimmerAndColour), 'd d d d');
  line('a DMXOffset written Universe.Address is read as one (1.10 is address 10)', reads(['1.1', '1.4', '1.7', '1.10'].map((o) => [[1, o]]), rgb('Pixel')), pixels(4));
  line('a reference with no Break sits at offset 1', reads([[]], channel(4, 'Dimmer', 'Base') + rgb('Pixel')), 'r g b d');
  line('170 pixels of 30 parts each are not too many', reads(Array.from({ length: 170 }, (_, i) => [[1, 1 + 3 * i]]), rgb('Pixel'), `<Geometry Name="Pixel">${'<Geometry Name="x"/>'.repeat(30)}</Geometry>`), pixels(170));
}

// ── order, past512 ───────────────────────────────────────────────────────
console.log('\nA rig as it is patched');
{
  const odd = ['constructor', 'toString', '__proto__', 'hasOwnProperty'].map((order) => [order, attempt(() => normalizeFixtureGroup({ order, start: 1, count: 1 }))]);
  const bad = odd.filter(([, r]) => r.error || !same(r.value?.slots?.map((s) => s.kind ?? s), ['r', 'g', 'b', 'w']));
  owedCheck('order', 'an order word it does not know falls back to RGBW', bad.length === 0,
    bad.length > 0 && bad.every(([, r]) => /is not a function/.test(r.error ?? '') || r.value === null),
    bad.length ? bad.map(([order, r]) => `"${order}": ${r.error ?? (r.value === null ? 'no group' : JSON.stringify(r.value?.slots))}`).join('; ') : `${odd.length} words tried`);
  const grb = attempt(() => normalizeFixtureGroup({ order: 'GRB', start: 1, count: 1 })).value;
  check('an order word it knows is still read', same(grb?.slots?.map((s) => s.kind ?? s), ['g', 'r', 'b']), `GRB gives ${JSON.stringify(grb?.slots?.map((s) => s.kind ?? s))}`);

  const rig = { ceiling: 1, energy: 0, fixtures: [
    { id: 'fits', role: 'wash', universe: 0, start: 1, count: 4, slots: ['r', 'g', 'b'], stride: 3 },
    { id: 'edge', role: 'wash', universe: 0, start: 508, count: 3, slots: ['r', 'g', 'b'], stride: 3 },
  ] };
  // The engine asks whether a fixture's own channels fit, not whether a whole stride does: a
  // four-channel head patched 24 apart at 505 ends on 508 and is lit. Counting by stride
  // would call it lost.
  const wide = { ceiling: 1, energy: 0, fixtures: [{ id: 'wide', role: 'wash', universe: 0, start: 505, count: 1, slots: ['r', 'g', 'b', 'w'], stride: 24 }] };
  const wideOver = attempt(() => lightsEngine.rigOverflow(wide));
  const wideLit = Array.from(createLightsEngine().step(wide, { layers: [{ colour: '#ffffff', fill: 1 }], master: 1 }, 1 / 30).get(0).slice(504, 508));
  const over = attempt(() => lightsEngine.rigOverflow(rig));
  owedCheck('past512', 'a group that runs past channel 512 is named, with how many of it fit, and one that fits is not', same(over.value, [{ id: 'edge', fits: 1, count: 3 }]) && same(wideOver.value, []),
    typeof lightsEngine.rigOverflow !== 'function',
    over.error ? 'server/lightsEngine.js exports no rigOverflow' : `rigOverflow gives ${JSON.stringify(over.value)}, wanted [{"id":"edge","fits":1,"count":3}]; for a head that fits it gives ${JSON.stringify(wideOver.value)}, wanted []`);
  check('a four-channel head patched 24 apart at 505 fits and is lit', wideLit.some((v) => v === 255), `channels 505 to 508 are ${wideLit.join(' ')}`);
  const tail = Array.from(createLightsEngine().step(rig, { layers: [{ colour: '#ffffff', fill: 1 }], master: 1 }, 1 / 30).get(0).slice(507, 512));
  check('the fixtures that do fit are still lit to the last channel', same(tail.slice(0, 3), [255, 255, 255]) && tail[3] === 0 && tail[4] === 0, `channels 508 to 512 are ${tail.join(' ')}`);

  // What the operator reads, by the road it takes at a show: the server is given the rig, its
  // answer goes over the wire, and the editor draws the rig that answer carries. Each row's
  // words are taken from the page's own markup, for the desk's copy and the phone's.
  const server = createLightsOut({ initial: null, proLinks: () => true, getPlate: () => null, createUdp: () => { throw new Error('no socket is wanted here'); } });
  const answer = (r) => { server.configure({ rig: r }); return rigFromEcho(JSON.parse(JSON.stringify(server.state().rig)), null); };
  const rows = (r, testId, touch) => {
    const html = renderToStaticMarkup(createElement(LightsRigEditor, {
      rig: r, ceiling: 1, energy: 0, flashLimit: true, defaultUniverse: 0, canLocate: false, locating: false, locatingGroupId: null,
      touch, testId, onRigChange() {}, onFlashLimitChange() {}, onLocateGroup() {},
    }));
    return [...html.matchAll(new RegExp(`data-testid="${testId}-group-overflow-([^"]+)"[^>]*>([^<]*)<`, 'g'))].map(([, id, words]) => `${id}: ${words}`);
  };
  const long = attempt(() => answer(rig));
  const drawn = [['lights-out', false], ['phone-lights-out', true]].map(([id, touch]) => attempt(() => rows(long.value, id, touch)));
  check('the rig editor says it on that group alone, on the desk and on the phone', drawn.every((d) => same(d.value, ['edge: 1 of 3 fit in channels 1–512'])),
    long.error ?? drawn.map((d) => d.error ?? JSON.stringify(d.value)).join(' and '));
  // The words are the server's, about the rig it holds. They go when the group is shortened to
  // what fits, and they are no part of the rig a venue file keeps.
  const cut = attempt(() => rows(answer({ ...rig, fixtures: rig.fixtures.map((g) => (g.id === 'edge' ? { ...g, count: 1 } : g)) }), 'lights-out', false));
  check('the words go once the group is cut to what fits', same(cut.value, []), cut.error ?? JSON.stringify(cut.value));
  const kept = attempt(() => serializeRigFile(long.value));
  check('a saved rig file does not carry them', typeof kept.value === 'string' && !/overflow/.test(kept.value), kept.error ?? (/overflow/.test(kept.value) ? 'the file has an overflow entry' : 'no overflow entry in the file'));
}

// ── oscroot, oscrange ────────────────────────────────────────────────────
console.log('\nThe OSC query answer');
{
  const ask = (p, opts) => attempt(() => oscQueryRespond(new URL(`http://host:1${p}`), opts)).value ?? null;
  const body = (a) => (a && typeof a.body === 'string' ? JSON.parse(a.body) : a?.body ?? a?.json ?? null);
  const under = ask('/oscquery/chromaglass/setting/dimmer', { liveValues: { dimmer: 0.4 } });
  const direct = ask('/chromaglass/setting/dimmer', { liveValues: { dimmer: 0.4 } });
  const directBody = body(direct);
  owedCheck('oscroot', 'a node answers at its own OSC address', direct?.status === 200 && directBody?.FULL_PATH === '/chromaglass/setting/dimmer' && same(directBody?.VALUE, [0.4]),
    direct === null,
    direct === null ? 'GET /chromaglass/setting/dimmer is not answered at all (only /oscquery/... is)' : `status ${direct.status}, ${JSON.stringify(directBody).slice(0, 120)}`);
  const underBody = body(under);
  check('it still answers under /oscquery, with the live value', under?.status === 200 && underBody?.FULL_PATH === '/chromaglass/setting/dimmer' && same(underBody?.VALUE, [0.4]), under ? `status ${under.status}, VALUE ${JSON.stringify(underBody?.VALUE)}` : 'no answer');
  const notOsc = ['/', '/index.html', '/latest/', '/chromaglass-icon.png', '/chromaglassy/setting/dimmer'];
  const taken = notOsc.filter((p) => ask(p) !== null);
  check('a path that is not an OSC address is left to the web app', taken.length === 0, taken.length ? `answered, and so taken from the app: ${taken.join(', ')}` : `GET ${notOsc.join(', ')} are not answered`);

  const tree = body(ask('/oscquery/chromaglass/setting'));
  const nodes = Object.entries(tree?.CONTENTS ?? {});
  const real = new Map(LEARNABLE_SETTINGS.map((s) => [s.key, s]));
  // Every node is accounted for by name, so the line cannot be turned green by taking the
  // wrong ones out of the answer. RANGED are the thirteen the answer carries on main that a
  // controller can learn; UNRANGED are the five it carries that the learn table does not (see
  // the log entry: whether they are live addresses at all is its own question).
  const RANGED = ['audioImpact', 'gooeyEffect', 'globalSpeed', 'dyeBudget', 'dimmer', 'plateRock', 'beatSqueeze', 'hueJourney', 'bubbles', 'iridescence', 'edgeRelief', 'macroZoom', 'slosh'];
  const UNRANGED = ['turbulence', 'saturation', 'evolveSpeed', 'oilBeads', 'blackout'];
  const have = new Map(nodes);
  const missing = RANGED.filter((k) => !have.has(k) || !real.has(k));
  const stray = nodes.map(([k]) => k).filter((k) => !real.has(k) && !UNRANGED.includes(k));
  const off = [];
  for (const [key, node] of nodes) {
    const s = real.get(key); if (!s) continue;
    const r = node.RANGE?.[0];
    if (!r || r.MIN !== s.min || r.MAX !== s.max) off.push(`${key} says ${r?.MIN} to ${r?.MAX}, is ${s.min} to ${s.max}`);
  }
  check('the answer still carries the thirteen settings a controller can learn, and no setting the check has not been told of', missing.length === 0 && stray.length === 0,
    missing.length || stray.length ? `gone or no longer learnable: ${missing.join(', ') || 'none'}; new and in neither list: ${stray.join(', ') || 'none'}` : `${nodes.length} settings, ${RANGED.length} learnable, ${UNRANGED.length} not`);
  owedCheck('oscrange', 'each setting gives its own range', nodes.length > 0 && off.length === 0,
    off.length > 0,
    `${off.length} of ${nodes.length - UNRANGED.length} with another range${off.length ? `: ${off.slice(0, 5).join('; ')}` : ''}`);
}

// ── tour ─────────────────────────────────────────────────────────────────
console.log('\nThe random pick on a small pool');
{
  /** A fixed stream, so the line reads the same picks on every run. */
  const stream = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const tour = (n, picks, seed) => {
    const pool = Array.from({ length: n }, (_, i) => ({ id: `small-pool-${i}`, name: `L${i}`, settings: {} }));
    forgetPicks();
    const rand = stream(seed); const last = new Map(); let current = null; let least = Infinity; let stuck = 0;
    for (let i = 0; i < picks; i++) {
      const p = pickLook(pool, rand, { currentId: current });
      if (!p) { stuck += 1; continue; }
      if (last.has(p.id)) least = Math.min(least, i - last.get(p.id));
      last.set(p.id, i); current = p.id;
    }
    forgetPicks();
    return { least, stuck, seen: last.size };
  };
  const n = 12; const want = Math.floor(n / 2);
  const runs = [1, 2, 3, 4, 5].map((seed) => tour(n, 400, seed));
  const least = Math.min(...runs.map((r) => r.least));
  owedCheck('tour', `a pool of ${n} looks does not come back to one within ${want} picks`, n <= RECENT && least >= want && runs.every((r) => r.stuck === 0 && r.seen === n),
    n <= RECENT && least === 2 && runs.every((r) => r.stuck === 0 && r.seen === n),
    `the soonest return over 5 runs of 400 picks is ${least} picks (the memory is ${RECENT} looks long)`);
  const big = tour(RECENT + 20, 400, 7);
  check('a pool larger than the memory still never returns inside it', big.least > RECENT && big.stuck === 0, `${RECENT + 20} looks: soonest return ${big.least} picks`);
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
