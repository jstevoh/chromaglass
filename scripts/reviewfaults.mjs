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
 *           carry it, so each is 255 minus the channel's own level.
 *  haze     An imported hazer's fog channel was filed as a `hold` at 0.3, so
 *           the machine pumped at 30% from the moment the rig was patched and
 *           through a blackout. A fog or haze output is 0 until something asks
 *           for it: a venue's smoke detectors do not know it was a default.
 *  bind     ArtPollReply's field widths (Art-Net 4) put Style at byte 200, the
 *           MAC at 201 to 206, BindIp at 207 to 210, BindIndex at 211 and
 *           Status2 at 212; the widths sum to the packet's 239 bytes only that
 *           way. The reply wrote BindIp at 212 and BindIndex at 216, which
 *           lands in Status2 and GoodOutputB, so a console reads a wrong
 *           status and no bind address.
 *  matrix   An Open Fixture Library mode that inserts its matrix channels
 *           (`{ insert: 'matrixChannels' }`) lost them, so every channel after
 *           the pixels moved down: a 14 channel bar was patched as 2.
 *  georef   A GDTF mode whose channels sit on a geometry that the fixture
 *           repeats by `GeometryReference` has one set of channels per
 *           reference, each at its own `DMXOffset`. Only the first was read.
 *  order    A group's old `order` word was looked up in a plain object, so a
 *           word that every object has (`constructor`) found a function and
 *           the group threw instead of falling back to RGBW.
 *  past512  A group whose last fixtures run past channel 512 lost them without
 *           a word. `rigOverflow` says which group and how many fit, so the
 *           rig editor can say it.
 *  oscroot  OSCQuery's path is the OSC address: `GET /chromaglass/setting/dimmer`
 *           is the node for that address. The answer came only under
 *           `/oscquery`, a prefix no OSCQuery client knows to add.
 *  oscrange A setting's RANGE is the range the setting takes over OSC, which is
 *           the setting's own (Speed is 0 to 0.3, Plate Rock 0 to 3), the same
 *           numbers MIDI learn uses. Every node said 0 to 1.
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
import { encodeArtPollReply } from '../server/artnet.js';
import * as lightsEngine from '../server/lightsEngine.js';
import { oscQueryRespond } from '../server/oscquery.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createLightsEngine, normalizeFixtureGroup } = lightsEngine;

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const CAN_OWE = ['cmy', 'haze', 'bind', 'matrix', 'georef', 'order', 'past512', 'oscroot', 'oscrange', 'tour'];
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
      export { parseGdtfXml, parseOflFixture } from './src/lib/fixtureLibrary.ts';
      export { pickLook, forgetPicks, RECENT } from './src/lib/lookPick.ts';
      export { LEARNABLE_SETTINGS } from './src/lib/midi.ts';
    `,
    resolveDir: ROOT,
    loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
});
const { parseGdtfXml, parseOflFixture, pickLook, forgetPicks, RECENT, LEARNABLE_SETTINGS } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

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
  const withDimmer = stepBytes({ slots: ['d', 'c', 'm', 'y'], stride: 4 }, '#ffffff', 0, 4);
  const closed = (b) => same(b, [255, 255, 255]);
  const open = (b) => same(b, [0, 0, 0]);
  owedCheck('cmy', 'a blackout closes all three flags', closed(dark) && closed(black), open(dark) && open(black),
    `master 0 gives ${dark.join(' ')}, black gives ${black.join(' ')} (255 255 255 is dark, 0 0 0 is full white)`);
  check('white still opens all three flags', open(white), `white at master 1 gives ${white.join(' ')}`);
  check('red still closes magenta and yellow only', red[0] === 0 && red[1] === 255 && red[2] === 255, `red gives ${red.join(' ')}`);
  check('a head with a dimmer still goes dark by its dimmer', withDimmer[0] === 0, `d c m y at master 0 gives ${withDimmer.join(' ')}`);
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
  owedCheck('haze', 'its fog output is 0 until something asks for fog', !!g && lit[0] === 0 && dark[0] === 0,
    !!g && g.role === 'hold' && lit[0] > 0 && dark[0] === lit[0],
    hazer.error ?? `role ${g.role}, fog channel ${lit[0]} with the show up and ${dark[0]} at a blackout`);
  const par = attempt(() => parseOflFixture(JSON.stringify({
    name: 'Par 3', categories: ['Color Changer'],
    availableChannels: { Red: { capability: { type: 'ColorIntensity', color: 'Red' } }, Green: { capability: { type: 'ColorIntensity', color: 'Green' } }, Blue: { capability: { type: 'ColorIntensity', color: 'Blue' } } },
    modes: [{ name: '3ch', channels: ['Red', 'Green', 'Blue'] }],
  })).modes[0].group).value;
  check('a plain RGB par still imports as three colours', !!par && same(par.slots, ['r', 'g', 'b']) && par.stride === 3, par ? `slots ${par.slots.join(' ')}, stride ${par.stride}` : 'no group');
}

// ── bind ─────────────────────────────────────────────────────────────────
console.log('\nArtPollReply');
{
  const r = encodeArtPollReply({ ip: '10.0.0.42', universes: [0] });
  const bindIp = Array.from(r.slice(207, 211));
  const wrong = Array.from(r.slice(212, 216));
  owedCheck('bind', 'BindIp is at bytes 207 to 210 and BindIndex at 211', same(bindIp, [10, 0, 0, 42]) && r[211] === 1,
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
    modes: [{ name: '14ch', channels: ['Dimmer', { insert: 'matrixChannels', repeatFor: 'eachPixelXYZ', channelOrder: 'perPixel', templateChannels: ['Red $pixelKey', 'Green $pixelKey', 'Blue $pixelKey'] }, 'Strobe'] }],
  })).modes[0].group);
  const g = ofl.value;
  const want = ['d', ...'rgbrgbrgbrgb'.split(''), 'shutter'];
  owedCheck('matrix', 'an OFL mode that inserts its matrix channels keeps all 14', !!g && g.stride === 14 && same(g.slots, want),
    !!g && g.stride === 2 && same(g.slots, ['d', 'shutter']),
    ofl.error ?? `stride ${g.stride}, slots ${g.slots.join(' ')}`);

  const refs = [1, 4, 7, 10].map((o, i) => `<GeometryReference Name="P${i + 1}" Geometry="Pixel"><Break DMXBreak="1" DMXOffset="${o}"/></GeometryReference>`).join('');
  const channel = (offset, attr, geometry) => `<DMXChannel Offset="${offset}" Geometry="${geometry}"><LogicalChannel><ChannelFunction Attribute="${attr}"/></LogicalChannel></DMXChannel>`;
  const gdtf = (geometries, channels) => `<?xml version="1.0"?><GDTF DataVersion="1.2"><FixtureType Name="Ref Bar" Manufacturer="X"><Geometries>${geometries}</Geometries><DMXModes><DMXMode Name="m" Geometry="Base"><DMXChannels>${channels}</DMXChannels></DMXMode></DMXModes></FixtureType></GDTF>`;
  const rgb = (geometry) => channel(1, 'ColorAdd_R', geometry) + channel(2, 'ColorAdd_G', geometry) + channel(3, 'ColorAdd_B', geometry);
  const bar = attempt(() => parseGdtfXml(gdtf(`<Beam Name="Pixel"/><Geometry Name="Base">${refs}</Geometry>`, rgb('Pixel'))).modes[0].group);
  const b = bar.value;
  owedCheck('georef', 'a GDTF geometry repeated four times gives four sets of channels', !!b && b.stride === 12 && same(b.slots, 'rgbrgbrgbrgb'.split('')),
    !!b && b.stride === 3 && same(b.slots, ['r', 'g', 'b']),
    bar.error ?? `stride ${b.stride}, slots ${b.slots.join(' ')}`);
  const one = attempt(() => parseGdtfXml(gdtf('<Geometry Name="Base"><Beam Name="Pixel"/></Geometry>', rgb('Pixel'))).modes[0].group).value;
  check('a GDTF fixture with no repeated geometry is still three channels', !!one && one.stride === 3 && same(one.slots, ['r', 'g', 'b']), one ? `stride ${one.stride}, slots ${one.slots.join(' ')}` : 'no group');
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
  const over = attempt(() => lightsEngine.rigOverflow(rig));
  owedCheck('past512', 'a group that runs past channel 512 is named, with how many of it fit', same(over.value, [{ id: 'edge', fits: 1, count: 3 }]),
    typeof lightsEngine.rigOverflow !== 'function',
    over.error ? 'server/lightsEngine.js exports no rigOverflow' : `rigOverflow gives ${JSON.stringify(over.value)}, wanted [{"id":"edge","fits":1,"count":3}]`);
  const tail = Array.from(createLightsEngine().step(rig, { layers: [{ colour: '#ffffff', fill: 1 }], master: 1 }, 1 / 30).get(0).slice(507, 512));
  check('the fixtures that do fit are still lit to the last channel', same(tail.slice(0, 3), [255, 255, 255]) && tail[3] === 0 && tail[4] === 0, `channels 508 to 512 are ${tail.join(' ')}`);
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
  check('a path that is not an OSC address is left to the web app', ask('/index.html') === null && ask('/latest/') === null, 'GET /index.html and /latest/ are not answered');

  const tree = body(ask('/oscquery/chromaglass/setting'));
  const nodes = Object.entries(tree?.CONTENTS ?? {});
  const real = new Map(LEARNABLE_SETTINGS.map((s) => [s.key, s]));
  const off = []; let known = 0;
  for (const [key, node] of nodes) {
    const s = real.get(key); if (!s) continue; known += 1;
    const r = node.RANGE?.[0];
    if (!r || r.MIN !== s.min || r.MAX !== s.max) off.push(`${key} says ${r?.MIN} to ${r?.MAX}, is ${s.min} to ${s.max}`);
  }
  owedCheck('oscrange', 'each setting gives its own range', nodes.length > 0 && known >= 10 && off.length === 0,
    off.length > 0 && known >= 10,
    `${nodes.length} settings, ${known} of them learnable, ${off.length} with another range${off.length ? `: ${off.slice(0, 4).join('; ')}` : ''}`);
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
