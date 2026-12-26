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
import { filmBoxChecks } from './enginewire-films.mjs';
import { AnalyserEmulator, AudioFeatures } from '../src/lib/audioFeatures.ts';
import { SCENE_LATTICE } from '../src/lib/sceneSense.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { stream } from '../src/lib/rng.ts';
import { renderBand } from './band.mjs';
import { runInNewContext } from 'node:vm';
import { wireOf, filmCommand, MAC_FILM_LINE, MAC_WORKER_WORDS, MAC_HELPER_WORDS, MAC_APP_WORDS } from '../src/engine/macWire.ts';
import { lookOf, makeFilmFollow } from '../src/engine/macFilm.ts';
import { macThread, macEngineDoor, hearMacTake } from '../src/components/plateMac.ts';
import { isTakeAnswer, recordLine, STILL_LINE, MAC_TAKE_ANSWERS, fileName } from '../src/engine/macTake.ts';
import { makePagePictures, MARK_PIXELS } from '../src/components/plateWorkerPictures.ts';
import { bytesFromB64 } from '../src/engine/messages.ts';
import { makeInbox, settingsAfter, settingsChange, settingsPatch } from '../src/engine/inbox.ts';
import { logoRevealInks } from '../src/lib/logoReveal.ts';
import { makeWorkerPictures } from '../src/engine/workerPictures.ts';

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
 * engine's: the worker's carries the page's globals, the frame ask and the
 * screen's retry; the Mac host's is 6a's draw and drawn. The worker's lane
 * also held first cuts that waited on a word this set did not have: `cover`
 * until the set took it (50d-5e-1b), then the film's kind (`film`) and the
 * poured video's frames (`pour`), a command and a picture since the owner
 * said to add both words (50d-5e-2b).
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
if (macSwitch) console.log(`  the Mac helper's lane serves ${macSwitch.labels.join(', ')} (its host opens, closes and opens again: 6b-13); counts the other ${ENGINE_IN_TYPES.length - 2 - macSwitch.labels.length}`);

// The readers' controls: each drift above, written into a lane of its own, is caught.
{
  const bad = parse('bad.ts', "type ToWorker = Exclude<EngineIn, OpenMsg> | { type: 'tilt'; x: number } | { type: 'settings'; patch: object };");
  const lane = laneOf(bad, 'ToWorker');
  check('control: a side lane that re-declares an engine message is read as shadowing it', shadows(lane.own, ENGINE_TYPES).join() === 'settings', lane.own.join(', '));
  const copy = parse('copy.ts', "type FromWorker = { type: 'shot'; frame: number } | { type: 'store'; write: unknown };");
  check('control: a lane that copies the set instead of naming it does not carry it', !laneOf(copy, 'FromWorker').refs.includes('EngineOut'));
  const sw = switchOf(parse('sw.ts', "const f = (m) => { switch (m.type) { case 'settings': go(); return; case 'hello': case 'render': return; } };"));
  const missing = ENGINE_IN_TYPES.filter((t) => !sw.labels.includes(t));
  check('control: a switch missing cases is read as missing them, and a held clause as held',
    missing.includes('desk') && !missing.includes('settings') && sw.held.join() === 'hello,render', `missing ${missing.length}, held ${sw.held.join(', ')}`);
}

// ─── The page's plate on the Mac helper (PLAN 13-native-6b-7) ─────────────
/*
 * In the Mac app's page mode the page plays its worker plate, but the worker's
 * messages go to the Dawn helper as JSON lines through the app (engine.js's door,
 * plateMac.ts, macWire.ts, ShowWindow.swift, DawnPlate.swift), and the helper's
 * typed lines come back the same way. Swift cannot be built here, so what this can
 * hold is every piece the cloud can run, and the seams between them:
 *
 * - `wireOf` decides, for every message the page can send its worker, whether it
 *   crosses as a line or stays on the page with a reason. Every type, from the
 *   lane's own list (the reader above), so a new ToWorker type with no example
 *   fails here as well as in the typecheck's `never`.
 * - What crosses is what went in, byte for byte through JSON: the wire never
 *   rewrites a message, except `open`, which crosses as the engine's OpenMsg and
 *   nothing of the worker's but its press counts (no globals, rect, frame or calls:
 *   the helper has its own surfaces and no page; the counts go so a helper opened
 *   mid-show starts where the page stands, 50d-5b-5), with the settings, desk and
 *   counts unchanged.
 * - The worker's own words the helper acts on (tilt, retry, film) cross, and the
 *   helper routes them past the engine's reader (dawnplate-host.mjs); the cover
 *   glass's press crosses as the engine's `cover` (50d-5e-1b), read by it.
 * - The app's own word (`rect`, the canvas's box on the page, 6b-14) crosses for the
 *   Mac app, which places its Metal layer under the canvas with it and keeps it there.
 * - The door itself: engine.js run in a stand-in window, its line reaching the
 *   app's wire as `{ name: 'engine', body }`, the app's reply (Bridge.emit's very
 *   shape) reaching the page's listener, and the door absent off this Mac.
 *
 * Controls: a wire that passes the worker's open through whole fails the open's
 * check; a stand-in window on the web's address gets no door.
 */
// Stand-ins that do not survive JSON, as the real port and bitmap do not: if either crossed,
// the "crosses unchanged" check below would read it changed and fail.
const earChannel = new MessageChannel();
const earPortStandIn = earChannel.port1;
class BitmapStandIn { constructor() { this.width = 64; this.height = 32; } close() {} }
const worker = {
  open: {
    ...IN.open,
    counts: { seeds: 3, clears: 1, drains: 0 },
    globals: { href: 'http://localhost:5173/?plate=worker', origin: 1700000000000.5, innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2, storage: {}, media: {}, visibility: 'visible' },
    rect: { left: 0, top: 0, width: 1440, height: 900 },
    frame: null,
    calls: { aim: true, pinch: false },
  },
  tilt: { type: 'tilt', x: 0.12, y: -0.3, at: 81234.567 },
  draw: { type: 'draw', ts: 81234.567 },
  earPort: { type: 'earPort', port: earPortStandIn },
  rect: { type: 'rect', rect: { left: 0, top: 0, width: 1440, height: 900 } },
  // The page's canvas after a GPU crash (54r-4g): only the page has one to give, so it stays there.
  canvas: { type: 'canvas', canvas: new BitmapStandIn(), rect: { left: 0, top: 0, width: 1440, height: 900 } },
  frame: { type: 'frame', frame: { top: 10, left: 20, width: 600, height: 400 } },
  calls: { type: 'calls', calls: { aim: true, pinch: true } },
  visibility: { type: 'visibility', visibility: 'hidden' },
  license: { type: 'license' },
  retry: { type: 'retry' },
  fingerMap: { type: 'fingerMap', map: { left: 0, top: 40, width: 1440, height: 860, layer: 0, spread: 0, reach: false } },
  filmPlay: { type: 'filmPlay', src: { kind: 'file', name: 'drift.mov', size: 123456 }, paused: false, time: 12.345, rate: 1 },
  media: { type: 'media', media: { '(dynamic-range: high)': true, '(color-gamut: p3)': true, '(pointer: coarse)': false, '(any-pointer: fine)': true } },
  handMark: { type: 'handMark', at: 81.234 },
  take: { type: 'take', fps: 60 },
  copies: { type: 'copies', wants: { pad: true, live: { kind: 'stack', size: { width: 1920, height: 1080 } }, tv: false, ndi: true, every: false, sdr: false } },
  copied: { type: 'copied' },
};
const toWorker = { ...IN, ...worker };
const ownTypes = toW?.own ?? [];
check('6b-7: every message the page can send its worker has a Mac wire example', !!toW && same(Object.keys(toWorker), [...ENGINE_IN_TYPES, ...ownTypes].filter((t, i, a) => a.indexOf(t) === i)),
  `${Object.keys(toWorker).length} examples; lane's own ${ownTypes.join(', ')}; missing ${[...ENGINE_IN_TYPES, ...ownTypes].filter((t) => !(t in toWorker)).join(',') || 'none'}`);

const OPEN_KEYS = ['type', 'width', 'height', 'dpr', 'target', 'role', 'settings', 'desk', 'counts'];
const openIsEngineOnly = (line, from) => {
  const back = JSON.parse(JSON.stringify(line));
  const keys = Object.keys(back);
  const errs = [];
  if (!same(keys, OPEN_KEYS)) errs.push(`keys ${keys.join(',')}`);
  if (back.target?.kind !== 'surfaces' || !Array.isArray(back.target.ids) || back.target.ids.length) errs.push(`target ${JSON.stringify(back.target)}`);
  try { deepStrictEqual(back.settings, from.settings); deepStrictEqual(back.desk, from.desk); } catch { errs.push('settings or desk changed'); }
  try { deepStrictEqual(back.counts, from.counts); } catch { errs.push(`counts ${JSON.stringify(back.counts)} for ${JSON.stringify(from.counts)}`); }
  if (back.width !== from.width || back.height !== from.height || back.dpr !== from.dpr || back.role !== from.role) errs.push('size or role changed');
  return errs;
};
const crossed = [], stayed = [];
for (const [k, m] of Object.entries(toWorker)) {
  const w = wireOf(m);
  if ('drop' in w) { stayed.push(k); check(`6b-7: "${k}" stays on the page with its own reason`, typeof w.drop === 'string' && w.drop.length > 10 && !w.drop.startsWith('no Mac wire for'), w.drop); continue; }
  crossed.push(k);
  if (k === 'open') {
    const errs = openIsEngineOnly(w.line, m);
    check('6b-7: the worker\'s open crosses as the engine\'s open alone: surfaces target, settings, desk and press counts unchanged', !errs.length, errs.join('; ') || `${JSON.stringify(w.line).length} bytes`);
  } else {
    let err = null;
    try { deepStrictEqual(JSON.parse(JSON.stringify(w.line)), m); } catch (e) { err = String(e.message).split('\n').slice(0, 3).join(' '); }
    check(`6b-7: "${k}" crosses to the helper unchanged`, w.line === m && !err, err ?? '');
  }
}
console.log(`  crosses: ${crossed.join(', ')}\n  stays on the page: ${stayed.join(', ')}`);
earChannel.port1.close();
// Which stay is a decision, written here: each of these has no meaning off the page (its
// canvas, its frame asks, a port, pixels that are the IOSurface lane's) or would reach a
// reader that refuses it. A new crossing or a new staying type changes this list on purpose.
// `pour` left it in 50d-5e-2b, when the poured video's frames became a `picture` (one that
// still stays, checked below), and `rect` in 13-native-6b-14: the canvas's box on the page crosses for the
// Mac app, which places its Metal layer under it and sizes the helper's surfaces from it
// (and never sends it on to the helper, checked below). `take` joined it in 50c-2m: the word
// tells a web worker that the page's take asks its capture track for each image, which only
// a Chromium page does (lib/takeFrame.ts `canAskFrames`), and the app's page is WebKit.
// `media` and `handMark` joined it with 50d-5e-5 and 50d-5e-6c: the helper has no page to answer
// a media query for (the app asks the system what its screen can show, and tells it), and the
// Mac's ear is read on the page itself (engine/macEar.ts), beside the marks of the hands.
// The frame copies' two words (50d-5e-8) read the web worker's canvas, which the app has none of.
const STAYS = ['resize', 'canvas', 'draw', 'earPort', 'frame', 'calls', 'visibility', 'license', 'media', 'handMark', 'take', 'copies', 'copied'];
check('6b-7: exactly the page\'s own business stays on the page', same(stayed, STAYS),
  `stays ${stayed.join(', ')}; expected ${STAYS.join(', ')}`);
check('6b-7: every engine message but resize crosses (resize: the helper\'s plate is the app\'s square)', ENGINE_IN_TYPES.every((t) => t === 'resize' || crossed.includes(t)) && stayed.includes('resize'),
  `engine types staying: ${ENGINE_IN_TYPES.filter((t) => !crossed.includes(t)).join(', ') || 'none'}`);
{
  const bitmap = { ...IN.picture, picture: { kind: 'bitmap', bitmap: new BitmapStandIn(), width: 64, height: 32 } };
  const w = wireOf(bitmap);
  check('6b-7: a bitmap picture stays on the page (it cannot cross JSON), a surface one crosses', 'drop' in w && crossed.includes('picture') && IN.picture.picture.kind !== 'bitmap', 'drop' in w ? w.drop : 'crossed');
}
/*
 * 50d-5e-2b: the film's kind is the engine's command and the poured video's
 * frames are the engine's picture, and the app's Swift still reads the kind as
 * the line it always read (`{type:'film', kind}`: DawnPlate.swift takes it to
 * start the file itself). So on this one road the command is written as the old
 * line and read back as the command by the helper. Held here: the line is that
 * line and nothing else, every kind comes back as the command it left as, no
 * other command is touched, and a pour never crosses (the app plays the video).
 */
{
  const kinds = ['file', 'camera', 'window', 'none'];
  const bad = [];
  for (const kind of kinds) {
    const said = { type: 'command', at: 81234.5, source: 'desk', command: { op: 'film', kind } };
    const w = wireOf(said);
    const line = 'line' in w ? JSON.parse(JSON.stringify(w.line)) : null;
    if (!line || !same(Object.keys(line).sort(), ['kind', 'type']) || line.type !== 'film' || MAC_FILM_LINE !== 'film' || line.kind !== kind) { bad.push(`${kind} went as ${JSON.stringify(line)}`); continue; }
    try { deepStrictEqual(filmCommand(line, 81234.5).command, said.command); } catch { bad.push(`${kind} came back as ${JSON.stringify(filmCommand(line, 81234.5))}`); }
    if (readEngineIn(filmCommand(line, 81234.5)) === null) bad.push(`${kind}: the engine's reader refuses it`);
  }
  check('50d-5e-2b: the film\'s kind crosses to the app as the line its Swift reads, and comes back as the engine\'s command', !bad.length, bad.join('; ') || kinds.join(', '));
  const others = variants.filter((m) => m.type === 'command' && m.command.op !== 'film');
  const moved = others.filter((m) => { const w = wireOf(m); return !('line' in w) || w.line !== m; });
  check('50d-5e-2b: every other command crosses as itself', others.length >= 28 && !moved.length, `${others.length} commands; changed ${moved.map((m) => m.command.op).join(', ') || 'none'}`);
  const pours = variants.filter((m) => m.type === 'picture' && m.use === 'pour');
  const out = pours.filter((m) => !('drop' in wireOf(m)));
  check('50d-5e-2b: a poured video\'s frame and its end stay on the page (the app has no reader for them)', pours.length === 2 && pours.some((m) => m.picture === null) && !out.length, `${pours.length} pours, ${out.length} crossed`);
}
check('6b-7: the worker\'s own types that cross are exactly the words the helper routes (to its app, or kept by its finger lane: 6b-4) and the words the app keeps (6b-14, 6b-3b)',
  MAC_WORKER_WORDS.length > 0 && MAC_HELPER_WORDS.length > 0 && MAC_APP_WORDS.length > 0 && same(crossed.filter((t) => ownTypes.includes(t)), [...MAC_WORKER_WORDS, ...MAC_HELPER_WORDS, ...MAC_APP_WORDS].filter((t, i, a) => a.indexOf(t) === i)),
  `the lane's own that cross: ${crossed.filter((t) => ownTypes.includes(t)).join(', ')}; the helper's words: ${[...MAC_WORKER_WORDS, ...MAC_HELPER_WORDS].join(', ')}; the app's: ${MAC_APP_WORDS.join(', ')}`);
{
  const host = readFileSync('scripts/dawnplate-host.mjs', 'utf8');
  const entry = readFileSync('scripts/dawnplate-entry.ts', 'utf8');
  // The engine lane's handler, from its head to the next top-level function: the words'
  // guard must be its first statement's kind and come before the engine's reader, which
  // refuses a type it does not have (a fault). Text, not a run: the host needs Dawn.
  const head = host.indexOf('async function engineIn');
  const body = head < 0 ? '' : host.slice(head, host.indexOf('\nfunction ', head + 1) > 0 ? host.indexOf('\nfunction ', head + 1) : undefined);
  const guard = body.indexOf('if (app && plate.MAC_WORKER_WORDS.includes(raw?.type)) {');
  const reader = body.indexOf('plate.readEngineIn(raw)');
  const sends = guard >= 0 ? body.slice(guard, body.indexOf('}', guard)) : '';
  check('6b-7: the helper sends those words to its app before the engine\'s reader (which would refuse them)',
    guard >= 0 && reader > guard && /app\.send\(raw\);\s*return;/.test(sends) && /export \{ MAC_WORKER_WORDS, MAC_HELPER_WORDS \}/.test(entry),
    `guard at ${guard}, reader at ${reader} in engineIn`);
  // 50d-5e-2b: the film's line is not the engine's either, so its branch has to stand before
  // the reader as the words' does, and hand the app the command and not the raw line.
  const film = body.indexOf('raw?.type === plate.MAC_FILM_LINE');
  check('50d-5e-2b: the helper reads the film\'s line back into the command before the engine\'s reader',
    film > guard && reader > film && /app\.send\(plate\.filmCommand\(raw, /.test(body.slice(film, reader)) && /export \{ MAC_FILM_LINE, filmCommand \}/.test(entry),
    `the film's branch at ${film}, reader at ${reader} in engineIn`);
  /*
   * 13-native-6b-27i: the app tells the helper its box alone when a wall holds the
   * surfaces' size and the laptop's window changes. The branch is run here and not only
   * found: a stand-in engine takes what it sends. The control is the handler with the
   * branch cut out, as it was, where the line comes to the reader, which has no such type.
   */
  const boxAt = body.indexOf("  if (raw?.type === 'rect') {");
  const boxBranch = boxAt < 0 ? '' : body.slice(boxAt, body.indexOf('\n  }\n', boxAt) + 4);
  const boxes = (text, raw) => {
    const sent = [];
    const reached = new Function('raw', 'app', 'forwarded', `${text}\nreturn 'reader';`)(raw, { send: (m) => sent.push(m) }, {});
    return { sent, reader: reached === 'reader' };
  };
  const swiftBox = { type: 'rect', rect: { left: 0, top: 0, width: 548, height: 208 } };
  const told = boxes(boxBranch, swiftBox);
  const none = [{ type: 'rect' }, { type: 'rect', rect: { left: 0, top: 0, width: 0, height: 208 } }, { type: 'rect', rect: { left: 0, top: 0, width: '548', height: 208 } }].map((m) => boxes(boxBranch, m));
  const other = boxes(boxBranch, { type: 'tilt' });
  const was = boxes('', swiftBox);
  check('13-native-6b-27i: the app\'s box line reaches the engine as it is and never the reader (which has no `rect`); a box with no size goes to neither',
    boxAt > guard && reader > boxAt && readEngineIn(swiftBox) === null && told.sent.length === 1 && JSON.stringify(told.sent[0]) === JSON.stringify(swiftBox) && !told.reader
      && none.every((r) => r.sent.length === 0 && !r.reader) && other.reader && was.reader && was.sent.length === 0,
    `${told.sent.length} sent, to the reader ${told.reader}; with no size ${none.map((r) => r.sent.length).join(', ')} sent; with no branch ${was.sent.length} sent, to the reader ${was.reader}`);
  /*
   * 6b-4: Swift's own lines, `fingers` (from the app, never the page) and the
   * page's `fingerMap` (MAC_HELPER_WORDS), are taken before the engine's
   * reader too, and neither reaches the app as itself: the fingers become
   * `hands`, the map stays in the finger lane. The page's `hands` pass through
   * that lane before the engine.
   */
  const takesFingers = (text) => {
    const at = text.indexOf("if (raw?.type === 'fingers') {");
    const words = text.indexOf('if (plate.MAC_HELPER_WORDS.includes(raw?.type)) {');
    const read = text.indexOf('plate.readEngineIn(raw)');
    const fb = at >= 0 ? text.slice(at, text.indexOf('\n  }', at)) : '';
    const wb = words >= 0 ? text.slice(words, text.indexOf('\n  }', words)) : '';
    const hands = /if \(m\.type === 'hands'\) \{[^}]*fingerLane\.page\(m\.samples/.test(text);
    const ok = at >= 0 && words >= 0 && read > at && read > words && /fingerLane\.swift\(/.test(fb) && /type: 'hands'/.test(fb)
      && !/app\.send\(raw\)/.test(fb + wb) && /fingerLane\.map\(/.test(wb) && hands;
    return { ok, at, words, read, hands };
  };
  const tf = takesFingers(body);
  check('6b-4: the helper takes Swift\'s fingers and the page\'s finger map before the engine\'s reader, sends neither to its app as itself, and passes the page\'s hands through the finger lane',
    tf.ok && /export \{ makeFingerLane, hopStats \}/.test(entry),
    `fingers at ${tf.at}, finger map at ${tf.words}, reader at ${tf.read}; page hands through the lane: ${tf.hands}`);
  check('control: a helper that hands Swift\'s fingers to its app raw, or sends the page\'s hands past the lane, fails it',
    !takesFingers(body.replace("if (raw?.type === 'fingers') {", "if (raw?.type === 'fingers') { app.send(raw);")).ok
    && !takesFingers(body.replace('fingerLane.page(m.samples', 'm.samples.filter(Boolean')).ok, '');
  /*
   * 6b-13: a page that rebuilds its plate closes its engine and opens another.
   * The helper's `open` closes an engine already there before it mounts the
   * next (no refusal), and its `close` ends the engine, not the process; the
   * Mac app forwards both, the second open re-targeted to its own surfaces.
   * Text, as above: `npm run enginehelper` runs the pair on a real helper.
   */
  const reopens = (text) => {
    const open = text.indexOf("if (m.type === 'open')"), close = text.indexOf("} else if (m.type === 'close')", open);
    const opening = open >= 0 && close > open ? text.slice(open, close) : '';
    const closing = close > 0 ? text.slice(close, text.indexOf('} else {', close)) : '';
    const shut = opening.indexOf('if (app) { app.close();'), mount = opening.indexOf('app = await plate.openApp(');
    return { ok: shut >= 0 && mount > shut && !/throw[^;]*second open/.test(opening) && /app\.close\(\)/.test(closing) && !/process\.exit/.test(closing), shut, mount };
  };
  const swift = readFileSync('mac/Sources/ChromaGlassNative/DawnPlate.swift', 'utf8');
  const caseOf = (name) => { const a = swift.indexOf(`case "${name}":`); return a < 0 ? '' : swift.slice(a, swift.indexOf('\n        case ', a + 1) > 0 ? swift.indexOf('\n        case ', a + 1) : swift.indexOf('default:', a)); };
  const so = caseOf('open'), sc = caseOf('close');
  /*
   * 13-native-6b-14: the app's own words end at the app. A `rect` that reached the
   * helper would reach its engine's reader, which refuses a type it does not have, and
   * a page box offset in the window would be a pointer offset if it ever were read. So
   * each word has its case in the app's switch, and the case sends nothing on. Text, as
   * above: the app is Swift, which only the Mac's CI builds.
   */
  const keeps = (text) => MAC_APP_WORDS.every((w) => { const c = text(w); return c.length > 0 && !/\bsend(Line)?\(/.test(c); });
  /*
   * The rect case hands the box to `placed`, which does send (the held open, a resize), so
   * the case alone could keep its hands clean while `placed` passed the page's own line on.
   * `placed` may send what it builds, never the line it was given: `sendLine(line)` there
   * fails, with its own control.
   */
  const funcOf = (name) => { const a = swift.indexOf(`func ${name}(`); if (a < 0) return ''; const e = swift.indexOf('\n    }\n', a); return swift.slice(a, e < 0 ? undefined : e); };
  const placedKeeps = (f) => f.length > 0 && !/\bsendLine\(\s*line\s*\)/.test(f);
  const placed = funcOf('placed');
  check('6b-14: the Mac app keeps its own words (a case each, none sent on to the helper; placed sends no raw line)',
    keeps(caseOf) && placedKeeps(placed),
    `${MAC_APP_WORDS.map((w) => `${w}: ${caseOf(w) ? (/\bsend(Line)?\(/.test(caseOf(w)) ? 'sent on' : 'kept') : 'no case'}`).join('; ')}; placed: ${placed ? (placedKeeps(placed) ? 'kept' : 'sends the line on') : 'missing'} (${placed.length} chars)`);
  check('control: an app whose rect case sends the line on, or has no case, or whose placed forwards the line, fails it',
    !keeps((w) => caseOf(w) + '\n sendLine(line)') && !keeps(() => '') && !placedKeeps(placed + '\n sendLine(line)') && !placedKeeps(''), '');
  // The app's open re-targets and sends (no `say(`: the old refusal said a fault), and its close is sent on.
  const forwards = (o, c) => /m\["target"\] =/.test(o) && /\bsend\(m\)/.test(o) && !/say\(/.test(o) && /sendLine\(line\)/.test(c);
  const r = reopens(body);
  check('6b-13: the helper closes an engine already open before it mounts the next, and its close keeps the process; the Mac app forwards both',
    r.ok && forwards(so, sc),
    `close at ${r.shut}, mount at ${r.mount} in engineIn's open; the app's open ${/say\(/.test(so) ? 'refuses' : 're-targets'}, its close ${/sendLine\(line\)/.test(sc) ? 'forwards' : 'holds'}`);
  check('control: a helper whose second open throws, or whose close exits, fails it; so does an app whose open refuses a second, or whose close is held',
    !reopens(body.replace('if (app) { app.close();', "if (app) { throw new Error('a second open');")).ok
    && !reopens(body.replace(/(\} else if \(m\.type === 'close'\) \{)/, '$1 process.exit(0);')).ok
    && !forwards(so.replace('if opened { reopens += 1 }', 'if opened { say(["type": "fault", "kind": "protocol"]); return }'), sc)
    && !forwards(so, sc.replace('sendLine(line)', '')), '');
  // 6b-3b: the words the app keeps (MAC_APP_WORDS) each have their own case, and the film's
  // transport is followed there and never sent on: the helper's engine reader refuses a type
  // it does not have (a fault), and its frames come from the app's decoder, on the refresh.
  // Read with the `//` comments taken out, so a comment naming the call is not the call. Each
  // case is cut at the next `case ` or `default:`, so the default's `sendLine(line)` is outside
  // it: a `fallthrough` would reach it, and a queue the switch flushes later would send it on.
  const bare = (t) => t.replace(/\/\/[^\n]*/g, '');
  const caseIn = (text, name) => { const a = text.indexOf(`case "${name}":`); if (a < 0) return ''; const n = text.indexOf('\n        case ', a + 1), d = text.indexOf('default:', a); return bare(text.slice(a, n > 0 && (d < 0 || n < d) ? n : d)); };
  const followKeeps = (c) => c.length > 0 && /frames\.sync \{ follow\.heard\(m\) \}; filmShown\(\)/.test(c) && !/\bsend(Line)?\(|\.append\(|\bfallthrough\b/.test(c);
  // filmShown, to the end of its body: the helper told "file" or "none" each time the
  // decoder's having a film changes, so a film this app cannot open leaves no stale frame.
  const shownIn = (text) => { const a = text.indexOf('func filmShown('); return a < 0 ? '' : bare(text.slice(a, text.indexOf('\n    }\n', a))); };
  const tells = (t) => /let showing = frames\.sync \{ follow\.showing \}/.test(t) && /guard showing != followShown else \{ return \}/.test(t) && /followShown = showing/.test(t) && /send\(\["type": "film", "kind": followShown \? "file" : "none"\]\)/.test(t);
  // tick, to the end of its own body: the follow's frame is asked for at the refresh's target
  // time and sent, unless `--film` overrides it.
  const tickIn = (text) => { const a = text.indexOf('func tick('); return a < 0 ? '' : bare(text.slice(a, text.indexOf('\n    }\n', a))); };
  const draws = (t) => /follow\.picture\(forHostTime: target\)/.test(t) && /if let picture \{ send\(picture\) \}/.test(t);
  const appKeeps = (text) => MAC_APP_WORDS.every((w) => caseIn(text, w).length > 0) && followKeeps(caseIn(text, 'filmPlay')) && draws(tickIn(text))
    && tells(shownIn(text)) && /"follow": frames\.sync \{ follow\.counts \}/.test(bare(text));
  check('6b-3b: the Mac app takes each word it keeps in its own case; filmPlay is followed there and never sent to the helper; tick sends the follow\'s frame',
    appKeeps(swift),
    `cases for ${MAC_APP_WORDS.filter((w) => caseIn(swift, w).length > 0).join(', ') || 'none'}; filmPlay ${followKeeps(caseIn(swift, 'filmPlay')) ? 'followed, kept' : 'missing or sent on'}; tick ${draws(tickIn(swift)) ? 'sends the follow\'s frame' : 'does not'}; filmShown ${tells(shownIn(swift)) ? 'tells the helper on and off' : 'missing or one-sided'}`);
  // Controls on the file itself, each read again through caseIn and tickIn.
  const fc = 'frames.sync { follow.heard(m) }; filmShown()';
  const mutants = {
    'sends its line on': swift.replace(fc, `${fc}\n            sendLine(line)`),
    'queues it for later': swift.replace(fc, `${fc}; waiting.append(line)`),
    'falls through to default': swift.replace(fc, `${fc}\n            fallthrough`),
    'only names the call in a comment': swift.replace(fc, `// ${fc} later`),
    'has no case': swift.replace('case "filmPlay":', 'case "filmPlayed":'),
    'tick never sends the frame': swift.replace('if let picture { send(picture) }', '_ = picture'),
    'never tells the helper the film is off': swift.replace(fc, 'frames.sync { follow.heard(m) }'),
    'tells the helper only "file"': swift.replace('followShown ? "file" : "none"', '"file"'),
    'tells it on every line, not on a change': swift.replace('guard showing != followShown else { return }', ''),
    'tick draws no follow (its call left in a comment)': swift.replace(': follow.picture(forHostTime: target)', ': nil // follow.picture(forHostTime: target)'),
  };
  const caught = Object.entries(mutants).filter(([, t]) => t !== swift && !appKeeps(t)).map(([k]) => k);
  check('control: a filmPlay case that sends, queues or falls through, only a comment, no case, a helper never told the film is off (or told on every line), or a tick that does not send the follow\'s frame, each fails it',
    caught.length === Object.keys(mutants).length, `caught: ${caught.join('; ')}`);
}

// Control: a wire that passes the worker's open through whole is caught.
{
  const errs = openIsEngineOnly(worker.open, worker.open);
  check('control: the worker\'s whole open (globals, its canvas target) fails the open\'s check', errs.length >= 2, errs.join('; '));
  // And a wire that drops the counts (as it did before 50d-5b-5) fails it too: the keys and the counts both differ.
  const { counts: _dropped, ...noCounts } = wireOf(worker.open).line;
  const dropped = openIsEngineOnly(noCounts, worker.open);
  check('control: an open whose counts were dropped fails the open\'s check', dropped.length >= 2, dropped.join('; '));
}

// macThread over a fake door: what it posts, what it keeps, what it hears.
{
  const posted = []; let heard = null; const logs = []; const got = [];
  const door = { post: (line) => { posted.push(line); return true; }, listen: (fn) => { heard = fn; } };
  const thread = macThread(door, (m) => got.push(m), (s) => logs.push(s));
  for (const k of ['open', 'settings', 'desk', 'draw', 'draw', 'rect', 'cover', 'resize']) thread.postMessage(toWorker[k]);
  heard?.(JSON.stringify({ type: 'ready', adapter: 'x', features: [], grid: 256, stepRate: 60 }));
  heard?.('not json'); heard?.('{"no":"type"}');
  const sentTypes = posted.map((l) => JSON.parse(l).type);
  check('6b-7: the page thread posts the crossing messages as JSON lines, in order',
    sentTypes.join() === 'open,settings,desk,rect,cover' && JSON.parse(posted[1]).patch !== undefined
      && !openIsEngineOnly(JSON.parse(posted[0]), toWorker.open).length, sentTypes.join(', '));
  check('6b-7: it keeps the rest, counted, and says why once a type',
    thread.counts.kept.draw === 2 && thread.counts.kept.rect === undefined && thread.counts.kept.resize === 1 && logs.length === 2, `${JSON.stringify(thread.counts.kept)}; ${logs.length} log lines`);
  check('6b-7: it hears the helper\'s typed lines and counts the unreadable ones',
    got.length === 1 && got[0].type === 'ready' && thread.counts.heard === 1 && thread.counts.unread === 2, `heard ${thread.counts.heard}, unread ${thread.counts.unread}`);
}

/*
 * 50d-5b-2: a setting taken away crosses as a name. A look laid without one of
 * the optional settings (here `heat`, then `clearFilm` left `undefined`, the two
 * ways a look can lack one) was sent as a patch with the key `undefined`, which
 * a worker's structured clone keeps and JSON drops, so the Mac helper, whose
 * every line is JSON, went on drawing the old value. Three things are held: the
 * sender names the keys (`gone`) and leaves no `undefined` in the patch, so the
 * message is the same thing after JSON; both receivers, the engine's real inbox
 * and the rule the Mac lane applies (`settingsAfter`, read from its source
 * since the lane itself is `npm run enginehelper`'s), end without the key and
 * with every other setting; and the old form as the control: the same change
 * said by `undefined` alone is, after JSON, an empty patch that changes nothing.
 */
{
  const before = { ...DEFAULT_SETTINGS, heat: 0.8, clearFilm: 0.4, dishSpread: 0.2 };
  const { heat: _heat, ...less } = before;
  const after = { ...less, clearFilm: undefined, dishSpread: 0.5 };
  const change = settingsChange(before, after);
  const msg = { type: 'settings', at: 1, source: 'desk', ...change };
  const err = roundTrips(msg);
  check('50d-5b-2: a look that drops two settings names them, and the message survives JSON unchanged',
    !err && same([...(change.gone ?? [])].sort(), ['clearFilm', 'heat']) && same(Object.keys(change.patch), ['dishSpread']),
    err ?? `gone ${JSON.stringify(change.gone)}, patch ${JSON.stringify(change.patch)}`);
  const quiet = settingsChange(before, { ...before, dishSpread: 0.5 });
  check('50d-5b-2: a change that takes nothing away carries no list (the common message is the bytes it was)',
    !('gone' in quiet) && JSON.stringify(quiet) === '{"patch":{"dishSpread":0.5}}', JSON.stringify(quiet));

  const inboxOn = (settings) => makeInbox({ settings, desk: { activeLayer: 0, activeTool: 'pour', toolAmount: 1, isAutomated: false, isActive: true }, counts: { seeds: 0, clears: 0, drains: 0 } },
    { spinVelRef: { current: [] }, renderingRef: { current: null } });
  const inbox = inboxOn(before);
  const base = inbox.settingsRef.current;
  inbox.take(JSON.parse(JSON.stringify(msg)));
  const got = inbox.settingsRef.current;
  const want = Object.fromEntries(Object.entries(after).filter(([, v]) => v !== undefined));
  const differs = (a, b) => { try { deepStrictEqual(a, b); return ''; } catch (e) { return String(e.message).split('\n')[0]; } };
  const wrong = differs(got, want);
  check('50d-5b-2: after JSON the engine\'s inbox draws the look without them, every other setting as sent',
    !wrong && !('heat' in got) && !('clearFilm' in got) && got.dishSpread === 0.5 && got !== base && base.heat === 0.8,
    wrong || `${Object.keys(got).length} settings (was ${Object.keys(before).length}), heat ${got.heat}, clearFilm ${got.clearFilm}`);
  const lane = settingsAfter(before, JSON.parse(JSON.stringify(msg)).patch, JSON.parse(JSON.stringify(msg)).gone);
  const laneSrc = readFileSync('scripts/dawnplate-engine.ts', 'utf8');
  check('50d-5b-2: the Mac lane applies the same rule (its source calls it with the message\'s list) and ends the same',
    /this\.settings = settingsAfter\(this\.settings, m\.patch, m\.gone\)/.test(laneSrc) && !differs(lane, want), differs(lane, want) || `${Object.keys(lane).length} settings`);

  // The control: the form before, the diff with its `undefined` marks as the patch, through the same JSON and the same inbox.
  const old = { type: 'settings', at: 1, source: 'desk', patch: settingsPatch(before, after) };
  const oldWire = JSON.parse(JSON.stringify(old));
  const ctl = inboxOn(before);
  ctl.take(oldWire);
  const kept = ctl.settingsRef.current;
  check('control: the same change said by `undefined` alone loses both after JSON (the inbox keeps heat 0.8, Clear Film 0.4)',
    roundTrips(old) !== null && !('heat' in oldWire.patch) && kept.heat === 0.8 && kept.clearFilm === 0.4 && kept.dishSpread === 0.5,
    `heat ${kept.heat}, clearFilm ${kept.clearFilm}`);
  // And on one thread (no codec) the old marks still work, so a sender that has not learned the list is not broken by it.
  const sameThread = inboxOn(before);
  sameThread.take(old);
  check('50d-5b-2: with no codec between (the page\'s own plate) an `undefined` in the patch still takes the key away',
    !('heat' in sameThread.settingsRef.current) && !('clearFilm' in sameThread.settingsRef.current));

  // Over the Mac's door: the line the page posts carries the list.
  const posted = [];
  const thread = macThread({ post: (line) => { posted.push(line); return true; }, listen: () => {} }, () => {}, () => {});
  thread.postMessage(msg);
  const sent = posted.length === 1 ? JSON.parse(posted[0]) : null;
  check('50d-5b-2: the line posted on the Mac\'s door names them', !!sent && same([...(sent.gone ?? [])].sort(), ['clearFilm', 'heat']) && same(Object.keys(sent.patch), ['dishSpread']),
    posted[0]?.slice(0, 120) ?? 'nothing posted');
  const senderSrc = readFileSync('src/components/plateInbox.ts', 'utf8');
  check('50d-5b-2: the desk\'s sender builds its settings message from settingsChange', /settingsChange\(sentSettingsRef\.current, settings\)/.test(senderSrc) && !/settingsPatch/.test(senderSrc));
}

/*
 * 13-native-9b: Record and Save a still on the Metal plate go to the app. The page posts
 * `record` and `still` lines on the engine's door (engine/macTake.ts), the app's DawnPlate
 * answers `recording`, `recorded` and `still` on the same door, and plateMac hands those to
 * the page's Record (app/useMacTake.ts) instead of the engine's `hear`, whose reader would
 * drop a type it does not know. Each half is held here: the lines' shapes, the answers'
 * route (with a control: a type that only looks like one goes to the engine as before), that
 * no answer shadows an engine message, and, as text since the Swift builds only on the Mac,
 * that the app's switch has both cases, reads the page's "sound" and passes it to the take.
 */
{
  let heard = null; const got = []; const takes = [];
  const door = { post: () => true, listen: (fn) => { heard = fn; } };
  macThread(door, (m) => got.push(m), () => {});
  const off = hearMacTake((m) => takes.push(m));
  heard?.(JSON.stringify({ type: 'recording', path: '/x/ChromaGlass take.mov', hdr: true }));
  heard?.(JSON.stringify({ type: 'recorded', path: '/x/ChromaGlass take.mov', takeSeconds: 12.5, bytes: 9e6, appended: 750, status: 'completed', audio: { track: true } }));
  heard?.(JSON.stringify({ type: 'still', path: '/x/still.png', width: 3024, height: 1964 }));
  heard?.(JSON.stringify({ type: 'recordings', n: 1 }));
  off();
  heard?.(JSON.stringify({ type: 'still', path: '/x/after.png' }));
  check('9b: the app\'s take and still answers reach the page\'s Record, not the engine',
    takes.map((m) => m.type).join() === 'recording,recorded,still' && !got.some((m) => MAC_TAKE_ANSWERS.includes(m.type)),
    `Record heard ${takes.map((m) => m.type).join(', ')}; engine heard ${got.map((m) => m.type).join(', ')}`);
  check('control: a type that only looks like an answer goes to the engine, and an unsubscribed Record hears nothing more',
    got.length === 1 && got[0].type === 'recordings' && takes.length === 3 && !isTakeAnswer({ type: 'recordings' }) && !isTakeAnswer('still'));
  check('9b: no take answer is named like an engine message', MAC_TAKE_ANSWERS.every((t) => !ENGINE_OUT_TYPES.includes(t) && readEngineOut({ type: t }) === null));
  const on = JSON.parse(recordLine(true, false)), on2 = JSON.parse(recordLine(true)), stop = JSON.parse(recordLine(false));
  check('9b: the page\'s lines are the app\'s words (record on with its sound, record off, still)',
    on.type === 'record' && on.on === true && on.sound === false && on2.sound === true && stop.on === false && !('sound' in stop)
      && JSON.parse(STILL_LINE).type === 'still' && fileName('/a/b/take one.mov') === 'take one.mov');
  const swift = readFileSync('mac/Sources/ChromaGlassNative/DawnPlate.swift', 'utf8');
  const rec = readFileSync('mac/Sources/ChromaGlassNative/SurfaceRecorder.swift', 'utf8');
  check('9b: the app\'s switch takes record and still, and the take keeps the page\'s "Sound in the video"',
    /case "record":/.test(swift) && /case "still":/.test(swift) && /withSound: m\["sound"\] as\? Bool \?\? true/.test(swift)
      && /withSound: Bool = true\) throws/.test(rec) && /if !stepped, withSound, sound\.start\(\)/.test(rec));
}

// 6b-3b: the page's half of the desk's film on the Mac app's plate. Made-up looks of the
// page's film, one a page frame, read by the follow: a line goes on the first look, on a new
// film, a pause or a play, a new rate, a seek (the film's time more than half a second off
// where play would have taken it) and once a second while it plays; never on a plain frame.
{
  const file = { kind: 'file', name: 'drift.mov', size: 123456 };
  const T0 = 1000;
  const L = (o) => ({ src: file, paused: false, time: 0, rate: 1, at: T0, ...o });
  // A minute's frames played at 60 a second, then a pause held, a play, a rate, a seek, two new films.
  const script = [
    ['first', L({})],
    ...Array.from({ length: 59 }, (_, i) => [null, L({ time: (i + 1) / 60, at: T0 + (i + 1) * 1000 / 60 })]),
    ['beat', L({ time: 1, at: T0 + 1000 })],
    ['pause', L({ time: 1.01, at: T0 + 1010, paused: true })],
    // Paused, a beat still comes: the line an app missed while paused is said again.
    ['beat', L({ time: 1.01, at: T0 + 3000, paused: true })],
    ['pause', L({ time: 1.01, at: T0 + 3010 })],
    ['rate', L({ time: 1.02, at: T0 + 3020, rate: 2 })],
    // 0.8 s at rate 2 is 1.6 s of film: a follow that forgot the rate would guess 0.8 off, a seek.
    [null, L({ time: 2.62, at: T0 + 3820, rate: 2 })],
    ['seek', L({ time: 30, at: T0 + 3840, rate: 2 })],
    // The same name at another size is another film (a file saved over, or two of one name).
    ['src', L({ src: { ...file, size: 999 }, time: 30.01, at: T0 + 3845, rate: 2 })],
    ['src', L({ src: { kind: 'url', url: 'http://localhost:7780/films/a.mp4' }, time: 30.02, at: T0 + 3850, rate: 2 })],
    ['src', L({ src: null, at: T0 + 3860 })],
    [null, L({ src: null, at: T0 + 9000 })],
  ];
  const play = (follow) => script.map(([, look]) => follow.read(look));
  const f = makeFilmFollow();
  const lines = play(f);
  const want = script.map(([why]) => why !== null);
  const wrong = lines.map((m, i) => (!!m !== want[i] ? i : -1)).filter((i) => i >= 0);
  const sent = lines.filter(Boolean);
  check('6b-3b: the page sends the film\'s transport on a change, a seek and a beat (paused too), and nothing on a plain frame',
    !wrong.length && sent.length === 10 && f.counts.first === 1 && f.counts.beat === 2 && f.counts.pause === 2 && f.counts.rate === 1 && f.counts.seek === 1 && f.counts.src === 3,
    `${sent.length} lines over ${script.length} frames; ${JSON.stringify(f.counts)}${wrong.length ? `; wrong at frames ${wrong.join(',')}` : ''}`);
  const seekLine = lines[script.findIndex(([why]) => why === 'seek')];
  check('6b-3b: each line is the wire\'s filmPlay, crossing unchanged, with the film named as the app can find it',
    sent.every((m) => m.type === 'filmPlay' && 'line' in wireOf(m) && wireOf(m).line === m) && sent[0].src?.name === 'drift.mov' && sent[0].src?.size === 123456
      && seekLine?.time === 30 && seekLine?.rate === 2 && sent[sent.length - 1].src === null,
    JSON.stringify(seekLine));
  // A look the follow drops (no film, as the last line said) is sent once a new engine resets it.
  const quiet = L({ src: null, at: T0 + 20000 });
  const before = f.read(quiet);
  f.reset();
  const after = f.read({ ...quiet, at: T0 + 20010 });
  check('6b-3b: a new engine hears the film again at once (a look dropped before the reset is sent after it)',
    before === null && after?.type === 'filmPlay' && f.counts.first === 2, `before ${JSON.stringify(before)}, after ${JSON.stringify(after)}, first ${f.counts.first}`);
  const deaf = makeFilmFollow({ jump: Infinity, beat: Infinity });
  const missed = play(deaf);
  check('control: a follow blind to jumps and beats misses the seek and the beat (so the check reads them)',
    !missed[script.findIndex(([why]) => why === 'seek')] && !missed[script.findIndex(([why]) => why === 'beat')], JSON.stringify(deaf.counts));
  const video = (src, o = {}) => ({ paused: false, currentTime: 3, playbackRate: 1, currentSrc: src, ...o });
  const track = (label) => ({ getVideoTracks: () => [{ label }] });
  const looks = {
    camera: lookOf({ kind: 'camera', video: video(''), stream: track('FaceTime HD Camera') }, 0).src,
    unlabelled: lookOf({ kind: 'camera', video: video(''), stream: null }, 0).src,
    window: lookOf({ kind: 'window', video: video('') }, 0).src,
    off: lookOf({ kind: 'none', video: video('') }, 0).src,
    none: lookOf({ kind: 'file', video: null }, 0).src,
    picked: lookOf({ kind: 'file', video: video('blob:http://localhost/abc'), named: { name: 'a.mov', size: 9 } }, 0).src,
    served: lookOf({ kind: 'file', video: video('http://localhost:7780/films/b.mp4'), named: null }, 0).src,
    // Never made today (loadFilmFile names every file, a dropped one too, which the app then
    // counts as unfound, 6b-3f), but a blob with no name has nothing the app could open.
    blob: lookOf({ kind: 'file', video: video('blob:http://localhost/abc'), named: null }, 0).src,
  };
  check('6b-3b: the page names a picked file by name and size, a served film by its URL, and nothing else (no film, no video, an unnamed blob)',
    looks.off === null && looks.none === null && looks.blob === null && looks.picked?.kind === 'file' && looks.picked.name === 'a.mov' && looks.picked.size === 9
      && looks.served?.kind === 'url' && looks.served.url === 'http://localhost:7780/films/b.mp4',
    JSON.stringify(looks));
  // 6b-3e: a camera by its track's label (the device's name, which FilmFollow.swift opens the
  // camera by), with no stream an empty label (the app's default camera); the window by kind.
  check('6b-3e: the page names a camera by its track\'s label and the app\'s window by its kind',
    looks.camera?.kind === 'camera' && looks.camera.label === 'FaceTime HD Camera' && looks.unlabelled?.kind === 'camera' && looks.unlabelled.label === ''
      && looks.window?.kind === 'window', JSON.stringify(looks));
  // A live source has no clock to follow: across five seconds of a camera, then the same
  // camera, another camera, the window and the window again, only the first, the changes of
  // source and the beats are sent, never a seek, a pause or a rate.
  const live = makeFilmFollow();
  const liveAt = (src, ms) => lookOf({ kind: src.kind, video: video(''), stream: track(src.label ?? '') }, T0 + ms);
  const livePlan = [];
  for (let ms = 0; ms < 5000; ms += 16) {
    const src = ms < 2000 ? { kind: 'camera', label: 'A' } : ms < 3000 ? { kind: 'camera', label: 'B' } : { kind: 'window' };
    livePlan.push(live.read(liveAt(src, ms)));
  }
  const liveSent = livePlan.filter(Boolean).length;
  check('6b-3e: a camera or window sends its first line, a line on each change of source and a beat a second, and no seek',
    live.counts.first === 1 && live.counts.src === 2 && live.counts.seek === 0 && live.counts.pause === 0 && live.counts.rate === 0
      && live.counts.beat >= 2 && live.counts.beat <= 4 && liveSent === 1 + 2 + live.counts.beat, JSON.stringify(live.counts));
  const blind = makeFilmFollow();
  blind.read({ src: { kind: 'camera', label: 'A' }, paused: true, time: 0, rate: 1, at: T0 });
  check('control: a change of camera is a change of source (the label is compared, not just the kind)',
    blind.read({ src: { kind: 'camera', label: 'B' }, paused: true, time: 0, rate: 1, at: T0 + 16 })?.src?.label === 'B' && blind.counts.src === 1, JSON.stringify(blind.counts));
}

// 6b-3b: the page's pictures over a stand-in film. On the Mac app's plate (no bitmap crosses) the page
// sends the film's transport and no frames (the app decodes the film itself); on any other
// plate it sends frames and no transport, as before. A new worker hears the transport again.
{
  const made = [];
  const had = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async (v) => { const b = { width: v.videoWidth, height: v.videoHeight, close() {} }; made.push(b); return b; };
  let t = 0;
  const v = { paused: false, currentTime: 0, playbackRate: 1, currentSrc: 'blob:http://localhost/x', readyState: 4, videoWidth: 64, videoHeight: 36,
    getVideoPlaybackQuality: () => ({ totalVideoFrames: ++t }) };
  const boxes = { filmRef: { current: { kind: 'file', video: v, named: { name: 'drift.mov', size: 123456 } } }, videoPourRef: { current: null } };
  const run = async (mac) => {
    const posts = [], saidWithout = [];
    const p = makePagePictures((m) => posts.push(m), boxes, () => true, () => !mac, (w) => saidWithout.push(w));
    for (let i = 0; i < 3; i++) { v.currentTime += 1 / 60; p.pump(); await Promise.resolve(); await Promise.resolve(); }
    const plays = () => posts.filter((m) => m.type === 'filmPlay').length;
    const quiet = plays(); p.pump(); const still = plays();
    p.opened(); p.pump();
    return { types: posts.map((m) => m.type), frames: posts.filter((m) => m.type === 'picture' && m.use === 'film').length, plays: plays(), quiet, still,
      first: posts.find((m) => m.type === 'filmPlay'), saidWithout };
  };
  const mac = await run(true), web = await run(false);
  globalThis.createImageBitmap = had;
  check('6b-3b: on the Mac app the page sends the film\'s transport (named by name and size) and no frames; a new worker hears it again',
    mac.frames === 0 && mac.saidWithout.length === 0 && mac.quiet === 1 && mac.still === 1 && mac.plays === 2 && mac.first?.src?.name === 'drift.mov' && mac.first?.src?.size === 123456,
    `${mac.plays} transport lines, ${mac.frames} film frames; ${mac.types.join(',')}`);
  check('control: on any other plate the page sends frames and no transport (so the check reads the switch)',
    web.frames >= 3 && web.plays === 0, `${web.plays} transport lines, ${web.frames} film frames`);
}

// The page's door finder run against a stand-in window (it reads the global `window`).
const macEngineDoorIn = (win, draft) => {
  const was = globalThis.window;
  globalThis.window = win;
  try { return macEngineDoor(draft); } finally { globalThis.window = was; }
};

// engine.js in a stand-in window, then the page's door finder and thread over it.
{
  const doorScript = readFileSync('mac/Sources/ChromaGlassShellCore/Resources/engine.js', 'utf8');
  // `word` is what the app's one-line script leaves for engine.js when its plate lies
  // under the page (PlateUnderPage.draftDoorScript, 13-native-6c-2); undefined leaves none.
  const standIn = (hostname, word) => {
    const wired = [];
    const win = { location: { hostname }, setTimeout, Promise, Object, webkit: { messageHandlers: { chromaglass: { postMessage: (x) => { wired.push(x); return Promise.resolve(); } } } } };
    win.window = win;
    if (word !== undefined) runInNewContext(word, win);
    runInNewContext(doorScript, win);
    return { win, wired };
  };
  const { win, wired } = standIn('localhost');
  const door = win.__cgMacEngine;
  check('6b-7: engine.js gives the app\'s page a door', !!door && typeof door.post === 'function' && typeof door.listen === 'function');
  let replaced = true;
  try { win.__cgMacEngine = null; replaced = win.__cgMacEngine === null; } catch { replaced = false; }
  check('6b-7: the page cannot replace the door', !replaced && Object.isFrozen(door));
  const was = globalThis.window;
  globalThis.window = win;
  const found = macEngineDoor();
  const got = [];
  const thread = found && macThread(found, (m) => got.push(m), () => {});
  globalThis.window = was;
  thread?.postMessage(toWorker.settings);
  check('6b-7: a message the page plate posts reaches the app\'s wire as { name: engine, body: its line }',
    !!found && wired.length === 1 && wired[0].name === 'engine' && JSON.parse(wired[0].body).type === 'settings', JSON.stringify(wired[0] ?? null).slice(0, 80));
  // The app's reply, written the way Bridge.emit writes it for the door __cgNativeEngine.
  const line = JSON.stringify({ type: 'fault', kind: 'crash', message: 'a second open' });
  const emit = (channel, payload) => `window.__cgNativeEngine && window.__cgNativeEngine(...${JSON.stringify([channel, payload])})`;
  runInNewContext(emit('engine', line), win);
  runInNewContext(emit('fill-projector', line), win);
  check('6b-7: the helper\'s line the app emits reaches the page plate, and no other channel does',
    got.length === 1 && got[0].type === 'fault' && got[0].kind === 'crash', `${got.length} heard`);
  const off = standIn('chromaglass.art');
  check('control: on the web\'s address the stand-in window gets no door', !off.win.__cgMacEngine && !off.win.__cgNativeEngine);

  /*
    13-native-6c-2: the Preview's own door. The Design desk's Preview is a second
    page plate with its own open, rect and close, so under the app's plate it has a
    second helper and a second door, `__cgMacEngineDraft`, whose lines go out as
    `engineDraft` and come back on that channel. The app answers it only when its
    plate lies under the page, and says so with the one-line script it places before
    engine.js; the word here is read from the Swift source, so a renamed word on
    either side fails this rather than leaving a door nobody opens.
  */
  check('control: without the app\'s word the stand-in window has the wall\'s door and no Preview door',
    !!win.__cgMacEngine && win.__cgMacEngineDraft === undefined && macEngineDoorIn(win, true) === null);
  const word = /static let draftDoorScript = "([^"]+)"/.exec(readFileSync('mac/Sources/ChromaGlassNative/PlateUnderPage.swift', 'utf8'))?.[1];
  const two = standIn('localhost', word ?? '');
  const wallDoor = macEngineDoorIn(two.win, false);
  const draftDoor = macEngineDoorIn(two.win, true);
  check('6c-2: with the app\'s word engine.js gives the Preview a door of its own, and takes the word away',
    !!word && !!draftDoor && draftDoor !== wallDoor && wallDoor === two.win.__cgMacEngine && Object.isFrozen(draftDoor) && !('__cgDraftDoor' in two.win),
    word ? `word: ${word}` : 'no draftDoorScript in PlateUnderPage.swift');
  let swapped = true;
  try { two.win.__cgMacEngineDraft = null; swapped = two.win.__cgMacEngineDraft === null; } catch { swapped = false; }
  check('6c-2: the page cannot replace the Preview\'s door', !!draftDoor && !swapped);
  const heard = { wall: [], draft: [] };
  const wallThread = wallDoor && macThread(wallDoor, (m) => heard.wall.push(m), () => {});
  const draftThread = draftDoor && macThread(draftDoor, (m) => heard.draft.push(m), () => {});
  draftThread?.postMessage(toWorker.settings);
  wallThread?.postMessage(toWorker.desk);
  check('6c-2: a line the Preview posts goes out as { name: engineDraft }, the wall\'s as { name: engine }',
    two.wired.length === 2 && two.wired[0].name === 'engineDraft' && JSON.parse(two.wired[0].body).type === 'settings'
      && two.wired[1].name === 'engine' && JSON.parse(two.wired[1].body).type === 'desk', two.wired.map((w) => w.name).join(', ') || 'nothing wired');
  const draftLine = JSON.stringify({ type: 'fault', kind: 'crash', message: 'the Preview\'s helper' });
  runInNewContext(emit('engineDraft', draftLine), two.win);
  const afterDraft = `${heard.wall.length}/${heard.draft.length}`;
  runInNewContext(emit('engine', line), two.win);
  runInNewContext(emit('fill-projector', line), two.win);
  check('6c-2: each helper\'s line reaches its own plate only',
    afterDraft === '0/1' && heard.wall.length === 1 && heard.draft.length === 1 && heard.draft[0].message === 'the Preview\'s helper' && heard.wall[0].message === 'a second open',
    `after the Preview's line wall/draft heard ${afterDraft}; after the wall's ${heard.wall.length}/${heard.draft.length}`);
  const offTwo = standIn('chromaglass.art', word ?? '');
  check('control: on the web\'s address the word opens no door and is still taken away',
    !offTwo.win.__cgMacEngine && !offTwo.win.__cgMacEngineDraft && !('__cgDraftDoor' in offTwo.win));
}

/*
  13-native-6c: the page's pictures for a thread that takes no bitmap. Until
  this item the page made a bitmap of every film and pour frame under the Mac
  app's door and `macThread` then dropped the message it rode in
  (`npm run metalpage` counted 109 in three seconds of a playing film and
  pour). The
  browser check holds the whole page; this holds the one function, with
  stand-in videos and a counted `createImageBitmap`, so a later edit that
  moves the gate is red here in a second and not only on main's deploy.

  The same four pictures are given twice. To a thread that takes bitmaps
  each is made and posted, which is the control: the stand-ins are videos
  the pump accepts and the counter counts. To one that does not, no bitmap
  is made, no frame or still is posted, the owner is told what it went
  without, and the film's kind still crosses, because the helper plays a
  file by its kind.

  The mark is the exception since PLAN 37x-12e. Reveal logo did nothing in
  the Mac app (the owner, 2026-12-23) and one cause was this gate: the
  helper never had the logo to pour. It goes now as its pixels in a line of
  text, read on the page at a bounded size. Node has no canvas, so the read
  is a stand-in here that hands back a pattern whose every byte is known
  (a red top half over a white bottom half, with a clear column at the
  right), and the lines below follow that pattern the whole way: off the
  page as a `pixels` picture, through the wire's JSON, into the engine's
  mark box, and through the ink split with no canvas, which is the realm
  the helper runs in. The controls: a logo larger than the bound is sent at
  the bound and never above its own size; a reader that cannot read sends
  nothing and the owner is told; a line cut short on the way leaves no
  mark; and a mark with neither picture nor pixels makes no ink.
*/
{
  const was = globalThis.createImageBitmap;
  let made = 0;
  globalThis.createImageBitmap = () => { made++; return Promise.resolve({ width: 320, height: 180, close() { /* a stand-in holds nothing */ } }); };
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const video = () => {
    const v = { readyState: 4, videoWidth: 320, paused: false, currentTime: 0, currentSrc: '', frames: 1, getVideoPlaybackQuality: () => ({ totalVideoFrames: v.frames }) };
    return v;
  };
  // The stand-in logo at any size: red over white, the last column clear.
  const pattern = (w, h) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) data.set(y < h / 2 ? [216, 30, 40, 255] : [255, 255, 255, 255], (y * w + x) * 4);
    return data;
  };
  const asked = [];
  const reader = (source, w, h) => { asked.push([w, h]); return { width: w, height: h, data: pattern(w, h) }; };
  const run = async (carried, read = reader, size = [128, 32]) => {
    made = 0;
    const posts = []; const told = [];
    const fv = video(), pv = video();
    const pictures = makePagePictures((m) => posts.push(m), { filmRef: { current: { kind: 'file', video: fv } }, videoPourRef: { current: pv } },
      () => true, () => carried, (what) => told.push(what), read);
    for (let i = 0; i < 3; i++) { fv.frames++; pv.frames++; pictures.pump(); await settle(); }
    pictures.acts.injectImage({ width: 2, height: 2, data: new Uint8ClampedArray(16) });
    pictures.acts.loadMark({}, size[0], size[1]);
    await settle();
    const count = (f) => posts.filter(f).length;
    return {
      made, told: [...new Set(told)].sort().join(', '),
      kinds: posts.filter((m) => m.type === 'command' && m.command.op === 'film').map((m) => m.command.kind).join(),
      film: count((m) => m.type === 'picture' && m.use === 'film'), pour: count((m) => m.type === 'picture' && m.use === 'pour'),
      image: count((m) => m.type === 'picture' && m.use === 'image'), mark: count((m) => m.type === 'picture' && m.use === 'mark'),
      markMsg: posts.find((m) => m.type === 'picture' && m.use === 'mark') ?? null,
    };
  };
  const yes = await run(true);
  const no = await run(false);
  const big = await run(false, reader, [2048, 512]);
  const small = await run(false, reader, [40, 10]);
  const blind = await run(false, () => null);
  globalThis.createImageBitmap = was;
  const show = (r) => `${r.made} bitmaps made; posted film kind [${r.kinds}], ${r.film} film frames, ${r.pour} pour frames, ${r.image} stills, ${r.mark} marks; told: ${r.told || 'nothing'}`;
  check('control: for a thread that takes bitmaps the page makes and posts each film frame, pour frame, still and mark',
    yes.made === 8 && yes.kinds === 'file' && yes.film === 3 && yes.pour === 3 && yes.image === 1 && yes.mark === 1 && yes.markMsg.picture.kind === 'bitmap' && yes.told === '', show(yes));
  check('6c: for a thread that takes none the page makes no bitmap and posts no film frame, pour frame or still, and the film\'s kind still crosses',
    no.made === 0 && no.kinds === 'file' && no.film === 0 && no.pour === 0 && no.image === 0, show(no));
  check('6c: and its owner is told each of the three it went without',
    no.told === 'a poured still, the film\'s frames, the poured video\'s frames', no.told || 'nothing');

  const pic = no.markMsg?.picture;
  const bytes = pic?.kind === 'pixels' ? bytesFromB64(pic.rgba) : new Uint8Array(0);
  const want = pattern(128, 32);
  check('37x-12e: to such a thread the mark goes once as its pixels, every byte as it was read, and the owner is not told it went without',
    no.mark === 1 && pic?.kind === 'pixels' && pic.width === 128 && pic.height === 32 && bytes.length === want.length && bytes.every((v, i) => v === want[i]) && !no.told.includes('the mark'),
    `${no.mark} posted, ${pic?.kind} ${pic?.width}x${pic?.height}, ${bytes.length} bytes of ${want.length}`);
  const bp = big.markMsg?.picture, sp = small.markMsg?.picture;
  check('37x-12e: a logo larger than the bound is read at the bound in its own shape, and a smaller one at its own size (never made larger)',
    bp?.width === 512 && bp?.height === 128 && bp.width * bp.height <= MARK_PIXELS && sp?.width === 40 && sp?.height === 10,
    `2048x512 sent as ${bp?.width}x${bp?.height} (${bp ? bp.width * bp.height : 0} of ${MARK_PIXELS} pixels, ${bp?.rgba.length} characters); 40x10 sent as ${sp?.width}x${sp?.height}`);
  check('control: a page that cannot read the logo\'s pixels posts no mark, and the owner is told',
    blind.mark === 0 && blind.told.includes('the mark'), show(blind));

  // The engine's side, in this realm: Node, where no canvas is, as the Mac app's helper is.
  const engine = (line) => {
    const state = { filmRef: { current: { kind: 'none', frame: null } }, pourFrameRef: { current: null }, markRef: { current: null }, videoPourReadsRef: { current: null } };
    let asks = 0;
    const pics = makeWorkerPictures(state, { loadMark() { asks++; }, injectImage() { asks++; } });
    pics.picture(line);
    return { mark: state.markRef.current, seen: pics.seen, asks };
  };
  const crossed = wireOf(no.markMsg);
  const got = crossed.line ? engine(JSON.parse(JSON.stringify(crossed.line))) : { mark: null, seen: null, asks: 0 };
  const mk = got.mark;
  check('37x-12e: the wire carries it as a line, and the engine keeps it as the mark\'s pixels with its shape, with no picture to draw and no act asked',
    !!crossed.line && !!mk && mk.source === null && mk.pixels.width === 128 && mk.pixels.height === 32 && mk.aspect === 4 && mk.dirty === false
      && mk.pixels.data.length === want.length && mk.pixels.data.every((v, i) => v === want[i]) && got.seen.got.mark === 1 && got.seen.mark?.aspect === 4 && got.asks === 0,
    `crossed ${crossed.line ? 'as a line' : `dropped (${crossed.drop})`}; mark ${mk ? `${mk.pixels?.width}x${mk.pixels?.height} aspect ${mk.aspect} source ${mk.source}` : 'none'}; acts asked ${got.asks}`);
  const torn = engine({ ...no.markMsg, picture: { ...pic, rgba: pic.rgba.slice(0, 4000) } });
  const still = engine({ ...no.markMsg, use: 'image' });
  check('control: a line cut short leaves no mark, and pixels sent as a still are nobody\'s',
    torn.mark === null && torn.seen.got.mark === 0 && still.mark === null && still.asks === 0,
    `cut short: mark ${torn.mark ? 'set' : 'none'}; as a still: mark ${still.mark ? 'set' : 'none'}, acts asked ${still.asks}`);

  /*
    And it pours: the reveal's ink split, here where `inkCanvas` is null. The
    known answer is the pattern's own. Laid 0.5 of a 64-cell plate across at
    four to one it is 32 cells by 8, centred: cells 16..47 across and 28..35
    up. Its top half is red and the plate counts rows up, so the red ink lies
    in rows 32..35 and the pale one in 28..31; the clear last column is a
    quarter of a cell here, so the inks are near halves (red a hue, white a
    neutral) and the right edge's cells are thinner than the rest.
  */
  const N = 64;
  const split = mk ? logoRevealInks(mk, 0.5, N) : { inks: [], union: new Float32Array(N * N), box: [0, 0, 0, 0] };
  const rows = (mask) => { const r = []; for (let j = 0; j < N; j++) { let t = 0; for (let i = 0; i < N; i++) t += mask[j * N + i]; if (t > 0.5) r.push(j); } return r.length ? `${r[0]}..${r[r.length - 1]}` : 'none'; };
  const cols = (mask) => { const c = []; for (let i = 0; i < N; i++) { let t = 0; for (let j = 0; j < N; j++) t += mask[j * N + i]; if (t > 0.5) c.push(i); } return c.length ? `${c[0]}..${c[c.length - 1]}` : 'none'; };
  /*
    Which ink is which is read from its colour, never from its place in the
    list. An ink's `rgb` is what it takes from white light, per channel: the
    white half takes almost nothing from any (measured 0.051/0.073/0.105), the
    red half almost no red and nearly all the green and blue
    (0.041/1.974/1.686). A sampler that swapped red and blue would make the
    hue ink take red instead, so the line holds the red ink's red under 0.2
    with both others more than 1 above it, and green above blue as the made
    red (216, 30, 40) has it. With no pale ink found the line is red: there
    is no falling back to the first.
  */
  const pale = split.inks.find((k) => k.rgb.every((v) => v < 0.15)), red = split.inks.find((k) => k !== pale);
  const isRed = !!red && red.rgb[0] < 0.2 && red.rgb[1] > red.rgb[0] + 1 && red.rgb[2] > red.rgb[0] + 1 && red.rgb[1] > red.rgb[2];
  const cover = split.union.reduce((t, v) => t + v, 0);
  check('37x-12e: with no canvas the ink split still makes the logo\'s two inks from those pixels, each where it lies and upright (known answer: a red top half over a white bottom half)',
    split.inks.length === 2 && !!pale && isRed && Math.abs(red.share - 0.5) < 0.01 && Math.abs(pale.share - 0.5) < 0.01
      && rows(red.mask) === '32..35' && rows(pale.mask) === '28..31' && cols(split.union) === '16..47' && Math.abs(cover - (32 - 0.25) * 8) < 0.5,
    `${split.inks.length} inks, shares ${split.inks.map((k) => k.share.toFixed(3)).join(' and ')}; the red ink takes ${red ? red.rgb.map((v) => v.toFixed(3)).join('/') : 'none'} and the pale ${pale ? pale.rgb.map((v) => v.toFixed(3)).join('/') : 'none'}; red in rows ${red ? rows(red.mask) : 'none'}, pale in rows ${pale ? rows(pale.mask) : 'none'}, columns ${cols(split.union)}, cover ${cover.toFixed(2)} cells (want ${(31.75 * 8).toFixed(2)})`);
  const turned = mk ? logoRevealInks(mk, 0.5, N, Math.PI / 2) : split;
  const none = logoRevealInks({ source: null, aspect: 4 }, 0.5, N);
  /*
    The union alone reads the same turned either way, so the line also holds
    which side each half lands on: a quarter turn this way puts the red half
    in columns 32..35 and the pale in 28..31 (measured), and the other way
    would swap them.
  */
  const tPale = turned.inks.find((k) => k.rgb.every((v) => v < 0.15)), tRed = turned.inks.find((k) => k !== tPale);
  check('37x-12e: turned a quarter it stands on end, the red half to one side (control: a mark with neither picture nor pixels makes no ink)',
    rows(turned.union) === '16..47' && cols(turned.union) === '28..35' && !!tPale && !!tRed && cols(tRed.mask) === '32..35' && cols(tPale.mask) === '28..31' && none.inks.length === 0,
    `turned: rows ${rows(turned.union)}, columns ${cols(turned.union)}, red in columns ${tRed ? cols(tRed.mask) : 'none'}, pale in columns ${tPale ? cols(tPale.mask) : 'none'}; neither: ${none.inks.length} inks`);
}

// The Swift side cannot build here (no toolchain): hold that its pieces name each other.
{
  const read = (p) => readFileSync(p, 'utf8');
  const uncommented = (t) => t.replace(/\/\/[^\n]*/g, '');
  const show = read('mac/Sources/ChromaGlassNative/ShowWindow.swift');
  const plate = read('mac/Sources/ChromaGlassNative/DawnPlate.swift');
  const app = read('mac/Sources/ChromaGlassNative/AppDelegate.swift');
  const bridge = read('mac/Sources/ChromaGlassShellCore/Bridge.swift');
  const pkg = read('mac/Package.swift');
  const fingers = read('mac/Sources/ChromaGlassNative/Fingers.swift');
  const seams = {
    'Package.swift copies engine.js': /\.copy\("Resources\/engine\.js"\)/.test(pkg),
    'Bridge reads it': /func engineScript\(\)/.test(bridge) && /resource\("engine", "js"\)/.test(bridge),
    'ShowWindow takes the page\'s "engine" lines': /case "engine":/.test(show) && /engine\(line\)/.test(show),
    'ShowWindow answers on __cgNativeEngine': /door: "__cgNativeEngine"/.test(show),
    'DawnPlate parses --from-page': /"--from-page"/.test(plate) && /func fromPage\(/.test(plate),
    // 13-native-6b-14l: a page-driven run whose engine never says `ready` used to write
    // nothing at all (the report was first scheduled from begin()), which is how the
    // under-the-page run on the MacBook Pro left no file to read. The waiting report is
    // scheduled from start() once the helper has launched, before the page or the helper's
    // engine has said anything, and reschedules itself. (A helper that does not launch at all
    // throws out of start() and is the caller's to report; this is for the run that launches
    // and then never begins.) The first form of this seam asked only for the function's name,
    // its file name and two calls anywhere, and a review showed it green with both calls
    // commented out and with a `return` as the function's first line. So it reads the code
    // with its comments taken out, and reads the shape that makes the report happen: page
    // mode's branch of start() schedules it before it returns, and the function opens with its
    // one guard, names the file, writes it, and schedules itself again as its last statement.
    // Still out of its sight: whether the write succeeds (it is a `try?`), which only a run on
    // a Mac shows.
    'DawnPlate writes a waiting report while the engine has not begun':
      /if options\.page \{\s*stage\("helper"\)\s*DispatchQueue\.main\.asyncAfter\([^\n]*self\?\.reportWaiting\(\) \}\s*return/.test(uncommented(plate))
      && /private func reportWaiting\(\) \{\s*guard options\.page, !options\.draft, !begun, !helperEnded else \{ return \}[\s\S]*?"-waiting\.json"[\s\S]*?data\.write\(to:[^\n]*\s*\}\s*DispatchQueue\.main\.asyncAfter\([^\n]*self\?\.reportWaiting\(\) \}\s*\}/.test(uncommented(plate)),
    // 13-native-6b-22: every page-driven run on the MacBook Pro drew about four frames a second
    // where a run without the page drew 119. The page was never the slow part: with the page the
    // app opens two windows, and the plate's own window sat at the normal level, wholly covered
    // by the show's, and macOS all but stops the display link of a covered window's layer.
    // Measured there 2026-12-24: covered, 0.9 to 1.2 frames a second (4.2 to 4.5 the night
    // before); floated, 105 to 119 at 120 Hz, the same as without the page (118.5). So the
    // plate's window floats in page mode too, and `--plate-behind` keeps the covered placement
    // so the before can be read again. The first form of this seam asked for the flag's name
    // and the fixed line anywhere in the file, and a review showed it green with the old line
    // back and the fixed one left as a comment, with a second line lowering the level after it,
    // and with the flag on by default or read inverted. So it reads the code with its comments
    // taken out and asks for all four: the flag off unless asked for, read as written, the level
    // decided by that one line just before the window is brought forward, and no other line in
    // the file that sets a window's level. What this cannot see is another file covering the
    // plate again (the show's window floats too when a check asks it to stay on top), or the
    // rate itself: no cloud session draws this window, so the rate is
    // docs/plan/needs/13-native-6b-22-page-plate-rate-mbp.md.
    'DawnPlate keeps the page-driven plate\'s own window in front, --plate-behind aside':
      /var behind = false/.test(uncommented(plate))
      && /o\.behind = args\.contains\("--plate-behind"\)/.test(uncommented(plate))
      && /if let window \{\s*if !\(options\.page && options\.behind\) \{ window\.level = \.floating \}\s*window\.makeKeyAndOrderFront/.test(uncommented(plate))
      && (uncommented(plate).match(/\.level = /g) ?? []).length === 1,
    'AppDelegate joins the two': /plate\?\.fromPage\(line\)/.test(app) && /show\?\.engineSays\(line\)/.test(app),
    // 6c-2: the Preview's second helper. The word goes in before engine.js and only under the
    // page, its lines have their own case and channel, and the app makes the second plate over the wall's.
    // The join is read as the Preview's own call (`self.draft(of:show:line:)?.fromPage(line)`): the
    // wall's `plate?.fromPage(line)` a few lines above it would satisfy a looser pattern with
    // the Preview's lines going nowhere. And a helper that ended is given no more of them: since
    // 13-native-6c-8 it is made again only at the page's next `open` (PlateFallback.isOpen),
    // the old one retired first, so every other line still finds nil.
    'ShowWindow leaves the Preview\'s word before engine.js, only under the page (6c-2)':
      /if plate\.under \{ config\.userContentController\.addUserScript\(WKUserScript\(source: PlateUnderPage\.draftDoorScript, injectionTime: \.atDocumentStart[^\n]*\}\s*\n\s*config\.userContentController\.addUserScript\(WKUserScript\(source: try Bridge\.engineScript\(\)/.test(show),
    'ShowWindow takes the page\'s "engineDraft" lines and answers on that channel (6c-2)':
      /case "engineDraft":/.test(show) && /engineDraft\(line\)/.test(show) && /Bridge\.emit\(channel: "engineDraft", payload: line, door: "__cgNativeEngine"\)/.test(show),
    'AppDelegate makes the Preview\'s plate over the wall\'s and joins it (6c-2)':
      /show\.engineDraft = /.test(app) && /self\.draft\(of: plate, show: show, line: line\)\?\.fromPage\(line\)/.test(app) && /if !made\.ended \{ return made \}\s*guard PlateFallback\.isOpen\(line\) else \{ return nil \}\s*made\.retire\(\)/.test(app) && /show\?\.engineDraftSays\(line\)/.test(app)
      && /attachUnder\(over: wall\)/.test(app) && /wall\.draftOptions/.test(app),
    'DawnPlate has the Preview\'s options and its place over the wall\'s (6c-2)':
      /var forDraft: Options\?/.test(plate) && /func attachUnder\(over theirs: DawnPlate\)/.test(plate),
    'Fingers go to the Preview\'s helper while its plate is up (6c-2)': /self\.draftUp\?\(\) == true \? self\.engineDraft : self\.engine/.test(show),
    // 6b-4: Fingers writes each batch to the helper too, stamped with the wall clock for the hop (6b-2),
    // and ShowWindow names it a "fingers" line on the same engine lane the page's lines take.
    'Fingers writes each batch straight to the helper (6b-4)': /var direct: \(\(\[String: Any\]\) -> Void\)\?/.test(fingers)
      && /line\["epoch"\]/.test(fingers) && /direct\(line\)/.test(fingers)
      && /fingers\.direct = /.test(show) && /line\["type"\] = "fingers"/.test(show),
    // 6b-3b: the open panel's files are kept by name and size, and the follow finds the film there and opens it.
    'ShowWindow keeps the open panel\'s files; FilmFollow finds and opens the desk\'s film (6b-3b)': /PickedFiles\.picked\(panel\.urls\)/.test(show)
      && /PickedFiles\.find\(name:/.test(uncommented(read('mac/Sources/ChromaGlassNative/FilmFollow.swift'))) && /FilmFrames\(url:/.test(uncommented(read('mac/Sources/ChromaGlassNative/FilmFollow.swift')))
      && /var showing: Bool \{ frames != nil \|\| live != nil \}/.test(uncommented(read('mac/Sources/ChromaGlassNative/FilmFollow.swift')))
      && /if key != src \|\| \(frames == nil && url != nil\)/.test(uncommented(read('mac/Sources/ChromaGlassNative/FilmFollow.swift')))
      && /private let follow = FilmFollow\(\)/.test(uncommented(plate)),
    // 6b-3e/3g: a camera or the app's picked window is the follow's live source, its frames the
    // helper's pictures; the page asks the app's own picker (WKWebView refuses getDisplayMedia)
    // and reads the window back through the frame door's served route.
    'FilmFollow shows a camera or the picked window as live frames (6b-3e, 6b-3g)': (() => {
      const follow = uncommented(read('mac/Sources/ChromaGlassNative/FilmFollow.swift'));
      const capture = uncommented(read('mac/Sources/ChromaGlassNative/FilmCapture.swift'));
      return /FilmCapture\.shared\.openCamera\(named:/.test(follow) && /FilmCapture\.shared\.window/.test(follow)
        && /live\?\.picture\(forHostTime: hostTime\)/.test(follow)
        && /SCContentSharingPicker\.shared/.test(capture) && /func take\(_ source: CVPixelBuffer\)/.test(capture)
        && /kIOSurfaceIsGlobal/.test(capture) && /frames\.serve\(FilmCapture\.route/.test(capture)
        && /case "film-window":/.test(show) && /filmWindow\(/.test(show)
        && /filmWindow: Object\.freeze\(\{/.test(uncommented(read('mac/Sources/ChromaGlassShellCore/Resources/bridge.js')))
        && /func serve\(_ name: String/.test(uncommented(read('mac/Sources/ChromaGlassNative/FrameDoor.swift')))
        && /Access-Control-Allow-Origin/.test(read('mac/Sources/ChromaGlassNative/FrameDoor.swift'));
    })(),
    // 6b-3f: a dropped film is looked for on the drag pasteboard, on the main thread, before the follow hears it.
    'DawnPlate looks for a dropped film before the follow hears the line (6b-3f)':
      /PickedFiles\.lookForDropped\(m\["src"\]/.test(uncommented(plate))
      && /NSPasteboard\(name: \.drag\)/.test(uncommented(read('mac/Sources/ChromaGlassNative/FilmFollow.swift'))),
    // 6b-3i: a new engine's ready names the held frame again on the next refresh.
    'A new engine is named the film\'s held frame again (6b-3i)':
      /frames\.async \{ \[weak self\] in self\?\.filmAgain = true \}/.test(uncommented(plate))
      && /follow\.again\(forHostTime: target\)/.test(uncommented(plate))
      && /func again\(forHostTime hostTime: CFTimeInterval\)/.test(uncommented(read('mac/Sources/ChromaGlassNative/FilmFrames.swift'))),
    // ... and the page's pictures are told when the plate is the Mac app's (no bitmap crosses, 6c), which sends the film's transport.
    'plateWorker tells the pictures when the plate is the Mac app\'s (6b-3b, 6c)': /makePagePictures\(post, [^\n]*, \(\) => bitmapsCross, without\)/.test(uncommented(read('src/components/plateWorker.ts')))
      && /bitmapsCross = !mac;/.test(uncommented(read('src/components/plateWorker.ts'))),
    // 54i-13f: the ear's hops and the tap's age leave the helper only in what its lane holds, and the app
    // never read that (it sends no `read`: its surfaces are IOSurfaces, which `read` refuses), so a reading
    // on the Mac needed a print added to the helper by hand. The app asks the lane's own word on a period
    // of its own, started once however many times the helper says ready, keeps the answer with the time it
    // came and a count of the answers, and writes all three in its results. Each piece is held here because
    // each can be dropped alone and leave the rest compiling: no start (never asked), no re-ask (asked once,
    // so the file's reading is the first second's), no keep (asked and thrown away), no age (a reading from
    // before the helper died reads as now), no count (the Mac check below could not tell five asks from
    // one that happened to be fresh). That the helper answers the word, and what one ask costs it, is
    // `npm run enginehop`; that the built app writes it, on its period, is `npm run dawnplate -- --app` on a Mac.
    'DawnPlate asks the helper\'s lane on its own period, keeps the answer, its time and a count, and writes all three in its results (54i-13f)':
      /if !laneAsking \{ laneAsking = true; askLane\(\) \}/.test(uncommented(plate))
      && /send\(\["lane": true\]\)/.test(uncommented(plate))
      && /asyncAfter\(deadline: \.now\(\) \+ Self\.laneEvery\) \{ \[weak self\] in self\?\.askLane\(\) \}/.test(uncommented(plate))
      && /else if let l = m\["lane"\] as\? \[String: Any\] \{\s*laneHeard = l; laneAt = CACurrentMediaTime\(\); laneAnswers \+= 1\s*\}/.test(uncommented(plate))
      && /"lane": laneHeard,/.test(uncommented(plate))
      && /"laneAge": laneAt > 0 \? CACurrentMediaTime\(\) - laneAt as Any : NSNull\(\),/.test(uncommented(plate))
      && /"laneAnswers": laneAnswers,/.test(uncommented(plate)),
  };
  const missing = Object.entries(seams).filter(([, ok]) => !ok).map(([k]) => k);
  check('6b-7: the Mac app\'s pieces name each other (read, not built: the MBP builds it)', !missing.length, missing.join('; ') || Object.keys(seams).length + ' seams');
}

// The film's frames on the worker refill one box (13-native-6b-3c).
filmBoxChecks(check);

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} enginewire checks pass`);
process.exit(failed.length ? 1 : 0);
