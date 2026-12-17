#!/usr/bin/env node
/**
 * Does every engine message cross every host unchanged, and does the control
 * lane stay small enough to parse on the show's thread? (PLAN 50d-3,
 * 13-native-6b-1)
 *
 *   npm run enginewire
 *
 * The engine's messages (src/engine/messages.ts) are carried three ways: a
 * worker's postMessage, the Mac app's web view to Swift (JSON-shaped values
 * only), and Swift to the Node helper (JSON lines). The shape promises that
 * every control message survives JSON, so one codec serves all three. That
 * promise is easy to break without noticing: a field left `undefined` (JSON
 * drops it), a NaN (JSON writes null), a typed array (JSON writes an object of
 * keys), an ImageBitmap. Each of those arrives as something else on the Mac
 * and as itself in a worker, which is the two-hosts drift the shape exists to
 * prevent. So this builds one message of every type, from the real things
 * where they exist (the settings' defaults, a reading the real ear makes of
 * the synthetic band, a room reading at the real lattice), and requires each
 * to come back from JSON deep-equal to what went in.
 *
 * Every type, not most: `ENGINE_IN_TYPES` and `ENGINE_OUT_TYPES` are the
 * message unions' own keys (a `Record` over the union's `type`, so the
 * typecheck fails if a type has no rate), and this fails if any type has no
 * example here, or an example names a type the shape does not have.
 *
 * Controls, so a pass means something: the ear's reading as the ear holds it
 * (with its Float64Array spectrum) and the room's reading as the camera holds
 * it (Float32Array lattices) must FAIL the same round trip. If they passed,
 * the comparison would be too loose to catch what it is here for.
 *
 * Then the sizes. Each message's JSON bytes times its rate a second
 * (`ENGINE_IN_RATES`, `ENGINE_OUT_RATES`) is what it costs the lane in a show
 * at most. Two bars, for the two things a lane bar is for:
 *
 * - No one stream takes more than half the lane (256 KB a second). That is
 *   the bar for the ways the lane grows fat, each a control below: the whole
 *   settings object sent at a fader's rate (about 340 KB a second) where a
 *   patch belongs, a reading's lattices as decimal JSON (the room's were
 *   700 KB a second until they went as bytes), a film as pixels (megabytes).
 *   Today's two biggest are the ear's reading (about 165 KB a second) and
 *   the room's (135).
 * - The whole lane under 512 KB a second each way, a millisecond or two of
 *   JSON.parse a second (the run prints what it measured: 0.7 ms for today's
 *   370 KB on the cloud runner), under a fifth of a percent of the show's time.
 *
 * How the bars came to be where they are, since a new check's bar is a
 * choice: a first total of 256 KB, then 320, were set while the ear's
 * example was a silent reading (the band was handed to the analyser wrongly,
 * so every onset was empty and a reading 1.7 KB). With the ear hearing the
 * band its reading is 2.7 KB and the lane 370 KB, which is the same as the
 * settings object at a fader's rate on its own: a total alone cannot tell a
 * fat stream from a full lane, so the per-stream bar carries the controls.
 */
import { deepStrictEqual } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  ENGINE_IN_TYPES, ENGINE_OUT_TYPES, ENGINE_IN_RATES, ENGINE_OUT_RATES,
  readEngineIn, readEngineOut, wireReading, wireScene, sceneFromWire,
} from '../src/engine/messages.ts';
import { engineExamples } from './enginewire-examples.ts';
import { AnalyserEmulator, AudioFeatures } from '../src/lib/audioFeatures.ts';
import { SCENE_LATTICE } from '../src/lib/sceneSense.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { stream } from '../src/lib/rng.ts';
import { renderBand } from './band.mjs';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ─── Real inputs ──────────────────────────────────────────────

/*
 * The ear's reading after eight seconds of the synthetic band, read the way
 * the page's ear reads (the analyser emulator, sixty readings a second): the
 * reading with the most onsets in it, so its `beat` and every onset are filled.
 */
function earReading() {
  const sr = 48000, seconds = 8;
  const { pcm } = renderBand(seconds, sr);
  const an = new AnalyserEmulator(sr);
  const features = new AudioFeatures();
  let best = null, bestHits = -1;
  for (let i = 1; i < seconds * 60; i++) {
    const t = i / 60;
    const { bins, timeDomainData } = an.frame(pcm, Math.round(t * sr), 1 / 60);
    const r = features.update({ bins, timeDomainData, scale: 'db', sampleRate: sr, fftSize: an.fftSize }, t, false);
    const hits = Object.values(r.onsets).filter((o) => o.hit).length;
    if (hits > bestHits && t > 2) { bestHits = hits; best = structuredClone(r); }
  }
  return { reading: best, hits: bestHits };
}

/** A room reading as the camera makes one: three 24 by 24 lattices of floats and two people. */
function sceneReading() {
  const r = stream('enginewire.scene');
  const n = SCENE_LATTICE * SCENE_LATTICE;
  const lat = () => Float32Array.from({ length: n }, () => r.signed() * 0.37);
  const person = (id) => ({ id, x: r.float(), y: r.float(), vx: r.signed(), vy: r.signed(), area: 0.04, age: 3.2, still: 0.1, fresh: false });
  return {
    lattice: SCENE_LATTICE, flowX: lat(), flowY: lat(), motion: lat(),
    energy: 0.42, motionHighFreq: 0.13, motionOverTime: 0.27, raw: 0.31,
    centroidX: 0.48, centroidY: 0.55, dirX: 0.2, dirY: -0.1, spread: 0.33,
    brightness: 0.61, hue: 0.12, chroma: 0.4, people: [person(1), person(2)], crowd: 2, at: 12345.678,
  };
}

const { reading, hits } = earReading();
const scene = sceneReading();
const { IN, OUT, variants, counts } = engineExamples(reading, scene);
const bands = IN.ear.bands;

// The ear heard the band: a silent reading has no onsets, and every check on its fields would be 0 against 0.
check('the ear heard the synthetic band', !reading.silent && hits >= 2 && reading.kick > 0, `${hits} sources hit at once, kick ${reading.kick.toFixed(3)}`);

// ─── Every type has an example, and nothing else does ─────────

const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
check('every host-to-engine type has an example', same(Object.keys(IN), ENGINE_IN_TYPES),
  `${ENGINE_IN_TYPES.length} types; missing ${ENGINE_IN_TYPES.filter((t) => !(t in IN)).join(',') || 'none'}; extra ${Object.keys(IN).filter((t) => !ENGINE_IN_TYPES.includes(t)).join(',') || 'none'}`);
check('every engine-to-host type has an example', same(Object.keys(OUT), ENGINE_OUT_TYPES),
  `${ENGINE_OUT_TYPES.length} types; missing ${ENGINE_OUT_TYPES.filter((t) => !(t in OUT)).join(',') || 'none'}`);
console.log(`       (${counts.commands} commands, ${counts.asks} asks, ${counts.answers} answers, ${counts.events} events, ${counts.renderActs} render acts: the typecheck holds each map to its union, \`npm run lint\`)`);
check('each example is the type it is filed under', [...Object.entries(IN), ...Object.entries(OUT)].every(([k, m]) => m.type === k));

// ─── The round trip ───────────────────────────────────────────

const roundTrips = (m) => { try { deepStrictEqual(JSON.parse(JSON.stringify(m)), m); return null; } catch (e) { return String(e.message).split('\n').slice(0, 3).join(' '); } };
for (const [k, m] of Object.entries(IN)) { const err = roundTrips(m); check(`host → engine "${k}" survives JSON unchanged`, !err, err ?? ''); }
for (const [k, m] of Object.entries(OUT)) { const err = roundTrips(m); check(`engine → host "${k}" survives JSON unchanged`, !err, err ?? ''); }
{
  const bad = variants.map((m) => [m, roundTrips(m)]).filter(([, e]) => e);
  check(`every other variant (${variants.length}: each command, ask, answer, event, render act, picture, null reading) survives JSON unchanged`, !bad.length,
    bad.map(([m, e]) => `${m.type}: ${e}`).join('; '));
}

// The controls: the readings as the page holds them must not survive.
check('control: the ear\'s own reading (typed-array spectrum) fails the round trip', reading.spectrum instanceof Float64Array && roundTrips({ type: 'ear', at: 1, bands, reading }) !== null,
  reading.spectrum ? `spectrum ${reading.spectrum.length} bins` : 'the ear made no spectrum: the control measures nothing');
check('control: the camera\'s own reading (Float32Array lattices) fails the round trip', roundTrips({ type: 'scene', at: 1, which: 'room', reading: scene }) !== null);
check('control: a field left undefined fails the round trip', roundTrips({ type: 'tempo', at: 1, reading: { period: 500, beatAt: undefined, source: 'tap', seq: 1 } }) !== null);

// What the wire keeps of the readings: every number the frame reads, nothing it does not.
/*
 * The fields the frame reads of a reading, written out (lib/audioFeatures.ts's
 * AudioReading less `spectrum`), not taken from what wireReading keeps: a
 * field the ear adds later shows here as one the wire carries unasked.
 */
const READ_FIELDS = ['beat', 'time', 'level', 'kick', 'bass', 'snare', 'hats', 'note', 'tonalLow', 'tonalMid', 'tonalHigh', 'pitch', 'pitchClass',
  'pitchSettleS', 'pitchFine', 'chroma', 'brightness', 'timbre', 'complexity', 'bands', 'onsets', 'db', 'hzPerBin', 'floor', 'silent'];
const wr = wireReading(reading);
const missing = READ_FIELDS.filter((k) => reading[k] !== undefined && !(k in wr)), extra = Object.keys(wr).filter((k) => !READ_FIELDS.includes(k));
check('the wire reading carries the fields the frame reads and nothing else', !missing.length && !extra.length && !('spectrum' in wr),
  `${Object.keys(wr).length} fields; missing ${missing.join(',') || 'none'}; unlisted ${extra.join(',') || 'none'}`);
check('control: a typed array in a reading other than the spectrum is refused, not spread into an object', (() => { try { wireReading({ ...reading, chroma: new Float32Array(12) }); return false; } catch { return true; } })());
check('the wire reading\'s numbers are the ear\'s', wr.kick === reading.kick && wr.chroma.every((v, i) => v === reading.chroma[i]) && wr.onsets.kick.strength === reading.onsets.kick.strength);
const ws = wireScene(scene);
const back = sceneFromWire(JSON.parse(JSON.stringify(ws)));
check('the scene\'s flow lattices come back from the wire the camera\'s floats to the bit',
  back.flowX.length === SCENE_LATTICE ** 2 && back.flowX.every((v, i) => Object.is(v, scene.flowX[i])) && back.flowY.every((v, i) => Object.is(v, scene.flowY[i])),
  `${back.flowX.length} + ${back.flowY.length} floats`);
check('the scene\'s numbers and people come back from the wire', back.energy === scene.energy && back.crowd === scene.crowd && back.people.length === 2 && back.people[1].vx === scene.people[1].vx);

// ─── The guards a host reads its pipe with ────────────────────

check('readEngineIn takes every host-to-engine message', Object.values(IN).every((m) => readEngineIn(JSON.parse(JSON.stringify(m))) !== null));
check('readEngineOut takes every engine-to-host message', Object.values(OUT).every((m) => readEngineOut(JSON.parse(JSON.stringify(m))) !== null));
check('the guards refuse a line whose type this version does not know', [null, 3, 'ear', {}, { type: 'drawn' }, { type: 'toString' }].every((x) => readEngineIn(x) === null && readEngineOut(x) === null)
  && readEngineIn(OUT.shot) === null && readEngineOut(IN.ear) === null);

// ─── Sizes and rates ──────────────────────────────────────────

const LANE_BAR = 512 * 1024, STREAM_BAR = LANE_BAR / 2;
const bytes = (m) => Buffer.byteLength(JSON.stringify(m));
const streams = [];
const table = (name, msgs, rates) => {
  console.log(`\n  ${name}: type, bytes, sends a second at most, bytes a second`);
  let total = 0;
  for (const [k, m] of Object.entries(msgs)) {
    const b = bytes(m), hz = rates[k], s = b * hz; total += s;
    streams.push({ name: `${name} ${k}`, s });
    console.log(`    ${k.padEnd(11)} ${String(b).padStart(7)} B  ${String(hz).padStart(4)}/s  ${String(s).padStart(8)} B/s`);
  }
  console.log(`    total ${(total / 1024).toFixed(1)} KB a second\n`);
  return total;
};
const inTotal = table('host → engine', IN, ENGINE_IN_RATES);
const outTotal = table('engine → host', OUT, ENGINE_OUT_RATES);
// What parsing a second of the lane costs on this machine (informational: the bar is in bytes so it does not move with the runner).
{
  const lines = [...Object.entries(IN)].flatMap(([k, m]) => Array(ENGINE_IN_RATES[k]).fill(JSON.stringify(m)));
  const t0 = performance.now(); for (let r = 0; r < 20; r++) for (const l of lines) JSON.parse(l);
  console.log(`  parsing one second of the host → engine lane took ${((performance.now() - t0) / 20).toFixed(2)} ms here\n`);
}
const fat = streams.filter((x) => x.s > STREAM_BAR);
check(`no one stream takes more than half the lane (${STREAM_BAR / 1024} KB a second)`, !fat.length,
  fat.length ? fat.map((x) => `${x.name} ${(x.s / 1024).toFixed(0)} KB/s`).join(', ') : `biggest ${streams.sort((a, b) => b.s - a.s)[0].name} ${(streams[0].s / 1024).toFixed(0)} KB/s`);
check(`host → engine lane under ${LANE_BAR / 1024} KB a second at full rate`, inTotal < LANE_BAR, `${(inTotal / 1024).toFixed(1)} KB/s`);
check(`engine → host lane under ${LANE_BAR / 1024} KB a second at full rate`, outTotal < LANE_BAR, `${(outTotal / 1024).toFixed(1)} KB/s`);
// The stream bar's controls: each way the lane grows fat breaks it.
check('control: the whole settings object sixty times a second breaks the stream bar', bytes(DEFAULT_SETTINGS) * 60 > STREAM_BAR, `${(bytes(DEFAULT_SETTINGS) * 60 / 1024).toFixed(0)} KB/s`);
const decimalScene = { ...IN.scene, reading: { ...scene, flowX: Array.from(scene.flowX), flowY: Array.from(scene.flowY), motion: Array.from(scene.motion) } };
check('control: the room\'s lattices as decimal JSON break the stream bar', bytes(decimalScene) * ENGINE_IN_RATES.scene > STREAM_BAR, `${(bytes(decimalScene) * ENGINE_IN_RATES.scene / 1024).toFixed(0)} KB/s`);
// Film frames go by reference: the same frame as base64 pixels at the film's rate is the lane the pictures were taken off.
const filmPixels = { type: 'picture', at: 1, use: 'film', picture: { kind: 'pixels', width: 320, height: 180, rgba: Buffer.alloc(320 * 180 * 4).toString('base64') } };
check('control: a small film as pixels at its own rate breaks the lane bar many times over', bytes(filmPixels) * ENGINE_IN_RATES.picture > 10 * LANE_BAR, `${(bytes(filmPixels) * ENGINE_IN_RATES.picture / 1048576).toFixed(1)} MB/s`);

// ─── Both hosts carry this set itself ─────────────────────────

/*
 * The shape is settled when the hosts that serve it carry it, not a copy of
 * it. Two hosts do today: the web's worker (50d-5e, `?engine=worker`), whose
 * page and worker say `ToWorker` and `FromWorker` to each other
 * (`workerLane.ts`), and the Mac helper's engine lane (13-native-6b-1,
 * `scripts/dawnplate-engine.ts`). Each also has a lane of its own beside the
 * engine's: the worker's carries the page's globals, the frame ask, the
 * screen's retry and a few first cuts waiting on a word this set does not
 * have yet (`cover`, `film`, `pour`: adding a word is the owner's call,
 * 50d-5e-1b and 50d-5e-2b); the Mac host's is 6a's draw and drawn.
 *
 * What drifts there, and what this reads for, from the source with the
 * typecheck's own parser (no regular expressions over TypeScript):
 *
 * - A lane that re-declares an engine message instead of naming the union
 *   (a `{ type: 'settings', ... }` of its own) would carry a second
 *   vocabulary that only one host knows, so each host's lane must name
 *   `EngineIn` and `EngineOut` themselves.
 * - A side message named like an engine one (a worker message called `ask`
 *   or `shot`) is read as the engine's by whichever switch sees it first, so
 *   no side type may share a name with an engine type, either way. (The
 *   worker's own `tilt` beside the set's `tilt` command is not that: commands
 *   ride inside `command`, a level down.)
 * - A worker switch with no case for a type drops that message without a
 *   word (TypeScript does not require a switch to be exhaustive), so every
 *   type the worker can be sent has a case: the ones it holds without acting
 *   on are named in one clause and printed here, so what the worker does not
 *   serve yet is in the run's output, not found by reading.
 */
const nodeRequire = createRequire(import.meta.url);
const ts = nodeRequire('typescript');
const parse = (path, text = readFileSync(path, 'utf8')) => ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
const find = (node, pred) => {
  let hit;
  const walk = (n) => { if (hit) return; if (pred(n)) hit = n; else ts.forEachChild(n, walk); };
  walk(node);
  return hit;
};
/** A union type alias's members: the literal `type` of each object written out in it, and the text of each type it names. */
const laneOf = (sf, name) => {
  const decl = find(sf, (n) => ts.isTypeAliasDeclaration(n) && n.name.text === name);
  if (!decl) return null;
  const members = ts.isUnionTypeNode(decl.type) ? decl.type.types : [decl.type];
  const own = [], refs = [];
  for (const t of members) {
    if (!ts.isTypeLiteralNode(t)) { refs.push(t.getText(sf).replace(/\s+/g, ' ')); continue; }
    const p = t.members.find((x) => ts.isPropertySignature(x) && x.name.getText(sf) === 'type');
    own.push(p?.type && ts.isLiteralTypeNode(p.type) && ts.isStringLiteral(p.type.literal) ? p.type.literal.text : '(no literal type)');
  }
  return { own, refs };
};
/** The case labels of the first `switch (m.type)` under a node, and the labels whose clause does nothing but return. */
const switchOf = (node) => {
  const sw = find(node, (n) => ts.isSwitchStatement(n) && n.expression.getText() === 'm.type');
  if (!sw) return null;
  const labels = [], held = [];
  let run = [];
  for (const c of sw.caseBlock.clauses) {
    if (ts.isCaseClause(c) && ts.isStringLiteral(c.expression)) run.push(c.expression.text);
    if (!c.statements.length) continue;
    labels.push(...run);
    const only = c.statements.length === 1 && ts.isReturnStatement(c.statements[0]) && !c.statements[0].expression;
    if (only) held.push(...run);
    run = [];
  }
  return { labels: [...labels, ...run], held, hasDefault: sw.caseBlock.clauses.some((c) => ts.isDefaultClause(c)) };
};
const shadows = (own, engine) => own.filter((t) => engine.includes(t));
const ENGINE_TYPES = [...ENGINE_IN_TYPES, ...ENGINE_OUT_TYPES];

const laneSf = parse('src/engine/workerLane.ts');
const toW = laneOf(laneSf, 'ToWorker'), fromW = laneOf(laneSf, 'FromWorker');
const openDecl = find(laneSf, (n) => ts.isInterfaceDeclaration(n) && n.name.text === 'WorkerOpen');
const openExtends = openDecl?.heritageClauses?.flatMap((h) => h.types.map((t) => t.getText(laneSf))) ?? [];
check('the worker\'s lane carries the host-to-engine set itself (EngineIn, its open extended), not a copy',
  !!toW && toW.refs.includes('Exclude<EngineIn, OpenMsg>') && toW.refs.includes('WorkerOpen') && openExtends.includes('OpenMsg'),
  toW ? `names ${toW.refs.join(', ')}; WorkerOpen extends ${openExtends.join(', ') || 'nothing'}` : 'no ToWorker in workerLane.ts');
check('the worker\'s lane carries the engine-to-host set itself (EngineOut), not a copy', !!fromW && fromW.refs.includes('EngineOut'),
  fromW ? `names ${fromW.refs.join(', ')}` : 'no FromWorker in workerLane.ts');
const sideTypes = [...(toW?.own ?? []), ...(fromW?.own ?? [])];
const shadowed = shadows(sideTypes, ENGINE_TYPES);
check('no message of the worker\'s own lane is named like an engine message, either way', !!toW && !!fromW && !shadowed.length && !sideTypes.includes('(no literal type)'),
  shadowed.length ? `shadowed: ${shadowed.join(', ')}` : `page → worker ${toW?.own.join(', ')}; worker → page ${fromW?.own.join(', ')}`);

const hostSf = parse('src/engine/workerHost.ts');
const takeFn = find(hostSf, (n) => ts.isArrowFunction(n) && n.parameters.length === 1 && n.parameters[0].type?.getText(hostSf) === 'ToWorker');
const workerSwitch = takeFn && switchOf(takeFn);
const toTypes = [...ENGINE_IN_TYPES, ...(toW?.own ?? [])];
const unnamed = workerSwitch ? toTypes.filter((t) => !workerSwitch.labels.includes(t)) : toTypes;
check('the worker\'s switch has a case for every message it can be sent, the engine\'s and its own', !!workerSwitch && !unnamed.length,
  workerSwitch ? (unnamed.length ? `no case: ${unnamed.join(', ')}` : `${toTypes.length} types`) : 'no (m: ToWorker) => switch (m.type) in workerHost.ts');
if (workerSwitch) {
  const servedIn = ENGINE_IN_TYPES.filter((t) => !workerSwitch.held.includes(t));
  console.log(`  the worker acts on ${servedIn.length} of ${ENGINE_IN_TYPES.length} host-to-engine types; holds without acting: ${workerSwitch.held.join(', ') || 'none'} (open is its door's, worker.ts)`);
}

const macSf = parse('scripts/dawnplate-engine.ts');
const macTake = find(macSf, (n) => ts.isMethodDeclaration(n) && n.name.getText(macSf) === 'take');
const macParam = macTake?.parameters[0]?.type?.getText(macSf).replace(/\s+/g, ' ') ?? '';
const macSwitch = macTake && switchOf(macTake);
check('the Mac helper\'s lane takes the host-to-engine set itself (EngineIn), and counts what it does not serve yet',
  /^Exclude<EngineIn\b/.test(macParam) && !!macSwitch?.hasDefault, `take(m: ${macParam || '?'})`);
if (macSwitch) console.log(`  the Mac helper's lane serves ${macSwitch.labels.join(', ')} (its host opens and closes); counts the other ${ENGINE_IN_TYPES.length - 2 - macSwitch.labels.length}`);

// The readers' controls: each drift above, written into a lane of its own, is caught.
{
  const bad = parse('bad.ts', "type ToWorker = Exclude<EngineIn, OpenMsg> | { type: 'cover'; hand: number } | { type: 'settings'; patch: object };");
  const lane = laneOf(bad, 'ToWorker');
  check('control: a side lane that re-declares an engine message is read as shadowing it', shadows(lane.own, ENGINE_TYPES).join() === 'settings', lane.own.join(', '));
  const copy = parse('copy.ts', "type FromWorker = { type: 'shot'; frame: number } | { type: 'store'; write: unknown };");
  check('control: a lane that copies the set instead of naming it does not carry it', !laneOf(copy, 'FromWorker').refs.includes('EngineOut'));
  const sw = switchOf(parse('sw.ts', "const f = (m) => { switch (m.type) { case 'settings': go(); return; case 'hello': case 'render': return; } };"));
  const missing = ENGINE_IN_TYPES.filter((t) => !sw.labels.includes(t));
  check('control: a switch missing cases is read as missing them, and a held clause as held',
    missing.includes('desk') && !missing.includes('settings') && sw.held.join() === 'hello,render', `missing ${missing.length}, held ${sw.held.join(', ')}`);
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} enginewire checks pass`);
process.exit(failed.length ? 1 : 0);
